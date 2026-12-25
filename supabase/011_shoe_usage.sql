-- 按钮使用次数。单独一个 schema，不碰业务账套；只存用户、角色、按钮编号、日期、次数和最后时间，不存业务内容。
-- 只有开发者账号能看、能开关、能清理，判断是谁的办法和访问一览一样。默认关闭。
create schema inventory_v3_usage_private;
revoke all on schema inventory_v3_usage_private from public;
grant usage on schema inventory_v3_usage_private to anon,authenticated;

create table inventory_v3_usage_private.state(id integer primary key check(id=1),is_on boolean not null default false,epoch integer not null default 0);
insert into inventory_v3_usage_private.state(id) values(1);
create table inventory_v3_usage_private.switches(at timestamptz primary key,is_on boolean not null);
-- who：登录账号的编号；没有登录的只分「demo 体验」和「gate 未登录」
create table inventory_v3_usage_private.who_epochs(who text primary key,epoch integer not null);
create table inventory_v3_usage_private.batches(batch_id uuid primary key,received_at timestamptz not null default pg_catalog.clock_timestamp());
create index usage_batches_received on inventory_v3_usage_private.batches(received_at);
create table inventory_v3_usage_private.daily(
 who text not null,role text not null check(role in('owner','warehouse','demo','gate')),day date not null,button text not null,
 clicks bigint not null,done bigint not null,last_at timestamptz not null,primary key(who,day,button));
create index usage_daily_day on inventory_v3_usage_private.daily(day);
create table inventory_v3_usage_private.minute_quota(minute_at timestamptz primary key,tally integer not null);
alter table inventory_v3_usage_private.state enable row level security;
alter table inventory_v3_usage_private.switches enable row level security;
alter table inventory_v3_usage_private.who_epochs enable row level security;
alter table inventory_v3_usage_private.batches enable row level security;
alter table inventory_v3_usage_private.daily enable row level security;
alter table inventory_v3_usage_private.minute_quota enable row level security;
revoke all on all tables in schema inventory_v3_usage_private from public,anon,authenticated;

create function inventory_v3_usage_private.is_developer() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from inventory_v3_visits_private.owner_binding b where b.id=1 and b.owner_id=auth.uid())
$$;
-- 用户由服务器认定，网页不能冒充别人
create function inventory_v3_usage_private.whoami(p_env text) returns text language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid()::text,case when p_env='demo' then 'demo' else 'gate' end)
$$;
create function inventory_v3_usage_private.epoch_of(p_who text) returns text language sql stable security definer set search_path='' as $$
 select s.epoch||'.'||coalesce((select w.epoch from inventory_v3_usage_private.who_epochs w where w.who=p_who),0) from inventory_v3_usage_private.state s where s.id=1
$$;

