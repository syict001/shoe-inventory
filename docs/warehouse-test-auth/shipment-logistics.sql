-- Apply only to the shared synthetic test workspace after shipment-evidence.sql.
begin;
set local lock_timeout = '5s';

alter table warehouse_test_auth.shipment_evidence
 add column carrier text check (length(carrier) between 1 and 80),
 add column tracking_no text check (length(tracking_no) between 1 and 80),
 add column freight_fen bigint check (freight_fen between 0 and 9999999999),
 add column courier_name text check (length(courier_name) between 1 and 60),
 add column courier_phone text check (length(courier_phone) between 1 and 40),
 drop constraint shipment_evidence_check,
 add constraint shipment_evidence_check check (
  length(logistics_note)>0 or photo_jpeg is not null or carrier is not null
  or tracking_no is not null or freight_fen is not null or courier_name is not null or courier_phone is not null
 );

create function public.inventory_v3_warehouse_test_ship_logistics(
 p_sale text, p_revision integer, p_note text, p_photo_base64 text, p_logistics jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare fields jsonb:=coalesce(p_logistics,'{}'::jsonb); item record; freight bigint; result jsonb;
begin
 if not public.inventory_v3_warehouse_test_session() then
  raise exception using errcode='42501',message='active test warehouse login required';
 end if;
 if jsonb_typeof(fields)<>'object' then return jsonb_build_object('status','invalid_logistics'); end if;
 for item in select * from jsonb_each(fields) loop
  if item.key='freight_fen' then
   if jsonb_typeof(item.value)<>'number' or item.value::text !~ '^[0-9]{1,10}$' then
    return jsonb_build_object('status','invalid_freight');
   end if;
   freight:=item.value::text::bigint;
  elsif item.key in ('carrier','tracking_no','courier_name','courier_phone') then
   if jsonb_typeof(item.value)<>'string' or
      length(item.value #>> '{}') > (case item.key when 'courier_name' then 60 when 'courier_phone' then 40 else 80 end) then
    return jsonb_build_object('status','invalid_logistics');
   end if;
  else return jsonb_build_object('status','invalid_logistics');
  end if;
 end loop;
 fields:=jsonb_strip_nulls(jsonb_build_object(
  'carrier',nullif(btrim(fields->>'carrier'),''),
  'tracking_no',nullif(btrim(fields->>'tracking_no'),''),
  'freight_fen',freight,
  'courier_name',nullif(btrim(fields->>'courier_name'),''),
  'courier_phone',nullif(btrim(fields->>'courier_phone'),'')
 ));
 -- Keep the existing session/revision/stock checks and JPEG validation.
 -- If saving logistics fails, the shipment and evidence roll back together.
 result:=public.inventory_v3_warehouse_test_ship_evidence(p_sale,p_revision,p_note,p_photo_base64);
 if result->>'status'='saved' and fields <> '{}'::jsonb then
  insert into warehouse_test_auth.shipment_evidence as e
   (sale_id,created_by,logistics_note,carrier,tracking_no,freight_fen,courier_name,courier_phone)
  values (p_sale,auth.uid(),'',fields->>'carrier',fields->>'tracking_no',freight,fields->>'courier_name',fields->>'courier_phone')
  on conflict (sale_id) do update set
   carrier=excluded.carrier,tracking_no=excluded.tracking_no,freight_fen=excluded.freight_fen,
   courier_name=excluded.courier_name,courier_phone=excluded.courier_phone;
 end if;
 return result;
end
$$;

create function warehouse_test_auth.can_read_shipment_evidence()
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select public.inventory_v3_warehouse_test_session() or exists (
  select 1 from warehouse_test_auth.owners o join auth.sessions s on s.user_id=o.id
  where o.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 );
$$;

create or replace function public.inventory_v3_warehouse_test_evidence(p_sale text)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if not warehouse_test_auth.can_read_shipment_evidence() then
  raise exception using errcode='42501',message='test evidence access denied';
 end if;
 return (select jsonb_build_object('note',e.logistics_note,'photo',replace(encode(e.photo_jpeg,'base64'),chr(10),'')) ||
  jsonb_strip_nulls(jsonb_build_object('carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',e.freight_fen,
  'courier_name',e.courier_name,'courier_phone',e.courier_phone))
  from warehouse_test_auth.shipment_evidence e where e.sale_id=p_sale);
end
$$;

create function public.inventory_v3_warehouse_test_tracking()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if not warehouse_test_auth.can_read_shipment_evidence() then
  raise exception using errcode='42501',message='test tracking access denied';
 end if;
 -- Only the tracking number is needed for the search; no photo or phone fields.
 return (select coalesce(jsonb_object_agg(e.sale_id,e.tracking_no),'{}'::jsonb)
  from warehouse_test_auth.shipment_evidence e where e.tracking_no is not null);
end
$$;

revoke all on function warehouse_test_auth.can_read_shipment_evidence() from public,anon,authenticated;
revoke all on function public.inventory_v3_warehouse_test_ship_logistics(text,integer,text,text,jsonb),
 public.inventory_v3_warehouse_test_evidence(text),public.inventory_v3_warehouse_test_tracking() from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_ship_logistics(text,integer,text,text,jsonb),
 public.inventory_v3_warehouse_test_evidence(text),public.inventory_v3_warehouse_test_tracking() to authenticated;
notify pgrst,'reload schema';
commit;
