
-- Test schema only; the original guest warehouse RPC is unchanged.
begin;
create or replace function public.inventory_v3_warehouse_test_read()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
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
   'phone',coalesce(s.item->>'phone',''),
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
$$;
revoke all on function public.inventory_v3_warehouse_test_read() from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_read() to authenticated;
notify pgrst,'reload schema';
commit;
