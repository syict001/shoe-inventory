"use strict";
function appCloneData(value){return typeof window.structuredClone=="function"?window.structuredClone(value):JSON.parse(JSON.stringify(value))}
function appRandomUUID(){if(typeof crypto.randomUUID=="function")return crypto.randomUUID();var b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64,b[8]=b[8]&63|128;var h=Array.from(b,function(x){return("0"+x.toString(16)).slice(-2)}).join("");return[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-")}
function appAbortController(){return typeof window.AbortController=="function"?new window.AbortController:{signal:void 0,abort:function(){}}}
function appDialogCompat(id){var d2=document.getElementById(id||"detail");!d2||typeof d2.showModal=="function"||(d2.classList.add("webview-dialog"),"open"in d2||Object.defineProperty(d2,"open",{get:function(){return d2.hasAttribute("open")}}),d2.showModal=function(){d2.setAttribute("open","")},d2.close=function(){d2.removeAttribute("open"),d2.dispatchEvent(new Event("close"))})}
function appAlert(message){return alert(interfaceLanguage.translate(message,!0))}
function appConfirm(message){return confirm(interfaceLanguage.translate(message,!0))}
function renderPickingImages(text,number){const bodyFont='36px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',sample=document.createElement("canvas").getContext("2d");if(!sample)throw Error("canvas unavailable");sample.font=bodyFont;const lines=String(text).split(`
`),heading=lines.shift()||"【仓库配货单】",extra=[];for(const line of lines){let row="";for(const ch of line)if(row&&sample.measureText(row+ch).width>880-2*44?(extra.push(row),row=ch):row+=ch,extra.length>45*18)throw Error("slip too long");if(extra.push(row),extra.length>45*18)throw Error("slip too long")}const pages=Math.max(1,Math.ceil(extra.length/45)),safeNumber=String(number).replace(/[^A-Za-z0-9-]/g,"").slice(0,40)||"order";return Array.from({length:pages},(_,i)=>{const rows=extra.slice(i*45,(i+1)*45),canvas=document.createElement("canvas");canvas.width=880,canvas.height=198+Math.max(rows.length,1)*51;const g=canvas.getContext("2d");if(!g)throw Error("canvas unavailable");g.fillStyle="#fff",g.fillRect(0,0,880,canvas.height),g.fillStyle="#183b2a",g.font='bold 52px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',g.fillText(heading,44,76),g.fillStyle="#396b52",g.fillRect(44,106,880-44*2,3),g.font=bodyFont,g.fillStyle="#14281f",rows.forEach((line,idx)=>g.fillText(line,44,160+idx*51)),pages>1&&(g.font="29px system-ui,sans-serif",g.fillText(i+1+" / "+pages,44,canvas.height-26));const data=canvas.toDataURL("image/jpeg",.90);if(!data.startsWith("data:image/jpeg;base64,"))throw Error("canvas unavailable");return{data,name:"picking-"+safeNumber+(pages>1?"-"+(i+1):"")+".jpg"}})}
function pickingImageFile(img){try{const prefix="data:image/jpeg;base64,";if(!img.data.startsWith(prefix)||typeof File!=="function")return null;const raw=atob(img.data.slice(prefix.length)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new File([bytes],img.name,{type:"image/jpeg"})}catch(err){return null}}
function beijingClock(value){return new Date(new Date(value).getTime()+8*60*60*1e3)}
function beijingDateKey(value){const t=beijingClock(value);return Number.isFinite(+t)?t.toISOString().slice(0,10):""}
function orderPrefix(type,when){const day=beijingDateKey(when);return day?type+"-"+day.slice(2).replace(/-/g,"")+"-":""}
function indexOrderNumbers(rows){const high=new Map;for(const{doc_no}of rows){const match=typeof doc_no=="string"&&doc_no.match(/^((?:JH|XS|FH)-[0-9]{6}-)([0-9]+)$/);match&&Number.isSafeInteger(Number(match[2]))&&high.set(match[1],Math.max(high.get(match[1])||0,Number(match[2])))}return high}
function takeOrderNumber(high,prefix){const next=(high.get(prefix)||0)+1;return check(Number.isSafeInteger(next),"当天单号已达上限"),high.set(prefix,next),prefix+String(next).padStart(3,"0")}
function fillOrderNumbers(rows,type){const high=indexOrderNumbers(rows),when=row=>type==="FH"&&row.shipped_at||row.created_at,previous=rows.filter(row=>!row.doc_no&&beijingDateKey(when(row))).sort((a,b)=>new Date(when(a))-new Date(when(b))||String(a.id).localeCompare(String(b.id),"en"));for(const row of previous)row.doc_no=takeOrderNumber(high,orderPrefix(type,when(row)));return high}
function hydrateOrderNumbers(data){return fillOrderNumbers(data.purchases,"JH"),fillOrderNumbers(data.sales,"XS"),fillOrderNumbers(data.shipments,"FH"),data}
function addOrder(d2,table,type,values,when=stamp()){const high=fillOrderNumbers(d2[table],type);return add(d2,table,{...values,created_at:when,doc_no:takeOrderNumber(high,orderPrefix(type,when))})}
function check(x,m){if(!x)throw Error(m)}
function qty(n){return n=Number(n),check(Number.isSafeInteger(n)&&n>0&&n<=1e6,"数量必须为正整数"),n}
function amount(n){return n=Number(n),check(Number.isFinite(n)&&n>=0&&n<=1e9,"金额不正确"),money(n)}
function word(v){return v=String(v!=null?v:"").trim(),check(v&&v.length<=120,"请填写名称或编号（最多120字）"),v}
function add(d2,t,v){const x={id:uid(),shop_id:SHOP,created_at:stamp(),...v};return d2[t].push(x),x}
function get(d2,t,id){const v=d2[t].find(x=>x.id===id);return check(v,"关联记录不存在"),v}
function atomic(d2,work){const copy=appCloneData(d2),result=work(copy);for(const t of TABLES)d2[t]=copy[t];return result}
function empty(){return Object.fromEntries(TABLES.map(t=>[t,[]]))}
function party(d2,t,name){return name=word(name),d2[t].find(x=>x.name===name)||add(d2,t,{name,contact:"",notes:""})}
function variant(d2,r){let p=d2.products.find(x=>x.sku===word(r.sku));if(p||(p=add(d2,"products",{sku:word(r.sku),name:word(r.name)})),r.category&&(check(shoeCategories.includes(r.category),"请选择女鞋或男鞋"),check(!shoeCategories.includes(p.category)||p.category===r.category,"同款已有分类，请到库存详情修改"),p.category=r.category),r.brand){const brand=word(r.brand);check(brand.length<=40,"品牌最多 40 字"),check(!p.brand||p.brand.toLowerCase()===brand.toLowerCase(),"同款已有品牌，请到库存详情修改"),p.brand=p.brand||brand}const color=word(r.color),size=word(r.size);return d2.variants.find(x=>x.product_id===p.id&&x.color===color&&x.size===size)||add(d2,"variants",{product_id:p.id,color,size})}
function label(d2,v){const p=get(d2,"products",v.product_id);return p.sku+" · "+p.name+" · "+v.color+" / "+v.size}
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
function purchaseSupplierGuard(data,lines,supplierName,excludedPendingId){
 const pending=(data.shops[0]?.purchase_drafts||[]).filter(row=>row.id!==excludedPendingId);
 const names=new Map(data.suppliers.map(row=>[row.id,word(row.name)]));
 const purchases=new Map(data.purchases.map(row=>[row.id,names.get(row.supplier_id)]));
 const variants=new Map(data.variants.map(row=>[row.id,row.product_id]));
 const models=new Map(data.products.map(row=>[row.id,word(row.sku)]));
 const assigned=new Map();
 function bind(sku,name){
  if(!sku||!name)return;
  if(!assigned.has(sku))assigned.set(sku,new Set());
  assigned.get(sku).add(name);
 }
 for(const line of data.purchase_lines)bind(models.get(variants.get(line.variant_id)),purchases.get(line.purchase_id));
 for(const row of pending)for(const group of row.groups||[])bind(word(group.sku),word(row.supplier));
 for(const sku of new Set(lines.map(row=>word(row.sku)))){
  const bound=assigned.get(sku);
  if(!bound)continue;
  check(bound.size===1,"型号 "+sku+" 的历史采购或待入库单存在供货商冲突，请先核对，原单未改动。");
  check(bound.has(supplierName),"型号 "+sku+" 已绑定其他供货商，不能换供货商订货或入库。");
 }
}
function lotBalance(d2,lot){return d2.inventory_movements.filter(x=>x.lot_id===lot).reduce((s,x)=>s+x.qty_delta,0)}
function reservation(d2,lot){return d2.sale_lines.filter(l=>l.lot_id===lot&&get(d2,"sales",l.sale_id).status==="待发货").reduce((s,x)=>s+x.qty,0)}
function lots(d2){
 const physical=new Map(),reserved=new Map(),positive=[];
 for(const m of d2.inventory_movements){
  physical.set(m.lot_id,(physical.has(m.lot_id)?physical.get(m.lot_id):0)+m.qty_delta);
  if(m.qty_delta>0)positive.push(m);
 }
 const lotIds=new Set(positive.map(m=>m.lot_id)),sales=new Map();
 for(const s of d2.sales)if(!sales.has(s.id))sales.set(s.id,s);
 for(const l of d2.sale_lines){
  if(!lotIds.has(l.lot_id))continue;
  const sale=sales.get(l.sale_id);
  if(!sale)throw Error('关联记录不存在');
  if(sale.status==="待发货")reserved.set(l.lot_id,(reserved.has(l.lot_id)?reserved.get(l.lot_id):0)+l.qty);
 }
 return positive.map(m=>{const p=physical.get(m.lot_id),r=reserved.has(m.lot_id)?reserved.get(m.lot_id):0;return {...m,physical:p,reserved:r,available:p-r};});
}
function inventory(d2){
 const byVariant=new Map();
 for(const l of lots(d2)){
  let a=byVariant.get(l.variant_id);if(!a){a={physical:0,reserved:0,available:0,discounted:0};byVariant.set(l.variant_id,a);}
  a.physical+=l.physical;a.reserved+=l.reserved;a.available+=l.available;if(l.condition==="折价")a.discounted+=l.available;
 }
 return d2.variants.map(v=>({...v,...(byVariant.get(v.id)||{physical:0,reserved:0,available:0,discounted:0})}));
}
function purchase(d2,{supplier,lines,memo="",paid=0,presets=[]},excludedPendingId=null){return atomic(d2,x=>{check(lines.length>0,"请添加进货明细");const supplierName=supplierPurchaseName(x,supplier);purchaseSupplierGuard(x,lines,supplierName,excludedPendingId);rememberBoxPresets(x,presets);const p=party(x,"suppliers",supplierName),head2=addOrder(x,"purchases","JH",{supplier_id:p.id,notes:String(memo).slice(0,300)});let total=0;for(const r of lines){const v=variant(x,r),q=qty(r.qty),cost=amount(r.cost),l=add(x,"purchase_lines",{purchase_id:head2.id,variant_id:v.id,qty:q,unit_cost:cost,...r.box_no?{box_no:r.box_no,box_title:r.box_title}:{}});total+=q*cost,add(x,"inventory_movements",{lot_id:l.id,variant_id:v.id,purchase_line_id:l.id,qty_delta:q,unit_cost:cost,condition:"正品"})}return paid=amount(paid),check(paid<=money(total),"付款不能超过采购金额"),paid&&add(x,"payments",{purchase_id:head2.id,amount:paid,direction:"支出"}),captureOriginalReceipt(x,"purchase",head2.id),head2.id})}
function lotSupplierLookup(data){const index=items2=>new Map(items2.map(x=>[x.id,x])),purchases=index(data.purchases),purchaseLines=index(data.purchase_lines),returnLines=index(data.return_lines),shipmentLines=index(data.shipment_lines),saleLines=index(data.sale_lines),origins=new Map(data.inventory_movements.filter(x=>x.qty_delta>0).map(x=>[x.lot_id,x])),cache=new Map;return initial=>{var _a,_b,_c,_d;let current=initial,supplier="";const visited=new Set;for(;current&&!visited.has(current);){if(cache.has(current)){supplier=cache.get(current);break}visited.add(current);const origin=origins.get(current);if(!origin)break;if(origin.purchase_line_id){supplier=((_b=purchases.get((_a=purchaseLines.get(origin.purchase_line_id))==null?void 0:_a.purchase_id))==null?void 0:_b.supplier_id)||"";break}const shipment=shipmentLines.get((_c=returnLines.get(origin.return_line_id))==null?void 0:_c.shipment_line_id);current=(_d=saleLines.get(shipment==null?void 0:shipment.sale_line_id))==null?void 0:_d.lot_id}for(const id of visited)cache.set(id,supplier);return supplier}}
function sale(d2,{customer,lines,memo="",paid=0,delivery,collection=""}){return atomic(d2,x=>{check(lines.length>0,"请添加销售明细");const c=party(x,"customers",customer);check(!c.inactive_at,"该客户已停用，请在客户管理恢复使用后再开单。");const head2=addOrder(x,"sales","XS",{customer_id:c.id,status:"待发货",notes:String(memo).slice(0,300),...deliveryInfo(delivery||c,c.phone)});delivery!=null&&delivery.save_default&&Object.assign(c,deliveryInfo(delivery,c.phone));let total=0;const supplierOf=lines.some(r=>r.supplier_id)?lotSupplierLookup(x):null;for(const r of lines){const q=qty(r.qty),price=amount(r.price),condition=r.condition||"正品",supplier=r.supplier_id?get(x,"suppliers",r.supplier_id):null,eligible=lots(x).filter(l=>l.variant_id===r.variant_id&&l.available>0&&l.condition===condition&&(!supplier||supplierOf(l.lot_id)===supplier.id));r.lot_id&&eligible.splice(0,eligible.length,...eligible.filter(l=>l.lot_id===r.lot_id)),check(eligible.reduce((n,l)=>n+l.available,0)>=q,supplier?supplier.name+"的可用库存不足":"可用库存不足");let left=q;for(const l of eligible){const take=Math.min(left,l.available);if(take&&(add(x,"sale_lines",{sale_id:head2.id,variant_id:l.variant_id,lot_id:l.lot_id,qty:take,unit_price:price,unit_cost:l.unit_cost,condition:l.condition}),left-=take),!left)break}total+=q*price}return paid=amount(paid),check(paid<=money(total),"收款不能超过销售金额"),collection&&(check(["full","partial","none"].includes(collection),"请选择收款情况"),check(collection==="full"?paid===money(total):collection==="none"?paid===0:paid>0&&paid<money(total),"实收金额和收款情况不一致")),paid&&add(x,"payments",{sale_id:head2.id,amount:paid,direction:"收入"}),captureOriginalReceipt(x,"sale",head2.id),head2.id})}
function phoneDigits(value){return (String(value||"").match(/[0-9０-９]/g)||[]).length;}
function checkedNewMobilePhone(raw,previous=""){
 const input=String(raw??"").trim();
 if(!input||input===String(previous??"").trim())return input;
 const normalized=input.normalize("NFKC");
 check(/^1[3-9][0-9]{9}$/.test(normalized),MOBILE_PHONE_HINT);
 return normalized;
}
function checkedPhone(value){const input=String(value!=null?value:"").trim().replace(/[０-９]/g,ch=>String(ch.charCodeAt(0)-65296)).replace(/＋/g,"+").replace(/[－–—]/g,"-").replace(/（/g,"(").replace(/）/g,")");if(!input)return"";check(phoneDigits(input)<=PHONE_MAX_DIGITS,PHONE_LIMIT_TEXT);check(input.length<=35&&/^\+?[0-9\s()-]+$/.test(input),PHONE_HINT);const number=input.replace(/[\s()-]/g,""),mainland=n=>/^1[3-9]\d{9}$/.test(n)||/^0[1-9]\d{8,10}$/.test(n);let valid;if(number.startsWith("+86")){const local=number.slice(3);valid=mainland(local)||!/^1[3-9]/.test(local)&&/^[1-9]\d{8,10}$/.test(local)&&mainland("0"+local)}else valid=number.startsWith("+")?/^\+[1-9]\d{7,14}$/.test(number):mainland(number);return check(valid,PHONE_HINT),input}
function deliveryInfo(v={},previousPhone=""){return{recipient:String(v.recipient||"").trim().slice(0,120),phone:checkedNewMobilePhone(v.phone,previousPhone),delivery_address:String(v.delivery_address||"").trim().slice(0,500)}}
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
function saveParty(d2,table,id,info){return atomic(d2,x=>{check(["customers","suppliers"].includes(table),"往来单位类型不正确");const name=word(info.name);check(!x[table].some(p=>p.name===name&&p.id!==id),"名称已存在，请选择已有资料");const previousPhone=id?get(x,table,id).phone:"";const values={name,contact:String(info.contact||"").trim().slice(0,120),phone:checkedNewMobilePhone(info.phone,previousPhone),notes:String(info.notes||"").trim().slice(0,300)};return table==="customers"?Object.assign(values,deliveryInfo(info,previousPhone),Object.fromEntries(customerRegionKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,40)])),Object.fromEntries(customerWechatKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,64)]))):values.address=String(info.address||"").trim().slice(0,500),id?(Object.assign(get(x,table,id),values),id):add(x,table,values).id})}
function supplierPurchaseName(data,value){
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
function saveCustomer(d2,id,info){return atomic(d2,x=>{const c=get(x,"customers",id);return Object.assign(c,deliveryInfo(info,c.phone)),id})}
function setDelivery(d2,id,info){return atomic(d2,x=>{const s=get(x,"sales",id),customer=get(x,"customers",s.customer_id),previous=info.phone===s.phone?s.phone:customer.phone,next=deliveryInfo(info,previous);return check(s.status==="待发货"&&!s.warehouse_notified_at,"已通知库房，不能直接修改收货地址"),Object.assign(s,next),info.save_default&&Object.assign(customer,next),id})}
function notifyWarehouse(d2,id){return atomic(d2,x=>{var _a;const s=get(x,"sales",id);return check(s.status==="待发货"&&!s.warehouse_notified_at,"此单已通知或已发货"),check((_a=s.delivery_address)==null?void 0:_a.trim(),"请先填写收货地址"),s.warehouse_notified_at=stamp(),add(x,"notification_outbox",{sale_id:id,event_type:"warehouse_request",idempotency_key:"warehouse:"+id,status:"pending",attempts:0}),id})}
function cancelSale(data,id,reason,refundConfirmed=false,method="",expectedPaid=0){return atomic(data,x=>{const s=get(x,"sales",id);check(s.status==="待发货"&&!x.shipments.some(sh=>sh.sale_id===id),"已发货或已取消的单据不能取消");const paid=money(x.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.voided_at).reduce((n,p)=>n+Number(p.amount),0));check(paid===expectedPaid,"收款金额已被其他设备修改，请重新核对");check(!paid||refundConfirmed,"已收款订单必须先实际全额退款");if(paid){check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择退款方式");add(x,"payments",{sale_id:id,amount:paid,direction:"支出",method,notes:"取消订单全额退款",cancel_refund:true})}s.status="已取消";s.cancelled_at=stamp();s.cancel_reason=word(reason);for(const n of x.notification_outbox.filter(n=>n.sale_id===id&&n.status==="pending"))n.status="cancelled";return id})}
function canEditPendingSale(data,order){
 return order.status==="待发货"&&!order.warehouse_notified_at&&!order.wechat_sent_at
  && !data.shipments.some(s=>s.sale_id===order.id)
  && !data.returns.some(r=>r.sale_id===order.id)
  && !data.notification_outbox.some(n=>n.sale_id===order.id&&n.event_type==="warehouse_request");
}
function pendingSaleCash(data,id){
 return data.payments.filter(p=>p.sale_id===id&&!p.voided_at);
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
  const deliveryFields=deliveryInfo(delivery,order.phone);
  const edits=Array.isArray(order.edit_history)?order.edit_history:[];
  edits.push({edited_at:stamp(),...(order.receipt_snapshot?{previous_receipt:appCloneData(order.receipt_snapshot)}:{}),customer_id:order.customer_id,delivery:{recipient:order.recipient||"",phone:order.phone||"",delivery_address:order.delivery_address||""},lines:oldLines.map(({id,qty,unit_price,variant_id,lot_id,condition})=>({id,qty,unit_price,variant_id,lot_id,condition}))});
  order.edit_history=edits;
  Object.assign(order,{customer_id,...deliveryFields});
  x.sale_lines=x.sale_lines.filter(l=>l.sale_id!==id||newById.get(l.id).qty>0).map(l=>l.sale_id===id?{...l,...newById.get(l.id)}:l);
  captureOriginalReceipt(x,"sale",id,{reissue:true});
  return id;
 });
}
function pendingSaleEditVersion(data,order){
 return JSON.stringify([order,data.sale_lines.filter(l=>l.sale_id===order.id),pendingSaleCash(data,order.id)]);
}
function saleState(s){return s.status==="待发货"&&!s.warehouse_notified_at?"待通知库房":s.status}
function ship(d2,id){return atomic(d2,x=>{const s=get(x,"sales",id);check(s.status==="待发货","此单已发货或取消"),check(s.warehouse_notified_at&&s.delivery_address,"必须先通知库房并确认收货地址");const shippedAt=stamp(),sh=addOrder(x,"shipments","FH",{sale_id:id,status:"已发货",shipped_at:shippedAt},shippedAt);for(const l of x.sale_lines.filter(v=>v.sale_id===id)){check(lotBalance(x,l.lot_id)>=l.qty,"实际库存不足");const sl=add(x,"shipment_lines",{shipment_id:sh.id,sale_line_id:l.id,qty:l.qty});add(x,"inventory_movements",{lot_id:l.lot_id,variant_id:l.variant_id,shipment_line_id:sl.id,qty_delta:-l.qty,unit_cost:l.unit_cost,condition:l.condition})}return s.status="已发货",captureOriginalReceipt(x,"shipment",sh.id),sh.id})}
function returnState(r){return r.status==="已拒绝"&&r.withdrawn_at?"已撤回":r.status}
function returned(data,shipmentLineId,excludeId){return data.return_lines.filter(l=>l.shipment_line_id===shipmentLineId&&l.return_id!==excludeId&&get(data,"returns",l.return_id).status!=="已拒绝").reduce((n,l)=>n+l.qty,0)}
function checkedReturnDraft(data,{shipment_line_id,quantity,reason,refund,resale_price},excludeId){
 const sl=get(data,"shipment_lines",shipment_line_id),s=get(data,"sale_lines",sl.sale_line_id),q=qty(quantity),r=amount(refund),price=amount(resale_price),note=word(reason);
 check(returned(data,sl.id,excludeId)+q<=sl.qty,"超过可退数量");check(cents(r)<=q*cents(s.unit_price),"退款不能超过原销售金额");
 const collected=data.payments.filter(p=>p.sale_id===s.sale_id&&p.direction==="收入"&&!p.voided_at).reduce((n,p)=>n+cents(p.amount),0),pendingRefund=data.return_lines.filter(l=>{const h=get(data,"returns",l.return_id);return h.id!==excludeId&&h.sale_id===s.sale_id&&h.status!=="已拒绝"}).reduce((n,l)=>n+cents(l.refund_amount),0);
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
function decide(d2,id,approve){return atomic(d2,x=>{const r=get(x,"returns",id);if(check(r.status==="待收货审核","此退货已处理"),!approve)return r.status="已拒绝",id;for(const l of x.return_lines.filter(l2=>l2.return_id===id)){const sl=get(x,"shipment_lines",l.shipment_line_id),s=get(x,"sale_lines",sl.sale_line_id);add(x,"inventory_movements",{lot_id:l.id,variant_id:s.variant_id,return_line_id:l.id,qty_delta:l.qty,condition:"折价",unit_cost:s.unit_cost,resale_price:l.resale_price})}return r.status="已收货",r.approved_at=stamp(),captureOriginalReceipt(x,"return",id),id})}
function returnRefundInfo(data,id){const r=get(data,"returns",id),request=money(data.return_lines.filter(l=>l.return_id===id).reduce((n,l)=>n+Number(l.refund_amount||0),0)),paid=money(data.payments.filter(p=>p.return_id===id&&p.direction==="支出").reduce((n,p)=>n+Number(p.amount||0),0)),due=Math.max(0,money(request-paid)),status=r.status==="已拒绝"?returnState(r):request===0?"无需退款":r.status!=="已收货"?"收货后再退款":due===0?"已登记退款":paid>0?"已退一部分":"待退款";return{request,paid,due,status,canRecord:r.status==="已收货"&&due>0}}
function recordReturnRefund(data,id,value,method,notes=""){return atomic(data,x=>{const r=get(x,"returns",id),refund=returnRefundInfo(x,id),refundAmount=amount(value);check(refund.canRecord,"此退货未收货、无需退款或已退完"),check(refundAmount>0&&refundAmount<=refund.due,"退款必须大于零且不能超过尚未退的金额");const returnedIds=new Set(x.returns.filter(y=>y.sale_id===r.sale_id).map(y=>y.id)),net=money(x.payments.filter(p=>!p.voided_at).reduce((n,p)=>n+(p.sale_id===r.sale_id&&p.direction==="收入"?Number(p.amount):returnedIds.has(p.return_id)&&p.direction==="支出"?-Number(p.amount):0),0));return check(refundAmount<=net,"实退不能超过这张销售单尚未退回的实收金额"),add(x,"payments",{return_id:id,amount:refundAmount,direction:"支出",method:word(method),notes:String(notes).slice(0,150)}).id})}
function short(id){return String(id).slice(0,8).toUpperCase()}
function orderNumber(row){return row.doc_no||short(row.id)}
function orderLookupText(row){return[row.id,orderNumber(row),short(row.id)].join(" ")}
function shipmentText(d2,id){const s=get(d2,"sales",id),c=get(d2,"customers",s.customer_id),source=lotSupplierLookup(d2),names=new Map(d2.suppliers.map(x=>[x.id,x.name])),groups=new Map;let total=0;for(const l of d2.sale_lines){if(l.sale_id!==id)continue;const supplier=source(l.lot_id),key=JSON.stringify([l.variant_id,l.condition,supplier,supplier?"":l.lot_id]);groups.has(key)||groups.set(key,{variant:l.variant_id,condition:l.condition,supplier,qty:0}),groups.get(key).qty+=l.qty,total+=l.qty}const items2=[...groups.values()].map(l=>"型号："+label(d2,get(d2,"variants",l.variant))+" × "+l.qty+" 双（"+l.condition+(names.has(l.supplier)?" · "+names.get(l.supplier):"")+"）");return["【仓库配货单】","单号："+orderNumber(s),"客户："+c.name,"收货人："+(s.recipient||c.name),"电话："+(s.phone||"未填写"),"地址："+(s.delivery_address||"未填写"),...items2,"合计："+total+" 双",s.notes?"备注："+s.notes:""].filter(Boolean).join(`
`)}
function receiptRecord(data,kind,id){
 const table={purchase:"purchases",sale:"sales",shipment:"shipments",return:"returns"}[kind];
 return get(data,table,id);
}
function originalReceipt(data,kind,id){
 const ref=receiptRecord(data,kind,id);
 const sale=kind==="sale"?ref:kind==="purchase"?null:get(data,"sales",ref.sale_id);
 const party=kind==="purchase"?get(data,"suppliers",ref.supplier_id):get(data,"customers",sale.customer_id);
 let when=ref.created_at, rows, status="", approved=true;
 if(kind==="purchase") rows=data.purchase_lines.filter(x=>x.purchase_id===id).map(x=>[x,x,{price:x.unit_cost}]);
 if(kind==="sale") rows=data.sale_lines.filter(x=>x.sale_id===id).map(x=>[x,x,{price:x.unit_price}]);
 if(kind==="shipment"){
  when=ref.shipped_at||when;
  rows=data.shipment_lines.filter(x=>x.shipment_id===id).map(x=>[x,get(data,"sale_lines",x.sale_line_id),{}]);
 }
 if(kind==="return"){
  status=ref.status;approved=status==="已收货";when=approved&&ref.approved_at||when;
  rows=data.return_lines.filter(x=>x.return_id===id).map(x=>{
   const shipment=get(data,"shipment_lines",x.shipment_line_id);
   return [x,get(data,"sale_lines",shipment.sale_line_id),{sum:x.refund_amount}];
  });
 }
 const lines=rows.map(([line,original,values])=>{
  const variant=get(data,"variants",original.variant_id), product=get(data,"products",variant.product_id);
  return {id:line.id,variant_id:variant.id,sku:product.sku,productName:product.name,color:variant.color,size:variant.size,
   condition:kind==="return"?"":original.condition||"",qty:line.qty,...values};
 });
 return {kind,id,partyId:party.id,party:party.name,number:orderNumber(ref),when,
  saleNumber:kind==="shipment"?orderNumber(sale):"",approved,status,hasPrice:kind!=="shipment",lines};
}
function captureOriginalReceipt(data,kind,id,{reissue=false}={}){
 const record=receiptRecord(data,kind,id);
 if(record.receipt_snapshot&&!reissue)return;
 const receipt=originalReceipt(data,kind,id);
 record.receipt_snapshot=appCloneData({version:1,revision:(record.receipt_snapshot?.revision||0)+1,...receipt,...(record.receipt_snapshot?.stamp?{stamp:record.receipt_snapshot.stamp}:{})}); // 更正原单时保留既有章名。
}
function businessListSorted(group,rows,keys){
 const selected=businessListOrders.get(group), getValue=selected&&Object.hasOwn(keys,selected.key)&&keys[selected.key]; // 只接受明确配置的列。
 if(!getValue)return rows; // 不改变未操作时的默认顺序。
 const missing=value=>value==null||value===""||typeof value==="number"&&!Number.isFinite(value); // 缺数据始终放后面。
 const compare=(a,b)=>typeof a==="number"&&typeof b==="number"?a-b:String(a).localeCompare(String(b),"zh-CN",{numeric:true}); // 金额和双数用数值，单号按自然顺序。
 return rows.map((row,i)=>({row,value:getValue(row),i})).sort((a,b)=>{
  if(missing(a.value)||missing(b.value))return Number(missing(a.value))-Number(missing(b.value))||a.i-b.i; // 空值不伪装成零，遇同值保持默认顺序。
  return compare(a.value,b.value)*selected.direction||a.i-b.i; // 升降序和稳定排序。
 }).map(x=>x.row); // 返回显示用数组。
}
function businessListHead(group,key,label){
 const selected=businessListOrders.get(group), active=selected?.key===key; // 只有当前排序列显示方向。
 return '<th scope="col"'+(active?' aria-sort="'+(selected.direction===1?"ascending":"descending")+'"':"")+'><button type="button" class="business-sort-head" data-list-sort-group="'+e(group)+'" data-list-sort-key="'+e(key)+'">'+e(label)+(active?'<span aria-hidden="true">'+(selected.direction===1?" ↑":" ↓")+'</span>':"")+'</button></th>'; // 方向对辅助工具可读。
}
function wireBusinessListSort(host,group,redraw){
 host.querySelectorAll("[data-list-sort-group]").forEach(button=>{
  if(button.dataset.listSortGroup!==group)return; // 其他表格保留自己的排序。
  button.onclick=()=>{
   const key=button.dataset.listSortKey, old=businessListOrders.get(group), scroller=button.closest(".record-list");
   const left=scroller?.scrollLeft||0; // 横滑后点击右侧列不改变查看位置。
   businessListOrders.set(group,{key,direction:old?.key===key?-old.direction:1}); // 再点同列反向。
   redraw(); // 分页列表回到排序后的第一页。
   const next=[...host.querySelectorAll("[data-list-sort-group]")].find(item=>item.dataset.listSortGroup===group&&item.dataset.listSortKey===key); // 找到替换后的标题。
   const nextScroll=next?.closest(".record-list"); // 同一表的滚动区。
   if(nextScroll)nextScroll.scrollLeft=left; // 保持原滚动位置。
  };
 }); // 不接管现有业务操作。
}
function businessCardSortBar(group,fields){
 const selected=businessListOrders.get(group); // 同组卡片使用相同排序状态。
 return '<div class="actions business-card-sort" role="group" aria-label="列表排序">'+fields.map(([key,label])=>'<button type="button" class="secondary" data-list-sort-group="'+e(group)+'" data-list-sort-key="'+e(key)+'" aria-pressed="'+(selected?.key===key)+'">'+e(label)+(selected?.key===key?(selected.direction===1?" ↑":" ↓"):"")+'</button>').join("")+'</div>'; // 不将卡片强行改成宽表。
}
function financeBook(data){
 const index=rows=>{const m=new Map();for(const r of rows)if(!m.has(r.id))m.set(r.id,r);return m};
 const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
 const lookup=(m,id)=>{const v=m.get(id);if(!v)throw Error('关联记录不存在');return v};
 const arr=(m,id)=>m.get(id)||[];
 const saleBy=index(data.sales),purchaseBy=index(data.purchases),returnBy=index(data.returns),customerBy=index(data.customers),supplierBy=index(data.suppliers),saleLineBy=index(data.sale_lines),shipmentLineBy=index(data.shipment_lines);
 const returnLines=group(data.return_lines,r=>r.return_id),saleLines=group(data.sale_lines,r=>r.sale_id),purchaseLines=group(data.purchase_lines,r=>r.purchase_id),shipmentLines=group(data.shipment_lines,r=>r.shipment_id);
 const movementByReturn=new Map();for(const m of data.inventory_movements)if(m.qty_delta>0&&!movementByReturn.has(m.return_line_id))movementByReturn.set(m.return_line_id,m);
 const returns=data.returns.filter(r=>r.status==='已收货').flatMap(r=>arr(returnLines,r.id).map(l=>{const sl=lookup(shipmentLineBy,l.shipment_line_id),s=lookup(saleLineBy,sl.sale_line_id),movement=movementByReturn.get(l.id);return {sale_id:r.sale_id,return_id:r.id,shipment_id:sl.shipment_id,sale_line_id:s.id,qty:l.qty,date:movement?.created_at||r.created_at,credit:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost),variant_id:s.variant_id}}));
 const flows=data.payments.filter(p=>!p.voided_at).map(p=>{const r=p.return_id?lookup(returnBy,p.return_id):null,saleId=p.sale_id||r?.sale_id,doc=saleId?lookup(saleBy,saleId):p.purchase_id?lookup(purchaseBy,p.purchase_id):null;return {...p,saleId,party:doc?lookup(saleId?customerBy:supplierBy,saleId?doc.customer_id:doc.supplier_id).name:'未关联',value:cents(p.amount),kind:p.return_id||p.cancel_refund?'退款':p.direction==='收入'?'收款':'付款'}});
 const returnsBySale=group(returns,r=>r.sale_id),flowsBySale=group(flows,r=>r.saleId),flowsByPurchase=group(flows,r=>r.purchase_id);
 const orders=[...data.sales.map(s=>{const gross=sumC(arr(saleLines,s.id),l=>l.qty*cents(l.unit_price)),credit=s.status==='已取消'?gross:sumC(arr(returnsBySale,s.id),r=>r.credit),paid=sumC(arr(flowsBySale,s.id),p=>p.kind==='退款'?-p.value:p.value);return {id:s.id,kind:'sale',party:lookup(customerBy,s.customer_id).name,date:s.created_at,gross,credit,paid,balance:gross-credit-paid,cancelledAt:s.cancelled_at||null}}),
 ...data.purchases.map(p=>{const gross=sumC(arr(purchaseLines,p.id),l=>l.qty*cents(l.unit_cost)),paid=sumC(arr(flowsByPurchase,p.id),x=>x.value);return {id:p.id,kind:'purchase',party:lookup(supplierBy,p.supplier_id).name,date:p.created_at,gross,credit:0,paid,balance:gross-paid}})];
 const shipped=data.shipments.flatMap(sh=>arr(shipmentLines,sh.id).map(l=>{const s=lookup(saleLineBy,l.sale_line_id);return {sale_id:s.sale_id,shipment_id:sh.id,sale_line_id:s.id,qty:l.qty,variant_id:s.variant_id,date:sh.shipped_at||sh.created_at,revenue:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost)}}));
 return {orders,flows,returns,shipped};
}
function financePeriod(book,from,to){const inside=x=>fdate(x.date||x.created_at)>=from&&fdate(x.date||x.created_at)<=to,flows=book.flows.filter(inside),orders=book.orders.filter(inside),ret=book.returns.filter(inside),shipped=book.shipped.filter(inside),received=sumC(flows.filter(p=>p.kind==="收款"),p=>p.value),paid=sumC(flows.filter(p=>p.kind==="付款"),p=>p.value),refund=sumC(flows.filter(p=>p.kind==="退款"),p=>p.value);return{received,paid,refund,net:received-paid-refund,sales:sumC(orders.filter(o=>o.kind==="sale"),o=>o.gross),cancelledSales:sumC(book.orders.filter(o=>o.cancelledAt&&inside({date:o.cancelledAt})),o=>o.gross),purchases:sumC(orders.filter(o=>o.kind==="purchase"),o=>o.gross),returnCredit:sumC(ret,r=>r.credit),grossProfit:sumC(shipped,x=>x.revenue-x.cost)-sumC(ret,x=>x.credit-x.cost),flows,orders,shipped,ret}}
function financeTable(headers,rows){return'<div class="scroll record-list"><table><thead><tr>'+headers.map(h=>"<th>"+e(h)+"</th>").join("")+"</tr></thead><tbody>"+rows.join("")+"</tbody></table></div>"}
function addCents(left, right) {
  const total = left + right; // 先算合计，再校验相加也没有越界。
  if (![left, right, total].every(Number.isSafeInteger)) throw new Error("金额超出安全范围，需核对原单");
  return total; // 保持整数分，调用方只在显示时转换为元。
}
function addOpenOrder(groups, partyId, order, cents) {
  const partyKey = partyId ? "party:" + partyId : "document:" + order.id; // 缺 ID 时按单分开，绝不按名字合在一起。
  const group = groups.get(partyKey) ?? {partyId, party: order.party, amount: 0, orders: []}; // 读不到所属组就新建显示项。
  group.amount = addCents(group.amount, cents); // 同一人只有一个累计值。
  group.orders.push({id: order.id, kind: order.kind, amount: cents}); // 保留原单关联，便于下钻核对。
  groups.set(partyKey, group); // 更新索引，不修改原始账目。
}
function readFinanceBalances(data, book, returnRefundInfo) {
  const sales = new Map(data.sales.map(row => [row.id, row])); // 通过原销售单查客户编号和状态。
  const suppliers = new Map(data.purchases.map(row => [row.id, row.supplier_id])); // 通过原进货单找供应商编号。
  const approved = new Map(); // 把接收后的退货按原销售单归集。
  for (const row of data.returns) {
    if (row.status !== "已收货") continue; // 待收货和已拒绝的退货不改变本次审核口径。
    const rows = approved.get(row.sale_id) ?? []; // 找到同一销售单之前的已收货退货。
    rows.push(row.id); // 保留每张退货单编号，回到原单查看。
    approved.set(row.sale_id, rows); // 更新临时索引。
  }
  const receivables = new Map(), payables = new Map(), refunds = new Map(), unconfirmed = []; // 待核与普通欠款分开。
  for (const order of book.orders) {
    const balance = addCents(0, order.balance); // 校验来自账本的整数分。
    if (order.kind === "purchase") {
      if (balance > 0) addOpenOrder(payables, suppliers.get(order.id) ?? null, order, balance); // 已结清的供货单不占待付。
      continue; // 供应商余额不进入客户逻辑。
    }
    if (order.kind !== "sale") continue; // 仅处理新版明确支持的两类原单。
    const returnIds = approved.get(order.id) ?? []; // 找到销售单对应的已收货退货单。
    const calculatedRefund = Math.max(0, -balance); // 负销售余额是财务口径下待退的部分。
    const statedRefund = returnIds.reduce((sum, id) => {
      const due = returnRefundInfo(data, id).due; // 读取退货页当前尚未实退金额，单位为元。
      return addCents(sum, Math.round(due * 100)); // 用整数分比较两种说法。
    }, 0);
    if (returnIds.length && !order.cancelledAt && statedRefund !== calculatedRefund) {
      unconfirmed.push({saleId: order.id, returnIds, party: order.party, statedRefund, calculatedRefund, balance}); // 保留两种值给核对，不猜哪边正确。
      continue; // 口径冲突的金额不搀进确认欠款、确认待退款。
    }
    const sale = sales.get(order.id), partyId = sale?.customer_id ?? null; // 同名客户仍分开。
    if (balance > 0 && !order.cancelledAt && sale?.status !== "已取消") addOpenOrder(receivables, partyId, order, balance); // 未收和部分收款都按剩余金额统计，不看是否发货。
    if (calculatedRefund > 0) addOpenOrder(refunds, partyId, order, calculatedRefund); // 待退款单列，不塞到客户欠款。
  }
  return {receivables: [...receivables.values()], payables: [...payables.values()], refunds: [...refunds.values()], unconfirmed}; // 返回可直接渲染的分组。
}
function isCashDate(value) {
  if (typeof value !== "string" || !CASH_DATE_FORMAT.test(value) || value.startsWith("0000")) return false; // 拒绝非日历值和无意义的零年。
  const parsed = new Date(value + "T00:00:00Z"); // 只为验证日历，不改变业务日期。
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value; // 不允许 2 月 30 日被自动进位。
}
function confirmedCashDate(value, now = new Date()) {
  if (!isCashDate(value)) throw new Error("请选择实际收付日期"); // 不能用录入时间冒充实际发生日。
  if (value > businessDateFormat.format(now)) throw new Error("实际收付日期不能晚于今天"); // 将来计划中的收付不算已发生。
  return { occurred_on: value }; // 只写发生日，由现有记录机制保留 created_at。
}
function cashDateBuckets(records, from, to) {
  if (!isCashDate(from) || !isCashDate(to) || from > to) throw new Error("请选择正确的对账日期范围"); // 无效范围不能得到看似可信的空报表。
  const inPeriod = []; // 只装发生日确实落在区间内的流水。
  const dateUnconfirmed = []; // 无法判定日期的流水也保持可见，不算进区间金额。
  for (const record of records) {
    const date = record.occurred_on; // 明确不用 created_at 兜底。
    if (!isCashDate(date)) dateUnconfirmed.push(record); // 缺失或损坏的旧日期留给账目核对。
    else if (date >= from && date <= to) inPeriod.push(record); // 对区间两端均包含。
  }
  return { inPeriod, dateUnconfirmed }; // 不修改传入记录，也不推算期末余额。
}
function financeProfitTrace(data,period){
 const index=key=>new Map((data[key]||[]).map(row=>[row.id,row])); // 一次建立索引，避免每笔遍历全账套。
 const sales=index("sales"), saleLines=index("sale_lines"), shipments=index("shipments"), returns=index("returns"); // 原销售、发货、退货入口。
 const purchaseLines=index("purchase_lines"), purchases=index("purchases"), shipmentLines=index("shipment_lines"); // 连接进货批次和退货前发货。
 const returnLines=index("return_lines"), variants=index("variants"), products=index("products"); // 补充历史关联和货品名称。
 const byLot=new Map(); // 同一批次若有两个来源，不随便挑一条。
 for(const move of data.inventory_movements||[]){
  if(!(move.qty_delta>0) || !move.lot_id || !(move.purchase_line_id||move.return_line_id))continue; // 库存调整不是采购来源。
  if(byLot.has(move.lot_id))byLot.set(move.lot_id,null); // 避免把异常重复批次错关联。
  else byLot.set(move.lot_id,move); // 保存实际库存来源，不用商品型号猜。
 }
 const cache=new Map(); // 重复使用的批次只查一次。
 /**
  * 从本次销售占用的库存批次反查原进货单。
  * @param {string} start - 销售明细的库存批次编号。
  * @returns {object|null} 唯一进货单；历史链接缺失或循环时返回空。
  */
 function sourcePurchase(start){
  const scanned=new Set(); // 防止异常退货链循环。
  let lot=start, origin=null; // 逐段反查至最初的进货明细。
  while(lot&&!scanned.has(lot)){
   if(cache.has(lot)){origin=cache.get(lot);break;} // 优先复用已经核过的来源。
   scanned.add(lot); // 标记当前批次。
   const move=byLot.get(lot); // 缺少记录或重复记录就停止追溯。
   if(!move)break; // 不从其他同款商品补填。
   if(move.purchase_line_id){origin=purchases.get(purchaseLines.get(move.purchase_line_id)?.purchase_id)||null;break;} // 真正的进货单。
   const originalShipLine=shipmentLines.get(returnLines.get(move.return_line_id)?.shipment_line_id); // 退回再销售时接回最初的销售批次。
   lot=saleLines.get(originalShipLine?.sale_line_id)?.lot_id; // 继续查上游。
  }
  for(const id of scanned)cache.set(id,origin); // 缺失和已确认的结果都复用。
  return origin; // 保留原始单据对象，不改字段。
 }
 const salesEvents=(period.shipped||[]).map(entry=>({entry,returned:false})); // 发货才算收入和销售成本。
 const returnEvents=(period.ret||[]).map(entry=>({entry,returned:true})); // 只用已进入原毛利规则的退货。
 return [...salesEvents,...returnEvents].sort((a,b)=>String(b.entry.date||"").localeCompare(String(a.entry.date||""))).map(({entry,returned})=>{
  const line=saleLines.get(entry.sale_line_id), variant=variants.get(entry.variant_id); // 采用当时匹配到的销售明细。
  const product=products.get(variant?.product_id); // 型号用于辨认，不参与取价。
  const revenue=returned?-entry.credit:entry.revenue, cost=returned?-entry.cost:entry.cost; // 退货以负值冲回售价和成本。
  return {returned,date:entry.date,qty:entry.qty,sku:product?.sku||"",color:variant?.color||"",size:variant?.size||"",
          priceEach:line?.unit_price,costEach:line?.unit_cost,revenue,cost,margin:revenue-cost,
          sale:sales.get(entry.sale_id),shipment:shipments.get(entry.shipment_id),returnDoc:returns.get(entry.return_id),
          purchase:sourcePurchase(line?.lot_id)}; // 只展示当前分录与真实原单的关系。
 });
}
function monthlyStatementBounds(month,today,isDate){
 if(!isDate(today)||!/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(month)||month>today.slice(0,7))throw Error("请选择本月或更早的月份");
 const [y,m]=month.split("-").map(Number),from=month+"-01"; // 使用业务日历，不依赖访问者本机时区。
 const isCurrent=month===today.slice(0,7);
 const to=isCurrent?today:month+"-"+new Date(Date.UTC(y,m,0)).getUTCDate(); // 当前月不等月底。
 return {from,to,isCurrent};
}
function buildMonthlyStatement(data,book,month,today,{day,isDate,add}){
 const range=monthlyStatementBounds(month,today,isDate); // 保证截止日期正确。
 const sales=new Map(data.sales.map(x=>[x.id,x])), purchases=new Map(data.purchases.map(x=>[x.id,x])); // 用真实客户、供货商 ID，不按姓名归并。
 const owners=new Map(),groups=new Map(),unknown=[]; // 未知日期单列，绝不塞进任意月份。
 const corrections=new Map(); // 已收货退货按销售单关联。
 for(const r of book.returns||[]){
  if(!corrections.has(r.sale_id))corrections.set(r.sale_id,[]);
  corrections.get(r.sale_id).push(r); // 保留每张退货单与原售单。
 }
 const zero=()=>({opening:0,newOrders:0,credits:0,paid:0,refunds:0,closing:0}); // 统一以整数分记住各个分项。
 const freshGroup=(id,side,party)=>({id,side,party,...zero(),events:[]}); // 同一客户或供货商一行。
 const eventDay=value=>value?(isDate(value)?value:day(value)):""; // 业务单据时间戳转北京时间；空日期保持为空。
 function addEvent(owner,event){
  if(isDate(event.date)&&event.date>range.to)return; // 有日期的未来记录不属于本期。
  if(!owner||!isDate(event.date)||!Number.isSafeInteger(event.amount)||event.amount<0){
   unknown.push({side:owner?.side||null,party:owner?.party||event.party||"未关联",...event}); // 存在未知数据时明确提示余额待核。
   return;
  }
  if(!groups.has(owner.id))groups.set(owner.id,freshGroup(owner.id,owner.side,owner.party));
  const row=groups.get(owner.id),movement=event.type==="credit"||event.type==="paid"?-event.amount:event.amount; // 退货冲减与收付抵扣分列。
  if(event.date<range.from)row.opening=add(row.opening,movement);
  else{
   const key={new:"newOrders",credit:"credits",paid:"paid",refund:"refunds"}[event.type];
   row[key]=add(row[key],event.amount);row.events.push({...event,movement}); // 明细可追原单。
  }
 }
 for(const order of book.orders||[]){
  if(!["sale","purchase"].includes(order.kind))continue; // 新单入账口径不看发货状态，供应商取已入库采购单。
  const customer=order.kind==="sale",side=customer?"customer":"supplier";
  const raw=(customer?sales:purchases).get(order.id),partyId=customer?raw?.customer_id:raw?.supplier_id;
  const owner={id:side+":"+(partyId||"document:"+order.id),side,party:order.party||"未登记"}; // 没有关系编号时按原单分别显示。
  owners.set(order.kind+":"+order.id,owner);
  addEvent(owner,{type:"new",label:customer?"销售开单":"进货入库",date:eventDay(order.date),amount:order.gross,kind:order.kind,id:order.id}); // 使用原单金额而非当前余额。
  if(!customer)continue;
  const cancelled=eventDay(order.cancelledAt),oldCancelled=raw?.status==="已取消"&&!cancelled; // 老作废单缺日期时不猜日期。
  let credits=0,hasUncertainCredit=false;
  for(const r of corrections.get(order.id)||[]){
   const date=eventDay(r.date); // 已收货退货才存在，实际退款另走现金。
   if(cancelled&&isDate(date)&&date>cancelled)continue; // 作废后出现的退货不重复冲减。
   if(!isDate(date))hasUncertainCredit=true;
   credits=add(credits,r.credit);
   addEvent(owner,{type:"credit",label:"退货冲减",date,amount:r.credit,kind:r.return_id?"return":"sale",id:r.return_id||order.id});
  }
  if(cancelled||oldCancelled)addEvent(owner,{type:"credit",label:"取消销售冲减",date:hasUncertainCredit?"":cancelled,amount:add(order.gross,-credits),kind:"sale",id:order.id}); // 已有退货只冲剩余原单金额，不扣两次。
 }
 for(const flow of book.flows||[]){
  const refund=flow.kind==="退款",out=flow.kind==="付款"; // 只用实际现金事件，撤销误记此前已被账本排除。
  if(!refund&&!out&&flow.kind!=="收款")continue;
  const saleId=flow.saleId, purchaseId=flow.purchase_id;
  const docKind=flow.return_id?"return":saleId?"sale":"purchase", id=flow.return_id||saleId||purchaseId;
  const owner=saleId?owners.get("sale:"+saleId):owners.get("purchase:"+purchaseId);
  addEvent(owner,{side:owner?.side||(saleId?"customer":purchaseId?"supplier":null),party:flow.party,type:refund?"refund":"paid",label:flow.kind,date:isDate(flow.occurred_on)?flow.occurred_on:"",amount:flow.value,kind:docKind,id}); // 即使有录入日，也不能冒充实际到款日。
 }
 const sides={customer:{rows:[],...zero()},supplier:{rows:[],...zero()}};
 for(const row of groups.values()){
  row.closing=add(add(add(row.opening,row.newOrders),-row.credits),add(-row.paid,row.refunds)); // 月初 + 开单 − 冲减 − 实收/实付 + 退款。
  if(!row.opening&&!row.events.length)continue; // 没有历史余额且本月无发生才是空。
  row.events.sort((a,b)=>a.date.localeCompare(b.date)); // 月内明细从早到晚。
  const side=sides[row.side];side.rows.push(row);for(const key of Object.keys(zero()))side[key]=add(side[key],row[key]);
 }
 return {range,sides,unknown}; // 只读结果；可按真实记录更新到今天。
}
function readOnlyFinanceAmount(value,attention=false){
 const amount=e(ff(value).replace(/[¥￥]/g,"").trim()); // 沿用现有金额格式，只去掉货币符号。
 return attention&&value!==0?'<span class="finance-attention-amount">'+amount+'</span>':amount; // 零不标红。
}
function readOnlyFinanceTile(label,value,attention=false){
 return '<div class="tile"><span>'+e(label)+'</span><strong>'+readOnlyFinanceAmount(value,attention)+'</strong></div>'; // 保留原卡片样式和金额层级。
}
function readOnlyOriginalButton(kind,id,label){
 if(!id || !["sale","purchase","shipment","return"].includes(kind))return ""; // 来历不明的旧记录不误导用户打开错单。
 const name=label||{sale:"销售单",purchase:"进货单",shipment:"发货单",return:"退货单"}[kind]; // 用实际单据类型替代内部缩写。
 return '<button type="button" class="secondary" data-ro-doc="'+e(kind)+'" data-ro-id="'+e(id)+'">'+e(name)+'</button>'; // 一律转义数据值。
}
function readOnlyPartyRows(groups,query=""){
 const needle=query.trim().toLowerCase(); // 保留原型用名字或单号查找的方式。
 const matched=groups.map(group=>({...group,orders:group.orders.filter(row=>{
  const docs=row.kind==="purchase"?d.purchases:d.sales; // 在已有业务单据里取用户熟悉的显示单号。
  const doc=docs.find(item=>item.id===row.id); // 查不到时保留原 ID 作匹配，不补造单号。
  return (String(group.party)+" "+(doc?orderNumber(doc):row.id)).toLowerCase().includes(needle); // 姓名和原单号都可以搜索。
 })})).filter(group=>group.orders.length); // 搜索只影响显示，不改上方金额。
 if(!matched.length)return '<p class="finance-preview-empty">'+(needle?"没有符合条件的未结单。":"目前没有待结记录。")+'</p>';
 return matched.map(group=>'<details class="finance-preview-party"><summary><div class="finance-preview-line"><div><b>'+e(group.party)+'</b><br><small>'+group.orders.length+' 张未结单 · 点击展开</small></div><strong>'+readOnlyFinanceAmount(group.orders.reduce((n,row)=>addCents(n,row.amount),0),true)+'</strong></div></summary><div>'+group.orders.map(row=>'<div class="finance-preview-line finance-preview-record"><span>'+readOnlyFinanceAmount(row.amount,true)+'</span>'+readOnlyOriginalButton(row.kind,row.id)+'</div>').join("")+'</div></details>').join(""); // 只展开原单，不在对账页记账。
}
function readOnlyCashRows(rows,group="cash-confirmed"){
 if(!rows.length)return '<p class="meta">没有符合条件的已知日期记录。</p>'; // 空结果不代表旧账日期已全部核清。
 const header=businessListHead(group,"date","日期")+businessListHead(group,"party","类型与对象")+businessListHead(group,"value","金额")+'<th scope="col">原单</th>'; // 操作列不排序。
 const ordered=businessListSorted(group,rows,{date:row=>row.occurred_on,party:row=>row.kind+" "+row.party,value:row=>row.value}); // 金额按原始分值排序。
 return '<div class="finance-preview-flow-table"><div class="scroll record-list"><table><thead><tr>'+header+'</tr></thead><tbody>'+ordered.map(row=>{
  const doc=row.return_id?["return",row.return_id]:row.purchase_id?["purchase",row.purchase_id]:["sale",row.saleId]; // 退款优先链接对应退货单。
  return '<tr><td>'+e(isCashDate(row.occurred_on)?row.occurred_on:"日期待核")+'</td><td>'+e(row.kind)+' · '+e(row.party)+'</td><td>'+readOnlyFinanceAmount(row.value,row.kind==="退款")+'</td><td>'+readOnlyOriginalButton(...doc)+'</td></tr>'; // 不用录入日期补造实际日期。
 }).join("")+'</tbody></table></div></div>'; // 单笔保持一行，只有表格区域允许横向滚动。
}
function readOnlyFinanceContent(view,book,state,today){
 if(["receivables","payables","refunds"].includes(state.tab)){
  return '<div class="finance-preview-title"><h2>'+e(readOnlyFinanceTabs[state.tab])+'</h2><small>'+(state.tab==="receivables"?"按未收金额统计，不区分是否发货":"只看尚未结清的单")+'</small></div><input class="finance-preview-search" id="financePreviewSearch" type="search" placeholder="搜姓名或单号" value="'+e(state.search??"")+'"><div id="financePreviewResults">'+(state.tab==="receivables"?customerReceiptList(view,book,state.search??""):readOnlyPartyRows(view[state.tab],state.search??""))+'</div>'; // 恢复原型的明细标题和搜索。
 }
 if(state.tab==="monthly")return renderMonthlyStatement(book,today,view.unconfirmed); // 当前月对到今天，不等待月底。
 if(state.tab==="unconfirmed"){
  if(!view.unconfirmed.length)return '<p class="meta">目前没有发现两边口径不一致的退款。</p>'; // 无冲突时说明理由，不显示零值重复占位。
  return '<p class="meta">下列退款两边金额不一致，不计入已确认余额。</p>'+view.unconfirmed.map(row=>'<div class="panel"><p>'+e(row.party)+'</p><p>退货页待退 '+readOnlyFinanceAmount(row.statedRefund,true)+' · 财务计算待退 '+readOnlyFinanceAmount(row.calculatedRefund,true)+'</p>'+readOnlyOriginalButton("sale",row.saleId)+row.returnIds.map(id=>readOnlyOriginalButton("return",id)).join("")+'</div>').join(""); // 展示两个口径，不猜应按哪个结清。
 }
 const cashView=state.tab==="flows"; // 自定义日期只用于收付流水，不改变余额卡。
 const defaultFrom=state.when==="month"?today.slice(0,7)+"-01":today; // 默认当天或本月。
 const from=cashView&&isCashDate(state.from)?state.from:defaultFrom; // 用实际选择的开始日期。
 const to=cashView&&isCashDate(state.to)?state.to:today; // 缺少结束日期时用当前业务日。
 const dateInputs=cashView?'<div class="finance-preview-dates"><label>开始日期<input type="date" id="financePreviewFrom" value="'+e(from)+'"></label><label>结束日期<input type="date" id="financePreviewTo" value="'+e(to)+'"></label></div>':""; // 保留原型的日期范围。
 const toggles='<div class="actions"><button type="button" data-ro-when="today" aria-pressed="'+(state.when==="today")+'">今天</button><button type="button" data-ro-when="month" aria-pressed="'+(state.when==="month")+'">本月</button></div>'; // 两个日期口径显式切换。
 if(state.tab==="profit"){
  const period=financePeriod(book,from,today); // 毛利继续按发货与退货发生口径，不拿现金净流入代替。
  return toggles+'<p class="meta">只算已发货及已收货退货，不含房租、人工等费用。</p>'+readOnlyProfitRows(d,period); // 逐笔在前，合计在后。
 }
 const cash=cashDateBuckets(book.flows,from,to); // 只用已确认实际发生日分期。
 const cashSum=kind=>cash.inPeriod.filter(row=>row.kind===kind).reduce((sum,row)=>addCents(sum,row.value),0); // 仅加对应类别和合法整数分。
 const received=cashSum("收款"), paid=cashSum("付款"), refunded=cashSum("退款"); // 区分三种已发生金额。
 const net=addCents(addCents(received,-paid),-refunded); // 这是现金净流入，不是毛利。
 const totals='<div class="finance-grid">'+readOnlyFinanceTile("实际收款",received)+readOnlyFinanceTile("实际付款",paid)+readOnlyFinanceTile("实际退款",refunded,true)+readOnlyFinanceTile("现金净流入",net,net<0)+'</div>'; // 金额卡片只反映已知日期记录。
 const legacy=cash.dateUnconfirmed.length?'<details class="panel" data-cash-unconfirmed><summary>日期待核 '+cash.dateUnconfirmed.length+' 笔（不计入上述金额）</summary>'+readOnlyCashRows(cash.dateUnconfirmed,"cash-unconfirmed")+'</details>':""; // 未核日期完整保留，不能“消失”。
 const scopeNote=cash.dateUnconfirmed.length?'<p class="meta" role="note">这里仅汇总实际收付日期已确认的流水。还有 '+cash.dateUnconfirmed.length+' 笔日期待核；显示 0 不代表这段时间没有收付款。</p>':""; // 待核日期可能影响本期，不把确认小计误当完整金额。
 const filters='<div class="actions">'+[["all","全部"],["收款","收款"],["付款","付款"],["退款","退款"]].map(([key,label])=>'<button type="button" data-ro-filter="'+e(key)+'" aria-pressed="'+((state.flowKind??"all")===key)+'">'+e(label)+'</button>').join("")+'</div>'; // 恢复原型的流水类型筛选。
 const visible=cash.inPeriod.filter(row=>!state.flowKind||state.flowKind==="all"||row.kind===state.flowKind); // 筛选只影响流水列表，不重写三项合计。
 return '<div class="finance-preview-title"><h2>收付流水</h2><small>只看实际发生的款项</small></div>'+dateInputs+toggles+scopeNote+totals+filters+readOnlyCashRows(visible)+legacy; // 先说明统计口径，再分别列已确认和待核流水。
}
function readOnlyProfitLink(kind,doc,label){
 if(!doc?.id)return ""; // 缺少关联时不提供指向其他单据的链接。
 const target="#receipt-"+kind+"-"+encodeURIComponent(doc.id); // 提供可聚焦的链接，点击时交给现有原单预览。
 return '<a href="'+e(target)+'" data-ro-doc="'+e(kind)+'" data-ro-id="'+e(doc.id)+'">'+e(label)+'</a>'; // 数据只进入已转义属性和文本。
}
function compareReadOnlyProfitValues(a,b,direction){
 if(a==null || a==="")return b==null || b==="" ? 0 : 1; // 无记录的成本不当成零。
 if(b==null || b==="")return -1; // 升降序都把未知排到最后。
 const comparison=typeof a==="number"&&typeof b==="number"?a-b:String(a).localeCompare(String(b),"zh-CN",{numeric:true}); // 金额直接用数值比较。
 return direction==="descending"?-comparison:comparison; // 只反转实际存在的值。
}
function readOnlyProfitRows(data,period){
 const number=doc=>doc?.doc_no||doc?.id||""; // 沿用原单编号。
 const item=row=>[row.sku,row.color,row.size].filter(Boolean).join(" / "); // 合并规格，金额不合并。
 const moneyCell=(value,attention=false)=>value==null?"未记录":readOnlyFinanceAmount(value,attention); // 金额以分传入。
 const columns=[
  ["date","日期",false,r=>r.date,r=>e(fdate(r.date))],
  ["doc","单据",false,r=>number(r.returned?r.returnDoc:r.sale),r=>e(r.returned?"退货 ":"发货 ")+(readOnlyProfitLink(r.returned?"return":"sale",r.returned?r.returnDoc:r.sale,number(r.returned?r.returnDoc:r.sale))||"原单待核")],
  ["sku","型号 / 颜色 / 尺码",false,item,r=>e(item(r)||"—")],
  ["qty","双数",true,r=>r.qty,r=>e(r.qty??"—")],
  ["price","每双售价",true,r=>r.priceEach==null?null:cents(r.priceEach),r=>moneyCell(r.priceEach==null?null:cents(r.priceEach))],
  ["unitCost","每双成本",true,r=>r.costEach==null?null:cents(r.costEach),r=>moneyCell(r.costEach==null?null:cents(r.costEach))],
  ["revenue","销售额",true,r=>r.revenue,r=>moneyCell(r.revenue)],
  ["cost","总成本",true,r=>r.cost,r=>moneyCell(r.cost)],
  ["margin","毛利",true,r=>r.margin,r=>'<strong>'+moneyCell(r.margin,r.margin<0)+'</strong>'],
  ["original","关联原单",false,null,r=>[readOnlyProfitLink("purchase",r.purchase,"进货")||"进货待核",readOnlyProfitLink("shipment",r.shipment,"发货"),r.returned?readOnlyProfitLink("sale",r.sale,"原销售"):""].filter(Boolean).join("　")]
 ]; // 同一列定义生成标题和数据，避免上下列错位；链接列不是金额或维度。
 const sortColumn=columns.find(([key])=>key===readOnlyProfitSort.key)||columns[0]; // 遇到无效列回退日期。
 const sorted=financeProfitTrace(data,period).sort((a,b)=>compareReadOnlyProfitValues(sortColumn[3](a),sortColumn[3](b),readOnlyProfitSort.direction)); // 只排序当前日期筛选后的明细。
 const head=columns.map(([key,label,numeric,value])=>{
  const active=key===readOnlyProfitSort.key, direction=readOnlyProfitSort.direction; // 仅当前排序列显示上下箭头。
  return '<th scope="col"'+(active?' aria-sort="'+e(direction)+'"':"")+(numeric?' class="profit-number"':"")+'>'+(value?'<button type="button" data-profit-sort="'+key+'">'+e(label)+(active?'<span aria-hidden="true">'+(direction==="ascending"?" ↑":" ↓")+'</span>':"")+'</button>':e(label))+'</th>'; // 点击表头本身，无须另开排序菜单。
 }).join(""); // 所有表头与各行逐列对齐。
 const rows=sorted.map(row=>'<tr>'+columns.map(([, ,numeric, , render])=>'<td'+(numeric?' class="profit-number"':"")+'>'+render(row)+'</td>').join("")+'</tr>').join(""); // 与表头复用同一个列序。
 const list=rows?'<p class="meta">点列标题排序 · 手机可横滑</p><div class="finance-profit-scroll" role="region" aria-label="毛利明细，可横向滚动" tabindex="0"><table class="finance-profit-table"><thead><tr>'+head+'</tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="finance-preview-empty">这段时间没有已发货或已收货退货的记录。</p>'; // 一个表格、一个滚动区，标题和数据一起移动。
 return '<h2>毛利明细</h2>'+list+readOnlyFinanceTile("毛利合计",period.grossProfit,period.grossProfit<0); // 排序不参与合计。
}
function renderTestFinanceReadOnly(){
 const book=financeBook(d); // 在当前测试账套上实时读，不构造第二份假余额。
 const view=readFinanceBalances(d,book,returnRefundInfo); // 两种退款口径不一致则单列。
 const today=fdate(new Date()); // 与现有报表使用同一业务时区。
 const cards=[["receivables","位客户"],["payables","家供货商"],["refunds","笔退款"]].map(([key,unit])=>{
  const groups=view[key]; // 三张卡同用已确认余额，不写固定样例金额。
  const total=groups.reduce((sum,item)=>addCents(sum,item.amount),0); // 合计仍用整数分。
  const count=key==="refunds"?groups.reduce((sum,item)=>sum+item.orders.length,0):groups.length; // 退款显示笔数，另外两张显示单位数。
  return '<button type="button" class="finance-preview-tile" data-ro-tab="'+key+'" aria-pressed="'+(readOnlyFinanceState.tab===key)+'">'+e(readOnlyFinanceTabs[key])+'<strong>'+readOnlyFinanceAmount(total,true)+'</strong><span>'+count+' '+e(unit)+'</span></button>'; // 选中卡片只展开对应明细。
 }).join("");
 const tabs=[["flows","收付流水"],["profit","毛利"],["monthly","按月对账"]].map(([key,label])=>'<button type="button" data-ro-tab="'+key+'" aria-pressed="'+(readOnlyFinanceState.tab===key)+'">'+e(label)+'</button>').join(""); // 和已确认原型一致，不必横向滑。
 const pending=view.unconfirmed.length?'<div class="finance-preview-note"><button type="button" class="secondary" data-ro-tab="unconfirmed">退款待核（'+view.unconfirmed.length+'）</button></div>':""; // 仅有分歧时提醒，不挤掉主入口。
 root.innerHTML=compactMainTitle("财务对账")+'<section class="finance-reference"><p class="finance-preview-note">测试版 · 金额单位：元。登记收款只记实际到账。</p><div class="finance-preview-tiles">'+cards+'</div><div role="navigation" class="finance-preview-tabs" aria-label="对账功能">'+tabs+'</div>'+pending+readOnlyFinanceContent(view,book,readOnlyFinanceState,today)+'</section>'; // 页面采用已确认的三卡片结构。
 root.querySelectorAll("[data-ro-tab]").forEach(button=>button.onclick=()=>{readOnlyFinanceState.tab=button.dataset.roTab;readOnlyFinanceState.search="";renderTestFinanceReadOnly();}); // 切换栏目时重置旧搜索。
 root.querySelectorAll("[data-ro-when]").forEach(button=>button.onclick=()=>{readOnlyFinanceState.when=button.dataset.roWhen;readOnlyFinanceState.from="";readOnlyFinanceState.to="";renderTestFinanceReadOnly();}); // 当天及本月快捷重置范围。
 root.querySelectorAll("[data-ro-filter]").forEach(button=>button.onclick=()=>{readOnlyFinanceState.flowKind=button.dataset.roFilter;renderTestFinanceReadOnly();}); // 类型筛选只重绘。
 for(const [id,key] of [["financePreviewFrom","from"],["financePreviewTo","to"]]){
  const input=document.getElementById(id); // 只在流水栏目挂载日期监听。
  if(input)input.onchange=()=>{if(!isCashDate(input.value))return;readOnlyFinanceState[key]=input.value;const other=key==="from"?"to":"from";const shown=document.getElementById(other==="from"?"financePreviewFrom":"financePreviewTo")?.value;if(shown&&(key==="from"?input.value>shown:input.value<shown))readOnlyFinanceState[other]=input.value;renderTestFinanceReadOnly();}; // 录入反向区间时把另一端调到同一天。
 }
 const search=document.getElementById("financePreviewSearch"); // 交易对象只读搜索。
 if(search&&readOnlyFinanceState.tab!=="receivables")search.oninput=()=>{readOnlyFinanceState.search=search.value;document.getElementById("financePreviewResults").innerHTML=readOnlyPartyRows(view[readOnlyFinanceState.tab],search.value);wireReadOnlyOriginals();}; // 其它往来明细仍按既有规则搜索。
 wireCustomerReceiptList(view,book); // 客户一览自己处理排序、筛选和收款入口。
 root.querySelectorAll("[data-profit-sort]").forEach(control=>control.onclick=()=>{
  const key=control.dataset.profitSort, scroller=root.querySelector(".finance-profit-scroll"); // 记录当前看的列和横向位置。
  const left=scroller?.scrollLeft||0; // 不因重绘丢掉右侧的排序列。
  readOnlyProfitSort.direction=readOnlyProfitSort.key===key&&readOnlyProfitSort.direction==="ascending"?"descending":"ascending"; // 同一列每点击一次切换方向。
  readOnlyProfitSort.key=key; // 只调整明细显示顺序。
  renderTestFinanceReadOnly(); // 用当前数据和日期重绘。
  const next=root.querySelector(".finance-profit-scroll"); // 原节点随重绘替换。
  if(next)next.scrollLeft=left; // 还原横向滚动，不把用户拉回第一列。
 }); // 原单仍走既有处理，不加入排序。
 wireBusinessListSort(root,"cash-confirmed",renderTestFinanceReadOnly); // 正常流水排序不影响待核表。
 wireBusinessListSort(root,"cash-unconfirmed",()=>{renderTestFinanceReadOnly();const list=root.querySelector("[data-cash-unconfirmed]");if(list)list.open=true;}); // 保持待核明细展开。
 wireMonthlyStatement(book,today); // 月份、往来类别及明细入口。
 wireReadOnlyOriginals(); // 初次生成后同样连接已有原单。
}
function wireReadOnlyOriginals(){
 root.querySelectorAll("[data-ro-doc]").forEach(control=>control.onclick=event=>{event?.preventDefault();try{showBusinessReceipt(control.dataset.roDoc,control.dataset.roId);}catch{appAlert("这张原单无法打开，请到业务记录核对。");}}); // 用已存在的盖章原单处理程序。
}
function financePage(){
 if(!["demo","cloud","preview"].includes(mode) || !d)return; // 只有已进入账套的店主查看；库房和登录页不显示财务。
 renderTestFinanceReadOnly(); // 旧链接的查询参数不再决定显示哪个版本。
}
function paymentMethods(){return'<label>方式<select name="method"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>'}
function recordConfirmedReturnRefund(data,id,input){
 return atomic(data,draft=>{
  const raw=String(input.value??'').trim();check(/^\d{1,10}(?:\.\d{1,2})?$/.test(raw),'请输入有效的退款金额，最多两位小数');
  const fen=cents(Number(raw)),{occurred_on:date}=confirmedCashDate(input.date),method=String(input.method??''),token=String(input.token??'');
  check(fen>0&&token.length>=16,'退款金额或提交编号无效');
  check(['微信','支付宝','现金','银行转账','其他'].includes(method),'请选择退款方式');
  const previous=draft.payments.find(p=>p.refund_token===token);
  if(previous){check(!previous.voided_at&&previous.return_id===id&&previous.direction==='支出'&&cents(previous.amount)===fen&&previous.occurred_on===date&&previous.method===method,'此退款已处理，请刷新核对');return previous.id;}
  const paymentId=recordReturnRefund(draft,id,yuan(fen),method,input.notes);
  const payment=get(draft,'payments',paymentId);payment.occurred_on=date;payment.refund_token=token;
  return paymentId;
 });
}
function cancelSaleWithConfirmedRefundDate(data,id,reason,confirmed,method,expectedPaid,date){
 return atomic(data,draft=>{
  const occurredOn=expectedPaid>0?confirmedCashDate(date).occurred_on:null;
  const before=new Set(draft.payments.map(p=>p.id));
  const result=cancelSale(draft,id,reason,confirmed,method,expectedPaid);
  const appended=draft.payments.filter(p=>!before.has(p.id));check(appended.length===(expectedPaid>0?1:0),'取消退款流水异常，未保存');
  if(appended.length){const p=appended[0];check(p.sale_id===id&&p.cancel_refund===true&&p.direction==='支出'&&cents(p.amount)===cents(expectedPaid),'取消退款金额异常，未保存');p.occurred_on=occurredOn;}
  return result;
 });
}
function wireMoneyDialog(action,returnId){const refundToken=appRandomUUID();const f=dlg.querySelector("form"),b=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),msg=f.querySelector('[role="status"]');f.onsubmit=async ev=>{if(ev.preventDefault(),b.disabled)return;const value=f.elements.value.value,method=f.elements.method.value,note=f.elements.note.value,date=f.elements.refund_date.value,report=text=>{msg.hidden=!1,msg.textContent=text};b.disabled=!0,close.disabled=!0,b.textContent="保存中…",report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(e2){}if(!f.isConnected||!dlg.open)return;await act(()=>action(value,method,note,date,refundToken),report,()=>{})&&(returnId?showDetail("return",returnId):dlg.close())}catch(err){report("保存状态未确认。输入未清空，请先核对流水再重试。")}finally{b.disabled=!1,close.disabled=!1,b.textContent=b.dataset.saveLabel||"保存"}},dlg.open||dlg.showModal()}
function cancelSaleDialog(id){const s=get(d,"sales",id);if(s.status!=="待发货")return;const paid=money(d.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.voided_at).reduce((n,p)=>n+Number(p.amount),0));dlg.innerHTML='<div class="row"><h2>取消销售单</h2>'+btn("关闭","close")+'</div><p>取消后释放全部预占库存，保留原单及操作记录。已通知库房的订单，请先让库房停止发货。</p><form id="cancelSaleForm">'+field("reason","取消原因","text",'required maxlength="120"')+(paid>0?'<p class="notice">已收款 '+e(fmt(paid))+'。请先实际全额退还客户；本系统不进行转账。</p>'+paymentMethods()+field("refund_date","实际退款日期","date",'required max="'+fdate(new Date())+'"')+'<label><input name="refund" type="checkbox" required> 已实际全额退款</label>':"")+'<button class="danger" type="submit">确认取消销售单</button><p role="status" class="meta"></p></form>';const f=dlg.querySelector("form");f.onsubmit=async ev=>{ev.preventDefault();if(saving)return;const reason=f.elements.reason.value,refund=!!f.elements.refund?.checked,method=f.elements.method?.value||"";if(await act(()=>cancelSaleWithConfirmedRefundDate(d,id,reason,refund,method,paid,f.elements.refund_date?.value),m=>f.querySelector("[role=status]").textContent=m,()=>{})){dlg.close();showDetail("sale",id)}};dlg.open||dlg.showModal()}
function refundDialog(id){const f=returnRefundInfo(d,id);f.canRecord&&(dlg.innerHTML='<div class="row"><h2>登记已退款</h2>'+btn("关闭","close")+"</div><p>尚未退 "+fmt(f.due)+'。实际把钱退给客户后，再记录这笔退款。</p><form id="refundPayment">'+field("value","本次实际退款（元）","number",'inputmode="decimal" required step=".01" min=".01" max="'+f.due+'" value="'+f.due+'"')+paymentMethods()+field("refund_date","实际退款日期","date",'required max="'+fdate(new Date())+'"')+field("note","备注","text",'maxlength="150"')+'<button type="submit" data-save-label="确认已退款">确认已退款</button><p class="meta" role="status" hidden></p></form>',wireMoneyDialog((value,method,note,date,token)=>recordConfirmedReturnRefund(d,id,{value,method,notes:note,date,token}),id))}
function recordCustomerReceipt(data,saleId,input){
 return atomic(data,draft=>{
  const sale=get(draft,"sales",saleId); // 在保存时核对原单，不信任页面缓存余额。
  check(sale.status!=="已取消","已取消的销售单不能登记收款");
  const amountText=String(input.value??"").trim(); // 金额最多两位小数，不把误输自动四舍五入。
  check(/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText),"请输入有效的收款金额，最多两位小数");
  const fen=cents(Number(amountText)),{occurred_on:date}=confirmedCashDate(input.date); // 金额以整数分入账，日期不能是未来。
  const method=String(input.method??""); // 记录真实的收款渠道。
  check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择收款方式");
  check(fen>0&&typeof input.token==="string"&&input.token.length>=16,"收款金额必须大于零");
  const old=draft.payments.find(p=>p.receipt_token===input.token); // 同一表单的重复提交不能产生第二笔。
  if(old){check(!old.voided_at&&old.sale_id===saleId&&cents(old.amount)===fen&&old.occurred_on===date&&old.method===method,"此收款已处理，请返回刷新核对");return old.id;}
  const order=financeBook(draft).orders.find(x=>x.kind==="sale"&&x.id===saleId); // 使用已扣退货与有效收款的同一口径。
  check(order&&fen<=order.balance,"金额不能超过本单当前未收金额");
  return add(draft,"payments",{sale_id:saleId,amount:yuan(fen),direction:"收入",method,occurred_on:date,notes:String(input.notes??"").trim().slice(0,300),receipt_source:"customer_reconciliation",receipt_token:input.token}).id; // 只追加收款。
 });
}
function canVoidCustomerReceipt(data,payment){
 const sale=data.sales.find(row=>row.id===payment?.sale_id); // 阻止撤销已经取消或没有归属的单。
 return !!sale&&sale.status!=="已取消"&&payment.receipt_source==="customer_reconciliation"&&!payment.voided_at
   && !data.returns.some(row=>row.sale_id===sale.id&&!["已拒绝","已撤回"].includes(row.status)); // 已经触发下游退货时需人工核对，不直接调整。
}
function voidCustomerReceipt(data,paymentId,reason){
 return atomic(data,draft=>{
  const payment=get(draft,"payments",paymentId),note=String(reason??"").trim(); // 最后一次核实收款和理由。
  check(note&&note.length<=300,"请填写撤销原因");
  if(payment.voided_at&&payment.receipt_source==="customer_reconciliation")return paymentId; // 同一撤销重复提交安全。
  check(canVoidCustomerReceipt(draft,payment),"这笔收款不能直接撤销：可能已办理退货、原单取消或不是后续登记的收款。");
  payment.voided_at=stamp();payment.void_reason=note; // 原金额、原到账日、方式和备注一律保留。
  return paymentId; // 已撤销收款从有效收款及流水汇总中排除。
 });
}
function customerReceiptList(view,book,query=""){
 const ids=new Map(d.sales.map(s=>[s.id,s])); // 通过销售单 ID 精确回原单。
 const confirmed=new Map(view.receivables.flatMap(group=>group.orders.map(row=>[row.id,row.amount]))); // 确认欠款和顶部汇总使用同一余额。
 const review=new Set((view.unconfirmed||[]).map(row=>row.saleId)); // 异常订单不提供快速记账。
 const needle=String(query).trim().toLowerCase(); // 搜索客户或单号。
 const matching=book.orders.filter(order=>order.kind==="sale"&&ids.has(order.id)).map(order=>{
  const sale=ids.get(order.id),remaining=Math.max(0,order.balance),paid=Math.max(0,order.paid); // 按净收款和已收货退货计算当前未收。
  const collection=sale.status==="已取消"?"已取消":remaining===0?(paid>0?"已收":"已结清"):paid>0?"部分已收":"未收"; // 从金额推导，不提供人工改状态开关。
  return {order,sale,number:orderNumber(sale),collection,remaining,paid,debt:confirmed.get(order.id)||0,review:review.has(order.id)};
 }).filter(row=>(!needle||(row.order.party+" "+row.number).toLowerCase().includes(needle))&&(receiptListState.filter==="all"||(receiptListState.filter==="open"?row.remaining>0&&row.collection!=="已取消":row.remaining===0&&row.collection!=="已取消"))); // 关闭筛选不会删除已收款订单。
 const group="customer-receipts"; // 一览的排序和毛利互不影响。
 const rows=businessListSorted(group,matching,{date:r=>r.order.date,number:r=>r.number,party:r=>r.order.party,shipment:r=>r.sale.status,collection:r=>r.collection,paid:r=>r.paid,remaining:r=>r.remaining,debt:r=>r.debt}); // 排序完整结果后才分页。
 const size=25,pages=Math.max(1,Math.ceil(rows.length/size));receiptListState.page=Math.min(receiptListState.page,pages); // 搜索后保证页码有效。
 const fields=[["date","日期"],["number","销售单"],["party","客户"],["shipment","发货"],["collection","收款状态"],["paid","实收"],["remaining","未收"],["debt","计入欠款"]]; // 与数据单元格保持同序。
 const cells=rows.slice((receiptListState.page-1)*size,receiptListState.page*size).map(row=>{
  const canRecord=mode!=="preview"&&row.collection!=="已取消"&&row.remaining>0&&!row.review; // 测试离线预览和异常单不能登记。
  const action=(canRecord?'<button type="button" class="secondary" data-record-receipt="'+e(row.sale.id)+'">登记收款</button>':"")+'<button type="button" class="secondary" data-receipt-history="'+e(row.sale.id)+'">收款记录</button>'; // 已收后仍可回看历史并撤销误记。
  return '<tr><td>'+e(fdate(row.order.date))+'</td><td>'+readOnlyProfitLink("sale",row.sale,row.number)+'</td><td>'+e(row.order.party)+'</td><td>'+e(row.sale.status)+'</td><td>'+e(row.review?"待核":row.collection)+'</td><td class="profit-number">'+readOnlyFinanceAmount(row.paid)+'</td><td class="profit-number">'+readOnlyFinanceAmount(row.remaining,row.remaining>0)+'</td><td class="profit-number">'+readOnlyFinanceAmount(row.debt,row.debt>0)+'</td><td>'+action+'</td></tr>'; // 一个销售单一行，发货状态仅供查看，不影响欠款。
 }).join("");
 const filters='<div class="actions">'+[["all","全部"],["open","未收齐"],["settled","已结清"]].map(([key,label])=>'<button type="button" class="secondary" data-receipt-filter="'+key+'" aria-pressed="'+(receiptListState.filter===key)+'">'+e(label)+'</button>').join("")+'</div>'; // 切换筛选也不写账。
 const pager=pages>1?'<div class="row record-paging"><button type="button" class="secondary" data-receipt-page="-1" '+(receiptListState.page===1?"disabled":"")+'>上一页</button><small>'+receiptListState.page+' / '+pages+'</small><button type="button" class="secondary" data-receipt-page="1" '+(receiptListState.page===pages?"disabled":"")+'>下一页</button></div>':""; // 保留完整历史，手机只显示当前页。
 return filters+(cells?'<div class="finance-profit-scroll" role="region" aria-label="客户收款一览，可横向滚动" tabindex="0"><table class="finance-profit-table"><thead><tr>'+fields.map(([key,label])=>businessListHead(group,key,label)).join("")+'<th scope="col">操作</th></tr></thead><tbody>'+cells+'</tbody></table></div>':'<p class="finance-preview-empty">没有符合条件的销售单。</p>')+pager; // 同一张表展示发货和收款。
}
function wireCustomerReceiptList(view,book){
 const list=document.getElementById("financePreviewResults"),search=document.getElementById("financePreviewSearch"); // 使用既有的客户搜索。
 if(!list||!search||readOnlyFinanceState.tab!=="receivables")return; // 其它财务栏目用既有行为。
 const draw=()=>{
  const left=list.querySelector(".finance-profit-scroll")?.scrollLeft||0; // 重绘后仍留在当前列。
  list.innerHTML=customerReceiptList(view,book,search.value);
  const scroller=list.querySelector(".finance-profit-scroll");if(scroller)scroller.scrollLeft=left;
  wire();wireReadOnlyOriginals(); // 重新连上本轮原单链接。
 };
 const wire=()=>{
  wireBusinessListSort(list,"customer-receipts",()=>{receiptListState.page=1;draw();}); // 先排序再分页。
  list.querySelectorAll("[data-receipt-page]").forEach(x=>x.onclick=()=>{receiptListState.page+=Number(x.dataset.receiptPage);draw();});
  list.querySelectorAll("[data-receipt-filter]").forEach(x=>x.onclick=()=>{receiptListState.filter=x.dataset.receiptFilter;receiptListState.page=1;draw();});
  list.querySelectorAll("[data-record-receipt]").forEach(x=>x.onclick=()=>openCustomerReceipt(x.dataset.recordReceipt));
  list.querySelectorAll("[data-receipt-history]").forEach(x=>x.onclick=()=>showCustomerReceiptHistory(x.dataset.receiptHistory));
 };
 search.oninput=()=>{readOnlyFinanceState.search=search.value;receiptListState.page=1;draw();}; // 搜索不会改变原记录。
 wire();
}
function openCustomerReceipt(id){
 if(mode==="preview"||saving)return; // 离线预览不允许将试算当成实际收款。
 const sale=get(d,"sales",id),order=financeBook(d).orders.find(row=>row.kind==="sale"&&row.id===id); // 显示当前仍未收金额。
 if(!order||order.balance<=0||sale.status==="已取消"){appAlert("这张销售单没有可登记的未收金额。");return;}
 const token=appRandomUUID(); // 同一打开的表单重试使用同一收款编号。
 dlg.innerHTML='<div class="row"><h2>登记收款</h2>'+btn("关闭","close")+'</div><p>'+e(order.party+" · "+orderNumber(sale))+' · 当前未收 '+readOnlyFinanceAmount(order.balance)+' 元</p><form id="customerReceiptForm"><label>实际收到金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label>实际到账日<input name="date" type="date" value="'+e(fdate(new Date()))+'" required></label>'+paymentMethods()+'<label>备注<input name="notes" maxlength="300"></label><button type="submit">确认到账并登记</button><p role="status" class="notice" hidden></p></form>'; // 明确是已到账，不把约定付款当成实收。
 const form=dlg.querySelector("#customerReceiptForm"); // 表单不允许脱离销售单保存。
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;
  const input={value:form.elements.amount.value,date:form.elements.date.value,method:form.elements.method.value,notes:form.elements.notes.value,token};
  return persistReceiptForm(form,()=>recordCustomerReceipt(d,id,input),()=>dlg.close()); // 后端确认成功才退出。
 };
 dlg.open||dlg.showModal();
}
function showCustomerReceiptHistory(id){
 const sale=get(d,"sales",id);
 const payments=d.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.return_id); // 原始收款与撤销保留在本单历史。
 dlg.innerHTML='<div class="row"><h2>收款记录</h2>'+btn("关闭","close")+'</div><p>'+e(orderNumber(sale))+'</p>'+payments.map(p=>'<div class="panel"><p>'+e(p.occurred_on||"到账日待核")+' · '+readOnlyFinanceAmount(cents(p.amount))+' 元 · '+e(p.method||"未记录")+'</p>'+(p.voided_at?'<p class="meta">已撤销 · '+e(dt(p.voided_at))+' · '+e(p.void_reason||"")+'</p>':(mode!=="preview"&&canVoidCustomerReceipt(d,p)?'<button type="button" class="secondary" data-void-receipt="'+e(p.id)+'">撤销误记</button>':""))+'</div>').join("")+(payments.length?"":'<p class="meta">这张单还没有收款记录。</p>');
 dlg.querySelectorAll("[data-void-receipt]").forEach(x=>x.onclick=()=>openVoidCustomerReceipt(id,x.dataset.voidReceipt)); // 撤销逐笔选择，不是一键清空。
 dlg.open||dlg.showModal();
}
function openVoidCustomerReceipt(saleId,paymentId){
 if(mode==="preview"||saving)return;
 const payment=get(d,"payments",paymentId);if(!canVoidCustomerReceipt(d,payment)){appAlert("这笔收款当前不能直接撤销。");return;}
 dlg.innerHTML='<div class="row"><h2>撤销误记</h2>'+btn("关闭","close")+'</div><p>只有实际没收到这笔钱才撤销。原记录保留，不会退钱给客户。</p><p>原收款：'+readOnlyFinanceAmount(cents(payment.amount))+' 元</p><form id="voidCustomerReceiptForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
 const form=dlg.querySelector("#voidCustomerReceiptForm");
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;const reason=form.elements.reason.value;return persistReceiptForm(form,()=>voidCustomerReceipt(d,paymentId,reason),()=>showCustomerReceiptHistory(saleId));};
}
async function persistReceiptForm(form,write,done){
 const button=form.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),status=form.querySelector('[role="status"]');
 if(button.disabled)return; // 连点和回车不会保存两次。
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=message;}};
 button.disabled=true;if(close)close.disabled=true;report("正在保存…");
 try{
  if(syncPending)try{await syncPending;}catch(err){}
  if(!form.isConnected||!dlg.open)return;
  const ok=await act(write,report,()=>{},true); // 校验最新余额，使用已有冲突保护。
  if(ok===true)done();else if(status.textContent==="正在保存…")report("保存未确认，请刷新核对后再试。");
 }catch(err){report(err?.message||"保存未确认，请稍后重试。");}
 finally{if(button.isConnected)button.disabled=false;if(close?.isConnected)close.disabled=false;}
}
function readCurrentMonthlyStatement(book,today){
 return buildMonthlyStatement(d,book,monthlyStatementUI.month||today.slice(0,7),today,{day:fdate,isDate:isCashDate,add:addCents}); // 与现金流水共用实际日期校验。
}
function monthlyOriginal(event){
 return ["sale","purchase","return"].includes(event.kind)?readOnlyOriginalButton(event.kind,event.id):""; // 无法确认原单时不造链接。
}
function renderMonthlyStatement(book,today,unconfirmed=[]){
 const month=monthlyStatementUI.month||today.slice(0,7), model=readCurrentMonthlyStatement(book,today); // 本月默认截至今天。
 const isCustomer=monthlyStatementUI.side==="customer",side=model.sides[monthlyStatementUI.side],group="monthly-"+monthlyStatementUI.side; // 两类往来不相抵。
 const {range}=model,ending=range.isCurrent?"截至今天":"月末余额";
 const fields=isCustomer?[["party","客户"],["opening","月初余额"],["newOrders","本期销售"],["credits","退货／取消"],["paid","实际收款"],["refunds","实际退款"],["closing",ending]]:
 [["party","供货商"],["opening","月初待付"],["newOrders","本期进货"],["paid","实际付款"],["closing",range.isCurrent?"截至今天":"月末待付"]];
 const relevant=model.unknown.filter(row=>!row.side||row.side===monthlyStatementUI.side); // 未归属单据在两边提醒，不计入任何一边的金额。
 const sortKeys=Object.fromEntries(fields.map(([key])=>[key,row=>row[key]]));
 const rows=businessListSorted(group,side.rows,sortKeys).map(row=>'<tr>'+fields.map(([key])=>'<td'+(key==="party"?"":' class="profit-number"')+'>'+(key==="party"?e(row.party):readOnlyFinanceAmount(row[key],key==="closing"&&row[key]!==0))+'</td>').join("")+'<td><button type="button" class="secondary" data-monthly-party="'+e(row.id)+'">明细</button></td></tr>').join(""); // 钱的正负和事件逐行可查。
 const total='<tr>'+fields.map(([key])=>'<td'+(key==="party"?"":' class="profit-number"')+'><strong>'+(key==="party"?"合计":readOnlyFinanceAmount(side[key],key==="closing"&&side[key]!==0))+'</strong></td>').join("")+'<td></td></tr>'; // 末尾合计不参与排序。
 const refundWarning=isCustomer&&unconfirmed.length?'<p class="meta">有退款金额口径待核。此表仍按退货原单和实际退款记录计算。 <button type="button" class="secondary" data-ro-tab="unconfirmed">查看待核</button></p>':""; // 不把此表当成退款规则已经确认。
 const warning=relevant.length?'<details class="panel" id="monthlyNeedsReview"><summary>有 '+relevant.length+' 笔资料待核，未计入上述余额</summary>'+financeTable(["对象","事项","金额","原单"],relevant.map(row=>'<tr><td>'+e(row.party)+'</td><td>'+e(row.label)+' · 日期、归属或原额待核</td><td>'+readOnlyFinanceAmount(row.amount,true)+'</td><td>'+monthlyOriginal(row)+'</td></tr>'))+'</details>':""; // 未知日期保留可查，不能显示为已结账。
 return '<div class="finance-preview-title"><h2>按月对账</h2></div><label>对账月份<input id="monthlyStatementMonth" type="month" value="'+e(month)+'" max="'+e(today.slice(0,7))+'"></label>'+
 '<p class="meta" id="monthlyStatementRange">'+e(range.from+" 至 "+range.to)+(range.isCurrent?'（截至今天）':'（截至月底）')+'</p>'+
 '<div class="actions">'+[["customer","客户往来"],["supplier","供货商往来"]].map(([key,label])=>'<button type="button" class="secondary" data-monthly-side="'+key+'" aria-pressed="'+(monthlyStatementUI.side===key)+'">'+label+'</button>').join("")+'</div>'+
 '<p class="meta">'+(isCustomer?'余额为净额：正数待收，负数为预收或待退，与顶部按单统计的客户欠款不同。':'待付按进货和实际付款统计，不代表已安排付款。')+' 按已知日期计算，不自动结账。</p>'+
 '<div class="finance-profit-scroll" role="region" aria-label="月度对账一览" tabindex="0"><table class="finance-profit-table"><thead><tr>'+fields.map(([key,label])=>businessListHead(group,key,label)).join("")+'<th scope="col">原单</th></tr></thead><tbody>'+rows+'</tbody><tfoot>'+total+'</tfoot></table></div>'+
 (rows?"":'<p class="meta">所选范围内没有已知往来或结转余额。</p>')+warning+refundWarning; // 仅在实际无已知数据时显示空状态。
}
function wireMonthlyStatement(book,today){
 if(readOnlyFinanceState.tab!=="monthly")return; // 只为该栏目绑定事件。
 const month=document.getElementById("monthlyStatementMonth");
 month.onchange=()=>{
  try{monthlyStatementBounds(month.value,today,isCashDate);monthlyStatementUI.month=month.value;renderTestFinanceReadOnly();}
  catch(err){month.value=monthlyStatementUI.month||today.slice(0,7);appAlert(err.message);} // 不允许空月份或未来月份。
 };
 root.querySelectorAll("[data-monthly-side]").forEach(button=>button.onclick=()=>{monthlyStatementUI.side=button.dataset.monthlySide;renderTestFinanceReadOnly();}); // 客户和供货商分别看。
 wireBusinessListSort(root,"monthly-"+monthlyStatementUI.side,()=>{
  const left=root.querySelector(".finance-profit-scroll")?.scrollLeft||0;renderTestFinanceReadOnly();
  const next=root.querySelector(".finance-profit-scroll");if(next)next.scrollLeft=left; // 手机排序保留所看的列。
 });
 root.querySelectorAll("[data-monthly-party]").forEach(button=>button.onclick=()=>{
  const model=readCurrentMonthlyStatement(book,today),row=model.sides[monthlyStatementUI.side].rows.find(x=>x.id===button.dataset.monthlyParty);
  if(!row)return;
  const events=row.events.map(event=>'<tr><td>'+e(event.date)+'</td><td>'+e(event.label)+'</td><td>'+readOnlyFinanceAmount(event.movement,event.movement<0)+'</td><td>'+monthlyOriginal(event)+'</td></tr>'); // 原单、冲减、实收当然按本期实际日期。
  dlg.innerHTML='<div class="row"><h2>'+e(row.party)+' · 对账明细</h2>'+btn("关闭","close")+'</div><p class="meta">'+e(model.range.from+" 至 "+model.range.to)+'</p><p>月初余额 '+readOnlyFinanceAmount(row.opening)+' · 截至余额 '+readOnlyFinanceAmount(row.closing)+'</p>'+
   (events.length?'<div class="finance-reference finance-preview-flow-table">'+financeTable(["日期","事项","余额变动","原单"],events)+'</div>':'<p class="meta">这段时间没有发生额，余额来自月初结转。</p>'); // 月初结转无本期发生时也可查。
  dlg.querySelectorAll("[data-ro-doc]").forEach(control=>control.onclick=()=>{try{showBusinessReceipt(control.dataset.roDoc,control.dataset.roId);}catch(err){appAlert("这张原单无法打开，请到业务记录核对。");}}); // 沿用现有原单格式。
  if(!dlg.open)dlg.showModal();
 });
}
function shipmentSupplierMatcher(data){
 const source=lotSupplierLookup(data);
 return (lines,supplier)=>!supplier||lines.some(line=>String(source(line.lot_id))===supplier);
}
function navWrite(state,replace=false){navState=state;try{history[replace?"replaceState":"pushState"](state,"",location.href)}catch(err){}}
function navSnapshot(layer="",depth=0){return {shoeNav:navSession,screen,filter:typeof filter==="string"?filter:"all",shipFilter:shipFilterKey,returnFilter:returnView,layer,depth}}
function resetNavigation(){navClosePending=null;draftTouched=false;if(mode==="gate"){navSession="";navState=null;return}navSession=appRandomUUID();navWrite(navSnapshot("",0),true)}
function rememberScreen(){if(mode==="gate"||!navSession)return;if(!navState||navState.screen!==screen){draftTouched=false;navWrite(navSnapshot("",(navState?.depth||0)+1));return}if(!navState.layer&&(screen==="records"&&navState.filter!==filter||screen==="ship"&&navState.shipFilter!==shipFilterKey||screen==="return"&&navState.returnFilter!==returnView)){navWrite(navSnapshot("",navState.depth),true)}}
function mayLeaveDraft(){return !draftTouched||!["purchase","sale"].includes(screen)||appConfirm("当前单据尚未保存，返回会丢弃未保存的输入。确定返回吗？")}
function navigationDialog(view,layer){if(!view||view.dataset.navBound)return;view.dataset.navBound="1";const show=view.showModal.bind(view);view.showModal=function(){const wasOpen=view.open;show();if(!wasOpen&&mode!=="gate"&&navSession&&navState?.layer!==layer){navWrite(navSnapshot(layer,(navState?.depth||0)+1))}};view.addEventListener("close",()=>{if(mode==="gate"||view.open||navState?.layer!==layer||history.state?.shoeNav!==navSession)return;navClosePending=layer;try{history.back()}catch(err){navClosePending=null;navWrite(navSnapshot("",Math.max(0,navState.depth-1)),true)}})}
