/* @shoe-part adjustStockLot */
function adjustStockLot(data,variantId,lotId,count,reason,supplier=""){
 return atomic(data,x=>{
  get(x,"variants",variantId);
  const origin=x.inventory_movements.find(m=>m.qty_delta>0&&m.lot_id===lotId&&m.variant_id===variantId);
  check(origin,"请选择该商品的有效库存批次");
  check(!supplier||lotSupplierLookup(x)(lotId)===supplier,"请选择当前供应商的库存批次");
  const n=qty(count),cost=Number(origin.unit_cost);
  const balance=lotBalance(x,lotId),held=reservation(x,lotId);
  const delta=-n;
  check(origin.unit_cost!=null&&origin.unit_cost!==""&&Number.isFinite(cost)&&cost>=0&&cost<=1e9
    &&money(cost)===cost&&["正品","折价"].includes(origin.condition),"原批次成本或品相无效，不能调整");
  check(Number.isSafeInteger(balance)&&Number.isSafeInteger(held)&&balance>=held&&Number.isSafeInteger(balance+delta),"原批次库存异常，不能调整");
  check(balance+delta>=held,"盘亏数量不能超过可用库存（"+(balance-held)+" 双），待发货锁定库存不能扣减");
  const movement=add(x,"inventory_movements",{lot_id:lotId,variant_id:variantId,qty_delta:delta,condition:origin.condition,unit_cost:cost,
   ...(origin.resale_price!=null?{resale_price:origin.resale_price}:{}),adjustment_reason:word(reason)});
  return movement.id;
 });
}


/* @shoe-part lotBalance */
function lotBalance(d2,lot){return d2.inventory_movements.filter(x=>x.lot_id===lot).reduce((s,x)=>s+x.qty_delta,0)}
/* @shoe-part reservation */
function reservation(d2,lot){return d2.sale_lines.filter(l=>l.lot_id===lot&&get(d2,"sales",l.sale_id).status==="待发货").reduce((s,x)=>s+x.qty,0)}
/* @shoe-part lots */
function lots(d2){return d2.inventory_movements.filter(x=>x.qty_delta>0).map(x=>({...x,physical:lotBalance(d2,x.lot_id),reserved:reservation(d2,x.lot_id),available:lotBalance(d2,x.lot_id)-reservation(d2,x.lot_id)}))}
/* @shoe-part inventory */
function inventory(d2){return d2.variants.map(v=>{const rows=lots(d2).filter(l=>l.variant_id===v.id);return{...v,physical:rows.reduce((n,l)=>n+l.physical,0),reserved:rows.reduce((n,l)=>n+l.reserved,0),available:rows.reduce((n,l)=>n+l.available,0),discounted:rows.filter(l=>l.condition==="折价").reduce((n,l)=>n+l.available,0)}})}
/* @shoe-part boxBalances */
function boxBalances(data,purchaseId){const byBox=new Map,variants=new Map(data.variants.map(v=>[v.id,v])),movements=new Map,held=new Map,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));for(const m of data.inventory_movements)movements.set(m.lot_id,(movements.get(m.lot_id)||0)+m.qty_delta);for(const l of data.sale_lines)pending.has(l.sale_id)&&held.set(l.lot_id,(held.get(l.lot_id)||0)+l.qty);for(const l of data.purchase_lines){if(!l.box_no||purchaseId&&l.purchase_id!==purchaseId)continue;const key=l.purchase_id+":"+l.box_no,v=variants.get(l.variant_id);if(!v)continue;byBox.has(key)||byBox.set(key,{doc:l.purchase_id,no:l.box_no,title:l.box_title,variant:v,sizes:[],physical:0,available:0});const box=byBox.get(key),physical=movements.get(l.id)||0,available=physical-(held.get(l.id)||0);const old=box.sizes.find(item=>item.size===v.size);old?(old.physical+=physical,old.available+=available):box.sizes.push({size:v.size,physical,available});box.physical+=physical,box.available+=available}return[...byBox.values()]}
/* @shoe-part emptyStockQuery */
function emptyStockQuery(){return{category:"",supplier:"",color:"",size:"",term:"",boxTerm:""}}
/* @shoe-part stockBySupplier */
function stockBySupplier(data,supplier=""){const variants=new Map(data.variants.map(v=>[v.id,v])),stock2=new Map,source=supplier?lotSupplierLookup(data):null,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));function row(id){const v=variants.get(id);return v?(stock2.has(id)||stock2.set(id,{...v,physical:0,reserved:0,available:0,discounted:0}),stock2.get(id)):null}if(!supplier)for(const v of data.variants)row(v.id);for(const m of data.inventory_movements){if(source&&source(m.lot_id)!==supplier)continue;const a=row(m.variant_id);a&&(a.physical+=m.qty_delta,a.available+=m.qty_delta,m.condition==="折价"&&(a.discounted+=m.qty_delta))}for(const l of data.sale_lines){if(!pending.has(l.sale_id)||source&&source(l.lot_id)!==supplier)continue;const a=row(l.variant_id);a&&(a.reserved+=l.qty,a.available-=l.qty,l.condition==="折价"&&(a.discounted-=l.qty))}return[...stock2.values()]}
/* @shoe-part stockCategoryMatches */
function stockCategoryMatches(v){const actual=get(d,"products",v.product_id).category;return!stockQuery.category||(stockQuery.category==="unknown"?!shoeCategories.includes(actual):actual===stockQuery.category)}
/* @shoe-part warehouseSnapshot */
let warehouseSnapshot=null,warehouseLoading=false,warehouseConfirming=false,warehouseGuest=true;

