-- Test-only search; never returns JPEGs, customer information or a full phone number.
begin;
create function public.inventory_v3_warehouse_test_search_logistics()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if warehouse_test_auth.can_read_shipment_evidence() is distinct from true then
  raise exception using errcode='42501',message='test logistics search denied';
 end if;
 return (select coalesce(jsonb_object_agg(e.sale_id,jsonb_strip_nulls(jsonb_build_object(
  'carrier',e.carrier,'tracking_no',e.tracking_no,'freight_fen',e.freight_fen,
  'courier_name',e.courier_name,'phone_last4',nullif(right(regexp_replace(coalesce(e.courier_phone,''),'[^0-9]','','g'),4),''),
  'note',nullif(e.logistics_note,'')
 ))),'{}'::jsonb) from warehouse_test_auth.shipment_evidence e);
end
$$;
revoke all on function public.inventory_v3_warehouse_test_search_logistics() from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_search_logistics() to authenticated;
notify pgrst,'reload schema';
commit;
