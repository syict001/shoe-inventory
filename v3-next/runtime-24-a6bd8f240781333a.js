"use strict";
const interfaceLanguage=(()=>{var _a,_b;const key="bailing-interface-language",locales={zh:"zh-CN",en:"en",ja:"ja"},dictionary=Object.create(null);for(const line of interfaceTranslations.trim().split(`
`)){const row=line.split("|");if(row.length!==3||!row[0]||dictionary[row[0]])throw Error("Invalid interface translation: "+line);dictionary[row[0]]={en:row[1],ja:row[2]}}const patterns=Object.keys(dictionary).sort((a,b)=>b.length-a.length),re=new RegExp(patterns.map(x=>x.replace(/[.*+?^$${}()|[\]\\]/g,"\\$&")).join("|"),"g"),textStates=new WeakMap,attrStates=new WeakMap,nativeLocale=typeof document>"u"?"zh":((_b=(_a=document.documentElement)==null?void 0:_a.lang)==null?void 0:_b.slice(0,2))||"zh";let language="zh",protect=Object.create(null),refs=[],workSource=()=>null;try{const pref=localStorage.getItem(key);["zh","en","ja"].includes(pref)&&(language=pref)}catch(e2){}const dataKeys=["name","sku","brand","color","size","notes","memo","reason","contact","phone","recipient","delivery_address","address","box_title","payment_method"],tables=["shops","products","variants","customers","suppliers","purchases","sales","returns","purchase_lines"];function syncProtection(){const d2=workSource(),next=tables.map(t=>d2==null?void 0:d2[t]);if(!next.every((t,i)=>t===refs[i])){refs=next,protect=Object.create(null);for(const table of next)for(const row of table||[])for(const field2 of dataKeys){const val=row[field2];if(typeof val!="string"||!/[\u3400-\u9fff]/.test(val)||!val.trim())continue;let n=protect;for(let i=0;i<val.length;i++)n=n[val[i]]||(n[val[i]]=Object.create(null));n.end=!0}}}function translate(text,userVisible=!1){if(language==="zh"||typeof text!="string"||!/[\u3400-\u9fff]/.test(text))return text;const substitute=s=>s.replace(/(共\s*)?(\d+)\s*单(?![号价])/g,(_m,total,n)=>language==="en"?(total?"Total: ":"")+n+(n==="1"?" order":" orders"):(total?"合計 ":"")+n+" 件").replace(/等(\d+)款规格/g,(_m,n)=>language==="en"?" and "+n+" variants":" ほか"+n+"規格").replace(re,m=>dictionary[m][language]);if(!userVisible)return substitute(text);let last=0,result="";for(let pos=0;pos<text.length;pos++){let n=protect,stop=-1,j=pos;for(;j<text.length&&(n=n[text[j++]]);)n.end&&(stop=j);stop<0||(result+=substitute(text.slice(last,pos))+text.slice(pos,stop),last=stop,pos=stop-1)}return result+substitute(text.slice(last))}const noTranslate='script,style,noscript,textarea,svg,#saleReceipt,#interfaceLanguage,[translate="no"]',attributes=["placeholder","aria-label","title","alt"];function paint(node){if(node.nodeType===3){const owner=node.parentElement;if(!owner||owner.closest(noTranslate))return;const current=node.data;let state=textStates.get(node);(!state||state.written!==current)&&(state={original:current,written:current}),state.written=translate(state.original,!0),textStates.set(node,state),current!==state.written&&(owner.tagName==="OPTION"&&!owner.hasAttribute("value")&&owner.setAttribute("value",owner.value),node.data=state.written);return}if(node.nodeType!==1||node.closest(noTranslate)||node.hasAttribute("contenteditable"))return;let states=attrStates.get(node);for(const attr of attributes){const current=node.getAttribute(attr);if(current===null)continue;states||(states={},attrStates.set(node,states));let state=states[attr];(!state||state.written!==current)&&(state={original:current,written:current}),state.written=translate(state.original,!0),states[attr]=state,current!==state.written&&node.setAttribute(attr,state.written)}for(let sub=node.firstChild;sub;sub=sub.nextSibling)paint(sub)}function init(source){if(typeof MutationObserver!="function"||typeof document>"u")return;const picker=document.getElementById("interfaceLanguage");if(!picker)return;workSource=source;const roots=[document.querySelector("body>header"),document.getElementById("app"),document.getElementById("nav"),document.getElementById("detail")].filter(Boolean),title=document.title,aria={zh:"界面语言",en:"Interface language",ja:"表示言語"};function syncAll(){document.documentElement.lang=locales[language]||nativeLocale,document.title=translate(title),picker.value=language,picker.setAttribute("aria-label",aria[language]),syncProtection(),roots.forEach(paint)}const observer=new MutationObserver(changes=>{if(language==="zh")return;syncProtection();const targets=new Set;for(const change of changes)if(change.type==="childList")for(const child of change.addedNodes)targets.add(child);else targets.add(change.target);targets.forEach(node=>{node.isConnected&&paint(node)})});for(const root2 of roots)observer.observe(root2,{subtree:!0,childList:!0,characterData:!0,attributes:!0,attributeFilter:attributes});picker.addEventListener("change",()=>{if(["zh","en","ja"].includes(picker.value)){language=picker.value;try{localStorage.setItem(key,language)}catch(e2){}syncAll()}}),syncAll()}return{init,translate}})();
const V3Visit=(()=>{const endpoint="https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_visit_demo_network",publicKey="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";function publicPage(){return typeof location!=="undefined"&&location.origin==="https://syict001.github.io"&&/^\/shoe-inventory\/v3-test\/(?:index\.html)?$/.test(location.pathname)}function recordDemo(nick){if(!publicPage())return;try{void fetch(endpoint,{method:"POST",headers:{apikey:publicKey,"Content-Type":"application/json"},body:JSON.stringify({p_open:appRandomUUID(),p_nickname:nick||null}),credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",keepalive:true}).catch(()=>{})}catch(_){}}function safeNickname(raw){const nickname=String(raw||"").trim();return nickname&&Array.from(nickname).length<=24&&!/[@\x00-\x1f\x7f]|[0-9]{7,}/.test(nickname)?nickname:""}function enterDemo(onEnter){if(!publicPage())return onEnter();dlg.innerHTML='<div class="row"><h2>开始体验</h2>'+btn("关闭","close")+'</div><form id="demoNicknameForm"><label>体验昵称（选填）<input id="demoNickname" name="nickname" maxlength="24" autocomplete="off" type="text" aria-describedby="demoNicknameNote"></label><p class="meta" id="demoNicknameNote">体验会记录进入时间。匿名进入会记录脱敏 IP 和大致国家或地区，不保存完整 IP。请勿填真实姓名、手机号或邮箱。</p><div class="actions"><button type="submit">用昵称进入</button><button type="button" class="secondary" id="demoAnonymous">匿名进入</button></div><p class="meta" id="demoNicknameStatus" role="status" aria-live="polite" hidden></p></form>';const form=dlg.querySelector("#demoNicknameForm"),skip=dlg.querySelector("#demoAnonymous"),status=dlg.querySelector("#demoNicknameStatus");form.onsubmit=ev=>{ev.preventDefault();const nickname=safeNickname(form.elements.nickname.value);if(!nickname){status.hidden=!1,status.textContent="请填昵称（不要填手机号或邮箱），或点匿名进入。";return}return dlg.close(),onEnter(nickname)},skip.onclick=()=>(dlg.close(),onEnter("")),dlg.open||dlg.showModal(),dlg.scrollTop=0}async function offer(){const host=document.getElementById("visitPrivateEntry");if(!host||!(await V3Cloud.isVisitDeveloper())||!host.isConnected)return;try{const permission=await V3Cloud.visitList(null,0);if(host.isConnected&&permission?.status==="ok")host.innerHTML=btn("访问一览","visit-private")}catch(_){}}function countryLabel(code){if(!/^[A-Z]{2}$/.test(code))return "";try{return new Intl.DisplayNames([document.documentElement.lang||"zh"],{type:"region",fallback:"none"}).of(code)||code}catch(_){return code}}function framework(){return'<div class="row"><h2>访问一览</h2>'+btn("关闭","close")+'</div><div id="visitPrivateBody"><p class="meta">正在读取访问记录…</p></div>'}function open(){dlg.innerHTML=framework(),dlg.open||dlg.showModal(),dlg.scrollTop=0;const area=dlg.querySelector("#visitPrivateBody");show(area)}function hide(){var _a;const area=(_a=dlg.querySelector)==null?void 0:_a.call(dlg,"#visitPrivateBody");area&&(area.textContent="",dlg.open&&dlg.close())}async function show(area){try{const response=await V3Cloud.visitList(null);if(!area.isConnected||!dlg.open)return;if(response?.status!=="ok"||!Array.isArray(response.times)){area.textContent="只有开发者账号可以查看。";return}const times=response.times.filter(row=>typeof(row==null?void 0:row.opened_at)=="string"&&beijingDateKey(row.opened_at)).map(row=>({time:beijingClock(row.opened_at).toISOString().slice(0,19).replace("T"," "),nickname:typeof row.nickname=="string"?row.nickname:"",network:typeof row.network_label==="string"?row.network_label:"",country:typeof row.country_code==="string"?row.country_code:""}));area.innerHTML='<p class="meta">仅开发者账号可见。显示近 30 天最近 200 条登录或体验记录（北京时间）。</p><div class="actions"><button type="button" class="secondary" data-visit-refresh>刷新记录</button></div>'+(times.length?'<ol class="visit-times">'+times.map(row=>"<li><time>"+e(row.time)+"</time> <span"+(row.nickname?' translate="no"':"")+">"+e(row.nickname||(row.network?["匿名",row.network,countryLabel(row.country)].filter(Boolean).join(" · "):"匿名体验"))+"</span></li>").join("")+"</ol>":'<p class="empty">暂无访问记录</p>'),area.querySelector("[data-visit-refresh]").onclick=()=>{area.querySelector("[data-visit-refresh]").disabled=!0,show(area)}}catch(e2){if(!area.isConnected||!dlg.open)return;area.innerHTML='<p class="meta">暂时读不到访问记录，请关闭后重试。</p>'}}return{recordDemo,open,hide,enterDemo,offer}})();
const TABLES=["shops","shop_members","products","variants","suppliers","customers","purchases","purchase_lines","sales","sale_lines","shipments","shipment_lines","returns","return_lines","inventory_movements","payments","attachments","notification_settings","notification_outbox"],SHOP="demo-shop",shoeCategories=["女鞋","男鞋"],BOX_WOMEN=[36,37,38,39,40],BOX_MEN=[40,41,42,43,44],BOX_MAX=99,BOX_SIZE_MAX=20,uid=()=>{var _a,_b;return((_b=(_a=globalThis.crypto)==null?void 0:_a.randomUUID)==null?void 0:_b.call(_a))||Date.now().toString(36)+Math.random().toString(36).slice(2)},stamp=()=>new Date().toISOString();
const money=n=>Math.round(Number(n)*100)/100;
const PHONE_HINT="手机号须为 11 位，座机请填写区号；国际号码以 + 开头。";
const PHONE_MAX_DIGITS=15,PHONE_LIMIT_TEXT="电话号码最多 15 位数字（含国家或地区代码），空格、横线和括号不计。";
const MOBILE_PHONE_MAX=11,MOBILE_PHONE_HINT="请输入 11 位中国大陆手机号，不带 +86。";
const customerRegionKeys=["province","city","district"],customerRegionLabels={province:"省份",city:"城市",district:"区县"};
const customerWechatKeys=["wechat_id","wechat_nickname"];
typeof module<"u"&&(module.exports={TABLES,empty,purchase,sale,ship,requestReturn,decide,returnRefundInfo,recordReturnRefund,inventory,lots,returned,shipmentText,checkedPhone,saveCustomer,setDelivery,notifyWarehouse,saleState,saveParty,boxOptions,expandPurchaseBoxes,boxBalances,lotSupplierLookup});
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
const RelationalClient=(()=>{const tables=Object.freeze(['shops','shop_members','products','variants','suppliers','customers','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox']);
// Minimal opaque references only. The corresponding plaintext keys are
// authenticated together with the ciphertext, not taken on faith after read.
const edges=Object.freeze({
 variants:{product_id:'products'},purchases:{supplier_id:'suppliers'},
 purchase_lines:{purchase_id:'purchases',variant_id:'variants'},
 sales:{customer_id:'customers'},sale_lines:{sale_id:'sales',variant_id:'variants'},
 shipments:{sale_id:'sales'},shipment_lines:{shipment_id:'shipments',sale_line_id:'sale_lines'},
 returns:{sale_id:'sales'},return_lines:{return_id:'returns',shipment_line_id:'shipment_lines'},
 inventory_movements:{variant_id:'variants',purchase_line_id:'purchase_lines',shipment_line_id:'shipment_lines',return_line_id:'return_lines'},
 payments:{purchase_id:'purchases',sale_id:'sales',return_id:'returns'},
 notification_outbox:{sale_id:'sales'},
});
const utf=new TextEncoder(),text=new TextDecoder();
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=b=>{const pieces=[];for(let i=0;i<b.length;i+=16384)pieces.push(String.fromCharCode(...b.subarray(i,i+16384)));return btoa(pieces.join(''));};
const id=s=>typeof s==='string'&&s.length>0&&s.length<=256&&!s.includes('\0');
const insist=(v,msg)=>{if(!v)throw Error(msg);};
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const keys=t=>Object.keys(edges[t]??{}).sort();
const ref=(t,row)=>Object.fromEntries(keys(t).map(k=>[k,row[k]??null]));
const refList=(t,refs)=>keys(t).map(k=>refs[k]??null);
const newSalt=()=>b64(crypto.getRandomValues(new Uint8Array(16)));
async function accountKey(password,salt){
 insist(typeof password==='string'&&password.length>=12,'账套加密密码至少 12 位');
 const saltBytes=bytes(salt);insist(saltBytes.length===16,'账套盐无效');
 const raw=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:saltBytes,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const aad=(owner,revision,t,id2,refs=[])=>utf.encode(JSON.stringify(['shoe-secure-records-v1',owner,revision,t,id2,refs]));
async function seal(value,key,additionalData){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,utf.encode(JSON.stringify(value)));
 return [b64(iv),b64(new Uint8Array(cipher))].join('.');
}
async function open(value,key,additionalData){
 const [i,c,...extra]=value.split('.');
 insist(i&&c&&!extra.length,'无效的加密资料');
 return JSON.parse(text.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(i),additionalData},key,bytes(c))));
}

function blankFormal(){
 const data=Object.fromEntries(tables.map(t=>[t,[]]));
 data.shops=[{id:'demo-shop',name:'我的档口',environment:'production'}];
 return data;
}
async function encryptRecords(owner,revision,data,key,salt){
 insist(id(owner)&&Number.isSafeInteger(revision)&&revision>=1,'账套版本无效');
 insist(tables.every(t=>Array.isArray(data?.[t]))&&data.shops.length===1&&data.shops[0].environment==='production','只允许正式单档口数据');
 const manifest={order:{},extras:Object.fromEntries(Object.entries(data).filter(([n])=>!tables.includes(n)))},rows={};
 for(const t of tables){
   manifest.order[t]=data[t].map(r=>r.id);
   insist(manifest.order[t].every(id)&&new Set(manifest.order[t]).size===manifest.order[t].length,t+' 有无效或重复编号');
 }
 for(const t of tables){
   rows[t]=[];
   for(const r of data[t]){
     const links=ref(t,r);
     for(const k of keys(t)){const target=links[k];insist(target===null||manifest.order[edges[t][k]].includes(target),t+' 缺少关联记录');}
     rows[t].push({id:r.id,links,body:await seal(r,key,aad(owner,revision,t,r.id,refList(t,links)))});
   }
 }
 return {version:1,salt,manifest:await seal(manifest,key,aad(owner,revision,'manifest','manifest')),rows};
}
async function decryptRecords(owner,revision,payload,key){
 insist(payload?.version===1&&object(payload.rows)&&Number.isSafeInteger(revision)&&revision>=1,'无效的分表资料');
 const manifest=await open(payload.manifest,key,aad(owner,revision,'manifest','manifest'));
 insist(object(manifest?.order)&&object(manifest.extras),'账套清单不完整');
 const data={...manifest.extras};
 for(const t of tables){
   insist(Array.isArray(payload.rows[t])&&Array.isArray(manifest.order[t])&&payload.rows[t].length===manifest.order[t].length,'账套记录缺少或重复');
   const rows=new Map(payload.rows[t].map(r=>[r.id,r]));
   const originals=[];
   for(const id2 of manifest.order[t]){
     const record=rows.get(id2);
     insist(record&&object(record.links),'账套记录缺少');
     rows.delete(id2);
     const decoded=await open(record.body,key,aad(owner,revision,t,id2,refList(t,record.links)));
     insist(decoded.id===id2&&JSON.stringify(refList(t,ref(t,decoded)))===JSON.stringify(refList(t,record.links)),'账套关联校验失败');
     originals.push(decoded);
   }
   data[t]=originals;
 }
 insist(data.shops?.length===1&&data.shops[0].environment==='production','账套类型无效');
 return data;
}


// Transport takes only auth-bound functions; it is never given the passphrase
// or plaintext data. There is deliberately no fallback to the old vault.
function secureClient(owner,transport,environment){
 if(!['test','prod'].includes(environment))throw Error('账套环境无效');
 const domain=environment+':'+owner;
 let key=null,salt=null,revision=0,pending=false,generation=0;
 const checkGeneration=g=>{if(g!==generation)throw Error("账号已锁定");};
 return {
  async unlock(password,confirm){
   const g=generation,current=await transport.load(null);
   checkGeneration(g);
   if(!current){
    if(password!==confirm)throw Error('两次账套加密密码不一致');
    const first=blankFormal();
    const nextSalt=newSalt(),nextKey=await accountKey(password,nextSalt);checkGeneration(g);
    salt=nextSalt;key=nextKey;revision=0;
    try{await this.save(first);checkGeneration(g);return first;}catch(err){if(g===generation)this.clear();throw err;}
   }
   const candidate=await accountKey(password,current.payload.salt);
   checkGeneration(g);
   const data=await decryptRecords(domain,current.revision,current.payload,candidate);
   checkGeneration(g);key=candidate;salt=current.payload.salt;revision=current.revision;return data;
  },
  async save(data){
   if(!key||pending)throw Error('请先解锁账套并等待上一次保存结束');
   pending=true;
   try{
    const prev=revision,next=prev+1,writeId=crypto.randomUUID(),activeKey=key,g=generation;
    const ciphertext=await encryptRecords(domain,next,data,key,salt);
    checkGeneration(g);if(key!==activeKey) throw Error('账号已锁定');
    let result;
    try{result=await transport.save(prev,writeId,ciphertext);}
    catch(err){
     checkGeneration(g);
     const r=await transport.load(null);
     checkGeneration(g);
     if(!r||r.write_id!==writeId||r.revision!==next)throw err;
     result={status:'saved',revision:next};
    }
    if(result?.status!=='saved'||result.revision!==next)throw Error('其他设备已更新，请重新读取后再保存');
    if(key!==activeKey)throw Error('账号已锁定');
    revision=next;
   }finally{pending=false;}
  },
  async sync(onlyChanges=true){
   if(!key)throw Error('请先解锁账套');
   const g=generation,activeKey=key,current=await transport.load(onlyChanges?revision:null);
   checkGeneration(g);
   if(current?.same)return null;
   if(!current)throw Error('云端账套不存在');
   const data=await decryptRecords(domain,current.revision,current.payload,activeKey);
   checkGeneration(g);revision=current.revision;return data;
  },
  clear(){generation++;key=null;salt=null;revision=0;}
 };
}

return secureClient;})();
const backupValidation=(()=>{
const tables = Object.freeze([
 'shops','shop_members','products','variants','suppliers','customers','purchases',
 'purchase_lines','sales','sale_lines','shipments','shipment_lines','returns',
 'return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox',
]);
const validId = x => typeof x === 'string' && x.length > 0 && x.length <= 256;
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const require = (condition, label) => { if (!condition) throw new Error(label); };
const nonempty = x => x !== null && x !== undefined && x !== '';
const safeSum = (a,b) => {
 const result = a + b;
 require(Number.isSafeInteger(result),'数量或金额超过可核对范围');
 return result;
};
const positive = n => Number.isSafeInteger(n) && n > 0;
const jpegPrefix = 'data:image/jpeg;base64,';

function bytesTo64(bytes) {
 let text = '';
 for(let i=0;i<bytes.length;i+=16384) text+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(text);
}
function bytesFrom64(text, limit) {
 require(typeof text==='string' && text.length<=Math.ceil(limit/3)*4 && text.length%4===0 &&
  /^[A-Za-z0-9+/]*={0,2}$/.test(text),'备份编码不正确');
 const bytes=Uint8Array.from(atob(text), c=>c.charCodeAt(0));
 require(bytes.length<=limit,'备份文件过大');
 return bytes;
}
function jpegBytes(encoded) {
 const b=bytesFrom64(encoded,5*1024*1024);
 require(b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217,
  '缺少完整 JPEG 附件');
 return b.length;
}
function amountInCents(value) {
 require(/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(String(value)), '收付款金额格式有误');
 const [whole,part='']=String(value).split('.');
 const cents=Number(whole)*100+Number(part.padEnd(2,'0'));
 require(positive(cents),'收付款金额必须大于零');
 return cents;
}
const baseLinks = {
 variants:{product_id:'products'},
 purchases:{supplier_id:'suppliers'},
 purchase_lines:{purchase_id:'purchases',variant_id:'variants'},
 sales:{customer_id:'customers'},
 sale_lines:{sale_id:'sales',variant_id:'variants'},
 shipments:{sale_id:'sales'},
 shipment_lines:{shipment_id:'shipments',sale_line_id:'sale_lines'},
 returns:{sale_id:'sales'},
 return_lines:{return_id:'returns',shipment_line_id:'shipment_lines'},
 inventory_movements:{variant_id:'variants'},
 notification_outbox:{sale_id:'sales'},
};
const optionalMovementLinks={purchase_line_id:'purchase_lines',shipment_line_id:'shipment_lines',return_line_id:'return_lines'};
const paymentLinks={purchase_id:'purchases',sale_id:'sales',return_id:'returns'};
const attachmentLinks={purchase:'purchases',sale:'sales',return:'returns',shipment:'shipments'};

function inspectBackupRecords(data, evidence=[], environment) {
 require(object(data) && tables.every(t=>Array.isArray(data[t])),'账套表不完整');
 require(data.shops.length===1&&['demo','production'].includes(environment)&&data.shops[0]?.environment===environment&&data.shop_members.length===0,
  '账套环境或成员不匹配，不能读取正式或角色账户数据');
 const all=Object.fromEntries(tables.map(t=>[t,new Map()]));
 const shopId=data.shops[0].id;
 for(const t of tables) for(const row of data[t]) {
  require(object(row)&&validId(row.id)&&!all[t].has(row.id),t+' 存在缺失或重复编号');
  if(t!=='shops') require(row.shop_id===shopId,t+' 账套归属不一致');
  all[t].set(row.id,row);
 }
 const linked=(t,id)=>{
  require(validId(id)&&all[t]?.has(id),'关联记录缺失：'+t);
  return all[t].get(id);
 };
 for(const [t,refs] of Object.entries(baseLinks)) for(const row of data[t])
  for(const [f,target] of Object.entries(refs)) linked(target,row[f]);
 const {stock,reserved}=backupStockIntegrity(data,{require,positive,safeSum,linked,nonempty,validId,optionalMovementLinks});
 let receipts=0, purchasePayments=0, refunds=0, voided=0;
 const collectedBySale=new Map(), cancellationBySale=new Map();
 for(const row of data.payments) {
  const refs=Object.keys(paymentLinks).filter(f=>nonempty(row[f]));
  require(refs.length===1,'收付款缺少唯一来源单');
  const f=refs[0],order=linked(paymentLinks[f],row[f]);
  const amount=amountInCents(row.amount);
  // Cancellation is the one supported outgoing cash event linked directly to a sale,
  // not a return record. Keep the original receipt and classify the refund separately.
  if(row.cancel_refund===true){
   require(f==='sale_id'&&row.direction==='支出'&&order.status==='已取消'&&!row.voided_at&&!cancellationBySale.has(row.sale_id),'取消退款流水来源、状态或次数不正确');
   cancellationBySale.set(row.sale_id,amount);refunds=safeSum(refunds,amount);continue;
  }
  require(row.direction===(f==='sale_id'?'收入':'支出'),'收付款方向不正确');
  if(row.voided_at) voided++;
  else if(f==='sale_id') { receipts=safeSum(receipts,amount);collectedBySale.set(row.sale_id,safeSum(collectedBySale.get(row.sale_id)??0,amount)); }
  else if(f==='purchase_id') purchasePayments=safeSum(purchasePayments,amount);
  else refunds=safeSum(refunds,amount);
 }
 for(const [saleId,amount] of cancellationBySale) require(collectedBySale.get(saleId)===amount,'取消退款与原单实际收款不一致');
 let photoBytes=0;
 for(const row of data.attachments) {
  const typed=Object.hasOwn(attachmentLinks,row.business_type)&&nonempty(row.business_id);
  if(typed) linked(attachmentLinks[row.business_type],row.business_id);
  else {
   const refs=Object.keys(paymentLinks).filter(f=>nonempty(row[f]));
   require(refs.length===1,'附件缺少唯一关联单据');
   linked(paymentLinks[refs[0]],row[refs[0]]);
  }
  require(typeof row.photo==='string'&&row.photo.startsWith(jpegPrefix),'仅有附件链接，尚不能完整恢复');
  photoBytes=safeSum(photoBytes,jpegBytes(row.photo.slice(jpegPrefix.length)));
 }
 require(Array.isArray(evidence),'物流附件格式不正确');
 const evidenceIds=new Set();
 for(const row of evidence) {
  require(object(row)&&validId(row.id)&&!evidenceIds.has(row.id),'物流附件编号无效或重复');
  evidenceIds.add(row.id);
  linked('shipments',row.shipment_id);
  photoBytes=safeSum(photoBytes,jpegBytes(row.jpeg_base64));
 }
 const originalTickets = ['purchases','sales','shipments','returns'].reduce((n,t)=>
  n+data[t].filter(row=>object(row.receipt_snapshot)).length,0);
 return {
  records:Object.fromEntries(tables.map(t=>[t,data[t].length])),
  originalTickets, stock, reserved, receipts, purchasePayments, refunds, voided,
  attachmentCount:data.attachments.length+evidence.length,photoBytes,
 };
}

return {tables,inspectBackupRecords,bytesTo64,bytesFrom64};
})();
const V3Cloud=(()=>{const API="https://pswtuqtasfkthpahyudq.supabase.co",PUBLIC="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",TABLE="/__old-vault-disabled";let session=null,key=null,salt=null,revision=0,ready=!1,sessionDeadline=0;const enc=new TextEncoder,dec=new TextDecoder,b64=bytes=>{let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(""))},unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),rand=n=>crypto.getRandomValues(new Uint8Array(n));async function derive(pass,s){const raw=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",!1,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:s,iterations:6e5,hash:"SHA-256"},raw,{name:"AES-GCM",length:256},!1,["encrypt","decrypt"])}async function seal(value,k,s){const iv=rand(12),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc.encode(JSON.stringify(value)));return{version:1,salt:b64(s),iv:b64(iv),cipher:b64(new Uint8Array(cipher))}}async function open(payload,k){if(payload.version!==1)throw Error("不支持的加密格式");return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(payload.iv)},k,unb64(payload.cipher))))}function apiError(status2,v){const c=(v==null?void 0:v.error_code)||(v==null?void 0:v.code)||"";return c==="invalid_credentials"?"邮箱或登录密码不正确":c==="email_not_confirmed"?"请先验证邮箱":status2===429?"请求过于频繁，请稍后重试":(v==null?void 0:v.msg)||(v==null?void 0:v.message)||(v==null?void 0:v.error_description)||"请求失败 ("+status2+")"}async function req(path2,method="GET",body,bearer=session==null?void 0:session.access_token){if(sessionDeadline&&Date.now()>=sessionDeadline&&bearer&&bearer===session?.access_token)throw Error("本次登录已满 1 小时，请重新登录。");const ctl=appAbortController(),timer=setTimeout(()=>ctl.abort(),2e4);try{const r=await fetch(API+path2,{method,headers:{apikey:PUBLIC,"Content-Type":"application/json",...bearer?{Authorization:"Bearer "+bearer}:{},...path2.startsWith(TABLE)&&method!=="GET"?{Prefer:"return=representation"}:{}},signal:ctl.signal,cache:"no-store",...body===void 0?{}:{body:JSON.stringify(body)}}),raw=await r.text();let v=null;try{v=raw?JSON.parse(raw):null}catch(e2){throw Error("服务器响应异常")}if(!r.ok)throw Error(apiError(r.status,v));return v}finally{clearTimeout(timer)}}function setSession(v){var _a;if(!(v!=null&&v.access_token)||!((_a=v==null?void 0:v.user)!=null&&_a.id))throw Error("登录响应异常");if(!sessionDeadline)sessionDeadline=Date.now()+3600000;session={...v,expires_at:Date.now()/1e3+Number(v.expires_in||3600)}}async function signIn(email,password){clear();const epoch=precheckEpoch;const v=await req("/auth/v1/token?grant_type=password","POST",{email,password},"");if(epoch!==precheckEpoch)throw Error("登录已结束，请重新登录。");setSession(v);void req("/rest/v1/rpc/inventory_v3_visit_auth_login","POST",{},session.access_token).catch(()=>{});return session.user}async function signUp(email,password){await req("/auth/v1/signup?redirect_to="+encodeURIComponent("https://syict001.github.io/shoe-inventory/v3/"),"POST",{email,password},"")}async function refresh(context=sessionIdentity()){requireSession(context);const now=Date.now(),deadline=context.deadline;const expires=1000*session.expires_at;if(expires<now+60000&&(expires<=now+2000||deadline>now+60000)){const v=await req("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:session.refresh_token},"");requireSession(context);if(v?.user?.id!==context.owner)throw Error("登录账号已变化");setSession(v)}}let relational=null,relOwner=null;
 const prefix="/rest/v1/rpc/inventory_v3_secure_prod_";
 let precheckOwner=null,precheckEpoch=0;
 function sessionIdentity(){return {owner:session?.user?.id,epoch:precheckEpoch,deadline:sessionDeadline};}
 function requireSession(c){
   if(!c.owner&&!session?.user?.id)throw Error("请先登录");
   if(!c.owner||c.owner!==session?.user?.id||c.epoch!==precheckEpoch||
      c.deadline!==sessionDeadline||Date.now()>=c.deadline)throw Error("登录已结束，请重新登录。");
 }
 async function currentCall(name,args,context=sessionIdentity()){
   requireSession(context);
   await refresh(context);
   requireSession(context);
   const bearer=session.access_token;
   const result=await req(prefix+name,"POST",args,bearer);
   requireSession(context);
   return result;
 }
 function activeRelational(){
   const context=sessionIdentity(),owner=context.owner;
   requireSession(context);
   if(!relational||relOwner!==owner){
     relational?.clear();relOwner=owner;
     relational=RelationalClient(owner,{load:revision=>currentCall("load",{p_revision:revision},context),save:(revision,id,payload)=>currentCall("save",{p_expected:revision,p_write_id:id,p_payload:payload},context)},"prod");
   }
   return relational;
 }
 async function status(){return !!await currentCall("load",{p_revision:null});}
 function hasBackupPrecheck(){
   const user=session?.user, role=user?.app_metadata?.inventory_role;
   return sessionDeadline>Date.now()&&!!user?.id&&user.id===precheckOwner&&relOwner===user.id&&!!relational&&
    !user.is_anonymous&&['prod',undefined].includes(user.app_metadata?.inventory_env)&&
    ['owner',undefined].includes(role);
 }
 async function unlock(pass,confirm){
   const owner=session?.user?.id, epoch=precheckEpoch;
   const data=await activeRelational().unlock(pass,confirm);
   if(!owner||owner!==session?.user?.id||epoch!==precheckEpoch||Date.now()>=sessionDeadline)throw Error("登录已结束，请重新登录。");
   precheckOwner=owner;
   return data;
 }
 async function precheckBackup(file,password,current){
   const owner=session?.user?.id,epoch=precheckEpoch;
   const valid=()=>current()&&epoch===precheckEpoch&&owner===session?.user?.id&&hasBackupPrecheck();
   let scratch;
   try{
    if(!valid()||typeof file!=='string'||file.length>24*1024*1024||typeof password!=='string'||password.length<12||password.length>512)throw Error();
    const archive=JSON.parse(file);
    if(archive?.format!=='bailing-relational-encrypted-v1'||archive.environment!=='prod'||
     !Number.isSafeInteger(archive.revision)||archive.revision<1||archive.revision>2147483647||!archive.payload)throw Error();
    await refresh(); if(!valid())throw Error();
    scratch=RelationalClient(owner,{load:async()=>archive,save:async()=>{throw Error('只读预检不可保存');}},'prod');
    const data=await scratch.unlock(password,password);
    if(!valid()||data.shops?.length!==1||data.shops[0].environment!=='production')throw Error();
    const report=backupValidation.inspectBackupRecords(data,[],'production');
    if(!valid())throw Error();
    return {revision:archive.revision,...report};
   }catch{throw Error('备份校验失败：请核对原账号、原账套密码、格式和文件');}
   finally{scratch?.clear();}
 }

 async function save(data){const context=sessionIdentity();await activeRelational().save(data);requireSession(context);}
 async function sync(onlyChanges=false){
   const owner=session?.user?.id,epoch=precheckEpoch;
   const data=await activeRelational().sync(onlyChanges);
   if(!owner||owner!==session?.user?.id||epoch!==precheckEpoch||Date.now()>=sessionDeadline)throw Error("登录已结束，请重新登录。");
   return data;
 }
 function clear(){precheckOwner=null;precheckEpoch++;document.dispatchEvent(new Event("bailing-backup-session-end"));relational?.clear();relational=null;relOwner=null;session=null;sessionDeadline=0;}
 function loginDeadline(){return sessionDeadline}function expireLogin(){const bearer=session?.access_token;clear();if(bearer)void req("/auth/v1/logout?scope=local","POST",void 0,bearer).catch(()=>{})}async function logout(){expireLogin();}
async function changeLoginPassword(current,password){
 const context=sessionIdentity();requireSession(context);
 const email=session.user.email;if(!email)throw Error("请先登录");
 let fresh,installed=false;
 try{
  fresh=await req("/auth/v1/token?grant_type=password","POST",{email,password:current},"");
  requireSession(context);
  if(!fresh?.access_token||fresh.user?.id!==context.owner)throw Error("账号状态已变化，请重新登录。");
  const updated=await req("/auth/v1/user","PUT",{password,current_password:current},fresh.access_token);
  requireSession(context);
  const verified=updated?.user||updated;if(verified?.id!==context.owner)throw Error("修改未确认，请重新登录核对。");
  setSession({...fresh,user:verified});installed=true;
 }finally{
  if(!installed&&fresh?.access_token&&fresh.access_token!==session?.access_token)
   void req("/auth/v1/logout?scope=local","POST",void 0,fresh.access_token).catch(()=>{});
 }
}

async function encryptedBackup(){const row=await currentCall("load",{p_revision:null});if(!row)throw Error("云端资料不存在");return{format:"bailing-relational-encrypted-v1",environment:"prod",...row}}
async function visitList(device,limit=200){return await refresh(),req("/rest/v1/rpc/inventory_v3_visit_list","POST",{p_device:device,p_limit:limit})}async function visitBind(code,device){return await refresh(),req("/rest/v1/rpc/inventory_v3_visit_bind","POST",{p_code:code,p_device:device})}async function recoverAccount(token){const user=await req("/auth/v1/user","GET",void 0,token);const hashed=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(user?.email||"").toLowerCase())))).map(b=>b.toString(16).padStart(2,"0")).join("");if(!user?.id||hashed!=="71d868ac624346d67a0be537d2c6256e2dd0ad76e5925cd3e1ff06c82cbe9ac1")throw Error("此链接不能重置开发者账号。");return user.id}
async function recoverPassword(token,account,password){if(await recoverAccount(token)!==account)throw Error("账号不匹配。");const result=await req("/auth/v1/user","PUT",{password},token);if(result?.id!==account)throw Error("无法确认密码已更改。");try{await req("/auth/v1/logout?scope=local","POST",void 0,token)}catch(_){}}
async function isVisitDeveloper(){const email=String(session?.user?.email||"").toLowerCase();if(!email||!crypto.subtle)return false;try{const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(email)));return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")==="71d868ac624346d67a0be537d2c6256e2dd0ad76e5925cd3e1ff06c82cbe9ac1"}catch(_){return false}}
function canUsePasskeys(){return typeof PublicKeyCredential==="function"&&window.isSecureContext&&!!navigator.credentials?.get&&!!navigator.credentials?.create}
function decodePasskeyValue(s){if(typeof s!=="string"||!/^[A-Za-z0-9_-]+=*$/.test(s))throw Error("通行密钥选项无效");const normalized=s.replace(/-/g,"+").replace(/_/g,"/").replace(/=+$/,"");return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,"=")),x=>x.charCodeAt(0))}
function encodePasskeyValue(v){return btoa(Array.from(new Uint8Array(v),x=>String.fromCharCode(x)).join("")).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function passkeyOptions(o,create){if(!o||typeof o.challenge!=="string")throw Error("通行密钥选项无效");if((create?o.rp?.id:o.rpId)!=="syict001.github.io"||location.hostname!=="syict001.github.io")throw Error("通行密钥网址设置不正确。");const parse=create?PublicKeyCredential.parseCreationOptionsFromJSON:PublicKeyCredential.parseRequestOptionsFromJSON;if(typeof parse==="function")return parse.call(PublicKeyCredential,o);const p={...o,challenge:decodePasskeyValue(o.challenge)};if(create)p.user={...o.user,id:decodePasskeyValue(o.user?.id)};const k=create?"excludeCredentials":"allowCredentials";if(Array.isArray(o[k]))p[k]=o[k].map(c=>({...c,id:decodePasskeyValue(c.id)}));return p}
function passkeyResponse(c,create){if(!c?.response||c.type!=="public-key")throw Error("没有取得通行密钥。");if(typeof c.toJSON==="function")return c.toJSON();const r=c.response;const response={clientDataJSON:encodePasskeyValue(r.clientDataJSON)};if(create){response.attestationObject=encodePasskeyValue(r.attestationObject);if(r.getTransports)response.transports=r.getTransports()}else{response.authenticatorData=encodePasskeyValue(r.authenticatorData);response.signature=encodePasskeyValue(r.signature);response.userHandle=r.userHandle?encodePasskeyValue(r.userHandle):null}return{id:c.id,rawId:encodePasskeyValue(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment||undefined,clientExtensionResults:c.getClientExtensionResults(),response}}
async function enrollPasskey(){if(!canUsePasskeys())throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");await refresh();const s=session;const p=await req("/auth/v1/passkeys/registration/options","POST",{},s.access_token);const options=passkeyOptions(p.options,true);options.authenticatorSelection={...options.authenticatorSelection,userVerification:"required"};const credential=await navigator.credentials.create({publicKey:options});if(session?.user?.id!==s.user.id)throw Error("登录账号已切换，请重新操作。");const v=await req("/auth/v1/passkeys/registration/verify","POST",{challenge_id:p.challenge_id,credential:passkeyResponse(credential,true)},session.access_token);if(!v?.id)throw Error("尚未确认通行密钥已保存。");return v}
async function passkeySignIn(){if(!canUsePasskeys())throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");const p=await req("/auth/v1/passkeys/authentication/options","POST",{},"");const options=passkeyOptions(p.options,false);options.userVerification="required";const credential=await navigator.credentials.get({publicKey:options});const v=await req("/auth/v1/passkeys/authentication/verify","POST",{challenge_id:p.challenge_id,credential:passkeyResponse(credential,false)},"");clear();setSession(v);void req("/rest/v1/rpc/inventory_v3_visit_auth_login","POST",{},session.access_token).catch(()=>{});return session.user}
return{loginDeadline,expireLogin,enrollPasskey,passkeySignIn,canUsePasskeys,isVisitDeveloper,recoverAccount,recoverPassword,signIn,signUp,status,unlock,save,sync,logout,clear,visitList,visitBind,encryptedBackup,changeLoginPassword,hasBackupPrecheck,precheckBackup}})(),V3Demo=(()=>{const API="https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/",PUBLIC="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";let revision=null;async function rpc(name,body){const ctl=appAbortController(),timer=setTimeout(()=>ctl.abort(),15e3);try{const r=await fetch(API+name,{method:"POST",headers:{apikey:PUBLIC,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:ctl.signal});if(!r.ok)throw Error(r.status===429?"访问太频繁，请稍后再试":"体验数据库暂时无法连接（"+r.status+"）");return await r.json()}finally{clearTimeout(timer)}}function accept(row){if(!Number.isSafeInteger(row==null?void 0:row.revision)||row.revision<1||!row.payload||!TABLES.every(t=>Array.isArray(row.payload[t])))throw Error("体验云端资料格式异常");return revision=row.revision,row.payload}async function sync(onlyChanges=!1){const row=await rpc("inventory_v3_guest_read",{p_revision:onlyChanges?revision:null});return(row==null?void 0:row.revision)===revision&&onlyChanges&&row.payload===void 0?null:accept(row)}async function save(data){if(revision===null)throw Error("请先连接体验数据库");const current=revision,writeId=appRandomUUID();if(new TextEncoder().encode(JSON.stringify(data)).length>3e6)throw Error("体验空间不足，请减少样例图片");let result;try{result=await rpc("inventory_v3_guest_write",{p_expected:current,p_write_id:writeId,p_payload:data})}catch(err){try{const row=await rpc("inventory_v3_guest_read",{p_revision:null});if((row==null?void 0:row.write_id)===writeId){accept(row);return}}catch(e2){}throw err}if((result==null?void 0:result.status)==="conflict")throw Error("其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作");if((result==null?void 0:result.status)==="rate")throw Error("体验区保存太频繁，请稍后再试");if((result==null?void 0:result.status)!=="saved"||result.revision!==current+1)throw Error("体验保存未成功");revision=result.revision}function clear(){revision=null}return{sync,save,clear}})(),cents=n=>Math.round(Number(n)*100),yuan=n=>n/100,sumC=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0),fdate=value=>{const t=new Date(value);return Number.isNaN(+t)?"":new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(t)};
const businessListOrders = new Map();
const ff=n=>formatFinanceCents(n);
"use strict";
if (typeof module !== "undefined") module.exports = {readFinanceBalances};
"use strict";
const CASH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const BUSINESS_TIMEZONE = "Asia/Shanghai";
const businessDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
if (typeof module !== "undefined") module.exports = { isCashDate, confirmedCashDate, cashDateBuckets };
if(typeof module!=="undefined")module.exports={monthlyStatementBounds,buildMonthlyStatement};
const readOnlyFinanceState = {tab:"receivables",when:"today",search:"",flowKind:"all",from:"",to:""};
const readOnlyFinanceTabs = Object.freeze({receivables:"客户欠款",payables:"待付货款",refunds:"待退款",unconfirmed:"退款待核",flows:"收付流水",profit:"毛利"});
const readOnlyProfitSort={key:"date",direction:"descending"};
const root=document.getElementById("app"),nav=document.getElementById("nav"),dlg=document.getElementById("detail");
let d,screen="home",mode="gate",saving=!1,cloudBlocked=!1;
const receiptListState={filter:"all",page:1};
const monthlyStatementUI={month:"",side:"customer"};
let navSession="", navState=null, navClosePending=null, draftTouched=false;
const screenNames=new Set(["home","purchase","sale","ship","stock","stockboxes","return","finance","customers","suppliers","records"]);
let shipFilterKey="all";
root.addEventListener("input",ev=>{if(ev.isTrusted&&["purchase","sale"].includes(screen))draftTouched=true});
root.addEventListener("change",ev=>{if(ev.isTrusted&&["purchase","sale"].includes(screen))draftTouched=true});
window.addEventListener("popstate",ev=>{if(mode==="gate"||!navSession)return;const previous=navState,target=ev.state;if(!target||target.shoeNav!==navSession||!screenNames.has(target.screen)){if(previous&&screen!=="home"){navWrite(previous);if(!saving)route("home");}return}const pending=navClosePending;navClosePending=null;if(!saving&&!pending&&target.screen!==screen&&typeof offerSupplierWorkDraftBeforeLeave==="function"&&offerSupplierWorkDraftBeforeLeave(()=>history.back())){navWrite(previous||navSnapshot());return}if(saving||(!pending&&target.screen!==screen&&!mayLeaveDraft())){navWrite(previous||navSnapshot());if(saving)appAlert("正在保存，请稍候再返回。");return}navState=target;const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open&&target.layer!=="wheel")wheel.close();const zoom=document.getElementById("textZoom");if(zoom?.open&&target.layer!=="zoom"&&target.layer!=="wheel")zoom.close();if(dlg.open&&target.layer!=="detail"&&target.layer!=="zoom"&&target.layer!=="wheel"){if(pending==="detail"){navWrite(navSnapshot("detail",target.depth+1));return}dlg.close()}if(target.layer==="wheel"&&!wheel?.open||target.layer==="zoom"&&!zoom?.open||target.layer==="detail"&&!dlg.open){navWrite({...target,layer:""},true)}if(target.screen!==screen){filter=target.filter||"all";shipFilterKey=target.shipFilter||"all";returnView=target.returnFilter||"pending";returnPageNo=1;route(target.screen,true)}else if(screen==="records"&&target.filter!==filter){
 // Closing a picker popped the old URL state, not a user request to restore the old selection.
 if(pending==="wheel")navWrite({...target,filter},true);else{filter=target.filter||"all";render()}
 }else if(screen==="ship"&&(target.shipFilter||"all")!==shipFilterKey){shipFilterKey=target.shipFilter||"all";render()}else if(screen==="return"&&(target.returnFilter||"pending")!==returnView){returnView=target.returnFilter||"pending";returnPageNo=1;render()}});
navigationDialog(dlg,"detail");
const e=s=>String(s!=null?s:"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]),fmt=n=>"¥"+money(n).toFixed(2),dt=x=>beijingDateKey(x)?beijingClock(x).toISOString().slice(0,19).replace("T"," ")+"（北京时间）":"日期未记录",items=[["home","⌂","首页"],["purchase","↓","进货"],["sale","＋","销售"],["ship","⇢","发货"],["stock","▤","库存"],["return","↶","退货"],["finance","¥","对账"]],btn=(label2,action,cls="secondary")=>'<button type="button" class="'+cls+'" data-action="'+e(action)+'">'+e(label2)+"</button>";
let loginDeadlineTimer=0;
let warehouseSnapshot=null,warehouseLoading=false,warehouseConfirming=false,warehouseGuest=true;
const warehouseAuth=(()=>{

function makeWarehouseAuth({url,key,request=fetch}){
 let token="",appearanceUid="";
 async function post(path,body,bearer=""){
  const response=await request(url+path,{method:"POST",headers:{apikey:key,
   "Content-Type":"application/json",...(bearer?{Authorization:"Bearer "+bearer}:{})},body:JSON.stringify(body),cache:"no-store"});
  if(!response.ok)throw Object.assign(new Error("库房请求未通过"),{status:response.status});
  return response.status===204?null:response.json();
 }
 async function login(username,password){
  const name=username.trim().toLowerCase();
  if(!name||!password)throw Error("请输入用户名和密码。");
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name))throw Error("用户名或密码不正确。");
  token="";appearanceUid="";
  let bearer="",verifiedUid="";
  try{
   const session=await post("/auth/v1/token?grant_type=password",{email:"warehouse-test."+name+"@accounts.invalid",password});
   bearer=session?.access_token;verifiedUid=session?.user?.id||"";
   if(!bearer||await post("/rest/v1/rpc/inventory_v3_warehouse_test_session",{},bearer)!==true)throw Error("denied");
  }catch(e){
   if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
   throw Error(e.status===429?"尝试次数太多，请稍后重试。":"无法登录，请核对账号和密码。");
  }
  token=bearer;appearanceUid=verifiedUid;
 }
 async function logout(){
  const bearer=token;token="";appearanceUid="";
  if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
 }
 async function rpc(name,args,guest=false){
  if(!["read","ship","ship_evidence","ship_logistics","evidence","tracking","search_logistics"].includes(name))throw Error("不支持的库房操作。");
  if(guest){if(!["read","ship","ship_logistics","evidence","search_logistics"].includes(name))throw Error("请使用库房账号登录。");const safe={read:"read_display",evidence:"display_evidence",search_logistics:"display_search"};return post("/rest/v1/rpc/inventory_v3_guest_warehouse_"+(safe[name]||name),args);}
  if(!token)throw Error("请重新登录。");
  try{return await post("/rest/v1/rpc/inventory_v3_warehouse_test_"+name,args,token);}
  catch(error){if([401,403].includes(error.status)){await logout();throw Error("库房账号已退出，请重新登录。");}throw error;}
 }
 return {login,logout,rpc,appearanceUid:()=>token?appearanceUid:""};
}

 return makeWarehouseAuth({url:"https://pswtuqtasfkthpahyudq.supabase.co",key:"sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S"});
})();
const warehouseLogisticsFields=[
 ["carrier","物流公司",80],["tracking_no","物流单号",80],["freight_fen","实际运费（元）",11,"decimal"],
 ["courier_name","快递员姓名",60],["courier_phone","快递员电话",40,"tel"]
];
const testOwnerApiUrl="https://pswtuqtasfkthpahyudq.supabase.co",
 testOwnerApiKey="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";
