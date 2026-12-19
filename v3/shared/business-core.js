const TABLES=["shops","shop_members","products","variants","suppliers","customers","purchases","purchase_lines","sales","sale_lines","shipments","shipment_lines","returns","return_lines","inventory_movements","payments","attachments","notification_settings","notification_outbox"],SHOP="demo-shop",shoeCategories=["女鞋","男鞋"],BOX_WOMEN=[36,37,38,39,40],BOX_MEN=[40,41,42,43,44],BOX_MAX=99,BOX_SIZE_MAX=20,uid=()=>{var _a,_b;return((_b=(_a=globalThis.crypto)==null?void 0:_a.randomUUID)==null?void 0:_b.call(_a))||Date.now().toString(36)+Math.random().toString(36).slice(2)},stamp=()=>new Date().toISOString();function beijingClock(value){return new Date(new Date(value).getTime()+8*60*60*1e3)}function beijingDateKey(value){const t=beijingClock(value);return Number.isFinite(+t)?t.toISOString().slice(0,10):""}function orderPrefix(type,when){const day=beijingDateKey(when);return day?type+"-"+day.slice(2).replace(/-/g,"")+"-":""}function indexOrderNumbers(rows){const high=new Map;for(const{doc_no}of rows){const match=typeof doc_no=="string"&&doc_no.match(/^((?:JH|XS|FH)-[0-9]{6}-)([0-9]+)$/);match&&Number.isSafeInteger(Number(match[2]))&&high.set(match[1],Math.max(high.get(match[1])||0,Number(match[2])))}return high}function takeOrderNumber(high,prefix){const next=(high.get(prefix)||0)+1;return check(Number.isSafeInteger(next),"当天单号已达上限"),high.set(prefix,next),prefix+String(next).padStart(3,"0")}function fillOrderNumbers(rows,type){const high=indexOrderNumbers(rows),when=row=>type==="FH"&&row.shipped_at||row.created_at,previous=rows.filter(row=>!row.doc_no&&beijingDateKey(when(row))).sort((a,b)=>new Date(when(a))-new Date(when(b))||String(a.id).localeCompare(String(b.id),"en"));for(const row of previous)row.doc_no=takeOrderNumber(high,orderPrefix(type,when(row)));return high}function hydrateOrderNumbers(data){return fillOrderNumbers(data.purchases,"JH"),fillOrderNumbers(data.sales,"XS"),fillOrderNumbers(data.shipments,"FH"),data}function addOrder(d2,table,type,values,when=stamp()){const high=fillOrderNumbers(d2[table],type);return add(d2,table,{...values,created_at:when,doc_no:takeOrderNumber(high,orderPrefix(type,when))})}const money=n=>Math.round(Number(n)*100)/100;function check(x,m){if(!x)throw Error(m)}function qty(n){return n=Number(n),check(Number.isSafeInteger(n)&&n>0&&n<=1e6,"数量必须为正整数"),n}function amount(n){return n=Number(n),check(Number.isFinite(n)&&n>=0&&n<=1e9,"金额不正确"),money(n)}function word(v){return v=String(v!=null?v:"").trim(),check(v&&v.length<=120,"请填写名称或编号（最多120字）"),v}function add(d2,t,v){const x={id:uid(),shop_id:SHOP,created_at:stamp(),...v};return d2[t].push(x),x}function get(d2,t,id){const v=d2[t].find(x=>x.id===id);return check(v,"关联记录不存在"),v}function atomic(d2,work){const copy=appCloneData(d2),result=work(copy);for(const t of TABLES)d2[t]=copy[t];return result}function empty(){return Object.fromEntries(TABLES.map(t=>[t,[]]))}function party(d2,t,name){return name=word(name),d2[t].find(x=>x.name===name)||add(d2,t,{name,contact:"",notes:""})}function variant(d2,r){let p=d2.products.find(x=>x.sku===word(r.sku));if(p||(p=add(d2,"products",{sku:word(r.sku),name:word(r.name)})),r.category&&(check(shoeCategories.includes(r.category),"请选择女鞋或男鞋"),check(!shoeCategories.includes(p.category)||p.category===r.category,"同款已有分类，请到库存详情修改"),p.category=r.category),r.brand){const brand=word(r.brand);check(brand.length<=40,"品牌最多 40 字"),check(!p.brand||p.brand.toLowerCase()===brand.toLowerCase(),"同款已有品牌，请到库存详情修改"),p.brand=p.brand||brand}const color=word(r.color),size=word(r.size);return d2.variants.find(x=>x.product_id===p.id&&x.color===color&&x.size===size)||add(d2,"variants",{product_id:p.id,color,size})}function label(d2,v){const p=get(d2,"products",v.product_id);return p.sku+" · "+p.name+" · "+v.color+" / "+v.size}
function correctPurchaseNote(data,id,next,reason){
 return atomic(data,x=>{
  const p=get(x,"purchases",id),note=String(next??"").trim(),why=word(reason),previous=p.notes??"";
  check(note.length<=300,"备注最多 300 字");check(note!==previous,"备注没有变化");
  p.notes=note;p.note_corrections=[...(p.note_corrections??[]),{previous,next:note,reason:why,created_at:stamp()}];
  return id;
 });
}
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