create function inventory_v3_usage_private.status(p_env text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 return jsonb_build_object(
  'on',(select s.is_on from inventory_v3_usage_private.state s where s.id=1) and not inventory_v3_usage_private.is_developer(), -- 开发者自己的点击不算
  'epoch',inventory_v3_usage_private.epoch_of(inventory_v3_usage_private.whoami(p_env)));
end $$;

create function inventory_v3_usage_private.add_batch(p_batch uuid,p_epoch text,p_env text,p_rows jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me text:=inventory_v3_usage_private.whoami(p_env); my_role text; now_at timestamptz:=pg_catalog.clock_timestamp(); today date; n integer; enabled boolean;
begin
 -- 和「清理」「开关」排队，避免清理时又写进去
 select s.is_on into enabled from inventory_v3_usage_private.state s where s.id=1 for share;
 if not enabled or inventory_v3_usage_private.is_developer() then return inventory_v3_usage_private.status(p_env)||'{"status":"off"}'; end if;
 if p_epoch is distinct from inventory_v3_usage_private.epoch_of(me) then return inventory_v3_usage_private.status(p_env)||'{"status":"cleared"}'; end if;
 if p_batch is null or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>3000 or octet_length(p_rows::text)>400000 then return inventory_v3_usage_private.status(p_env)||'{"status":"invalid"}'; end if;
 if auth.uid() is null then -- 没登录的谁都能调用，限制每分钟的量
  if jsonb_array_length(p_rows)>600 then return inventory_v3_usage_private.status(p_env)||'{"status":"invalid"}'; end if;
  insert into inventory_v3_usage_private.minute_quota as q(minute_at,tally) values(pg_catalog.date_trunc('minute',now_at),1)
   on conflict(minute_at) do update set tally=q.tally+1 where q.tally<120 returning q.tally into n;
  if n is null then return inventory_v3_usage_private.status(p_env)||'{"status":"busy"}'; end if;
  if n=1 then delete from inventory_v3_usage_private.minute_quota where minute_at<now_at-interval '1 day'; end if;
  my_role:=me;
 elsif exists(select 1 from shoe_prod.warehouse_accounts a where a.actor_id=auth.uid()) then my_role:='warehouse';
 else my_role:='owner'; end if;
 -- 同一批只算一次：批号和次数在同一步里写，重传时批号已经在了
 insert into inventory_v3_usage_private.batches(batch_id) values(p_batch) on conflict do nothing;
 get diagnostics n=row_count;
 if n=0 then return inventory_v3_usage_private.status(p_env)||'{"status":"ok","again":true}'; end if;
 delete from inventory_v3_usage_private.batches where received_at<now_at-interval '90 days';
 today:=(now_at at time zone 'Asia/Shanghai')::date;
 insert into inventory_v3_usage_private.daily as x(who,role,day,button,clicks,done,last_at)
 select me,my_role,least(r.day,today),r.button,sum(r.clicks),sum(r.done),max(least(r.last_at,now_at))
 from(
  select case when pg_input_is_valid(v->>0,'date') then (v->>0)::date end as day,v->>1 as button,
   case when (v->>2)~'^[0-9]{1,5}$' then (v->>2)::bigint end as clicks,
   case when (v->>3)~'^[0-9]{1,5}$' then (v->>3)::bigint end as done,
   case when pg_input_is_valid(v->>4,'timestamptz') then (v->>4)::timestamptz end as last_at
  from jsonb_array_elements(p_rows) v where jsonb_typeof(v)='array'
 ) r
 where r.day between today-61 and today+1 and r.button~'^[a-z][A-Za-z]{0,30}\.[A-Za-z0-9-]{1,40}$'
  and r.clicks+r.done>0 -- 点完正好上传，成功会落在下一批，所以允许只有成功
  and r.last_at>now_at-interval '62 days'
  -- 每个用户的按钮种类有上限，防止有人乱传编号
  and (exists(select 1 from inventory_v3_usage_private.daily o where o.who=me and o.button=r.button)
   or (select count(distinct o.button) from inventory_v3_usage_private.daily o where o.who=me)<1500)
 group by 3,4
 on conflict(who,day,button) do update set clicks=x.clicks+excluded.clicks,done=x.done+excluded.done,last_at=greatest(x.last_at,excluded.last_at);
 return inventory_v3_usage_private.status(p_env)||'{"status":"ok"}';
end $$;

create function inventory_v3_usage_private.read_all(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not inventory_v3_usage_private.is_developer() then return '{"status":"locked"}'; end if;
 return jsonb_build_object('status','ok',
  'on',(select s.is_on from inventory_v3_usage_private.state s where s.id=1),
  'switches',(select coalesce(jsonb_agg(jsonb_build_array(w.at,w.is_on) order by w.at),'[]') from inventory_v3_usage_private.switches w),
  'users',(select coalesce(jsonb_agg(jsonb_build_object('who',q.who,'role',q.role,'name',
     case q.role when 'warehouse' then (select a.username from shoe_prod.warehouse_accounts a where a.actor_id::text=q.who limit 1)
      when 'owner' then (select left(split_part(u.email,'@',1),2)||'***' from auth.users u where u.id::text=q.who) end,
     'boss',case q.role when 'warehouse' then (select left(split_part(u.email,'@',1),2)||'***' from shoe_prod.warehouse_accounts a join auth.users u on u.id=a.owner_id where a.actor_id::text=q.who limit 1) end) order by q.role,q.who),'[]')
    from(select distinct y.who,y.role from inventory_v3_usage_private.daily y) q),
  'rows',(select coalesce(jsonb_agg(jsonb_build_array(q.who,q.button,q.clicks,q.done,q.last_at)),'[]') from(
    select z.who,z.button,sum(z.clicks) clicks,sum(z.done) done,max(z.last_at) last_at from inventory_v3_usage_private.daily z
    where (p_from is null or z.day>=p_from) and (p_to is null or z.day<=p_to) group by z.who,z.button) q));
end $$;

create function inventory_v3_usage_private.turn(p_on boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare old boolean;
begin
 if not inventory_v3_usage_private.is_developer() then return '{"status":"locked"}'; end if;
 select s.is_on into old from inventory_v3_usage_private.state s where s.id=1 for update;
 if p_on is not null and old<>p_on then
  update inventory_v3_usage_private.state set is_on=p_on where id=1;
  insert into inventory_v3_usage_private.switches values(pg_catalog.clock_timestamp(),p_on);
 end if;
 return jsonb_build_object('status','ok','on',coalesce(p_on,old));
end $$;

create function inventory_v3_usage_private.clear_usage(p_who text) returns jsonb language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not inventory_v3_usage_private.is_developer() then return '{"status":"locked"}'; end if;
 perform 1 from inventory_v3_usage_private.state s where s.id=1 for update;
 if p_who is null then
  delete from inventory_v3_usage_private.daily where day is not null;
  get diagnostics n=row_count;
  update inventory_v3_usage_private.state set epoch=epoch+1 where id=1;
  delete from inventory_v3_usage_private.switches where at is not null;
  insert into inventory_v3_usage_private.switches select pg_catalog.clock_timestamp(),true from inventory_v3_usage_private.state s where s.id=1 and s.is_on;
 else
  delete from inventory_v3_usage_private.daily d where d.who=p_who;
  get diagnostics n=row_count;
  insert into inventory_v3_usage_private.who_epochs as w values(p_who,1) on conflict(who) do update set epoch=w.epoch+1;
 end if;
 return jsonb_build_object('status','ok','deleted',n);
end $$;

create function public.inventory_v3_usage_status(p_env text) returns jsonb language sql stable set search_path='' as $$ select inventory_v3_usage_private.status(p_env) $$;
create function public.inventory_v3_usage_add(p_batch uuid,p_epoch text,p_env text,p_rows jsonb) returns jsonb language sql set search_path='' as $$ select inventory_v3_usage_private.add_batch(p_batch,p_epoch,p_env,p_rows) $$;
create function public.inventory_v3_usage_read(p_from date,p_to date) returns jsonb language sql stable set search_path='' as $$ select inventory_v3_usage_private.read_all(p_from,p_to) $$;
create function public.inventory_v3_usage_switch(p_on boolean) returns jsonb language sql set search_path='' as $$ select inventory_v3_usage_private.turn(p_on) $$;
create function public.inventory_v3_usage_clear(p_who text) returns jsonb language sql set search_path='' as $$ select inventory_v3_usage_private.clear_usage(p_who) $$;

revoke all on all functions in schema inventory_v3_usage_private from public,anon,authenticated;
revoke all on function public.inventory_v3_usage_status(text),public.inventory_v3_usage_add(uuid,text,text,jsonb),public.inventory_v3_usage_read(date,date),public.inventory_v3_usage_switch(boolean),public.inventory_v3_usage_clear(text) from public,anon,authenticated;
grant execute on function inventory_v3_usage_private.status(text),inventory_v3_usage_private.add_batch(uuid,text,text,jsonb),public.inventory_v3_usage_status(text),public.inventory_v3_usage_add(uuid,text,text,jsonb) to anon,authenticated;
grant execute on function inventory_v3_usage_private.read_all(date,date),inventory_v3_usage_private.turn(boolean),inventory_v3_usage_private.clear_usage(text),public.inventory_v3_usage_read(date,date),public.inventory_v3_usage_switch(boolean),public.inventory_v3_usage_clear(text) to authenticated;
