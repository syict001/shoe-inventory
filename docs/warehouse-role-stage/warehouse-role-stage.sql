-- Staging foundation only. Do not apply to production until the encrypted
-- owner save/reconciliation integration and account onboarding are tested.
begin;
create schema warehouse_stage;
revoke all on schema warehouse_stage from public, anon, authenticated;
create table warehouse_stage.shops (
  id uuid primary key,
  owner_id uuid not null unique references auth.users(id),
  revision bigint not null default 0 check (revision >= 0)
);
create table warehouse_stage.members (
  shop_id uuid not null references warehouse_stage.shops(id),
  actor_id uuid not null references auth.users(id),
  active boolean not null default true,
  primary key (shop_id, actor_id)
);
-- Only picking identifiers and counts. No customer/contact or financial fields.
create table warehouse_stage.stock (
  shop_id uuid not null references warehouse_stage.shops(id),
  stock_id uuid not null,
  model text not null check (length(model) between 1 and 120),
  color text not null check (length(color) between 1 and 48),
  size text not null check (length(size) between 1 and 24),
  on_hand integer not null check (on_hand >= 0),
  reserved integer not null check (reserved >= 0 and reserved <= on_hand),
  primary key (shop_id, stock_id)
);
create table warehouse_stage.tasks (
  shop_id uuid not null references warehouse_stage.shops(id),
  task_id uuid not null,
  order_no text not null check (length(order_no) between 1 and 48),
  state text not null default 'ready' check (state in ('ready','shipped','cancelled')),
  shipped_at timestamptz,
  shipped_by uuid references auth.users(id),
  check ((state='shipped' and shipped_at is not null and shipped_by is not null)
      or (state<>'shipped' and shipped_at is null and shipped_by is null)),
  primary key (shop_id, task_id),
  unique (shop_id, order_no)
);
create table warehouse_stage.lines (
  shop_id uuid not null,
  task_id uuid not null,
  stock_id uuid not null,
  qty integer not null check (qty between 1 and 1000000),
  primary key (shop_id, task_id, stock_id),
  foreign key (shop_id, task_id) references warehouse_stage.tasks(shop_id, task_id),
  foreign key (shop_id, stock_id) references warehouse_stage.stock(shop_id, stock_id)
);
create table warehouse_stage.dispatch_events (
  shop_id uuid not null,
  task_id uuid not null,
  revision bigint not null check (revision>0),
  happened_at timestamptz not null,
  primary key (shop_id, task_id),
  unique (shop_id, revision),
  foreign key (shop_id,task_id) references warehouse_stage.tasks(shop_id,task_id)
);
alter table warehouse_stage.shops enable row level security;
alter table warehouse_stage.members enable row level security;
alter table warehouse_stage.stock enable row level security;
alter table warehouse_stage.tasks enable row level security;
alter table warehouse_stage.lines enable row level security;
alter table warehouse_stage.dispatch_events enable row level security;
revoke all on all tables in schema warehouse_stage from public, anon, authenticated;


alter table warehouse_stage.members
 add column username text unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
 add column session_after timestamptz not null default '-infinity';
create unique index warehouse_member_actor_uq on warehouse_stage.members(actor_id);
-- Use session creation, not access-token issuance: refreshing a pre-reset
-- session does not make it new. Missing or revoked sessions fail closed.
create function warehouse_stage.live_session(p_actor uuid,p_after timestamptz)
returns boolean language sql stable set search_path=pg_catalog as $$
 select exists (
  select 1 from auth.sessions s
  where s.user_id=p_actor and s.id::text=auth.jwt()->>'session_id'
    and s.created_at>=p_after
 )
$$;
revoke all on function warehouse_stage.live_session(uuid,timestamptz) from public,anon,authenticated;