function lotBalance(d2,lot){return d2.inventory_movements.filter(x=>x.lot_id===lot).reduce((s,x)=>s+x.qty_delta,0)}function reservation(d2,lot){return d2.sale_lines.filter(l=>l.lot_id===lot&&get(d2,"sales",l.sale_id).status==="待发货").reduce((s,x)=>s+x.qty,0)}function lots(d2){return d2.inventory_movements.filter(x=>x.qty_delta>0).map(x=>({...x,physical:lotBalance(d2,x.lot_id),reserved:reservation(d2,x.lot_id),available:lotBalance(d2,x.lot_id)-reservation(d2,x.lot_id)}))}function inventory(d2){return d2.variants.map(v=>{const rows=lots(d2).filter(l=>l.variant_id===v.id);return{...v,physical:rows.reduce((n,l)=>n+l.physical,0),reserved:rows.reduce((n,l)=>n+l.reserved,0),available:rows.reduce((n,l)=>n+l.available,0),discounted:rows.filter(l=>l.condition==="折价").reduce((n,l)=>n+l.available,0)}})}function purchase(d2,{supplier,lines,memo="",paid=0,presets=[]}){return atomic(d2,x=>{rememberBoxPresets(x,presets),check(lines.length>0,"请添加进货明细");const p=party(x,"suppliers",supplierPurchaseName(x,supplier)),head2=addOrder(x,"purchases","JH",{supplier_id:p.id,notes:String(memo).slice(0,300)});let total=0;for(const r of lines){const v=variant(x,r),q=qty(r.qty),cost=amount(r.cost),l=add(x,"purchase_lines",{purchase_id:head2.id,variant_id:v.id,qty:q,unit_cost:cost,...r.box_no?{box_no:r.box_no,box_title:r.box_title}:{}});total+=q*cost,add(x,"inventory_movements",{lot_id:l.id,variant_id:v.id,purchase_line_id:l.id,qty_delta:q,unit_cost:cost,condition:"正品"})}return paid=amount(paid),check(paid<=money(total),"付款不能超过采购金额"),paid&&add(x,"payments",{purchase_id:head2.id,amount:paid,direction:"支出"}),head2.id})}function lotSupplierLookup(data){const index=items2=>new Map(items2.map(x=>[x.id,x])),purchases=index(data.purchases),purchaseLines=index(data.purchase_lines),returnLines=index(data.return_lines),shipmentLines=index(data.shipment_lines),saleLines=index(data.sale_lines),origins=new Map(data.inventory_movements.filter(x=>x.qty_delta>0).map(x=>[x.lot_id,x])),cache=new Map;return initial=>{var _a,_b,_c,_d;let current=initial,supplier="";const visited=new Set;for(;current&&!visited.has(current);){if(cache.has(current)){supplier=cache.get(current);break}visited.add(current);const origin=origins.get(current);if(!origin)break;if(origin.purchase_line_id){supplier=((_b=purchases.get((_a=purchaseLines.get(origin.purchase_line_id))==null?void 0:_a.purchase_id))==null?void 0:_b.supplier_id)||"";break}const shipment=shipmentLines.get((_c=returnLines.get(origin.return_line_id))==null?void 0:_c.shipment_line_id);current=(_d=saleLines.get(shipment==null?void 0:shipment.sale_line_id))==null?void 0:_d.lot_id}for(const id of visited)cache.set(id,supplier);return supplier}}function sale(d2,{customer,lines,memo="",paid=0,delivery,collection=""}){return atomic(d2,x=>{check(lines.length>0,"请添加销售明细");const c=party(x,"customers",customer);check(!c.inactive_at,"该客户已停用，请在客户管理恢复使用后再开单。");const head2=addOrder(x,"sales","XS",{customer_id:c.id,status:"待发货",notes:String(memo).slice(0,300),...deliveryInfo(delivery||c)});delivery!=null&&delivery.save_default&&Object.assign(c,deliveryInfo(delivery));let total=0;const supplierOf=lines.some(r=>r.supplier_id)?lotSupplierLookup(x):null;for(const r of lines){const q=qty(r.qty),price=amount(r.price),condition=r.condition||"正品",supplier=r.supplier_id?get(x,"suppliers",r.supplier_id):null,eligible=lots(x).filter(l=>l.variant_id===r.variant_id&&l.available>0&&l.condition===condition&&(!supplier||supplierOf(l.lot_id)===supplier.id));r.lot_id&&eligible.splice(0,eligible.length,...eligible.filter(l=>l.lot_id===r.lot_id)),check(eligible.reduce((n,l)=>n+l.available,0)>=q,supplier?supplier.name+"的可用库存不足":"可用库存不足");let left=q;for(const l of eligible){const take=Math.min(left,l.available);if(take&&(add(x,"sale_lines",{sale_id:head2.id,variant_id:l.variant_id,lot_id:l.lot_id,qty:take,unit_price:price,unit_cost:l.unit_cost,condition:l.condition}),left-=take),!left)break}total+=q*price}return paid=amount(paid),check(paid<=money(total),"收款不能超过销售金额"),collection&&(check(["full","partial","none"].includes(collection),"请选择收款情况"),check(collection==="full"?paid===money(total):collection==="none"?paid===0:paid>0&&paid<money(total),"实收金额和收款情况不一致")),paid&&add(x,"payments",{sale_id:head2.id,amount:paid,direction:"收入"}),head2.id})}const PHONE_HINT="手机号须为 11 位，座机请填写区号；国际号码以 + 开头。";const PHONE_MAX_DIGITS=15,PHONE_LIMIT_TEXT="电话号码最多 15 位数字（含国家或地区代码），空格、横线和括号不计。";
function phoneDigits(value){return (String(value||"").match(/[0-9０-９]/g)||[]).length;}
function checkedPhone(value){const input=String(value!=null?value:"").trim().replace(/[０-９]/g,ch=>String(ch.charCodeAt(0)-65296)).replace(/＋/g,"+").replace(/[－–—]/g,"-").replace(/（/g,"(").replace(/）/g,")");if(!input)return"";check(phoneDigits(input)<=PHONE_MAX_DIGITS,PHONE_LIMIT_TEXT);check(input.length<=35&&/^\+?[0-9\s()-]+$/.test(input),PHONE_HINT);const number=input.replace(/[\s()-]/g,""),mainland=n=>/^1[3-9]\d{9}$/.test(n)||/^0[1-9]\d{8,10}$/.test(n);let valid;if(number.startsWith("+86")){const local=number.slice(3);valid=mainland(local)||!/^1[3-9]/.test(local)&&/^[1-9]\d{8,10}$/.test(local)&&mainland("0"+local)}else valid=number.startsWith("+")?/^\+[1-9]\d{7,14}$/.test(number):mainland(number);return check(valid,PHONE_HINT),input}function deliveryInfo(v={}){return{recipient:String(v.recipient||"").trim().slice(0,120),phone:checkedPhone(v.phone),delivery_address:String(v.delivery_address||"").trim().slice(0,500)}}const customerRegionKeys=["province","city","district"],customerRegionLabels={province:"省份",city:"城市",district:"区县"};
function customerRegion(c){
 const addr=String(c.delivery_address||c.address||"").trim();
 const prefix=addr.match(/^(北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|(?:河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)省)/);
 const cityLevel=/^(?:北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区)$/;
 const next=prefix?addr.slice(prefix[0].length).trimStart():"";
 const city=prefix&&(cityLevel.test(prefix[0])?prefix:next.match(/^[\u4e00-\u9fff]{2,10}?(?:自治州|地区|市|盟)/));
 const tail=city?(cityLevel.test(city[0])?next:next.slice(city[0].length).trimStart()):"";
 const district=tail.match(/^[\u4e00-\u9fff]{1,8}?(?:自治县|区|县|旗|市)(?!街道|大道|路)/);
 const parsed={province:prefix?.[0]||"",city:city?.[0]||"",district:district?.[0]||""};
 const region=Object.fromEntries(customerRegionKeys.map(k=>[k,Object.hasOwn(c,k)?String(c[k]||"").trim():parsed[k]]));
 if(!region.province)region.city="";
 if(!region.city)region.district="";
 return region;
}
function customerRegionMatches(c,selected){const r=customerRegion(c);return customerRegionKeys.every(k=>!selected[k]||selected[k]===r[k])}
function customerRegionOptions(rows,key,selected){
 const parents=customerRegionKeys.slice(0,customerRegionKeys.indexOf(key));
 return [...new Set(rows.map(customerRegion).filter(r=>parents.every(p=>!selected[p]||selected[p]===r[p])).map(r=>r[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
}
const customerWechatKeys=["wechat_id","wechat_nickname"];
function saveParty(d2,table,id,info){return atomic(d2,x=>{check(["customers","suppliers"].includes(table),"往来单位类型不正确");const name=word(info.name);check(!x[table].some(p=>p.name===name&&p.id!==id),"名称已存在，请选择已有资料");const values={name,contact:String(info.contact||"").trim().slice(0,120),phone:checkedPhone(info.phone),notes:String(info.notes||"").trim().slice(0,300)};return table==="customers"?Object.assign(values,deliveryInfo(info),Object.fromEntries(customerRegionKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,40)])),Object.fromEntries(customerWechatKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,64)]))):values.address=String(info.address||"").trim().slice(0,500),id?(Object.assign(get(x,table,id),values),id):add(x,table,values).id})}function supplierPurchaseName(data,value){
 const name=word(value),s=data.suppliers.find(row=>row.name===name);
 check(!s?.inactive_at,"该供货商已停用，请先在供货商管理恢复使用。");
 return name;
}
function supplierReferences(data){return new Set(data.purchases.map(row=>row.supplier_id))}
function supplierStateChange(data,id,action){return atomic(data,x=>{
 const supplier=get(x,"suppliers",id);
 if(action==="restore"){delete supplier.inactive_at;return id}
 if(action==="delete"){
  check(!supplierReferences(x).has(id),"这个供货商有历史采购单，不能删除。");
  x.suppliers=x.suppliers.filter(row=>row.id!==id);return id;
 }
 check(action==="disable","未知操作。");
 supplier.inactive_at=supplier.inactive_at||stamp();
 return id;
})}
function customerStateChange(data,id,action){return atomic(data,x=>{
 const customer=get(x,"customers",id);
 if(action==="restore"){delete customer.inactive_at;return id}
 const previous=x.sales.filter(s=>s.customer_id===id);
 if(action==="delete"){
   check(!previous.length,"这个客户有历史销售单，不能删除。");
   x.customers=x.customers.filter(c=>c.id!==id);return id;
 }
 check(action==="disable","未知操作。");
 check(!previous.some(s=>s.status==="待发货"),"这个客户还有未发货订单，请先发货或取消该订单，再停用客户。");
 customer.inactive_at=customer.inactive_at||stamp();return id;
})}
function saveCustomer(d2,id,info){return atomic(d2,x=>{const c=get(x,"customers",id);return Object.assign(c,deliveryInfo(info)),id})}function setDelivery(d2,id,info){return atomic(d2,x=>{const s=get(x,"sales",id);return check(s.status==="待发货"&&!s.warehouse_notified_at,"已通知库房，不能直接修改收货地址"),Object.assign(s,deliveryInfo(info)),info.save_default&&Object.assign(get(x,"customers",s.customer_id),deliveryInfo(info)),id})}function notifyWarehouse(d2,id){return atomic(d2,x=>{var _a;const s=get(x,"sales",id);return check(s.status==="待发货"&&!s.warehouse_notified_at,"此单已通知或已发货"),check((_a=s.delivery_address)==null?void 0:_a.trim(),"请先填写收货地址"),s.warehouse_notified_at=stamp(),add(x,"notification_outbox",{sale_id:id,event_type:"warehouse_request",idempotency_key:"warehouse:"+id,status:"pending",attempts:0}),id})}function cancelSale(data,id,reason,refundConfirmed=false,method="",expectedPaid=0){return atomic(data,x=>{const s=get(x,"sales",id);check(s.status==="待发货"&&!x.shipments.some(sh=>sh.sale_id===id),"已发货或已取消的单据不能取消");const paid=money(x.payments.filter(p=>p.sale_id===id&&p.direction==="收入").reduce((n,p)=>n+Number(p.amount),0));check(paid===expectedPaid,"收款金额已被其他设备修改，请重新核对");check(!paid||refundConfirmed,"已收款订单必须先实际全额退款");if(paid){check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择退款方式");add(x,"payments",{sale_id:id,amount:paid,direction:"支出",method,notes:"取消订单全额退款",cancel_refund:true})}s.status="已取消";s.cancelled_at=stamp();s.cancel_reason=word(reason);for(const n of x.notification_outbox.filter(n=>n.sale_id===id&&n.status==="pending"))n.status="cancelled";return id})}
function canEditPendingSale(data,order){
 return order.status==="待发货"&&!order.warehouse_notified_at&&!order.wechat_sent_at
  && !data.shipments.some(s=>s.sale_id===order.id)
  && !data.returns.some(r=>r.sale_id===order.id)
  && !data.notification_outbox.some(n=>n.sale_id===order.id&&n.event_type==="warehouse_request");
}
function pendingSaleCash(data,id){
 return data.payments.filter(p=>p.sale_id===id);
}
function pendingSaleNetPaid(data,id){
 return pendingSaleCash(data,id).reduce((n,p)=>n+(p.direction==="收入"?1:-1)*Math.round(Number(p.amount)*100),0);
}
function editPendingSale(data,id,{customer_id,delivery,lines,expected}){
 return atomic(data,x=>{
  const order=get(x,"sales",id),oldLines=x.sale_lines.filter(l=>l.sale_id===id);
  check(canEditPendingSale(x,order),"已通知库房、发货、退货或取消，不能直接修改此销售单。");
  check(expected===pendingSaleEditVersion(x,order),"这张单已变化，请返回详情重新打开再修改。");
  const customer=get(x,"customers",customer_id);
  check(customer_id===order.customer_id||!customer.inactive_at,"此客户已停用，请选择其他客户。");
  check(customer_id===order.customer_id||!pendingSaleCash(x,id).length,"已有收款或退款记录，不能更换客户。");
  check(Array.isArray(lines)&&lines.length===oldLines.length,"开单明细已变化，请重新打开。");
  const oldById=new Map(oldLines.map(l=>[l.id,l])),newById=new Map(),byLot=new Map();
  let total=0,pairs=0;
  for(const line of lines){
   const old=oldById.get(line.id);
   check(old&&!newById.has(line.id),"原开单明细已变化，请重新打开。");
   check(String(line.qty).trim()!==""&&String(line.price).trim()!=="","请填写双数和每双售价。");
   const q=Number(line.qty),p=amount(line.price);
   check(Number.isSafeInteger(q)&&q>=0&&q<=1e6,"双数须为非负整数。");
   newById.set(line.id,{qty:q,unit_price:p});
   byLot.set(old.lot_id,(byLot.get(old.lot_id)||0)+q);
   total+=q*Math.round(p*100);pairs+=q;
  }
  check(pairs>0,"请保留至少一双；整单不要了请取消订单。");
  check(Number.isSafeInteger(total)&&total>=pendingSaleNetPaid(x,id),"修改后的金额不能少于实际已收款。");
  for(const [lotId,requested] of byLot){
   const other=x.sale_lines.filter(l=>l.lot_id===lotId&&l.sale_id!==id&&get(x,"sales",l.sale_id).status==="待发货").reduce((n,l)=>n+l.qty,0);
   check(requested<=lotBalance(x,lotId)-other,"原供货批次库存不足，请减少双数。");
  }
  const deliveryFields=deliveryInfo(delivery);
  const edits=Array.isArray(order.edit_history)?order.edit_history:[];
  edits.push({edited_at:stamp(),customer_id:order.customer_id,delivery:{recipient:order.recipient||"",phone:order.phone||"",delivery_address:order.delivery_address||""},lines:oldLines.map(({id,qty,unit_price,variant_id,lot_id,condition})=>({id,qty,unit_price,variant_id,lot_id,condition}))});
  order.edit_history=edits;
  Object.assign(order,{customer_id,...deliveryFields});
  x.sale_lines=x.sale_lines.filter(l=>l.sale_id!==id||newById.get(l.id).qty>0).map(l=>l.sale_id===id?{...l,...newById.get(l.id)}:l);
  return id;
 });
}
function pendingSaleEditVersion(data,order){
 return JSON.stringify([order,data.sale_lines.filter(l=>l.sale_id===order.id),pendingSaleCash(data,order.id)]);
}
function saleState(s){return s.status==="待发货"&&!s.warehouse_notified_at?"待通知库房":s.status}function ship(d2,id){return atomic(d2,x=>{const s=get(x,"sales",id);check(s.status==="待发货","此单已发货或取消"),check(s.warehouse_notified_at&&s.delivery_address,"必须先通知库房并确认收货地址");const shippedAt=stamp(),sh=addOrder(x,"shipments","FH",{sale_id:id,status:"已发货",shipped_at:shippedAt},shippedAt);for(const l of x.sale_lines.filter(v=>v.sale_id===id)){check(lotBalance(x,l.lot_id)>=l.qty,"实际库存不足");const sl=add(x,"shipment_lines",{shipment_id:sh.id,sale_line_id:l.id,qty:l.qty});add(x,"inventory_movements",{lot_id:l.lot_id,variant_id:l.variant_id,shipment_line_id:sl.id,qty_delta:-l.qty,unit_cost:l.unit_cost,condition:l.condition})}return s.status="已发货",sh.id})}function returnState(r){return r.status==="已拒绝"&&r.withdrawn_at?"已撤回":r.status}
function returned(data,shipmentLineId,excludeId){return data.return_lines.filter(l=>l.shipment_line_id===shipmentLineId&&l.return_id!==excludeId&&get(data,"returns",l.return_id).status!=="已拒绝").reduce((n,l)=>n+l.qty,0)}
function checkedReturnDraft(data,{shipment_line_id,quantity,reason,refund,resale_price},excludeId){
 const sl=get(data,"shipment_lines",shipment_line_id),s=get(data,"sale_lines",sl.sale_line_id),q=qty(quantity),r=amount(refund),price=amount(resale_price),note=word(reason);
 check(returned(data,sl.id,excludeId)+q<=sl.qty,"超过可退数量");check(cents(r)<=q*cents(s.unit_price),"退款不能超过原销售金额");
 const collected=data.payments.filter(p=>p.sale_id===s.sale_id&&p.direction==="收入").reduce((n,p)=>n+cents(p.amount),0),pendingRefund=data.return_lines.filter(l=>{const h=get(data,"returns",l.return_id);return h.id!==excludeId&&h.sale_id===s.sale_id&&h.status!=="已拒绝"}).reduce((n,l)=>n+cents(l.refund_amount),0);
 check(cents(r)<=Math.max(0,collected-pendingRefund),"退款不能超过原单实际已收减已申请退款金额");
 return {sl,s,fields:{qty:q,refund_amount:r,resale_price:price},note};
}
function requestReturn(data,values){return atomic(data,x=>{const {sl,s,fields,note}=checkedReturnDraft(x,values),head=add(x,"returns",{sale_id:s.sale_id,status:"待收货审核",reason:note});add(x,"return_lines",{return_id:head.id,shipment_line_id:sl.id,...fields});return head.id})}
function pendingReturnDraft(data,id){
 const r=get(data,"returns",id),lines=data.return_lines.filter(l=>l.return_id===id),lineIds=new Set(lines.map(l=>l.id));
 check(r.status==="待收货审核"&&!r.approved_at&&!r.withdrawn_at&&!data.payments.some(p=>p.return_id===id)&&!data.inventory_movements.some(m=>lineIds.has(m.return_line_id)||lineIds.has(m.lot_id)),"已收货、退款或结束的退货不能修改");
 return {r,lines};
}
function returnDraftToken(r,l){return JSON.stringify([r.reason,l.id,l.shipment_line_id,l.qty,l.refund_amount,l.resale_price])}
function editPendingReturn(data,id,values,expected){return atomic(data,x=>{
 const {r,lines}=pendingReturnDraft(x,id);check(lines.length===1,"这张退货单包含多条明细，不能在此修改");const l=lines[0];
 check(expected===returnDraftToken(r,l),"退货单已变更，请关闭后重新打开");check(values.shipment_line_id===l.shipment_line_id,"修改退货不能更换原发货明细");
 const {s,fields,note}=checkedReturnDraft(x,values,id);check(s.sale_id===r.sale_id,"原发货与销售单不一致");
 Object.assign(l,fields);r.reason=note;return id;
})}
function withdrawPendingReturn(data,id){return atomic(data,x=>{
 const {r}=pendingReturnDraft(x,id);
 // The legacy inactive code keeps all older readers from reserving rejected/withdrawn lines.
 r.status="已拒绝";r.withdrawn_at=stamp();return id;
})}
function decide(d2,id,approve){return atomic(d2,x=>{const r=get(x,"returns",id);if(check(r.status==="待收货审核","此退货已处理"),!approve)return r.status="已拒绝",id;for(const l of x.return_lines.filter(l2=>l2.return_id===id)){const sl=get(x,"shipment_lines",l.shipment_line_id),s=get(x,"sale_lines",sl.sale_line_id);add(x,"inventory_movements",{lot_id:l.id,variant_id:s.variant_id,return_line_id:l.id,qty_delta:l.qty,condition:"折价",unit_cost:s.unit_cost,resale_price:l.resale_price})}return r.status="已收货",r.approved_at=stamp(),id})}function returnRefundInfo(data,id){const r=get(data,"returns",id),request=money(data.return_lines.filter(l=>l.return_id===id).reduce((n,l)=>n+Number(l.refund_amount||0),0)),paid=money(data.payments.filter(p=>p.return_id===id&&p.direction==="支出").reduce((n,p)=>n+Number(p.amount||0),0)),due=Math.max(0,money(request-paid)),status=r.status==="已拒绝"?returnState(r):request===0?"无需退款":r.status!=="已收货"?"收货后再退款":due===0?"已登记退款":paid>0?"已退一部分":"待退款";return{request,paid,due,status,canRecord:r.status==="已收货"&&due>0}}function recordReturnRefund(data,id,value,method,notes=""){return atomic(data,x=>{const r=get(x,"returns",id),refund=returnRefundInfo(x,id),refundAmount=amount(value);check(refund.canRecord,"此退货未收货、无需退款或已退完"),check(refundAmount>0&&refundAmount<=refund.due,"退款必须大于零且不能超过尚未退的金额");const returnedIds=new Set(x.returns.filter(y=>y.sale_id===r.sale_id).map(y=>y.id)),net=money(x.payments.reduce((n,p)=>n+(p.sale_id===r.sale_id&&p.direction==="收入"?Number(p.amount):returnedIds.has(p.return_id)&&p.direction==="支出"?-Number(p.amount):0),0));return check(refundAmount<=net,"实退不能超过这张销售单尚未退回的实收金额"),add(x,"payments",{return_id:id,amount:refundAmount,direction:"支出",method:word(method),notes:String(notes).slice(0,150)}).id})}function short(id){return String(id).slice(0,8).toUpperCase()}function orderNumber(row){return row.doc_no||short(row.id)}function orderLookupText(row){return[row.id,orderNumber(row),short(row.id)].join(" ")}function shipmentText(d2,id){const s=get(d2,"sales",id),c=get(d2,"customers",s.customer_id),source=lotSupplierLookup(d2),names=new Map(d2.suppliers.map(x=>[x.id,x.name])),groups=new Map;let total=0;for(const l of d2.sale_lines){if(l.sale_id!==id)continue;const supplier=source(l.lot_id),key=JSON.stringify([l.variant_id,l.condition,supplier,supplier?"":l.lot_id]);groups.has(key)||groups.set(key,{variant:l.variant_id,condition:l.condition,supplier,qty:0}),groups.get(key).qty+=l.qty,total+=l.qty}const items2=[...groups.values()].map(l=>"型号："+label(d2,get(d2,"variants",l.variant))+" × "+l.qty+" 双（"+l.condition+(names.has(l.supplier)?" · "+names.get(l.supplier):"")+"）");return["【仓库配货单】","单号："+orderNumber(s),"客户："+c.name,"收货人："+(s.recipient||c.name),"电话："+(s.phone||"未填写"),"地址："+(s.delivery_address||"未填写"),...items2,"合计："+total+" 双",s.notes?"备注："+s.notes:""].filter(Boolean).join(`
`)}function seed(){const d2=empty();return d2.shops.push({id:SHOP,name:"演示档口",environment:"demo"}),purchase(d2,{supplier:"示例供货商",lines:[{sku:"BL101",name:"轻便跑鞋",color:"黑色",size:"40",qty:100,cost:55},{sku:"BL101",name:"轻便跑鞋",color:"黑色",size:"41",qty:80,cost:55},{sku:"BL102",name:"休闲板鞋",color:"白色",size:"39",qty:60,cost:48}],paid:0}),sale(d2,{customer:"示例客户",lines:[{variant_id:d2.variants[0].id,qty:12,price:89}],paid:0,memo:"示例配货单"}),d2}