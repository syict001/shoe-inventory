-- Warehouse display data for the same shared synthetic ledger. No monetary values or full phone text.
begin;
create function warehouse_test_auth.mask_warehouse_phone(input text)
returns text language sql immutable set search_path=pg_catalog as $$
 select case when v='' then null when length(v)<=4 then '****'
  when length(v)<8 then '****'||right(v,length(v)-4)
  else left(v,length(v)-8)||'****'||right(v,4) end
 from (select regexp_replace(coalesce(input,''),'[^0-9]','','g') v) d;
$$;
revoke all on function warehouse_test_auth.mask_warehouse_phone(text) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.inventory_v3_guest_warehouse_read_display()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare outbox jsonb; orders jsonb; workspace jsonb;
begin
 -- Keep the safe projection as the base. Never return a full sale/customer row.
 outbox:=public.inventory_v3_guest_warehouse_read();
 if outbox is null then return null; end if;
 workspace:=shoe_test.guest_read(null)->'payload';
 if workspace->'shops'->0->>'environment' is distinct from 'demo' then return outbox; end if;
 select coalesce(jsonb_agg(
  o.item || jsonb_build_object(
   'recipient',coalesce(s.item->>'recipient',''),
   'phone',warehouse_test_auth.mask_warehouse_phone(s.item->>'phone'),
   'delivery_address',coalesce(s.item->>'delivery_address',''),
   'shipped_at',coalesce(sh.item->>'shipped_at',''),
   'created_at',coalesce(s.item->>'created_at','')
  ) order by o.position),'[]'::jsonb)
 into orders
 from jsonb_array_elements(outbox->'orders') with ordinality o(item,position)
 join lateral (
  select src.item from jsonb_array_elements(workspace->'sales') as src(item)
  where src.item->>'id'=o.item->>'id'
    and (src.item->>'status'='已发货' or (src.item->>'status'='待发货' and nullif(src.item->>'warehouse_notified_at','') is not null))
  limit 1
 ) s on true
 left join lateral (
  select leg.item from jsonb_array_elements(workspace->'shipments') as leg(item) where leg.item->>'sale_id'=s.item->>'id' limit 1
 ) sh on true;
 return jsonb_set(outbox,'{orders}',orders,false);
end
$function$;

CREATE OR REPLACE FUNCTION public.inventory_v3_warehouse_test_read()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare outbox jsonb; orders jsonb; workspace jsonb;
begin
 if not public.inventory_v3_warehouse_test_session() then
  raise exception using errcode='42501',message='active test warehouse login required';
 end if;
 -- Keep the safe projection as the base. Never return a full sale/customer row.
 outbox:=public.inventory_v3_guest_warehouse_read();
 if outbox is null then return null; end if;
 workspace:=shoe_test.guest_read(null)->'payload';
 if workspace->'shops'->0->>'environment' is distinct from 'demo' then return outbox; end if;
 select coalesce(jsonb_agg(
  o.item || jsonb_build_object(
   'recipient',coalesce(s.item->>'recipient',''),
   'phone',warehouse_test_auth.mask_warehouse_phone(s.item->>'phone'),
   'delivery_address',coalesce(s.item->>'delivery_address',''),
   'shipped_at',coalesce(sh.item->>'shipped_at',''),
   'created_at',coalesce(s.item->>'created_at','')
  ) order by o.position),'[]'::jsonb)
 into orders
 from jsonb_array_elements(outbox->'orders') with ordinality o(item,position)
 join lateral (
  select src.item from jsonb_array_elements(workspace->'sales') as src(item)
  where src.item->>'id'=o.item->>'id'
    and (src.item->>'status'='已发货' or (src.item->>'status'='待发货' and nullif(src.item->>'warehouse_notified_at','') is not null))
  limit 1
 ) s on true
 left join lateral (
  select leg.item from jsonb_array_elements(workspace->'shipments') as leg(item) where leg.item->>'sale_id'=s.item->>'id' limit 1
 ) sh on true;
 return jsonb_set(outbox,'{orders}',orders,false);
end
$function$;

CREATE OR REPLACE FUNCTION public.inventory_v3_warehouse_test_evidence(p_sale text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if warehouse_test_auth.can_read_shipment_evidence() is distinct from true then
  raise exception using errcode='42501',message='test evidence access denied';
 end if;
 return (select jsonb_build_object('note',e.logistics_note,'photo',replace(encode(e.photo_jpeg,'base64'),chr(10),'')) ||
  jsonb_strip_nulls(jsonb_build_object('carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',case when not public.inventory_v3_warehouse_test_session() then e.freight_fen end,
  'courier_name',e.courier_name,'courier_phone',case when public.inventory_v3_warehouse_test_session() then warehouse_test_auth.mask_warehouse_phone(e.courier_phone) else e.courier_phone end))
  from warehouse_test_auth.shipment_evidence e where e.sale_id=p_sale);
end
$function$;

CREATE OR REPLACE FUNCTION public.inventory_v3_warehouse_test_search_logistics()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if warehouse_test_auth.can_read_shipment_evidence() is distinct from true then
  raise exception using errcode='42501',message='test logistics search denied';
 end if;
 return (select coalesce(jsonb_object_agg(e.sale_id,jsonb_strip_nulls(jsonb_build_object(
  'carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',case when not public.inventory_v3_warehouse_test_session() then e.freight_fen end,
  'courier_name',e.courier_name,'phone_last4',nullif(right(regexp_replace(coalesce(e.courier_phone,''),'[^0-9]','','g'),4),''),
  'note',nullif(e.logistics_note,'')
 ))),'{}'::jsonb) from warehouse_test_auth.shipment_evidence e);
end
$function$;


-- The public guest demo has separate shop and warehouse URLs, not separate authenticated identities.
-- Use these warehouse-specific views so the warehouse page never receives a freight amount.
create function public.inventory_v3_guest_warehouse_display_evidence(p_sale text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select public.inventory_v3_guest_warehouse_evidence(p_sale)-'freight_fen';
$$;

create function public.inventory_v3_guest_warehouse_display_search()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(key,value-'freight_fen'),'{}'::jsonb)
 from jsonb_each(public.inventory_v3_guest_warehouse_search_logistics());
$$;

revoke all on function public.inventory_v3_guest_warehouse_read_display(),
 public.inventory_v3_guest_warehouse_display_evidence(text),public.inventory_v3_guest_warehouse_display_search() from public,anon,authenticated;
grant execute on function public.inventory_v3_guest_warehouse_read_display(),
 public.inventory_v3_guest_warehouse_display_evidence(text),public.inventory_v3_guest_warehouse_display_search() to anon,authenticated;
notify pgrst,'reload schema';
commit;
