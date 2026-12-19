-- Safe supplier labels for the existing shared synthetic test warehouse.
begin;
create function public.inventory_v3_guest_warehouse_supplier_labels()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
with recursive env as (
 select r.j->'payload' p,(r.j->>'revision')::int rev from (select shoe_test.guest_read(null) j) r
 where r.j->'payload'->'shops'->0->>'environment'='demo'
), products as (
 select x from env cross join lateral jsonb_array_elements(p->'products') x
), variants as (
 select v.item->>'id' id,products.x->>'sku' model,products.x->>'name' product_name,products.x->>'category' category,v.item->>'color' color,v.item->>'size' size
 from env cross join lateral jsonb_array_elements(p->'variants') as v(item) join products on products.x->>'id'=v.item->>'product_id'
), suppliers as (
 select x->>'id' id,x->>'name' name from env cross join lateral jsonb_array_elements(p->'suppliers') x
), purchases as (
 select x->>'id' id,x->>'supplier_id' supplier_id,coalesce(x->>'doc_no',left(x->>'id',8)) number from env cross join lateral jsonb_array_elements(p->'purchases') x
), purchase_lines as (
 select x->>'id' id,x->>'purchase_id' purchase_id,x->>'box_no' box_no from env cross join lateral jsonb_array_elements(p->'purchase_lines') x
), return_lines as (
 select x->>'id' id,x->>'shipment_line_id' shipment_line_id from env cross join lateral jsonb_array_elements(p->'return_lines') x
), shipment_lines as (
 select x->>'id' id,x->>'sale_line_id' sale_line_id from env cross join lateral jsonb_array_elements(p->'shipment_lines') x
), sales as (
 select x->>'id' id,x->>'status' status,nullif(x->>'warehouse_notified_at','') notified
 from env cross join lateral jsonb_array_elements(p->'sales') x
), sale_lines as (
 select x->>'id' id,x->>'sale_id' sale_id,x->>'lot_id' lot_id,x->>'variant_id' variant_id,(x->>'qty')::integer qty
 from env cross join lateral jsonb_array_elements(p->'sale_lines') x
), movements as (
 select m.x,m.position from env cross join lateral jsonb_array_elements(p->'inventory_movements') with ordinality m(x,position)
), origins as (
 select distinct on (m.x->>'lot_id') m.x->>'lot_id' id,m.x->>'variant_id' variant_id,
   m.x->>'condition' condition,m.x->>'created_at' arrived_at,p.number,pl.box_no,p.supplier_id,source.lot_id previous
 from movements m
 left join purchase_lines pl on pl.id=m.x->>'purchase_line_id'
 left join purchases p on p.id=pl.purchase_id
 left join return_lines rl on rl.id=m.x->>'return_line_id'
 left join shipment_lines shl on shl.id=rl.shipment_line_id
 left join sale_lines source on source.id=shl.sale_line_id
 where (m.x->>'qty_delta')::integer>0 and m.x->>'lot_id' is not null
 order by m.x->>'lot_id',m.position desc
), chain(initial,supplier_id,previous,visited) as (
 select id,supplier_id,previous,array[id] from origins
 union all
 select c.initial,o.supplier_id,o.previous,c.visited||o.id
 from chain c join origins o on o.id=c.previous
 where c.supplier_id is null and not (o.id=any(c.visited))
), sourced as (
 select initial,spr.id as supplier_id,spr.name
 from chain c join suppliers spr on spr.id=c.supplier_id where nullif(spr.name,'') is not null
), physical as (
 select x->>'lot_id' lot_id,sum((x->>'qty_delta')::integer) qty from movements group by 1
), reserved as (
 select l.lot_id,sum(l.qty) qty from sale_lines l join sales s on l.sale_id=s.id and s.status='待发货' group by 1
), stock_labels as (
 select o.variant_id,s.supplier_id as id,
  sum(coalesce(p.qty,0)) physical,sum(coalesce(r.qty,0)) reserved,sum(coalesce(p.qty,0)-coalesce(r.qty,0)) available,
  sum(case when o.condition='折价' then coalesce(p.qty,0)-coalesce(r.qty,0) else 0 end) discounted
 from origins o join sourced s on s.initial=o.id
 left join physical p on p.lot_id=o.id left join reserved r on r.lot_id=o.id
 group by 1,2 having sum(coalesce(p.qty,0))>0 or sum(coalesce(r.qty,0))>0
), stock_lots as (
 select o.variant_id,jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
   'supplier_id',s.supplier_id,'supplier_name',s.name,'arrival',o.arrived_at,'purchase_no',o.number,'box_no',o.box_no,
   'condition',o.condition,'physical',coalesce(p.qty,0),'reserved',coalesce(r.qty,0),
   'available',coalesce(p.qty,0)-coalesce(r.qty,0))) order by o.arrived_at desc,o.id) lots
 from origins o left join sourced s on s.initial=o.id left join physical p on p.lot_id=o.id
 left join reserved r on r.lot_id=o.id where coalesce(p.qty,0)>0 or coalesce(r.qty,0)>0 group by o.variant_id
), stock as (
 select distinct v.id,v.model,v.product_name,v.color,v.size,v.category from variants v
), order_items as (
 select l.sale_id,jsonb_agg(jsonb_build_object('model',v.model,'product_name',v.product_name,'color',v.color,'size',v.size,'qty',l.qty,
  'supplier_id',a.supplier_id,'supplier_name',a.name) order by v.model,v.color,v.size,l.id) rows
 from sale_lines l join sales s on s.id=l.sale_id
 join variants v on v.id=l.variant_id
 left join sourced a on a.initial=l.lot_id
 where s.status='已发货' or (s.status='待发货' and s.notified is not null)
 group by l.sale_id
)
select jsonb_build_object('revision',env.rev,
 'suppliers',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from suppliers),'[]'::jsonb),
 'stock',coalesce((select jsonb_agg(jsonb_build_object('model',s.model,'color',s.color,'size',s.size,'category',s.category,'id',s.id,'product_name',s.product_name,'by_supplier',coalesce(q.groups,'[]'::jsonb),'lots',coalesce(z.lots,'[]'::jsonb)))
  from stock s left join stock_lots z on z.variant_id=s.id cross join lateral (select jsonb_agg(jsonb_build_object('id',l.id,'physical',l.physical,
   'reserved',l.reserved,'available',l.available,'discounted',l.discounted)) groups from stock_labels l where l.variant_id=s.id) q
   ),'[]'::jsonb),
 'orders',coalesce((select jsonb_object_agg(sale_id,rows) from order_items),'{}'::jsonb)) from env;
$$;
revoke all on function public.inventory_v3_guest_warehouse_supplier_labels() from public,anon,authenticated;
grant execute on function public.inventory_v3_guest_warehouse_supplier_labels() to anon,authenticated;
notify pgrst,'reload schema';
commit;
