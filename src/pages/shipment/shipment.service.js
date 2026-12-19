/* @shoe-part deliveryInfo */
function deliveryInfo(v={},previousPhone=""){return{recipient:String(v.recipient||"").trim().slice(0,120),phone:checkedNewMobilePhone(v.phone,previousPhone),delivery_address:String(v.delivery_address||"").trim().slice(0,500)}}
/* @shoe-part setDelivery */
function setDelivery(d2,id,info){return atomic(d2,x=>{const s=get(x,"sales",id),customer=get(x,"customers",s.customer_id),previous=info.phone===s.phone?s.phone:customer.phone,next=deliveryInfo(info,previous);return check(s.status==="待发货"&&!s.warehouse_notified_at,"已通知库房，不能直接修改收货地址"),Object.assign(s,next),info.save_default&&Object.assign(customer,next),id})}
/* @shoe-part notifyWarehouse */
function notifyWarehouse(d2,id){return atomic(d2,x=>{var _a;const s=get(x,"sales",id);return check(s.status==="待发货"&&!s.warehouse_notified_at,"此单已通知或已发货"),check((_a=s.delivery_address)==null?void 0:_a.trim(),"请先填写收货地址"),s.warehouse_notified_at=stamp(),add(x,"notification_outbox",{sale_id:id,event_type:"warehouse_request",idempotency_key:"warehouse:"+id,status:"pending",attempts:0}),id})}
/* @shoe-part ship */
function ship(d2,id){return atomic(d2,x=>{const s=get(x,"sales",id);check(s.status==="待发货","此单已发货或取消"),check(s.warehouse_notified_at&&s.delivery_address,"必须先通知库房并确认收货地址");const shippedAt=stamp(),sh=addOrder(x,"shipments","FH",{sale_id:id,status:"已发货",shipped_at:shippedAt},shippedAt);for(const l of x.sale_lines.filter(v=>v.sale_id===id)){check(lotBalance(x,l.lot_id)>=l.qty,"实际库存不足");const sl=add(x,"shipment_lines",{shipment_id:sh.id,sale_line_id:l.id,qty:l.qty});add(x,"inventory_movements",{lot_id:l.lot_id,variant_id:l.variant_id,shipment_line_id:sl.id,qty_delta:-l.qty,unit_cost:l.unit_cost,condition:l.condition})}return s.status="已发货",captureOriginalReceipt(x,"shipment",sh.id),sh.id})}
/* @shoe-part shipmentText */
function shipmentText(d2,id){const s=get(d2,"sales",id),c=get(d2,"customers",s.customer_id),source=lotSupplierLookup(d2),names=new Map(d2.suppliers.map(x=>[x.id,x.name])),groups=new Map;let total=0;for(const l of d2.sale_lines){if(l.sale_id!==id)continue;const supplier=source(l.lot_id),key=JSON.stringify([l.variant_id,l.condition,supplier,supplier?"":l.lot_id]);groups.has(key)||groups.set(key,{variant:l.variant_id,condition:l.condition,supplier,qty:0}),groups.get(key).qty+=l.qty,total+=l.qty}const items2=[...groups.values()].map(l=>"型号："+label(d2,get(d2,"variants",l.variant))+" × "+l.qty+" 双（"+l.condition+(names.has(l.supplier)?" · "+names.get(l.supplier):"")+"）");return["【仓库配货单】","单号："+orderNumber(s),"客户："+c.name,"收货人："+(s.recipient||c.name),"电话："+(s.phone||"未填写"),"地址："+(s.delivery_address||"未填写"),...items2,"合计："+total+" 双",s.notes?"备注："+s.notes:""].filter(Boolean).join(`
`)}
/* @shoe-part warehousePhotoBase64 */
async function warehousePhotoBase64(file){
 if(!file)return "";
 if(file.size>16000000||!file.type.startsWith("image/"))throw Error("请选择不超过 16 MB 的图片。");
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error("照片打不开，请换一张。"));image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>60000000)throw Error("照片尺寸太大，请换一张。");
  const c=document.createElement("canvas"),ctx=c.getContext("2d");if(!ctx)throw Error("这台设备暂时无法处理照片。");
  for(const max of [1024,800,640]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   c.width=Math.max(1,Math.round(image.naturalWidth*scale));c.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
   const encoded=c.toDataURL("image/jpeg",0.72);
   if(encoded.startsWith("data:image/jpeg;base64,")&&encoded.length<=320023)return encoded.slice(23);
  }
  throw Error("照片压缩后仍太大，请换一张。");
 }finally{URL.revokeObjectURL(url);}
}

/* @shoe-part warehouseShip */
async function warehouseShip(id,button){
 if(!warehouseConfirming)warehouseShipEvidence(id,button);
}



/* @shoe-part shipmentSupplierMatcher */
// Resolve the allocated lot, including stock from earlier customer returns.
function shipmentSupplierMatcher(data){
 const source=lotSupplierLookup(data);
 return (lines,supplier)=>!supplier||lines.some(line=>String(source(line.lot_id))===supplier);
}
/* @shoe-end */
