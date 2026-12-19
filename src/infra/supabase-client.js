/* @shoe-part RelationalClient */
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
 let key=null,salt=null,revision=0,pending=false;
 return {
  async unlock(password,confirm){
   const current=await transport.load(null);
   if(!current){
    if(password!==confirm)throw Error('两次账套加密密码不一致');
    const first=blankFormal();
    salt=newSalt();key=await accountKey(password,salt);revision=0;
    try{await this.save(first);return first;}catch(err){this.clear();throw err;}
   }
   const candidate=await accountKey(password,current.payload.salt);
   const data=await decryptRecords(domain,current.revision,current.payload,candidate);
   key=candidate;salt=current.payload.salt;revision=current.revision;return data;
  },
  async save(data){
   if(!key||pending)throw Error('请先解锁账套并等待上一次保存结束');
   pending=true;
   try{
    const prev=revision,next=prev+1,writeId=crypto.randomUUID(),activeKey=key;
    const ciphertext=await encryptRecords(domain,next,data,key,salt);
    if(key!==activeKey) throw Error('账号已锁定');
    let result;
    try{result=await transport.save(prev,writeId,ciphertext);}
    catch(err){
     const r=await transport.load(null);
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
   const current=await transport.load(onlyChanges?revision:null);
   if(current?.same)return null;
   if(!current)throw Error('云端账套不存在');
   const data=await decryptRecords(domain,current.revision,current.payload,key);
   revision=current.revision;return data;
  },
  clear(){key=null;salt=null;revision=0;}
 };
}

return secureClient;})();

