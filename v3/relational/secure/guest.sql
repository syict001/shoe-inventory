begin;
-- Shared fictional playground. No references or grants to an account ledger.
create table shoe_test.guest_workspace(
 singleton int primary key check(singleton=1),
 revision int not null check(revision>0),
 write_id uuid,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=1500000)
);
create table shoe_test.guest_history(
 revision int primary key,
 payload jsonb not null,
 saved_at timestamptz default now()
);
create table shoe_test.guest_baseline(
 singleton int primary key check(singleton=1),
 payload jsonb not null
);
create table shoe_test.guest_quota(
 singleton int primary key check(singleton=1),
 minute timestamptz not null,
 used int not null
);
insert into shoe_test.guest_quota values(1, date_trunc('minute',now()),0);
alter table shoe_test.guest_workspace enable row level security;
alter table shoe_test.guest_history enable row level security;
alter table shoe_test.guest_baseline enable row level security;
alter table shoe_test.guest_quota enable row level security;
revoke all on shoe_test.guest_workspace,shoe_test.guest_history,shoe_test.guest_baseline,shoe_test.guest_quota from public,anon,authenticated;
grant usage on schema shoe_test to anon;

-- Only these narrowly scoped routines run with elevated rights, in the private schema.
create function shoe_test.guest_read(p_revision integer default null) returns jsonb
language sql stable security definer set search_path=pg_catalog,shoe_test
as $rpc$
 select case when revision=p_revision then jsonb_build_object('revision',revision)
 else jsonb_build_object('revision',revision,'write_id',write_id,'payload',payload) end
 from shoe_test.guest_workspace where singleton=1
 $rpc$;
revoke all on function shoe_test.guest_read(integer) from public,anon,authenticated;
grant execute on function shoe_test.guest_read(integer) to anon,authenticated;

create function shoe_test.guest_write(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,shoe_test as $rpc$
declare w shoe_test.guest_workspace%rowtype; t text; now_minute timestamptz; used_now int;
 allowed text[]:=array['shops','shop_members','products','variants','suppliers','customers','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox'];
begin
 if p_expected is null or p_expected<1 or p_expected>=2147483647 or p_write_id is null
 or p_payload is null or jsonb_typeof(p_payload) is distinct from 'object'
 or octet_length(p_payload::text)>1500000 then raise exception 'invalid playground data' using errcode='22023'; end if;
 foreach t in array allowed loop
  if jsonb_typeof(p_payload->t) is distinct from 'array' or jsonb_array_length(p_payload->t)>1500
   then raise exception 'invalid playground collection' using errcode='22023'; end if;
 end loop;
 if jsonb_array_length(p_payload->'shops')<>1 or (p_payload->'shops'->0->>'environment') is distinct from 'demo'
 or jsonb_array_length(p_payload->'shop_members')<>0
 then raise exception 'only shared demo data allowed' using errcode='22023'; end if;
 select * into w from shoe_test.guest_workspace where singleton=1 for update;
 if not found then raise exception 'playground unavailable'; end if;
 if w.write_id=p_write_id then return jsonb_build_object('status','saved','revision',w.revision); end if;
 if w.revision<>p_expected then return jsonb_build_object('status','conflict'); end if;
 now_minute:=date_trunc('minute',clock_timestamp());
 update shoe_test.guest_quota set used=case when minute=now_minute then used+1 else 1 end,minute=now_minute
 where singleton=1 returning used into used_now;
 if used_now>35 then return jsonb_build_object('status','rate'); end if;
 insert into shoe_test.guest_history(revision,payload) values(w.revision,w.payload);
 delete from shoe_test.guest_history where revision<=w.revision-12;
 update shoe_test.guest_workspace set revision=w.revision+1,payload=p_payload,write_id=p_write_id where singleton=1;
 return jsonb_build_object('status','saved','revision',w.revision+1);
end;
$rpc$;
revoke all on function shoe_test.guest_write(integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function shoe_test.guest_write(integer,uuid,jsonb) to anon,authenticated;

create function public.inventory_v3_guest_read(p_revision integer default null) returns jsonb
language sql stable security invoker set search_path=pg_catalog,shoe_test
as $rpc$ select shoe_test.guest_read(p_revision) $rpc$;
create function public.inventory_v3_guest_write(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb
language sql security invoker set search_path=pg_catalog,shoe_test
as $rpc$ select shoe_test.guest_write(p_expected,p_write_id,p_payload) $rpc$;
revoke all on function public.inventory_v3_guest_read(integer),public.inventory_v3_guest_write(integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.inventory_v3_guest_read(integer),public.inventory_v3_guest_write(integer,uuid,jsonb) to anon,authenticated;
commit;
