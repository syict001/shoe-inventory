'use strict';
const TABLES=['shops','shop_members','products','variants','suppliers','customers','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox'];
const SHOP='demo-shop';
const shoeCategories=['女鞋','男鞋'];
const BOX_WOMEN=[36,37,38,39,40], BOX_MEN=[40,41,42,43,44], BOX_MAX=99;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const stamp=()=>new Date().toISOString();
function beijingClock(value){return new Date(new Date(value).getTime()+8*60*60*1000)}
function beijingDateKey(value){const t=beijingClock(value);return Number.isFinite(+t)?t.toISOString().slice(0,10):''}
function orderPrefix(type,when){
 const day=beijingDateKey(when);
 return day?type+'-'+day.slice(2).replace(/-/g,'')+'-':'';
}
function indexOrderNumbers(rows){
 const high=new Map();
 for(const {doc_no} of rows){
  const match=typeof doc_no==='string'&&doc_no.match(/^((?:JH|XS|FH)-[0-9]{6}-)([0-9]+)$/);
  if(match&&Number.isSafeInteger(Number(match[2])))high.set(match[1],Math.max(high.get(match[1])||0,Number(match[2])));
 }
 return high;
}
function takeOrderNumber(high,prefix){
 const next=(high.get(prefix)||0)+1;
 check(Number.isSafeInteger(next),'当天单号已达上限');
 high.set(prefix,next);
 return prefix+String(next).padStart(3,'0');
}
function fillOrderNumbers(rows,type){
 const high=indexOrderNumbers(rows),when=row=>type==='FH'?(row.shipped_at||row.created_at):row.created_at;
 const previous=rows.filter(row=>!row.doc_no&&beijingDateKey(when(row)))
  .sort((a,b)=>new Date(when(a))-new Date(when(b))||String(a.id).localeCompare(String(b.id),'en'));
 for(const row of previous)row.doc_no=takeOrderNumber(high,orderPrefix(type,when(row)));
 return high;
}
function hydrateOrderNumbers(data){
 fillOrderNumbers(data.purchases,'JH');
 fillOrderNumbers(data.sales,'XS');
 fillOrderNumbers(data.shipments,'FH');
 return data;
}
function addOrder(d,table,type,values,when=stamp()){
 const high=fillOrderNumbers(d[table],type);
 return add(d,table,{...values,created_at:when,doc_no:takeOrderNumber(high,orderPrefix(type,when))});
}
const money=n=>Math.round(Number(n)*100)/100;
function check(x,m){if(!x)throw Error(m)}
function qty(n){n=Number(n);check(Number.isSafeInteger(n)&&n>0&&n<=1000000,'数量必须为正整数');return n}
function amount(n){n=Number(n);check(Number.isFinite(n)&&n>=0&&n<=1e9,'金额不正确');return money(n)}
function word(v){v=String(v??'').trim();check(v&&v.length<=120,'请填写名称或编号（最多120字）');return v}
function add(d,t,v){const x={id:uid(),shop_id:SHOP,created_at:stamp(),...v};d[t].push(x);return x}
function get(d,t,id){const v=d[t].find(x=>x.id===id);check(v,'关联记录不存在');return v}
function atomic(d,work){const copy=structuredClone(d);const result=work(copy);for(const t of TABLES)d[t]=copy[t];return result}
function empty(){return Object.fromEntries(TABLES.map(t=>[t,[]]))}
function party(d,t,name){name=word(name);return d[t].find(x=>x.name===name)||add(d,t,{name,contact:'',notes:''})}
function variant(d,r){let p=d.products.find(x=>x.sku===word(r.sku));if(!p)p=add(d,'products',{sku:word(r.sku),name:word(r.name)});if(r.category){check(shoeCategories.includes(r.category),'请选择女鞋或男鞋');check(!shoeCategories.includes(p.category)||p.category===r.category,'同款已有分类，请到库存详情修改');p.category=r.category}if(r.brand){const brand=word(r.brand);check(brand.length<=40,'品牌最多 40 字');check(!p.brand||p.brand.toLowerCase()===brand.toLowerCase(),'同款已有品牌，请到库存详情修改');p.brand=p.brand||brand}const color=word(r.color),size=word(r.size);return d.variants.find(x=>x.product_id===p.id&&x.color===color&&x.size===size)||add(d,'variants',{product_id:p.id,color,size})}
function label(d,v){const p=get(d,'products',v.product_id);return p.sku+' · '+p.name+' · '+v.color+' / '+v.size}
function lotBalance(d,lot){return d.inventory_movements.filter(x=>x.lot_id===lot).reduce((s,x)=>s+x.qty_delta,0)}
function reservation(d,lot){return d.sale_lines.filter(l=>l.lot_id===lot&&get(d,'sales',l.sale_id).status==='待发货').reduce((s,x)=>s+x.qty,0)}
function lots(d){return d.inventory_movements.filter(x=>x.qty_delta>0).map(x=>({...x,physical:lotBalance(d,x.lot_id),reserved:reservation(d,x.lot_id),available:lotBalance(d,x.lot_id)-reservation(d,x.lot_id)}))}
function inventory(d){return d.variants.map(v=>{const rows=lots(d).filter(l=>l.variant_id===v.id);return {...v,physical:rows.reduce((n,l)=>n+l.physical,0),reserved:rows.reduce((n,l)=>n+l.reserved,0),available:rows.reduce((n,l)=>n+l.available,0),discounted:rows.filter(l=>l.condition==='折价').reduce((n,l)=>n+l.available,0)}})}
function purchase(d,{supplier,lines,memo='',paid=0,presets=[]}){return atomic(d,x=>{rememberBoxPresets(x,presets);check(lines.length>0,'请添加进货明细');const p=party(x,'suppliers',supplier),head=addOrder(x,'purchases','JH',{supplier_id:p.id,notes:String(memo).slice(0,300)});let total=0;for(const r of lines){const v=variant(x,r),q=qty(r.qty),cost=amount(r.cost);const l=add(x,'purchase_lines',{purchase_id:head.id,variant_id:v.id,qty:q,unit_cost:cost,...(r.box_no?{box_no:r.box_no,box_title:r.box_title}:{})});total+=q*cost;add(x,'inventory_movements',{lot_id:l.id,variant_id:v.id,purchase_line_id:l.id,qty_delta:q,unit_cost:cost,condition:'正品'})}paid=amount(paid);check(paid<=money(total),'付款不能超过采购金额');if(paid)add(x,'payments',{purchase_id:head.id,amount:paid,direction:'支出'});return head.id})}
function lotSupplierLookup(data){
 const index=items=>new Map(items.map(x=>[x.id,x]));
 const purchases=index(data.purchases), purchaseLines=index(data.purchase_lines);
 const returnLines=index(data.return_lines), shipmentLines=index(data.shipment_lines), saleLines=index(data.sale_lines);
 const origins=new Map(data.inventory_movements.filter(x=>x.qty_delta>0).map(x=>[x.lot_id,x])),cache=new Map();
 return initial=>{
  let current=initial,supplier='';const visited=new Set();
  while(current&&!visited.has(current)){
   if(cache.has(current)){supplier=cache.get(current);break}
   visited.add(current);const origin=origins.get(current);
   if(!origin)break;
   if(origin.purchase_line_id){supplier=purchases.get(purchaseLines.get(origin.purchase_line_id)?.purchase_id)?.supplier_id||'';break}
   const shipment=shipmentLines.get(returnLines.get(origin.return_line_id)?.shipment_line_id);
   current=saleLines.get(shipment?.sale_line_id)?.lot_id;
  }
  for(const id of visited)cache.set(id,supplier);
  return supplier;
 };
}
function sale(d,{customer,lines,memo='',paid=0,delivery,collection=''}){return atomic(d,x=>{check(lines.length>0,'请添加销售明细');const c=party(x,'customers',customer),head=addOrder(x,'sales','XS',{customer_id:c.id,status:'待发货',notes:String(memo).slice(0,300),...deliveryInfo(delivery||c)});if(delivery?.save_default)Object.assign(c,deliveryInfo(delivery));let total=0;const supplierOf=lines.some(r=>r.supplier_id)?lotSupplierLookup(x):null;
for(const r of lines){const q=qty(r.qty),price=amount(r.price),condition=r.condition||'正品',supplier=r.supplier_id?get(x,'suppliers',r.supplier_id):null,eligible=lots(x).filter(l=>l.variant_id===r.variant_id&&l.available>0&&l.condition===condition&&(!supplier||supplierOf(l.lot_id)===supplier.id));if(r.lot_id)eligible.splice(0,eligible.length,...eligible.filter(l=>l.lot_id===r.lot_id));check(eligible.reduce((n,l)=>n+l.available,0)>=q,supplier?supplier.name+'的可用库存不足':'可用库存不足');let left=q;for(const l of eligible){const take=Math.min(left,l.available);if(take){add(x,'sale_lines',{sale_id:head.id,variant_id:l.variant_id,lot_id:l.lot_id,qty:take,unit_price:price,unit_cost:l.unit_cost,condition:l.condition});left-=take}if(!left)break}total+=q*price}
paid=amount(paid);check(paid<=money(total),'收款不能超过销售金额');if(collection){check(['full','partial','none'].includes(collection),'请选择收款情况');check(collection==='full'?paid===money(total):collection==='none'?paid===0:paid>0&&paid<money(total),'实收金额和收款情况不一致')}if(paid)add(x,'payments',{sale_id:head.id,amount:paid,direction:'收入'});return head.id})}
const PHONE_HINT='手机号须为 11 位，座机请填写区号；国际号码以 + 开头。';
function checkedPhone(value){
 const input=String(value??'').trim().replace(/[０-９]/g,ch=>String(ch.charCodeAt(0)-65296)).replace(/＋/g,'+').replace(/[－–—]/g,'-').replace(/（/g,'(').replace(/）/g,')');
 if(!input)return '';
 check(input.length<=35&&/^\+?[0-9\s()-]+$/.test(input),PHONE_HINT);
 const number=input.replace(/[\s()-]/g,'');
 const mainland=n=>/^1[3-9]\d{9}$/.test(n)||/^0[1-9]\d{8,10}$/.test(n);
 let valid;
 if(number.startsWith('+86')){
  const local=number.slice(3);
  valid=mainland(local)||(!/^1[3-9]/.test(local)&&/^[1-9]\d{8,10}$/.test(local)&&mainland('0'+local));
 }else valid=number.startsWith('+')?/^\+[1-9]\d{7,14}$/.test(number):mainland(number);
 check(valid,PHONE_HINT);
 return input;
}
function deliveryInfo(v={}){return {recipient:String(v.recipient||'').trim().slice(0,120),phone:checkedPhone(v.phone),delivery_address:String(v.delivery_address||'').trim().slice(0,500)}}
function saveParty(d,table,id,info){return atomic(d,x=>{check(['customers','suppliers'].includes(table),'往来单位类型不正确');const name=word(info.name);check(!x[table].some(p=>p.name===name&&p.id!==id),'名称已存在，请选择已有资料');const values={name,contact:String(info.contact||'').trim().slice(0,120),phone:checkedPhone(info.phone),notes:String(info.notes||'').trim().slice(0,300)};if(table==='customers')Object.assign(values,deliveryInfo(info));else values.address=String(info.address||'').trim().slice(0,500);if(id){Object.assign(get(x,table,id),values);return id}return add(x,table,values).id})}
function saveCustomer(d,id,info){return atomic(d,x=>{const c=get(x,'customers',id);Object.assign(c,deliveryInfo(info));return id})}
function setDelivery(d,id,info){return atomic(d,x=>{const s=get(x,'sales',id);check(s.status==='待发货'&&!s.warehouse_notified_at,'已通知库房，不能直接修改收货地址');Object.assign(s,deliveryInfo(info));if(info.save_default)Object.assign(get(x,'customers',s.customer_id),deliveryInfo(info));return id})}
function notifyWarehouse(d,id){return atomic(d,x=>{const s=get(x,'sales',id);check(s.status==='待发货'&&!s.warehouse_notified_at,'此单已通知或已发货');check(s.delivery_address?.trim(),'请先填写收货地址');s.warehouse_notified_at=stamp();add(x,'notification_outbox',{sale_id:id,event_type:'warehouse_request',idempotency_key:'warehouse:'+id,status:'pending',attempts:0});return id})}
function saleState(s){return s.status==='待发货'&&!s.warehouse_notified_at?'待通知库房':s.status}
function ship(d,id){return atomic(d,x=>{const s=get(x,'sales',id);check(s.status==='待发货','此单已发货或取消');check(s.warehouse_notified_at&&s.delivery_address,'必须先通知库房并确认收货地址');const shippedAt=stamp(),sh=addOrder(x,'shipments','FH',{sale_id:id,status:'已发货',shipped_at:shippedAt},shippedAt);for(const l of x.sale_lines.filter(v=>v.sale_id===id)){check(lotBalance(x,l.lot_id)>=l.qty,'实际库存不足');const sl=add(x,'shipment_lines',{shipment_id:sh.id,sale_line_id:l.id,qty:l.qty});add(x,'inventory_movements',{lot_id:l.lot_id,variant_id:l.variant_id,shipment_line_id:sl.id,qty_delta:-l.qty,unit_cost:l.unit_cost,condition:l.condition})}s.status='已发货';return sh.id})}
function returned(d,slid){return d.return_lines.filter(l=>l.shipment_line_id===slid&&get(d,'returns',l.return_id).status!=='已拒绝').reduce((n,l)=>n+l.qty,0)}
function requestReturn(d,{shipment_line_id,quantity,reason,refund,resale_price}){return atomic(d,x=>{const sl=get(x,'shipment_lines',shipment_line_id),s=get(x,'sale_lines',sl.sale_line_id),q=qty(quantity),r=amount(refund),price=amount(resale_price);check(returned(x,sl.id)+q<=sl.qty,'超过可退数量');check(r<=q*s.unit_price,'退款不能超过原销售金额');const collected=x.payments.filter(p=>p.sale_id===s.sale_id&&p.direction==='收入').reduce((n,p)=>n+p.amount,0);const pendingRefund=x.return_lines.filter(l=>{const h=get(x,'returns',l.return_id);return h.sale_id===s.sale_id&&h.status!=='已拒绝'}).reduce((n,l)=>n+l.refund_amount,0);check(r<=money(Math.max(0,collected-pendingRefund)),'退款不能超过原单实际已收减已申请退款金额');const head=add(x,'returns',{sale_id:s.sale_id,status:'待收货审核',reason:word(reason)});add(x,'return_lines',{return_id:head.id,shipment_line_id:sl.id,qty:q,refund_amount:r,resale_price:price});return head.id})}
function decide(d,id,approve){return atomic(d,x=>{const r=get(x,'returns',id);check(r.status==='待收货审核','此退货已处理');if(!approve){r.status='已拒绝';return id}for(const l of x.return_lines.filter(l=>l.return_id===id)){const sl=get(x,'shipment_lines',l.shipment_line_id),s=get(x,'sale_lines',sl.sale_line_id);add(x,'inventory_movements',{lot_id:l.id,variant_id:s.variant_id,return_line_id:l.id,qty_delta:l.qty,condition:'折价',unit_cost:s.unit_cost,resale_price:l.resale_price})}r.status='已收货';r.approved_at=stamp();return id})}
function returnRefundInfo(data,id){
 const r=get(data,'returns',id),request=money(data.return_lines.filter(l=>l.return_id===id).reduce((n,l)=>n+Number(l.refund_amount||0),0));
 const paid=money(data.payments.filter(p=>p.return_id===id&&p.direction==='支出').reduce((n,p)=>n+Number(p.amount||0),0));
 const due=Math.max(0,money(request-paid));
 const status=r.status==='已拒绝'?'已拒绝':request===0?'无需退款':r.status!=='已收货'?'收货后再退款':due===0?'已登记退款':paid>0?'已退一部分':'待退款';
 return {request,paid,due,status,canRecord:r.status==='已收货'&&due>0};
}
function recordReturnRefund(data,id,value,method,notes=''){
 return atomic(data,x=>{
  const r=get(x,'returns',id),refund=returnRefundInfo(x,id),refundAmount=amount(value);
  check(refund.canRecord,'此退货未收货、无需退款或已退完');
  check(refundAmount>0&&refundAmount<=refund.due,'退款必须大于零且不能超过尚未退的金额');
  const returnedIds=new Set(x.returns.filter(y=>y.sale_id===r.sale_id).map(y=>y.id));
  const net=money(x.payments.reduce((n,p)=>n+(p.sale_id===r.sale_id&&p.direction==='收入'?Number(p.amount):returnedIds.has(p.return_id)&&p.direction==='支出'?-Number(p.amount):0),0));
  check(refundAmount<=net,'实退不能超过这张销售单尚未退回的实收金额');
  return add(x,'payments',{return_id:id,amount:refundAmount,direction:'支出',method:word(method),notes:String(notes).slice(0,150)}).id;
 });
}
function short(id){return String(id).slice(0,8).toUpperCase()}
function orderNumber(row){return row.doc_no||short(row.id)}
function orderLookupText(row){return [row.id,orderNumber(row),short(row.id)].join(' ')}
function shipmentText(d,id){
 const s=get(d,'sales',id),c=get(d,'customers',s.customer_id),source=lotSupplierLookup(d);
 const names=new Map(d.suppliers.map(x=>[x.id,x.name])),groups=new Map();
 let total=0;
 for(const l of d.sale_lines){
  if(l.sale_id!==id)continue;
  const supplier=source(l.lot_id),key=JSON.stringify([l.variant_id,l.condition,supplier,supplier?'':l.lot_id]);
  if(!groups.has(key))groups.set(key,{variant:l.variant_id,condition:l.condition,supplier,qty:0});
  groups.get(key).qty+=l.qty;
  total+=l.qty;
 }
 const items=[...groups.values()].map(l=>'型号：'+label(d,get(d,'variants',l.variant))+' × '+l.qty+' 双（'+l.condition+(names.has(l.supplier)?' · '+names.get(l.supplier):'')+'）');
 return ['【仓库配货单】','单号：'+orderNumber(s),'客户：'+c.name,'收货人：'+(s.recipient||c.name),'电话：'+(s.phone||'未填写'),'地址：'+(s.delivery_address||'未填写'),...items,'合计：'+total+' 双',s.notes?'备注：'+s.notes:''].filter(Boolean).join('\n');
}
function seed(){const d=empty();d.shops.push({id:SHOP,name:'演示档口',environment:'demo'});purchase(d,{supplier:'示例供货商',lines:[{sku:'BL101',name:'轻便跑鞋',color:'黑色',size:'40',qty:100,cost:55},{sku:'BL101',name:'轻便跑鞋',color:'黑色',size:'41',qty:80,cost:55},{sku:'BL102',name:'休闲板鞋',color:'白色',size:'39',qty:60,cost:48}],paid:0});sale(d,{customer:'示例客户',lines:[{variant_id:d.variants[0].id,qty:12,price:89}],paid:0,memo:'示例配货单'});return d}
if(typeof module!=='undefined')module.exports={TABLES,empty,seed,purchase,sale,ship,requestReturn,decide,returnRefundInfo,recordReturnRefund,inventory,lots,returned,shipmentText,checkedPhone,saveCustomer,setDelivery,notifyWarehouse,saleState,saveParty,boxOptions,expandPurchaseBoxes,boxBalances,lotSupplierLookup};

