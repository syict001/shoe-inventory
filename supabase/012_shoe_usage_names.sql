-- 使用统计：分清店主和其他注册用户。只加一张表、换掉一个只读的查询函数；已有次数不变，权限不变。
create table inventory_v3_usage_private.main_owner(id integer primary key check(id=1),owner_id uuid not null);
alter table inventory_v3_usage_private.main_owner enable row level security;
revoke all on inventory_v3_usage_private.main_owner from public,anon,authenticated;
-- 现在只有店主有正式账套，就认这个账号；有多个时不猜，留空
insert into inventory_v3_usage_private.main_owner(id,owner_id) select 1,h.owner_id from shoe_prod.head h where (select count(*) from shoe_prod.head)=1;

create or replace function inventory_v3_usage_private.read_all(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not inventory_v3_usage_private.is_developer() then return '{"status":"locked"}'; end if;
 return jsonb_build_object('status','ok',
  'on',(select s.is_on from inventory_v3_usage_private.state s where s.id=1),
  'switches',(select coalesce(jsonb_agg(jsonb_build_array(w.at,w.is_on) order by w.at),'[]') from inventory_v3_usage_private.switches w),
  'users',(select coalesce(jsonb_agg(jsonb_build_object('who',q.who,'role',q.role,'name',
     case q.role when 'warehouse' then (select a.username from shoe_prod.warehouse_accounts a where a.actor_id::text=q.who limit 1)
      when 'owner' then (select left(split_part(u.email,'@',1),2)||'***' from auth.users u where u.id::text=q.who) end,
     'main',exists(select 1 from inventory_v3_usage_private.main_owner m where m.owner_id::text=q.who),
     'since',case q.role when 'owner' then (select to_char(u.created_at at time zone 'Asia/Shanghai','YYYY-MM-DD') from auth.users u where u.id::text=q.who) end,
     'boss',case q.role when 'warehouse' then (select case when exists(select 1 from inventory_v3_usage_private.main_owner m where m.owner_id=a.owner_id) then '店主' else left(split_part(u.email,'@',1),2)||'***' end from shoe_prod.warehouse_accounts a join auth.users u on u.id=a.owner_id where a.actor_id::text=q.who limit 1) end) order by q.role,q.who),'[]')
    from(select distinct y.who,y.role from inventory_v3_usage_private.daily y) q),
  'rows',(select coalesce(jsonb_agg(jsonb_build_array(q.who,q.button,q.clicks,q.done,q.last_at)),'[]') from(
    select z.who,z.button,sum(z.clicks) clicks,sum(z.done) done,max(z.last_at) last_at from inventory_v3_usage_private.daily z
    where (p_from is null or z.day>=p_from) and (p_to is null or z.day<=p_to) group by z.who,z.button) q));
end $$;
