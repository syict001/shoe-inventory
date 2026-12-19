-- Test warehouse only. Preserve the existing lock/revision/ACL and save order.
-- No structural changes and no price/contact fields in the dispatch receipt snapshot.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
 IF md5(pg_get_functiondef('public.inventory_v3_guest_warehouse_ship(text,integer)'::regprocedure)) <> '6b260009079ca3283db53547f752a9a1' THEN
  RAISE EXCEPTION 'The warehouse test function changed; review before applying this migration';
 END IF;
END
$guard$;
CREATE OR REPLACE FUNCTION public.inventory_v3_guest_warehouse_ship(p_sale text, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare snap jsonb; d jsonb; sale jsonb; l jsonb; ship_id uuid; line_id uuid; now_at timestamptz;
  index_no integer; doc_prefix text; doc_seq integer; have bigint; wanted bigint;
  new_lines jsonb:='[]'; new_moves jsonb:='[]'; revision_no integer;
  receipt_lines jsonb:='[]'; original_receipt jsonb; customer jsonb; spec jsonb; product_model jsonb; ship_number text;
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
 ship_number:=doc_prefix||lpad(doc_seq::text,greatest(3,length(doc_seq::text)),'0');
 select x into customer from jsonb_array_elements(d->'customers') x where x->>'id'=sale->>'customer_id';
 if nullif(customer->>'name','') is null then return jsonb_build_object('status','invalid'); end if;
 for l in select x from jsonb_array_elements(d->'sale_lines') x where x->>'sale_id'=p_sale loop
  select x into spec from jsonb_array_elements(d->'variants') x where x->>'id'=l->>'variant_id';
  select x into product_model from jsonb_array_elements(d->'products') x where x->>'id'=spec->>'product_id';
  if spec is null or product_model is null then return jsonb_build_object('status','invalid'); end if;
  line_id:=gen_random_uuid();
  new_lines:=new_lines||jsonb_build_array(jsonb_build_object('id',line_id,'shop_id',sale->'shop_id','created_at',now_at,
  'shipment_id',ship_id,'sale_line_id',l->'id','qty',l->'qty'));
  receipt_lines:=receipt_lines||jsonb_build_array(jsonb_build_object(
    'id',line_id,'variant_id',spec->>'id','sku',product_model->>'sku','productName',product_model->>'name',
    'color',spec->>'color','size',spec->>'size','condition',coalesce(l->>'condition',''),'qty',l->'qty'));
  new_moves:=new_moves||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'shop_id',sale->'shop_id','created_at',now_at,
  'lot_id',l->'lot_id','variant_id',l->'variant_id','shipment_line_id',line_id,'qty_delta',-(l->>'qty')::int,
  'unit_cost',l->'unit_cost','condition',l->'condition'));
 end loop;
 original_receipt:=jsonb_build_object(
   'version',1,'revision',1,'kind','shipment','id',ship_id,'partyId',customer->>'id','party',customer->>'name',
   'number',ship_number,'when',now_at,'saleNumber',coalesce(nullif(sale->>'doc_no',''),upper(left(sale->>'id',8))),
   'approved',true,'status','','hasPrice',false,'lines',receipt_lines);
 d:=jsonb_set(d,array['sales',index_no::text,'status'],to_jsonb('已发货'::text));
 d:=jsonb_set(d,'{shipments}',(d->'shipments')||jsonb_build_array(jsonb_build_object('id',ship_id,'shop_id',sale->'shop_id','created_at',now_at,
  'sale_id',p_sale,'status','已发货','shipped_at',now_at,'doc_no',ship_number,'receipt_snapshot',original_receipt)));
 d:=jsonb_set(d,'{shipment_lines}',(d->'shipment_lines')||new_lines);
 d:=jsonb_set(d,'{inventory_movements}',(d->'inventory_movements')||new_moves);
 return shoe_test.guest_write(revision_no,gen_random_uuid(),d);
end
$function$;
COMMIT;
