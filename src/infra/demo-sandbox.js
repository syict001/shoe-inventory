/* @shoe-part demoSandbox */
let demoSandboxRole="",demoOwnerRevision=null,demoWarehouseSession=null;
const demoSandboxKey="shoe-v3-role-sandbox-v1";
const demoAccountKey="shoe-v3-demo-warehouse-accounts-v1";

function readRoleDemo(){
 const raw=localStorage.getItem(demoSandboxKey);
 if(raw){
  const state=JSON.parse(raw);
  if(!Number.isSafeInteger(state.revision)||!validData(state.data)||!state.evidence)throw Error("本机演示数据格式不正确。");
  return state;
 }
 const data=seed(),first=data.sales[0];
 setDelivery(data,first.id,{recipient:"演示收货人",phone:"",delivery_address:"演示街道 1 号（虚构地址）"});
 notifyWarehouse(data,first.id);
 const state={revision:1,data,evidence:{}};
 localStorage.setItem(demoSandboxKey,JSON.stringify(state));
 return state;
}
function writeRoleDemo(state){
 try{localStorage.setItem(demoSandboxKey,JSON.stringify(state));}
 catch{throw Error("本机演示空间不足，请减少样例照片后重试。");}
}
function withDemoLock(key,operation){
 return globalThis.navigator?.locks?navigator.locks.request(key,operation):operation();
}
function demoWarehouseSnapshot(state){
 const data=state.data,products=new Map(data.products.map(p=>[p.id,p]));
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 const shipped=new Map(data.shipments.map(sh=>[sh.sale_id,sh]));
 const shoe=v=>({model:products.get(v?.product_id)?.sku||"",category:products.get(v?.product_id)?.category||"",
  color:v?.color||"",size:v?.size||""});
 return {revision:state.revision,stock:inventory(data).map(v=>({...shoe(v),physical:v.physical,reserved:v.reserved,
  available:v.available,discounted:v.discounted})),
  orders:data.sales.filter(s=>s.status==="已发货"||(s.status==="待发货"&&s.warehouse_notified_at)).map(s=>{
   const shipment=shipped.get(s.id);
   return {id:s.id,number:orderNumber(s),status:s.status,created_at:s.created_at,
    shipment:shipment?orderNumber(shipment):null,shipped_at:shipment?.shipped_at||"",
    recipient:s.recipient||"",phone:s.phone||"",delivery_address:s.delivery_address||"",
    items:data.sale_lines.filter(l=>l.sale_id===s.id).map(l=>({...shoe(variants.get(l.variant_id)),qty:l.qty}))};
  })};
}
function readLocalTracking(state){
 return Object.fromEntries(Object.entries(state.evidence).filter(([,v])=>v.tracking_no).map(([id,v])=>[id,v.tracking_no]));
}
function readDemoLogisticsSearch(state){
 return Object.fromEntries(Object.entries(state.evidence).map(([id,v])=>[id,{
  carrier:v.carrier,tracking_no:v.tracking_no,freight_fen:v.freight_fen,courier_name:v.courier_name,
  phone_last4:(v.courier_phone||"").replace(/[^0-9]/g,"").slice(-4),note:v.note
 }]));
}
async function demoWarehouseRequest(name,args={}){
 if(demoSandboxRole!=="warehouse")throw Error("请先打开本机库房演示。");
 if(demoWarehouseSession&&!readDemoAccounts().some(a=>a.username===demoWarehouseSession.username&&a.hash===demoWarehouseSession.hash&&a.state==="active"))
  throw Error("该本机演示账号已停用或密码已更新，请退出后重登。");
 if(name==="ship_logistics")return withDemoLock(demoSandboxKey,()=>{
  const state=readRoleDemo(),{p_sale:id,p_revision:revision,p_note:note,p_photo_base64:photo,p_logistics:fields}=args;
  const sale=state.data.sales.find(s=>s.id===id);
  if(sale?.status==="已发货")return {status:"already_shipped"};
  if(state.revision!==revision)return {status:"conflict"};
  if(!sale||sale.status!=="待发货"||!sale.warehouse_notified_at)return {status:"unavailable"};
  ship(state.data,id);
  if(note||photo||Object.keys(fields).length)state.evidence[id]={note,photo,...fields};
  state.revision++;
  writeRoleDemo(state);
  return {status:"saved"};
 });
 const state=readRoleDemo();
 if(name==="read")return demoWarehouseSnapshot(state);
 if(name==="tracking")return readLocalTracking(state);
 if(name==="search_logistics")return readDemoLogisticsSearch(state);
 if(name==="evidence")return Object.hasOwn(state.evidence,args.p_sale)?state.evidence[args.p_sale]:null;
 throw Error("不支持的演示操作。");
}
async function openLocalTestOwner(){
 demoSandboxRole="owner";
 startWork("demo",await V3Demo.sync());
 document.getElementById("cloudStatus").textContent="本机店主演示 · 仅限虚构资料";
 mountTestOwnerManagementButton();
}
function hasTestOwnerTools(){return mode==="demo"&&(!!testOwnerToken||demoSandboxRole==="owner");}
function mountTestOwnerManagementButton(){
 document.getElementById("testOwnerManage")?.remove();
 const button=document.createElement("button");
 button.type="button";button.className="secondary";button.id="testOwnerManage";
 button.textContent="管理";button.onclick=showTestOwnerManagement;
 document.getElementById("account").before(button);
}

function readDemoAccounts(){return JSON.parse(localStorage.getItem(demoAccountKey)||"[]");}
async function demoPasswordVerifier(password,salt){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
 const digest=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:210000,salt:new Uint8Array(salt)},key,256);
 return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function callDemoWarehouseOwner(action,fields={}){
 if(demoSandboxRole!=="owner")throw Error("请先打开本机店主演示。");
 if(action==="list")return readDemoAccounts().map(({username,state})=>({username,state}));
 if(!["create","reset","disable"].includes(action))throw Error("不支持的演示操作。");
 const username=fields.username;
 if(!/^demo-[a-z0-9][a-z0-9._-]{0,26}$/.test(username))throw Error("本机练习账号请用 demo- 开头，例如 demo-warehouse。");
 const verifier=action==="disable"?null:await (async()=>{
  const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));
  return {salt,hash:await demoPasswordVerifier(fields.password,salt)};
 })();
 return withDemoLock(demoAccountKey,()=>{
  const rows=readDemoAccounts(),current=rows.find(a=>a.username===username);
  if(action==="create"){
   if(current)throw Error("该本机演示账号已存在。");
   if(rows.length>=40)throw Error("本机演示账号已满。");
   rows.push({username,state:"active",...verifier});
  }else{
   if(!current||current.state!=="active")throw Error("该本机演示账号已停用或不存在。");
   if(action==="reset")Object.assign(current,verifier);
   else current.state="disabled";
  }
  localStorage.setItem(demoAccountKey,JSON.stringify(rows));
  return {status:"saved"};
 });
}
async function loginDemoWarehouse(username,password){
 const row=readDemoAccounts().find(x=>x.username===username&&x.state==="active");
 if(!row||await demoPasswordVerifier(password,row.salt)!==row.hash)throw Error("本机演示账号或密码不正确，或账号已停用。");
 demoWarehouseSession={username,hash:row.hash};
}
/* @shoe-end */