let testOwnerToken="",testOwnerLoginLock=false;
function ownerMode(){return mode==="cloud"||mode==="preview"||mode==="demo";} // 正式账套、临时试用或免登录体验
const callTestWarehouseOwner=makeWarehouseOwnerApi({url:testOwnerApiUrl,key:testOwnerApiKey,getAccessToken:()=>testOwnerToken});
const appearancePreferences=(()=>{
"use strict";
const THEMES=Object.freeze(["gray-white","green","blue","minimal-white","dark"]);
const DENSITIES=Object.freeze(["compact","standard","comfortable"]);
const FONTS=Object.freeze(["small","standard","large"]);
const FIELDS=Object.freeze(["theme","density","font","followSystem"]);
const DEFAULTS=Object.freeze({theme:"gray-white",density:"compact",font:"standard",followSystem:false});
const NAMESPACE="bailing_ui_prod_v1";
const VERSION=1;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>!!o&&typeof o==="object"&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
function freezePrefs(value){return Object.freeze({...value});}
function validField(key,value){
 return key==="theme"?THEMES.includes(value):key==="density"?DENSITIES.includes(value):key==="font"?FONTS.includes(value):key==="followSystem"?typeof value==="boolean":false;
}
function parsePatch(input){
 if(!plain(input))return null;
 const patch={};
 // Only own ordinary data properties; never evaluate accessor values.
 for(const key of Reflect.ownKeys(input)){
  const descriptor=Object.getOwnPropertyDescriptor(input,key);
  if(typeof key!=="string"||!FIELDS.includes(key)||!own(descriptor,"value")||!validField(key,descriptor.value))return null;
  patch[key]=descriptor.value;
 }
 return Object.freeze(patch);
}
function parsePreferences(input){
 const value=parsePatch(input);
 return value&&FIELDS.every(k=>own(value,k))?value:null;
}
function normalizePreferences(input){return parsePreferences(input)||DEFAULTS;}
function migrateLegacy(input,{confirmedOwnership=false}={}){
 if(!confirmedOwnership||!plain(input))return DEFAULTS;
 const look=Object.getOwnPropertyDescriptor(input,"look")?.value;
 const size=Object.getOwnPropertyDescriptor(input,"size")?.value;
 const map=Object.freeze({compact:"small",standard:"standard",large:"large"});
 return freezePrefs({...DEFAULTS,theme:look==="windows"?"blue":"gray-white",font:typeof size==="string"&&own(map,size)?map[size]:DEFAULTS.font});
}
function validateScope(scope){
 if(!plain(scope))throw TypeError("Invalid appearance identity");
 function take(k){return Object.getOwnPropertyDescriptor(scope,k)?.value;}
 const env=take("env"),kind=take("kind");
 if(!["prod","test"].includes(env))throw TypeError("Invalid appearance environment");
 if(kind==="account"){
  const uid=take("uid");
  if(typeof uid!=="string"||!UUID.test(uid))throw TypeError("Invalid account UID");
  return Object.freeze({env,kind,uid:uid.toLowerCase()});
 }
 if(kind==="guest"&&env==="test"){
  const sessionId=take("sessionId");
  if(typeof sessionId!=="string"||!UUID.test(sessionId))throw TypeError("Invalid guest session ID");
  return Object.freeze({env,kind,sessionId:sessionId.toLowerCase()});
 }
 throw TypeError("Invalid appearance identity");
}
function scopeKey(scope){
 const s=validateScope(scope);
 return ["bailing","appearance","v"+VERSION,s.env,s.kind,s.uid||s.sessionId].join(":");
}
function resolveAppearance(input,systemDark=false){
 const p=normalizePreferences(input);
 return Object.freeze({...p,effectiveTheme:p.followSystem?(systemDark?"dark":p.theme==="dark"?DEFAULTS.theme:p.theme):p.theme});
}
function subscribeSystem(matchMedia,onDark){
 if(typeof matchMedia!=="function"){onDark(false);return()=>{};}
 let media;
 try{media=matchMedia("(prefers-color-scheme: dark)");}catch{onDark(false);return()=>{};}
 if(!media){onDark(false);return()=>{};}
 const changed=event=>onDark(Boolean(event?.matches??media.matches));
 changed(media);
 try{
  if(typeof media.addEventListener==="function"){
   media.addEventListener("change",changed);
   return()=>{try{media.removeEventListener("change",changed);}catch{}};
  }
  if(typeof media.addListener==="function"){
   media.addListener(changed);
   return()=>{try{media.removeListener(changed);}catch{}};
  }
 }catch{}
 return()=>{};
}
function createAppearanceController({accountStorage,guestStorage,adapter,getAccountUid,matchMedia,onChange=()=>{}}={}){
 let active=null,serial=0,preferences=DEFAULTS,systemDark=false,revision=0,lastChanged=new Map(),dirty=new Set(),latestLoad=0,flushJob=null,stopSystem=()=>{},localError=false,abort=null;
 const getStore=scope=>scope?.kind==="guest"?guestStorage:accountStorage;
 function scopeAuthorized(scope){
  if(!scope||scope.kind==="guest")return Boolean(scope);
  try{
   const getter=typeof getAccountUid==="function"?()=>getAccountUid(scope.env):scope.env==="prod"&&typeof adapter?.getActiveUid==="function"?()=>adapter.getActiveUid():null;
   const uid=getter?.();
   return typeof uid==="string"&&uid.toLowerCase()===scope.uid;
  }catch{return false;}
 }
 const snapshot=()=>{
  const valid=scopeAuthorized(active),value=valid?preferences:DEFAULTS;
  return Object.freeze({scope:valid?active:null,epoch:serial,preferences:value,effective:resolveAppearance(value,valid&&systemDark),pendingRemote:valid&&eligible()&&dirty.size>0,
   dirtyFields:Object.freeze(valid?[...dirty]:[]),localError:valid&&localError});
 };
 function note(){try{onChange(snapshot());}catch{}}
 function persist(){
  if(!scopeAuthorized(active))return false;
  const store=getStore(active);
  if(!store){localError=true;return false;}
  try{
   store.setItem(scopeKey(active),JSON.stringify({schema:VERSION,key:scopeKey(active),preferences}));
   localError=false;return true;
  }catch{localError=true;return false;}
 }
 function eligible(){return Boolean(active?.env==="prod"&&active?.kind==="account");}
 function verified(uid){
  try{const current=adapter?.getActiveUid?.();return typeof current==="string"&&current.toLowerCase()===uid;}catch{return false;}
 }
 function stale(ticket,scope){return serial!==ticket||active!==scope;}
 function invalidated(ticket,scope){return stale(ticket,scope)||!scopeAuthorized(scope)||!verified(scope.uid);}
 function replaceActive(next){
  const previous=active;
  serial++;latestLoad++;flushJob=null;
  try{abort?.abort();}catch{}
  abort=null;try{stopSystem();}catch{}stopSystem=()=>{};
  if(previous?.kind==="guest"){
   try{getStore(previous)?.removeItem(scopeKey(previous));}catch{}
  }
  active=next;preferences=DEFAULTS;systemDark=false;revision=0;dirty=new Set();lastChanged=new Map();localError=false;
  if(next){
   try{abort=typeof AbortController==="function"?new AbortController():null;}catch{}
   const store=getStore(next);
   if(store){
    try{
     const raw=store.getItem(scopeKey(next));
     if(raw!==null&&raw!==undefined){
      const item=JSON.parse(raw);
      const parsed=item?.schema===VERSION&&item.key===scopeKey(next)?parsePreferences(item.preferences):null;
      if(parsed)preferences=parsed;else localError=true;
     }
    }catch{localError=true;}
   }
   const ticket=serial;
   stopSystem=subscribeSystem(matchMedia,dark=>{
    if(stale(ticket,next))return;
    if(systemDark===dark)return;
    systemDark=dark;note();
   });
  }
  note();return snapshot();
 }
 function enter(scope){
  const next=validateScope(scope);
  if(!scopeAuthorized(next)){replaceActive(null);throw Error("Appearance account identity unverified");}
  return replaceActive(next);
 }
 function leave(){return replaceActive(null);}
 function applyPatch(input,{forceAll=false,expectedEpoch}={}){
  if(expectedEpoch!==undefined&&expectedEpoch!==serial)return result("stale");
  if(!active)throw Error("No active appearance scope");
  if(!scopeAuthorized(active)){replaceActive(null);return result("identity-unverified");}
  const patch=parsePatch(input);
  if(!patch)throw TypeError("Invalid appearance patch");
  const next={...preferences};
  for(const k of FIELDS){
   if(forceAll||own(patch,k)&&patch[k]!==next[k]){
    next[k]=patch[k];lastChanged.set(k,++revision);if(eligible())dirty.add(k);
   }
  }
  preferences=freezePrefs(next);
  const localPersisted=persist();note();
  return Object.freeze({status:"applied",localPersisted,...snapshot()});
 }
 function change(input,{expectedEpoch}={}){return applyPatch(input,{expectedEpoch});}
 function selectTheme(theme,{expectedEpoch}={}){return applyPatch({theme,followSystem:false},{expectedEpoch});}
 function reset({expectedEpoch}={}){return applyPatch(DEFAULTS,{forceAll:true,expectedEpoch});}
 const result=(status,extra={})=>Object.freeze({status,...extra});
 async function loadRemote(){
  if(!eligible())return result("not-eligible");
  const ticket=serial,scope=active,loadNumber=++latestLoad;
  if(!scopeAuthorized(scope)||!verified(scope.uid)||typeof adapter?.load!=="function")return result("identity-unverified");
  const started=new Map(lastChanged),dirtyAtStart=new Set(dirty);
  try{
   const reply=await adapter.load({uid:scope.uid,namespace:NAMESPACE,signal:abort?.signal});
   if(invalidated(ticket,scope)||loadNumber!==latestLoad)return result("stale");
   if(!plain(reply)||reply.uid!==scope.uid||!own(reply,"preferences"))return result("invalid-response");
   if(reply.preferences===null)return result("absent");
   const p=parsePreferences(reply.preferences);
   if(!p)return result("invalid-response");
   const next={...preferences};let applied=[];
   for(const k of FIELDS){
    if(dirtyAtStart.has(k)||dirty.has(k)||started.get(k)!==lastChanged.get(k))continue;
    next[k]=p[k];applied.push(k);
   }
   preferences=freezePrefs(next);
   const localPersisted=persist();note();
   return result("loaded",{applied:Object.freeze(applied),localPersisted});
  }catch{
   return result(invalidated(ticket,scope)||loadNumber!==latestLoad?"stale":"remote-error");
  }
 }
 function flushRemote(){
  if(!eligible())return Promise.resolve(result("not-eligible"));
  const ticket=serial,scope=active;
  if(!scopeAuthorized(scope)||!verified(scope.uid)||typeof adapter?.save!=="function")return Promise.resolve(result("identity-unverified"));
  if(flushJob&&flushJob.ticket===ticket)return flushJob.promise;
  if(!dirty.size)return Promise.resolve(result("clean"));
  const fields=[...dirty],versions=new Map(fields.map(k=>[k,lastChanged.get(k)]));
  const changes=Object.freeze(Object.fromEntries(fields.map(k=>[k,preferences[k]])));
  const signal=abort?.signal,job={ticket,promise:null};
  // Defer execution by a microtask so job identity is in place even if adapter throws synchronously.
  job.promise=Promise.resolve().then(async()=>{
   if(invalidated(ticket,scope))return result("stale");
   try{
    const reply=await adapter.save({uid:scope.uid,namespace:NAMESPACE,changes,signal});
    if(invalidated(ticket,scope))return result("stale");
    const applied=plain(reply)&&reply.uid===scope.uid?parsePatch(reply.applied):null;
    if(!applied||Object.keys(applied).length!==fields.length||fields.some(k=>!own(applied,k)||applied[k]!==changes[k]))return result("invalid-response");
    for(const k of fields)if(versions.get(k)===lastChanged.get(k))dirty.delete(k);
    note();return result("saved",{pending:dirty.size>0});
   }catch{
    return result(invalidated(ticket,scope)?"stale":"remote-error",{pending:!stale(ticket,scope)&&dirty.size>0});
   }
  }).finally(()=>{if(flushJob===job)flushJob=null;});
  flushJob=job;return job.promise;
 }
 return Object.freeze({enter,leave,change,selectTheme,reset,loadRemote,flushRemote,snapshot});
}
return Object.freeze({THEMES,DENSITIES,FONTS,FIELDS,DEFAULTS,NAMESPACE,VERSION,parsePatch,parsePreferences,normalizePreferences,migrateLegacy,validateScope,scopeKey,resolveAppearance,subscribeSystem,createAppearanceController});
})();
if(typeof module==="object"&&module.exports)module.exports=appearancePreferences;
const appearanceGuestIdKey="bailing:appearance:v1:test:guest-session";
let appearanceAccountUid="",appearanceAccountKind="",appearanceActiveGuestKey="";
const appearanceStorage=kind=>{try{return kind==="session"?window.sessionStorage:window.localStorage}catch{return null}};
const personalAppearance=appearancePreferences.createAppearanceController({
 accountStorage:appearanceStorage("local"),guestStorage:appearanceStorage("session"),
 getAccountUid:()=>appearanceAccountKind==="warehouse"?(warehouseAuth.appearanceUid?.()||null):appearanceAccountUid||null,matchMedia:typeof window.matchMedia==="function"?window.matchMedia.bind(window):undefined,onChange:applyAppearance
});
const appearanceThemes=Object.freeze({"gray-white":"苹果经典灰白","green":"清新绿色","blue":"商务蓝色","minimal-white":"极简白色","dark":"深色模式"});
const managementSymbols=Object.freeze({customer:["#246cce","M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],supplier:["#a44d13","M3 9l9-5 9 5-9 5-9-5v7l9 5 9-5V9 M12 14v7"],recipient:["#197a65","M12 21s6-5 6-10a6 6 0 1 0-12 0c0 5 6 10 6 10z M12 9a2 2 0 1 0 0 4 2 2 0 1 0 0-4"],receipt:["#6960c9","M6 3h12v18l-3-2-3 2-3-2-3 2V3 M9 8h6 M9 12h6"],ticketOrder:["#6960c9","M7 5H5v16h14V5h-2 M8 3h8v5H8z M8 12h8 M8 16h5"],ticketIntake:["#197a65","M4 12h16v8H4z M9 16h6 M12 3v7 M9 7l3 3 3-3"],ticketSale:["#a44d13","M3 9h10l1 11H2z M5 9V7a3 3 0 0 1 6 0v2 M15 12h7 M19 9l3 3-3 3"],ticketPick:["#246cce","M6 3h12v18H6z M9 8l1 1 2-2 M14 8h2 M9 13l1 1 2-2 M14 13h2 M9 18h7"],ticketShip:["#176785","M2 6h12v11H2z M14 10h4l4 4v3h-8 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M5 3h6"],ticketReturn:["#a63f60","M9 5 4 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4"],money:["#246cce","M4 6h16v12H4z M4 10h16 M7 14h4"],language:["#246cce","M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-4 4-4 14 0 18 M12 3c4 4 4 14 0 18"],help:["#6960c9","M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01"],appearance:["#626d7a","M4 4h16v12H4z M8 21h8 M12 16v5 M7 8h10 M7 11h7"],sound:["#bc4160","M4 10h4l5-4v12l-5-4H4z M16 9c2 2 2 4 0 6 M18 7c4 3 4 7 0 10"],user:["#616975","M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"]});
const helpVisibilityKey="bailing-v3-test-show-help";
const managementLanguages=Object.freeze({zh:["zh-CN","中文"],en:["en","English"],ja:["ja","日本語"]});
const testManagementScroll=createTestManagementScrollLock(document.body,window);
restoreHelpVisibility(document.body);
testSaleTextSize(document.body);
document.getElementById("sessionPreferences").onclick=openSessionPreferences;
new MutationObserver(records=>{if(records.some(r=>r.type==="attributes"?r.target.tagName==="DIALOG":[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches("dialog")||n.querySelector("dialog")))))testManagementScroll.sync();}).observe(document.body,{attributes:true,attributeFilter:["open"],subtree:true,childList:true});
dlg.addEventListener("close",()=>{if(!dlg.open)dlg.oncancel=null;});
const saleTicketPreviewBusy=new WeakSet();
let syncing=!1,syncPending=null,pendingRefresh=!1,stockQuery=emptyStockQuery();
setInterval(()=>syncCloud(!0),5e3),document.addEventListener("visibilitychange",()=>{document.hidden||syncCloud(!0)}),window.addEventListener("online",()=>syncCloud(!0)),dlg.addEventListener("close",()=>syncCloud(!0)),document.getElementById("account").onclick=async()=>{if(!(saving||syncing)){if(mode==="preview"){try{await V3Cloud.logout()}catch(err){}authGate();return}if(mode==="cloud"){if(cloudBlocked&&!appConfirm("此次操作尚未确认保存，退出前建议同步。仍要退出？"))return;try{await V3Cloud.logout()}catch(e2){V3Cloud.clear()}}authGate()}},window.addEventListener("beforeunload",ev=>{saving&&(ev.preventDefault(),ev.returnValue="")});
let cartonColorSerial=0;
const wheelFeedback=(()=>{
// 仅测试版：首次静音，先由店主在管理里开启。
const key="shoe-wheel-sound-v2-test";let enabled=false,ctx=null,clickBuffer=null,lastTick=-Infinity,lastVibration=-Infinity,pending=null,primed=false,resumingAt=-Infinity;
try{enabled=localStorage.getItem(key)==="on"}catch(err){}
const gestures=new WeakMap(),painted=new WeakMap();
const iosAudio=/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
const wechatAudio=/MicroMessenger/i.test(navigator.userAgent);
let audioSessionSaved=null;
// 只在支持环境音的移动入口播放，不再打开独占播放器。
function selectAudioRoute(){
 if(!iosAudio&&!wechatAudio)return true;
 try{
  const session=navigator.audioSession;
  if(!session||!["auto","ambient"].includes(session.type))return false;
  if(session.type==="ambient")return true;
  const previous=session.type;session.type="ambient";
  if(session.type!=="ambient")return false;
  if(audioSessionSaved===null)audioSessionSaved=previous;
  return true;
 }catch(err){return false;}
}
function openAudio(){resumingAt=-Infinity;}
function resetAudioRoute(){
 pending=null;
 const previous=ctx;ctx=null;clickBuffer=null;primed=false;
 if(previous&&previous.state!=="closed")try{Promise.resolve(previous.close()).catch(()=>{});}catch(err){}
 if(audioSessionSaved!==null){
  try{if(navigator.audioSession?.type==="ambient")navigator.audioSession.type=audioSessionSaved;}catch(err){}
  audioSessionSaved=null;
 }
}
// A steel detent: leading pawl contact, then a tighter notch snap.
function tickSample(t){
if(t<0||t>=.028)return 0;
const ring=(u,f,d)=>Math.sin(2*Math.PI*f*u)*Math.exp(-u*d);
const lead=.17*ring(t,1560,850)+.21*ring(t,3470,1030)+.12*ring(t,5280,1420);
const u=t-.0024;
const snap=u>0?(1-Math.exp(-u*18000))*(.24*ring(u,1130,540)+.25*ring(u,2930,390)+.15*ring(u,4590,580)):0;
return Math.min(1,(.028-t)*260)*((1-Math.exp(-t*19500))*lead+snap);
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)resetAudioRoute()});
function vibrateTick(){
if(document.hidden||typeof navigator.vibrate!=="function")return;
const now=performance.now();if(now-lastVibration<55)return;
lastVibration=now;
try{navigator.vibrate(8)}catch(err){}
}
function playTick(){const now=performance.now();if(!enabled||wheelAudioSuppressed()||!ctx||ctx.state!=="running"||!clickBuffer||now-lastTick<30)return;if((iosAudio||wechatAudio)&&navigator.audioSession?.type!=="ambient")return;try{const src=ctx.createBufferSource();src.buffer=clickBuffer;src.connect(ctx.destination);src.onended=()=>src.disconnect();src.start(0);lastTick=now;return true}catch(err){}}
function flush(){if(!pending)return;const saved=pending;if(!saved.host.isConnected||!saved.host.closest("dialog[open]")||performance.now()-saved.at>450){pending=null;return}if(ctx?.state!=="running")return;pending=null;tick(saved.host,saved.feedback)}
// 听从系统音频中断；不试图检测来电或读取其他应用的状态。
function wheelAudioSuppressed(){
 if(document.hidden||ctx?.state==="interrupted")return true;
 try{if(navigator.audioSession?.state==="interrupted")return true;}catch(err){}
 return Array.from(document.querySelectorAll("audio,video")).some(media=>!media.paused&&!media.ended&&!media.muted&&media.volume>0);
}
function unlock(){if(!enabled||wheelAudioSuppressed()||!selectAudioRoute())return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!ctx||ctx.state==="closed"){ctx=new Audio();primed=false;resumingAt=-Infinity;const rate=ctx.sampleRate,length=Math.ceil(rate*.033);clickBuffer=ctx.createBuffer(1,length,rate);const a=clickBuffer.getChannelData(0);for(let i=0;i<length;i++){a[i]=tickSample(i/rate)}ctx.addEventListener("statechange",flush)}
if(!primed)try{const src=ctx.createBufferSource();src.buffer=ctx.createBuffer(1,128,ctx.sampleRate);src.connect(ctx.destination);src.onended=()=>src.disconnect();src.start(0);primed=true}catch(err){}
if(ctx.state!=="running"&&performance.now()-resumingAt>35){resumingAt=performance.now();Promise.resolve(ctx.resume()).then(flush,()=>{})}else flush()}catch(err){}}
function mark(host,activate){gestures.set(host,performance.now());if(activate)unlock()}
function bind(host){
["pointerdown","touchstart","wheel"].forEach(type=>host.addEventListener(type,ev=>{if(ev.isTrusted)mark(host,type==="pointerdown"&&ev.pointerType==="mouse")},{passive:true}));
["pointerup","touchend","click"].forEach(type=>host.addEventListener(type,ev=>{if(ev.isTrusted)mark(host,true)},{capture:true,passive:true}));
host.addEventListener("keydown",ev=>{if(ev.isTrusted&&["ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(ev.key))mark(host,true)},true)}
function clear(host){gestures.delete(host);if(pending?.host===host)pending=null}
function tick(host,feedback=true){const now=performance.now();if(!enabled||now-(gestures.get(host)??-Infinity)>4000)return;if(wheelAudioSuppressed()){pending=null;return;}if(ctx?.state==="running"){if(playTick()&&feedback)vibrateTick();pending=null}else pending={host,at:now,feedback}}
function soundLabel(b){
 const lang=document.documentElement.lang;
 const label=b.querySelector("[data-settings-sound-label]");
 if(label){/* 管理文案由统一语言切换刷新；这里仅更新开关状态。 */b.setAttribute("aria-checked",String(enabled));}
 else{b.textContent=lang.startsWith("ja")?(enabled?"スクロール音：オン":"スクロール音：オフ"):lang.startsWith("en")?(enabled?"Scroll sound: on":"Scroll sound: off"):(enabled?"滚轮音效：开":"滚轮音效：关");b.setAttribute("aria-pressed",String(enabled));}
}
function setupSound(root){root.querySelectorAll("[data-wheel-sound]").forEach(b=>{
soundLabel(b);if(b.dataset.soundBound)return;b.dataset.soundBound="1";
b.addEventListener("click",ev=>{ev.stopPropagation();if(!ev.isTrusted)return;enabled=!enabled;pending=null;try{localStorage.setItem(key,enabled?"on":"off")}catch(err){}document.querySelectorAll("[data-wheel-sound]").forEach(soundLabel);
if(!enabled)resetAudioRoute()})});
if(!root.dataset.soundCloseBound){root.dataset.soundCloseBound="1";root.addEventListener("close",()=>{if(!document.querySelector("dialog[open] [data-wheel-sound]"))resetAudioRoute()})}}
function face(el){const span=document.createElement("span");span.className="wheel-face";el.append(span);return span}
function shade(el,d){if(!el)return;const f=el.firstElementChild;if(!f)return;const mag=Math.min(3,Math.abs(d));const angle=Math.max(-12,Math.min(12,-d*5));const scale=1-mag*.014;const opacity=Math.max(.61,1-mag*.13);const trans="perspective(360px) rotateX("+angle.toFixed(1)+"deg) scale("+scale.toFixed(3)+")";if(f.style.transform!==trans)f.style.transform=trans;const alpha=opacity.toFixed(3);if(f.style.opacity!==alpha)f.style.opacity=alpha}
function paint(host,at,count,step){const pos=host.scrollTop/step,used=new Set(),from=Math.max(0,Math.floor(pos)-4),to=Math.min(count-1,Math.ceil(pos)+4);for(let i=from;i<=to;i++){const el=at(i);if(el){used.add(el);shade(el,i-pos)}}for(const el of painted.get(host)||[])if(!used.has(el))shade(el,4);painted.set(host,used)}
function qtyPaint(host,cells,step=33){const pos=host.scrollTop/step;cells.forEach(el=>{if(!el.hidden)shade(el,Number(el.dataset.wheelValue)-pos)})}
return{openAudio,bind,clear,tick,setupSound,face,paint,qtyPaint};
})();
let stockDetailsOpen=false;
const basePartyPicker=partyPicker,baseWirePartyPicker=wirePartyPicker;
partyPicker=function(buy){
 if(!buy)return basePartyPicker(false);
 return '<div class="party-picker purchase-party-picker"><div class="purchase-supplier-current"><label for="partyInput">供货商</label>'+
  '<input id="partyInput" name="party" required autocomplete="off" maxlength="120" placeholder="点选供货商，或手填名称">'+
  '<button type="button" class="secondary" data-purchase-supplier-history disabled>交易记录</button></div>'+
  '<div class="purchase-supplier-bar"><div data-purchase-suppliers role="group" aria-label="选择供货商"></div></div>'+
  '</div>';
};
wirePartyPicker=function(form,buy){
 if(!buy)return baseWirePartyPicker(form,false);
 const input=form.elements.party,host=form.querySelector("[data-purchase-suppliers]"),history=form.querySelector("[data-purchase-supplier-history]");
 // 订货可向尚无库存的现有供货商下单；停用的仍不供选择。
 const all=orderedSuppliers(d.suppliers),suppliers=all.filter(p=>!p.inactive_at);
 const showOther=typeof saleSupplierShortcut==="function"; // 测试版才加载供货商分组。
 const shortcuts=showOther?suppliers.filter(p=>saleSupplierShortcut(p.id,p.name)):suppliers;
 // 进货标签使用已登记的完整名称，不改变原有顺序、ID 或回填逻辑。
 const byId=new Map(suppliers.map(s=>[String(s.id),s]));
 host.classList.add("supplier-picker-shared");
 host.innerHTML=supplierPickerMarkup("purchase",shortcuts.map(p=>({id:p.id,name:p.name})),
  showOther?'<button type="button" class="secondary supplier-picker-other" data-purchase-supplier-other aria-haspopup="dialog" aria-label="其他供应商">其他 ▾</button>':"");
 if(!showOther&&!suppliers.length)host.innerHTML='<small class="meta">没有可选供货商，可手填名称。</small>';
 // 独立隐藏选项只用于现有滚轮，不改变收集与保存原有供货商名称的控件。
 const picker=document.createElement("select");
 picker.hidden=true;
 picker.setAttribute("aria-hidden","true");
 if(showOther)host.append(picker);
 const active=()=>{
  const matches=d.suppliers.filter(s=>s.name===input.value.trim());
  return matches.length===1?matches[0]:null; // 历史同名时不猜交易记录归属。
 };
 function paint(){
  // 保留手填、新名称与旧草稿恢复；仅状态指示跟随现有输入值。
  const selected=active();history.disabled=!selected;
  const selectable=selected&&!selected.inactive_at?selected:null; // 停用商可核历史，不显示为选中采购商。
  input.title=input.value;
  supplierPickerPaintPurchase(host,selectable?.id||"",selectable?.name||"");
 }
 function chooseSupplier(selected){
  // 两个选择入口都回填完整原名，交易记录和必填验证继续走原事件。
  if(!selected)return;
  const live=d.suppliers.find(s=>String(s.id)===String(selected.id)&&!s.inactive_at);
  if(!live)return; // 旧快捷标签也不可选择另一设备刚停用的供货商。
  input.value=live.name;draftTouched=true;
  input.dispatchEvent(new Event("input",{bubbles:true}));
  input.dispatchEvent(new Event("change",{bubbles:true}));
 }
 picker.addEventListener("change",()=>{
  // 确认时再次确认没有在别处停用该供货商。
  const selected=d.suppliers.find(s=>String(s.id)===picker.value&&!s.inactive_at);
  chooseSupplier(selected);
 });
 host.addEventListener("click",ev=>{
  const more=ev.target.closest("[data-purchase-supplier-other]");
  if(more){
   // 订货不按库存筛选；重新打开时只保留当前可用分组，避免读到超过同步期的资料。
   const eligible=orderedSuppliers(d.suppliers).filter(p=>!p.inactive_at&&!saleSupplierShortcut(p.id,p.name));
   picker.replaceChildren(...eligible.map(p=>new Option(p.name,p.id)));
   picker.selectedIndex=eligible.findIndex(p=>p.name===input.value.trim());
   openShoeSelect(picker,{title:interfaceLanguage.translate("其他供应商"),search:true,trigger:more});
   return;
  }
  const b=ev.target.closest("[data-purchase-supplier-id]"),selected=b&&byId.get(b.dataset.purchaseSupplierId);
  chooseSupplier(selected);
 });
 input.addEventListener("input",paint);input.addEventListener("change",paint);
 history.onclick=()=>{const p=active();if(p)showPurchaseSupplierHistory(p);};
 wireSaleSupplierHold(form);paint();
 // Pending purchase drafts restore their form values after initial wiring.
 Promise.resolve().then(()=>{if(form.isConnected)paint();});
};
const SUPPLIER_ORDER_DEFAULT_FOOTER="整箱按每箱双数配货；散双按行内双数。";
document.addEventListener("submit",ev=>{
 const more=ev.target.matches?.("form#entry[data-purchase-stage=order]")&&ev.target.querySelector(".purchase-more-info");
 if(more&&(more.querySelector('input[type=file]')?.files?.length||[...more.querySelectorAll("input,select,textarea")].some(el=>el.willValidate&&!el.validity.valid)))more.open=true;
},true);
document.addEventListener("change",ev=>{
 if(ev.target.id!=="interfaceLanguage")return;
 queueMicrotask(()=>document.querySelector("[data-purchase-more-summary]")?.paintPurchaseMoreLabel?.());
},true);
document.addEventListener("beforeinput",ev=>{
 const input=ev.target;
 if(input.matches?.("[data-phone-limit]")&&ev.inputType?.startsWith("insert"))rejectOverlongPhone(ev,input,ev.data);
},true);
document.addEventListener("paste",ev=>{
 const input=ev.target;
 if(input.matches?.("[data-phone-limit]"))rejectOverlongPhone(ev,input,ev.clipboardData?.getData("text/plain"));
},true);
for(const type of ["input","change","focusin"])document.addEventListener(type,ev=>{
 const input=ev.target;
 if(!input.matches?.("[data-phone-limit]"))return;
 syncPhoneDial(input);
 if(type!=="focusin")input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]").hidden=phoneDigits(input.value)<=MOBILE_PHONE_MAX || input.value===input.dataset.phoneOriginal;
});
const paintUnscopedMatrixCustomerPrices=paintMatrixCustomerPrices;
paintMatrixCustomerPrices=function paintExperienceMatrixCustomerPrices(lines){
 const form=lines.closest("form"),name=String(form?.elements.party?.value||"").trim();
 const id=form?.saleCustomerSelection?.name===name?form.saleCustomerSelection.id:undefined;
 const identity=JSON.stringify([name,id]);let cache=lines._matrixPriceHistory;
 if(!cache||cache.data!==d||cache.identity!==identity||cache.customers!==d.customers||cache.sales!==d.sales||cache.saleLines!==d.sale_lines||cache.variants!==d.variants){
  let customer=null,selectionRequired=false;
  try{if(name)customer=resolveSaleCustomer(d,name,id)}catch{selectionRequired=true}
  // The existing history aggregator resolves a name within its customer list.
  // Pass only the already validated exact customer; never search all same names.
  const index=customer?matrixCustomerPriceOrders({...d,customers:[customer]},name):new Map();
  lines._matrixPriceHistory=cache={data:d,name,identity,index,selectionRequired,customers:d.customers,sales:d.sales,saleLines:d.sale_lines,variants:d.variants};
 }
 const hint=form?.querySelector("[data-matrix-history-customer-hint]");
 if(hint){
  const text=cache.selectionRequired?interfaceLanguage.translate("请选择客户列表中的具体客户后查看成交价。"):"";
  hint.hidden=!text;if(hint.textContent!==text)hint.textContent=text;
 }
 paintUnscopedMatrixCustomerPrices(lines);
};
document.addEventListener("invalid",ev=>{
 const extra=ev.target.closest?.(".sale-entry-extras");if(extra)extra.open=true;
},true);
window.visualViewport?.addEventListener("resize",paintSaleKeyboardFooter);
window.addEventListener("resize",paintSaleKeyboardFooter);
document.addEventListener("focusin",paintSaleKeyboardFooter);
document.addEventListener("focusout",()=>queueMicrotask(paintSaleKeyboardFooter));
document.addEventListener("click",ev=>{
 const form=ev.target.closest?.("form#entry.sale-entry");if(!form)return;
 for(const menu of form.querySelectorAll(".sale-row-more[open]"))
  if(!menu.contains(ev.target)||ev.target.closest("button"))menu.open=false;
});
document.addEventListener("click",ev=>{
 const trigger=ev.target.closest?.("form#entry.sale-entry [data-sku-picker]");
 if(!trigger)return;
 const modal=document.getElementById("shoeSelectWheel"),list=document.getElementById("shoeWheelList");
 if(!modal?.open||!list)return;
 const full=document.createElement("p");full.className="sale-sku-full-option";full.setAttribute("aria-live","polite");full.setAttribute("translate","no");
 document.getElementById("shoeWheelHelp")?.before(full);
 const paint=()=>{const value=list.querySelector('[aria-selected="true"] .wheel-face')?.textContent||"";
  if(full.textContent!==value)full.textContent=value;full.hidden=!value;};
 const observer=new MutationObserver(paint);
 observer.observe(list,{subtree:true,childList:true,attributes:true,attributeFilter:["aria-selected"]});
 paint();modal.addEventListener("close",()=>{observer.disconnect();full.remove();},{once:true});
});
document.addEventListener("change",ev=>{
 const form=ev.target.closest?.("form#entry.sale-entry");
 if(form)queueMicrotask(()=>{if(form.isConnected)paintSaleContactDisclosure(form,ev.target.name==="party")});
 if(ev.target.id==="interfaceLanguage")queueMicrotask(()=>paintSaleContactDisclosure(document.querySelector("form#entry.sale-entry")));
},true);
document.addEventListener("input",ev=>{
 const form=ev.target.closest?.("form#entry.sale-entry");
 if(form)queueMicrotask(()=>{if(form.isConnected)paintSaleContactDisclosure(form)});
},true);
document.addEventListener("submit",ev=>{const details=ev.target.matches?.("form#entry.sale-entry")&&ev.target.querySelector(".sale-contact-details");if(details)details.open=true;},true);
document.addEventListener("invalid",ev=>{const details=ev.target.closest?.(".sale-contact-details");if(details)details.open=true;},true);
let matrixFacetLedger=null,matrixFacetIndex=new Map();
const matrixField=(row,name)=>row.querySelector("[name="+name+"]");
const matrixScope=row=>["sale_model","supplier_id","sale_color","condition"].map(n=>matrixField(row,n).value);
const matrixOption=(el,value)=>{if(value&&![...el.options].some(x=>x.value===value))el.add(new Option(value,value));el.value=value;};
let customerListFilter="all";
let supplierListFilter="all";
const customerStarOrderSteps=[3,10,25,50],customerStarAmountSteps=[100000,500000,1500000,5000000];
const partyPageState={customers:0,suppliers:0};
const WAREHOUSE_PICKING_STAMP = "出库专用章";
const WAREHOUSE_PICKING_FONT = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
let returnView="pending",returnPageNo=1;
let filter="all";
const recordDateKey=beijingDateKey;
dlg.addEventListener("cancel",ev=>{saving&&ev.preventDefault()}),document.addEventListener("click",async ev=>{const b=ev.target.closest("button");if(!b)return;if(b.dataset.go){if(b.closest("#nav")&&b.dataset.go===screen)return;if(b.dataset.go==="ship"&&!saving)shipFilterKey="all";route(b.dataset.go);return}const a=b.dataset.action;if(!a||["add","remove","add-box","box-pick"].includes(a))return;if(mode==="warehouse"&&a==="wh-shipment-history"){if(!saving){shipFilterKey="已发货";route("ship");}return;}if(mode==="warehouse"&&!["close","back","home-stock","ship-pending","stock-boxes","stock-sizes"].includes(a)){if(a.startsWith("wh-stock:"))warehouseStockDetail(a.slice(9));else if(a.startsWith("wh-pick:"))warehousePickDetail(a.slice(8));else if(a.startsWith("wh-ship:"))await warehouseShip(a.slice(8),b);return;}if(a==="back"){appBack();return}if(a==="close"){if(saving){appAlert("正在保存，请稍候再返回。");return}dlg.close();return}if(a==="home-stock"){if(!saving)stockQuery=emptyStockQuery();route("stock");return}if(a==="return-review"){route("return",false,"review");return}if(a==="ship-pending"){if(!saving)shipFilterKey="pending";route("ship");return}if(a==="stock-boxes"){route("stockboxes");return}if(a==="stock-sizes"){route("stock");return}if(a==="login-password"){openPasswordChange();return}if(a==="enable-cloud"){openEnableCloud();return}if(a==="backup"){try{const backup=await V3Cloud.encryptedBackup(),url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:"application/json"})),link=document.createElement("a");link.href=url;link.download="bailing-v3-encrypted-"+beijingDateKey(new Date)+".json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);appAlert("已请求下载加密备份。请妥善保管原加密密码。")}catch(err){appAlert(err.message)}return}if(a==="finance"){route("finance");return}if(a==="return-new"){newReturnDialog();return}if(a==="visit-private"){V3Visit.open();return}if(a==="customers"||a==="suppliers"){route(a);if(dlg.open&&screen===a&&!saving)dlg.close();return}if(a.startsWith("records")){filter=a.split("-")[1]||"all",route("records");return}const[t,x,y]=a.split(":");if(t==="cancel-sale"){cancelSaleDialog(x);return}if(t==="supplier-work-draft"){if(saving)return;const draft=supplierWorkDrafts(d).find(row=>row.id===x);if(!draft){appAlert("草稿不存在，请刷新。");return}const proceed=()=>{entry(true,null,draft);window.scrollTo(0,0)};if(!offerSupplierWorkDraftBeforeLeave(proceed))proceed();return}if(t==="supplier-receiving-settings"){openSupplierReceivingSettings();return}if(t==="saved-supplier-order"){openSavedSupplierOrder(x);return}if(t==="delete-pending-purchase"){deletePendingPurchase(x);return}if(t==="pending-purchase"){if(saving||!mayLeaveDraft())return;const pending=purchaseDrafts(d).find(r=>r.id===x);if(pending){draftTouched=false;entry(true,pending);window.scrollTo(0,0)}return}if(t==="edit-purchase-note"){editPurchaseCorrection(x);return}if(t==="adjust-stock-lot"){openStockAdjustment(x);return}if(t==="shoe-category"){editShoeCategory(x);return}if(t==="related-docs"){showRelatedDocumentRows(x,y);return}if(t==="detail"){b.closest("#records")?showRecordOverview(x,y):showDetail(x,y);return}if(t==="receipt"){showBusinessReceipt(x,y);return}if(t==="receipt-print"){window.print();return}if(t==="partynew"){partyEditor(x);return}if(t==="customer-transactions"){openCustomerOrderHistory("",{customerId:x});return}if(t==="partyedit"){partyEditor(x,y);return}if(t==="customer-state"){customerStateDialog(x,y);return}if(t==="supplier-state"){supplierStateDialog(x,y);return}if(t==="customer"){partyEditor("customers",x);return}if(t==="edit-sale"){pendingSaleEditor(x);return}if(t==="address"){appAlert("请在客户管理修改常用地址；已开单地址不会改变。如需更正，请取消后重新开单。");return}if(t==="notify"){if(!get(d,"sales",x).delivery_address){appAlert("这张单没有收货地址。请在客户管理补好地址，再取消并重新开单。");return}warehouseReminder(x);return}if(t==="ship"){confirmShipment(x);return}if(t==="return-edit"){newReturnDialog(x);return}if(t==="return-withdraw"){
 if(appConfirm(returnActionLabel("撤回这张退货单？记录会保留，释放可退数量和退款额度，不改变库存或实际退款。","Withdraw this return? The record will be kept. Return quantity and planned refund allowance will be released; stock and cash will not change.","この返品を取り消しますか？履歴は残ります。返品可能数と返金可能額は戻り、在庫や実際の返金は変わりません。")))await act(()=>withdrawPendingReturn(d,x),null,()=>{if(dlg.open)showDetail("return",x)});
 return;
}if(t==="refund"){refundDialog(x);return}if(t==="approve"&&appConfirm("确认收到鞋？会回补折价库存，不会登记退款。")&&act(()=>decide(d,x,!0)),t==="reject"&&appConfirm("确认拒绝？")&&act(()=>decide(d,x,!1)),t==="wechat"){warehouseReminder(x);return}if(t==="shipment-no-copy"){copyShipmentNumber(x,b);return}});
if(typeof window.__bailingSplitState==="undefined")authGate();
const RECEIPT_SHOP_NAME="百玲鞋业",SEAL_ISSUER="沈阳南塔鞋城百玲鞋业",SEAL_GLYPHS={".":["M168 -16C214 -16 249 20 249 65C249 110 214 147 168 147C121 147 86 110 86 65C86 20 121 -16 168 -16Z",167.5,65.5,335,-16,147],0:["M297 -16C428 -16 549 99 549 372C549 642 428 757 297 757C164 757 44 642 44 372C44 99 164 -16 297 -16ZM297 17C231 17 174 96 174 372C174 645 231 723 297 723C361 723 420 644 420 372C420 97 361 17 297 17Z",296.5,370.5,593,-16,757],1:["M57 0 432 -2V27L319 47C317 110 316 173 316 235V580L320 741L305 752L54 693V659L181 676V235L179 47L57 30Z",243,375,466,-2,752],2:["M61 0H544V105H132C184 154 235 202 266 229C440 379 522 455 522 558C522 676 450 757 300 757C178 757 69 697 59 584C69 561 91 545 116 545C144 545 172 560 182 618L204 717C221 722 238 724 255 724C337 724 385 666 385 565C385 463 338 396 230 271C181 214 122 146 61 78Z",301.5,378.5,594,0,757],3:["M274 -16C434 -16 537 66 537 189C537 294 480 369 332 390C461 418 514 491 514 580C514 684 439 757 292 757C179 757 80 709 72 597C81 578 99 568 121 568C153 568 179 583 188 628L208 719C224 722 239 724 254 724C334 724 381 672 381 575C381 460 318 405 227 405H191V367H232C340 367 397 304 397 189C397 79 338 17 232 17C213 17 197 19 183 24L163 115C154 172 133 190 99 190C75 190 53 177 43 149C56 44 135 -16 274 -16Z",290,370.5,593,-16,757],4:["M335 -16H455V177H567V265H455V753H362L33 248V177H335ZM84 265 219 474 335 654V265Z",300,368.5,593,-16,753],5:["M261 -16C427 -16 543 70 543 219C543 366 443 443 283 443C236 443 193 438 151 424L166 635H519V741H128L104 391L132 375C167 387 202 394 242 394C338 394 400 331 400 213C400 86 338 17 238 17C213 17 195 20 177 27L159 119C152 170 132 189 97 189C72 189 49 176 39 150C51 47 132 -16 261 -16Z",291,362.5,594,-16,741],6:["M308 -16C456 -16 551 88 551 227C551 360 479 451 352 451C287 451 232 429 188 385C213 557 325 689 518 733L513 757C232 729 45 526 45 285C45 97 147 -16 308 -16ZM185 352C221 387 260 400 301 400C377 400 419 336 419 216C419 80 371 17 309 17C232 17 183 111 183 310Z",298,370.5,594,-16,757],7:["M149 0H261L522 674V741H58V635H464L140 9Z",290,370.5,588,0,741],8:["M285 -16C448 -16 541 65 541 190C541 284 487 352 366 410C474 458 514 520 514 586C514 679 444 757 301 757C171 757 72 680 72 561C72 471 119 397 220 347C112 306 54 245 54 158C54 56 131 -16 285 -16ZM344 421C214 478 185 540 185 604C185 677 239 723 298 723C368 723 407 666 407 590C407 521 389 470 344 421ZM244 337C379 277 419 217 419 143C419 65 375 17 295 17C214 17 166 70 166 174C166 243 188 289 244 337Z",297.5,370.5,594,-16,757],9:["M106 -19C379 38 550 215 550 446C550 640 454 757 291 757C156 757 44 671 44 511C44 372 136 291 263 291C321 291 369 308 402 336C373 174 278 70 100 9ZM408 369C381 346 351 335 315 335C232 335 177 407 177 528C177 662 230 724 294 724C363 724 413 652 413 462C413 429 411 398 408 369Z",297,369,596,-19,757],专:["M757 769 693 685H511L540 792C566 790 577 801 583 812L425 859C417 818 403 755 384 685H96L104 656H376C361 601 345 543 328 489H38L46 460H319C304 412 289 368 275 332C261 325 247 316 237 308L353 235L400 289H657C629 234 583 161 543 105C471 132 371 151 237 151L231 139C363 95 538 -7 620 -99C720 -117 742 12 573 92C654 142 743 209 798 261C821 263 832 265 840 274L728 382L659 317H402L446 460H932C946 460 957 465 960 476C916 518 839 579 839 579L773 489H454L503 656H845C859 656 869 661 872 672C829 712 757 769 757 769Z",499,379.149,1e3,-100.70104519353863,859],业:["M101 640 87 634C142 508 202 338 208 200C322 90 402 372 101 640ZM849 104 781 5H674V163C770 296 865 462 917 572C940 570 952 578 958 590L800 643C771 525 723 364 674 228V792C697 795 704 804 706 818L558 832V5H450V794C473 797 480 806 482 820L334 834V5H41L49 -23H945C959 -23 970 -18 973 -7C929 37 849 104 849 104Z",507,405.5,1e3,-23,834],出:["M930 327 782 340V33H554V429H734V373H754C798 373 848 392 848 400V710C872 714 880 723 881 735L734 749V458H554V799C580 803 588 812 590 827L435 842V458H263V712C289 716 298 724 300 735L152 750V469C140 461 128 450 120 440L235 372L270 429H435V33H216V305C242 309 251 317 253 328L103 343V45C91 36 79 25 71 16L188 -54L223 5H782V-79H803C846 -79 896 -60 896 -51V301C921 305 928 314 930 327Z",500.5,381.5,1e3,-79,842],南:["M325 498 316 493C340 458 364 402 364 354C450 280 553 448 325 498ZM596 838 441 851V704H40L49 676H441V544H250L121 596V-90H140C190 -90 241 -62 241 -48V515H773V56C773 43 768 35 751 35C725 35 622 43 621 43V28C673 21 695 7 712 -11C728 -28 733 -55 737 -92C874 -80 893 -34 893 44V496C914 500 927 509 934 516L818 605L763 544H560V676H934C949 676 961 681 964 692C915 733 836 791 836 791L767 704H560V810C587 814 594 824 596 838ZM656 388 607 330H550C591 367 633 414 661 448C683 447 695 455 699 466L566 504C556 453 538 382 522 330H284L292 302H441V181H262L270 153H441V-59H461C520 -59 554 -39 555 -34V153H727C741 153 751 158 754 169C716 202 655 248 655 248L601 181H555V302H720C734 302 744 307 746 318C711 348 656 388 656 388Z",502,379.5,1e3,-92,851],售:["M451 860 442 854C471 821 500 767 506 719C605 644 708 835 451 860ZM784 777 723 700H310L304 702C323 727 340 752 356 777C378 774 392 783 397 793L246 854C201 721 120 575 33 487L44 478C93 504 139 537 182 574V260H203H207V-90H224C270 -90 321 -64 321 -54V-14H717V-81H736C775 -81 832 -59 833 -52V169C856 174 871 184 878 193L761 282L706 220H328L224 261C269 267 296 292 296 300V316H912C926 316 938 321 940 332C896 371 824 423 824 423L761 345H592V437H837C851 437 862 442 865 453C824 488 760 537 760 537L703 466H592V555H833C847 555 857 560 860 571C821 606 756 654 756 654L699 584H592V672H870C884 672 895 677 898 688C855 725 784 777 784 777ZM717 15H321V192H717ZM480 345H296V437H480ZM480 466H296V555H480ZM480 584H296V672H480Z",486.5,385,1e3,-90,860],城:["M453 428H532C529 271 524 197 510 179C506 174 502 172 494 172L421 176C448 260 453 346 453 421ZM839 525C824 459 806 399 786 344C770 427 763 518 760 610H946C960 610 970 615 973 626C952 645 923 668 901 685C950 710 952 802 789 806C794 810 796 816 796 821L651 836C651 769 652 703 654 639H470L345 684V582C317 613 286 645 286 645L240 568V789C267 793 275 803 277 817L130 831V565H33L41 536H130V233C83 220 44 209 20 204L80 70C92 75 102 86 105 99C209 169 285 228 338 271C325 147 289 26 192 -76L201 -86C323 -17 386 76 419 171V163C446 156 469 143 480 129C490 117 493 93 493 72C528 73 558 79 581 98C620 131 628 219 632 413C651 416 663 423 669 430L574 508L523 457H453V610H656C663 459 679 319 717 195C654 87 573 5 467 -64L476 -79C587 -30 676 31 747 112C765 69 786 28 812 -10C842 -56 915 -109 966 -74C985 -61 979 -25 952 38L974 208L963 210C947 169 926 120 912 95C902 77 897 76 886 93C860 128 839 169 822 214C865 285 901 367 931 463C957 462 967 468 972 480ZM849 685 813 639H759C758 690 759 742 760 793L775 796C800 771 829 730 838 691ZM240 536H345V421C345 380 344 338 341 296L240 265Z",498.53,375,1e3,-86,836],塔:["M467 355 475 326H786C800 326 811 331 814 342C775 378 709 429 709 429L652 355ZM17 164 73 30C85 35 94 46 97 59C228 149 322 224 381 273L377 283L249 238V534H364C378 534 388 539 390 550C361 588 304 647 304 647L254 563H249V785C276 790 283 800 286 814L135 827V563H28L36 534H135V200C84 183 42 170 17 164ZM400 229V-90H419C477 -90 511 -65 511 -57V-9H754V-80H773C813 -80 868 -56 869 -48V181C890 186 904 195 910 203L798 287L744 229H525L400 281ZM754 20H511V201H754ZM664 577C707 466 801 377 909 324C914 370 943 418 989 434V447C883 468 742 510 677 587C687 588 695 589 700 591H719C758 591 806 609 806 617V697H954C968 697 978 702 981 712C947 749 887 804 887 804L835 725H806V813C827 817 833 825 835 836L700 848V725H560V814C581 817 586 825 588 836L453 848V725H318L326 697H453V581H471C494 581 519 588 537 595C491 496 386 375 284 304L290 293C439 351 594 462 664 577ZM560 697H700V612L560 644Z",503,379,1e3,-90,848],库:["M591 650 445 692C435 661 417 612 396 560H251L259 532H384C359 472 331 410 308 364C292 358 276 349 265 341L373 267L418 315H543V176H226L235 148H543V-89H564C625 -89 660 -65 661 -60V148H934C949 148 960 153 963 164C916 203 840 258 840 258L774 176H661V315H869C883 315 894 320 897 331C855 369 786 423 786 423L726 344H661V468C687 471 695 482 697 495L543 511V344H424C448 396 480 468 507 532H903C918 532 929 537 931 548C885 586 809 642 809 642L742 560H519L548 630C574 628 586 638 591 650ZM867 804 807 722H601C656 752 652 862 459 852L452 846C483 818 520 769 532 725L538 722H249L116 769V451C116 273 111 77 24 -77L35 -85C220 60 230 280 231 451V693H950C964 693 974 698 977 709C936 748 867 804 867 804Z",500.5,381.82,1e3,-89,852.6402780990923],沈:["M94 212C83 212 51 212 51 212V193C71 191 88 187 101 177C125 161 129 65 110 -39C117 -77 141 -90 164 -90C212 -90 245 -57 246 -6C249 84 208 120 207 175C206 201 212 236 218 269C229 325 284 553 316 677L299 680C141 270 141 270 123 233C113 212 108 212 94 212ZM34 608 26 602C58 566 93 508 101 456C201 382 296 573 34 608ZM94 834 86 827C122 789 164 728 178 673C286 602 375 807 94 834ZM771 479 634 491C637 535 639 579 640 625H828L807 486L817 480C853 512 907 568 939 603C959 604 969 606 977 615L878 711L820 653H641L643 802C668 806 678 815 681 830L527 845V653H410C405 671 398 690 390 710H379C375 645 354 597 324 573C231 451 465 396 417 625H527C523 346 490 114 263 -73L274 -88C514 38 596 210 625 415V37C625 -38 642 -60 732 -60H804C932 -60 974 -38 974 8C974 28 968 42 939 55L937 212H925C908 147 891 82 881 63C875 51 871 49 861 48C853 48 836 48 815 48H764C742 48 738 53 738 68V453C760 456 769 466 771 479Z",501.5,377.5,1e3,-90,845],玲:["M583 569 572 564C595 518 617 452 617 394C702 310 817 481 583 569ZM452 176 443 166C544 112 670 10 725 -78C821 -114 861 21 691 110C755 169 832 242 879 289C902 291 913 293 921 302L814 407L748 345H402L411 316H748C724 262 689 186 659 126C606 148 538 166 452 176ZM690 783C717 784 728 792 732 805L574 857C543 716 449 499 336 370L345 362C494 459 610 616 677 755C717 600 790 462 893 378C901 427 932 464 982 491L984 505C865 552 743 643 690 783ZM317 823 259 745H24L32 717H145V459H35L43 430H145V147C90 133 45 122 17 116L80 -16C92 -12 101 -1 104 12C248 96 346 163 410 209L406 220L258 178V430H366C379 430 389 435 391 446C364 480 313 531 313 531L269 459H258V717H394C408 717 419 722 421 733C383 770 317 823 317 823Z",500.5,386.517,1e3,-83.96669150626558,857],用:["M263 509H442V296H255C262 352 263 409 263 462ZM263 537V742H442V537ZM147 771V461C147 272 138 79 29 -73L40 -81C178 13 231 139 251 267H442V-76H463C523 -76 558 -52 558 -44V267H759V69C759 56 754 48 737 48C716 48 619 55 619 55V41C668 33 689 20 704 3C718 -14 723 -42 726 -78C859 -66 876 -22 876 57V720C899 725 914 734 921 743L803 836L748 771H281L147 818ZM759 509V296H558V509ZM759 537H558V742H759Z",475,377.5,1e3,-81,836],百:["M185 547V-83H204C255 -83 304 -55 304 -41V5H700V-78H719C762 -78 820 -52 821 -44V499C842 503 855 511 861 519L746 610L690 547H435C478 594 523 661 559 725H920C935 725 946 730 949 741C901 781 822 839 822 839L753 753H53L61 725H413C409 667 403 596 397 547H312L185 598ZM700 518V301H304V518ZM700 33H304V272H700Z",501,378,1e3,-83,839],章:["M414 859 406 854C427 830 450 789 455 751C551 683 654 858 414 859ZM838 186 774 105H558V209H686V166H707C748 166 806 190 806 198V423C825 427 837 434 842 441L731 526L677 468H312L187 517V147H204C253 147 305 173 305 184V209H437V105H46L54 77H437V-89H459C522 -89 558 -71 558 -66V77H928C943 77 953 82 956 93C911 131 838 186 838 186ZM686 439V354H305V439ZM686 238H305V325H686ZM801 817 739 735H95L104 706H613C602 663 585 607 567 564H386C441 585 455 679 284 706L276 700C294 670 314 624 314 580C323 572 331 567 340 564H37L45 535H940C955 535 966 540 969 551C926 591 855 646 855 646L793 564H603C646 591 690 624 718 651C741 649 752 657 757 669L628 706H887C901 706 912 711 915 722C872 761 801 817 801 817Z",503,385,1e3,-89,859],货:["M603 292 449 323C444 114 430 12 44 -67L50 -84C332 -53 453 0 509 78C659 37 764 -23 823 -68C936 -145 1122 69 521 96C549 144 557 202 565 270C588 270 599 280 603 292ZM305 84V361H697V85H717C755 85 814 105 815 112V345C833 348 845 356 851 363L740 447L688 389H312L189 438V47H206C254 47 305 73 305 84ZM415 796 274 855C231 756 135 626 26 544L35 533C96 556 155 587 207 623V434H227C271 434 316 454 318 461V669C335 672 345 678 349 687L307 702C335 728 359 755 378 780C402 779 411 786 415 796ZM648 837 506 849V625C451 591 394 560 339 535L344 523C398 537 453 553 506 572V543C506 470 531 451 635 451H747C924 451 968 464 968 511C968 530 959 542 927 553L923 638H912C897 598 882 566 873 555C865 548 856 546 843 545C828 544 794 544 758 544H655C622 544 616 548 616 563V614C702 650 780 689 837 726C870 721 887 726 895 737L755 815C721 779 673 739 616 698V812C637 814 646 823 648 837Z",497,385.189,1e3,-84.62145855439252,855],进:["M93 828 83 823C126 765 176 681 191 608C302 528 393 746 93 828ZM854 706 799 625H782V805C808 809 815 819 818 833L675 847V625H557V806C582 809 590 819 593 833L448 847V625H332L340 596H448V454L447 395H304L312 366H445C438 257 415 167 355 88L364 80C485 150 536 246 551 366H675V61H695C735 61 782 85 782 97V366H956C970 366 980 371 983 382C946 421 880 479 880 479L822 395H782V596H928C942 596 951 601 954 612C918 651 854 706 854 706ZM555 395C556 414 557 434 557 454V596H675V395ZM162 128C117 100 60 63 18 39L100 -84C108 -79 113 -70 110 -61C145 -2 198 76 219 110C232 129 242 131 255 110C331 -20 416 -65 629 -65C716 -65 826 -65 895 -65C901 -17 927 24 973 36V48C864 41 774 41 666 40C448 40 345 57 271 146V450C299 455 314 463 322 472L203 568L147 494H29L35 466H162Z",500.5,381.5,1e3,-84,847],退:["M92 828 83 823C125 765 174 680 189 608C298 529 389 744 92 828ZM573 391 563 383C651 312 764 198 808 102C901 52 954 185 791 298C836 314 890 332 920 345C941 339 951 342 956 350L839 439C848 444 854 448 854 450V732C875 736 888 745 895 753L783 838L730 779H525L407 825V231C407 208 403 198 369 175L444 66C453 72 462 81 469 94C567 150 648 206 690 236L687 248L520 209V450H740V418H759C782 418 812 427 832 436C813 405 784 357 758 319C711 346 650 371 573 391ZM520 751H740V631H520ZM520 479V602H740V479ZM166 120C123 94 71 59 31 38L111 -83C119 -77 123 -69 121 -59C154 -2 206 71 226 105C238 122 248 125 262 106C339 -19 423 -64 629 -64C716 -64 824 -64 892 -64C897 -17 923 24 968 34V47C860 40 771 40 666 39C457 39 353 57 277 139V447C305 452 320 460 328 469L207 567L151 492H41L47 463H166Z",499.5,377.5,1e3,-83,838],销:["M962 738 828 806C815 748 781 644 751 574L762 564C820 612 885 679 924 724C948 722 957 728 962 738ZM413 787 403 781C439 731 477 657 484 592C578 515 672 707 413 787ZM795 210H531V345H795ZM260 779C286 781 296 789 299 802L147 850C131 745 77 564 18 464L28 457C50 475 71 495 91 516L96 498H160V332H24L32 304H160V96C160 76 152 67 109 33L220 -67C229 -58 237 -42 241 -22C318 67 380 150 409 194L403 203C357 174 311 146 269 122V304H407C412 304 416 305 419 306V-89H436C486 -89 531 -63 531 -50V182H795V55C795 43 791 36 775 36C753 36 671 42 671 42V28C714 21 733 7 747 -9C760 -27 764 -53 767 -89C892 -78 908 -34 908 43V485C928 489 943 498 949 505L837 591L785 532H723V811C747 815 754 824 756 836L612 849V532H537L419 581V335C385 368 341 405 341 405L289 332H269V498H381C395 498 406 503 408 514C373 549 314 600 314 600L261 527H101C142 573 179 625 209 676H401C415 676 425 681 428 692C392 726 333 776 333 776L281 705H225C239 730 251 755 260 779ZM795 374H531V504H795Z",490,380.5,1e3,-89,850],阳:["M436 765V741L332 838L270 778H197L74 825V-90H94C150 -90 184 -62 184 -53V749H277C263 670 236 555 216 490C271 425 291 349 291 282C291 252 283 235 269 228C261 223 255 222 245 222C234 222 203 222 185 222V210C208 205 225 195 232 184C241 168 246 124 246 89C363 92 402 152 401 248C401 329 354 428 242 492C297 553 364 656 402 717C417 717 428 718 436 722V-88H456C514 -88 549 -63 549 -54V16H797V-72H817C875 -72 916 -44 916 -37V724C939 729 952 738 961 746L851 835L792 765H562L436 813ZM549 381H797V45H549ZM549 410V737H797V410Z",517.5,374,1e3,-90,838],鞋:["M624 844V672H474L482 643H624V455H493L397 528L349 477H316V536H323C362 536 406 553 406 560V695H506C520 695 529 700 532 711C503 742 452 787 452 787L409 724H406V808C429 811 436 820 438 833L305 845V724H216V812C240 816 247 825 249 837L110 850V724H30L38 695H110V528H129C158 528 191 537 206 545V477H168L61 520V198H76C118 198 163 221 163 229V246H204V144H30L38 115H204V-89H224C281 -89 316 -65 316 -58V115H491C505 115 515 120 518 131C480 164 419 210 419 210L366 144H316V246H358V215H376C409 215 461 233 462 239V435L466 436L469 427H946C961 427 971 432 974 443C932 479 864 531 864 531L803 455H745V643H922C936 643 946 648 949 659C911 694 848 742 848 742L793 672H745V802C772 806 780 816 781 830ZM216 695H305V592H216ZM624 416V239H474L482 211H624V-24H415L423 -52H953C967 -52 978 -47 980 -36C939 2 868 56 868 56L807 -24H744V211H925C939 211 949 216 952 227C912 263 846 316 846 316L788 239H744V379C767 383 774 391 775 403ZM163 275V449H212V275ZM358 275H308V449H358Z",505,380.5,1e3,-89,850]},SEAL_STAR="250.00,191.00 261.23,225.55 297.55,225.55 268.17,246.90 279.39,281.45 250.00,260.10 220.61,281.45 231.83,246.90 202.45,225.55 238.77,225.55";
const SLIP_TYPES={purchase:{title:"采购入库单",stamp:"进货专用章",dateLabel:"入库"},sale:{title:"销售单",stamp:"销售专用章",dateLabel:"开单"},shipment:{title:"出库单",stamp:"出库专用章",dateLabel:"出库"},return:{title:"退货单",stamp:"退货专用章",dateLabel:"退货"}};
