-- 增量保存与历史版本（shoe_test）。只新增表、列和函数，不改动已有函数和数据。
create table shoe_test.ledger_tables(tbl text primary key,links text[] not null);
insert into shoe_test.ledger_tables values('shops','{}'),('shop_members','{}'),('products','{}'),('variants','{product_id}'),('suppliers','{}'),('customers','{}'),('purchases','{supplier_id}'),('purchase_lines','{purchase_id,variant_id}'),('sales','{customer_id}'),('sale_lines','{sale_id,variant_id}'),('shipments','{sale_id}'),('shipment_lines','{shipment_id,sale_line_id}'),('returns','{sale_id}'),('return_lines','{return_id,shipment_line_id}'),('inventory_movements','{variant_id,purchase_line_id,shipment_line_id,return_line_id}'),('payments','{purchase_id,sale_id,return_id}'),('attachments','{}'),('notification_settings','{}'),('notification_outbox','{sale_id}');
create table shoe_test.head_history(owner_id uuid not null references shoe_test.head(owner_id) on delete cascade,revision integer not null,write_id uuid not null,salt text not null,manifest text not null,saved_at timestamptz not null,primary key(owner_id,revision));
create table shoe_test.row_history(owner_id uuid not null references shoe_test.head(owner_id) on delete cascade,tbl text not null,id text not null,rev integer not null,body text not null,links jsonb not null,replaced_at integer not null,primary key(owner_id,tbl,id,replaced_at));
create index row_history_replaced on shoe_test.row_history(owner_id,replaced_at);
alter table shoe_test.head add column saved_at timestamptz not null default now();
do $do$ declare t text; begin
 for t in select tbl from shoe_test.ledger_tables loop execute format('alter table shoe_test.%I add column rev integer',t); end loop;
end $do$;

create function public.inventory_v3_inc_test_allowed() returns uuid language plpgsql stable set search_path=pg_catalog as $fn$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous'='true',false) or not(coalesce(auth.jwt()->'app_metadata'->>'inventory_env','prod') in('test','prod') and exists(select 1 from shoe_test.access where user_id=auth.uid())) then
  raise exception 'account is not allowed in this environment' using errcode='42501'; end if;
 return auth.uid();
end $fn$;

alter table shoe_test.ledger_tables enable row level security;
create policy read_all on shoe_test.ledger_tables for select to authenticated using(true);
revoke all on shoe_test.ledger_tables,shoe_test.head_history,shoe_test.row_history from anon,authenticated;
grant select on shoe_test.ledger_tables to authenticated;
do $do$ declare t text; begin
 foreach t in array array['head_history','row_history'] loop
  execute format('alter table shoe_test.%I enable row level security',t);
  execute format('grant select,insert,delete on shoe_test.%I to authenticated',t);
  execute format($p$create policy owner_only on shoe_test.%I for all to authenticated using(owner_id=(select public.inventory_v3_inc_test_allowed())) with check(owner_id=(select public.inventory_v3_inc_test_allowed()))$p$,t);
 end loop;
end $do$;

-- 读取：p_revision 是客户端已有的版本，只返回之后变动的记录
create function public.inventory_v3_inc_test_load(p_revision integer) returns jsonb language plpgsql set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_test_allowed(); h shoe_test.head%rowtype; result jsonb:='{}'; part jsonb; since integer:=0; m record;
begin
 select * into h from shoe_test.head where owner_id=account for share;
 if not found then return null; end if;
 if h.revision=p_revision then return jsonb_build_object('same',true,'revision',h.revision); end if;
 if p_revision between 1 and h.revision-1 then since:=p_revision; end if;
 for m in select * from shoe_test.ledger_tables loop
  execute format($q$select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'rev',coalesce(x.rev,$2),'body',x.body,'links',
   (select coalesce(jsonb_object_agg(k,to_jsonb(x)->k),'{}') from unnest($4::text[]) k))),'[]') from shoe_test.%I x where x.owner_id=$1 and coalesce(x.rev,$2)>$3$q$,m.tbl)
   into part using account,h.revision,since,m.links;
  result:=result||jsonb_build_object(m.tbl,part);
 end loop;
 return jsonb_build_object('revision',h.revision,'write_id',h.write_id,'payload',jsonb_build_object('version',2,'since',since,'salt',h.salt,'manifest',h.manifest,'rows',result));
end $fn$;

