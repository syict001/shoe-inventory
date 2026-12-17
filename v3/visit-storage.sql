-- Minimal visit times and optional self-entered nicknames only. No IP, user agents or customer data.
-- Tables live in a non-exposed schema and are never readable via anonymous RPCs.
begin;
create schema if not exists inventory_v3_visits_private;
revoke all on schema inventory_v3_visits_private from public, anon, authenticated;
grant usage on schema inventory_v3_visits_private to anon, authenticated;
create table if not exists inventory_v3_visits_private.open_events (
  open_id uuid primary key,
  opened_at timestamptz not null,
  nickname text
);
alter table inventory_v3_visits_private.open_events add column if not exists nickname text;
create index if not exists v3_visit_opened_at_idx on inventory_v3_visits_private.open_events(opened_at desc);
create table if not exists inventory_v3_visits_private.minute_quota (
  minute_at timestamptz primary key,
  tally integer not null
);
create table if not exists inventory_v3_visits_private.owner_binding (
  id integer primary key check(id=1),
  owner_id uuid,
  device_hash text,
  pairing_hash text,
  pairing_expires timestamptz
);
insert into inventory_v3_visits_private.owner_binding(id) values(1) on conflict do nothing;
alter table inventory_v3_visits_private.open_events enable row level security;
alter table inventory_v3_visits_private.minute_quota enable row level security;
alter table inventory_v3_visits_private.owner_binding enable row level security;
revoke all on all tables in schema inventory_v3_visits_private from public, anon, authenticated;
create or replace function inventory_v3_visits_private.record_open(p_open uuid)
returns void language plpgsql security definer set search_path='' as $f$
declare t timestamptz := pg_catalog.clock_timestamp(); n integer;
begin
  if p_open is null then return; end if;
  insert into inventory_v3_visits_private.minute_quota as q(minute_at,tally)
    values(pg_catalog.date_trunc('minute',t),1)
    on conflict(minute_at) do update set tally=q.tally+1 where q.tally<240
    returning tally into n;
  if n is null then return; end if;
  if n=1 then
    delete from inventory_v3_visits_private.minute_quota where minute_at < t - interval '1 day';
    delete from inventory_v3_visits_private.open_events where opened_at < t - interval '30 days';
  end if;
  insert into inventory_v3_visits_private.open_events(open_id,opened_at)
    values(p_open,t) on conflict(open_id) do nothing;
end;
$f$;
create or replace function inventory_v3_visits_private.note_nickname(p_open uuid,p_nickname text)
returns void language plpgsql security definer set search_path='' as $f$
declare nick text;
begin
  if p_open is null or p_nickname is null or pg_catalog.octet_length(p_nickname)>120 then return; end if;
  nick=pg_catalog.btrim(p_nickname);
  if pg_catalog.char_length(nick) not between 1 and 24 or nick ~ '[[:cntrl:]@]' or nick ~ '[0-9]{7,}' then return; end if;
  update inventory_v3_visits_private.open_events set nickname=nick
  where open_id=p_open and nickname is null and opened_at>=pg_catalog.clock_timestamp()-interval '30 minutes';
end;
$f$;
create or replace function inventory_v3_visits_private.hash_secret(value text)
returns text language sql immutable strict set search_path='' as $f$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(value,'UTF8')),'hex')
$f$;
create or replace function inventory_v3_visits_private.read_opens(p_device text,p_limit integer)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid := auth.uid(); times jsonb;
begin
  if u is null or p_device is null or p_device !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('status','locked');
  end if;
  if not exists (
    select 1 from inventory_v3_visits_private.owner_binding b
    where b.id=1 and b.owner_id=u and b.device_hash=inventory_v3_visits_private.hash_secret(p_device)
  ) then return jsonb_build_object('status','locked'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('opened_at',t.opened_at,'nickname',t.nickname) order by t.opened_at desc),'[]'::jsonb)
    into times from (
      select opened_at,nickname from inventory_v3_visits_private.open_events
      where opened_at >= pg_catalog.now()-interval '30 days'
      order by opened_at desc limit least(greatest(coalesce(p_limit,200),0),200)
    ) t;
  return jsonb_build_object('status','ok','times',times);
end;
$f$;
create or replace function inventory_v3_visits_private.bind_device(p_code text,p_device text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare u uuid := auth.uid();
begin
  if u is null or p_code is null or p_device is null or p_code !~ '^[a-f0-9]{24}$' or p_device !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('status','locked');
  end if;
  update inventory_v3_visits_private.owner_binding
  set owner_id=u,device_hash=inventory_v3_visits_private.hash_secret(p_device),pairing_hash=null,pairing_expires=null
  where id=1 and (owner_id is null or owner_id=u)
    and pairing_expires>pg_catalog.clock_timestamp()
    and pairing_hash=inventory_v3_visits_private.hash_secret(p_code);
  if not found then return jsonb_build_object('status','locked'); end if;
  return jsonb_build_object('status','ok');
end;
$f$;
revoke all on all functions in schema inventory_v3_visits_private from public, anon, authenticated;
grant execute on function inventory_v3_visits_private.record_open(uuid), inventory_v3_visits_private.note_nickname(uuid,text) to anon;
grant execute on function inventory_v3_visits_private.bind_device(text,text), inventory_v3_visits_private.read_opens(text,integer) to authenticated;
create or replace function public.inventory_v3_visit_record(p_open uuid)
returns void language sql security invoker set search_path='' as $f$
  select inventory_v3_visits_private.record_open(p_open)
$f$;
create or replace function public.inventory_v3_visit_nickname(p_open uuid,p_nickname text)
returns void language sql security invoker set search_path='' as $f$
  select inventory_v3_visits_private.note_nickname(p_open,p_nickname)
$f$;
create or replace function public.inventory_v3_visit_bind(p_code text,p_device text)
returns jsonb language sql security invoker set search_path='' as $f$
  select inventory_v3_visits_private.bind_device(p_code,p_device)
$f$;
create or replace function public.inventory_v3_visit_list(p_device text,p_limit integer default 200)
returns jsonb language sql security invoker set search_path='' as $f$
  select inventory_v3_visits_private.read_opens(p_device,p_limit)
$f$;
revoke all on function public.inventory_v3_visit_record(uuid), public.inventory_v3_visit_nickname(uuid,text), public.inventory_v3_visit_bind(text,text), public.inventory_v3_visit_list(text,integer) from public, anon, authenticated;
grant execute on function public.inventory_v3_visit_record(uuid), public.inventory_v3_visit_nickname(uuid,text) to anon;
grant execute on function public.inventory_v3_visit_bind(text,text), public.inventory_v3_visit_list(text,integer) to authenticated;
commit;
