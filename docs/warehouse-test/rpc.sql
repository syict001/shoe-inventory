-- Public, synthetic test workspace only. No production paths or credentials.
begin;
create or replace function public.inventory_v3_guest_warehouse_read()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 with w as (select shoe_test.guest_read(null) as j),
 d as (select j->'payload' p,(j->>'revision')::int revision from w where j is not null and j->'payload'->'shops'->0->>'environment'='demo'),
 v as (select a item,b product from d cross join lateral jsonb_array_elements(d.p->'variants') a
    join lateral jsonb_array_elements(d.p->'products') b on b->>'id'=a->>'product_id'),
 mv as (select x from d cross join lateral jsonb_array_elements(d.p->'inventory_movements') x),
 lines as (select x from d cross join lateral jsonb_array_elements(d.p->'sale_lines') x),
 sales as (select x from d cross join lateral jsonb_array_elements(d.p->'sales') x),
 legs as (select x from d cross join lateral jsonb_array_elements(d.p->'shipments') x),
 quantities as (select x->>'variant_id' variant,sum((x->>'qty_delta')::int) physical,
    sum(case when x->>'condition'='折价' then (x->>'qty_delta')::int else 0 end) discounted from mv group by 1),
 reservations as (select l.x->>'variant_id' variant,sum((l.x->>'qty')::int) locked,
    sum(case when l.x->>'condition'='折价' then (l.x->>'qty')::int else 0 end) discounted from lines l
    join sales s on s.x->>'id'=l.x->>'sale_id' and s.x->>'status'='待发货' group by 1),
 counts as (select coalesce(a.variant,b.variant) variant,coalesce(a.physical,0) physical,coalesce(b.locked,0) locked,
    coalesce(a.physical,0)-coalesce(b.locked,0) available,coalesce(a.discounted,0)-coalesce(b.discounted,0) discounted
    from quantities a full join reservations b using (variant))
 select jsonb_build_object('revision',d.revision,'stock',coalesce((
   select jsonb_agg(jsonb_build_object('model',v.product->>'sku','color',v.item->>'color','size',v.item->>'size',
     'category',v.product->>'category','physical',coalesce(counts.physical,0),'reserved',coalesce(counts.locked,0),
     'available',coalesce(counts.available,0),'discounted',coalesce(counts.discounted,0)) order by v.product->>'sku',v.item->>'size')
   from v left join counts on counts.variant=v.item->>'id'),'[]'::jsonb),
  'orders',coalesce((
   select jsonb_agg(jsonb_build_object('id',s.x->>'id','number',coalesce(s.x->>'doc_no',left(s.x->>'id',8)),
    'shipment', (select h.x->>'doc_no' from legs h where h.x->>'sale_id'=s.x->>'id' limit 1),
    'status',s.x->>'status','date',left(s.x->>'created_at',10),'items',coalesce((
     select jsonb_agg(jsonb_build_object('model',v.product->>'sku','color',v.item->>'color','size',v.item->>'size','qty',(l.x->>'qty')::int))
     from lines l join v on v.item->>'id'=l.x->>'variant_id' where l.x->>'sale_id'=s.x->>'id'),'[]'::jsonb))
     order by s.x->>'created_at' desc)
   from sales s where s.x->>'status'='已发货' or (s.x->>'status'='待发货' and nullif(s.x->>'warehouse_notified_at','') is not null)),'[]'::jsonb))
 from d
$$;

