-- Public synthetic test ledger only; actual account evidence is never served to guests.
begin;
set local lock_timeout='5s';
alter table warehouse_test_auth.shipment_evidence alter column created_by drop not null;

create function public.inventory_v3_guest_warehouse_ship_logistics(
 p_sale text,p_revision integer,p_note text,p_photo_base64 text,p_logistics jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare note text:=btrim(coalesce(p_note,'')); photo bytea; fields jsonb:=coalesce(p_logistics,'{}'); item record; freight bigint; result jsonb;
begin
 if length(note)>500 then return jsonb_build_object('status','note_too_long'); end if;
 if jsonb_typeof(fields)<>'object' then return jsonb_build_object('status','invalid_logistics'); end if;
 for item in select * from jsonb_each(fields) loop
  if item.key='freight_fen' then
   if jsonb_typeof(item.value)<>'number' or item.value::text !~ '^[0-9]{1,10}$' then return jsonb_build_object('status','invalid_freight'); end if;
   freight:=item.value::text::bigint;
  elsif item.key in ('carrier','tracking_no','courier_name','courier_phone') then
   if jsonb_typeof(item.value)<>'string' or length(item.value #>> '{}')>(case item.key when 'courier_name' then 60 when 'courier_phone' then 40 else 80 end) then
    return jsonb_build_object('status','invalid_logistics');
   end if;
  else return jsonb_build_object('status','invalid_logistics');
  end if;
 end loop;
 if nullif(p_photo_base64,'') is not null then
  if length(p_photo_base64)>320000 or p_photo_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then return jsonb_build_object('status','invalid_photo'); end if;
  begin photo:=decode(p_photo_base64,'base64');
  exception when invalid_parameter_value or data_exception then return jsonb_build_object('status','invalid_photo'); end;
  if octet_length(photo) not between 4 and 240000 or substring(photo from 1 for 3)<>decode('ffd8ff','hex')
     or substring(photo from octet_length(photo)-1 for 2)<>decode('ffd9','hex') then return jsonb_build_object('status','invalid_photo'); end if;
 end if;
 fields:=jsonb_strip_nulls(jsonb_build_object('carrier',nullif(btrim(fields->>'carrier'),''),
  'tracking_no',nullif(btrim(fields->>'tracking_no'),''),'freight_fen',freight,
  'courier_name',nullif(btrim(fields->>'courier_name'),''),'courier_phone',nullif(btrim(fields->>'courier_phone'),'')));
 result:=public.inventory_v3_guest_warehouse_ship(p_sale,p_revision);
 if result->>'status'='saved' and (length(note)>0 or photo is not null or fields<>'{}'::jsonb) then
  insert into warehouse_test_auth.shipment_evidence
   (sale_id,created_by,logistics_note,photo_jpeg,carrier,tracking_no,freight_fen,courier_name,courier_phone)
  values(p_sale,null,note,photo,fields->>'carrier',fields->>'tracking_no',freight,fields->>'courier_name',fields->>'courier_phone');
 end if;
 return result;
end
$$;

create function public.inventory_v3_guest_warehouse_evidence(p_sale text)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('note',e.logistics_note,'photo',replace(encode(e.photo_jpeg,'base64'),chr(10),''),
  'carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',e.freight_fen,'courier_name',e.courier_name,
  'courier_phone',case when regexp_replace(coalesce(e.courier_phone,''),'[^0-9]','','g')<>'' then
   '****'||right(regexp_replace(e.courier_phone,'[^0-9]','','g'),4) else null end)
 from warehouse_test_auth.shipment_evidence e where e.sale_id=p_sale and e.created_by is null;
$$;

create function public.inventory_v3_guest_warehouse_search_logistics()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_object_agg(e.sale_id,jsonb_strip_nulls(jsonb_build_object(
  'carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',e.freight_fen,'courier_name',e.courier_name,
  'phone_last4',nullif(right(regexp_replace(coalesce(e.courier_phone,''),'[^0-9]','','g'),4),''),
  'note',nullif(e.logistics_note,'')
 ))),'{}'::jsonb)
 from warehouse_test_auth.shipment_evidence e where e.created_by is null;
$$;
revoke all on function public.inventory_v3_guest_warehouse_ship_logistics(text,integer,text,text,jsonb),
 public.inventory_v3_guest_warehouse_evidence(text),public.inventory_v3_guest_warehouse_search_logistics() from public,anon,authenticated;
grant execute on function public.inventory_v3_guest_warehouse_ship_logistics(text,integer,text,text,jsonb),
 public.inventory_v3_guest_warehouse_evidence(text),public.inventory_v3_guest_warehouse_search_logistics() to anon,authenticated;
notify pgrst,'reload schema';
commit;
