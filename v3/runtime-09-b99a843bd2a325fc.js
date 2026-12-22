"use strict";
function appCloneData(value){return typeof window.structuredClone=="function"?window.structuredClone(value):JSON.parse(JSON.stringify(value))}
function appRandomUUID(){if(typeof crypto.randomUUID=="function")return crypto.randomUUID();var b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64,b[8]=b[8]&63|128;var h=Array.from(b,function(x){return("0"+x.toString(16)).slice(-2)}).join("");return[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-")}
function appAbortController(){return typeof window.AbortController=="function"?new window.AbortController:{signal:void 0,abort:function(){}}}
function appDialogCompat(id){var d2=document.getElementById(id||"detail");!d2||typeof d2.showModal=="function"||(d2.classList.add("webview-dialog"),"open"in d2||Object.defineProperty(d2,"open",{get:function(){return d2.hasAttribute("open")}}),d2.showModal=function(){d2.setAttribute("open","")},d2.close=function(){d2.removeAttribute("open"),d2.dispatchEvent(new Event("close"))})}
function appAlert(message){return alert(interfaceLanguage.translate(message,!0))}
function appConfirm(message){return confirm(interfaceLanguage.translate(message,!0))}
function initTextZoom(){if(typeof document.querySelector!="function")return;const view=document.getElementById("textZoom"),scrim=document.getElementById("textZoomScrim");if(!view||!scrim)return;appDialogCompat("textZoom");const heading=document.getElementById("textZoomTitle"),content=document.getElementById("textZoomValue"),close=document.getElementById("textZoomClose"),targets="td,th,.detail-field span,.detail-field b,.purchase-detail-meta dd,.purchase-detail-total strong,.purchase-detail-total b,small,.meta,.status,[data-zoom-value]",controls='button,a,input,select,textarea,summary,label,[contenteditable],[role="button"],[role="option"],[role="alert"],[role="status"],[data-no-zoom]',areas=[document.getElementById("app"),document.getElementById("detail")].filter(Boolean);let pending=null,field2=null,openedAt=0,suppressRelease=!1;function read(el){return String(el.innerText||el.textContent||"").trim()}function eligible(el){return el&&typeof el.closest=="function"&&el.closest("#app,#detail")&&!el.closest(controls)&&!el.querySelector(controls)&&!!read(el)}function annotate(root2){if(root2.nodeType!==1)return;const visit=el=>{!eligible(el)||el.hasAttribute("data-zoom-text")||(el.setAttribute("data-zoom-text",""),el.hasAttribute("tabindex")||el.setAttribute("tabindex","0"))};root2.querySelectorAll(targets).forEach(el=>{(!el.closest("td,th")||el.matches("td,th"))&&visit(el)}),root2.matches(targets)&&(!root2.closest("td,th")||root2.matches("td,th"))&&visit(root2)}function source(node){const el=node&&node.closest&&node.closest(targets);return eligible(el)?el:null}function reset(){pending&&clearTimeout(pending.timer),pending=null}function open(el,fromHold=!1){if(view.open||!el.isConnected||!eligible(el))return;const value=read(el);value&&(field2=el,openedAt=Date.now(),suppressRelease=fromHold,heading.textContent=interfaceLanguage.translate("放大查看"),close.textContent=interfaceLanguage.translate("关闭"),content.textContent=value,view.classList.contains("webview-dialog")&&(scrim.hidden=!1),view.showModal(),close.focus())}function shut(){view.open&&view.close()}view.addEventListener("close",()=>{scrim.hidden=!0,content.textContent="",field2!=null&&field2.isConnected&&field2.focus({preventScroll:!0}),field2=null}),view.addEventListener("cancel",ev=>{ev.preventDefault(),shut()}),view.addEventListener("keydown",ev=>{ev.key==="Escape"&&(ev.preventDefault(),ev.stopPropagation(),shut())}),close.addEventListener("click",shut),scrim.addEventListener("click",()=>{Date.now()-openedAt>300&&shut()}),view.addEventListener("click",ev=>{if(ev.target!==view||Date.now()-openedAt<300)return;const r=view.getBoundingClientRect();(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)&&shut()});function start(el,x,y,token){if(reset(),view.open){suppressRelease=!1;return}el&&(pending={el,x,y,token,timer:setTimeout(()=>{const target=pending==null?void 0:pending.el;reset(),target&&open(target,!0)},460)})}function move(x,y,token){pending&&pending.token===token&&(Math.abs(x-pending.x)>9||Math.abs(y-pending.y)>9)&&reset()}if(typeof window.PointerEvent=="function"?(document.addEventListener("pointerdown",ev=>{if(!ev.isPrimary||ev.button!==0){reset();return}start(source(ev.target),ev.clientX,ev.clientY,ev.pointerId)},{passive:!0}),document.addEventListener("pointermove",ev=>move(ev.clientX,ev.clientY,ev.pointerId),{passive:!0}),document.addEventListener("pointerup",reset,{passive:!0}),document.addEventListener("pointercancel",reset,{passive:!0})):(document.addEventListener("touchstart",ev=>{if(ev.touches.length!==1){reset();return}const t=ev.touches[0];start(source(ev.target),t.clientX,t.clientY,t.identifier)},{passive:!0}),document.addEventListener("touchmove",ev=>{if(ev.touches.length!==1){reset();return}const t=ev.touches[0];move(t.clientX,t.clientY,t.identifier)},{passive:!0}),document.addEventListener("touchend",reset,{passive:!0}),document.addEventListener("touchcancel",reset,{passive:!0})),document.addEventListener("click",ev=>{view.open&&suppressRelease&&ev.detail>0&&Date.now()-openedAt<500&&(suppressRelease=!1,ev.preventDefault(),ev.stopImmediatePropagation())},!0),document.addEventListener("scroll",reset,{passive:!0,capture:!0}),document.addEventListener("contextmenu",ev=>{(pending||view.open)&&source(ev.target)&&ev.preventDefault()}),document.addEventListener("keydown",ev=>{var _a,_b;(ev.key==="Enter"||ev.key===" ")&&((_b=(_a=ev.target).hasAttribute)!=null&&_b.call(_a,"data-zoom-text"))&&!view.open&&(ev.preventDefault(),open(ev.target))}),areas.forEach(annotate),typeof MutationObserver=="function"){const observer=new MutationObserver(changes=>{for(const m of changes)for(const n of m.addedNodes)annotate(n)});for(const area of areas)observer.observe(area,{subtree:!0,childList:!0})}}
function renderPickingImages(text,number){const bodyFont='36px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',sample=document.createElement("canvas").getContext("2d");if(!sample)throw Error("canvas unavailable");sample.font=bodyFont;const lines=String(text).split(`
`),heading=lines.shift()||"【仓库配货单】",extra=[];for(const line of lines){let row="";for(const ch of line)if(row&&sample.measureText(row+ch).width>880-2*44?(extra.push(row),row=ch):row+=ch,extra.length>45*18)throw Error("slip too long");if(extra.push(row),extra.length>45*18)throw Error("slip too long")}const pages=Math.max(1,Math.ceil(extra.length/45)),safeNumber=String(number).replace(/[^A-Za-z0-9-]/g,"").slice(0,40)||"order";return Array.from({length:pages},(_,i)=>{const rows=extra.slice(i*45,(i+1)*45),canvas=document.createElement("canvas");canvas.width=880,canvas.height=198+Math.max(rows.length,1)*51;const g=canvas.getContext("2d");if(!g)throw Error("canvas unavailable");g.fillStyle="#fff",g.fillRect(0,0,880,canvas.height),g.fillStyle="#183b2a",g.font='bold 52px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',g.fillText(heading,44,76),g.fillStyle="#396b52",g.fillRect(44,106,880-44*2,3),g.font=bodyFont,g.fillStyle="#14281f",rows.forEach((line,idx)=>g.fillText(line,44,160+idx*51)),pages>1&&(g.font="29px system-ui,sans-serif",g.fillText(i+1+" / "+pages,44,canvas.height-26));const data=canvas.toDataURL("image/jpeg",.90);if(!data.startsWith("data:image/jpeg;base64,"))throw Error("canvas unavailable");return{data,name:"picking-"+safeNumber+(pages>1?"-"+(i+1):"")+".jpg"}})}
function pickingImageFile(img){try{const prefix="data:image/jpeg;base64,";if(!img.data.startsWith(prefix)||typeof File!=="function")return null;const raw=atob(img.data.slice(prefix.length)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new File([bytes],img.name,{type:"image/jpeg"})}catch(err){return null}}
function canSharePickingFile(file){try{return !!file&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[file]})}catch(err){return false}}
function showPickingImages(text,no,onBack){onBack()}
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
function purchaseSupplierGuard(data,lines,supplierId,supplierName,excludedPendingId){
 const pending=(data.shops[0]?.purchase_drafts||[]).filter(row=>row.id!==excludedPendingId);
 const key=(id,name)=>id!=null?"id:"+id:"name:"+word(name);
 const purchases=new Map(data.purchases.map(row=>[row.id,row.supplier_id==null?null:key(row.supplier_id)]));
 const idsByName=new Map();
 for(const row of data.suppliers){const ids=idsByName.get(row.name)||[];ids.push(row.id);idsByName.set(row.name,ids);}
 function pendingKey(row){
  if(row.supplier_id!=null)return key(row.supplier_id);
  const name=word(row.supplier),ids=idsByName.get(name)||[];
  return ids.length===1?key(ids[0]):key(null,name);
 }
 const variants=new Map(data.variants.map(row=>[row.id,row.product_id]));
 const models=new Map(data.products.map(row=>[row.id,word(row.sku)]));
 const assigned=new Map();
 function bind(sku,name){
  if(!sku||!name)return;
  if(!assigned.has(sku))assigned.set(sku,new Set());
  assigned.get(sku).add(name);
 }
 for(const line of data.purchase_lines)bind(models.get(variants.get(line.variant_id)),purchases.get(line.purchase_id));
 for(const row of pending)for(const group of row.groups||[])bind(word(group.sku),pendingKey(row));
 for(const sku of new Set(lines.map(row=>word(row.sku)))){
  const bound=assigned.get(sku);
  if(!bound)continue;
  check(bound.size===1,"型号 "+sku+" 的历史采购或待入库单存在供货商冲突，请先核对，原单未改动。");
  check(bound.has(key(supplierId,supplierName)),"型号 "+sku+" 已绑定其他供货商，不能换供货商订货或入库。");
 }
}
function purchase(d2,{supplier,supplierId,lines,memo="",paid=0,presets=[]},excludedPendingId=null){return atomic(d2,x=>{check(lines.length>0,"请添加进货明细");const supplierName=word(supplier),selected=supplierPurchaseParty(x,supplierName,supplierId);purchaseSupplierGuard(x,lines,selected?.id,supplierName,excludedPendingId);rememberBoxPresets(x,presets);const p=selected||party(x,"suppliers",supplierName),head2=addOrder(x,"purchases","JH",{supplier_id:p.id,notes:String(memo).slice(0,300)});let total=0;for(const r of lines){const v=variant(x,r),q=qty(r.qty),cost=amount(r.cost),l=add(x,"purchase_lines",{purchase_id:head2.id,variant_id:v.id,qty:q,unit_cost:cost,...r.box_no?{box_no:r.box_no,box_title:r.box_title}:{}});total+=q*Math.round(cost*100),check(Number.isSafeInteger(total),"金额超出范围。"),add(x,"inventory_movements",{lot_id:l.id,variant_id:v.id,purchase_line_id:l.id,qty_delta:q,unit_cost:cost,condition:"正品"})}return paid=amount(paid),check(Number.isSafeInteger(Math.round(paid*100))&&Math.round(paid*100)<=total,"付款不能超过采购金额"),paid&&add(x,"payments",{purchase_id:head2.id,amount:paid,direction:"支出"}),captureOriginalReceipt(x,"purchase",head2.id),head2.id})}
function lotSupplierLookup(data){const index=items2=>new Map(items2.map(x=>[x.id,x])),purchases=index(data.purchases),purchaseLines=index(data.purchase_lines),returnLines=index(data.return_lines),shipmentLines=index(data.shipment_lines),saleLines=index(data.sale_lines),origins=new Map(data.inventory_movements.filter(x=>x.qty_delta>0).map(x=>[x.lot_id,x])),cache=new Map;return initial=>{var _a,_b,_c,_d;let current=initial,supplier="";const visited=new Set;for(;current&&!visited.has(current);){if(cache.has(current)){supplier=cache.get(current);break}visited.add(current);const origin=origins.get(current);if(!origin)break;if(origin.purchase_line_id){supplier=((_b=purchases.get((_a=purchaseLines.get(origin.purchase_line_id))==null?void 0:_a.purchase_id))==null?void 0:_b.supplier_id)||"";break}const shipment=shipmentLines.get((_c=returnLines.get(origin.return_line_id))==null?void 0:_c.shipment_line_id);current=(_d=saleLines.get(shipment==null?void 0:shipment.sale_line_id))==null?void 0:_d.lot_id}for(const id of visited)cache.set(id,supplier);return supplier}}
function resolveSaleCustomer(data,customer,customerId){
 const name=word(customer);
 if(customerId!==undefined&&customerId!==null){
  const matches=data.customers.filter(row=>row.id===customerId);
  check(matches.length===1&&matches[0].name===name,"已选客户资料已变更，请重新选择。");
  check(!matches[0].inactive_at,"该客户已停用，请在客户管理恢复使用后再开单。");
  return matches[0];
 }
 const same=data.customers.filter(row=>row.name===name),active=same.filter(row=>!row.inactive_at);
 check(active.length<=1,"有同名客户，请从客户列表选择具体客户后再开单。");
 check(active.length||!same.length,"该客户已停用，请在客户管理恢复使用后再开单。");
 return active[0]||null;
}
function sale(d2,{customer,customerId,customerNew=false,lines,memo="",paid=0,delivery,collection=""}){return atomic(d2,x=>{check(lines.length>0,"请添加销售明细");const chosen=resolveSaleCustomer(x,customer,customerId);check(!customerNew||!chosen,"同名客户资料刚有更新，请返回核对后再开单。");const c=chosen||party(x,"customers",customer);const head2=addOrder(x,"sales","XS",{customer_id:c.id,status:"待发货",notes:String(memo).slice(0,300),...deliveryInfo(delivery||c,c.phone)});delivery!=null&&delivery.save_default&&Object.assign(c,deliveryInfo(delivery,c.phone));let total=0,totalCost=0;const supplierOf=lines.some(r=>r.supplier_id)?lotSupplierLookup(x):null;for(const r of lines){const q=qty(r.qty),price=amount(r.price),condition=r.condition||"正品",supplier=r.supplier_id?get(x,"suppliers",r.supplier_id):null,eligible=lots(x).filter(l=>l.variant_id===r.variant_id&&l.available>0&&l.condition===condition&&(!supplier||supplierOf(l.lot_id)===supplier.id));r.lot_id&&eligible.splice(0,eligible.length,...eligible.filter(l=>l.lot_id===r.lot_id)),check(eligible.reduce((n,l)=>n+l.available,0)>=q,supplier?supplier.name+"的可用库存不足":"可用库存不足");let left=q;for(const l of eligible){const take=Math.min(left,l.available);if(take&&(totalCost+=take*Math.round(l.unit_cost*100),check(Number.isSafeInteger(totalCost),"销售成本超出金额范围。"),add(x,"sale_lines",{sale_id:head2.id,variant_id:l.variant_id,lot_id:l.lot_id,qty:take,unit_price:price,unit_cost:l.unit_cost,condition:l.condition}),left-=take),!left)break}total+=q*Math.round(price*100);check(Number.isSafeInteger(total),"销售合计超出金额范围。")}return paid=amount(paid),check(Math.round(paid*100)<=total,"收款不能超过销售金额"),collection&&(check(["full","partial","none"].includes(collection),"请选择收款情况"),check(collection==="full"?Math.round(paid*100)===total:collection==="none"?paid===0:paid>0&&Math.round(paid*100)<total,"实收金额和收款情况不一致")),paid&&add(x,"payments",{sale_id:head2.id,amount:paid,direction:"收入"}),captureOriginalReceipt(x,"sale",head2.id),head2.id})}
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
function supplierEditToken(row){
 return JSON.stringify([row.id,row.name,row.contact??"",row.phone??"",row.address??"",row.notes??"",row.inactive_at??""]);
}
function customerEditToken(row){
 return JSON.stringify([row.id,row.name,row.contact??"",row.phone??"",row.recipient??"",row.delivery_address??"",row.address??"",row.notes??"",row.inactive_at??"",...customerRegionKeys.map(k=>row[k]??""),...customerWechatKeys.map(k=>row[k]??"")]);
}
function partyEditToken(table,row){return table==="customers"?customerEditToken(row):supplierEditToken(row)}
function saveParty(d2,table,id,info,expectedParty=null){return atomic(d2,x=>{check(["customers","suppliers"].includes(table),"往来单位类型不正确");const name=word(info.name);check(!x[table].some(p=>p.name===name&&p.id!==id),"名称已存在，请选择已有资料");const previous=id?get(x,table,id):null;if(previous&&expectedParty!==null)check(partyEditToken(table,previous)===expectedParty,(table==="customers"?"客户":"供货商")+"资料已被其他设备修改，请关闭后重新打开；当前输入未保存。");if(table==="suppliers"&&previous&&name!==previous.name)check(!supplierOpenDocumentReferences(x,previous.name),"这个供货商有待入库单或订货草稿，请先处理单据再改名。");const previousPhone=previous?.phone??"";const values={name,contact:String(info.contact||"").trim().slice(0,120),phone:checkedNewMobilePhone(info.phone,previousPhone),notes:String(info.notes||"").trim().slice(0,300)};return table==="customers"?Object.assign(values,deliveryInfo(info,previousPhone),Object.fromEntries(customerRegionKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,40)])),Object.fromEntries(customerWechatKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,64)]))):values.address=String(info.address||"").trim().slice(0,500),id?(Object.assign(get(x,table,id),values),id):add(x,table,values).id})}
function supplierPurchaseParty(data,value,id){
 if(id!=null){const row=data.suppliers.find(row=>row.id===id);check(row,"原供货商已不存在，请先核对订货单；未入库。");check(!row.inactive_at,"该供货商已停用，请先在供货商管理恢复使用。");return row;}
 const name=word(value),matches=data.suppliers.filter(row=>row.name===name);
 check(matches.length<=1,"有多个同名供货商，请先核对供货商档案；未保存单据。");
 const s=matches[0];
 check(!s?.inactive_at,"该供货商已停用，请先在供货商管理恢复使用。");
 return s||null;
}
function supplierOpenDocumentReferences(data,name){
 const shop=data.shops[0],same=value=>String(value??"").trim()===name;
 return (shop?.purchase_drafts||[]).some(row=>!row.supplier_id&&same(row.supplier))||(shop?.supplier_order_work_drafts||[]).some(row=>same(row.fields?.party));
}
function supplierReferences(data){return new Set(data.purchases.map(row=>row.supplier_id))}
function supplierStateChange(data,id,action){return atomic(data,x=>{
 const supplier=get(x,"suppliers",id);
 if(action==="restore"){delete supplier.inactive_at;return id}
 if(action==="delete"){
  check(!supplierReferences(x).has(id),"这个供货商有历史采购单，不能删除。");
  check(!supplierOpenDocumentReferences(x,supplier.name)&&!(x.shops[0]?.purchase_drafts||[]).some(row=>row.supplier_id===id),"这个供货商有待入库单或订货草稿，不能删除。");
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
function cancelSale(data,id,reason,refundConfirmed=false,method="",expectedPaid=0){return atomic(data,x=>{const s=get(x,"sales",id);check(s.status==="待发货"&&!x.shipments.some(sh=>sh.sale_id===id),"已发货或已取消的单据不能取消");const paidFen=sumFinanceCents(x.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.voided_at),p=>cents(p.amount)),paid=yuan(paidFen);check(cents(paid)===paidFen,"收款合计无法精确表示，请核对原单。");check(paid===expectedPaid,"收款金额已被其他设备修改，请重新核对");check(!paid||refundConfirmed,"已收款订单必须先实际全额退款");if(paid){check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择退款方式");add(x,"payments",{sale_id:id,amount:paid,direction:"支出",method,notes:"取消订单全额退款",cancel_refund:true})}s.status="已取消";s.cancelled_at=stamp();s.cancel_reason=word(reason);for(const n of x.notification_outbox.filter(n=>n.sale_id===id&&n.status==="pending"))n.status="cancelled";return id})}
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
 // Reject an unrepresentable historical cash total before editing the original receipt.
 return sumFinanceCents(pendingSaleCash(data,id),p=>(p.direction==="收入"?1:-1)*cents(p.amount));
}
function editPendingSale(data,id,{customer_id,delivery,lines,expected}){
 return atomic(data,x=>{
  const order=get(x,"sales",id),oldLines=x.sale_lines.filter(l=>l.sale_id===id);
  check(canEditPendingSale(x,order),"已通知库房、发货、退货或取消，不能直接修改此销售单。");
  check(expected===pendingSaleEditVersion(x,order),"这张单已变化，请返回详情重新打开再修改。");
  const customer=get(x,"customers",customer_id);
  check(customer_id===order.customer_id||!customer.inactive_at,"此客户已停用，请选择其他客户。");
  check(customer_id===order.customer_id||!x.payments.some(p=>p.sale_id===id),"已有收款或退款记录，不能更换客户。"); // 撤销现金不计余额，但保留原客户审计归属。
  check(Array.isArray(lines)&&lines.length===oldLines.length,"开单明细已变化，请重新打开。");
  const oldById=new Map(oldLines.map(l=>[l.id,l])),newById=new Map(),byLot=new Map();
  let total=0,totalCost=0,pairs=0;
  for(const line of lines){
   const old=oldById.get(line.id);
   check(old&&!newById.has(line.id),"原开单明细已变化，请重新打开。");
   check(String(line.qty).trim()!==""&&String(line.price).trim()!=="","请填写双数和每双售价。");
   const q=Number(line.qty),p=amount(line.price);
   check(Number.isSafeInteger(q)&&q>=0&&q<=1e6,"双数须为非负整数。");
   newById.set(line.id,{qty:q,unit_price:p});
   byLot.set(old.lot_id,(byLot.get(old.lot_id)||0)+q);
   total+=q*Math.round(p*100);pairs+=q;
   if(q)totalCost+=q*Math.round(old.unit_cost*100);
   check(Number.isSafeInteger(total),"销售合计超出金额范围。");
   check(Number.isSafeInteger(totalCost),"销售成本超出金额范围。");
  }
  check(pairs>0,"请保留至少一双；整单不要了请取消订单。");
  check(total>=pendingSaleNetPaid(x,id),"修改后的金额不能少于实际已收款。");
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
 return JSON.stringify([order,data.sale_lines.filter(l=>l.sale_id===order.id),data.payments.filter(p=>p.sale_id===order.id)]); // 已撤销的流水也参与变更检测。
}
function saleState(s){return s.status==="待发货"&&!s.warehouse_notified_at?"待通知库房":s.status}
function ship(d2,id){return atomic(d2,x=>{const s=get(x,"sales",id);check(s.status==="待发货","此单已发货或取消"),check(s.warehouse_notified_at&&s.delivery_address,"必须先通知库房并确认收货地址");const shippedAt=stamp(),sh=addOrder(x,"shipments","FH",{sale_id:id,status:"已发货",shipped_at:shippedAt},shippedAt);for(const l of x.sale_lines.filter(v=>v.sale_id===id)){check(lotBalance(x,l.lot_id)>=l.qty,"实际库存不足");const sl=add(x,"shipment_lines",{shipment_id:sh.id,sale_line_id:l.id,qty:l.qty});add(x,"inventory_movements",{lot_id:l.lot_id,variant_id:l.variant_id,shipment_line_id:sl.id,qty_delta:-l.qty,unit_cost:l.unit_cost,condition:l.condition})}return s.status="已发货",captureOriginalReceipt(x,"shipment",sh.id),sh.id})}
function returnState(r){return r.status==="已拒绝"&&r.withdrawn_at?"已撤回":r.status}
function returned(data,shipmentLineId,excludeId){return data.return_lines.filter(l=>l.shipment_line_id===shipmentLineId&&l.return_id!==excludeId&&get(data,"returns",l.return_id).status!=="已拒绝").reduce((n,l)=>n+l.qty,0)}
function checkedReturnDraft(data,{shipment_line_id,quantity,reason,refund,resale_price},excludeId){
 const sl=get(data,"shipment_lines",shipment_line_id),s=get(data,"sale_lines",sl.sale_line_id),q=qty(quantity),r=amount(refund),price=amount(resale_price),note=word(reason);
 check(returned(data,sl.id,excludeId)+q<=sl.qty,"超过可退数量");check(cents(r)<=financeAddCents(0,q*cents(s.unit_price)),"退款不能超过原销售金额");
 const collected=sumFinanceCents(data.payments.filter(p=>p.sale_id===s.sale_id&&p.direction==="收入"&&!p.voided_at),p=>cents(p.amount)),pendingRefund=sumFinanceCents(data.return_lines.filter(l=>{const h=get(data,"returns",l.return_id);return h.id!==excludeId&&h.sale_id===s.sale_id&&h.status!=="已拒绝"}),l=>cents(l.refund_amount));
 check(cents(r)<=Math.max(0,financeAddCents(collected,-pendingRefund)),"退款不能超过原单实际已收减已申请退款金额");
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
function returnRefundCents(data,id){
 const request=sumFinanceCents(data.return_lines.filter(l=>l.return_id===id),l=>cents(l.refund_amount||0));
 const paid=sumFinanceCents(data.payments.filter(p=>p.return_id===id&&p.direction==="支出"&&!p.voided_at),p=>cents(p.amount||0));
 return {request,paid,due:Math.max(0,financeAddCents(request,-paid))};
}
function returnRefundInfo(data,id){const r=get(data,"returns",id),{request,paid,due}=returnRefundCents(data,id),status=r.status==="已拒绝"?returnState(r):request===0?"无需退款":r.status!=="已收货"?"收货后再退款":due===0?"已登记退款":paid>0?"已退一部分":"待退款";return{request:yuan(request),paid:yuan(paid),due:yuan(due),status,canRecord:r.status==="已收货"&&due>0}}
function recordReturnRefund(data,id,value,method,notes=""){return atomic(data,x=>{const r=get(x,"returns",id),refund=returnRefundCents(x,id),refundAmount=amount(value),refundFen=cents(refundAmount);check(r.status==="已收货"&&refund.due>0,"此退货未收货、无需退款或已退完"),check(refundFen>0&&refundFen<=refund.due,"退款必须大于零且不能超过尚未退的金额");const returnedIds=new Set(x.returns.filter(y=>y.sale_id===r.sale_id).map(y=>y.id)),net=sumFinanceCents(x.payments.filter(p=>!p.voided_at),p=>p.sale_id===r.sale_id&&p.direction==="收入"?cents(p.amount):returnedIds.has(p.return_id)&&p.direction==="支出"?-cents(p.amount):0);return check(refundFen<=net,"实退不能超过这张销售单尚未退回的实收金额"),add(x,"payments",{return_id:id,amount:refundAmount,direction:"支出",method:word(method),notes:String(notes).slice(0,150)}).id})}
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
 const prior=record.receipt_snapshot;
 const receipt=originalReceipt(data,kind,id);
 // 更正原单时保留已冻结的章名；销售重发仍使用原销售票布局。
 // 一次克隆，避免原票快照或编辑历史与新快照共享引用。
 const layout=kind==="sale"&&reissue===true?prior?.ticket_layout:undefined;
 record.receipt_snapshot=appCloneData({version:1,revision:(prior?.revision||0)+1,...receipt,...(prior?.stamp?{stamp:prior.stamp}:{}),...(layout!==undefined?{ticket_layout:layout}:{})});
}
function backupStockIntegrity(data,{require,positive,safeSum,linked,nonempty,validId,optionalMovementLinks}){
 // Old metadata-only backup fixtures may omit costs. Verify every present cost
 // as exact nonnegative cents, and compare two values when both are stored.
 function checkedMoney(raw,label){
  if(!nonempty(raw))return null;
  const n=Number(raw),fen=Math.round(n*100);
  require(/^\d+(?:\.\d+)?$/.test(String(raw))&&Number.isSafeInteger(fen)&&fen>=0&&fen/100===n,label+'金额无效');
  return fen;
 }
 function equalMoney(a,b,label){const left=checkedMoney(a,label),right=checkedMoney(b,label);require(left===null||right===null||left===right,label+'不一致');}
 // Validate only the business records present. Historic header-only export fixtures
 // remain readable, but a recorded shipment or inventory event must agree with its source.
 const shippedByLine=new Map(),returnedByLine=new Map();
 for(const row of data.shipments) require(linked('sales',row.sale_id).status==='已发货'&&(!nonempty(row.status)||row.status==='已发货'),'出库状态与销售单不一致');
 for(const row of data.shipment_lines) {
  const line=linked('sale_lines',row.sale_line_id);
  require(linked('shipments',row.shipment_id).sale_id===line.sale_id,'出库明细对应错误');
  require(positive(row.qty)&&row.qty<=line.qty,'出库明细双数错误');
  const total=safeSum(shippedByLine.get(line.id)??0,row.qty);
  require(total<=line.qty,'累计出库双数超过原销售明细');shippedByLine.set(line.id,total);
 }
 for(const row of data.sale_lines) if(linked('sales',row.sale_id).status==='已发货')
  require(shippedByLine.get(row.id)===row.qty,'已发货销售明细未完整对应出库');
 for(const row of data.return_lines) {
  const shipped=linked('shipment_lines',row.shipment_line_id),order=linked('returns',row.return_id);
  require(order.sale_id===linked('shipments',shipped.shipment_id).sale_id,'退货明细对应错误');
  require(positive(row.qty)&&row.qty<=shipped.qty,'退货明细双数错误');
  // The current and historical business services release rejected/withdrawn requests
  // (status 已拒绝) back to the available return quantity.
  if(order.status!=='已拒绝'){
   const total=safeSum(returnedByLine.get(shipped.id)??0,row.qty);
   require(total<=shipped.qty,'累计有效退货双数超过原出库明细');returnedByLine.set(shipped.id,total);
  }
 }
 const lots=new Map(),movementRefs=new Map();
 const seen=(f,id)=>movementRefs.get(f+':'+id)??0;
 for(const row of data.inventory_movements) {
  require(validId(row.lot_id)&&Number.isSafeInteger(row.qty_delta)&&row.qty_delta!==0,'库存流水数量不正确');
  const refs=Object.keys(optionalMovementLinks).filter(f=>nonempty(row[f]));
  require(refs.length<=1,'库存流水关联多个互斥来源');
  require(refs.length===1||(row.qty_delta<0&&typeof row.adjustment_reason==='string'&&row.adjustment_reason.trim()),'库存流水缺少可核对来源或盘亏原因');
  if(refs.length){
   const f=refs[0],line=linked(optionalMovementLinks[f],row[f]);
   require(seen(f,line.id)===0,'库存流水的原单明细重复登记');movementRefs.set(f+':'+line.id,1);
   if(f==='purchase_line_id'){require(positive(line.qty)&&row.lot_id===line.id&&row.variant_id===line.variant_id&&row.qty_delta===line.qty&&row.condition==='正品','库存或待发货锁定量不正确：采购入库来源不一致');equalMoney(row.unit_cost,line.unit_cost,'库存成本');}
   else if(f==='shipment_line_id'){
    const saleLine=linked('sale_lines',line.sale_line_id);
    require(row.lot_id===saleLine.lot_id&&row.variant_id===saleLine.variant_id&&row.qty_delta===-line.qty&&row.condition===saleLine.condition,'库存出库流水与原销售批次或数量不一致');
    equalMoney(row.unit_cost,saleLine.unit_cost,'库存成本');
   }else{
    const saleLine=linked('sale_lines',linked('shipment_lines',line.shipment_line_id).sale_line_id);
    require(linked('returns',line.return_id).status==='已收货'&&row.lot_id===line.id&&row.variant_id===saleLine.variant_id&&row.qty_delta===line.qty&&row.condition==='折价','库存退货入库流水与审核状态、批次或数量不一致');
    equalMoney(row.unit_cost,saleLine.unit_cost,'库存成本');equalMoney(row.resale_price,line.resale_price,'折价参考价');
   }
  }
  const lot=lots.get(row.lot_id)??{variant:row.variant_id,condition:row.condition,onHand:0,held:0,origins:0};
  require(lot.variant===row.variant_id&&lot.condition===row.condition,'库存批次的商品或品相不一致');
  lot.onHand=safeSum(lot.onHand,row.qty_delta);
  if(row.qty_delta>0){lot.origins++;lot.originCost=row.unit_cost;}
  lots.set(row.lot_id,lot);
 }
 for(const row of data.inventory_movements) equalMoney(row.unit_cost,lots.get(row.lot_id).originCost,'库存成本');
 for(const row of data.purchase_lines) require(seen('purchase_line_id',row.id)===1,'库存缺少采购入库流水');
 for(const row of data.shipment_lines) require(seen('shipment_line_id',row.id)===1,'库存缺少原出库流水');
 for(const row of data.return_lines) require(seen('return_line_id',row.id)===(linked('returns',row.return_id).status==='已收货'?1:0),'库存退货入库流水与审核状态不一致');
 for(const row of data.sale_lines) {
  const lot=lots.get(row.lot_id);
  require(lot&&lot.variant===row.variant_id&&lot.condition===row.condition&&positive(row.qty),'销售明细库存来源不正确');
  equalMoney(row.unit_cost,lot.originCost,'库存成本');
  if(linked('sales',row.sale_id).status==='待发货') lot.held=safeSum(lot.held,row.qty);
 }
 let stock=0, reserved=0;
 for(const lot of lots.values()) {
  require(lot.origins===1&&lot.onHand>=lot.held,'库存或待发货锁定量不正确：批次需有唯一正向来源');
  stock=safeSum(stock,lot.onHand);
  reserved=safeSum(reserved,lot.held);
 }
 return {stock,reserved};
}
function financeBook(data){
 const index=rows=>{const m=new Map();for(const r of rows)if(!m.has(r.id))m.set(r.id,r);return m};
 const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
 const lookup=(m,id)=>{const v=m.get(id);if(!v)throw Error('关联记录不存在');return v};
 const arr=(m,id)=>m.get(id)||[];
 const saleBy=index(data.sales),purchaseBy=index(data.purchases),returnBy=index(data.returns),customerBy=index(data.customers),supplierBy=index(data.suppliers),saleLineBy=index(data.sale_lines),shipmentLineBy=index(data.shipment_lines);
 const identifiedParty=(by,id)=>by.has(id)&&typeof id==="string"&&id.trim()?{partyId:id,party:by.get(id).name||"往来单位未核实"}:{partyId:null,party:"往来单位未核实"};
 const returnLines=group(data.return_lines,r=>r.return_id),saleLines=group(data.sale_lines,r=>r.sale_id),purchaseLines=group(data.purchase_lines,r=>r.purchase_id),shipmentLines=group(data.shipment_lines,r=>r.shipment_id);
 const movementByReturn=new Map();for(const m of data.inventory_movements)if(m.qty_delta>0&&!movementByReturn.has(m.return_line_id))movementByReturn.set(m.return_line_id,m);
 const returns=data.returns.filter(r=>r.status==='已收货').flatMap(r=>arr(returnLines,r.id).map(l=>{const sl=lookup(shipmentLineBy,l.shipment_line_id),s=lookup(saleLineBy,sl.sale_line_id),movement=movementByReturn.get(l.id);return {sale_id:r.sale_id,return_id:r.id,shipment_id:sl.shipment_id,sale_line_id:s.id,qty:l.qty,date:movement?.created_at||r.created_at,credit:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost),variant_id:s.variant_id}}));
 const flows=data.payments.filter(p=>!p.voided_at).map(p=>{const r=p.return_id?lookup(returnBy,p.return_id):null,saleId=p.sale_id||r?.sale_id,doc=saleId?lookup(saleBy,saleId):p.purchase_id?lookup(purchaseBy,p.purchase_id):null;return {...p,saleId,...(doc?identifiedParty(saleId?customerBy:supplierBy,saleId?doc.customer_id:doc.supplier_id):{partyId:null,party:'未关联'}),value:cents(p.amount),kind:p.return_id||p.cancel_refund?'退款':p.direction==='收入'?'收款':'付款'}});
 const returnsBySale=group(returns,r=>r.sale_id),flowsBySale=group(flows,r=>r.saleId),flowsByPurchase=group(flows,r=>r.purchase_id);
 const orders=[...data.sales.map(s=>{const gross=sumFinanceCents(arr(saleLines,s.id),l=>l.qty*cents(l.unit_price)),credit=s.status==='已取消'?gross:sumFinanceCents(arr(returnsBySale,s.id),r=>r.credit),paid=sumFinanceCents(arr(flowsBySale,s.id),p=>p.kind==='退款'?-p.value:p.value);return {id:s.id,kind:'sale',...identifiedParty(customerBy,s.customer_id),date:s.created_at,gross,credit,paid,balance:financeAddCents(financeAddCents(gross,-credit),-paid),cancelledAt:s.cancelled_at||null}}),
 ...data.purchases.map(p=>{const gross=sumFinanceCents(arr(purchaseLines,p.id),l=>l.qty*cents(l.unit_cost)),paid=sumFinanceCents(arr(flowsByPurchase,p.id),x=>x.value);return {id:p.id,kind:'purchase',...identifiedParty(supplierBy,p.supplier_id),date:p.created_at,gross,credit:0,paid,balance:financeAddCents(gross,-paid)}})];
 const shipped=data.shipments.flatMap(sh=>arr(shipmentLines,sh.id).map(l=>{const s=lookup(saleLineBy,l.sale_line_id);return {sale_id:s.sale_id,shipment_id:sh.id,sale_line_id:s.id,qty:l.qty,variant_id:s.variant_id,date:sh.shipped_at||sh.created_at,revenue:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost)}}));
 return {orders,flows,returns,shipped};
}
function financeAddCents(left,right){
 const total=left+right;
 if(!Number.isSafeInteger(left)||!Number.isSafeInteger(right)||!Number.isSafeInteger(total))throw new RangeError("财务汇总金额超出安全范围，请核对原单。");
 return total;
}
function sumFinanceCents(rows,value){return rows.reduce((total,row)=>financeAddCents(total,value(row)),0);}
function formatFinanceCents(value){
 const safe=financeAddCents(0,value),digits=String(Math.abs(safe)).padStart(3,"0");
 return "¥"+(safe<0?"-":"")+digits.slice(0,-2)+"."+digits.slice(-2);
}
function financeCashTotals(flows){
 let received=0,paid=0,refund=0;
 for(const row of flows){
  if(row.kind==="收款")received=financeAddCents(received,row.value);
  else if(row.kind==="付款")paid=financeAddCents(paid,row.value);
  else if(row.kind==="退款")refund=financeAddCents(refund,row.value);
 }
 return {received,paid,refund,net:financeAddCents(financeAddCents(received,-paid),-refund)};
}
function financePeriod(book,from,to,confirmedFlows){const inside=x=>fdate(x.date||x.created_at)>=from&&fdate(x.date||x.created_at)<=to,flows=confirmedFlows??book.flows.filter(inside),orders=book.orders.filter(inside),ret=book.returns.filter(inside),shipped=book.shipped.filter(inside);return{...financeCashTotals(flows),sales:sumFinanceCents(orders.filter(o=>o.kind==="sale"),o=>o.gross),cancelledSales:sumFinanceCents(book.orders.filter(o=>o.cancelledAt&&inside({date:o.cancelledAt})),o=>o.gross),purchases:sumFinanceCents(orders.filter(o=>o.kind==="purchase"),o=>o.gross),returnCredit:sumFinanceCents(ret,r=>r.credit),grossProfit:financeAddCents(sumFinanceCents(shipped,x=>financeAddCents(x.revenue,-x.cost)),-sumFinanceCents(ret,x=>financeAddCents(x.credit,-x.cost))),flows,orders,shipped,ret}}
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
function monthlyStatementBounds(month,today,isDate){
 if(!isDate(today)||!/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(month)||month>today.slice(0,7))throw Error("请选择本月或更早的月份");
 const [y,m]=month.split("-").map(Number),from=month+"-01"; // 使用业务日历，不依赖访问者本机时区。
 const isCurrent=month===today.slice(0,7);
 const to=isCurrent?today:month+"-"+new Date(Date.UTC(y,m,0)).getUTCDate(); // 当前月不等月底。
 return {from,to,isCurrent};
}
function buildMonthlyStatement(data,book,month,today,{day,isDate,add}){
 const range=monthlyStatementBounds(month,today,isDate); // 保证截止日期正确。
 const sales=new Map(data.sales.map(x=>[x.id,x])); // 只保留原销售状态，用于识别缺日期的历史取消。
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
  const raw=customer?sales.get(order.id):null;
  const partyId=typeof order.partyId==="string"&&order.partyId.trim()?order.partyId:null; // 仅使用账本已验证的主资料编号。
  const owner={id:JSON.stringify([side,partyId===null?"document":"party",partyId??order.id]),side,party:order.party||"未登记"}; // 分开标记两种键空间：自定义编号也不能碰撞。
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
function formalConfirmedFinancePeriod(book,from,to){
 const {inPeriod,dateUnconfirmed}=cashDateBuckets(book.flows,from,to);
 return {...financePeriod(book,from,to,inPeriod.map(flow=>({...flow,date:flow.occurred_on}))),dateUnconfirmed};
}
function recordFinancePayment(data,kind,id,value,method,notes="",date,token){
 return atomic(data,x=>{
  check(kind==="sale"||kind==="purchase","单据类型无效");
  const raw=String(value??"").trim();check(/^\d{1,10}(?:\.\d{1,2})?$/.test(raw),"请输入有效金额，最多两位小数");
  const fen=cents(amount(raw)),{occurred_on}=confirmedCashDate(date);
  check(fen>0&&typeof token==="string"&&token.length>=16,"金额或提交编号无效");
  check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择收付方式");
  const key=kind==="sale"?"sale_id":"purchase_id",direction=kind==="sale"?"收入":"支出",savedNotes=String(notes).slice(0,300);
  check(!x.payments.some(p=>p.receipt_token===token),"此收付已处理，请刷新核对");
  const old=x.payments.find(p=>p.manual_cash_token===token);
  if(old){check(!old.voided_at&&old[key]===id&&old.direction===direction&&cents(old.amount)===fen&&old.occurred_on===occurred_on&&old.method===method&&old.notes===savedNotes,"此收付已处理，请刷新核对");return old.id;}
  const order=financeBook(x).orders.find(o=>o.kind===kind&&o.id===id);
  check(order,"单据不存在");check(order.partyId,"往来单位未核实，请先核对原单");check(fen<=order.balance,"金额必须大于零且不能超过未结金额");
  return add(x,"payments",{[key]:id,amount:yuan(fen),direction,method,notes:savedNotes,occurred_on,manual_cash_token:token}).id;
 })
}
function independentCustomerReceipt(payment){
 if(!payment||typeof payment.sale_id!=="string"||!payment.sale_id||payment.direction!=="收入"||payment.purchase_id||payment.return_id||payment.cancel_refund)return false;
 const token=value=>typeof value==="string"&&value.length>=16;
 const later=payment.receipt_source==="customer_reconciliation"&&token(payment.receipt_token)&&!payment.manual_cash_token;
 const manual=!payment.receipt_source&&!payment.receipt_token&&token(payment.manual_cash_token);
 if(!later&&!manual)return false;
 const value=cents(payment.amount);
 if(typeof payment.amount!=="number"||!Number.isSafeInteger(value)||value<=0||yuan(value)!==payment.amount||!["微信","支付宝","现金","银行转账","其他"].includes(payment.method))return false;
 try{return confirmedCashDate(payment.occurred_on).occurred_on===payment.occurred_on;}catch{return false;}
}
function canVoidCustomerReceipt(data,payment){
 const sale=data.sales.find(row=>row.id===payment?.sale_id);
 if(!sale||!["待发货","已发货"].includes(sale.status)||!independentCustomerReceipt(payment)||payment.voided_at)return false;
 if(typeof sale.customer_id!=="string"||!sale.customer_id.trim()||!data.customers.some(row=>row.id===sale.customer_id))return false;
 const shipments=data.shipments.filter(row=>row.sale_id===sale.id);
 if(sale.status==="待发货"?shipments.length!==0:shipments.length!==1||shipments[0].status!=="已发货")return false;
 const downstream=data.returns.filter(row=>row.sale_id===sale.id);
 if(downstream.some(row=>!["已拒绝","已撤回"].includes(row.status)))return false;
 const returnedIds=new Set(downstream.map(row=>row.id));
 return !data.payments.some(row=>!row.voided_at&&((row.sale_id===sale.id&&(row.direction==="支出"||row.cancel_refund))||returnedIds.has(row.return_id)));
}
function voidCustomerReceipt(data,paymentId,reason){
 return atomic(data,draft=>{
  const payment=get(draft,"payments",paymentId),note=String(reason??"").trim();
  check(note&&note.length<=300,"请填写撤销原因");
  if(payment.voided_at&&independentCustomerReceipt(payment))return paymentId;
  check(canVoidCustomerReceipt(draft,payment),"这笔收款不能直接撤销：可能已办理退货、原单取消或不是后续登记的收款。");
  payment.voided_at=stamp();payment.void_reason=note;
  return paymentId;
 });
}
function financeTable(headers,rows){return'<div class="scroll record-list"><table><thead><tr>'+headers.map(h=>"<th>"+e(h)+"</th>").join("")+"</tr></thead><tbody>"+rows.join("")+"</tbody></table></div>"}
function financePage(){const today=fdate(new Date);financeFrom||(financeFrom=today),financeTo||(financeTo=today),root.innerHTML=head("财务对账")+'<div class="finance-tabs">'+[["daily","每日对账"],["sale","客户欠款"],["purchase","待付货款"],["flows","收付流水"],["profit","毛利统计"]].map(([k,v])=>'<button data-finance-tab="'+k+'" class="'+(financeTab===k?"":"secondary")+'">'+v+"</button>").join("")+'</div><div id="finContent"></div>',root.querySelectorAll("[data-finance-tab]").forEach(b=>b.onclick=()=>{financeTab=b.dataset.financeTab,financePage()}),financeDraw()}
function financeDraw(){var _a,_b,_c;const box=document.getElementById("finContent");if(!box)return;try{const book=financeBook(d),today=fdate(new Date),dateUI='<div class="panel finance-grid"><label>开始<input id="finFrom" type="date" value="'+e(financeFrom)+'"></label><label>结束<input id="finTo" type="date" value="'+e(financeTo)+'"></label><div class="actions" style="grid-column:1/-1;margin:0"><button data-fin-period="today">今天</button><button class="secondary" data-fin-period="month">本月</button><button class="secondary" data-fin-period="year">本年</button></div></div>',p=["sale","purchase"].includes(financeTab)?null:formalConfirmedFinancePeriod(book,financeFrom,financeTo),tableRow=o=>"<tr><td>"+e(o.party)+"</td><td>"+e(fdate(o.date).slice(5))+"</td><td>"+ff(financeAddCents(o.gross,-o.credit))+"</td><td>"+ff(o.paid)+'</td><td class="'+(o.balance!==0?"finance-alert":"finance-ok")+'">'+ff(o.balance)+"</td><td>"+btn("详情","detail:"+o.kind+":"+o.id)+(o.kind==="sale"?'<button type="button" data-formal-receipt-history="'+e(o.id)+'">收款记录</button>':"")+(o.balance>0&&o.partyId?'<button data-fin-pay="'+o.kind+":"+e(o.id)+'">'+(o.kind==="sale"?"收款":"付款")+"</button>":"")+"</td></tr>";if(financeTab==="daily"){const ar=sumFinanceCents(book.orders.filter(o=>o.kind==="sale"&&o.balance>0),o=>o.balance),ap=sumFinanceCents(book.orders.filter(o=>o.kind==="purchase"&&o.balance>0),o=>o.balance),checkpoint=(_a=d.shops[0].daily_checks)==null?void 0:_a[financeFrom],one=financeFrom===financeTo,diffIn=checkpoint?financeAddCents(cents(checkpoint.income),-p.received):null,diffOut=checkpoint?financeAddCents(cents(checkpoint.expense),-financeAddCents(p.paid,p.refund)):null;box.innerHTML=dateUI+'<div class="finance-summary">'+[["销售开单",p.sales],["取消开单",p.cancelledSales],["采购入库",p.purchases],["实际收款",p.received],["实际付供应商",p.paid],["实际退款",p.refund],["现金净流入",p.net],["累计客户未收",ar],["累计供应商未付",ap]].map(([k,v])=>financeTile(k,ff(v))).join("")+'</div><section class="panel"><h2>核对实际资金</h2><p class="meta">汇总微信、支付宝、现金、银行实际收付流水（非账户余额），分别核对收入与支出。中国时间。</p>'+(one?'<form id="finCheck"><div class="finance-grid"><label>实际收款<input name="income" type="number" inputmode="decimal" min="0" step=".01" required value="'+e((_b=checkpoint==null?void 0:checkpoint.income)!=null?_b:"")+'"></label><label>实际支出（含退款）<input name="expense" type="number" inputmode="decimal" min="0" step=".01" required value="'+e((_c=checkpoint==null?void 0:checkpoint.expense)!=null?_c:"")+'"></label><label style="grid-column:1/-1">备注<input name="note" maxlength="150" value="'+e((checkpoint==null?void 0:checkpoint.notes)||"")+'"></label></div><div class="actions"><button>保存对账</button></div></form>'+(checkpoint?'<p class="'+(diffIn===0&&diffOut===0?"finance-ok":"finance-alert")+'">'+(diffIn===0&&diffOut===0?"已核对 · 无差额":"收款差额 "+ff(diffIn)+" / 支出差额 "+ff(diffOut))+" · "+e(checkpoint.checked_at?dt(checkpoint.checked_at):"")+"</p>":'<p class="meta">尚未核对</p>'):'<p class="meta">选择同一天即可保存核对结果。</p>')+"</section><h2>当期开单明细</h2>"+financeTable(["往来单位","日期","净额","累计实收付","欠款","操作"],p.orders.map(tableRow));const f=document.getElementById("finCheck");f&&(f.onsubmit=ev=>{ev.preventDefault();const income=f.elements.income.value,expense=f.elements.expense.value,note=f.elements.note.value;act(()=>{var _a2;const current=formalConfirmedFinancePeriod(financeBook(d),financeFrom,financeTo),record={income:amount(income),expense:amount(expense),notes:String(note).slice(0,150),checked_at:stamp(),systemIncome:yuan(current.received),systemExpense:yuan(financeAddCents(current.paid,current.refund))};const shop=d.shops[0];(_a2=shop.daily_checks)!=null||(shop.daily_checks={});shop.daily_checks[financeFrom]=record;})})}else if(financeTab==="sale"||financeTab==="purchase"){const key=financeSearch.trim().toLowerCase(),rows=book.orders.filter(o=>o.kind===financeTab&&o.party.toLowerCase().includes(key)).sort((a,b)=>a.party.localeCompare(b.party,"zh-CN")||a.date.localeCompare(b.date)),parties=financeFormalPartyGroups(rows);box.innerHTML='<div class="panel"><input id="finSearch" placeholder="搜索往来单位" value="'+e(financeSearch)+'"></div><div class="finance-summary">'+financeTile("未结金额",ff(sumFinanceCents(rows.filter(o=>o.balance>0),o=>o.balance)))+financeTile("多收/多付待处理",ff(-sumFinanceCents(rows.filter(o=>o.balance<0),o=>o.balance)))+"</div><h2>往来单位汇总</h2>"+financeTable(["往来单位","应收/付","实收/付","未结"],parties.map(({label,orders:r})=>{return"<tr><td>"+e(label)+"</td><td>"+ff(sumFinanceCents(r,o=>financeAddCents(o.gross,-o.credit)))+"</td><td>"+ff(sumFinanceCents(r,o=>o.paid))+"</td><td>"+ff(sumFinanceCents(r,o=>o.balance))+"</td></tr>"}))+"<h2>单据明细</h2>"+financeTable(["往来单位","日期","净额","实收/付","余额","操作"],rows.map(tableRow));const input=document.getElementById("finSearch");input.onchange=()=>{financeSearch=input.value,financeDraw()}}else if(financeTab==="flows")box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile("收入",ff(p.received))+financeTile("支出（含退款）",ff(financeAddCents(p.paid,p.refund)))+"</div>"+financeTable(["日期","类型","单位","金额","方式","原单"],p.flows.slice().reverse().map(f=>"<tr><td>"+e(f.occurred_on)+"</td><td>"+e(f.kind)+"</td><td>"+e(f.party)+"</td><td>"+ff(f.value)+"</td><td>"+e(f.method||"未记录")+"</td><td>"+btn("详情","detail:"+(f.saleId?"sale:"+f.saleId:"purchase:"+f.purchase_id))+"</td></tr>"));else{const saleOrders=new Map(book.orders.filter(o=>o.kind==="sale").map(o=>[o.id,o])),customerLabels=new Map(financeFormalPartyGroups([...saleOrders.values()]).flatMap(g=>g.orders.map(o=>[o.id,g.label])));const groups=(key,title)=>{const map=new Map;for(const l of[...p.shipped.map(x=>({...x,m:financeAddCents(x.revenue,-x.cost),net:x.revenue})),...p.ret.map(x=>({...x,m:financeAddCents(x.cost,-x.credit),net:-x.credit}))]){const group=key(l),k=typeof group==="string"?group:group.key,label=typeof group==="string"?group:group.label,v=map.get(k)||{net:0,m:0,label};v.net=financeAddCents(v.net,l.net),v.m=financeAddCents(v.m,l.m),map.set(k,v)}return"<h2>"+title+"</h2>"+financeTable(["名称","净销售额","毛利"],[...map].map(([k,v])=>"<tr><td>"+e(v.label)+"</td><td>"+ff(v.net)+"</td><td>"+ff(v.m)+"</td></tr>"))};box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile("已发货毛利（扣退货）",ff(p.grossProfit))+financeTile("退货冲减销售",ff(p.returnCredit))+'</div><p class="meta">以实际发货确认收入和成本；已收货退货按原售价冲减，按原成本回补。未扣租金、人工及其他费用，并非净利润。</p>'+groups(l=>{const order=saleOrders.get(l.sale_id);return{key:financeFormalPartyKey(order||{kind:"sale",id:l.sale_id}),label:customerLabels.get(l.sale_id)||"往来单位未核实（"+l.sale_id+"）"}},"按客户")+groups(l=>{const v=get(d,"variants",l.variant_id),p2=get(d,"products",v.product_id);return p2.sku+" "+p2.name},"按鞋款")}for(const id of["finFrom","finTo"]){const el=document.getElementById(id);el&&(el.onchange=()=>{const a=document.getElementById("finFrom").value,b=document.getElementById("finTo").value;if(!a||!b||a>b){appAlert("请选择有效日期范围"),financeDraw();return}financeFrom=a,financeTo=b,financeDraw()})}["daily","flows"].includes(financeTab)&&p.dateUnconfirmed.length&&box.insertAdjacentHTML("beforeend",'<details class="panel"><summary>日期待核 · '+p.dateUnconfirmed.length+' 笔（不计入所选期间）</summary>'+financeTable(["类型","单位","金额","录入时间（仅供核查）"],p.dateUnconfirmed.map(f=>"<tr><td>"+e(f.kind)+"</td><td>"+e(f.party)+"</td><td>"+ff(f.value)+"</td><td>"+e(dt(f.created_at))+"</td></tr>"))+"</details>"),box.querySelectorAll("[data-fin-period]").forEach(b=>b.onclick=()=>{const k=b.dataset.finPeriod;financeTo=today,financeFrom=k==="today"?today:k==="month"?today.slice(0,7)+"-01":today.slice(0,4)+"-01-01",financeDraw()}),box.querySelectorAll("[data-formal-receipt-history]").forEach(b=>b.onclick=()=>showCustomerReceiptHistory(b.dataset.formalReceiptHistory)),box.querySelectorAll("[data-fin-pay]").forEach(b=>b.onclick=()=>financePaymentDialog(...b.dataset.finPay.split(":")))}catch(err){
 if(!(err instanceof RangeError)||err.message!=="财务汇总金额超出安全范围，请核对原单。")throw err;
 box.replaceChildren(); // Do not leave a prior period's totals or enabled actions in the cleared report.
 appAlert(err.message);
}}
function financeFormalPartyKey(order){
 return JSON.stringify([order.kind,order.partyId?"party":"order",order.partyId||order.id]);
}
function financeFormalPartyGroups(orders){
 const groups=new Map(),labels=new Map();
 for(const order of orders){
  const key=financeFormalPartyKey(order);
  if(!groups.has(key)){
   groups.set(key,{party:order.party,partyId:order.partyId,orders:[]});
   labels.set(order.party,(labels.get(order.party)||0)+1);
  }
  groups.get(key).orders.push(order);
 }
 return [...groups.values()].map(g=>({...g,label:!g.partyId?g.party+"（单据 "+g.orders[0].id+"）":labels.get(g.party)>1?g.party+"（编号 "+g.partyId+"）":g.party}));
}
function canWriteReceiptAudit(){
 if(mode==="cloud")return typeof V3Cloud.hasBackupPrecheck==="function"&&V3Cloud.hasBackupPrecheck(); // Verified current owner/session/ledger, not just page mode.
 return mode==="demo"&&typeof testOwnerGate==="function"; // Only the isolated experience owner mode, not warehouse/gate.
}
function canReadReceiptAudit(){return canWriteReceiptAudit()||mode==="preview"||mode==="local"||mode==="demo";}
function receiptAuditAmount(fen){return typeof readOnlyFinanceAmount==="function"?readOnlyFinanceAmount(fen):ff(fen);}
function showCustomerReceiptHistory(id){
 if(!canReadReceiptAudit())return;
 const sale=get(d,"sales",id);
 const payments=d.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.return_id); // 原始收款与撤销保留在本单历史。
 dlg.innerHTML='<div class="row"><h2>收款记录</h2>'+btn("关闭","close")+'</div><p>'+e(orderNumber(sale))+'</p>'+payments.map(p=>'<div class="panel"><p>'+e(p.occurred_on||"到账日待核")+' · '+receiptAuditAmount(cents(p.amount))+' 元 · '+e(p.method||"未记录")+'</p>'+(p.voided_at?'<p class="meta">已撤销 · '+e(dt(p.voided_at))+' · '+e(p.void_reason||"")+'</p>':(canWriteReceiptAudit()&&canVoidCustomerReceipt(d,p)?'<button type="button" class="secondary" data-void-receipt="'+e(p.id)+'">撤销误记</button>':""))+'</div>').join("")+(payments.length?"":'<p class="meta">这张单还没有收款记录。</p>');
 dlg.querySelectorAll("[data-void-receipt]").forEach(x=>x.onclick=()=>openVoidCustomerReceipt(id,x.dataset.voidReceipt)); // 撤销逐笔选择，不是一键清空。
 dlg.open||dlg.showModal();
}
function openVoidCustomerReceipt(saleId,paymentId){
 if(!canWriteReceiptAudit()||saving)return;
 const payment=get(d,"payments",paymentId);if(payment.sale_id!==saleId||!canVoidCustomerReceipt(d,payment)){appAlert("这笔收款当前不能直接撤销。");return;}
 dlg.innerHTML='<div class="row"><h2>撤销误记</h2>'+btn("关闭","close")+'</div><p>只有实际没收到这笔钱才撤销。原记录保留，不会退钱给客户。</p><p>原收款：'+receiptAuditAmount(cents(payment.amount))+' 元</p><form id="voidCustomerReceiptForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
 const form=dlg.querySelector("#voidCustomerReceiptForm");
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;const reason=form.elements.reason.value;return persistReceiptForm(form,()=>voidCustomerReceipt(d,paymentId,reason),()=>showCustomerReceiptHistory(saleId));};
}
async function persistReceiptForm(form,write,done){
 const button=form.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),status=form.querySelector('[role="status"]');
 if(button.disabled||!canWriteReceiptAudit())return; // 连点和回车不会保存两次。
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=message;}};
 button.disabled=true;if(close)close.disabled=true;report("正在保存…");
 try{
  if(syncPending)try{await syncPending;}catch(err){}
  if(!form.isConnected||!dlg.open||!canWriteReceiptAudit())return;
  const ok=await act(write,report,()=>{},true); // 校验最新余额，使用已有冲突保护。
  if(ok===true)done();else if(status.textContent==="正在保存…")report("保存未确认，请刷新核对后再试。");
 }catch(err){report(err?.message||"保存未确认，请稍后重试。");}
 finally{if(button.isConnected)button.disabled=false;if(close?.isConnected)close.disabled=false;}
}
function paymentMethods(){return'<label>方式<select name="method"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>'}
function recordConfirmedReturnRefund(data,id,input){
 return atomic(data,draft=>{
  const raw=String(input.value??'').trim();check(/^\d{1,10}(?:\.\d{1,2})?$/.test(raw),'请输入有效的退款金额，最多两位小数');
  const fen=cents(Number(raw)),{occurred_on:date}=confirmedCashDate(input.date),method=String(input.method??''),token=String(input.token??''),notes=String(input.notes??'').slice(0,150);
  check(fen>0&&token.length>=16,'退款金额或提交编号无效');
  check(['微信','支付宝','现金','银行转账','其他'].includes(method),'请选择退款方式');
  const previous=draft.payments.find(p=>p.refund_token===token);
  if(previous){check(!previous.voided_at&&previous.return_id===id&&previous.direction==='支出'&&cents(previous.amount)===fen&&previous.occurred_on===date&&previous.method===method&&String(previous.notes??'')===notes,'此退款已处理，请刷新核对');return previous.id;}
  const paymentId=recordReturnRefund(draft,id,yuan(fen),method,notes);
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
function wireMoneyDialog(action,returnId){const refundToken=appRandomUUID();const f=dlg.querySelector("form"),b=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),msg=f.querySelector('[role="status"]');f.onsubmit=async ev=>{if(ev.preventDefault(),b.disabled)return;const value=f.elements.value.value,method=f.elements.method.value,note=f.elements.note.value,date=f.elements.cash_date?.value??f.elements.refund_date?.value,report=text=>{msg.hidden=!1,msg.textContent=text};b.disabled=!0,close.disabled=!0,b.textContent="保存中…",report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(e2){}if(!f.isConnected||!dlg.open)return;await act(()=>action(value,method,note,date,refundToken),report,()=>{})&&(returnId?showDetail("return",returnId):dlg.close())}catch(err){report("保存状态未确认。输入未清空，请先核对流水再重试。")}finally{b.disabled=!1,close.disabled=!1,b.textContent=b.dataset.saveLabel||"保存"}},dlg.open||dlg.showModal()}
function cancelSaleDialog(id){const s=get(d,"sales",id);if(s.status!=="待发货")return;const paid=money(d.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.voided_at).reduce((n,p)=>n+Number(p.amount),0));dlg.innerHTML='<div class="row"><h2>取消销售单</h2>'+btn("关闭","close")+'</div><p>取消后释放全部预占库存，保留原单及操作记录。已通知库房的订单，请先让库房停止发货。</p><form id="cancelSaleForm">'+field("reason","取消原因","text",'required maxlength="120"')+(paid>0?'<p class="notice">已收款 '+e(fmt(paid))+'。请先实际全额退还客户；本系统不进行转账。</p>'+paymentMethods()+field("refund_date","实际退款日期","date",'required max="'+fdate(new Date())+'"')+'<label><input name="refund" type="checkbox" required> 已实际全额退款</label>':"")+'<button class="danger" type="submit">确认取消销售单</button><p role="status" class="meta"></p></form>';const f=dlg.querySelector("form");f.onsubmit=async ev=>{ev.preventDefault();if(saving)return;const reason=f.elements.reason.value,refund=!!f.elements.refund?.checked,method=f.elements.method?.value||"";if(await act(()=>cancelSaleWithConfirmedRefundDate(d,id,reason,refund,method,paid,f.elements.refund_date?.value),m=>f.querySelector("[role=status]").textContent=m,()=>{})){dlg.close();showDetail("sale",id)}};dlg.open||dlg.showModal()}
function financePaymentDialog(kind,id){const o=financeBook(d).orders.find(o2=>o2.id===id&&o2.kind===kind);!o||!o.partyId||o.balance<=0||(dlg.innerHTML='<div class="row"><h2>'+e(kind==="sale"?"登记收款":"登记付款")+"</h2>"+btn("关闭","close")+"</div><p>"+e(o.party)+" · 未结 "+ff(o.balance)+'</p><form id="finPayment">'+field("value","金额","number",'inputmode="decimal" required step=".01" min=".01" max="'+yuan(o.balance)+'" value="'+yuan(o.balance)+'"')+paymentMethods()+field("cash_date",kind==="sale"?"实际收款日期":"实际付款日期","date",'required max="'+fdate(new Date())+'"')+field("note","备注","text",'maxlength="150"')+'<button type="submit">保存</button><p class="meta" role="status" hidden></p></form>',wireMoneyDialog((value,method,note,date,token)=>recordFinancePayment(d,kind,id,value,method,note,date,token)))}
function refundDialog(id){const f=returnRefundInfo(d,id);f.canRecord&&(dlg.innerHTML='<div class="row"><h2>登记已退款</h2>'+btn("关闭","close")+"</div><p>尚未退 "+fmt(f.due)+'。实际把钱退给客户后，再记录这笔退款。</p><form id="refundPayment">'+field("value","本次实际退款（元）","number",'inputmode="decimal" required step=".01" min=".01" max="'+f.due+'" value="'+f.due+'"')+paymentMethods()+field("refund_date","实际退款日期","date",'required max="'+fdate(new Date())+'"')+field("note","备注","text",'maxlength="150"')+'<button type="submit" data-save-label="确认已退款">确认已退款</button><p class="meta" role="status" hidden></p></form>',wireMoneyDialog((value,method,note,date,token)=>recordConfirmedReturnRefund(d,id,{value,method,notes:note,date,token}),id))}
function shipmentSupplierMatcher(data){
 const source=lotSupplierLookup(data);
 return (lines,supplier)=>!supplier||lines.some(line=>String(source(line.lot_id))===supplier);
}
function navWrite(state,replace=false){navState=state;try{history[replace?"replaceState":"pushState"](state,"",location.href)}catch(err){}}
function navSnapshot(layer="",depth=0){return {shoeNav:navSession,screen,filter:typeof filter==="string"?filter:"all",shipFilter:shipFilterKey,returnFilter:returnView,layer,depth}}
function resetNavigation(){navClosePending=null;draftTouched=false;if(mode==="gate"){navSession="";navState=null;return}navSession=appRandomUUID();navWrite(navSnapshot("",0),true)}
function rememberScreen(){if(mode==="gate"||!navSession)return;if(!navState||navState.screen!==screen){draftTouched=false;navWrite(navSnapshot("",(navState?.depth||0)+1));return}if(!navState.layer&&(screen==="records"&&navState.filter!==filter||screen==="ship"&&navState.shipFilter!==shipFilterKey||screen==="return"&&navState.returnFilter!==returnView)){navWrite(navSnapshot("",navState.depth),true)}}
function mayLeaveDraft(){return !draftTouched||!["purchase","sale"].includes(screen)||appConfirm("当前单据尚未保存，返回会丢弃未保存的输入。确定返回吗？")}
function navigationDialog(view,layer){if(!view||view.dataset.navBound)return;view.dataset.navBound="1";const show=view.showModal.bind(view);view.showModal=function(){const wasOpen=view.open;show();if(!wasOpen&&mode!=="gate"&&navSession&&navState?.layer!==layer){navWrite(navSnapshot(layer,(navState?.depth||0)+1))}};view.addEventListener("close",()=>{if(mode==="gate"||view.open||navClosePending===layer||navState?.layer!==layer||history.state?.shoeNav!==navSession)return;navClosePending=layer;try{history.back()}catch(err){navClosePending=null;navWrite(navSnapshot("",Math.max(0,navState.depth-1)),true)}})}
function appBack(){const workLeave=document.getElementById("supplierWorkLeave");if(workLeave?.open&&!saving){workLeave.close();return}if(saving){appAlert("正在保存，请稍候再返回。");return}const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open){wheel.close();return}const zoom=document.getElementById("textZoom");if(zoom?.open){zoom.close();return}if(dlg.open){dlg.close();return}if(mode==="gate")return;if(navState?.depth>0&&history.state?.shoeNav===navSession){history.back();return}if(screen!=="home")route("home")}
function validData(x){return!!x&&TABLES.every(t=>Array.isArray(x[t]))}
function blankData(){const x=empty();x.shops.push({id:SHOP,name:"我的档口",environment:"production"});return x}
function lockUI(on){saving=on,root.inert=on,nav.inert=on,document.getElementById("account").disabled=on}
function act(fn,feedback,afterSave,renderAfter=true){const report=feedback||(message=>appAlert(message));if(mode!=="demo"&&V3Cloud.loginDeadline()&&Date.now()>=V3Cloud.loginDeadline()){checkLoginDeadline();return}if(saving||!d){feedback&&report("另一项保存尚未结束，请稍后再试");return}if(syncing){report("正在读取数据库，请稍后再点保存");return}if(cloudBlocked){report("正在重新连接数据库，请稍后再试"),syncCloud(!0);return}let old;const store=mode==="demo"?V3Demo:V3Cloud;try{old=appCloneData(d),fn()}catch(err){old&&(d=old),report(err.message);return}if(mode==="preview"){afterSave&&afterSave();if(renderAfter)render();return Promise.resolve(!0)}return lockUI(!0),document.getElementById("cloudStatus").textContent="正在保存…",store.save(d).then(()=>(document.getElementById("cloudStatus").textContent=mode==="demo"?"公开体验 · 已保存":"已保存至云端",afterSave&&afterSave(),renderAfter&&render(),!0),err=>(d=old,cloudBlocked=!0,document.getElementById("cloudStatus").textContent="保存未确认，正在自动恢复",feedback?report("保存未确认："+(err.message||"连接异常")+"。输入已保留，请核对后重试。"):appAlert(err.message+"。未确认的操作不会显示为成功，系统会自动重新读取，请核对。"),afterSave||render(),!1)).finally(()=>{lockUI(!1),cloudBlocked&&syncCloud(!0)})}
function startWork(next,data){if(!validData(data))throw Error("云端资料格式不正确");mode=next,d=hydrateOrderNumbers(data),stockQuery=emptyStockQuery(),pendingRefresh=!1,screen="home",cloudBlocked=!1,resetNavigation(),document.getElementById("account").textContent=next==="preview"?"退出预览":"退出",document.getElementById("account").hidden=!1,nav.hidden=!1,document.getElementById("cloudStatus").textContent=next==="cloud"?"云端已连接":next==="preview"?"临时试用 · 退出不保留":"公开体验 · 仅限虚构资料",render()}
function passkeyFriendlyError(err){if(err?.name==="NotAllowedError"||err?.name==="AbortError")return "通行密钥验证取消或未完成。也可以用密码登录。";if(err?.name==="InvalidStateError")return "这台设备可能已开通过通行密钥，请试试用它登录。";return err?.message||"暂时无法使用通行密钥。"}
function showPasskeySetup(visible){const b=document.getElementById("passkeySetup");if(!b)return;b.hidden=!(visible&&V3Cloud.canUsePasskeys());b.onclick=openPasskeySetup}
function openPasskeySetup(){if(saving||!V3Cloud.canUsePasskeys())return;dlg.innerHTML='<div class="row"><h2>开通通行密钥</h2>'+btn("关闭","close")+'</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。</p><button id="createPasskey" type="button">开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';const b=dlg.querySelector("#createPasskey"),status=dlg.querySelector("#passkeySetupStatus");b.onclick=async()=>{b.disabled=true;status.textContent="请在手机上确认…";try{await V3Cloud.enrollPasskey();if(!status.isConnected)return;status.textContent="已开通。下次可以用通行密钥登录。";b.hidden=true}catch(err){if(status.isConnected)status.textContent=passkeyFriendlyError(err)}finally{b.disabled=false}};dlg.open||dlg.showModal()}
function cancelLoginDeadlineTimer(){clearTimeout(loginDeadlineTimer);const note=document.getElementById("loginDeadlineNote");if(note)note.hidden=true}
function checkLoginDeadline(){cancelLoginDeadlineTimer();const deadline=V3Cloud.loginDeadline();if(!deadline)return;const remaining=deadline-Date.now();const note=document.getElementById("loginDeadlineNote");if(remaining<=0){if(saving||syncing){loginDeadlineTimer=setTimeout(checkLoginDeadline,250);return}V3Cloud.expireLogin();if(dlg.open)dlg.close();const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open)wheel.close();authGate();const status=document.getElementById("authMsg");if(status)status.textContent="本次登录已满 1 小时，请重新登录。";return}if(remaining<=120000&&note){note.hidden=false;note.textContent="登录即将到期，请先保存正在填写的单据。"}loginDeadlineTimer=setTimeout(checkLoginDeadline,Math.max(1,remaining>120000?remaining-120000:remaining))}