-- 保存：只写变动的记录，旧内容存进历史
create function public.inventory_v3_inc_test_save(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb language plpgsql set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_test_allowed(); h shoe_test.head%rowtype; inserted integer:=0; next integer; n bigint; m record; ups jsonb; dels jsonb;
 keep constant integer:=100; names text[]:=(select array_agg(tbl) from shoe_test.ledger_tables);
begin
 if p_expected is null or p_expected<0 or p_expected>=2147483647 or p_write_id is null or p_payload is null
  or octet_length(p_payload::text)>16777216 or p_payload->>'version' is distinct from '2'
  or jsonb_typeof(p_payload->'upserts') is distinct from 'object' or jsonb_typeof(p_payload->'deletes') is distinct from 'object'
  or jsonb_typeof(p_payload->'counts') is distinct from 'object' or not(p_payload ?& array['salt','manifest'])
  or (p_payload->'upserts')-names<>'{}' or (p_payload->'deletes')-names<>'{}'
  then raise exception 'invalid encrypted payload' using errcode='22023'; end if;
 next:=p_expected+1;
 if p_expected=0 then
  insert into shoe_test.head(owner_id,revision,write_id,salt,manifest) values(account,1,p_write_id,p_payload->>'salt',p_payload->>'manifest') on conflict(owner_id) do nothing;
  get diagnostics inserted=row_count;
 end if;
 select * into h from shoe_test.head where owner_id=account for update;
 if inserted=0 then
  if found and h.write_id=p_write_id then return jsonb_build_object('status','saved','revision',h.revision); end if;
  if not found or h.revision<>p_expected then return jsonb_build_object('status','conflict'); end if;
  if h.salt is distinct from p_payload->>'salt' then raise exception 'data key rotation not supported' using errcode='22023'; end if;
  insert into shoe_test.head_history values(account,h.revision,h.write_id,h.salt,h.manifest,h.saved_at);
  update shoe_test.head set revision=next,write_id=p_write_id,manifest=p_payload->>'manifest',saved_at=now() where owner_id=account;
 end if;
 for m in select * from shoe_test.ledger_tables loop
  ups:=coalesce(p_payload->'upserts'->m.tbl,'[]'); dels:=coalesce(p_payload->'deletes'->m.tbl,'[]');
  -- 旧格式的记录都是在当前版本整包写入的
  execute format('update shoe_test.%I set rev=$2 where owner_id=$1 and rev is null',m.tbl) using account,h.revision;
  if ups<>'[]' or dels<>'[]' then
   execute format($q$insert into shoe_test.row_history select $1,%L,x.id,x.rev,x.body,(select coalesce(jsonb_object_agg(k,to_jsonb(x)->k),'{}') from unnest($5::text[]) k),$4
    from shoe_test.%I x where x.owner_id=$1 and x.id in(select jsonb_array_elements_text($3) union all select r->>'id' from jsonb_array_elements($2) r)$q$,m.tbl,m.tbl) using account,ups,dels,next,m.links;
   execute format('delete from shoe_test.%I where owner_id=$1 and id in(select jsonb_array_elements_text($2))',m.tbl) using account,dels;
   execute format('insert into shoe_test.%I(owner_id,id,body,rev%s) select $1,r->>''id'',r->>''body'',$3%s from jsonb_array_elements($2) r on conflict(owner_id,id) do update set body=excluded.body,rev=excluded.rev%s',m.tbl,
    (select coalesce(string_agg(format(',%I',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o)),
    (select coalesce(string_agg(format(',r->''links''->>%L',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o)),
    (select coalesce(string_agg(format(',%1$I=excluded.%1$I',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o))) using account,ups,next;
  end if;
  execute format('select count(*) from shoe_test.%I where owner_id=$1',m.tbl) into n using account;
  if n is distinct from (p_payload->'counts'->>m.tbl)::bigint then raise exception 'record count mismatch' using errcode='22023'; end if;
 end loop;
 delete from shoe_test.head_history where owner_id=account and revision<next-keep;
 delete from shoe_test.row_history where owner_id=account and replaced_at<=next-keep;
 return jsonb_build_object('status','saved','revision',next);
end $fn$;

create function public.inventory_v3_inc_test_history() returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'saved_at',saved_at) order by revision desc),'[]') from shoe_test.head_history where owner_id=public.inventory_v3_inc_test_allowed()
$fn$;

-- 读取某个历史版本；只读
create function public.inventory_v3_inc_test_load_at(p_revision integer) returns jsonb language plpgsql stable set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_test_allowed(); h shoe_test.head_history%rowtype; result jsonb:='{}'; part jsonb; m record;
begin
 select * into h from shoe_test.head_history where owner_id=account and revision=p_revision;
 if not found then return null; end if;
 for m in select * from shoe_test.ledger_tables loop
  execute format($q$select coalesce(jsonb_agg(v),'[]') from(
   select jsonb_build_object('id',x.id,'rev',x.rev,'body',x.body,'links',(select coalesce(jsonb_object_agg(k,to_jsonb(x)->k),'{}') from unnest($3::text[]) k)) v from shoe_test.%I x where x.owner_id=$1 and x.rev<=$2
   union all select jsonb_build_object('id',id,'rev',rev,'body',body,'links',links) from shoe_test.row_history where owner_id=$1 and tbl=%L and rev<=$2 and replaced_at>$2) z$q$,m.tbl,m.tbl) into part using account,p_revision,m.links;
  result:=result||jsonb_build_object(m.tbl,part);
 end loop;
 return jsonb_build_object('revision',h.revision,'write_id',h.write_id,'saved_at',h.saved_at,'payload',jsonb_build_object('version',2,'since',0,'salt',h.salt,'manifest',h.manifest,'rows',result));
end $fn$;

do $do$ declare f text; begin
 foreach f in array array['_allowed()','_load(integer)','_save(integer,uuid,jsonb)','_history()','_load_at(integer)'] loop
  execute 'revoke all on function public.inventory_v3_inc_test'||f||' from public,anon';
  execute 'grant execute on function public.inventory_v3_inc_test'||f||' to authenticated';
 end loop;
end $do$;
