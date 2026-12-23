-- 账套变大后仍然好用（shoe_prod）：清单分段存、整本分页读、历史版本只给变动。
-- 只加一张表和三个函数，并更新保存函数（单次上限 64 MB，兼容旧网页）。不改已有数据，权限和其他账本表一样。
create table shoe_prod.manifest_parts(owner_id uuid not null references shoe_prod.head(owner_id) on delete cascade,id text not null check(length(id) between 1 and 256),
 body text not null check(body ~ '^[A-Za-z0-9+/]{16}[.][A-Za-z0-9+/]+=*$'),rev integer,primary key(owner_id,id));
alter table shoe_prod.manifest_parts enable row level security;
revoke all on shoe_prod.manifest_parts from public,anon,authenticated;
grant select,insert,update,delete on shoe_prod.manifest_parts to authenticated;
create policy owner_only on shoe_prod.manifest_parts for all to authenticated using(owner_id=(select public.inventory_v3_inc_prod_allowed())) with check(owner_id=(select public.inventory_v3_inc_prod_allowed()));
insert into shoe_prod.ledger_tables(tbl,links) values('manifest_parts','{}');

create or replace function public.inventory_v3_inc_prod_save(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb language plpgsql set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_prod_allowed(); h shoe_prod.head%rowtype; inserted integer:=0; next integer; n bigint; m record; ups jsonb; dels jsonb;
 keep constant integer:=100; gone integer[]; names text[]:=(select array_agg(tbl) from shoe_prod.ledger_tables);
begin
 if p_expected is null or p_expected<0 or p_expected>=2147483647 or p_write_id is null or p_payload is null
  or octet_length(p_payload::text)>67108864 or p_payload->>'version' is distinct from '2'
  or jsonb_typeof(p_payload->'upserts') is distinct from 'object' or jsonb_typeof(p_payload->'deletes') is distinct from 'object'
  or jsonb_typeof(p_payload->'counts') is distinct from 'object' or not(p_payload ?& array['salt','manifest'])
  or (p_payload->'upserts')-names<>'{}' or (p_payload->'deletes')-names<>'{}'
  then raise exception 'invalid encrypted payload' using errcode='22023'; end if;
 next:=p_expected+1;
 if p_expected=0 then
  insert into shoe_prod.head(owner_id,revision,write_id,salt,manifest) values(account,1,p_write_id,p_payload->>'salt',p_payload->>'manifest') on conflict(owner_id) do nothing;
  get diagnostics inserted=row_count;
 end if;
 select * into h from shoe_prod.head where owner_id=account for update;
 if inserted=0 then
  if found and h.write_id=p_write_id then return jsonb_build_object('status','saved','revision',h.revision); end if;
  if not found or h.revision<>p_expected then return jsonb_build_object('status','conflict'); end if;
  if h.salt is distinct from p_payload->>'salt' then raise exception 'data key rotation not supported' using errcode='22023'; end if;
  insert into shoe_prod.head_history values(account,h.revision,h.write_id,h.salt,h.manifest,h.saved_at);
  update shoe_prod.head set revision=next,write_id=p_write_id,manifest=p_payload->>'manifest',saved_at=now() where owner_id=account;
 end if;
 -- 网页旧版不传 manifest_parts 的数量，按 0 算；旧版不会读写分段清单
 for m in select * from shoe_prod.ledger_tables loop
  ups:=coalesce(p_payload->'upserts'->m.tbl,'[]'); dels:=coalesce(p_payload->'deletes'->m.tbl,'[]');
  -- 旧格式的记录都是在当前版本整包写入的
  execute format('update shoe_prod.%I set rev=$2 where owner_id=$1 and rev is null',m.tbl) using account,h.revision;
  if ups<>'[]' or dels<>'[]' then
   execute format($q$insert into shoe_prod.row_history select $1,%L,x.id,x.rev,x.body,(select coalesce(jsonb_object_agg(k,to_jsonb(x)->k),'{}') from unnest($5::text[]) k),$4
    from shoe_prod.%I x where x.owner_id=$1 and x.id in(select jsonb_array_elements_text($3) union all select r->>'id' from jsonb_array_elements($2) r)$q$,m.tbl,m.tbl) using account,ups,dels,next,m.links;
   execute format('delete from shoe_prod.%I where owner_id=$1 and id in(select jsonb_array_elements_text($2))',m.tbl) using account,dels;
   execute format('insert into shoe_prod.%I(owner_id,id,body,rev%s) select $1,r->>''id'',r->>''body'',$3%s from jsonb_array_elements($2) r on conflict(owner_id,id) do update set body=excluded.body,rev=excluded.rev%s',m.tbl,
    (select coalesce(string_agg(format(',%I',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o)),
    (select coalesce(string_agg(format(',r->''links''->>%L',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o)),
    (select coalesce(string_agg(format(',%1$I=excluded.%1$I',k),'' order by o),'') from unnest(m.links) with ordinality u(k,o))) using account,ups,next;
  end if;
  execute format('select count(*) from shoe_prod.%I where owner_id=$1',m.tbl) into n using account;
  if n is distinct from coalesce((p_payload->'counts'->>m.tbl)::bigint,case when m.tbl='manifest_parts' then 0 end) then raise exception 'record count mismatch' using errcode='22023'; end if;
 end loop;
 -- 最近 100 版都留；更早的每天只留最后一版，留 60 天。删掉一版时，顺带删掉只有它用到的旧内容
 with dropped as(
  delete from shoe_prod.head_history v where v.owner_id=account and v.revision<next-keep and(v.saved_at<now()-interval '60 days'
   or exists(select 1 from shoe_prod.head_history l where l.owner_id=account and l.revision>v.revision and (l.saved_at at time zone 'Asia/Shanghai')::date=(v.saved_at at time zone 'Asia/Shanghai')::date))
  returning v.revision)
 select array_agg(revision) into gone from dropped;
 if gone is not null then
  delete from shoe_prod.row_history r where r.owner_id=account
   and exists(select 1 from unnest(gone) g where r.rev<=g and r.replaced_at>g)
   and not exists(select 1 from shoe_prod.head_history k where k.owner_id=account and k.revision>=r.rev and k.revision<r.replaced_at);
 end if;
 return jsonb_build_object('status','saved','revision',next);
end $fn$;

-- 整本下载的第一步：版本、总清单和每张表有几条。没有账套时返回空
create function public.inventory_v3_inc_prod_load_start() returns jsonb language plpgsql stable set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_prod_allowed(); h shoe_prod.head%rowtype; counts jsonb:='{}'; n bigint; m record;
begin
 select * into h from shoe_prod.head where owner_id=account;
 if not found then return null; end if;
 for m in select * from shoe_prod.ledger_tables loop
  execute format('select count(*) from shoe_prod.%I where owner_id=$1',m.tbl) into n using account;
  counts:=counts||jsonb_build_object(m.tbl,n);
 end loop;
 return jsonb_build_object('revision',h.revision,'write_id',h.write_id,'salt',h.salt,'manifest',h.manifest,'counts',counts);
end $fn$;

-- 按编号往后取一页，每页最多 2000 条。取的过程中别的设备又存了单，由最后一次“只取变动”补齐
create function public.inventory_v3_inc_prod_load_page(p_table text,p_after text,p_limit integer) returns json language plpgsql stable set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_prod_allowed(); m record; part json;
begin
 select * into m from shoe_prod.ledger_tables where tbl=p_table;
 if not found or p_limit is null or p_limit not between 1 and 2000 then raise exception 'invalid page' using errcode='22023'; end if;
 execute format('select coalesce(json_agg(json_build_object(''id'',x.id,''rev'',coalesce(x.rev,$4),''body'',x.body,''links'',json_build_object(%s)) order by x.id),''[]'') from(select * from shoe_prod.%I where owner_id=$1 and id>$2 order by id limit $3) x',
  (select coalesce(string_agg(format('%L,x.%I',k,k),',' order by o),'') from unnest(m.links) with ordinality u(k,o)),m.tbl)
  into part using account,coalesce(p_after,''),p_limit,(select revision from shoe_prod.head where owner_id=account);
 return part;
end $fn$;

-- 看历史版本：只给后来改过或删掉的旧内容，没改过的本机已经有了
create function public.inventory_v3_inc_prod_load_past(p_revision integer) returns jsonb language plpgsql stable set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_prod_allowed(); h shoe_prod.head_history%rowtype; rows jsonb;
begin
 select * into h from shoe_prod.head_history where owner_id=account and revision=p_revision;
 if not found then return null; end if;
 select coalesce(jsonb_object_agg(t.tbl,coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'rev',r.rev,'body',r.body,'links',r.links))
  from shoe_prod.row_history r where r.owner_id=account and r.tbl=t.tbl and r.rev<=p_revision and r.replaced_at>p_revision),'[]')),'{}') into rows from shoe_prod.ledger_tables t;
 return jsonb_build_object('revision',h.revision,'write_id',h.write_id,'saved_at',h.saved_at,'payload',jsonb_build_object('version',2,'since',p_revision,'salt',h.salt,'manifest',h.manifest,'rows',rows));
end $fn$;
do $do$ declare f text; begin
 foreach f in array array['load_start()','load_page(text,text,integer)','load_past(integer)'] loop
  execute 'revoke all on function public.inventory_v3_inc_prod_'||f||' from public,anon';
  execute 'grant execute on function public.inventory_v3_inc_prod_'||f||' to authenticated';
 end loop;
end $do$;
