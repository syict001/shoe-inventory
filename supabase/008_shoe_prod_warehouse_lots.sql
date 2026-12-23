-- 库房按箱、按入库批次查库存；店主允许时还能看到供货商（shoe_prod）。
-- 只给库房库存表加两列，并更新库房的发布和读取两个函数。逐项挑字段写入，进价、客户名等即使传来也不会存。权限不变。
alter table shoe_prod.warehouse_stock add column lots jsonb not null default '[]',add column by_supplier jsonb not null default '[]';
create or replace function public.inventory_v3_wh_prod_publish(p_ledger integer,p_orders jsonb,p_stock jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare o uuid:=public.inventory_v3_inc_prod_allowed(); st shoe_prod.warehouse_state%rowtype; rev integer;
begin
 if p_ledger is null or p_ledger<1 or jsonb_typeof(p_orders) is distinct from 'array' or jsonb_typeof(p_stock) is distinct from 'array'
  or jsonb_array_length(p_orders)>2000 or jsonb_array_length(p_stock)>20000 or octet_length(p_orders::text)+octet_length(p_stock::text)>8000000
  then raise exception 'invalid warehouse data' using errcode='22023'; end if;
 insert into shoe_prod.warehouse_state(owner_id) values(o) on conflict do nothing;
 select * into st from shoe_prod.warehouse_state where owner_id=o for update;
 if not exists(select 1 from shoe_prod.warehouse_accounts where owner_id=o and state<>'disabled') then return public.inventory_v3_wh_prod_poll(); end if;
 if p_ledger<st.ledger_rev then return public.inventory_v3_wh_prod_poll(); end if; -- 另一台设备已同步过更新的账
 rev:=st.revision+1;
 create temp table wh_in on commit drop as select x->>'id' id,left(x->>'number',80) number,case when x->>'status'='shipped' then 'shipped' else 'pending' end status,(x->>'ordered_at')::timestamptz ordered_at,
  left(coalesce(x->>'recipient',''),200) recipient,left(coalesce(x->>'phone',''),60) phone,left(coalesce(x->>'address',''),1000) address,left(coalesce(x->>'picking_note',''),200) picking_note,left(coalesce(x->>'shipment',''),80) shipment,(x->>'shipped_at')::timestamptz shipped_at,
  (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('model',i->>'model','color',i->>'color','size',i->>'size','qty',(i->>'qty')::int,'supplier_id',left(i->>'supplier_id',256),'supplier_name',left(i->>'supplier_name',120))) order by i->>'model',i->>'color',i->>'size',i->>'supplier_name'),'[]') from jsonb_array_elements(x->'items') i) items
  from jsonb_array_elements(p_orders) x;
 delete from shoe_prod.warehouse_orders w where w.owner_id=o and w.status='pending' and not exists(select 1 from wh_in where id=w.sale_id);
 insert into shoe_prod.warehouse_orders as w(owner_id,sale_id,number,status,ordered_at,recipient,phone,address,picking_note,items,changed_rev,shipment,shipped_at)
  select o,id,number,status,ordered_at,recipient,phone,address,picking_note,items,rev,shipment,shipped_at from wh_in
 on conflict(owner_id,sale_id) do update set number=excluded.number,ordered_at=excluded.ordered_at,recipient=excluded.recipient,phone=excluded.phone,address=excluded.address,picking_note=excluded.picking_note,items=excluded.items,
  changed_rev=case when (w.number,w.recipient,w.phone,w.address,w.picking_note,w.items)is distinct from(excluded.number,excluded.recipient,excluded.phone,excluded.address,excluded.picking_note,excluded.items) then rev else w.changed_rev end,
  shipment=excluded.shipment,
  -- 库房已发货而账里还没发：保持已发货，等店主入账；其余以账为准
  status=case when excluded.status='shipped' or w.shipped_by is not null then 'shipped' else 'pending' end,
  applied=excluded.status='shipped' or w.shipped_by is null,
  shipped_at=case when w.shipped_by is not null then w.shipped_at else excluded.shipped_at end;
 delete from shoe_prod.warehouse_stock where owner_id=o;
 insert into shoe_prod.warehouse_stock(owner_id,model,color,size,product_name,category,physical,reserved,discounted,lots,by_supplier) select o,left(x->>'model',120),left(x->>'color',120),left(x->>'size',40),left(coalesce(x->>'product_name',''),200),left(coalesce(x->>'category',''),40),(x->>'physical')::int,(x->>'reserved')::int,(x->>'discounted')::int,
  (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('purchase_no',left(l->>'purchase_no',80),'date',left(l->>'date',10),'box_no',left(l->>'box_no',20),'physical',(l->>'physical')::int,'reserved',(l->>'reserved')::int,'available',(l->>'available')::int,'returned',(l->>'returned')::boolean,
    'supplier_id',left(l->>'supplier_id',256),'supplier_name',left(l->>'supplier_name',120)))),'[]') from jsonb_array_elements(coalesce(x->'lots','[]')) l),
  (select coalesce(jsonb_agg(jsonb_build_object('id',left(b->>'id',256),'name',left(b->>'name',120),'physical',(b->>'physical')::int,'reserved',(b->>'reserved')::int,'available',(b->>'available')::int,'discounted',(b->>'discounted')::int)),'[]') from jsonb_array_elements(coalesce(x->'by_supplier','[]')) b)
  from jsonb_array_elements(p_stock) x;
 -- 店主关掉“库房能看到供货商”后，连以前发过的单里的供货商也一起清掉
 if not exists(select 1 from shoe_prod.warehouse_stock where owner_id=o and by_supplier<>'[]') then
  update shoe_prod.warehouse_orders set items=(select jsonb_agg(i-'supplier_id'-'supplier_name') from jsonb_array_elements(items) i) where owner_id=o and items::text like '%"supplier_%';
 end if;
 -- 还没入账的发货先从库房看到的库存里扣掉
 update shoe_prod.warehouse_stock s set physical=s.physical-q.n,reserved=greatest(0,s.reserved-q.n) from
  (select i->>'model' m,i->>'color' c,i->>'size' z,sum((i->>'qty')::int)::int n from shoe_prod.warehouse_orders w,jsonb_array_elements(w.items) i where w.owner_id=o and not w.applied group by 1,2,3) q
  where s.owner_id=o and (s.model,s.color,s.size)=(q.m,q.c,q.z);
 update shoe_prod.warehouse_state set revision=rev,ledger_rev=p_ledger where owner_id=o;
 drop table wh_in;
 return public.inventory_v3_wh_prod_poll();