'use strict';
// V3 independent owner-only encrypted cloud storage. No service key in the client.
const V3Cloud=(()=>{
 const API='https://pswtuqtasfkthpahyudq.supabase.co',PUBLIC='sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S',TABLE='/rest/v1/inventory_v3_vault';
 let session=null,key=null,salt=null,revision=0,ready=false;
 const enc=new TextEncoder(),dec=new TextDecoder();
 const b64=bytes=>{let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''))};
 const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const rand=n=>crypto.getRandomValues(new Uint8Array(n));
 async function derive(pass,s){const raw=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 async function seal(value,k,s){const iv=rand(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(value)));return {version:1,salt:b64(s),iv:b64(iv),cipher:b64(new Uint8Array(cipher))}}
 async function open(payload,k){if(payload.version!==1)throw Error('不支持的加密格式');return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(payload.iv)},k,unb64(payload.cipher))))}
 function apiError(status,v){const c=v?.error_code||v?.code||'';if(c==='invalid_credentials')return '邮箱或登录密码不正确';if(c==='email_not_confirmed')return '请先验证邮箱';if(status===429)return '请求过于频繁，请稍后重试';return v?.msg||v?.message||v?.error_description||'请求失败 ('+status+')'}
 async function req(path,method='GET',body,bearer=session?.access_token){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);try{const r=await fetch(API+path,{method,headers:{apikey:PUBLIC,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{}),...(path.startsWith(TABLE)&&method!=='GET'?{Prefer:'return=representation'}:{})},signal:ctl.signal,cache:'no-store',...(body===undefined?{}:{body:JSON.stringify(body)})}),raw=await r.text();let v=null;try{v=raw?JSON.parse(raw):null}catch{throw Error('服务器响应异常')}if(!r.ok)throw Error(apiError(r.status,v));return v}finally{clearTimeout(timer)}}
 function setSession(v){if(!v?.access_token||!v?.user?.id)throw Error('登录响应异常');session={...v,expires_at:Date.now()/1000+Number(v.expires_in||3600)}}
 async function signIn(email,password){clear();setSession(await req('/auth/v1/token?grant_type=password','POST',{email,password},''));return session.user}
 async function signUp(email,password){const redirect='https://syict001.github.io/shoe-inventory/v3/';await req('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),'POST',{email,password},'');}
 async function refresh(){if(!session)throw Error('请先登录');if(session.expires_at<Date.now()/1000+60){const v=await req('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},'');setSession(v)}}
 const path=()=>TABLE+'?user_id=eq.'+encodeURIComponent(session.user.id);
 async function read(){await refresh();const rows=await req(path()+'&select=payload,revision,write_id');if(!Array.isArray(rows)||rows.length>1)throw Error('云端数据异常');return rows[0]||null}
 async function status(){return !!(await read())}
 async function unlock(pass,confirmPass,initial){if(pass.length<12)throw Error('数据加密密码至少12位');const row=await read();if(row){const s=unb64(row.payload.salt),k=await derive(pass,s);let data;try{data=await open(row.payload,k)}catch{throw Error('数据加密密码错误，无法解密')};key=k;salt=s;revision=row.revision;ready=true;return data}
 if(pass!==confirmPass)throw Error('首次使用请确认加密密码');salt=rand(16);key=await derive(pass,salt);revision=0;ready=true;try{await save(initial);return initial}catch(e){ready=false;key=null;salt=null;throw e}}
 async function save(data){if(!ready||!key)throw Error('未解锁云端数据');await refresh();const payload=await seal(data,key,salt),write_id=crypto.randomUUID();if(JSON.stringify(payload).length>8000000)throw Error('云端容量达到上限，请减少附件照片');const next={payload,revision:revision+1,write_id,updated_at:new Date().toISOString()};let rows;
 try{rows=revision===0?await req(TABLE,'POST',{user_id:session.user.id,...next}):await req(path()+'&revision=eq.'+revision,'PATCH',next)}catch(err){try{const remote=await read();if(remote?.write_id===write_id){revision=remote.revision;return}if(remote&&remote.revision!==revision)throw Error('其他设备已更新，系统将自动更新，请重试');}catch(e){if(e.message.includes('其他设备'))throw e;throw Error('保存结果无法确认，系统将自动更新');}throw Error('保存未成功：'+err.message)}
 if(rows?.length!==1)throw Error('其他设备已更新，系统将自动更新，请重试');revision=rows[0].revision;}
 async function sync(onlyChanges=false){if(!ready)throw Error('未解锁');if(onlyChanges){await refresh();const rows=await req(path()+'&select=revision');if(rows?.length===1&&rows[0].revision===revision)return null;}const row=await read();if(!row)throw Error('云端资料不存在');if(onlyChanges&&row.revision===revision)return null;const data=await open(row.payload,key);revision=row.revision;return data}
 function clear(){session=null;key=null;salt=null;ready=false;revision=0}
 async function logout(){try{if(session)await req('/auth/v1/logout','POST')}finally{clear()}}
 async function visitList(device,limit=200){await refresh();return req('/rest/v1/rpc/inventory_v3_visit_list','POST',{p_device:device,p_limit:limit})}
 async function visitBind(code,device){await refresh();return req('/rest/v1/rpc/inventory_v3_visit_bind','POST',{p_code:code,p_device:device})}
 return {signIn,signUp,status,unlock,save,sync,logout,clear,visitList,visitBind};
})();

'use strict';
// Only the public, synthetic demo workspace. Never pass account state here.
const V3Demo=(()=>{
 const API='https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/';
 const PUBLIC='sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S';
 let revision=null;
 async function rpc(name,body){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);
  try{
   const r=await fetch(API+name,{method:'POST',headers:{apikey:PUBLIC,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:ctl.signal});
   if(!r.ok)throw Error(r.status===429?'访问太频繁，请稍后再试':'体验数据库暂时无法连接（'+r.status+'）');
   return await r.json();
  }finally{clearTimeout(timer)}
 }
 function accept(row){
  if(!Number.isSafeInteger(row?.revision)||row.revision<1||!row.payload||!TABLES.every(t=>Array.isArray(row.payload[t])))throw Error('体验云端资料格式异常');
  revision=row.revision;
  return row.payload;
 }
 async function sync(onlyChanges=false){
  const row=await rpc('inventory_v3_demo_read',{p_revision:onlyChanges?revision:null});
  if(row?.revision===revision&&onlyChanges&&row.payload===undefined)return null;
  return accept(row);
 }
 async function save(data){
  if(revision===null)throw Error('请先连接体验数据库');
  const current=revision,writeId=crypto.randomUUID();
  if(new TextEncoder().encode(JSON.stringify(data)).length>3000000)throw Error('体验空间不足，请减少样例图片');
  let result;
  try{result=await rpc('inventory_v3_demo_write',{p_expected:current,p_write_id:writeId,p_payload:data})}
  catch(err){
   // If the server wrote successfully but the response was lost, do not duplicate the change.
   try{const row=await rpc('inventory_v3_demo_read',{p_revision:null});if(row?.write_id===writeId){accept(row);return}}catch{}
   throw err;
  }
  if(result?.status==='conflict')throw Error('其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作');
  if(result?.status==='rate')throw Error('体验区保存太频繁，请稍后再试');
  if(result?.status!=='saved'||result.revision!==current+1)throw Error('体验保存未成功');
  revision=result.revision;
 }
 function clear(){revision=null}
 return {sync,save,clear};
})();

'use strict';
// Amounts use integer cents; cash movement is distinct from order value and gross profit.
const cents=n=>Math.round(Number(n)*100);
const yuan=n=>n/100;
const sumC=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const fdate=value=>{const t=new Date(value);return Number.isNaN(+t)?'':new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(t)};
function financeBook(data){
 const returns=data.returns.filter(r=>r.status==='已收货').flatMap(r=>data.return_lines.filter(l=>l.return_id===r.id).map(l=>{
  const sl=get(data,'shipment_lines',l.shipment_line_id),s=get(data,'sale_lines',sl.sale_line_id);
  const movement=data.inventory_movements.find(m=>m.return_line_id===l.id&&m.qty_delta>0);
  return {sale_id:r.sale_id,date:movement?.created_at||r.created_at,credit:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost),variant_id:s.variant_id};
 }));
 const flows=data.payments.map(p=>{
  const r=p.return_id?get(data,'returns',p.return_id):null, saleId=p.sale_id||r?.sale_id;
  const doc=saleId?get(data,'sales',saleId):p.purchase_id?get(data,'purchases',p.purchase_id):null;
  return {...p,saleId,party:doc?get(data,saleId?'customers':'suppliers',saleId?doc.customer_id:doc.supplier_id).name:'未关联',value:cents(p.amount),kind:p.return_id?'退款':p.direction==='收入'?'收款':'付款'};
 });
 const orders=[...data.sales.map(s=>{
  const lines=data.sale_lines.filter(l=>l.sale_id===s.id),gross=sumC(lines,l=>l.qty*cents(l.unit_price)),credit=sumC(returns.filter(r=>r.sale_id===s.id),r=>r.credit),paid=sumC(flows.filter(p=>p.saleId===s.id),p=>p.kind==='退款'?-p.value:p.value);
  return {id:s.id,kind:'sale',party:get(data,'customers',s.customer_id).name,date:s.created_at,gross,credit,paid,balance:gross-credit-paid};
 }),...data.purchases.map(p=>{
  const gross=sumC(data.purchase_lines.filter(l=>l.purchase_id===p.id),l=>l.qty*cents(l.unit_cost)),paid=sumC(flows.filter(x=>x.purchase_id===p.id),x=>x.value);
  return {id:p.id,kind:'purchase',party:get(data,'suppliers',p.supplier_id).name,date:p.created_at,gross,credit:0,paid,balance:gross-paid};
 })];
 const shipped=data.shipments.flatMap(sh=>data.shipment_lines.filter(l=>l.shipment_id===sh.id).map(l=>{
  const s=get(data,'sale_lines',l.sale_line_id);return {sale_id:s.sale_id,variant_id:s.variant_id,date:sh.shipped_at||sh.created_at,revenue:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost)};
 }));
 return {orders,flows,returns,shipped};
}
function financePeriod(book,from,to){
 const inside=x=>fdate(x.date||x.created_at)>=from&&fdate(x.date||x.created_at)<=to;
 const flows=book.flows.filter(inside),orders=book.orders.filter(inside),ret=book.returns.filter(inside),shipped=book.shipped.filter(inside);
 const received=sumC(flows.filter(p=>p.kind==='收款'),p=>p.value),paid=sumC(flows.filter(p=>p.kind==='付款'),p=>p.value),refund=sumC(flows.filter(p=>p.kind==='退款'),p=>p.value);
 return {received,paid,refund,net:received-paid-refund,sales:sumC(orders.filter(o=>o.kind==='sale'),o=>o.gross),purchases:sumC(orders.filter(o=>o.kind==='purchase'),o=>o.gross),returnCredit:sumC(ret,r=>r.credit),grossProfit:sumC(shipped,x=>x.revenue-x.cost)-sumC(ret,x=>x.credit-x.cost),flows,orders,shipped,ret};
}
function recordFinancePayment(data,kind,id,value,method,notes=''){
 return atomic(data,x=>{
  const o=financeBook(x).orders.find(y=>y.kind===kind&&y.id===id);check(o,'单据不存在');
  const v=cents(amount(value));check(v>0&&v<=o.balance,'金额必须大于零且不能超过未结金额');
  const methodText=word(method);return add(x,'payments',{[kind==='sale'?'sale_id':'purchase_id']:id,amount:yuan(v),direction:kind==='sale'?'收入':'支出',method:methodText,notes:String(notes).slice(0,300)}).id;
 });
}
let financeTab='daily', financeFrom='',financeTo='',financeSearch='';
const ff=n=>fmt(yuan(n)), financeTile=(k,v)=>'<div class="tile"><span>'+e(k)+'</span><strong>'+e(v)+'</strong></div>';
function financeTable(headers,rows){return '<div class="scroll record-list"><table><thead><tr>'+headers.map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'}
function financePage(){
 const today=fdate(new Date());if(!financeFrom)financeFrom=today;if(!financeTo)financeTo=today;
 root.innerHTML=head('财务对账')+'<div class="finance-tabs">'+[['daily','每日对账'],['sale','客户应收'],['purchase','供应商应付'],['flows','收付流水'],['profit','毛利统计']].map(([k,v])=>'<button data-finance-tab="'+k+'" class="'+(financeTab===k?'':'secondary')+'">'+v+'</button>').join('')+'</div><div id="finContent"></div>';
 root.querySelectorAll('[data-finance-tab]').forEach(b=>b.onclick=()=>{financeTab=b.dataset.financeTab;financePage()});financeDraw();
}
function financeDraw(){
 const box=document.getElementById('finContent'),book=financeBook(d),today=fdate(new Date()),dateUI='<div class="panel finance-grid"><label>开始<input id="finFrom" type="date" value="'+e(financeFrom)+'"></label><label>结束<input id="finTo" type="date" value="'+e(financeTo)+'"></label><div class="actions" style="grid-column:1/-1;margin:0"><button data-fin-period="today">今天</button><button class="secondary" data-fin-period="month">本月</button><button class="secondary" data-fin-period="year">本年</button></div></div>';
 const p=financePeriod(book,financeFrom,financeTo),ar=sumC(book.orders.filter(o=>o.kind==='sale'&&o.balance>0),o=>o.balance),ap=sumC(book.orders.filter(o=>o.kind==='purchase'&&o.balance>0),o=>o.balance),tableRow=o=>'<tr><td>'+e(o.party)+'</td><td>'+e(fdate(o.date).slice(5))+'</td><td>'+ff(o.gross-o.credit)+'</td><td>'+ff(o.paid)+'</td><td class="'+(o.balance!==0?'finance-alert':'finance-ok')+'">'+ff(o.balance)+'</td><td>'+btn('详情','detail:'+o.kind+':'+o.id)+(o.balance>0?'<button data-fin-pay="'+o.kind+':'+e(o.id)+'">'+(o.kind==='sale'?'收款':'付款')+'</button>':'')+'</td></tr>';
 if(financeTab==='daily'){
  const checkpoint=d.shops[0].daily_checks?.[financeFrom],one=financeFrom===financeTo;
  const diffIn=checkpoint?cents(checkpoint.income)-p.received:null,diffOut=checkpoint?cents(checkpoint.expense)-p.paid-p.refund:null;
  box.innerHTML=dateUI+'<div class="finance-summary">'+[['销售开单',p.sales],['采购入库',p.purchases],['实际收款',p.received],['实际付供应商',p.paid],['实际退款',p.refund],['现金净流入',p.net],['累计客户未收',ar],['累计供应商未付',ap]].map(([k,v])=>financeTile(k,ff(v))).join('')+'</div><section class="panel"><h2>核对实际资金</h2><p class="meta">汇总微信、支付宝、现金、银行实际收付流水（非账户余额），分别核对收入与支出。中国时间。</p>'+(one?'<form id="finCheck"><div class="finance-grid"><label>实际收款<input name="income" type="number" min="0" step=".01" required value="'+e(checkpoint?.income??'')+'"></label><label>实际支出（含退款）<input name="expense" type="number" min="0" step=".01" required value="'+e(checkpoint?.expense??'')+'"></label><label style="grid-column:1/-1">备注<input name="note" maxlength="150" value="'+e(checkpoint?.notes||'')+'"></label></div><div class="actions"><button>保存对账</button></div></form>'+(checkpoint?'<p class="'+(diffIn===0&&diffOut===0?'finance-ok':'finance-alert')+'">'+(diffIn===0&&diffOut===0?'已核对 · 无差额':'收款差额 '+ff(diffIn)+' / 支出差额 '+ff(diffOut))+' · '+e(checkpoint.checked_at?dt(checkpoint.checked_at):'')+'</p>':'<p class="meta">尚未核对</p>'):'<p class="meta">选择同一天即可保存核对结果。</p>')+'</section><h2>当期开单明细</h2>'+financeTable(['往来单位','日期','净额','累计实收付','欠款','操作'],p.orders.map(tableRow));
  const f=document.getElementById('finCheck');if(f)f.onsubmit=ev=>{ev.preventDefault();const income=f.elements.income.value,expense=f.elements.expense.value,note=f.elements.note.value;act(()=>{const shop=d.shops[0];shop.daily_checks??={};const current=financePeriod(financeBook(d),financeFrom,financeTo);shop.daily_checks[financeFrom]={income:amount(income),expense:amount(expense),notes:String(note).slice(0,150),checked_at:stamp(),systemIncome:yuan(current.received),systemExpense:yuan(current.paid+current.refund)}})};
 }else if(financeTab==='sale'||financeTab==='purchase'){
  const key=financeSearch.trim().toLowerCase(),rows=book.orders.filter(o=>o.kind===financeTab&&o.party.toLowerCase().includes(key)).sort((a,b)=>a.party.localeCompare(b.party,'zh-CN')||a.date.localeCompare(b.date));
  const parties=[...new Set(rows.map(o=>o.party))];
  box.innerHTML='<div class="panel"><input id="finSearch" placeholder="搜索往来单位" value="'+e(financeSearch)+'"></div><div class="finance-summary">'+financeTile('未结金额',ff(sumC(rows.filter(o=>o.balance>0),o=>o.balance)))+financeTile('多收/多付待处理',ff(-sumC(rows.filter(o=>o.balance<0),o=>o.balance)))+'</div><h2>往来单位汇总</h2>'+financeTable(['往来单位','应收/付','实收/付','未结'],parties.map(n=>{const r=rows.filter(o=>o.party===n);return '<tr><td>'+e(n)+'</td><td>'+ff(sumC(r,o=>o.gross-o.credit))+'</td><td>'+ff(sumC(r,o=>o.paid))+'</td><td>'+ff(sumC(r,o=>o.balance))+'</td></tr>'}))+'<h2>单据明细</h2>'+financeTable(['往来单位','日期','净额','实收/付','余额','操作'],rows.map(tableRow));
  const input=document.getElementById('finSearch');input.onchange=()=>{financeSearch=input.value;financeDraw()};
 }else if(financeTab==='flows'){
  box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile('收入',ff(p.received))+financeTile('支出（含退款）',ff(p.paid+p.refund))+'</div>'+financeTable(['日期','类型','单位','金额','方式','原单'],p.flows.slice().reverse().map(f=>'<tr><td>'+e(fdate(f.created_at))+'</td><td>'+e(f.kind)+'</td><td>'+e(f.party)+'</td><td>'+ff(f.value)+'</td><td>'+e(f.method||'未记录')+'</td><td>'+btn('详情','detail:'+(f.saleId?'sale:'+f.saleId:'purchase:'+f.purchase_id))+'</td></tr>'));
 }else{
  const groups=(key,title)=>{const map=new Map();for(const l of [...p.shipped.map(x=>({...x,m:x.revenue-x.cost,net:x.revenue})),...p.ret.map(x=>({...x,m:-x.credit+x.cost,net:-x.credit}))]){const k=key(l),v=map.get(k)||{net:0,m:0};v.net+=l.net;v.m+=l.m;map.set(k,v)}return '<h2>'+title+'</h2>'+financeTable(['名称','净销售额','毛利'],[...map].map(([k,v])=>'<tr><td>'+e(k)+'</td><td>'+ff(v.net)+'</td><td>'+ff(v.m)+'</td></tr>'))};
  box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile('已发货毛利（扣退货）',ff(p.grossProfit))+financeTile('退货冲减销售',ff(p.returnCredit))+'</div><p class="meta">以实际发货确认收入和成本；已收货退货按原售价冲减，按原成本回补。未扣租金、人工及其他费用，并非净利润。</p>'+groups(l=>get(d,'customers',get(d,'sales',l.sale_id).customer_id).name,'按客户')+groups(l=>{const v=get(d,'variants',l.variant_id),p=get(d,'products',v.product_id);return p.sku+' '+p.name},'按鞋款');
 }
 for(const id of ['finFrom','finTo']){const el=document.getElementById(id);if(el)el.onchange=()=>{const a=document.getElementById('finFrom').value,b=document.getElementById('finTo').value;if(!a||!b||a>b){alert('请选择有效日期范围');financeDraw();return}financeFrom=a;financeTo=b;financeDraw()}}
 box.querySelectorAll('[data-fin-period]').forEach(b=>b.onclick=()=>{const k=b.dataset.finPeriod;financeTo=today;financeFrom=k==='today'?today:k==='month'?today.slice(0,7)+'-01':today.slice(0,4)+'-01-01';financeDraw()});
 box.querySelectorAll('[data-fin-pay]').forEach(b=>b.onclick=()=>financePaymentDialog(...b.dataset.finPay.split(':')));
}
function paymentMethods(){
 return '<label>方式<select name="method"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>';
}
function wireMoneyDialog(action,returnId){
 const f=dlg.querySelector('form'),b=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),msg=f.querySelector('[role="status"]');
 f.onsubmit=async ev=>{
  ev.preventDefault();if(b.disabled)return;const value=f.elements.value.value,method=f.elements.method.value,note=f.elements.note.value;
  const report=text=>{msg.hidden=false;msg.textContent=text};
  b.disabled=true;close.disabled=true;b.textContent='保存中…';report('正在保存到数据库…');
  try{
   if(syncPending){try{await syncPending}catch{}}
   if(!f.isConnected||!dlg.open)return;
   if(await act(()=>action(value,method,note),report,()=>{})){
    if(returnId)showDetail('return',returnId);
    else dlg.close();
   }
  }catch(err){report('保存状态未确认。输入未清空，请先核对流水再重试。')}
  finally{b.disabled=false;close.disabled=false;b.textContent=b.dataset.saveLabel||'保存'}
 };
 if(!dlg.open)dlg.showModal();
}
function financePaymentDialog(kind,id){
 const o=financeBook(d).orders.find(o=>o.id===id&&o.kind===kind);if(!o||o.balance<=0)return;
 dlg.innerHTML='<div class="row"><h2>'+e(kind==='sale'?'登记收款':'登记付款')+'</h2>'+btn('关闭','close')+'</div><p>'+e(o.party)+' · 未结 '+ff(o.balance)+'</p><form id="finPayment">'+field('value','金额','number','required step=".01" min=".01" max="'+yuan(o.balance)+'" value="'+yuan(o.balance)+'"')+paymentMethods()+field('note','备注','text','maxlength="150"')+'<button type="submit">保存</button><p class="meta" role="status" hidden></p></form>';
 wireMoneyDialog((value,method,note)=>recordFinancePayment(d,kind,id,value,method,note));
}
function refundDialog(id){
 const f=returnRefundInfo(d,id);if(!f.canRecord)return;
 dlg.innerHTML='<div class="row"><h2>登记已退款</h2>'+btn('关闭','close')+'</div><p>尚未退 '+fmt(f.due)+'。实际把钱退给客户后，再记录这笔退款。</p><form id="refundPayment">'+field('value','本次实际退款（元）','number','required step=".01" min=".01" max="'+f.due+'" value="'+f.due+'"')+paymentMethods()+field('note','备注','text','maxlength="150"')+'<button type="submit" data-save-label="确认已退款">确认已退款</button><p class="meta" role="status" hidden></p></form>';
 wireMoneyDialog((value,method,note)=>recordReturnRefund(d,id,value,method,note),id);
}

'use strict';
const root=document.getElementById('app'),nav=document.getElementById('nav'),dlg=document.getElementById('detail');
let d, screen='home', mode='gate', saving=false, cloudBlocked=false;
function validData(x){return !!x&&TABLES.every(t=>Array.isArray(x[t]))}
function blankData(){const x=empty();x.shops.push({id:SHOP,name:'我的档口',environment:'production'});return x}
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>'¥'+money(n).toFixed(2);
const dt=x=>new Date(x).toLocaleString('zh-CN',{hour12:false});
const titles={home:'工作台',purchase:'进货入库',sale:'销售开单',ship:'库房发货',stock:'库存查询',return:'退货管理',records:'业务记录'};
const items=[['home','⌂','首页'],['purchase','↓','进货'],['sale','＋','销售'],['ship','⇢','发货'],['stock','▤','库存'],['return','↶','退货'],['finance','¥','对账']];
const btn=(label,action,cls='secondary')=>'<button type="button" class="'+cls+'" data-action="'+e(action)+'">'+e(label)+'</button>';
function lockUI(on){saving=on;root.inert=on;nav.inert=on;document.getElementById('account').disabled=on;}
function act(fn,feedback,afterSave){
 const report=feedback||((message)=>alert(message));
 if(saving||!d){if(feedback)report('另一项保存尚未结束，请稍后再试');return}
 if(syncing){report('正在读取数据库，请稍后再点保存');return}
 if(cloudBlocked){report('正在重新连接数据库，请稍后再试');syncCloud(true);return}
 let old;
 const store=mode==='demo'?V3Demo:V3Cloud;
 try{old=structuredClone(d);fn()}catch(err){if(old)d=old;report(err.message);return}
 lockUI(true);document.getElementById('cloudStatus').textContent='正在保存…';
 return store.save(d).then(()=>{
  document.getElementById('cloudStatus').textContent=mode==='demo'?'公开体验 · 已保存':'已保存至云端';if(afterSave)afterSave();render();
  return true;
 },err=>{
  d=old;cloudBlocked=true;
  document.getElementById('cloudStatus').textContent='保存未确认，正在自动恢复';
  if(feedback)report('保存未确认：'+(err.message||'连接异常')+'。输入已保留，请核对后重试。');
  else alert(err.message+'。未确认的操作不会显示为成功，系统会自动重新读取，请核对。');
  if(!afterSave)render();return false;
 }).finally(()=>{lockUI(false);if(cloudBlocked)syncCloud(true)})
}
function startWork(next,data){if(!validData(data))throw Error('云端资料格式不正确');mode=next;d=hydrateOrderNumbers(data);stockQuery=emptyStockQuery();pendingRefresh=false;screen='home';cloudBlocked=false;document.getElementById('account').hidden=false;nav.hidden=false;document.getElementById('cloudStatus').textContent=next==='cloud'?'云端已连接':'公开体验 · 仅限虚构资料';render()}
function authGate(){V3Visit.hide();mode='gate';d=null;nav.hidden=true;document.getElementById('account').hidden=true;document.getElementById('cloudStatus').textContent='';V3Demo.clear();root.innerHTML='<section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><form id="loginForm"><label>邮箱<input name="email" type="email" required autocomplete="email"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="register">注册账号</button></div></form><p class="meta" id="authMsg" role="status"></p><button type="button" class="secondary" id="demoEntry">免注册共享体验</button><p class="meta">体验区数据所有访客均可看到。只填虚构资料，不要上传真实客户、手机号、地址或单据。</p></section>';const f=document.getElementById('loginForm'),msg=document.getElementById('authMsg');const busy=async(fn)=>{f.querySelectorAll('button,input').forEach(x=>x.disabled=true);const demo=document.getElementById('demoEntry');demo.disabled=true;msg.textContent='正在连接…';try{await fn()}catch(e){msg.textContent=e.message}finally{f.querySelectorAll('button,input').forEach(x=>x.disabled=false);demo.disabled=false}};f.onsubmit=ev=>{ev.preventDefault();busy(async()=>{await V3Cloud.signIn(f.elements.email.value.trim(),f.elements.password.value);const exists=await V3Cloud.status();unlockGate(exists)})};document.getElementById('register').onclick=()=>registerGate(f.elements.email.value);document.getElementById('demoEntry').onclick=()=>V3Visit.enterDemo(()=>busy(async()=>{V3Cloud.clear();startWork('demo',await V3Demo.sync())}))}
function registerGate(email){root.innerHTML='<section class="panel auth-panel"><h1>注册账号</h1><form id="signupForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="'+e(email)+'"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';const f=document.getElementById('signupForm'),msg=document.getElementById('signupMsg'),back=document.getElementById('backLogin');back.onclick=authGate;f.onsubmit=async ev=>{ev.preventDefault();if(f.elements.password.value!==f.elements.confirmPassword.value){msg.textContent='两次密码不一致';return}ev.submitter.disabled=true;back.disabled=true;try{await V3Cloud.signUp(f.elements.email.value.trim(),f.elements.password.value);msg.textContent='已提交注册，请查收验证邮件。验证后返回 V3 登录。'}catch(e){msg.textContent=e.message}finally{ev.submitter.disabled=false;back.disabled=false}}}
function unlockGate(exists){root.innerHTML='<section class="panel auth-panel"><h1>解锁云端资料</h1><p class="meta">'+(exists?'请输入之前设置的加密密码。':'首次使用新版，请设置独立数据加密密码，忘记后无法恢复。')+'</p><form id="unlockForm"><label>数据加密密码<input name="pass" type="password" minlength="12" required autocomplete="off"></label>'+(!exists?'<label>确认数据加密密码<input name="confirmPass" type="password" minlength="12" required autocomplete="off"></label>':'')+'<button type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';const f=document.getElementById('unlockForm'),msg=document.getElementById('unlockMsg');f.onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter;b.disabled=true;document.getElementById('backAuth').disabled=true;msg.textContent='正在读取并解密…';try{const data=await V3Cloud.unlock(f.elements.pass.value,f.elements.confirmPass?.value||'',blankData());startWork('cloud',data)}catch(e){msg.textContent=e.message}finally{b.disabled=false;document.getElementById('backAuth')?.removeAttribute('disabled')}};document.getElementById('backAuth').onclick=()=>{V3Cloud.clear();authGate()};V3Visit.offer()}
let syncing=false, syncPending=null, pendingRefresh=false;
let stockQuery=emptyStockQuery();
async function syncCloud(quiet=true){
 if(mode==='gate'||saving||syncing||document.hidden)return;
 syncing=true;const activeMode=mode,store=mode==='demo'?V3Demo:V3Cloud;
 try{
  // Do not change the store's revision while a save is underway.
  syncPending=store.sync(!cloudBlocked);const x=await syncPending;
  if(mode!==activeMode)return;
  if(x!==null){if(!validData(x))throw Error('云端格式异常');d=hydrateOrderNumbers(x);pendingRefresh=true;if(screen==='sale')document.getElementById('entry')?.refreshDraftStock?.();}
  cloudBlocked=false;
  document.getElementById('cloudStatus').textContent=mode==='demo'?'共享体验 · 自动更新':'云端 · 自动更新';
  // Keep input forms and open dialogs intact; writes check the current database revision.
  const editing=dlg.open||['purchase','sale'].includes(screen)||root.contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName);
  if(pendingRefresh&&!editing){pendingRefresh=false;refreshView();}
 }catch(err){if(mode===activeMode){cloudBlocked=true;document.getElementById('cloudStatus').textContent='连接异常 · 自动重试'}}
 finally{syncPending=null;syncing=false;}
}
function refreshView(){
 if(screen==='finance'){financePage();return;}
 const keys=[...root.querySelectorAll('input[id],select[id]')].filter(x=>x.type!=='file').map(x=>[x.id,x.value]);
 const y=window.scrollY;render();
 for(const [id,value] of keys){const el=document.getElementById(id);if(el){el.value=value;el.dispatchEvent(new Event('change'));if(el.tagName==='INPUT')el.dispatchEvent(new Event('input'));}}
 window.scrollTo(0,y);
}
setInterval(()=>syncCloud(true),5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncCloud(true)});
window.addEventListener('online',()=>syncCloud(true));
dlg.addEventListener('close',()=>syncCloud(true));
document.getElementById('account').onclick=async()=>{if(saving||syncing)return;if(mode==='cloud'){if(cloudBlocked&&!confirm('此次操作尚未确认保存，退出前建议同步。仍要退出？'))return;try{await V3Cloud.logout()}catch{V3Cloud.clear()}}authGate()};
window.addEventListener('beforeunload',ev=>{if(saving){ev.preventDefault();ev.returnValue=''}});