create function public.inventory_warehouse_stage_owner_members()
returns table(username text,active boolean)
language sql stable security definer set search_path=pg_catalog as $$
 select m.username,m.active
 from warehouse_stage.shops s join warehouse_stage.members m on m.shop_id=s.id
 where s.owner_id=auth.uid() and warehouse_stage.live_session(auth.uid(),'-infinity')
 and m.username is not null order by m.username
$$;

-- The Edge handler resolves the caller with Auth and provides only that ID.
-- Execute for the service role only, after Auth creates a distinct principal.
create function public.inventory_warehouse_stage_enrol(p_owner uuid,p_actor uuid,p_username text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid;
begin
 select id into target from warehouse_stage.shops where owner_id=p_owner for update;
 if not found or p_actor=p_owner or p_actor is null or exists (
  select 1 from warehouse_stage.shops where owner_id=p_actor
 ) or exists(select 1 from warehouse_stage.members where actor_id=p_owner) then
  raise exception using errcode='42501',message='warehouse enrollment denied';
 end if;
 if p_username is null or p_username !~ '^[a-z0-9][a-z0-9._-]{2,31}$' then
  raise exception using errcode='22023',message='invalid warehouse username';
 end if;
 insert into warehouse_stage.members(shop_id,actor_id,username,session_after)
 values(target,p_actor,p_username,clock_timestamp());
end
$$;

create function public.inventory_warehouse_stage_owner_disable(p_username text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not warehouse_stage.live_session(auth.uid(),'-infinity') then
   raise exception using errcode='42501',message='warehouse account management denied';
 end if;
 update warehouse_stage.members m set active=false, session_after=clock_timestamp()
 where m.username=p_username and exists(
   select 1 from warehouse_stage.shops s where s.id=m.shop_id and s.owner_id=auth.uid()
 );
 return found;
end
$$;

revoke all on function public.inventory_warehouse_stage_owner_members(),public.inventory_warehouse_stage_enrol(uuid,uuid,text),public.inventory_warehouse_stage_owner_disable(text) from public,anon,authenticated;
grant execute on function public.inventory_warehouse_stage_owner_members(),public.inventory_warehouse_stage_owner_disable(text) to authenticated;
grant execute on function public.inventory_warehouse_stage_enrol(uuid,uuid,text) to service_role;

create function public.inventory_warehouse_stage_shops()
returns table(shop_id uuid) language sql stable security definer set search_path=pg_catalog
as $$
 select m.shop_id from warehouse_stage.members m
 where m.actor_id=auth.uid() and m.active and warehouse_stage.live_session(m.actor_id,m.session_after)
 order by m.shop_id
$$;

create function public.inventory_warehouse_stage_stock(p_shop uuid,p_offset integer default 0)
returns table(model text, color text, size text, available integer)
language sql stable security definer set search_path=pg_catalog as $$
 select s.model,s.color,s.size,s.on_hand-s.reserved
 from warehouse_stage.stock s
 where s.shop_id=p_shop and exists(
  select 1 from warehouse_stage.members m where m.shop_id=p_shop and m.actor_id=auth.uid() and m.active and warehouse_stage.live_session(m.actor_id,m.session_after)
 )
 order by s.model,s.color,s.size,s.stock_id
 limit 100 offset greatest(p_offset,0)
$$;

create function public.inventory_warehouse_stage_pick(p_shop uuid,p_offset integer default 0)
returns table(task_id uuid,order_no text,state text,shipped_at timestamptz,items jsonb)
language sql stable security definer set search_path=pg_catalog as $$
 select t.task_id,t.order_no,t.state,t.shipped_at,(
  select coalesce(jsonb_agg(jsonb_build_object('model',s.model,'color',s.color,'size',s.size,'qty',l.qty) order by s.model,s.color,s.size),'[]'::jsonb)
  from warehouse_stage.lines l
  join warehouse_stage.stock s on s.shop_id=l.shop_id and s.stock_id=l.stock_id
  where l.shop_id=t.shop_id and l.task_id=t.task_id
 )
 from warehouse_stage.tasks t
 where t.shop_id=p_shop and t.state in ('ready','shipped') and exists(
  select 1 from warehouse_stage.members m where m.shop_id=p_shop and m.actor_id=auth.uid() and m.active and warehouse_stage.live_session(m.actor_id,m.session_after)
 )
 order by case t.state when 'ready' then 0 else 1 end, t.order_no desc
 limit 50 offset greatest(p_offset,0)
$$;

create function public.inventory_warehouse_stage_confirm(p_shop uuid,p_task uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 caller uuid:=auth.uid();
 task warehouse_stage.tasks%rowtype;
 revision_next bigint;
 line_count integer;
 touched integer;
 confirmed_at timestamptz;
begin
 if caller is null or p_shop is null or p_task is null then
   raise exception using errcode='42501',message='warehouse access denied';
 end if;
 -- Revocations serialize against confirmation; finance permissions are never granted.
 perform 1 from warehouse_stage.members m
 where m.shop_id=p_shop and m.actor_id=caller and m.active and warehouse_stage.live_session(m.actor_id,m.session_after) for share;
 if not found then raise exception using errcode='42501',message='warehouse access denied'; end if;
 -- All future owner-side projection writers must lock this same row first.
 perform 1 from warehouse_stage.shops s where s.id=p_shop for update;
 select * into task from warehouse_stage.tasks t where t.shop_id=p_shop and t.task_id=p_task;
 if not found or task.state='cancelled' then
   raise exception using errcode='P0002',message='dispatch task not available';
 end if;
 if task.state='shipped' then
   select e.revision into revision_next from warehouse_stage.dispatch_events e where e.shop_id=p_shop and e.task_id=p_task;
   if not found then raise exception using errcode='23514',message='dispatch event missing'; end if;
   return jsonb_build_object('status','shipped','revision',revision_next,'shipped_at',task.shipped_at);
 end if;
 select count(*) into line_count from warehouse_stage.lines l where l.shop_id=p_shop and l.task_id=p_task;
 if line_count=0 then raise exception using errcode='23514',message='dispatch task has no lines'; end if;
 update warehouse_stage.stock s set on_hand=s.on_hand-l.qty,reserved=s.reserved-l.qty
 from warehouse_stage.lines l
 where l.shop_id=p_shop and l.task_id=p_task and s.shop_id=l.shop_id and s.stock_id=l.stock_id
   and s.on_hand>=l.qty and s.reserved>=l.qty;
 get diagnostics touched=row_count;
 if touched<>line_count then raise exception using errcode='23514',message='stock or reservation mismatch'; end if;
 confirmed_at:=clock_timestamp();
 update warehouse_stage.tasks t set state='shipped',shipped_at=confirmed_at,shipped_by=caller
 where t.shop_id=p_shop and t.task_id=p_task;
 update warehouse_stage.shops s set revision=s.revision+1 where s.id=p_shop returning revision into revision_next;
 insert into warehouse_stage.dispatch_events (shop_id,task_id,revision,happened_at) values(p_shop,p_task,revision_next,confirmed_at);
 return jsonb_build_object('status','shipped','revision',revision_next,'shipped_at',confirmed_at);
end
$$;

revoke all on function public.inventory_warehouse_stage_shops() from public,anon,authenticated;
revoke all on function public.inventory_warehouse_stage_stock(uuid,integer) from public,anon,authenticated;
revoke all on function public.inventory_warehouse_stage_pick(uuid,integer) from public,anon,authenticated;
revoke all on function public.inventory_warehouse_stage_confirm(uuid,uuid) from public,anon,authenticated;
grant execute on function public.inventory_warehouse_stage_shops() to authenticated;
grant execute on function public.inventory_warehouse_stage_stock(uuid,integer) to authenticated;
grant execute on function public.inventory_warehouse_stage_pick(uuid,integer) to authenticated;
grant execute on function public.inventory_warehouse_stage_confirm(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
