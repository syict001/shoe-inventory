// In-memory only: builds and checks a mapping to the existing 19 tables.
// Never call this with actual shop data on a server or log its return value.
export const ORDER=['profiles','suppliers','customers','products','product_skus','purchase_orders','purchase_items','sales_orders','shipments','return_orders','shipment_items','return_items','inventory','sales_items','inventory_logs','financial_transactions','payment_allocations','settings','operation_logs'];
const legacy=['shops','shop_members','suppliers','customers','products','variants','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox'];
const fail=(ok,message)=>{if(!ok) throw Error(message);};
const enc=new TextEncoder();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function stableId(user,kind,id) {
  fail(typeof id==='string'&&id.length>0,'来源编号无效');
  if(uuid.test(id)&&!['allocation'].includes(kind)) return id.toLowerCase();
  const b=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(['bailing-v3-migration-1',user,kind,id])))).slice(0,16);
  b[6]=(b[6]&15)|128;b[8]=(b[8]&63)|128;
  const h=Array.from(b,a=>a.toString(16).padStart(2,'0')).join('');
  return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
const day=value=>{
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
  const val=k=>p.find(f=>f.type===k).value;
  return [val('year'),val('month'),val('day')].join('-');
};

export async function buildPreview(data,user) {
  fail(uuid.test(user),'账号编号无效');
  fail(legacy.every(t=>Array.isArray(data?.[t])),'旧账套不完整');
  fail(data.shops.length===1&&data.shops[0].environment==='production','只接受单档口的正式账套');
  const index=Object.fromEntries(legacy.map(t=>[t,new Map(data[t].map(r=>[r.id,r]))]));
  const shop=data.shops[0];
  for(const t of legacy) {
    fail(index[t].size===data[t].length,t+' 有重复编号');
    if(t!=='shops') fail(data[t].every(r=>r.shop_id===shop.id),t+' 有跨账套记录');
  }
  const idMaps=Object.fromEntries(legacy.map(t=>[t,new Map()]));
  for(const t of legacy) for(const r of data[t]) idMaps[t].set(r.id,await stableId(user,t,r.id));
  const get=(t,k)=>{const v=index[t].get(k);fail(v,t+' 存在缺失的关联');return v;};
  const id=(t,k)=>{get(t,k);return idMaps[t].get(k);};
  const out=Object.fromEntries(ORDER.map(t=>[t,[]]));
  const add=(target,source,r,fields)=>out[target].push({user_id:user,id:id(source,r.id),created_at:r.created_at,...fields});
  const blockers=new Set();
  out.profiles.push({user_id:user,shop_name:shop.name});
  for(const [src,t] of [['suppliers','suppliers'],['customers','customers']]) for(const r of data[src]) {
    add(t,src,r,{name:r.name,phone:r.phone||null,wechat:r.wechat||null,address:(t==='customers'?r.delivery_address:r.address)||null,remark:r.notes||null,active:r.active!==false});
    if(r.contact||r.recipient) blockers.add('联系人/默认收货人尚无对应列');
  }
  for(const r of data.products){
    add('products','products',r,{product_code:r.sku,name:r.name,category:r.category||null,image_url:r.image_url||null,active:r.active!==false});
    if(r.brand||r.photo) blockers.add('鞋款品牌/照片字段需保留');
  }
  for(const r of data.variants) add('product_skus','variants',r,{product_id:id('products',r.product_id),color:r.color,size:String(r.size),sku_code:r.sku_code||null,sale_price:r.sale_price??null});
  for(const r of data.purchases) add('purchase_orders','purchases',r,{order_no:r.doc_no,business_date:day(r.created_at),supplier_id:id('suppliers',r.supplier_id),notes:r.notes||null,status:'received'});
  for(const r of data.purchase_lines){
    add('purchase_items','purchase_lines',r,{purchase_id:id('purchases',r.purchase_id),sku_id:id('variants',r.variant_id),quantity:r.qty,unit_cost:r.unit_cost,box_no:r.box_group||r.box_no||null,box_title:r.box_title||null});
    if(Object.keys(r).some(k=>k.startsWith('box_'))) blockers.add('整箱配码的原始字段需保留');
  }
  for(const r of data.sales){
    const status={'待发货':'reserved','已发货':'shipped','已取消':'cancelled'}[r.status];
    fail(status,'未知销售状态');
    add('sales_orders','sales',r,{order_no:r.doc_no,business_date:day(r.created_at),customer_id:id('customers',r.customer_id),notes:r.notes||null,
      status,shipping_address:r.delivery_address||null,recipient:r.recipient||null,phone:r.phone||null,warehouse_notified_at:r.warehouse_notified_at||null,cancel_reason:r.cancel_reason||null});
  }
  for(const r of data.shipments){
    const sale=get('sales',r.sale_id);
    add('shipments','shipments',r,{order_no:r.doc_no,business_date:day(r.shipped_at||r.created_at),sales_id:id('sales',r.sale_id),
      address:r.address||sale.delivery_address||'',tracking_no:r.tracking_no||null,carrier:r.carrier||null,shipped_at:r.shipped_at||null,status:'shipped'});
  }
  for(const r of data.returns){
    const sale=get('sales',r.sale_id),status={'待收货审核':'pending','已收货':'received','已拒绝':'rejected'}[r.status];
    fail(status,'未知退货状态');
    add('return_orders','returns',r,{order_no:r.doc_no||'TH-'+id('returns',r.id).toUpperCase(),business_date:day(r.created_at),
      sales_id:id('sales',sale.id),customer_id:id('customers',sale.customer_id),reason:r.reason||null,approved_at:r.approved_at||null,status});
  }
  const origin=new Map(), stock=new Map();
  for(const r of data.inventory_movements) {
    fail(Number.isSafeInteger(r.qty_delta)&&r.qty_delta!==0,'库存流水数量无效');
    if(r.qty_delta>0) {
      fail(!origin.has(r.lot_id),'库存批号重复');
      origin.set(r.lot_id,r);
    }
    stock.set(r.lot_id,(stock.get(r.lot_id)||0)+r.qty_delta);
  }
  const lotId=key=>{fail(origin.has(key),'缺少库存批次');return id('inventory_movements',origin.get(key).id);};
  const reservations=new Map();
  for(const r of data.sale_lines){
    const sale=get('sales',r.sale_id);
    if(sale.status==='待发货') reservations.set(r.lot_id,(reservations.get(r.lot_id)||0)+r.qty);
    add('sales_items','sale_lines',r,{sales_id:id('sales',r.sale_id),lot_id:lotId(r.lot_id),sku_id:id('variants',r.variant_id),
      quantity:r.qty,unit_cost:r.unit_cost,unit_price:r.unit_price});
  }
  for(const r of data.shipment_lines){
    const sl=get('sale_lines',r.sale_line_id),sh=get('shipments',r.shipment_id);
    fail(sl.sale_id===sh.sale_id,'发货明细不属于该销售单');
    add('shipment_items','shipment_lines',r,{shipment_id:id('shipments',sh.id),sales_item_id:id('sale_lines',sl.id),sales_id:id('sales',sl.sale_id),sku_id:id('variants',sl.variant_id),
      lot_id:lotId(sl.lot_id),unit_cost:sl.unit_cost,quantity:r.qty});
  }
  for(const r of data.return_lines){
    const ret=get('returns',r.return_id),shl=get('shipment_lines',r.shipment_line_id),sl=get('sale_lines',shl.sale_line_id);
    fail(sl.sale_id===ret.sale_id,'退货明细不属于该销售单');
    const restock=[...origin.values()].filter(m=>m.return_line_id===r.id).reduce((sum,m)=>sum+m.qty_delta,0);
    add('return_items','return_lines',r,{return_id:id('returns',ret.id),shipment_item_id:id('shipment_lines',shl.id),
      sales_id:id('sales',ret.sale_id),sku_id:id('variants',sl.variant_id),unit_cost:sl.unit_cost,
      quantity:r.qty,restock_qty:restock,refund_amount:r.refund_amount,resale_price:r.resale_price??null});
  }
  for(const r of origin.values()){
    const quantity=stock.get(r.lot_id), reserved_qty=reservations.get(r.lot_id)||0;
    fail(quantity>=reserved_qty,'库存小于预留数量，不做静默修正');
    const condition={'正品':'normal','折价':'discount'}[r.condition];fail(condition,'未知库存品质');
    add('inventory','inventory_movements',r,{sku_id:id('variants',r.variant_id),
      purchase_item_id:r.purchase_line_id?id('purchase_lines',r.purchase_line_id):null,return_item_id:r.return_line_id?id('return_lines',r.return_line_id):null,
      unit_cost:r.unit_cost,resale_price:r.resale_price??null,condition,quantity,reserved_qty});
  }
  for(const r of data.inventory_movements){
    add('inventory_logs','inventory_movements',r,{lot_id:lotId(r.lot_id),kind:r.shipment_line_id?'ship':r.return_line_id?'return':r.purchase_line_id?'receipt':'adjust',
      shipment_item_id:r.shipment_line_id?id('shipment_lines',r.shipment_line_id):null,quantity_change:r.qty_delta,reserved_change:0,request_id:id('inventory_movements',r.id)});
  }
  for(const r of data.payments){
    fail([r.purchase_id,r.sale_id,r.return_id].filter(Boolean).length===1,'收付款缺少唯一来源单据');
    const s=r.sale_id?get('sales',r.sale_id):r.return_id?get('sales',get('returns',r.return_id).sale_id):null;
    const p=r.purchase_id?get('purchases',r.purchase_id):null;
    fail(r.direction==='收入'?r.sale_id&&s:r.direction==='支出','收付款方向不匹配');
    add('financial_transactions','payments',r,{transaction_no:'JY-'+id('payments',r.id).toUpperCase(),
      kind:r.direction==='收入'?'receipt':p?'payment':'refund',customer_id:s?id('customers',s.customer_id):null,
      supplier_id:p?id('suppliers',p.supplier_id):null,amount:r.amount,payment_method:r.method||null,transaction_date:day(r.created_at),notes:r.notes||null});
    out.payment_allocations.push({user_id:user,id:await stableId(user,'allocation',r.id),created_at:r.created_at,transaction_id:id('payments',r.id),
      sales_id:r.sale_id?id('sales',r.sale_id):null,purchase_id:p?id('purchases',p.id):null,return_id:r.return_id?id('returns',r.return_id):null,amount:r.amount});
  }
  if(Object.keys(shop.daily_checks??{}).length) blockers.add('每日对账结果尚未接入分表');
  if(data.attachments.length) blockers.add('附件照片尚无对应存储入口');
  if(data.notification_settings.length||data.notification_outbox.length) blockers.add('库房通知历史尚无对应表');
  if(data.shop_members.length) blockers.add('旧账号成员信息需核对');
  if(Object.keys(data).some(k=>!legacy.includes(k))) blockers.add('旧账套扩展数据需保留');
  return {tables:out,summary:{counts:Object.fromEntries(ORDER.map(t=>[t,out[t].length])),blockers:[...blockers],
    requiresPrivacyDecision:true,canCutOver:false}};
}