function head(t,extra=''){return '<div class="top"><h1>'+e(t)+'</h1>'+extra+'</div>'}
function field(name,label,type='text',extra=''){return '<label>'+e(label)+'<input name="'+e(name)+'" type="'+type+'" '+extra+'></label>'}
function card(title,status,sub,actions){return '<article class="record"><div class="row"><h3>'+e(title)+'</h3>'+(status?'<span class="status '+(status.startsWith('待')?'pending':'')+'">'+e(status)+'</span>':'')+'</div><p class="meta">'+e(sub)+'</p><div class="actions">'+actions+'</div></article>'}
function route(s){if(s==='return'&&screen!=='return'){returnView='pending';returnPageNo=1}screen=s;render();window.scrollTo(0,0);syncCloud(true)}
function render(){nav.innerHTML=items.map(([k,i,t])=>'<button data-go="'+k+'" class="'+(screen===k?'active':'')+'"><span>'+i+'</span>'+t+'</button>').join('');if(screen==='home'){home();if(mode==='cloud')V3Visit.offer();}else if(screen==='purchase')entry(true);else if(screen==='sale')entry(false);else if(screen==='ship')shipping();else if(screen==='stock')stock();else if(screen==='stockboxes')stockBoxes();else if(screen==='return')returnPage();else if(screen==='finance')financePage();else if(screen==='customers'||screen==='suppliers')partiesPage(screen);else records()}
function home(){const all=inventory(d),pending=d.sales.filter(s=>s.status==='待发货').length,rr=d.returns.filter(s=>s.status==='待收货审核').length;root.innerHTML=head('工作台',btn('业务记录','records') +btn('财务对账','finance') +(mode==='cloud'?'<span id="visitPrivateEntry"></span>':'') )+'<div class="notice">'+(mode==='cloud'?'账号加密云存储 · 同一账号跨设备同步':'公开共享体验 · 所有访客可见 · 请只录入虚构资料')+'</div><div class="actions" style="margin:0 0 12px">'+btn('客户管理','customers')+btn('供货商管理','suppliers')+'</div><div class="tiles">'+[['可用库存',all.reduce((s,v)=>s+v.available,0)+' 双'],['待发货',pending+' 单'],['待审核退货',rr+' 单']].map(([l,v])=>'<div class="tile"><span>'+l+'</span><strong>'+v+'</strong></div>').join('')+'</div><h2>日常业务</h2><div class="shortcuts">'+[['purchase','↓','进货入库','按型号、颜色、尺码'],['sale','＋','销售开单','选型号、确认数量'],['ship','⇢','库房发货','配货并确认出库'],['stock','▤','库存查询','可用、锁定、折价库存'],['return','↶','退货管理','审核、收货、折价再售'],['records','≡','业务记录','查询与详情追踪']].map(([k,i,t,desc])=>'<button class="shortcut" data-go="'+k+'"><i>'+i+'</i><b>'+t+'</b><small>'+desc+'</small></button>').join('')+'</div><h2>待发货订单</h2>'+saleCards(d.sales.filter(s=>s.status==='待发货').slice(-3).reverse())}
function boxOptions(data){
 const presets=data.shops[0]?.box_presets;
 return [{title:'女鞋 · 20 双标准箱',category:'女鞋',sizes:BOX_WOMEN,counts:[3,4,5,5,3]},{title:'女鞋 · 自配',category:'女鞋',sizes:BOX_WOMEN,counts:[]},{title:'男鞋 · 自配',category:'男鞋',sizes:BOX_MEN,counts:[]}].concat(Array.isArray(presets)?presets.filter(p=>p&&typeof p.title==='string'&&p.title.trim()&&p.title.length<=24&&validRun(p.sizes,p.counts)).slice(0,30):[]);
}
function validRun(sizes,counts){return Array.isArray(sizes)&&sizes.length===5&&[BOX_WOMEN,BOX_MEN].some(range=>range.every((n,i)=>n===sizes[i]))&&Array.isArray(counts)&&counts.length===5&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999)&&counts.some(n=>n>0)}
function sizeRun(sizes,counts){
 check(validRun(sizes,counts),'请至少填一个尺码的双数（每码 0–999 双）');
 return sizes.map((size,i)=>({size:String(size),qty:counts[i]})).filter(row=>row.qty);
}
function expandPurchaseBoxes(groups){
 const lines=[],presets=[];let boxNo=0;
 for(const row of groups){
  if(!row.box){lines.push(row);continue}
  const {sizes,counts,boxes,title,presetName}=row.box;
  check(Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX,'每组箱数须为 1–99');
  const run=sizeRun(sizes,counts), boxTitle=word(title);
  if(presetName)presets.push({title:word(presetName),sizes,counts,...(shoeCategories.includes(row.category)?{category:row.category}:{})});
  for(let i=0;i<boxes;i++){
   boxNo++;
   for(const item of run)lines.push({sku:row.sku,name:row.name,color:row.color,cost:row.cost,category:row.category,brand:row.brand,...item,box_no:boxNo,box_title:boxTitle});
  }
 }
 check(boxNo<=BOX_MAX,'一张进货单最多登记 99 箱，请分单入库');
 return {lines,presets};
}
function rememberBoxPresets(data,presets){
 if(!presets.length)return;
 const shop=data.shops[0],saved=Array.isArray(shop.box_presets)?shop.box_presets.slice():[];
 for(const p of presets){
  const prev=saved.find(x=>x.title===p.title);
  if(prev){check(JSON.stringify([prev.sizes,prev.counts])===JSON.stringify([p.sizes,p.counts]),'箱型名称已存在，请换一个名称');continue}
  check(saved.length<30,'已保存 30 个箱型，请取消保存新箱型');
  saved.push(p);
 }
 shop.box_presets=saved;
}
function boxQty(counts){return counts.reduce((n,c)=>n+(Number(c)||0),0)}
function boxShort(sizes,counts){return sizes.map((n,i)=>n+'码×'+(Number(counts[i])||0)).join(' · ')}
function boxLine(){
 return '<div class="formline" data-box-row><div class="row"><h3>整箱进货</h3>'+btn('移除','remove')+'</div><div class="fields">'+field('sku','型号','text','required')+field('name','鞋名','text','required')+field('color','颜色','text','required')+shoeCategoryField('')+brandEditField()+field('cost','每双进价','number','min="0" step=".01" required')+'</div><div class="box-pick-line">'+btn('选择箱型 / 箱数','box-pick')+'<div class="meta" data-box-brief>还没选箱型</div></div></div>';
}
function boxWheel(host,values,valueOf,picked,onPick){
 const rowHeight=40;
 host.innerHTML=values.map((v,i)=>'<button type="button" class="box-wheel-option" data-index="'+i+'" aria-pressed="false">'+e(valueOf(v))+'</button>').join('');
 const options=[...host.children];
 let index=-1;
 function choose(i,snap){
  i=Math.max(0,Math.min(values.length-1,i));
  if(snap)host.scrollTop=i*rowHeight;
  if(i===index)return;
  if(index>=0)options[index].setAttribute('aria-pressed','false');
  index=i;options[i].setAttribute('aria-pressed','true');onPick(i);
 }
 host.addEventListener('scroll',()=>choose(Math.round(host.scrollTop/rowHeight),false),{passive:true});
 host.addEventListener('click',ev=>{const option=ev.target.closest('[data-index]');if(option)choose(Number(option.dataset.index),true)});
 host.addEventListener('keydown',ev=>{if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();choose(index+(ev.key==='ArrowDown'?1:-1),true);options[index].focus({preventScroll:true})}});
 choose(picked,true);
}
function boxSizeQuantityWheel(host,picked,onPick){
 const rowHeight=33,max=999;
 const track=document.createElement('div');track.className='box-qty-track';
 track.style.height=(max+3)*rowHeight+'px';
 const cells=Array.from({length:11},()=>{const el=document.createElement('span');el.className='box-qty-option';el.setAttribute('aria-hidden','true');track.appendChild(el);return el});
 host.appendChild(track);
 const clamp=n=>Math.max(0,Math.min(max,n));
 let index=-1,timer;
 function choose(n,snap=false){
  const next=clamp(n);
  if(next!==index){
   index=next;host.setAttribute('aria-valuenow',String(index));
   cells.forEach((el,i)=>{
    const value=index+i-5;el.hidden=value<0||value>max;if(el.hidden)return;
    el.dataset.wheelValue=String(value);el.textContent=String(value);el.style.top=(value+1)*rowHeight+'px';
    el.classList.toggle('selected',value===index);
   });
   onPick(index);
  }
  if(snap&&host.scrollTop!==index*rowHeight)host.scrollTop=index*rowHeight;
 }
 host.addEventListener('scroll',()=>{
  choose(Math.round(host.scrollTop/rowHeight));clearTimeout(timer);
  timer=setTimeout(()=>{if(host.isConnected)choose(Math.round(host.scrollTop/rowHeight),true)},140);
 },{passive:true});
 host.addEventListener('click',ev=>{const option=ev.target.closest('[data-wheel-value]');if(option)choose(Number(option.dataset.wheelValue),true)});
 host.addEventListener('keydown',ev=>{
  const steps={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10};
  if(Object.prototype.hasOwnProperty.call(steps,ev.key)){ev.preventDefault();choose(index+steps[ev.key],true)}
  if(ev.key==='Home'||ev.key==='End'){ev.preventDefault();choose(ev.key==='Home'?0:max,true)}
 });
 choose(picked,true);
}
function openBoxPicker(row,calc){
 const options=boxOptions(d),prev=row.boxChoice;
 let index=prev?.option||0,boxes=prev?.boxes||1,counts=prev?prev.counts.slice():[],editing=false;
 const numbers=Array.from({length:BOX_MAX},(_,i)=>i+1);
 dlg.classList.add('box-sheet');
 dlg.addEventListener('close',()=>dlg.classList.remove('box-sheet'),{once:true});
 dlg.innerHTML='<div class="row"><h2>选箱型和箱数</h2>'+btn('取消','close')+'</div><p class="box-preview" data-box-preview aria-live="polite"></p><div class="box-wheel-labels"><span>箱型</span><span>箱数</span></div><div class="box-wheels"><div class="box-wheel" data-box-type aria-label="箱型"></div><div class="box-wheel" data-box-count aria-label="箱数"></div></div><div data-box-fields></div><div class="box-picker-foot"><button type="button" class="secondary" data-box-adjust>调整配码</button><button type="button" data-box-confirm>确定</button></div><p class="meta" data-box-error role="status"></p>';
 const preview=dlg.querySelector('[data-box-preview]'),fields=dlg.querySelector('[data-box-fields]'),error=dlg.querySelector('[data-box-error]');
 function update(){const total=boxQty(counts);preview.textContent=total?'每箱 '+total+' 双 × '+boxes+' 箱 = '+total*boxes+' 双｜'+boxShort(options[index].sizes,counts):'尺码 '+options[index].sizes[0]+'–'+options[index].sizes[4]+'，请滚动选择每码双数';error.textContent=''}
 function drawFields(preset=''){
  fields.innerHTML=editing?'<div class="box-size-grid">'+options[index].sizes.map((size,i)=>'<div class="box-size-column"><span aria-hidden="true">'+e(size+'码')+'</span><div class="box-size-dial"><div class="box-qty-wheel" data-box-size="'+i+'" role="spinbutton" tabindex="0" aria-label="'+e(size+'码双数')+'" aria-valuemin="0" aria-valuemax="999"></div></div></div>').join('')+'</div>'+field('boxPreset','保存为新箱型（选填）','text','maxlength="24" placeholder="例如：男鞋 24 双箱" value="'+e(preset)+'"'):'';
  dlg.querySelector('[data-box-adjust]').hidden=editing;
  if(editing)fields.querySelectorAll('[data-box-size]').forEach((host,i)=>boxSizeQuantityWheel(host,counts[i]||0,n=>{counts[i]=n;update()}));
 }
 dlg.querySelector('[data-box-adjust]').onclick=()=>{editing=true;drawFields()};
 dlg.querySelector('[data-box-confirm]').onclick=()=>{
  const chosen=options[index],presetName=fields.querySelector('[name=boxPreset]')?.value.trim()||'';
  try{
   sizeRun(chosen.sizes,counts);
   if(presetName){check(!boxOptions(d).slice(0,3).some(p=>p.title===presetName),'这个名称属于内置箱型，请另起名称');check(presetName.length<=24,'箱型名称最多 24 字')}
   const category=row.querySelector('[name=category]');
   if(category&&!category.dataset.manual)category.value=shoeCategories.includes(chosen.category)?chosen.category:'';
   row.boxChoice={option:index,boxes,sizes:chosen.sizes,counts:counts.slice(),title:presetName||chosen.title,presetName};
   row.querySelector('[data-box-brief]').textContent=boxes+' 箱 · '+boxQty(counts)*boxes+' 双｜'+boxShort(chosen.sizes,counts);
   dlg.close();calc();
  }catch(err){error.textContent=err.message}
 };
 if(!dlg.open)dlg.showModal();
 boxWheel(dlg.querySelector('[data-box-type]'),options,o=>o.title,index,i=>{
  const restored=prev&&i===prev.option&&i===index;
  index=i;counts=restored?prev.counts.slice():options[i].sizes.map((_,j)=>options[i].counts[j]||0);
  editing=!!(restored&&prev.presetName)||!boxQty(counts);
  drawFields(restored?prev.presetName:'');update();
 });
 boxWheel(dlg.querySelector('[data-box-count]'),numbers,n=>n+' 箱',boxes-1,i=>{boxes=i+1;update()});
}
function boxBalances(data,purchaseId){
 const byBox=new Map(),variants=new Map(data.variants.map(v=>[v.id,v]));
 const movements=new Map(),held=new Map(),pending=new Set(data.sales.filter(s=>s.status==='待发货').map(s=>s.id));
 for(const m of data.inventory_movements)movements.set(m.lot_id,(movements.get(m.lot_id)||0)+m.qty_delta);
 for(const l of data.sale_lines)if(pending.has(l.sale_id))held.set(l.lot_id,(held.get(l.lot_id)||0)+l.qty);
 for(const l of data.purchase_lines){
  if(!l.box_no||(purchaseId&&l.purchase_id!==purchaseId))continue;
  const key=l.purchase_id+':'+l.box_no,v=variants.get(l.variant_id);if(!v)continue;
  if(!byBox.has(key))byBox.set(key,{doc:l.purchase_id,no:l.box_no,title:l.box_title,variant:v,sizes:[],physical:0,available:0});
  const box=byBox.get(key),physical=movements.get(l.id)||0,available=physical-(held.get(l.id)||0);
  box.sizes.push({size:v.size,physical,available});box.physical+=physical;box.available+=available;
 }
 return [...byBox.values()];
}
function boxCard(box,includeDoc=false){
 const v=box.variant,p=get(d,'products',v.product_id);
 return '<div class="record box-record"><div class="row"><b>'+e(orderNumber(get(d,'purchases',box.doc))+' · 第 '+box.no+' 箱')+'</b><small>实物 '+box.physical+' · 可用 '+box.available+' 双</small></div><p>'+e(p.sku+' · '+p.name+' · '+v.color+' · '+box.title)+'</p><div class="meta">'+e(box.sizes.map(s=>s.size+'码×'+s.physical).join(' · '))+'</div>'+(includeDoc?btn('采购详情','detail:purchase:'+box.doc):'')+'</div>';
}
function emptyStockQuery(){return {category:'',supplier:'',color:'',size:'',term:'',boxTerm:''}}
function stockBySupplier(data,supplier=''){
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 const stock=new Map(), source=supplier?lotSupplierLookup(data):null, pending=new Set(data.sales.filter(s=>s.status==='待发货').map(s=>s.id));
 function row(id){
  const v=variants.get(id);if(!v)return null;
  if(!stock.has(id))stock.set(id,{...v,physical:0,reserved:0,available:0,discounted:0});
  return stock.get(id);
 }
 if(!supplier)for(const v of data.variants)row(v.id);
 for(const m of data.inventory_movements){
  if(source&&source(m.lot_id)!==supplier)continue;
  const a=row(m.variant_id);if(!a)continue;
  a.physical+=m.qty_delta;a.available+=m.qty_delta;
  if(m.condition==='折价')a.discounted+=m.qty_delta;
 }
 for(const l of data.sale_lines){
  if(!pending.has(l.sale_id)||(source&&source(l.lot_id)!==supplier))continue;
  const a=row(l.variant_id);if(!a)continue;
  a.reserved+=l.qty;a.available-=l.qty;
  if(l.condition==='折价')a.discounted-=l.qty;
 }
 return [...stock.values()];
}
function stockCategoryMatches(v){
 const actual=get(d,'products',v.product_id).category;return !stockQuery.category||(stockQuery.category==='unknown'?!shoeCategories.includes(actual):actual===stockQuery.category);
}
function stockFilterPanel(box){
 const name=box?'boxTerm':'term',id=box?'boxSearch':'search';
 const placeholder=box?'单号、型号、鞋名、颜色或箱号':'型号、鞋名、颜色或尺码';
 return '<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row"><input id="'+id+'" aria-label="库存关键词" placeholder="'+placeholder+'" value="'+e(stockQuery[name])+'"><button type="button" class="secondary" data-stock-clear>清除筛选</button></div><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label>供货商<select data-stock-query="supplier">'+saleSupplierOptions()+'</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></section>';
}
function wireStockFilters(box,draw){
 const panel=root.querySelector('.stock-filter-panel'),term=box?'boxTerm':'term',search=panel.querySelector('input');
 const controls=Object.fromEntries([...panel.querySelectorAll('[data-stock-query]')].map(x=>[x.dataset.stockQuery,x]));
 function paint(){
  if(![...controls.supplier.options].some(o=>o.value===stockQuery.supplier))stockQuery.supplier='';
  const variants=stockBySupplier(d,stockQuery.supplier).filter(stockCategoryMatches);
  for(const key of ['color','size']){
   const other=key==='color'?'size':'color',chosen=stockQuery[key],peer=stockQuery[other];
   const filtered=variants.filter(v=>!peer||String(v[other])===peer);
   if(chosen&&!filtered.some(v=>String(v[key])===chosen))filtered.push({[key]:chosen});
   controls[key].innerHTML=saleFacetOptions(filtered,key);
  }
  for(const [key,el] of Object.entries(controls))el.value=stockQuery[key];
  search.value=stockQuery[term];
  panel.querySelector('[data-stock-clear]').disabled=!Object.values(stockQuery).some(Boolean);
 }
 panel.addEventListener('change',ev=>{
  const key=ev.target.dataset.stockQuery;if(!key)return;
  stockQuery[key]=ev.target.value;paint();draw();
 });
 search.oninput=()=>{stockQuery[term]=search.value;panel.querySelector('[data-stock-clear]').disabled=!Object.values(stockQuery).some(Boolean);draw()};
 panel.querySelector('[data-stock-clear]').onclick=()=>{stockQuery=emptyStockQuery();paint();draw()};
 paint();
}
function stockBoxes(){
 root.innerHTML=head('按箱查库存',btn('按尺码看','stock-sizes'))+stockFilterPanel(true)+'<div id="boxList"></div>';
 const list=document.getElementById('boxList');let page=1;
 function draw(){
  const k=stockQuery.boxTerm.trim().toLowerCase(),orders=new Map(d.purchases.map(p=>[p.id,p]));
  const rows=boxBalances(d).reverse().filter(b=>{
   if(!stockCategoryMatches(b.variant)||(stockQuery.supplier&&orders.get(b.doc)?.supplier_id!==stockQuery.supplier)||(stockQuery.color&&b.variant.color!==stockQuery.color)||(stockQuery.size&&!b.sizes.some(v=>String(v.size)===stockQuery.size)))return false;
   const p=get(d,'products',b.variant.product_id);return [orderLookupText(get(d,'purchases',b.doc)),b.no+'箱',p.sku,p.name,b.variant.color,b.title].join(' ').toLowerCase().includes(k);
  });
  const pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages);
  list.innerHTML='<div class="record-count">共 '+rows.length+' 箱</div>'+(rows.length?rows.slice((page-1)*20,page*20).map(b=>boxCard(b,true)).join(''):'<div class="empty">暂无整箱记录</div>')+'<div class="row record-paging"><button data-box-prev '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button data-box-next '+(page===pages?'disabled':'')+'>下一页</button></div>';
  list.querySelector('[data-box-prev]').onclick=()=>{page--;draw()};list.querySelector('[data-box-next]').onclick=()=>{page++;draw()};
 }
 wireStockFilters(true,()=>{page=1;draw()});draw();
}