create or replace function public.inventory_v3_guest_warehouse_ship(p_sale text,p_revision integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare snap jsonb; d jsonb; sale jsonb; l jsonb; ship_id uuid; line_id uuid; now_at timestamptz;
  index_no integer; doc_prefix text; doc_seq integer; have bigint; wanted bigint;
  new_lines jsonb:='[]'; new_moves jsonb:='[]'; revision_no integer;
begin
 if p_sale is null or length(p_sale) not between 1 and 120 or p_revision is null then
  return jsonb_build_object('status','invalid');
 end if;
 snap:=shoe_test.guest_read(null); d:=snap->'payload'; revision_no:=(snap->>'revision')::int;
 if d->'shops'->0->>'environment' is distinct from 'demo' then
  return jsonb_build_object('status','unavailable');
 end if;
 select x, (ord-1)::int into sale,index_no from jsonb_array_elements(d->'sales') with ordinality t(x,ord) where x->>'id'=p_sale;
 if sale->>'status'='已发货' then return jsonb_build_object('status','already_shipped'); end if;
 if sale->>'status' is distinct from '待发货' or nullif(sale->>'warehouse_notified_at','') is null
    or nullif(btrim(sale->>'delivery_address'),'') is null then return jsonb_build_object('status','unavailable'); end if;
 if revision_no<>p_revision then return jsonb_build_object('status','conflict'); end if;
 if exists(select 1 from jsonb_array_elements(d->'shipments') x where x->>'sale_id'=p_sale)
 or not exists(select 1 from jsonb_array_elements(d->'sale_lines') x where x->>'sale_id'=p_sale) then
  return jsonb_build_object('status','unavailable');
 end if;
 for l in select x from jsonb_array_elements(d->'sale_lines') x where x->>'sale_id'=p_sale loop
  if l->>'lot_id' is null or l->>'variant_id' is null or coalesce((l->>'qty')::int,0)<1 then
   return jsonb_build_object('status','invalid');
  end if;
  select coalesce(sum((x->>'qty_delta')::int),0) into have from jsonb_array_elements(d->'inventory_movements') x where x->>'lot_id'=l->>'lot_id';
  select coalesce(sum((x->>'qty')::int),0) into wanted from jsonb_array_elements(d->'sale_lines') x where x->>'sale_id'=p_sale and x->>'lot_id'=l->>'lot_id';
  if have<wanted then return jsonb_build_object('status','stock_short'); end if;
 end loop;
 now_at:=clock_timestamp();ship_id:=gen_random_uuid();doc_prefix:='FH-'||to_char(now_at at time zone 'Asia/Shanghai','YYMMDD')||'-';
 select coalesce(max(substring(x->>'doc_no',11)::int),0)+1 into doc_seq
  from jsonb_array_elements(d->'shipments') x where x->>'doc_no' like doc_prefix||'%' and substring(x->>'doc_no',11) ~ '^[0-9]{3,6}$';
 for l in select x from jsonb_array_elements(d->'sale_lines') x where x->>'sale_id'=p_sale loop
  line_id:=gen_random_uuid();
  new_lines:=new_lines||jsonb_build_array(jsonb_build_object('id',line_id,'shop_id',sale->'shop_id','created_at',now_at,
  'shipment_id',ship_id,'sale_line_id',l->'id','qty',l->'qty'));
  new_moves:=new_moves||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'shop_id',sale->'shop_id','created_at',now_at,
  'lot_id',l->'lot_id','variant_id',l->'variant_id','shipment_line_id',line_id,'qty_delta',-(l->>'qty')::int,
  'unit_cost',l->'unit_cost','condition',l->'condition'));
 end loop;
 d:=jsonb_set(d,array['sales',index_no::text,'status'],to_jsonb('已发货'::text));
 d:=jsonb_set(d,'{shipments}',(d->'shipments')||jsonb_build_array(jsonb_build_object('id',ship_id,'shop_id',sale->'shop_id','created_at',now_at,
  'sale_id',p_sale,'status','已发货','shipped_at',now_at,'doc_no',doc_prefix||lpad(doc_seq::text,greatest(3,length(doc_seq::text)),'0'))));
 d:=jsonb_set(d,'{shipment_lines}',(d->'shipment_lines')||new_lines);
 d:=jsonb_set(d,'{inventory_movements}',(d->'inventory_movements')||new_moves);
 return shoe_test.guest_write(revision_no,gen_random_uuid(),d);
end
$$;
revoke all on function public.inventory_v3_guest_warehouse_read() from public,anon,authenticated;
revoke all on function public.inventory_v3_guest_warehouse_ship(text,integer) from public,anon,authenticated;
grant execute on function public.inventory_v3_guest_warehouse_read() to anon;
grant execute on function public.inventory_v3_guest_warehouse_ship(text,integer) to anon;
notify pgrst,'reload schema';
commit;