/* @shoe-part acceptWarehouse */
function acceptWarehouse(x){
 if(!x||!Number.isInteger(x.revision)||!Array.isArray(x.stock)||!Array.isArray(x.orders))throw Error("库房数据格式不正确");
 warehouseSnapshot=x;
 const safe=empty();
 if(Array.isArray(x.suppliers))safe.suppliers=x.suppliers.map(({id,name})=>({id,name}));
 x.stock.forEach((r,i)=>{const id="w-"+i;safe.products.push({id,sku:r.model,name:r.product_name||"",category:r.category});safe.variants.push({id,product_id:id,color:r.color,size:r.size});});
 x.orders.forEach(o=>{
  safe.sales.push({id:o.id,doc_no:o.number,status:o.status,created_at:o.created_at||o.date||"",warehouse_notified_at:o.date||"test",whItems:o.items,recipient:o.recipient||"",phone:o.phone||"",delivery_address:o.delivery_address||""});
  if(o.shipment)safe.shipments.push({id:o.id,doc_no:o.shipment,sale_id:o.id,shipped_at:o.shipped_at||o.date||""});
 });
 d=safe;
}

/* @shoe-part warehouseDesc */
function warehouseDesc(x){return [x.model,x.product_name,x.color,x.size].filter(Boolean).join(" · ");}

/* @shoe-part stockSupplierNames */
function stockSupplierBadge(names){return names?.size?'<small>供货商：'+e([...names].join("、"))+'</small>':"";}
function stockSupplierNames(data,supplier=""){
 const source=lotSupplierLookup(data),names=new Map(data.suppliers.map(s=>[s.id,s.name])),byVariant=new Map();
 const balances=new Map();
 for(const m of data.inventory_movements)balances.set(m.lot_id,(balances.get(m.lot_id)||0)+m.qty_delta);
 for(const lot of data.inventory_movements){
  if(lot.qty_delta<=0||(balances.get(lot.lot_id)||0)<=0)continue;
  const id=source(lot.lot_id);
  if(!id||supplier&&id!==supplier||!names.has(id))continue;
  if(!byVariant.has(lot.variant_id))byVariant.set(lot.variant_id,new Set());
  byVariant.get(lot.variant_id).add(names.get(id));
 }
 return byVariant;
}

/* @shoe-end */