function purchaseLine(){return '<div class="formline"><div class="row"><h3>进货明细</h3>'+btn('移除','remove')+'</div><div class="fields">'+field('sku','型号','text','required')+field('name','鞋名','text','required')+field('color','颜色','text','required')+shoeCategoryField('')+brandEditField()+field('size','尺码','text','required')+field('qty','双数','number','min="1" step="1" required')+field('cost','每双进价','number','min="0" step=".01" required')+'</div></div>'}
function shoeCategoryField(value){
 return '<label>鞋类<select name="category"><option value="">未标记</option>'+shoeCategories.map(c=>'<option value="'+c+'"'+(c===value?' selected':'')+'>'+c+'</option>').join('')+'</select></label>';
}
function typedBrand(data,raw){
 const name=String(raw||'').trim();
 if(!name)return '';
 check(name.length<=40,'品牌最多 40 字');
 const same=data.products.find(p=>typeof p.brand==='string'&&p.brand.toLowerCase()===name.toLowerCase());
 return same?same.brand:name;
}
function brandsOf(products){
 const map=new Map();
 for(const p of products)if(typeof p.brand==='string'&&p.brand.trim())map.set(p.brand.toLowerCase(),p.brand);
 return [...map.values()].sort((a,b)=>a.localeCompare(b,'zh-CN'));
}
function brandOptions(brands){return brands.map(b=>'<option value="brand:'+e(b.toLowerCase())+'">'+e(b)+'</option>').join('')}
function brandEditField(value=''){
 const brands=brandsOf(d.products);
 return '<div data-brand-editor><label>品牌<select name="brandPick"><option value="">未标记</option>'+brandOptions(brands)+'<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace('value="brand:'+e(value.toLowerCase())+'"','value="brand:'+e(value.toLowerCase())+'" selected');
}
function brandEditorChange(holder){
 const el=holder.querySelector('[name=brandNew]'),active=holder.querySelector('[name=brandPick]').value==='new:';
 holder.querySelector('[data-brand-new]').hidden=!active;el.disabled=!active;el.required=active;if(active)el.focus();
}
function chosenBrand(holder){
 const select=holder.querySelector('[name=brandPick]');
 if(!select.value)return '';
 if(select.value==='new:')return typedBrand(d,holder.querySelector('[name=brandNew]').value);
 return select.options[select.selectedIndex].textContent;
}
function saleVariants(category,supplierId){
 const allowed=inventory(d).filter(v=>v.available>0&&(!category||get(d,'products',v.product_id).category===category));
 if(!supplierId)return allowed;
 const source=lotSupplierLookup(d),counts=new Map();
 for(const l of lots(d))if(l.available>0&&source(l.lot_id)===supplierId)counts.set(l.variant_id,(counts.get(l.variant_id)||0)+l.available);
 return allowed.filter(v=>counts.has(v.id)).map(v=>({...v,available:counts.get(v.id)}));
}
function saleSupplierOptions(){
 return '<option value="">全部供货商</option>'+d.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')).map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('');
}
function saleFacetOptions(variants,dimension){
 const all=dimension==='color'?'全部颜色':'全部尺码';
 const values=[...new Set(variants.map(v=>String(v[dimension]||'').trim()).filter(Boolean))];
 values.sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:dimension==='size'}));
 return '<option value="">'+all+'</option>'+values.map(v=>'<option value="'+e(v)+'">'+e(v)+(dimension==='size'?'码':'')+'</option>').join('');
}
function saleChoices(category,supplierId,available=saleVariants(category,supplierId)){
 return '<option value="">'+(available.length?'选择型号':'暂无符合条件的型号')+'</option>'+available.map(v=>{
  const p=get(d,'products',v.product_id),c=p.category,base=e((shoeCategories.includes(c)?c+' · ':'')+label(d,v));
  return '<option value="'+e(v.id)+'" data-stock-label="'+base+'" data-shoe-title="'+e(p.sku+' · '+p.name)+'" data-shoe-sku="'+e(p.sku)+'" data-shoe-color="'+e(v.color)+'" data-shoe-size="'+e(v.size)+'">'+base+'</option>';
 }).join('');
}
function editShoeCategory(variantId){
 const v=get(d,'variants',variantId),p=get(d,'products',v.product_id);
 dlg.innerHTML='<div class="row"><h2>标记鞋类和品牌</h2>'+btn('取消','close')+'</div><p>'+e(p.sku+' · '+p.name)+'</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">'+shoeCategoryField(p.category)+brandEditField(typeof p.brand==='string'?p.brand:'')+'<button type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';
 const f=dlg.querySelector('form'),button=f.querySelector('button'),cancel=dlg.querySelector('[data-action="close"]'),status=f.querySelector('[data-category-status]');
 f.elements.brandPick.onchange=()=>brandEditorChange(f.querySelector('[data-brand-editor]'));
 f.onsubmit=async ev=>{
  ev.preventDefault();if(button.disabled)return;
  const c=f.elements.category.value;let brand;try{brand=chosenBrand(f)}catch(err){status.textContent=err.message;return}
  button.disabled=true;cancel.disabled=true;status.textContent='正在保存…';
  try{
   if(syncPending){try{await syncPending}catch{}}
   if(!f.isConnected)return;
   if(await act(()=>atomic(d,x=>{const row=get(x,'products',v.product_id);check(c===''||shoeCategories.includes(c),'请选择有效鞋类');if(c)row.category=c;else delete row.category;if(brand)row.brand=brand;else delete row.brand}),m=>{status.textContent=m},()=>{}))showDetail('variant',variantId);
  }finally{button.disabled=false;cancel.disabled=false}
 };
 if(!dlg.open)dlg.showModal();
}
function skuOptionMarkup(option){
 return '<span class="sku-choice-count">'+e(option.dataset.stockCount||'0')+'双</span><span class="sku-choice-size">'+e(option.dataset.shoeSize)+'码</span><span class="sku-choice-color">'+e(option.dataset.shoeColor)+'</span><span class="sku-choice-main">'+e(option.dataset.shoeTitle)+'</span>';
}
function updateSkuTrigger(row){
 const select=row.querySelector('[name=variant_id]'),trigger=row.querySelector('[data-sku-picker]'),label=trigger.querySelector('[data-sku-trigger-label]'),option=select.options[select.selectedIndex];
 const chosen=option&&option.value;
 const signature=chosen?option.value+'|'+option.textContent:'empty|'+(option?.textContent||'');
 if(trigger.dataset.skuLabelKey!==signature){
  trigger.dataset.skuLabelKey=signature;
  label.innerHTML=chosen?skuOptionMarkup(option):'<span class="sku-choice-main">'+e(option?.textContent||'选择型号')+'</span>';
  trigger.setAttribute('aria-label','型号：'+(option?.textContent||'选择型号'));
 }
 if(chosen){
  trigger.removeAttribute('aria-invalid');
  const missing=row.querySelector('[data-sku-required]');
  if(missing)missing.hidden=true;
 }
 if(dlg.open&&dlg.currentSkuRow===row){
  const options=new Map([...select.options].map(o=>[o.value,o]));
  dlg.querySelectorAll('[data-sku-option]').forEach(button=>{
   const o=options.get(button.dataset.skuOption);if(!o)return;
   const count=button.querySelector('.sku-choice-count'),text=(o.dataset.stockCount||'0')+'双';
   if(count.textContent!==text)count.textContent=text;
   button.dataset.optionCount=o.dataset.stockCount||'0';
   button.setAttribute('aria-label',o.textContent);
  });
  if(typeof dlg.refreshSkuFilter==='function')dlg.refreshSkuFilter();
 }
}
function openSkuPicker(row){
 if(dlg.open)return;
 const select=row.querySelector('[name=variant_id]'),trigger=row.querySelector('[data-sku-picker]'),options=[...select.options].filter(o=>o.value),condition=row.querySelector('[name=condition]').value;
 dlg.currentSkuRow=row;dlg.classList.add('box-sheet','sku-sheet');trigger.setAttribute('aria-expanded','true');
 dlg.innerHTML='<div class="row sku-sheet-head"><div><h2>选择型号</h2><p class="meta">'+e(condition)+' · 长名称可左右滑</p></div>'+btn('关闭','close')+'</div><label class="sku-search">型号搜索<input type="search" data-sku-search placeholder="如 903" autocomplete="off" spellcheck="false"></label><p data-sku-no-results class="empty" hidden>没有找到符合条件的型号</p><div class="sku-choice-scroll" role="group" aria-label="商品列表，可左右滑动"><div class="sku-choice-list">'+(options.length?options.map(o=>'<button type="button" class="sku-choice-item" data-sku-option="'+e(o.value)+'" data-option-sku="'+e(o.dataset.shoeSku||'')+'" data-option-count="'+e(o.dataset.stockCount||'0')+'" aria-label="'+e(o.textContent)+'" aria-pressed="'+String(o.value===select.value)+'">'+skuOptionMarkup(o)+'</button>').join(''):'<p class="empty">'+e(select.options[0]?.textContent||'暂无可用商品')+'</p>')+'</div></div>';
 const search=dlg.querySelector('[data-sku-search]'),noResult=dlg.querySelector('[data-sku-no-results]');
 const filterSku=()=>{
  row.skuQuery=search.value;
  const needle=search.value.trim().toLowerCase();
  let visible=0,inStock=0;
  dlg.querySelectorAll('[data-sku-option]').forEach(button=>{
   const stocked=Number(button.dataset.optionCount)>0;
   if(stocked)inStock++;
   button.hidden=!stocked||(!!needle&&!button.dataset.optionSku.toLowerCase().includes(needle));
   if(!button.hidden)visible++;
  });
  noResult.hidden=visible>0||options.length===0;
  noResult.textContent=inStock?'没有找到符合条件且有库存的型号':'当前条件下没有可开库存';
 };
 search.value=row.skuQuery||'';search.oninput=filterSku;dlg.refreshSkuFilter=filterSku;filterSku();
 const previousFocus=trigger;
 dlg.addEventListener('close',()=>{
  dlg.currentSkuRow=null;dlg.refreshSkuFilter=null;dlg.classList.remove('box-sheet','sku-sheet');previousFocus.setAttribute('aria-expanded','false');
  if(previousFocus.isConnected)previousFocus.focus({preventScroll:true});
 },{once:true});
 dlg.querySelector('.sku-choice-list').onclick=ev=>{
  const match=ev.target.closest('[data-sku-option]');if(!match||match.hidden||Number(match.dataset.optionCount)<=0)return;
  select.value=match.dataset.skuOption;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  dlg.close();
 };
 dlg.showModal();dlg.scrollTop=0;
}
function showDraftSaleStock(rows,baseLots,source){
 const remaining=new Map(baseLots.map(l=>[l.lot_id,l.available]));
 const pools=new Map();
 for(const l of baseLots){
  if(l.available<=0)continue;const key=l.variant_id+'|'+l.condition;
  if(!pools.has(key))pools.set(key,[]);
  pools.get(key).push(l);
 }
 for(const row of rows){
  const select=row.querySelector('[name=variant_id]'),id=select.value,condition=row.querySelector('[name=condition]').value;
  const supplier=row.querySelector('[name=supplier_id]').value,qtyInput=row.querySelector('[name=qty]'),hint=row.querySelector('[data-hint]');
  const eligibleFor=variant=>{const group=pools.get(variant+'|'+condition)||[];return supplier?group.filter(l=>source(l.lot_id)===supplier):group};
  const tally=group=>group.reduce((n,l)=>n+(remaining.get(l.lot_id)||0),0);
  const eligible=eligibleFor(id),now=tally(eligible);
  for(const option of select.options){
   if(!option.value||!option.dataset.stockLabel)continue;
   const count=option.value===id?now:tally(eligibleFor(option.value));
   const text=condition+'可开 '+count+' 双 · '+option.dataset.stockLabel;
   if(option.textContent!==text)option.textContent=text;
   option.dataset.stockCount=String(count);
  }
  updateSkuTrigger(row);
  const entered=Number(qtyInput.value),over=!!id&&entered>now;
  if(id)qtyInput.max=String(now);else qtyInput.removeAttribute('max');
  const msg=over?'第 '+(Array.prototype.indexOf.call(rows,row)+1)+' 行超过本单可开的数量（最多 '+now+' 双）':'';
  if(typeof qtyInput.setCustomValidity==='function')qtyInput.setCustomValidity(msg);
  qtyInput.setAttribute('aria-invalid',String(over));
  hint.dataset.stockInvalid=String(over);
  hint.textContent=!id?'选择型号查看本行可开数量':condition+'｜本行可开 '+now+' 双'+(over?'，已填 '+entered+' 双，超出 '+(entered-now)+' 双':'');
  const priceInput=row.querySelector('[name=price]'),price=Number(priceInput.value),priced=priceInput.value!==''&&Number.isFinite(price)&&price>=0;
  const enteredQty=Number.isSafeInteger(entered)&&entered>0?entered:0;
  let pending=enteredQty||(priced&&id?1:0),lowPairs=0,highest=0;
  for(const l of eligible){
   if(!pending)break;const free=remaining.get(l.lot_id)||0,take=Math.min(pending,free);
   if(take){
    const cost=Number(l.unit_cost);
    if(priced&&Number.isFinite(cost)&&money(price)<money(cost)){lowPairs+=take;highest=Math.max(highest,cost)}
    if(enteredQty)remaining.set(l.lot_id,free-take);
    pending-=take;
   }
  }
  const priceWarning=row.querySelector('[data-price-warning]');
  priceWarning.hidden=!lowPairs;
  priceWarning.textContent=!lowPairs?'':(enteredQty?lowPairs+' 双售价低于进货价，涉及批次最高 '+fmt(highest)+'/双':'售价低于首批进货价 '+fmt(highest)+'/双')+'，仍可开单。';
 }
}
function filterSaleRow(row,calc){
 const category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
 const supplier=row.querySelector('[name=supplier_id]'),select=row.querySelector('[name=variant_id]'),prior=select.value;
 const colorInput=row.querySelector('[name=sale_color]'),sizeInput=row.querySelector('[name=sale_size]');
 const available=saleVariants(category,supplier.value);
 let color=colorInput.value,size=sizeInput.value;
 if(color&&!available.some(v=>v.color===color))color='';
 if(size&&!available.some(v=>v.size===size))size='';
 if(color&&size&&!available.some(v=>v.color===color&&v.size===size))size='';
 colorInput.innerHTML=saleFacetOptions(available.filter(v=>!size||v.size===size),'color');colorInput.value=color;
 sizeInput.innerHTML=saleFacetOptions(available.filter(v=>!color||v.color===color),'size');sizeInput.value=size;
 select.innerHTML=saleChoices(category,supplier.value,available.filter(v=>(!color||v.color===color)&&(!size||v.size===size)));
 if(prior&&[...select.options].some(o=>o.value===prior))select.value=prior;
 if(prior&&!select.value){row.querySelector('[name=qty]').value='';row.querySelector('[name=price]').value='';row.querySelector('[data-hint]').textContent='选择型号查看可用数量及折价建议';calc()}
 if(select.value)select.dispatchEvent(new Event('change',{bubbles:true}));else calc();
}
function saleLine(){const available=saleVariants('','');return '<div class="formline"><div class="row"><h3>销售明细</h3>'+btn('移除','remove')+'</div><div class="actions" style="gap:6px;margin:4px 0 8px" aria-label="筛选鞋类"><button type="button" data-sale-category="" aria-pressed="true">全部</button><button type="button" class="secondary" data-sale-category="女鞋" aria-pressed="false">女鞋</button><button type="button" class="secondary" data-sale-category="男鞋" aria-pressed="false">男鞋</button></div><div class="fields sale-pickers"><label>供货商<select name="supplier_id">'+saleSupplierOptions()+'</select></label><label>商品状态<select name="condition"><option>正品</option><option>折价</option></select></label><label>颜色<select name="sale_color" data-sale-facet>'+saleFacetOptions(available,'color')+'</select></label><label>尺码<select name="sale_size" data-sale-facet>'+saleFacetOptions(available,'size')+'</select></label></div><div class="sale-sku-control"><span class="sale-sku-label">型号</span><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden>'+saleChoices('','',available)+'</select><button type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择型号</span><span aria-hidden="true">▾</span></button><p class="meta" data-sku-required role="alert" hidden>请先选择型号</p></div><p class="meta" data-hint>选择型号查看本行可开数量</p><div class="fields">'+field('qty','双数','number','required min="1" step="1"')+field('price','销售单价','number','required min="0" step=".01"')+'</div><p class="meta" data-price-warning role="status" hidden></p></div>'}
function partyPicker(buy){const label=buy?'供货商':'客户';return '<div class="party-picker"><label for="partyInput">'+label+'名称</label><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择'+label+'" aria-controls="partyOptions" aria-expanded="false"><button type="button" class="secondary" id="partyToggle" aria-label="展开'+label+'列表">▾</button></div><div class="party-options" id="partyOptions" hidden></div></div>'}
function wirePartyPicker(f,buy){const input=f.elements.party,box=f.querySelector('#partyOptions'),toggle=f.querySelector('#partyToggle'),type=buy?'供货商':'客户',table=buy?'suppliers':'customers';let lastParty='';const autofill=()=>{const name=input.value.trim(),c=d[table].find(c=>c.name===name);if(!buy&&name!==lastParty){for(const k of ['recipient','phone','delivery_address'])f.elements[k].value=c?.[k]||''}lastParty=name;};
const close=()=>{box.hidden=true;input.setAttribute('aria-expanded','false')};
const show=(all=false)=>{const key=input.value.trim().toLowerCase(),arr=d[table].filter(c=>all||c.name.toLowerCase().includes(key)).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));box.replaceChildren();for(const c of arr){const b=document.createElement('button');b.type='button';b.className='party-option';b.textContent=c.name;if(c.phone){const small=document.createElement('small');small.textContent=c.phone;b.append(small)}b.onclick=()=>{input.value=c.name;autofill();close()};box.append(b)}if(key&&!d[table].some(c=>c.name===input.value.trim())){const b=document.createElement('button');b.type='button';b.className='party-option new-party';b.textContent='＋ 使用新'+type+'：'+input.value.trim();b.onclick=()=>{input.value=input.value.trim();autofill();close()};box.append(b)}if(!box.children.length){const hint=document.createElement('div');hint.className='party-hint';hint.textContent='暂无'+type+'，直接输入新名称即可';box.append(hint)}box.hidden=false;input.setAttribute('aria-expanded','true')};
toggle.onclick=()=>{if(box.hidden)show(true);else close()};input.addEventListener('focus',()=>show(true));input.addEventListener('input',()=>show());input.addEventListener('change',autofill);input.addEventListener('keydown',ev=>{if(ev.key==='Escape'){close()}if(ev.key==='Enter'&&!box.hidden){ev.preventDefault();autofill();close();input.blur()}});f.addEventListener('pointerdown',ev=>{if(!ev.target.closest('.party-picker')){close();autofill()}});f.addEventListener('submit',()=>{autofill();close()},{capture:true});}
function entry(buy){root.innerHTML=head(buy?'进货入库':'销售开单','<div class="actions" style="margin:0;justify-content:flex-end">'+btn(buy?'供货商管理':'客户管理',buy?'suppliers':'customers')+btn('历史记录',buy?'records-purchase':'records-sale')+'</div>')+'<form id="entry" class="panel'+(buy?'':' sale-entry')+'">'+partyPicker(buy)+(buy?'':deliveryFields())+'<div id="lines">'+(buy?boxLine():saleLine())+'</div>'+(buy?'<div class="actions">'+btn('＋ 添加整箱','add-box')+btn('＋ 添加散双','add')+'</div>':btn('＋ 添加一行','add'))+(buy?'':'<label class="sale-collection-label">收款情况<select name="collection_state" required><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select></label>')+'<div class="fields'+(buy?'':' sale-payment')+'" style="margin-top:14px">'+(buy?field('paid','实付','number','value="0" min="0" step=".01" required'):'<div>'+field('paid','实收（元）','number','value="" min="0" step=".01" inputmode="decimal" readonly aria-describedby="paidHint"')+'<small class="meta" id="paidHint">先选择收款情况。</small></div>')+'<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>'+'<label>备注<input name="memo" maxlength="300"></label></div><label style="margin-top:12px">附件照片（选填）<input type="file" name="image" accept="image/*"></label><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button style="width:100%;margin-top:10px">'+(buy?'确认入库':'确认开单（待通知）')+'</button></form>';
const f=document.getElementById('entry'),lines=document.getElementById('lines');let partialPaid='',stockSnapshot=null,stockLots=[],stockSource=null;
function draftStock(){
 if(buy)return;
 if(stockSnapshot!==d){stockSnapshot=d;stockLots=lots(d);stockSource=lotSupplierLookup(d)}
 showDraftSaleStock(lines.children,stockLots,stockSource)
}
if(!buy){f.refreshDraftStock=draftStock;draftStock()}
const paidInput=f.elements.paid,collectionInput=buy?null:f.elements.collection_state,paidHint=buy?null:document.getElementById('paidHint');
function paintCollection(rawTotal){
 if(buy)return;
 const kind=collectionInput.value,total=money(rawTotal),partial=kind==='partial';
 paidInput.readOnly=!partial;paidInput.required=partial;
 f.elements.payMethod.disabled=!(kind==='full'||partial);
 if(kind==='full')paidInput.value=total.toFixed(2);
 else if(kind==='none')paidInput.value='0.00';
 else if(!partial)paidInput.value='';
 const v=Number(paidInput.value),invalid=partial&&(!paidInput.value||!(v>0&&v<total));
 const explanation=kind==='full'?'按本单合计实收。':kind==='none'?'本单不记收款。':partial?'填写实际收到的金额，须大于 0 且小于应收。':'先选择收款情况。';
 paidHint.textContent=explanation;paidInput.setCustomValidity(invalid?explanation:'');
}
function calc(){let q=0,a=0,b=0;for(const el of lines.children){const pick=el.boxChoice;let n=el.hasAttribute('data-box-row')?(pick?boxQty(pick.counts)*pick.boxes:0):Number(el.querySelector('[name=qty]').value)||0,p=Number(el.querySelector('[name='+ (buy?'cost':'price')+']').value)||0;q+=n;a+=n*p;if(pick)b+=pick.boxes}document.getElementById('total').textContent='合计 '+(b?b+' 箱 · ':'')+q+' 双 · '+fmt(a);paintCollection(a);draftStock()}
if(collectionInput){
 collectionInput.onchange=()=>{if(collectionInput.value==='partial')paidInput.value=partialPaid;calc()};
 paintCollection(0);
}
wirePartyPicker(f,buy);
f.addEventListener('input',ev=>{if(ev.target===collectionInput)return;if(!buy&&ev.target===paidInput&&collectionInput.value==='partial')partialPaid=paidInput.value;calc()});f.addEventListener('change',ev=>{if(buy&&ev.target.name==='brandPick'){brandEditorChange(ev.target.closest('[data-brand-editor]'));return}if(!buy&&(ev.target.name==='supplier_id'||ev.target.hasAttribute('data-sale-facet'))){filterSaleRow(ev.target.closest('.formline'),calc);return}if(buy&&ev.target.name==='category'){ev.target.dataset.manual='1';return}if(!buy&&['variant_id','condition'].includes(ev.target.name)){const row=ev.target.closest('.formline'),v=row.querySelector('[name=variant_id]').value,c=row.querySelector('[name=condition]').value,supplier=row.querySelector('[name=supplier_id]').value,source=supplier?lotSupplierLookup(d):null;const matches=lots(d).filter(l=>l.variant_id===v&&l.condition===c&&l.available>0&&(!supplier||source(l.lot_id)===supplier));if(c==='折价'&&matches.length)row.querySelector('[name=price]').value=matches[0].resale_price||0;calc()}});
if(!buy)f.addEventListener('invalid',ev=>{
 if(ev.target.name!=='variant_id')return;
 ev.preventDefault();
 const row=ev.target.closest('.formline'),trigger=row.querySelector('[data-sku-picker]');
 row.querySelector('[data-sku-required]').hidden=false;
 trigger.setAttribute('aria-invalid','true');trigger.focus();
},true);
f.addEventListener('click',ev=>{
 const skuButton=ev.target.closest('[data-sku-picker]');
 if(!buy&&skuButton){draftStock();openSkuPicker(skuButton.closest('.formline'));return}
 const tag=ev.target.closest('[data-sale-category]');
 if(!buy&&tag){
  const row=tag.closest('.formline');
  row.querySelectorAll('[data-sale-category]').forEach(b=>{b.setAttribute('aria-pressed',String(b===tag));b.classList.toggle('secondary',b!==tag)});
  filterSaleRow(row,calc);
  return;
 }
 const a=ev.target.dataset.action;if(a==='box-pick'){openBoxPicker(ev.target.closest('[data-box-row]'),calc);return}if(a==='add-box'){lines.insertAdjacentHTML('beforeend',boxLine());calc()}if(a==='add'){const first=lines.firstElementChild;if(buy&&lines.children.length===1&&first.hasAttribute('data-box-row')&&!first.boxChoice&&[...first.querySelectorAll('input')].every(el=>!el.value))first.remove();lines.insertAdjacentHTML('beforeend',buy?purchaseLine():saleLine());calc()}if(a==='remove'&&(buy||lines.children.length>1)){ev.target.closest('.formline').remove();calc()}});
f.onsubmit=async ev=>{ev.preventDefault();const submit=ev.submitter;if(submit?.disabled)return;calc();
 if(!buy&&(!collectionInput.value||!paidInput.checkValidity())){const target=collectionInput.value?paidInput:collectionInput;target.reportValidity();return}
 if(submit)submit.disabled=true;let linesData,presets=[];try{linesData=[...lines.children].map(r=>{const values=Object.fromEntries([...r.querySelectorAll('input,select:not([data-sale-facet])')].map(i=>[i.name,i.value]));if(buy)values.brand=chosenBrand(r);if(r.hasAttribute('data-box-row'))values.box=r.boxChoice||null;return values})}catch(err){document.getElementById('total').textContent=err.message;if(submit)submit.disabled=false;return}
 if(buy){try{check(linesData.length>0,'请添加整箱或散双');check(!linesData.some(l=>l.box===null),'请先选择每一行的箱型和箱数');const packed=expandPurchaseBoxes(linesData);linesData=packed.lines;presets=packed.presets}catch(err){document.getElementById('total').textContent=err.message;if(submit)submit.disabled=false;return}}
 const party=f.elements.party.value,paid=f.elements.paid.value,memo=f.elements.memo.value,file=f.elements.image.files[0];let photo='';if(file){try{photo=await photoData(file)}catch(err){alert(err.message);if(submit)submit.disabled=false;return}}if(!f.isConnected)return;const info=document.getElementById('entryStatus');const report=message=>{info.hidden=false;info.textContent=message};if(syncPending){report('正在读取数据库，完成后自动保存…');try{await syncPending}catch{}if(!f.isConnected)return}if(!buy){draftStock();const bad=[...lines.querySelectorAll('[name=qty]')].find(input=>input.getAttribute('aria-invalid')==='true');if(bad){report(bad.validationMessage||'本单数量超过可用库存，请修改');if(submit)submit.disabled=false;return}}
 report('正在保存到数据库…');await act(()=>{const id=buy?purchase(d,{supplier:party,paid,memo,lines:linesData,presets}):sale(d,{customer:party,paid,memo,lines:linesData,collection:collectionInput.value,delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked}});if(Number(paid)>0){const cash=d.payments.find(p=>p[buy?'purchase_id':'sale_id']===id);if(cash)cash.method=f.elements.payMethod?.value||'未记录'}if(photo)add(d,'attachments',{business_type:buy?'purchase':'sale',business_id:id,storage_path:'local-preview',photo});},report,()=>{if(buy){filter='purchase';screen='records'}else screen='ship'});if(submit?.isConnected)submit.disabled=false;};
}
async function photoData(f){check(f.size<=12*1024*1024&&f.type.startsWith('image/'),'请选择12MB以内的图片');let url=URL.createObjectURL(f);try{let im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('不能读取图片，请用JPG或PNG'));im.src=url});let c=document.createElement('canvas'),scale=Math.min(1,600/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);let result=c.toDataURL('image/jpeg',.55);check(result.length<180000,'照片太大，请另选照片');return result}finally{URL.revokeObjectURL(url)}}
function phoneField(label,value){
 return field('phone',label,'tel','inputmode="tel" maxlength="35" placeholder="手机号 11 位，座机带区号" value="'+e(value||'')+'"');
}
function deliveryFields(info={}){return '<div class="formline"><h3>收货资料</h3><div class="fields">'+field('recipient','收货人','text','value="'+e(info.recipient||'')+'" maxlength="120"')+phoneField('联系电话',info.phone)+'</div><label>收货地址<textarea name="delivery_address" maxlength="500" rows="2">'+e(info.delivery_address||'')+'</textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" style="width:18px;min-height:18px" name="save_default" checked>保存为客户常用地址</label></div>'}
function partiesPage(table){const customer=table==='customers',label=customer?'客户':'供货商';root.innerHTML=head(label+'管理',btn('新增'+label,'partynew:'+table,''))+'<div class="actions" style="margin:0 0 12px">'+btn('客户管理','customers',customer?'':'secondary')+btn('供货商管理','suppliers',customer?'secondary':'')+'</div><div class="panel"><label>搜索'+label+'<input id="partySearch" placeholder="名称、联系人、电话或地址"></label></div><div id="partyList"></div>';const draw=()=>{const key=document.getElementById('partySearch').value.trim().toLowerCase(),rows=d[table].filter(c=>[c.name,c.contact,c.phone,c.recipient,c.delivery_address,c.address,c.notes].join(' ').toLowerCase().includes(key)).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));document.getElementById('partyList').innerHTML='<div class="record-count">共 '+rows.length+' 条</div>'+ (rows.length?'<div class="record-list"><table><thead><tr><th>名称</th><th>联系人/电话</th><th>地址</th><th>操作</th></tr></thead><tbody>'+rows.map(c=>'<tr><td><b>'+e(c.name)+'</b></td><td>'+e(c.contact||c.recipient||'—')+'<small>'+e(c.phone||'')+'</small></td><td>'+e((customer?c.delivery_address:c.address)||'未填写')+'</td><td>'+btn('编辑','partyedit:'+table+':'+c.id)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">暂无匹配资料</div>')};document.getElementById('partySearch').oninput=draw;draw()}
function partyEditor(table,id){const c=id?get(d,table,id):{},customer=table==='customers',label=customer?'客户':'供货商';dlg.innerHTML='<div class="row"><h2>'+(id?'编辑':'新增')+label+'</h2>'+btn('关闭','close')+'</div><form id="partyForm">'+field('name',label+'名称','text','required maxlength="120" value="'+e(c.name||'')+'"')+field('contact','联系人','text','maxlength="120" value="'+e(c.contact||'')+'"')+(customer?field('recipient','收货人','text','maxlength="120" value="'+e(c.recipient||'')+'"'):'')+phoneField('电话',c.phone)+'<label>地址<textarea name="'+(customer?'delivery_address':'address')+'" maxlength="500" rows="3">'+e((customer?c.delivery_address:c.address)||'')+'</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">'+e(c.notes||'')+'</textarea></label><button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';
 const f=dlg.querySelector('form'),button=f.querySelector('button'),message=f.querySelector('[data-save-status]'),close=dlg.querySelector('[data-action="close"]');
 const report=(value)=>{message.hidden=false;message.textContent=value};
 f.onsubmit=async ev=>{
  ev.preventDefault();if(button.disabled)return;
  const v={};
  for(const key of ['name','contact','recipient','phone','address','delivery_address','notes']){
   const input=f.elements.namedItem(key);
   if(input)v[key]=input.value;
  }
  button.disabled=true;close.disabled=true;button.textContent='保存中…';
  report('正在保存到数据库…');
  try{
   if(await act(()=>saveParty(d,table,id,v),report)){
    dlg.close();document.getElementById('cloudStatus').textContent=label+'已保存到数据库';
   }
  }catch(err){report('保存状态未确认，请先核对列表再试。')}
  finally{button.disabled=false;close.disabled=false;button.textContent='保存'}
 };
 if(!dlg.open)dlg.showModal()
}

function editDelivery(kind,id){
 const a=get(d,kind==='customer'?'customers':'sales',id),c=kind==='customer'?a:get(d,'customers',a.customer_id),info=kind==='customer'||a.delivery_address?a:c;
 dlg.innerHTML='<div class="row"><h2>'+e(c.name)+' · 收货资料</h2>'+btn('关闭','close')+'</div><form id="deliveryForm">'+deliveryFields(info)+'<button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';
 const f=dlg.querySelector('form'),save=f.querySelector('[type=submit]'),close=dlg.querySelector('[data-action=close]'),message=f.querySelector('[data-save-status]');
 f.onsubmit=async ev=>{
  ev.preventDefault();if(save.disabled)return;
  const v={recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked};
  const report=text=>{message.hidden=false;message.textContent=text};
  save.disabled=true;close.disabled=true;
  try{await act(()=>kind==='customer'?saveCustomer(d,id,v):setDelivery(d,id,v),report,()=>dlg.close())}
  finally{save.disabled=false;close.disabled=false}
 };
 if(!dlg.open)dlg.showModal();
}
function warehouseReminder(id){
 const sale=get(d,'sales',id);
 if(sale.status!=='待发货'||!sale.warehouse_notified_at||!sale.delivery_address)return;
 const text=shipmentText(d,id),payload={text};
 function canShareSlip(){
  if(typeof navigator.share!=='function')return false;
  try{return typeof navigator.canShare!=='function'||navigator.canShare(payload)}catch{return false}
 }
 const supported=canShareSlip();
 dlg.innerHTML='<div class="row"><h2>微信提醒</h2>'+btn('关闭','close')+'</div><p class="meta">先核对配货单，只发给负责配货的人或群。</p><label>配货单预览<textarea class="picking-preview" id="pickingPreview" readonly rows="9" spellcheck="false"></textarea></label><div class="actions">'+
  '<button type="button" id="pickingImage">配货单图片</button><button type="button" class="secondary" id="pickingCopy">复制配货单</button>'+
  (supported?'<button type="button" class="secondary" id="pickingShare">分享文字</button>':'')+
  '</div><p class="meta picking-share-hint">微信不接收文字分享时，改发配货单图片，或复制后到微信粘贴。</p><p class="meta" id="pickingStatus" role="status" aria-live="polite" hidden></p>';
 const preview=dlg.querySelector('#pickingPreview'),copy=dlg.querySelector('#pickingCopy'),share=dlg.querySelector('#pickingShare'),status=dlg.querySelector('#pickingStatus');
 preview.value=text; // Do not parse delivery details as markup or send a URL containing them.
 const report=message=>{status.hidden=false;status.textContent=message};
 dlg.querySelector('#pickingImage').onclick=()=>{
  try{showPickingImages(text,orderNumber(sale),()=>warehouseReminder(id))}
  catch{if(status.isConnected)report('当前无法生成图片，请复制配货单后到微信发送。');else warehouseReminder(id)}
 };
 function selectText(){
  preview.focus({preventScroll:true});preview.select();
  try{preview.setSelectionRange(0,text.length)}catch{}
 }
 copy.onclick=async()=>{
  copy.disabled=true;
  try{
   if(typeof navigator.clipboard?.writeText==='function')await navigator.clipboard.writeText(text);
   else throw Error('clipboard unavailable');
   report('已复制。打开微信，选联系人或群后粘贴发送。');
  }catch{
   selectText();
   let done=false;
   try{done=typeof document.execCommand==='function'&&document.execCommand('copy')}catch{}
   report(done?'已复制。打开微信，选联系人或群后粘贴发送。':'已选中配货单文字。请用手机的复制菜单，再到微信粘贴。');
  }finally{copy.disabled=false}
 };
 if(share)share.onclick=async()=>{
  share.disabled=true;
  try{
   // Keep this directly inside the click; system share requires a user gesture.
   await navigator.share(payload);
   report('已交给你选择的应用。本系统不会确认消息是否已发送。');
  }catch(err){
   if(err?.name==='AbortError')report('未完成分享，可以重试或复制配货单。');
   else report('分享菜单未能打开，请复制配货单后到微信发送。');
  }finally{share.disabled=false}
 };
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function shipmentActions(s){if(s.status!=='待发货')return '';if(!s.delivery_address)return btn('填写地址','address:'+s.id);if(!s.warehouse_notified_at)return btn('通知库房','notify:'+s.id,'')+btn('修改地址','address:'+s.id);return btn('确认发货','ship:'+s.id,'')+btn('微信提醒','wechat:'+s.id)}
function saleCards(arr){return arr.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,'customers',s.customer_id);return card(c.name+' · '+orderNumber(s),saleState(s),ls.reduce((n,l)=>n+l.qty,0)+' 双 · '+fmt(ls.reduce((n,l)=>n+l.qty*l.unit_price,0))+' · '+dt(s.created_at)+' · 收货地址：'+(s.delivery_address||'未填写'),btn('详情','detail:sale:'+s.id)+shipmentActions(s))}).join('')||'<div class="empty">暂无订单</div>'}
function shipping(){root.innerHTML=head('发货一览',btn('发货记录','records-shipment'))+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option></select></label><label>查询<input id="shipSearch" placeholder="客户、型号、单号或地址"></label></div><div id="shipList"></div>';const state=document.getElementById('shipFilter'),search=document.getElementById('shipSearch'),host=document.getElementById('shipList');let page=1;const limit=15;const draw=()=>{const key=search.value.trim().toLowerCase();const rows=d.sales.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,'customers',s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>label(d,get(d,'variants',l.variant_id))))];return {s,c,sh,names,qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>(state.value==='all'||saleState(x.s)===state.value)&&(x.c.name+' '+orderLookupText(x.s)+' '+(x.sh?orderLookupText(x.sh)+' ':'')+(x.s.delivery_address||'')+' '+x.names.join(' ')).toLowerCase().includes(key)).sort((a,b)=>Number(a.s.status==='已发货')-Number(b.s.status==='已发货')||(b.sh?.shipped_at||b.s.created_at).localeCompare(a.sh?.shipped_at||a.s.created_at));const pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages);host.innerHTML='<div class="record-count">共 '+rows.length+' 单</div>'+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr><th>状态/日期</th><th>客户/收货地址</th><th>双数</th><th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,qty})=>'<tr><td><small class="record-status '+(s.status==='待发货'?'record-pending':'')+'">'+e(saleState(s))+'</small><small>'+e(recordDateKey(sh?.shipped_at||s.created_at))+'</small></td><td><b>'+e(c.name)+'</b><small>'+e(orderNumber(s))+'</small>'+(sh?'<small>'+e(orderNumber(sh))+'</small>':'')+'<small>'+e(names[0]||'')+(names.length>1?' 等'+names.length+'款规格':'')+'</small><small>'+e(s.delivery_address||'未填写地址')+'</small></td><td>'+qty+'</td><td>'+btn('详情','detail:'+(sh?'shipment:'+sh.id:'sale:'+s.id))+shipmentActions(s)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button id="shipNext" '+(page===pages?'disabled':'')+'>下一页</button></div>':'');const prev=document.getElementById('shipPrev'),next=document.getElementById('shipNext');if(prev)prev.onclick=()=>{page--;draw()};if(next)next.onclick=()=>{page++;draw()}};state.onchange=search.oninput=()=>{page=1;draw()};draw()}
function stock(){root.innerHTML=head('库存查询',btn('按箱看','stock-boxes'))+stockFilterPanel(false)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),rows=stockBySupplier(d,stockQuery.supplier).filter(v=>stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&label(d,v).toLowerCase().includes(key));const pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages);document.getElementById('stocklist').innerHTML='<div class="record-count">共 '+rows.length+' 个规格 · 可用 '+rows.reduce((n,v)=>n+v.available,0)+' 双</div>'+(rows.length?'':'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr><th>型号</th><th>实物</th><th>锁定</th><th>可用</th><th>折价</th><th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>'<tr><td>'+e(label(d,v))+'</td><td>'+v.physical+'</td><td>'+v.reserved+'</td><td><b>'+v.available+'</b></td><td>'+v.discounted+'</td><td>'+btn('详情','detail:variant:'+v.id)+'</td></tr>').join('')+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button id="stockNext" '+(page===pages?'disabled':'')+'>下一页</button></div>';document.getElementById('stockPrev').onclick=()=>{page--;draw()};document.getElementById('stockNext').onclick=()=>{page++;draw()}};wireStockFilters(false,()=>{page=1;draw()});draw()}
let returnView='pending',returnPageNo=1;
function returnPage(){
 const records=d.returns.slice().reverse().map(r=>{
  const sale=get(d,'sales',r.sale_id),client=get(d,'customers',sale.customer_id),f=returnRefundInfo(d,r.id);
  const qty=d.return_lines.filter(l=>l.return_id===r.id).reduce((n,l)=>n+l.qty,0);
  return {r,sale,client,f,qty,pending:r.status==='待收货审核'||f.canRecord};
 });
 const awaiting=records.filter(x=>x.pending),done=records.filter(x=>!x.pending);
 const filters=[['pending','待处理',awaiting],['all','全部',records],['done','已结束',done]];
 const by=filters.find(x=>x[0]===returnView)||filters[0],size=15,pages=Math.max(1,Math.ceil(by[2].length/size));
 returnPageNo=Math.min(returnPageNo,pages);
 const rows=by[2].slice((returnPageNo-1)*size,returnPageNo*size).map(({r,sale,client,f,qty})=>{
  const needsReceipt=r.status==='待收货审核',badge=needsReceipt?'待收货审核':f.canRecord?f.status:r.status;
  const detail=btn('详情','detail:return:'+r.id),action=needsReceipt?btn('确认收到鞋','approve:'+r.id,'')+btn('拒绝','reject:'+r.id,'danger'):f.canRecord?btn('登记已退款','refund:'+r.id,''):'';
  const desc='退货单号 '+short(r.id)+' · 销售单号 '+orderNumber(sale)+' · '+qty+' 双'+(f.canRecord?' · 尚未退 '+fmt(f.due):!needsReceipt&&r.status!=='已拒绝'?' · '+f.status:'');
  return card(client.name,badge,desc,detail+action);
 }).join('');
 root.innerHTML=head('退货管理',btn('新增退货','return-new',''))+
  '<div class="actions return-tabs" role="group" aria-label="筛选退货">'+filters.map(([key,label,rows])=>'<button type="button" data-return-filter="'+key+'" aria-pressed="'+(key===returnView)+'" class="'+(key===returnView?'':'secondary')+'">'+label+' · '+rows.length+'</button>').join('')+'</div>'+
  '<div id="returnList">'+(rows||'<div class="empty">'+(returnView==='pending'?'没有待处理退货':'暂无退货记录')+'</div>')+'</div>'+
  (pages>1?'<div class="row record-paging"><button type="button" class="secondary" id="returnPrev" '+(returnPageNo<=1?'disabled':'')+'>上一页</button><small>'+returnPageNo+' / '+pages+'</small><button type="button" class="secondary" id="returnNext" '+(returnPageNo>=pages?'disabled':'')+'>下一页</button></div>':'');
 root.querySelectorAll('[data-return-filter]').forEach(b=>b.onclick=()=>{returnView=b.dataset.returnFilter;returnPageNo=1;returnPage();root.querySelector('[data-return-filter="'+returnView+'"]')?.focus()});
 const prev=document.getElementById('returnPrev'),next=document.getElementById('returnNext');
 if(prev)prev.onclick=()=>{returnPageNo--;returnPage()};
 if(next)next.onclick=()=>{returnPageNo++;returnPage()};
}
function newReturnDialog(){
 const available=d.shipment_lines.map(sl=>({sl,remaining:sl.qty-returned(d,sl.id)})).filter(x=>x.remaining>0);
 const title='<div class="row"><h2>新增退货</h2>'+btn('关闭','close')+'</div>';
 if(!available.length){
  dlg.innerHTML=title+'<p class="meta">没有可退的已发货商品。请先确认原销售单已发货。</p>';
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;return;
 }
 const options=available.map(({sl,remaining})=>{
  const l=get(d,'sale_lines',sl.sale_line_id),s=get(d,'sales',l.sale_id),c=get(d,'customers',s.customer_id);
  return '<option value="'+e(sl.id)+'" data-return-max="'+remaining+'">'+e(orderNumber(s)+' · '+c.name+' · '+label(d,get(d,'variants',l.variant_id)))+' · 可退 '+remaining+' 双</option>';
 }).join('');
 dlg.innerHTML=title+'<form id="returnForm"><label>原发货明细<select name="shipment_line_id" required><option value="">选原销售型号</option>'+options+'</select></label><div class="fields">'+field('quantity','退货双数','number','min="1" step="1" required')+field('refund','计划退款（元）','number','min="0" step=".01" value="0" required')+field('resale_price','折价再售单价','number','min="0" step=".01" required')+field('reason','退货原因','text','required maxlength="120"')+'</div><div class="actions"><button type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';
 const f=dlg.querySelector('form'),save=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]');
 const notice=f.querySelector('[data-return-save-status]'),item=f.elements.shipment_line_id,amount=f.elements.quantity;
 item.onchange=()=>{const max=item.options[item.selectedIndex]?.dataset.returnMax;if(max)amount.max=max;else amount.removeAttribute('max')};
 f.onsubmit=async ev=>{
  ev.preventDefault();if(save.disabled)return;
  const values={};for(const k of ['shipment_line_id','quantity','refund','resale_price','reason'])values[k]=f.elements[k].value;
  const report=message=>{notice.hidden=false;notice.textContent=message};
  save.disabled=true;close.disabled=true;report('正在保存到数据库…');
  try{
   await act(()=>requestReturn(d,values),report,()=>{returnView='pending';returnPageNo=1;dlg.close()});
  }finally{save.disabled=false;close.disabled=false}
 };
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
let filter='all';
function recordRows(){
 const purchaseRow=p=>{const ls=d.purchase_lines.filter(l=>l.purchase_id===p.id);return {kind:'purchase',type:'进货',id:p.id,docNo:orderNumber(p),date:p.created_at,title:get(d,'suppliers',p.supplier_id).name,status:'已入库',memo:p.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_cost,0)}};
 const saleRow=s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id);return {kind:'sale',type:'销售',id:s.id,docNo:orderNumber(s),date:s.created_at,title:get(d,'customers',s.customer_id).name,status:saleState(s),memo:s.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_price,0)}};
 const returnRow=r=>{const ls=d.return_lines.filter(l=>l.return_id===r.id),s=get(d,'sales',r.sale_id);return {kind:'return',type:'退货',id:r.id,sourceNo:orderLookupText(s),date:r.created_at,title:get(d,'customers',s.customer_id).name,status:r.status,memo:r.reason,lines:ls.map(l=>get(d,'sale_lines',get(d,'shipment_lines',l.shipment_line_id).sale_line_id)),qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.refund_amount,0)}};
 const shipmentRow=sh=>{const s=get(d,'sales',sh.sale_id),sl=d.shipment_lines.filter(l=>l.shipment_id===sh.id),ls=sl.map(l=>get(d,'sale_lines',l.sale_line_id));return {kind:'shipment',type:'发货',id:sh.id,docNo:orderNumber(sh),sourceNo:orderLookupText(s),date:sh.shipped_at||sh.created_at,title:get(d,'customers',s.customer_id).name,status:sh.status,memo:s.delivery_address||'',lines:ls,qty:sl.reduce((n,l)=>n+l.qty,0),amount:sl.reduce((n,l)=>n+l.qty*get(d,'sale_lines',l.sale_line_id).unit_price,0)}};
 return [...d.purchases.map(purchaseRow),...d.sales.map(saleRow),...d.shipments.map(shipmentRow),...d.returns.map(returnRow)].map(x=>({...x,products:[...new Set(x.lines.map(l=>label(d,get(d,'variants',l.variant_id))))]}));
}
const recordDateKey=beijingDateKey;
function recordDateRange(mode,day,month,from,to,now=new Date()){
 const today=recordDateKey(now),t=beijingClock(now),y=t.getUTCFullYear(),m=t.getUTCMonth();
 const key=(year,month,date)=>new Date(Date.UTC(year,month,date)).toISOString().slice(0,10);
 if(mode==='today')return [today,today];
 if(mode==='yesterday'){const d=key(y,m,t.getUTCDate()-1);return [d,d]}
 if(mode==='week')return [key(y,m,t.getUTCDate()-(t.getUTCDay()+6)%7),today];
 if(mode==='month')return [key(y,m,1),key(y,m+1,0)];
 if(mode==='lastmonth')return [key(y,m-1,1),key(y,m,0)];
 if(mode==='year')return [y+'-01-01',y+'-12-31'];
 if(mode==='day')return [day,day];
 if(mode==='pickmonth'&&/^\d{4}-\d{2}$/.test(month)){const [yy,mm]=month.split('-').map(Number);if(mm>=1&&mm<=12)return [month+'-01',key(yy,mm,0)]}
 if(mode==='custom')return [from,to];
 return ['',''];
}
function records(){
 root.innerHTML=head('业务记录')+'<div class="panel record-filters"><label>业务类型<select id="recordType"><option value="all">全部</option><option value="purchase">采购</option><option value="sale">销售</option><option value="shipment">发货</option><option value="return">退货</option></select></label><label>搜索<input id="recordSearch" placeholder="型号、客户、供应商或单号"></label><label style="grid-column:1/-1">日期范围（北京时间）<select id="recordPeriod"><option value="all">全部日期</option><option value="today">今天</option><option value="yesterday">昨天</option><option value="week">本周</option><option value="month">本月</option><option value="lastmonth">上月</option><option value="year">本年</option><option value="day">指定日期</option><option value="pickmonth">指定月份</option><option value="custom">自定义范围</option></select></label><div id="recordDates" style="grid-column:1/-1" hidden><div id="pickDay" hidden><label>日期<input type="date" id="recordDay"></label></div><div id="pickMonth" hidden><label>月份<input type="month" id="recordMonth"></label></div><div id="pickRange" class="fields" hidden><label>开始日期<input type="date" id="recordFrom"></label><label>结束日期<input type="date" id="recordTo"></label></div></div></div><div id="records"></div>';
 const f=document.getElementById('recordType'),search=document.getElementById('recordSearch'),host=document.getElementById('records');f.value=filter;let pageNo=1;const limit=15;const period=document.getElementById('recordPeriod'),day=document.getElementById('recordDay'),month=document.getElementById('recordMonth'),from=document.getElementById('recordFrom'),to=document.getElementById('recordTo');const today=recordDateKey(new Date());day.value=today;month.value=today.slice(0,7);from.value=today.slice(0,7)+'-01';to.value=today;
 const draw=()=>{filter=f.value;const key=search.value.trim().toLowerCase();const [start,end]=recordDateRange(period.value,day.value,month.value,from.value,to.value);if(start&&end&&start>end){host.innerHTML='<div class="empty">开始日期不能晚于结束日期</div>';return}const arr=recordRows().filter(x=>{const k=recordDateKey(x.date);return (!start||k>=start)&&(!end||k<=end)&&(filter==='all'||filter===x.kind)&&([x.title,x.memo,x.id,x.docNo||short(x.id),x.sourceNo,x.products.join(' ')].join(' ')).toLowerCase().includes(key)}).sort((a,b)=>b.date.localeCompare(a.date));const pages=Math.max(1,Math.ceil(arr.length/limit));pageNo=Math.min(pageNo,pages);
 const rows=arr.slice((pageNo-1)*limit,pageNo*limit).map(x=>{const date=recordDateKey(x.date).slice(5),t=beijingClock(x.date),time=Number.isFinite(+t)?t.toISOString().slice(11,16):'';const product=x.products[0]||'';return '<tr><td><b>'+e(x.type)+'</b><small title="'+e(recordDateKey(x.date)+' '+time+' 北京时间')+'">'+e(date)+' '+e(time)+'</small></td><td><b>'+e(x.title)+'</b><small title="'+e(x.products.join('；'))+'">'+e(product)+(x.products.length>1?' 等'+x.products.length+'款规格':'')+'</small><small>'+e(x.docNo||short(x.id))+'</small></td><td class="numeric">'+x.qty+'</td><td class="numeric">'+(x.kind==='return'?'<small>退款</small>':'')+e(fmt(x.amount))+'</td><td><small class="record-status '+(x.status.startsWith('待')?'record-pending':'')+'">'+e(x.status)+'</small>'+btn('详情','detail:'+x.kind+':'+x.id)+(x.kind==='sale'?shipmentActions(get(d,'sales',x.id)):'')+'</td></tr>'}).join('');
 host.innerHTML='<div class="record-count">共 '+arr.length+' 条记录</div>'+(arr.length?'<div class="record-list"><table><colgroup><col style="width:18%"><col style="width:29%"><col style="width:11%"><col style="width:20%"><col style="width:22%"></colgroup><thead><tr><th>类型/日期</th><th>往来单位/商品</th><th>双数</th><th>金额</th><th>状态/详情</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">暂无匹配记录</div>')+(pages>1?'<div class="row record-paging"><button type="button" class="secondary" id="prevPage" '+(pageNo===1?'disabled':'')+'>上一页</button><small>'+pageNo+' / '+pages+'</small><button type="button" class="secondary" id="nextPage" '+(pageNo===pages?'disabled':'')+'>下一页</button></div>':'');
 const prev=document.getElementById('prevPage'),next=document.getElementById('nextPage');if(prev)prev.onclick=()=>{pageNo--;draw()};if(next)next.onclick=()=>{pageNo++;draw()};
 };const reset=()=>{pageNo=1;draw()};f.onchange=reset;search.oninput=reset;period.onchange=()=>{const mode=period.value;document.getElementById('recordDates').hidden=!['day','pickmonth','custom'].includes(mode);document.getElementById('pickDay').hidden=mode!=='day';document.getElementById('pickMonth').hidden=mode!=='pickmonth';document.getElementById('pickRange').hidden=mode!=='custom';reset()};for(const input of [day,month,from,to])input.onchange=reset;draw();
}
function purchaseDetail(id,flow){
 const p=get(d,'purchases',id),supplier=get(d,'suppliers',p.supplier_id),items=d.purchase_lines.filter(l=>l.purchase_id===id);
 const groups=new Map(),productNames=new Map(),lotsById=new Map(items.map(l=>[l.id,l]));
 let pairs=0,total=0;
 for(const l of items){
  const price=cents(l.unit_cost),key=JSON.stringify([l.variant_id,price]);
  if(!groups.has(key))groups.set(key,{variant:l.variant_id,price,qty:0});
  groups.get(key).qty+=l.qty;pairs+=l.qty;total+=l.qty*price;
 }
 const rows=[...groups.values()].map(l=>{
  const v=get(d,'variants',l.variant),model=get(d,'products',v.product_id);
  if(model.name)productNames.set(model.id,[model.sku,model.name]);
  return '<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+'/'+v.size)+'</span></th><td>'+e(l.qty)+'</td><td>'+e(fmt(yuan(l.price)))+'</td><td>'+e(fmt(yuan(l.qty*l.price)))+'</td></tr>';
 }).join('');
 const boxed=boxBalances(d,id);
 const movements=d.inventory_movements.filter(m=>lotsById.has(m.lot_id)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const history='<details class="purchase-detail-more"><summary>关联出入库 · '+movements.length+' 条</summary>'+
  (movements.length?movements.map(m=>{
   const l=lotsById.get(m.lot_id),v=get(d,'variants',l.variant_id);
   return '<div class="purchase-flow-item"><small>'+e(label(d,v)+(l.box_no?' · 第 '+l.box_no+' 箱':''))+'</small>'+flow(m)+'</div>';
  }).join(''):'<p class="meta">暂无记录</p>')+'</details>';
 const date=beijingDateKey(p.created_at),clock=beijingClock(p.created_at);
 const entered=date?date+' '+clock.toISOString().slice(11,16):'日期未记录';
 const slip=receiptData(d,'purchase',id);
 return '<section class="purchase-detail"><dl class="purchase-detail-meta"><div><dt>进货单号</dt><dd>'+e(orderNumber(p))+'</dd></div><div><dt>供应商</dt><dd>'+e(supplier.name)+'</dd></div><div><dt>入库时间（北京时间）</dt><dd>'+e(entered)+'</dd></div>'+(p.notes?'<div><dt>备注</dt><dd>'+e(p.notes)+'</dd></div>':'')+'</dl>'+
  '<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="入库商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="入库商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
  '<div class="purchase-detail-total"><div><span>合计 <b>'+e(pairs)+' 双</b></span><strong>'+e(fmt(yuan(total)))+'</strong></div>'+receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp)+'</div>'+
  (boxed.length?'<details class="purchase-detail-more"><summary>整箱明细 · '+boxed.length+' 箱</summary>'+boxed.map(b=>boxCard(b)).join('')+'</details>':'')+
  history+(productNames.size?'<details class="purchase-detail-more"><summary>商品名称</summary>'+[...productNames.values()].map(([sku,name])=>'<p><b>'+e(sku)+'</b> '+e(name)+'</p>').join('')+'</details>':'')+'</section>';
}
function saleDetail(id,fieldRow,link){
 const sale=get(d,'sales',id),customer=get(d,'customers',sale.customer_id),items=d.sale_lines.filter(l=>l.sale_id===id);
 const groups=new Map(),productNames=new Map();
 let pairs=0,total=0;
 for(const l of items){
  const price=cents(l.unit_price),key=JSON.stringify([l.variant_id,price,l.condition]);
  if(!groups.has(key))groups.set(key,{variant:l.variant_id,price,condition:l.condition,qty:0});
  groups.get(key).qty+=l.qty;pairs+=l.qty;total+=l.qty*price;
 }
 const rows=[...groups.values()].map(l=>{
  const v=get(d,'variants',l.variant),model=get(d,'products',v.product_id);
  if(model.name)productNames.set(model.id,[model.sku,model.name]);
  return '<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+'/'+v.size+(l.condition==='折价'?' 折价':''))+'</span></th><td>'+e(l.qty)+'</td><td>'+e(fmt(yuan(l.price)))+'</td><td>'+e(fmt(yuan(l.qty*l.price)))+'</td></tr>';
 }).join('');
 const slip=receiptData(d,'sale',id), shipments=d.shipments.filter(sh=>sh.sale_id===id), returns=d.returns.filter(r=>r.sale_id===id);
 const source=lotSupplierLookup(d),supplierNames=new Map(d.suppliers.map(x=>[x.id,x.name]));
 const origins=new Map(d.inventory_movements.filter(m=>m.qty_delta>0).map(m=>[m.lot_id,m]));
 const folded=(title,body)=>'<details class="purchase-detail-more"><summary>'+e(title)+'</summary>'+body+'</details>';
 const delivery=fieldRow('收货人',sale.recipient||'未填写')+fieldRow('电话',sale.phone||'未填写')+fieldRow('地址',sale.delivery_address||'未填写')+(sale.notes?fieldRow('备注',sale.notes):'');
 const shipping=shipments.length?shipments.map(sh=>'<p>'+e(sh.status+' · '+dt(sh.shipped_at||sh.created_at))+' '+link('查看发货','shipment',sh.id)+'</p>').join(''):'<p class="meta">暂无发货记录</p>';
 const returning=returns.length?returns.map(r=>'<p>'+link(r.status+' · '+short(r.id),'return',r.id)+'</p>').join(''):'<p class="meta">暂无退货记录</p>';
 const lotsInfo=items.map(l=>{
  const m=origins.get(l.lot_id);
  const origin=m?.purchase_line_id?link('查看原采购','purchase',get(d,'purchase_lines',m.purchase_line_id).purchase_id):m?.return_line_id?link('查看退货来源','return',get(d,'return_lines',m.return_line_id).return_id):'';
  return '<div class="record"><p>'+e(label(d,get(d,'variants',l.variant_id))+' · '+l.qty+' 双 · '+l.condition)+'</p><small>'+e('供货商：'+(supplierNames.get(source(l.lot_id))||'未记录'))+'</small>'+(origin?'<div class="actions">'+origin+'</div>':'')+'</div>';
 }).join('');
 return '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>销售单号</dt><dd>'+e(orderNumber(sale))+'</dd></div><div><dt>客户</dt><dd>'+e(customer.name)+'</dd></div><div><dt>状态</dt><dd>'+e(saleState(sale))+'</dd></div></dl>'+
  '<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="销售商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="销售商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
  '<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+' 双</b></span><strong>'+e(fmt(yuan(total)))+'</strong></div>'+receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp)+'</div>'+
  folded('收货资料及备注',delivery)+folded('发货记录 · '+shipments.length+' 条',shipping)+folded('退货记录 · '+returns.length+' 条',returning)+
  folded('商品名称及供货来源',[...productNames.values()].map(([sku,name])=>'<p><b>'+e(sku)+'</b> '+e(name)+'</p>').join('')+lotsInfo)+'</section>';
}
function shipmentNumberField(sh){
 return '<div class="detail-field shipment-number-field"><span>发货单号</span><div class="shipment-number-copy"><b>'+e(orderNumber(sh))+'</b><button type="button" class="secondary" data-action="shipment-no-copy:'+e(sh.id)+'" aria-label="复制发货单号">复制</button></div></div>'+
  '<input class="shipment-copy-fallback" aria-label="发货单号" type="text" readonly hidden><p id="shipmentCopyStatus" class="meta" role="status" aria-live="polite" hidden></p>';
}
async function copyShipmentNumber(id,button){
 const number=orderNumber(get(d,'shipments',id)),status=dlg.querySelector('#shipmentCopyStatus'),fallback=dlg.querySelector('.shipment-copy-fallback');
 if(!status||!fallback||button.disabled)return;
 const report=message=>{status.hidden=false;status.textContent=message};
 button.disabled=true;
 try{
  if(typeof navigator.clipboard?.writeText!=='function')throw Error('clipboard unavailable');
  await navigator.clipboard.writeText(number);
  if(fallback.isConnected)fallback.hidden=true;
  report('发货单号已复制');
 }catch{
  if(!fallback.isConnected)return;
  fallback.value=number;fallback.hidden=false;fallback.focus({preventScroll:true});fallback.select();
  let copied=false;
  try{copied=typeof document.execCommand==='function'&&document.execCommand('copy')}catch{}
  if(copied){fallback.hidden=true;button.focus({preventScroll:true});report('发货单号已复制')}
  else report('已选中单号，请用手机的复制菜单。');
 }finally{button.disabled=false}
}
function showDetail(kind,id){let h='';const stampBeside=content=>detailWithSeal(d,kind,id,content);const titles={purchase:'采购入库详情',sale:'销售订单详情',shipment:'库房发货详情',return:'退货业务详情',variant:'库存商品详情'};const fieldRow=(k,v)=>'<div class="detail-field"><span>'+e(k)+'</span><b>'+e(v??'—')+'</b></div>';const product=v=>{const p=get(d,'products',v.product_id);return fieldRow('型号',p.sku)+fieldRow('商品名称',p.name)+fieldRow('颜色',v.color)+fieldRow('尺码',v.size)};const lines=(title,arr,render)=>'<h2>'+title+'</h2>'+(arr.length?arr.map(render).join(''):'<p class="meta">暂无记录</p>');const link=(t,k,i)=>btn(t,'detail:'+k+':'+i);const flow=l=>'<div class="record"><p>'+e(l.qty_delta>0?'入库':'出库')+' · '+Math.abs(l.qty_delta)+' 双 · '+e(l.condition)+'</p><div class="meta">'+dt(l.created_at)+'</div><div class="actions">'+(l.purchase_line_id&&kind!=='purchase'?link('查看采购','purchase',get(d,'purchase_lines',l.purchase_line_id).purchase_id):'')+(l.shipment_line_id?link('查看销售','sale',get(d,'shipments',get(d,'shipment_lines',l.shipment_line_id).shipment_id).sale_id):'')+(l.return_line_id?link('查看退货','return',get(d,'return_lines',l.return_line_id).return_id):'')+'</div></div>';
if(kind==='purchase')h=purchaseDetail(id,flow);
if(kind==='sale')h=saleDetail(id,fieldRow,link);
if(kind==='shipment'){const sh=get(d,'shipments',id),s=get(d,'sales',sh.sale_id),c=get(d,'customers',s.customer_id);h=shipmentNumberField(sh)+fieldRow('销售单号',orderNumber(s))+fieldRow('客户',c.name)+fieldRow('状态',sh.status)+fieldRow('发货时间（北京时间）',beijingDateKey(sh.shipped_at||sh.created_at)?beijingClock(sh.shipped_at||sh.created_at).toISOString().slice(0,19).replace('T',' '):'日期未记录')+fieldRow('收货人',s.recipient||'未填写')+fieldRow('电话',s.phone||'未填写')+fieldRow('收货地址',s.delivery_address||'未填写')+stampBeside(lines('发货商品',d.shipment_lines.filter(l=>l.shipment_id===id),l=>{const sl=get(d,'sale_lines',l.sale_line_id);return '<p>'+e(label(d,get(d,'variants',sl.variant_id)))+' · '+l.qty+' 双</p>'})+'<div class="actions">'+link('查看原销售','sale',s.id)+'</div>')}
if(kind==='return'){let r=get(d,'returns',id),l=d.return_lines.find(x=>x.return_id===id);const f=returnRefundInfo(d,id);h=fieldRow('退货单号',short(id))+fieldRow('状态',r.status)+fieldRow('退货原因',r.reason)+fieldRow('退货数量',l.qty+' 双')+fieldRow('计划退款',fmt(f.request))+fieldRow('实际已退',fmt(f.paid))+fieldRow('退款状态',f.status)+(f.canRecord?btn('登记已退款','refund:'+id,''):'')+fieldRow('折价单价',fmt(l.resale_price))+link('查看原销售','sale',r.sale_id)+stampBeside(lines('回补及再次出库',d.inventory_movements.filter(m=>m.lot_id===l.id),flow))}
if(kind==='variant'){let v=get(d,'variants',id);const supply=screen==='stock'?stockQuery.supplier:'',source=supply?lotSupplierLookup(d):null,belongs=l=>!source||source(l.lot_id)===supply;
 const inv=stockBySupplier(d,supply).find(x=>x.id===id)||{physical:0,available:0,discounted:0};
 const p=get(d,'products',v.product_id);h=product(v)+(supply?fieldRow('供货商（当前筛选）',get(d,'suppliers',supply).name):'')+fieldRow('鞋类',shoeCategories.includes(p.category)?p.category:'未标记')+fieldRow('品牌',p.brand||'未标记')+'<div class="actions">'+btn('标记鞋类／品牌','shoe-category:'+id)+'</div>'+fieldRow('实物库存',inv.physical+' 双')+fieldRow('可用库存',inv.available+' 双')+fieldRow('折价库存',inv.discounted+' 双')+lines('待发货锁定',d.sale_lines.filter(l=>l.variant_id===id&&belongs(l)&&get(d,'sales',l.sale_id).status==='待发货'),l=>'<p>'+l.qty+' 双 · '+link('查看销售','sale',l.sale_id)+'</p>')+lines('库存流水',d.inventory_movements.filter(x=>x.variant_id===id&&belongs(x)),flow)}
const photos=d.attachments.filter(a=>a.business_type===kind&&a.business_id===id&&typeof a.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo));if(photos.length)h+='<h2>附件照片</h2>'+photos.map(a=>'<img class="photo" alt="订单照片" src="'+e(a.photo)+'">').join('');dlg.innerHTML='<style>#detail .detail-field{display:grid;grid-template-columns:minmax(76px,32%) 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee;font-size:14px}#detail .detail-field span{color:#65756a}#detail .detail-field b{text-align:right;overflow-wrap:anywhere;font-weight:600}#detail h2{font-size:16px;margin:16px 0 6px}#detail .record{border:0;box-shadow:none;border-radius:0;padding:8px 0;margin:0;border-bottom:1px solid #e4e9e6}#detail .record .record{padding-left:8px}#detail .detail-head{position:sticky;top:0;background:white;z-index:1;padding:4px 0 10px;border-bottom:1px solid #e4e9e6;margin-bottom:8px}#detail .detail-head strong{font-size:19px}#detail .photo{max-width:96px;max-height:96px;object-fit:cover;cursor:zoom-in}</style><div class="row detail-head'+(kind==='purchase'||kind==='sale'?' purchase-detail-head':'')+'"><strong>'+e(titles[kind]||'业务详情')+'</strong>'+(SLIP_TYPES[kind]?'<div class="actions" style="margin:0">'+btn(kind==='purchase'||kind==='sale'?'单据预览':SLIP_TYPES[kind].title+'预览','receipt:'+kind+':'+id)+btn('关闭','close')+'</div>':btn('关闭','close'))+'</div>'+h;dlg.querySelectorAll('.photo').forEach(img=>img.onclick=()=>{const full=img.style.maxWidth==='100%';img.style.maxWidth=full?'96px':'100%';img.style.maxHeight=full?'96px':'none';img.style.objectFit=full?'cover':'contain'});if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
dlg.addEventListener('cancel',ev=>{if(saving)ev.preventDefault()});
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.go){route(b.dataset.go);return}const a=b.dataset.action;if(!a||['add','remove','add-box','box-pick'].includes(a))return;if(a==='close'){dlg.close();return}if(a==='stock-boxes'){route('stockboxes');return}if(a==='stock-sizes'){route('stock');return}if(a==='finance'){route('finance');return}if(a==='return-new'){newReturnDialog();return}if(a==='visit-private'){V3Visit.open();return}if(a==='customers'||a==='suppliers'){route(a);return}if(a.startsWith('records')){filter=a.split('-')[1]||'all';route('records');return}const [t,x,y]=a.split(':');if(t==='shoe-category'){editShoeCategory(x);return}if(t==='detail'){showDetail(x,y);return}if(t==='receipt'){showBusinessReceipt(x,y);return}if(t==='receipt-print'){window.print();return}if(t==='partynew'){partyEditor(x);return}if(t==='partyedit'){partyEditor(x,y);return}if(t==='customer'){partyEditor('customers',x);return}if(t==='address'){editDelivery('sale',x);return}if(t==='notify'){const s=get(d,'sales',x);if(!s.delivery_address){editDelivery('sale',x);return}if(confirm('将此订单加入库房待发货队列？暂不会自动发微信。'))act(()=>notifyWarehouse(d,x));return}if(t==='ship'&&confirm('确认仓库已配货并发出？'))act(()=>ship(d,x));if(t==='refund'){refundDialog(x);return}if(t==='approve'&&confirm('确认收到鞋？会回补折价库存，不会登记退款。'))act(()=>decide(d,x,true));if(t==='reject'&&confirm('确认拒绝？'))act(()=>decide(d,x,false));if(t==='wechat'){warehouseReminder(x);return}if(t==='shipment-no-copy'){copyShipmentNumber(x,b);return}});
authGate();


