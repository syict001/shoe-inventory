
begin;
create schema warehouse_test_auth;
revoke all on schema warehouse_test_auth from public,anon,authenticated;
create table warehouse_test_auth.owners(id uuid primary key references auth.users(id));
create table warehouse_test_auth.accounts(
 username text primary key check(username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
 owner_id uuid not null references warehouse_test_auth.owners(id),
 actor_id uuid not null unique references auth.users(id),
 state text not null default 'active' check(state in ('active','resetting','disabled')),
 session_after timestamptz not null default clock_timestamp(),
 reset_id uuid
);
alter table warehouse_test_auth.owners enable row level security;
alter table warehouse_test_auth.accounts enable row level security;
revoke all on all tables in schema warehouse_test_auth from public,anon,authenticated;

create function public.inventory_v3_warehouse_test_account(
 p_owner uuid,p_action text,p_username text default null,p_actor uuid default null,p_reset uuid default null
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare m warehouse_test_auth.accounts%rowtype;
begin
 if not exists(select 1 from warehouse_test_auth.owners where id=p_owner) then
  raise exception using errcode='42501',message='not a test warehouse administrator';
 end if;
 if p_action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('username',a.username,'state',a.state) order by a.username)
   from warehouse_test_auth.accounts a where owner_id=p_owner),'[]'::jsonb);
 end if;
 if p_action='create' then
  if p_actor is null or p_actor=p_owner or not exists(
   select 1 from auth.users u where u.id=p_actor and
    u.raw_app_meta_data->>'inventory_env'='warehouse_test' and
    u.email='warehouse-test.'||p_username||'@accounts.invalid'
  ) then raise exception using errcode='42501',message='not a test warehouse principal'; end if;
  insert into warehouse_test_auth.accounts(username,owner_id,actor_id) values(p_username,p_owner,p_actor);
  return jsonb_build_object('username',p_username,'state','active');
 end if;
 select * into m from warehouse_test_auth.accounts where username=p_username and owner_id=p_owner for update;
 if not found then raise exception using errcode='42501',message='warehouse account not available'; end if;
 if p_action='disable' then
  update warehouse_test_auth.accounts set state='disabled',reset_id=null,session_after=clock_timestamp() where username=m.username;
  return jsonb_build_object('username',p_username,'state','disabled');
 elsif p_action='begin_reset' and m.state='active' then
  update warehouse_test_auth.accounts set state='resetting',reset_id=gen_random_uuid() where username=m.username returning * into m;
  return jsonb_build_object('actor',m.actor_id,'reset',m.reset_id);
 elsif p_action='finish_reset' and m.state='resetting' and m.reset_id=p_reset then
  update warehouse_test_auth.accounts set state='active',reset_id=null,session_after=clock_timestamp() where username=m.username;
  return jsonb_build_object('username',m.username,'state','active');
 end if;
 raise exception using errcode='42501',message='warehouse account operation not permitted';
end;
$$;
revoke all on function public.inventory_v3_warehouse_test_account(uuid,text,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_account(uuid,text,text,uuid,uuid) to service_role;

create function public.inventory_v3_warehouse_test_session()
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(auth.jwt()->'app_metadata'->>'inventory_env','')='warehouse_test'
 and exists(
  select 1 from warehouse_test_auth.accounts a join auth.sessions s on s.user_id=a.actor_id
  where a.actor_id=auth.uid() and a.state='active' and s.id::text=auth.jwt()->>'session_id'
  and s.created_at>=a.session_after
 )
$$;
revoke all on function public.inventory_v3_warehouse_test_session() from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_session() to authenticated;
create function public.inventory_v3_warehouse_test_read()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not public.inventory_v3_warehouse_test_session() then
  raise exception using errcode='42501',message='active test warehouse login required';
 end if;
 return public.inventory_v3_guest_warehouse_read();
end;
$$;
create function public.inventory_v3_warehouse_test_ship(p_sale text,p_revision integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 -- A disable or reset serializes against a shipment already in progress.
 perform 1 from warehouse_test_auth.accounts a where a.actor_id=auth.uid() for share;
 if not public.inventory_v3_warehouse_test_session() then
  raise exception using errcode='42501',message='active test warehouse login required';
 end if;
 return public.inventory_v3_guest_warehouse_ship(p_sale,p_revision);
end;
$$;
revoke all on function public.inventory_v3_warehouse_test_read(),public.inventory_v3_warehouse_test_ship(text,integer)
 from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_read(),public.inventory_v3_warehouse_test_ship(text,integer)
 to authenticated;
commit;