/* @shoe-part V3Cloud */
const V3Cloud=(()=>{const API="https://pswtuqtasfkthpahyudq.supabase.co",PUBLIC="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",TABLE="/__old-vault-disabled";let session=null,key=null,salt=null,revision=0,ready=!1,sessionDeadline=0;const enc=new TextEncoder,dec=new TextDecoder,b64=bytes=>{let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(""))},unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),rand=n=>crypto.getRandomValues(new Uint8Array(n));async function derive(pass,s){const raw=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",!1,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:s,iterations:6e5,hash:"SHA-256"},raw,{name:"AES-GCM",length:256},!1,["encrypt","decrypt"])}async function seal(value,k,s){const iv=rand(12),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc.encode(JSON.stringify(value)));return{version:1,salt:b64(s),iv:b64(iv),cipher:b64(new Uint8Array(cipher))}}async function open(payload,k){if(payload.version!==1)throw Error("不支持的加密格式");return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(payload.iv)},k,unb64(payload.cipher))))}function apiError(status2,v){const c=(v==null?void 0:v.error_code)||(v==null?void 0:v.code)||"";return c==="invalid_credentials"?"邮箱或登录密码不正确":c==="email_not_confirmed"?"请先验证邮箱":status2===429?"请求过于频繁，请稍后重试":(v==null?void 0:v.msg)||(v==null?void 0:v.message)||(v==null?void 0:v.error_description)||"请求失败 ("+status2+")"}async function req(path2,method="GET",body,bearer=session==null?void 0:session.access_token){if(sessionDeadline&&Date.now()>=sessionDeadline&&bearer&&bearer===session?.access_token)throw Error("本次登录已满 1 小时，请重新登录。");const ctl=appAbortController(),timer=setTimeout(()=>ctl.abort(),2e4);try{const r=await fetch(API+path2,{method,headers:{apikey:PUBLIC,"Content-Type":"application/json",...bearer?{Authorization:"Bearer "+bearer}:{},...path2.startsWith(TABLE)&&method!=="GET"?{Prefer:"return=representation"}:{}},signal:ctl.signal,cache:"no-store",...body===void 0?{}:{body:JSON.stringify(body)}}),raw=await r.text();let v=null;try{v=raw?JSON.parse(raw):null}catch(e2){throw Error("服务器响应异常")}if(!r.ok)throw Error(apiError(r.status,v));return v}finally{clearTimeout(timer)}}function setSession(v){var _a;if(!(v!=null&&v.access_token)||!((_a=v==null?void 0:v.user)!=null&&_a.id))throw Error("登录响应异常");if(!sessionDeadline)sessionDeadline=Date.now()+3600000;session={...v,expires_at:Date.now()/1e3+Number(v.expires_in||3600)}}async function signIn(email,password){return clear(),setSession(await req("/auth/v1/token?grant_type=password","POST",{email,password},"")),void req("/rest/v1/rpc/inventory_v3_visit_auth_login","POST",{},session.access_token).catch(()=>{}),session.user}async function signUp(email,password){await req("/auth/v1/signup?redirect_to="+encodeURIComponent("https://syict001.github.io/shoe-inventory/v3/"),"POST",{email,password},"")}async function refresh(){if(!session)throw Error("请先登录");const now=Date.now(),deadline=sessionDeadline;if(now>=deadline)throw Error("本次登录已满 1 小时，请重新登录。");const expires=1000*session.expires_at;if(expires<now+60000&&(expires<=now+2000||deadline>now+60000)){const v=await req("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:session.refresh_token},"");if(!session||sessionDeadline!==deadline||Date.now()>=deadline)throw Error("登录已结束，请重新登录。");setSession(v)}}let relational=null,relOwner=null;
 const prefix="/rest/v1/rpc/inventory_v3_secure_prod_";
 async function currentCall(name,args){
   const before=session?.user?.id;await refresh();
   if(!before||session?.user?.id!==before)throw Error("登录账号已变化");
   return req(prefix+name,"POST",args);
 }
 function activeRelational(){
   const owner=session?.user?.id;if(!owner)throw Error("请先登录");
   if(!relational||relOwner!==owner){
     relational?.clear();relOwner=owner;
     relational=RelationalClient(owner,{load:revision=>currentCall("load",{p_revision:revision}),save:(revision,id,payload)=>currentCall("save",{p_expected:revision,p_write_id:id,p_payload:payload})},"prod");
   }
   return relational;
 }
 async function status(){return !!await currentCall("load",{p_revision:null});}
 async function unlock(pass,confirm){return activeRelational().unlock(pass,confirm);}
 async function save(data){return activeRelational().save(data);}
 async function sync(onlyChanges=false){return activeRelational().sync(onlyChanges);}
 function clear(){relational?.clear();relational=null;relOwner=null;session=null;sessionDeadline=0;}
 function loginDeadline(){return sessionDeadline}function expireLogin(){const bearer=session?.access_token;clear();if(bearer)void req("/auth/v1/logout?scope=local","POST",void 0,bearer).catch(()=>{})}async function logout(){try{session&&await req("/auth/v1/logout","POST")}finally{clear()}}async function changeLoginPassword(current,password){
const account=session?.user;if(!account?.email||!account.id)throw Error("请先登录");
const fresh=await req("/auth/v1/token?grant_type=password","POST",{email:account.email,password:current},"");
if(!fresh?.access_token||fresh.user?.id!==account.id||session?.user?.id!==account.id)throw Error("账号状态已变化，请重新登录。");
const updated=await req("/auth/v1/user","PUT",{password,current_password:current},fresh.access_token);
const verified=updated?.user||updated;if(verified?.id!==account.id)throw Error("修改未确认，请重新登录核对。");
setSession({...fresh,user:verified});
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
return{loginDeadline,expireLogin,enrollPasskey,passkeySignIn,canUsePasskeys,isVisitDeveloper,recoverAccount,recoverPassword,signIn,signUp,status,unlock,save,sync,logout,clear,visitList,visitBind,encryptedBackup,changeLoginPassword}})(),V3Demo=(()=>{const API="https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/",PUBLIC="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";let revision=null;async function rpc(name,body){const ctl=appAbortController(),timer=setTimeout(()=>ctl.abort(),15e3);try{const r=await fetch(API+name,{method:"POST",headers:{apikey:PUBLIC,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:ctl.signal});if(!r.ok)throw Error(r.status===429?"访问太频繁，请稍后再试":"体验数据库暂时无法连接（"+r.status+"）");return await r.json()}finally{clearTimeout(timer)}}function accept(row){if(!Number.isSafeInteger(row==null?void 0:row.revision)||row.revision<1||!row.payload||!TABLES.every(t=>Array.isArray(row.payload[t])))throw Error("体验云端资料格式异常");return revision=row.revision,row.payload}async function sync(onlyChanges=!1){const row=await rpc("inventory_v3_demo_read",{p_revision:onlyChanges?revision:null});return(row==null?void 0:row.revision)===revision&&onlyChanges&&row.payload===void 0?null:accept(row)}async function save(data){if(revision===null)throw Error("请先连接体验数据库");const current=revision,writeId=appRandomUUID();if(new TextEncoder().encode(JSON.stringify(data)).length>3e6)throw Error("体验空间不足，请减少样例图片");let result;try{result=await rpc("inventory_v3_demo_write",{p_expected:current,p_write_id:writeId,p_payload:data})}catch(err){try{const row=await rpc("inventory_v3_demo_read",{p_revision:null});if((row==null?void 0:row.write_id)===writeId){accept(row);return}}catch(e2){}throw err}if((result==null?void 0:result.status)==="conflict")throw Error("其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作");if((result==null?void 0:result.status)==="rate")throw Error("体验区保存太频繁，请稍后再试");if((result==null?void 0:result.status)!=="saved"||result.revision!==current+1)throw Error("体验保存未成功");revision=result.revision}function clear(){revision=null}return{sync,save,clear}})(),cents=n=>Math.round(Number(n)*100),yuan=n=>n/100,sumC=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0),fdate=value=>{const t=new Date(value);return Number.isNaN(+t)?"":new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(t)};
/* @shoe-part syncCloud */
async function syncCloud(quiet=!0){var _a,_b;if(mode==="gate"||mode==="preview"||saving||syncing||document.hidden)return;syncing=!0;const activeMode=mode,store=mode==="demo"?V3Demo:V3Cloud;try{syncPending=store.sync(!cloudBlocked);const x=await syncPending;if(mode!==activeMode)return;if(x!==null){if(!validData(x))throw Error("云端格式异常");d=hydrateOrderNumbers(x),pendingRefresh=!0,screen==="sale"&&((_b=(_a=document.getElementById("entry"))==null?void 0:_a.refreshDraftStock)==null||_b.call(_a))}cloudBlocked=!1,document.getElementById("cloudStatus").textContent=mode==="demo"?"共享体验 · 自动更新":"云端 · 自动更新";const editing=dlg.open||["purchase","sale"].includes(screen)||root.contains(document.activeElement)&&["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName);pendingRefresh&&!editing&&(pendingRefresh=!1,refreshView())}catch(err){mode===activeMode&&(cloudBlocked=!0,document.getElementById("cloudStatus").textContent="连接异常 · 自动重试")}finally{syncPending=null,syncing=!1}}
/* @shoe-part warehouseAuth */
const warehouseAuth=(()=>{

function makeWarehouseAuth({url,key,request=fetch}){
 let token="";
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
  token="";
  let bearer="";
  try{
   const session=await post("/auth/v1/token?grant_type=password",{email:"warehouse-test."+name+"@accounts.invalid",password});
   bearer=session?.access_token;
   if(!bearer||await post("/rest/v1/rpc/inventory_v3_warehouse_test_session",{},bearer)!==true)throw Error("denied");
  }catch(e){
   if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
   throw Error(e.status===429?"尝试次数太多，请稍后重试。":"无法登录，请核对账号和密码。");
  }
  token=bearer;
 }
 async function logout(){
  const bearer=token;token="";
  if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
 }
 async function rpc(name,args,guest=false){
  if(!["read","ship","ship_evidence","ship_logistics","evidence","tracking","search_logistics"].includes(name))throw Error("不支持的库房操作。");
  if(guest){if(!["read","ship","ship_logistics","evidence","search_logistics"].includes(name))throw Error("请使用库房账号登录。");const safe={read:"read_display",evidence:"display_evidence",search_logistics:"display_search"};return post("/rest/v1/rpc/inventory_v3_guest_warehouse_"+(safe[name]||name),args);}
  if(!token)throw Error("请重新登录。");
  try{return await post("/rest/v1/rpc/inventory_v3_warehouse_test_"+name,args,token);}
  catch(error){if([401,403].includes(error.status)){await logout();throw Error("库房账号已退出，请重新登录。");}throw error;}
 }
 return {login,logout,rpc};
}

 return makeWarehouseAuth({url:"https://pswtuqtasfkthpahyudq.supabase.co",key:"sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S"});
})();

/* @shoe-part warehouseRpc */
async function warehouseRpc(name,args){
 return warehouseAuth.rpc(name,args,warehouseGuest);
}


/* @shoe-part testOwnerApiUrl */
const testOwnerApiUrl="https://pswtuqtasfkthpahyudq.supabase.co",
 testOwnerApiKey="sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";

/* @shoe-part makeWarehouseOwnerApi */
function makeWarehouseOwnerApi({url,key,getAccessToken,request=fetch}){
 return async (action, fields={})=>{
  const token=await getAccessToken();
  if(!token)throw Error("请先用有权限的店主账号登录。");
  const controller=appAbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await request(url+"/functions/v1/warehouse-test-accounts",{
    method:"POST",cache:"no-store",signal:controller.signal,headers:{apikey:key,Authorization:"Bearer "+token,
     "Content-Type":"application/json"},body:JSON.stringify({...fields,action})
   });
   if(r.status===401||r.status===403)throw Error("请用有权限的店主账号重新登录。");
   if(r.status===429)throw Error("操作太频繁，请稍后再试。");
   if(r.status===400){
    const reply=await r.json().catch(()=>null);
    if(reply?.error==="invalid_username")throw Error("用户名格式不正确，请检查。");
    if(reply?.error==="invalid_password")throw Error("密码至少 12 个字符，首尾不能有空格。");
   }
   if(!r.ok)throw Error("操作未确认，请先刷新账号列表再重试。");
   return await r.json();
  }catch(error){
   if(error.name==="AbortError"||error instanceof TypeError)throw Error("账号服务连接超时或中断，请先刷新账号列表再试。");
   throw error;
  }finally{clearTimeout(timeout);}
 };
}


/* @shoe-part callTestWarehouseOwner */
const callTestWarehouseOwner=makeWarehouseOwnerApi({url:testOwnerApiUrl,key:testOwnerApiKey,getAccessToken:()=>testOwnerToken});

/* @shoe-end */