'use strict';
// A storefront sales mark, not a payment confirmation or legal seal.
const RECEIPT_SHOP_NAME='百玲鞋业';
// Approved sample: SVG outlines keep the Song-style mark identical on phones and print.
const SEAL_ISSUER='沈阳南塔鞋城百玲鞋业';
const SEAL_GLYPHS={".":["M168 -16C214 -16 249 20 249 65C249 110 214 147 168 147C121 147 86 110 86 65C86 20 121 -16 168 -16Z",167.5,65.5,335,-16,147],"0":["M297 -16C428 -16 549 99 549 372C549 642 428 757 297 757C164 757 44 642 44 372C44 99 164 -16 297 -16ZM297 17C231 17 174 96 174 372C174 645 231 723 297 723C361 723 420 644 420 372C420 97 361 17 297 17Z",296.5,370.5,593,-16,757],"1":["M57 0 432 -2V27L319 47C317 110 316 173 316 235V580L320 741L305 752L54 693V659L181 676V235L179 47L57 30Z",243.0,375.0,466,-2,752],"2":["M61 0H544V105H132C184 154 235 202 266 229C440 379 522 455 522 558C522 676 450 757 300 757C178 757 69 697 59 584C69 561 91 545 116 545C144 545 172 560 182 618L204 717C221 722 238 724 255 724C337 724 385 666 385 565C385 463 338 396 230 271C181 214 122 146 61 78Z",301.5,378.5,594,0,757],"3":["M274 -16C434 -16 537 66 537 189C537 294 480 369 332 390C461 418 514 491 514 580C514 684 439 757 292 757C179 757 80 709 72 597C81 578 99 568 121 568C153 568 179 583 188 628L208 719C224 722 239 724 254 724C334 724 381 672 381 575C381 460 318 405 227 405H191V367H232C340 367 397 304 397 189C397 79 338 17 232 17C213 17 197 19 183 24L163 115C154 172 133 190 99 190C75 190 53 177 43 149C56 44 135 -16 274 -16Z",290.0,370.5,593,-16,757],"4":["M335 -16H455V177H567V265H455V753H362L33 248V177H335ZM84 265 219 474 335 654V265Z",300.0,368.5,593,-16,753],"5":["M261 -16C427 -16 543 70 543 219C543 366 443 443 283 443C236 443 193 438 151 424L166 635H519V741H128L104 391L132 375C167 387 202 394 242 394C338 394 400 331 400 213C400 86 338 17 238 17C213 17 195 20 177 27L159 119C152 170 132 189 97 189C72 189 49 176 39 150C51 47 132 -16 261 -16Z",291.0,362.5,594,-16,741],"6":["M308 -16C456 -16 551 88 551 227C551 360 479 451 352 451C287 451 232 429 188 385C213 557 325 689 518 733L513 757C232 729 45 526 45 285C45 97 147 -16 308 -16ZM185 352C221 387 260 400 301 400C377 400 419 336 419 216C419 80 371 17 309 17C232 17 183 111 183 310Z",298.0,370.5,594,-16,757],"7":["M149 0H261L522 674V741H58V635H464L140 9Z",290.0,370.5,588,0,741],"8":["M285 -16C448 -16 541 65 541 190C541 284 487 352 366 410C474 458 514 520 514 586C514 679 444 757 301 757C171 757 72 680 72 561C72 471 119 397 220 347C112 306 54 245 54 158C54 56 131 -16 285 -16ZM344 421C214 478 185 540 185 604C185 677 239 723 298 723C368 723 407 666 407 590C407 521 389 470 344 421ZM244 337C379 277 419 217 419 143C419 65 375 17 295 17C214 17 166 70 166 174C166 243 188 289 244 337Z",297.5,370.5,594,-16,757],"9":["M106 -19C379 38 550 215 550 446C550 640 454 757 291 757C156 757 44 671 44 511C44 372 136 291 263 291C321 291 369 308 402 336C373 174 278 70 100 9ZM408 369C381 346 351 335 315 335C232 335 177 407 177 528C177 662 230 724 294 724C363 724 413 652 413 462C413 429 411 398 408 369Z",297.0,369.0,596,-19,757],"专":["M757 769 693 685H511L540 792C566 790 577 801 583 812L425 859C417 818 403 755 384 685H96L104 656H376C361 601 345 543 328 489H38L46 460H319C304 412 289 368 275 332C261 325 247 316 237 308L353 235L400 289H657C629 234 583 161 543 105C471 132 371 151 237 151L231 139C363 95 538 -7 620 -99C720 -117 742 12 573 92C654 142 743 209 798 261C821 263 832 265 840 274L728 382L659 317H402L446 460H932C946 460 957 465 960 476C916 518 839 579 839 579L773 489H454L503 656H845C859 656 869 661 872 672C829 712 757 769 757 769Z",499.0,379.149,1000,-100.70104519353863,859],"业":["M101 640 87 634C142 508 202 338 208 200C322 90 402 372 101 640ZM849 104 781 5H674V163C770 296 865 462 917 572C940 570 952 578 958 590L800 643C771 525 723 364 674 228V792C697 795 704 804 706 818L558 832V5H450V794C473 797 480 806 482 820L334 834V5H41L49 -23H945C959 -23 970 -18 973 -7C929 37 849 104 849 104Z",507.0,405.5,1000,-23,834],"出":["M930 327 782 340V33H554V429H734V373H754C798 373 848 392 848 400V710C872 714 880 723 881 735L734 749V458H554V799C580 803 588 812 590 827L435 842V458H263V712C289 716 298 724 300 735L152 750V469C140 461 128 450 120 440L235 372L270 429H435V33H216V305C242 309 251 317 253 328L103 343V45C91 36 79 25 71 16L188 -54L223 5H782V-79H803C846 -79 896 -60 896 -51V301C921 305 928 314 930 327Z",500.5,381.5,1000,-79,842],"南":["M325 498 316 493C340 458 364 402 364 354C450 280 553 448 325 498ZM596 838 441 851V704H40L49 676H441V544H250L121 596V-90H140C190 -90 241 -62 241 -48V515H773V56C773 43 768 35 751 35C725 35 622 43 621 43V28C673 21 695 7 712 -11C728 -28 733 -55 737 -92C874 -80 893 -34 893 44V496C914 500 927 509 934 516L818 605L763 544H560V676H934C949 676 961 681 964 692C915 733 836 791 836 791L767 704H560V810C587 814 594 824 596 838ZM656 388 607 330H550C591 367 633 414 661 448C683 447 695 455 699 466L566 504C556 453 538 382 522 330H284L292 302H441V181H262L270 153H441V-59H461C520 -59 554 -39 555 -34V153H727C741 153 751 158 754 169C716 202 655 248 655 248L601 181H555V302H720C734 302 744 307 746 318C711 348 656 388 656 388Z",502.0,379.5,1000,-92,851],"售":["M451 860 442 854C471 821 500 767 506 719C605 644 708 835 451 860ZM784 777 723 700H310L304 702C323 727 340 752 356 777C378 774 392 783 397 793L246 854C201 721 120 575 33 487L44 478C93 504 139 537 182 574V260H203H207V-90H224C270 -90 321 -64 321 -54V-14H717V-81H736C775 -81 832 -59 833 -52V169C856 174 871 184 878 193L761 282L706 220H328L224 261C269 267 296 292 296 300V316H912C926 316 938 321 940 332C896 371 824 423 824 423L761 345H592V437H837C851 437 862 442 865 453C824 488 760 537 760 537L703 466H592V555H833C847 555 857 560 860 571C821 606 756 654 756 654L699 584H592V672H870C884 672 895 677 898 688C855 725 784 777 784 777ZM717 15H321V192H717ZM480 345H296V437H480ZM480 466H296V555H480ZM480 584H296V672H480Z",486.5,385.0,1000,-90,860],"城":["M453 428H532C529 271 524 197 510 179C506 174 502 172 494 172L421 176C448 260 453 346 453 421ZM839 525C824 459 806 399 786 344C770 427 763 518 760 610H946C960 610 970 615 973 626C952 645 923 668 901 685C950 710 952 802 789 806C794 810 796 816 796 821L651 836C651 769 652 703 654 639H470L345 684V582C317 613 286 645 286 645L240 568V789C267 793 275 803 277 817L130 831V565H33L41 536H130V233C83 220 44 209 20 204L80 70C92 75 102 86 105 99C209 169 285 228 338 271C325 147 289 26 192 -76L201 -86C323 -17 386 76 419 171V163C446 156 469 143 480 129C490 117 493 93 493 72C528 73 558 79 581 98C620 131 628 219 632 413C651 416 663 423 669 430L574 508L523 457H453V610H656C663 459 679 319 717 195C654 87 573 5 467 -64L476 -79C587 -30 676 31 747 112C765 69 786 28 812 -10C842 -56 915 -109 966 -74C985 -61 979 -25 952 38L974 208L963 210C947 169 926 120 912 95C902 77 897 76 886 93C860 128 839 169 822 214C865 285 901 367 931 463C957 462 967 468 972 480ZM849 685 813 639H759C758 690 759 742 760 793L775 796C800 771 829 730 838 691ZM240 536H345V421C345 380 344 338 341 296L240 265Z",498.53,375.0,1000,-86,836],"塔":["M467 355 475 326H786C800 326 811 331 814 342C775 378 709 429 709 429L652 355ZM17 164 73 30C85 35 94 46 97 59C228 149 322 224 381 273L377 283L249 238V534H364C378 534 388 539 390 550C361 588 304 647 304 647L254 563H249V785C276 790 283 800 286 814L135 827V563H28L36 534H135V200C84 183 42 170 17 164ZM400 229V-90H419C477 -90 511 -65 511 -57V-9H754V-80H773C813 -80 868 -56 869 -48V181C890 186 904 195 910 203L798 287L744 229H525L400 281ZM754 20H511V201H754ZM664 577C707 466 801 377 909 324C914 370 943 418 989 434V447C883 468 742 510 677 587C687 588 695 589 700 591H719C758 591 806 609 806 617V697H954C968 697 978 702 981 712C947 749 887 804 887 804L835 725H806V813C827 817 833 825 835 836L700 848V725H560V814C581 817 586 825 588 836L453 848V725H318L326 697H453V581H471C494 581 519 588 537 595C491 496 386 375 284 304L290 293C439 351 594 462 664 577ZM560 697H700V612L560 644Z",503.0,379.0,1000,-90,848],"库":["M591 650 445 692C435 661 417 612 396 560H251L259 532H384C359 472 331 410 308 364C292 358 276 349 265 341L373 267L418 315H543V176H226L235 148H543V-89H564C625 -89 660 -65 661 -60V148H934C949 148 960 153 963 164C916 203 840 258 840 258L774 176H661V315H869C883 315 894 320 897 331C855 369 786 423 786 423L726 344H661V468C687 471 695 482 697 495L543 511V344H424C448 396 480 468 507 532H903C918 532 929 537 931 548C885 586 809 642 809 642L742 560H519L548 630C574 628 586 638 591 650ZM867 804 807 722H601C656 752 652 862 459 852L452 846C483 818 520 769 532 725L538 722H249L116 769V451C116 273 111 77 24 -77L35 -85C220 60 230 280 231 451V693H950C964 693 974 698 977 709C936 748 867 804 867 804Z",500.5,381.82,1000,-89,852.6402780990923],"沈":["M94 212C83 212 51 212 51 212V193C71 191 88 187 101 177C125 161 129 65 110 -39C117 -77 141 -90 164 -90C212 -90 245 -57 246 -6C249 84 208 120 207 175C206 201 212 236 218 269C229 325 284 553 316 677L299 680C141 270 141 270 123 233C113 212 108 212 94 212ZM34 608 26 602C58 566 93 508 101 456C201 382 296 573 34 608ZM94 834 86 827C122 789 164 728 178 673C286 602 375 807 94 834ZM771 479 634 491C637 535 639 579 640 625H828L807 486L817 480C853 512 907 568 939 603C959 604 969 606 977 615L878 711L820 653H641L643 802C668 806 678 815 681 830L527 845V653H410C405 671 398 690 390 710H379C375 645 354 597 324 573C231 451 465 396 417 625H527C523 346 490 114 263 -73L274 -88C514 38 596 210 625 415V37C625 -38 642 -60 732 -60H804C932 -60 974 -38 974 8C974 28 968 42 939 55L937 212H925C908 147 891 82 881 63C875 51 871 49 861 48C853 48 836 48 815 48H764C742 48 738 53 738 68V453C760 456 769 466 771 479Z",501.5,377.5,1000,-90,845],"玲":["M583 569 572 564C595 518 617 452 617 394C702 310 817 481 583 569ZM452 176 443 166C544 112 670 10 725 -78C821 -114 861 21 691 110C755 169 832 242 879 289C902 291 913 293 921 302L814 407L748 345H402L411 316H748C724 262 689 186 659 126C606 148 538 166 452 176ZM690 783C717 784 728 792 732 805L574 857C543 716 449 499 336 370L345 362C494 459 610 616 677 755C717 600 790 462 893 378C901 427 932 464 982 491L984 505C865 552 743 643 690 783ZM317 823 259 745H24L32 717H145V459H35L43 430H145V147C90 133 45 122 17 116L80 -16C92 -12 101 -1 104 12C248 96 346 163 410 209L406 220L258 178V430H366C379 430 389 435 391 446C364 480 313 531 313 531L269 459H258V717H394C408 717 419 722 421 733C383 770 317 823 317 823Z",500.5,386.517,1000,-83.96669150626558,857],"用":["M263 509H442V296H255C262 352 263 409 263 462ZM263 537V742H442V537ZM147 771V461C147 272 138 79 29 -73L40 -81C178 13 231 139 251 267H442V-76H463C523 -76 558 -52 558 -44V267H759V69C759 56 754 48 737 48C716 48 619 55 619 55V41C668 33 689 20 704 3C718 -14 723 -42 726 -78C859 -66 876 -22 876 57V720C899 725 914 734 921 743L803 836L748 771H281L147 818ZM759 509V296H558V509ZM759 537H558V742H759Z",475.0,377.5,1000,-81,836],"百":["M185 547V-83H204C255 -83 304 -55 304 -41V5H700V-78H719C762 -78 820 -52 821 -44V499C842 503 855 511 861 519L746 610L690 547H435C478 594 523 661 559 725H920C935 725 946 730 949 741C901 781 822 839 822 839L753 753H53L61 725H413C409 667 403 596 397 547H312L185 598ZM700 518V301H304V518ZM700 33H304V272H700Z",501.0,378.0,1000,-83,839],"章":["M414 859 406 854C427 830 450 789 455 751C551 683 654 858 414 859ZM838 186 774 105H558V209H686V166H707C748 166 806 190 806 198V423C825 427 837 434 842 441L731 526L677 468H312L187 517V147H204C253 147 305 173 305 184V209H437V105H46L54 77H437V-89H459C522 -89 558 -71 558 -66V77H928C943 77 953 82 956 93C911 131 838 186 838 186ZM686 439V354H305V439ZM686 238H305V325H686ZM801 817 739 735H95L104 706H613C602 663 585 607 567 564H386C441 585 455 679 284 706L276 700C294 670 314 624 314 580C323 572 331 567 340 564H37L45 535H940C955 535 966 540 969 551C926 591 855 646 855 646L793 564H603C646 591 690 624 718 651C741 649 752 657 757 669L628 706H887C901 706 912 711 915 722C872 761 801 817 801 817Z",503.0,385.0,1000,-89,859],"货":["M603 292 449 323C444 114 430 12 44 -67L50 -84C332 -53 453 0 509 78C659 37 764 -23 823 -68C936 -145 1122 69 521 96C549 144 557 202 565 270C588 270 599 280 603 292ZM305 84V361H697V85H717C755 85 814 105 815 112V345C833 348 845 356 851 363L740 447L688 389H312L189 438V47H206C254 47 305 73 305 84ZM415 796 274 855C231 756 135 626 26 544L35 533C96 556 155 587 207 623V434H227C271 434 316 454 318 461V669C335 672 345 678 349 687L307 702C335 728 359 755 378 780C402 779 411 786 415 796ZM648 837 506 849V625C451 591 394 560 339 535L344 523C398 537 453 553 506 572V543C506 470 531 451 635 451H747C924 451 968 464 968 511C968 530 959 542 927 553L923 638H912C897 598 882 566 873 555C865 548 856 546 843 545C828 544 794 544 758 544H655C622 544 616 548 616 563V614C702 650 780 689 837 726C870 721 887 726 895 737L755 815C721 779 673 739 616 698V812C637 814 646 823 648 837Z",497.0,385.189,1000,-84.62145855439252,855],"进":["M93 828 83 823C126 765 176 681 191 608C302 528 393 746 93 828ZM854 706 799 625H782V805C808 809 815 819 818 833L675 847V625H557V806C582 809 590 819 593 833L448 847V625H332L340 596H448V454L447 395H304L312 366H445C438 257 415 167 355 88L364 80C485 150 536 246 551 366H675V61H695C735 61 782 85 782 97V366H956C970 366 980 371 983 382C946 421 880 479 880 479L822 395H782V596H928C942 596 951 601 954 612C918 651 854 706 854 706ZM555 395C556 414 557 434 557 454V596H675V395ZM162 128C117 100 60 63 18 39L100 -84C108 -79 113 -70 110 -61C145 -2 198 76 219 110C232 129 242 131 255 110C331 -20 416 -65 629 -65C716 -65 826 -65 895 -65C901 -17 927 24 973 36V48C864 41 774 41 666 40C448 40 345 57 271 146V450C299 455 314 463 322 472L203 568L147 494H29L35 466H162Z",500.5,381.5,1000,-84,847],"退":["M92 828 83 823C125 765 174 680 189 608C298 529 389 744 92 828ZM573 391 563 383C651 312 764 198 808 102C901 52 954 185 791 298C836 314 890 332 920 345C941 339 951 342 956 350L839 439C848 444 854 448 854 450V732C875 736 888 745 895 753L783 838L730 779H525L407 825V231C407 208 403 198 369 175L444 66C453 72 462 81 469 94C567 150 648 206 690 236L687 248L520 209V450H740V418H759C782 418 812 427 832 436C813 405 784 357 758 319C711 346 650 371 573 391ZM520 751H740V631H520ZM520 479V602H740V479ZM166 120C123 94 71 59 31 38L111 -83C119 -77 123 -69 121 -59C154 -2 206 71 226 105C238 122 248 125 262 106C339 -19 423 -64 629 -64C716 -64 824 -64 892 -64C897 -17 923 24 968 34V47C860 40 771 40 666 39C457 39 353 57 277 139V447C305 452 320 460 328 469L207 567L151 492H41L47 463H166Z",499.5,377.5,1000,-83,838],"销":["M962 738 828 806C815 748 781 644 751 574L762 564C820 612 885 679 924 724C948 722 957 728 962 738ZM413 787 403 781C439 731 477 657 484 592C578 515 672 707 413 787ZM795 210H531V345H795ZM260 779C286 781 296 789 299 802L147 850C131 745 77 564 18 464L28 457C50 475 71 495 91 516L96 498H160V332H24L32 304H160V96C160 76 152 67 109 33L220 -67C229 -58 237 -42 241 -22C318 67 380 150 409 194L403 203C357 174 311 146 269 122V304H407C412 304 416 305 419 306V-89H436C486 -89 531 -63 531 -50V182H795V55C795 43 791 36 775 36C753 36 671 42 671 42V28C714 21 733 7 747 -9C760 -27 764 -53 767 -89C892 -78 908 -34 908 43V485C928 489 943 498 949 505L837 591L785 532H723V811C747 815 754 824 756 836L612 849V532H537L419 581V335C385 368 341 405 341 405L289 332H269V498H381C395 498 406 503 408 514C373 549 314 600 314 600L261 527H101C142 573 179 625 209 676H401C415 676 425 681 428 692C392 726 333 776 333 776L281 705H225C239 730 251 755 260 779ZM795 374H531V504H795Z",490.0,380.5,1000,-89,850],"阳":["M436 765V741L332 838L270 778H197L74 825V-90H94C150 -90 184 -62 184 -53V749H277C263 670 236 555 216 490C271 425 291 349 291 282C291 252 283 235 269 228C261 223 255 222 245 222C234 222 203 222 185 222V210C208 205 225 195 232 184C241 168 246 124 246 89C363 92 402 152 401 248C401 329 354 428 242 492C297 553 364 656 402 717C417 717 428 718 436 722V-88H456C514 -88 549 -63 549 -54V16H797V-72H817C875 -72 916 -44 916 -37V724C939 729 952 738 961 746L851 835L792 765H562L436 813ZM549 381H797V45H549ZM549 410V737H797V410Z",517.5,374.0,1000,-90,838],"鞋":["M624 844V672H474L482 643H624V455H493L397 528L349 477H316V536H323C362 536 406 553 406 560V695H506C520 695 529 700 532 711C503 742 452 787 452 787L409 724H406V808C429 811 436 820 438 833L305 845V724H216V812C240 816 247 825 249 837L110 850V724H30L38 695H110V528H129C158 528 191 537 206 545V477H168L61 520V198H76C118 198 163 221 163 229V246H204V144H30L38 115H204V-89H224C281 -89 316 -65 316 -58V115H491C505 115 515 120 518 131C480 164 419 210 419 210L366 144H316V246H358V215H376C409 215 461 233 462 239V435L466 436L469 427H946C961 427 971 432 974 443C932 479 864 531 864 531L803 455H745V643H922C936 643 946 648 949 659C911 694 848 742 848 742L793 672H745V802C772 806 780 816 781 830ZM216 695H305V592H216ZM624 416V239H474L482 211H624V-24H415L423 -52H953C967 -52 978 -47 980 -36C939 2 868 56 868 56L807 -24H744V211H925C939 211 949 216 952 227C912 263 846 316 846 316L788 239H744V379C767 383 774 391 775 403ZM163 275V449H212V275ZM358 275H308V449H358Z",505.0,380.5,1000,-89,850]};
const SEAL_STAR='250.00,191.00 261.23,225.55 297.55,225.55 268.17,246.90 279.39,281.45 250.00,260.10 220.61,281.45 231.83,246.90 202.45,225.55 238.77,225.55';
function sealArcPath(ch,i){
 const [path,cx,cy]=SEAL_GLYPHS[ch], angle=(i-4.5)*17.4,t=angle*Math.PI/180;
 const x=(250+136*Math.sin(t)).toFixed(3),y=(269-136*Math.cos(t)).toFixed(3);
 return '<path d="'+path+'" transform="translate('+x+' '+y+') rotate('+angle+') scale(.039 -.039) translate('+(-cx)+' '+(-cy)+')"/>';
}
function sealLine(value,y,size){
 const glyphs=Array.from(value,ch=>SEAL_GLYPHS[ch]);
 if(glyphs.some(x=>!x))return '<text x="250" y="'+y+'" text-anchor="middle" dominant-baseline="middle" font-family="serif" font-size="'+size+'">'+e(value)+'</text>';
 const scale=size/1000, width=glyphs.reduce((n,g)=>n+g[3],0)*scale;
 const mid=(Math.min(...glyphs.map(g=>g[4]))+Math.max(...glyphs.map(g=>g[5])))/2;
 let x=250-width/2;
 return glyphs.map(g=>{const p='<path d="'+g[0]+'" transform="translate('+x.toFixed(3)+' '+(y+mid*scale).toFixed(3)+') scale('+scale+' '+(-scale)+')"/>';x+=g[3]*scale;return p}).join('');
}
function receiptStamp(name,date,stampTitle='销售专用章'){
 const red='#a71921',dotDate=date.replace(/-/g,'.');
 return '<svg class="receipt-stamp" width="142" height="142" viewBox="60 79 380 380" role="img" aria-label="'+e(SEAL_ISSUER+' '+stampTitle+' '+date)+'" xmlns="http://www.w3.org/2000/svg"><circle cx="250" cy="269" r="179" fill="none" stroke="'+red+'" stroke-width="10.5"/><g fill="'+red+'"><g data-seal-name="'+e(SEAL_ISSUER)+'">'+Array.from(SEAL_ISSUER,sealArcPath).join('')+'</g><polygon points="'+SEAL_STAR+'"/><g data-seal-kind="'+e(stampTitle)+'">'+sealLine(stampTitle,312,42)+'</g><path d="M178 344H322" fill="none" stroke="'+red+'" stroke-width="1.2"/><g data-seal-date="'+e(dotDate)+'">'+sealLine(dotDate,376,29)+'</g></g></svg>';
}
const SLIP_TYPES={
 purchase:{title:'采购入库单',stamp:'进货专用章',dateLabel:'入库'},
 sale:{title:'销售单',stamp:'销售专用章',dateLabel:'开单'},
 shipment:{title:'出库单',stamp:'出库专用章',dateLabel:'出库'},
 return:{title:'退货单',stamp:'退货专用章',dateLabel:'退货'}
};
function receiptData(data,kind,id){
 const meta=SLIP_TYPES[kind];if(!meta)return null;
 let ref,party,when,lines,hasPrice=true,approved=true,status='',saleNumber='';
 if(kind==='purchase'){
  ref=get(data,'purchases',id);party=get(data,'suppliers',ref.supplier_id).name;when=ref.created_at;
  lines=data.purchase_lines.filter(l=>l.purchase_id===id).map(l=>({...l,price:l.unit_cost}));
 }else if(kind==='sale'){
  ref=get(data,'sales',id);party=get(data,'customers',ref.customer_id).name;when=ref.created_at;
  lines=data.sale_lines.filter(l=>l.sale_id===id).map(l=>({...l,price:l.unit_price}));
 }else if(kind==='shipment'){
  ref=get(data,'shipments',id);const sale=get(data,'sales',ref.sale_id);
  party=get(data,'customers',sale.customer_id).name;when=ref.shipped_at||ref.created_at;hasPrice=false;saleNumber=orderNumber(sale);
  lines=data.shipment_lines.filter(l=>l.shipment_id===id).map(l=>{const original=get(data,'sale_lines',l.sale_line_id);return {...l,variant_id:original.variant_id,condition:original.condition}});
 }else{
  ref=get(data,'returns',id);const sale=get(data,'sales',ref.sale_id);
  party=get(data,'customers',sale.customer_id).name;approved=ref.status==='已收货';
  when=approved?(ref.approved_at||ref.created_at):ref.created_at;status=ref.status;
  lines=data.return_lines.filter(l=>l.return_id===id).map(l=>{const shipped=get(data,'shipment_lines',l.shipment_line_id),original=get(data,'sale_lines',shipped.sale_line_id);return {...l,variant_id:original.variant_id,condition:'',sum:l.refund_amount}});
 }
 return {...meta,party,lines,hasPrice,approved,status,number:orderNumber(ref),saleNumber,date:fdate(when)||'日期未记录'};
}
function detailWithSeal(data,kind,id,content){
 const slip=receiptData(data,kind,id);
 if(!slip)return content;
 if(!slip.approved)return content+'<p class="meta">未确认收货，不加盖退货章。</p>';
 return '<div class="detail-with-seal"><div class="detail-seal-content">'+content+'</div>'+receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp)+'</div>';
}
function receiptMarkup(data,id,isDemo,kind='sale'){
 const {title,stamp,date,dateLabel,party,lines,hasPrice,approved,status,number,saleNumber}=receiptData(data,kind,id);
 if(kind==='sale')return paperSaleReceipt(data,isDemo,{stamp,date,party,lines,number});
 const counts=lines.reduce((n,l)=>n+l.qty,0);
 const rowAmount=l=>kind==='return'?cents(l.sum):l.qty*cents(l.price);
 const total=hasPrice?lines.reduce((n,l)=>n+rowAmount(l),0):0;
 const rows=lines.map(l=>{const v=get(data,'variants',l.variant_id),p=get(data,'products',v.product_id);return '<tr><td><b>'+e(p.sku)+'</b><small>'+e(v.color+' / '+v.size+(l.condition==='折价'?' · 折价':''))+'</small></td><td>'+e(l.qty)+'</td>'+(hasPrice?(kind==='return'?'':'<td>'+e(fmt(l.price))+'</td>')+'<td>'+e(fmt(yuan(rowAmount(l))))+'</td>':'')+'</tr>'}).join('');
 return '<article id="saleReceipt" class="sale-receipt"><header class="receipt-header"><div><strong>'+e(RECEIPT_SHOP_NAME)+'</strong><h2>'+e(title)+'</h2></div>'+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':'')+'</header><div class="receipt-meta"><span>'+(kind==='purchase'?'供应商':'客户')+'：'+e(party)+'</span><span>'+(kind==='purchase'?'进货单号':kind==='shipment'?'发货单号':'单号')+'：'+e(number)+'</span>'+(saleNumber?'<span>销售单号：'+e(saleNumber)+'</span>':'')+(status?'<span>状态：'+e(status)+'</span>':'')+'</div><table><thead><tr><th>型号</th><th>数量</th>'+(hasPrice?(kind==='return'?'<th>计划退款金额</th>':'<th>单价</th><th>金额</th>'):'')+'</tr></thead><tbody>'+rows+'</tbody></table><div class="receipt-total"><div class="receipt-summary"><div>合计 <b>'+e(counts)+' 双</b></div>'+(hasPrice?'<strong>'+e(fmt(yuan(total)))+'</strong>':'')+'<div class="receipt-summary-date">'+e(kind==='return'&&!approved?'申请':dateLabel)+'：'+e(date)+'</div></div>'+(approved?receiptStamp(RECEIPT_SHOP_NAME,date,stamp):'<span class="meta">未盖章</span>')+'</div></article>';
}
function paperSaleReceipt(data,isDemo,{stamp,date,party,lines,number}){
 const count=lines.reduce((n,l)=>n+l.qty,0),amountSum=lines.reduce((n,l)=>n+l.qty*cents(l.price),0);
 const rows=lines.map(l=>{const v=get(data,'variants',l.variant_id),model=get(data,'products',v.product_id);return '<tr><td><b>'+e(model.sku)+'</b><small>'+e(v.color+' / '+v.size+(l.condition==='折价'?' · 折价':''))+'</small></td><td>'+e(l.qty)+'</td><td>'+e(fmt(l.price))+'</td><td>'+e(fmt(yuan(l.qty*cents(l.price))))+'</td></tr>'}).join('');
 return '<article id="saleReceipt" class="sale-receipt paper-sale"><header class="receipt-header paper-heading"><div><strong>'+e(RECEIPT_SHOP_NAME)+'</strong><h2>销售单</h2></div>'+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':'')+'</header><div class="paper-number"><span>日期：'+e(date)+'</span><b>销售单号：'+e(number)+'</b></div><table><thead><tr><th>型号</th><th>数量</th><th>单价</th><th>金额</th></tr></thead><tbody>'+rows+'</tbody></table><div class="paper-sale-footer"><div class="paper-sale-buyer"><span>客户</span><b>'+e(party)+'</b></div><div class="paper-sale-total"><span>总金额 · '+e(count)+' 双</span><strong>'+e(fmt(yuan(amountSum)))+'</strong></div>'+receiptStamp(RECEIPT_SHOP_NAME,date,stamp)+'</div></article>';
}
function showBusinessReceipt(kind,id){
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn('返回详情','detail:'+kind+':'+id)+btn('打印 / 存 PDF','receipt-print','')+'</div>'+btn('关闭','close')+'</div>'+receiptMarkup(d,id,mode==='demo',kind);
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