end $fn$;
create or replace function public.inventory_v3_wh_prod_read() returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('revision',coalesce((select revision from shoe_prod.warehouse_state where owner_id=o),1),
  'stock',coalesce((select jsonb_agg(jsonb_build_object('model',model,'color',color,'size',size,'product_name',product_name,'category',category,'physical',physical,'reserved',reserved,'available',physical-reserved,'discounted',discounted,'lots',lots)||case when by_supplier='[]' then '{}'::jsonb else jsonb_build_object('by_supplier',by_supplier) end order by model,color,size) from shoe_prod.warehouse_stock where owner_id=o),'[]'),
  'orders',coalesce((select jsonb_agg(jsonb_build_object('id',sale_id,'number',number,'status',case status when 'shipped' then '已发货' else '待发货' end,'date',to_char(ordered_at at time zone 'Asia/Shanghai','YYYY-MM-DD'),'created_at',ordered_at,
   'recipient',recipient,'phone',phone,'delivery_address',address,'picking_note',picking_note,'items',items,'shipment',case when status='shipped' then coalesce(nullif(shipment,''),number) else '' end,'shipped_at',shipped_at) order by ordered_at desc)
   from shoe_prod.warehouse_orders where owner_id=o and (status='pending' or shipped_at>now()-interval '60 days')),'[]'))
 from (select public.inventory_v3_wh_prod_owner() o) q
$fn$;
