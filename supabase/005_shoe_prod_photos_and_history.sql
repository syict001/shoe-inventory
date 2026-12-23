-- 照片单独存放，历史版本保留更久（shoe_prod）。只新增一张表和三个函数，并替换保存函数里清理历史的部分；不改已有数据。
create table shoe_prod.photos(owner_id uuid not null references shoe_prod.head(owner_id) on delete cascade,id text not null check(length(id) between 1 and 256),
 body text not null check(length(body)<=400000 and body ~ '^[A-Za-z0-9+/]+={0,2}[.][A-Za-z0-9+/]+={0,2}$'),created_at timestamptz not null default now(),primary key(owner_id,id));
alter table shoe_prod.photos enable row level security;
revoke all on shoe_prod.photos from public,anon,authenticated;
grant select,insert,update on shoe_prod.photos to authenticated;
create policy owner_only on shoe_prod.photos for all to authenticated using(owner_id=(select public.inventory_v3_inc_prod_allowed())) with check(owner_id=(select public.inventory_v3_inc_prod_allowed()));

-- 照片在手机上加密后才上传，服务器看不到内容
create function public.inventory_v3_inc_prod_photo_put(p_id text,p_body text) returns boolean language sql set search_path=pg_catalog as $fn$
 insert into shoe_prod.photos(owner_id,id,body) values(public.inventory_v3_inc_prod_allowed(),p_id,p_body) on conflict(owner_id,id) do update set body=excluded.body returning true
$fn$;
create function public.inventory_v3_inc_prod_photo_get(p_ids text[]) returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select coalesce(jsonb_object_agg(id,body),'{}') from (select id,body from shoe_prod.photos where owner_id=public.inventory_v3_inc_prod_allowed() and id=any(p_ids[1:20])) x
$fn$;
create function public.inventory_v3_inc_prod_photo_ids() returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select coalesce(jsonb_agg(id),'[]') from shoe_prod.photos where owner_id=public.inventory_v3_inc_prod_allowed()
$fn$;
do $do$ declare f text; begin
 foreach f in array array['photo_put(text,text)','photo_get(text[])','photo_ids()'] loop
  execute 'revoke all on function public.inventory_v3_inc_prod_'||f||' from public,anon';
  execute 'grant execute on function public.inventory_v3_inc_prod_'||f||' to authenticated';
 end loop;
end $do$;

-- 与 002 相同，只改了最后清理历史的部分
create or replace function public.inventory_v3_inc_prod_save(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb language plpgsql set search_path=pg_catalog as $fn$
declare account uuid:=public.inventory_v3_inc_prod_allowed(); h shoe_prod.head%rowtype; inserted integer:=0; next integer; n bigint; m record; ups jsonb; dels jsonb;
 keep constant integer:=100; gone integer[]; names text[]:=(select array_agg(tbl) from shoe_prod.ledger_tables);
begin
 if p_expected is null or p_expected<0 or p_expected>=2147483647 or p_write_id is null or p_payload is null
  or octet_length(p_payload::text)>16777216 or p_payload->>'version' is distinct from '2'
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
  if n is distinct from (p_payload->'counts'->>m.tbl)::bigint then raise exception 'record count mismatch' using errcode='22023'; end if;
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
