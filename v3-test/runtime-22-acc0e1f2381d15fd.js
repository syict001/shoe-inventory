"use strict";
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
 getAccountUid:()=>appearanceAccountKind==="warehouse"?(warehouseAuth.appearanceUid?.()||null):testOwnerToken&&appearanceAccountUid||null,matchMedia:typeof window.matchMedia==="function"?window.matchMedia.bind(window):undefined,onChange:applyAppearance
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
 const active=()=>d.suppliers.find(s=>s.name===input.value.trim());
 function paint(){
  // 保留手填、新名称与旧草稿恢复；仅状态指示跟随现有输入值。
  const selected=active();history.disabled=!selected;
  input.title=input.value;
  supplierPickerPaintPurchase(host,selected?.id||"",selected?.name||"");
 }
 function chooseSupplier(selected){
  // 两个选择入口都回填完整原名，交易记录和必填验证继续走原事件。
  if(!selected)return;
  input.value=selected.name;draftTouched=true;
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
dlg.addEventListener("cancel",ev=>{saving&&ev.preventDefault()}),document.addEventListener("click",async ev=>{const b=ev.target.closest("button");if(!b)return;if(b.dataset.go){if(b.closest("#nav")&&b.dataset.go===screen)return;if(b.dataset.go==="ship"&&!saving)shipFilterKey="all";route(b.dataset.go);return}const a=b.dataset.action;if(!a||["add","remove","add-box","box-pick"].includes(a))return;if(mode==="warehouse"&&a==="wh-shipment-history"){if(!saving){shipFilterKey="已发货";route("ship");}return;}if(mode==="warehouse"&&!["close","back","home-stock","ship-pending","stock-boxes","stock-sizes"].includes(a)){if(a.startsWith("wh-stock:"))warehouseStockDetail(a.slice(9));else if(a.startsWith("wh-pick:"))warehousePickDetail(a.slice(8));else if(a.startsWith("wh-ship:"))await warehouseShip(a.slice(8),b);return;}if(a==="back"){appBack();return}if(a==="close"){if(saving){appAlert("正在保存，请稍候再返回。");return}dlg.close();return}if(a==="home-stock"){if(!saving)stockQuery=emptyStockQuery();route("stock");return}if(a==="return-review"){route("return",false,"review");return}if(a==="ship-pending"){if(!saving)shipFilterKey="pending";route("ship");return}if(a==="stock-boxes"){route("stockboxes");return}if(a==="stock-sizes"){route("stock");return}if(a==="login-password"){openPasswordChange();return}if(a==="enable-cloud"){openEnableCloud();return}if(a==="backup"){try{const backup=await V3Cloud.encryptedBackup(),url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:"application/json"})),link=document.createElement("a");link.href=url;link.download="bailing-v3-encrypted-"+beijingDateKey(new Date)+".json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);appAlert("已请求下载加密备份。请妥善保管原加密密码。")}catch(err){appAlert(err.message)}return}if(a==="finance"){route("finance");return}if(a==="return-new"){newReturnDialog();return}if(a==="visit-private"){V3Visit.open();return}if(a==="customers"||a==="suppliers"){route(a);if(dlg.open&&screen===a&&!saving)dlg.close();return}if(a.startsWith("records")){filter=a.split("-")[1]||"all",route("records");return}const[t,x,y]=a.split(":");if(t==="cancel-sale"){cancelSaleDialog(x);return}if(t==="supplier-work-draft"){if(saving)return;const draft=supplierWorkDrafts(d).find(row=>row.id===x);if(!draft){appAlert("草稿不存在，请刷新。");return}const proceed=()=>{entry(true,null,draft);window.scrollTo(0,0)};if(!offerSupplierWorkDraftBeforeLeave(proceed))proceed();return}if(t==="supplier-receiving-settings"){openSupplierReceivingSettings();return}if(t==="saved-supplier-order"){openSavedSupplierOrder(x);return}if(t==="delete-pending-purchase"){deletePendingPurchase(x);return}if(t==="pending-purchase"){if(saving||!mayLeaveDraft())return;const pending=purchaseDrafts(d).find(r=>r.id===x);if(pending){draftTouched=false;entry(true,pending);window.scrollTo(0,0)}return}if(t==="edit-purchase-note"){editPurchaseCorrection(x);return}if(t==="adjust-stock-lot"){openStockAdjustment(x);return}if(t==="shoe-category"){editShoeCategory(x);return}if(t==="related-docs"){showRelatedDocumentRows(x,y);return}if(t==="detail"){showDetail(x,y);return}if(t==="receipt"){showBusinessReceipt(x,y);return}if(t==="receipt-print"){window.print();return}if(t==="partynew"){partyEditor(x);return}if(t==="customer-transactions"){openCustomerOrderHistory("",{customerId:x});return}if(t==="partyedit"){partyEditor(x,y);return}if(t==="customer-state"){customerStateDialog(x,y);return}if(t==="supplier-state"){supplierStateDialog(x,y);return}if(t==="customer"){partyEditor("customers",x);return}if(t==="edit-sale"){pendingSaleEditor(x);return}if(t==="address"){appAlert("请在客户管理修改常用地址；已开单地址不会改变。如需更正，请取消后重新开单。");return}if(t==="notify"){if(!get(d,"sales",x).delivery_address){appAlert("这张单没有收货地址。请在客户管理补好地址，再取消并重新开单。");return}warehouseReminder(x);return}if(t==="ship"){confirmShipment(x);return}if(t==="return-edit"){newReturnDialog(x);return}if(t==="return-withdraw"){
 if(appConfirm(returnActionLabel("撤回这张退货单？记录会保留，释放可退数量和退款额度，不改变库存或实际退款。","Withdraw this return? The record will be kept. Return quantity and planned refund allowance will be released; stock and cash will not change.","この返品を取り消しますか？履歴は残ります。返品可能数と返金可能額は戻り、在庫や実際の返金は変わりません。")))await act(()=>withdrawPendingReturn(d,x),null,()=>{if(dlg.open)showDetail("return",x)});
 return;
}if(t==="refund"){refundDialog(x);return}if(t==="approve"&&appConfirm("确认收到鞋？会回补折价库存，不会登记退款。")&&act(()=>decide(d,x,!0)),t==="reject"&&appConfirm("确认拒绝？")&&act(()=>decide(d,x,!1)),t==="wechat"){warehouseReminder(x);return}if(t==="shipment-no-copy"){copyShipmentNumber(x,b);return}});
if(typeof window.__bailingSplitState==="undefined")authGate();
const RECEIPT_SHOP_NAME="百玲鞋业",SEAL_ISSUER="沈阳南塔鞋城百玲鞋业",SEAL_GLYPHS={".":["M168 -16C214 -16 249 20 249 65C249 110 214 147 168 147C121 147 86 110 86 65C86 20 121 -16 168 -16Z",167.5,65.5,335,-16,147],0:["M297 -16C428 -16 549 99 549 372C549 642 428 757 297 757C164 757 44 642 44 372C44 99 164 -16 297 -16ZM297 17C231 17 174 96 174 372C174 645 231 723 297 723C361 723 420 644 420 372C420 97 361 17 297 17Z",296.5,370.5,593,-16,757],1:["M57 0 432 -2V27L319 47C317 110 316 173 316 235V580L320 741L305 752L54 693V659L181 676V235L179 47L57 30Z",243,375,466,-2,752],2:["M61 0H544V105H132C184 154 235 202 266 229C440 379 522 455 522 558C522 676 450 757 300 757C178 757 69 697 59 584C69 561 91 545 116 545C144 545 172 560 182 618L204 717C221 722 238 724 255 724C337 724 385 666 385 565C385 463 338 396 230 271C181 214 122 146 61 78Z",301.5,378.5,594,0,757],3:["M274 -16C434 -16 537 66 537 189C537 294 480 369 332 390C461 418 514 491 514 580C514 684 439 757 292 757C179 757 80 709 72 597C81 578 99 568 121 568C153 568 179 583 188 628L208 719C224 722 239 724 254 724C334 724 381 672 381 575C381 460 318 405 227 405H191V367H232C340 367 397 304 397 189C397 79 338 17 232 17C213 17 197 19 183 24L163 115C154 172 133 190 99 190C75 190 53 177 43 149C56 44 135 -16 274 -16Z",290,370.5,593,-16,757],4:["M335 -16H455V177H567V265H455V753H362L33 248V177H335ZM84 265 219 474 335 654V265Z",300,368.5,593,-16,753],5:["M261 -16C427 -16 543 70 543 219C543 366 443 443 283 443C236 443 193 438 151 424L166 635H519V741H128L104 391L132 375C167 387 202 394 242 394C338 394 400 331 400 213C400 86 338 17 238 17C213 17 195 20 177 27L159 119C152 170 132 189 97 189C72 189 49 176 39 150C51 47 132 -16 261 -16Z",291,362.5,594,-16,741],6:["M308 -16C456 -16 551 88 551 227C551 360 479 451 352 451C287 451 232 429 188 385C213 557 325 689 518 733L513 757C232 729 45 526 45 285C45 97 147 -16 308 -16ZM185 352C221 387 260 400 301 400C377 400 419 336 419 216C419 80 371 17 309 17C232 17 183 111 183 310Z",298,370.5,594,-16,757],7:["M149 0H261L522 674V741H58V635H464L140 9Z",290,370.5,588,0,741],8:["M285 -16C448 -16 541 65 541 190C541 284 487 352 366 410C474 458 514 520 514 586C514 679 444 757 301 757C171 757 72 680 72 561C72 471 119 397 220 347C112 306 54 245 54 158C54 56 131 -16 285 -16ZM344 421C214 478 185 540 185 604C185 677 239 723 298 723C368 723 407 666 407 590C407 521 389 470 344 421ZM244 337C379 277 419 217 419 143C419 65 375 17 295 17C214 17 166 70 166 174C166 243 188 289 244 337Z",297.5,370.5,594,-16,757],9:["M106 -19C379 38 550 215 550 446C550 640 454 757 291 757C156 757 44 671 44 511C44 372 136 291 263 291C321 291 369 308 402 336C373 174 278 70 100 9ZM408 369C381 346 351 335 315 335C232 335 177 407 177 528C177 662 230 724 294 724C363 724 413 652 413 462C413 429 411 398 408 369Z",297,369,596,-19,757],专:["M757 769 693 685H511L540 792C566 790 577 801 583 812L425 859C417 818 403 755 384 685H96L104 656H376C361 601 345 543 328 489H38L46 460H319C304 412 289 368 275 332C261 325 247 316 237 308L353 235L400 289H657C629 234 583 161 543 105C471 132 371 151 237 151L231 139C363 95 538 -7 620 -99C720 -117 742 12 573 92C654 142 743 209 798 261C821 263 832 265 840 274L728 382L659 317H402L446 460H932C946 460 957 465 960 476C916 518 839 579 839 579L773 489H454L503 656H845C859 656 869 661 872 672C829 712 757 769 757 769Z",499,379.149,1e3,-100.70104519353863,859],业:["M101 640 87 634C142 508 202 338 208 200C322 90 402 372 101 640ZM849 104 781 5H674V163C770 296 865 462 917 572C940 570 952 578 958 590L800 643C771 525 723 364 674 228V792C697 795 704 804 706 818L558 832V5H450V794C473 797 480 806 482 820L334 834V5H41L49 -23H945C959 -23 970 -18 973 -7C929 37 849 104 849 104Z",507,405.5,1e3,-23,834],出:["M930 327 782 340V33H554V429H734V373H754C798 373 848 392 848 400V710C872 714 880 723 881 735L734 749V458H554V799C580 803 588 812 590 827L435 842V458H263V712C289 716 298 724 300 735L152 750V469C140 461 128 450 120 440L235 372L270 429H435V33H216V305C242 309 251 317 253 328L103 343V45C91 36 79 25 71 16L188 -54L223 5H782V-79H803C846 -79 896 -60 896 -51V301C921 305 928 314 930 327Z",500.5,381.5,1e3,-79,842],南:["M325 498 316 493C340 458 364 402 364 354C450 280 553 448 325 498ZM596 838 441 851V704H40L49 676H441V544H250L121 596V-90H140C190 -90 241 -62 241 -48V515H773V56C773 43 768 35 751 35C725 35 622 43 621 43V28C673 21 695 7 712 -11C728 -28 733 -55 737 -92C874 -80 893 -34 893 44V496C914 500 927 509 934 516L818 605L763 544H560V676H934C949 676 961 681 964 692C915 733 836 791 836 791L767 704H560V810C587 814 594 824 596 838ZM656 388 607 330H550C591 367 633 414 661 448C683 447 695 455 699 466L566 504C556 453 538 382 522 330H284L292 302H441V181H262L270 153H441V-59H461C520 -59 554 -39 555 -34V153H727C741 153 751 158 754 169C716 202 655 248 655 248L601 181H555V302H720C734 302 744 307 746 318C711 348 656 388 656 388Z",502,379.5,1e3,-92,851],售:["M451 860 442 854C471 821 500 767 506 719C605 644 708 835 451 860ZM784 777 723 700H310L304 702C323 727 340 752 356 777C378 774 392 783 397 793L246 854C201 721 120 575 33 487L44 478C93 504 139 537 182 574V260H203H207V-90H224C270 -90 321 -64 321 -54V-14H717V-81H736C775 -81 832 -59 833 -52V169C856 174 871 184 878 193L761 282L706 220H328L224 261C269 267 296 292 296 300V316H912C926 316 938 321 940 332C896 371 824 423 824 423L761 345H592V437H837C851 437 862 442 865 453C824 488 760 537 760 537L703 466H592V555H833C847 555 857 560 860 571C821 606 756 654 756 654L699 584H592V672H870C884 672 895 677 898 688C855 725 784 777 784 777ZM717 15H321V192H717ZM480 345H296V437H480ZM480 466H296V555H480ZM480 584H296V672H480Z",486.5,385,1e3,-90,860],城:["M453 428H532C529 271 524 197 510 179C506 174 502 172 494 172L421 176C448 260 453 346 453 421ZM839 525C824 459 806 399 786 344C770 427 763 518 760 610H946C960 610 970 615 973 626C952 645 923 668 901 685C950 710 952 802 789 806C794 810 796 816 796 821L651 836C651 769 652 703 654 639H470L345 684V582C317 613 286 645 286 645L240 568V789C267 793 275 803 277 817L130 831V565H33L41 536H130V233C83 220 44 209 20 204L80 70C92 75 102 86 105 99C209 169 285 228 338 271C325 147 289 26 192 -76L201 -86C323 -17 386 76 419 171V163C446 156 469 143 480 129C490 117 493 93 493 72C528 73 558 79 581 98C620 131 628 219 632 413C651 416 663 423 669 430L574 508L523 457H453V610H656C663 459 679 319 717 195C654 87 573 5 467 -64L476 -79C587 -30 676 31 747 112C765 69 786 28 812 -10C842 -56 915 -109 966 -74C985 -61 979 -25 952 38L974 208L963 210C947 169 926 120 912 95C902 77 897 76 886 93C860 128 839 169 822 214C865 285 901 367 931 463C957 462 967 468 972 480ZM849 685 813 639H759C758 690 759 742 760 793L775 796C800 771 829 730 838 691ZM240 536H345V421C345 380 344 338 341 296L240 265Z",498.53,375,1e3,-86,836],塔:["M467 355 475 326H786C800 326 811 331 814 342C775 378 709 429 709 429L652 355ZM17 164 73 30C85 35 94 46 97 59C228 149 322 224 381 273L377 283L249 238V534H364C378 534 388 539 390 550C361 588 304 647 304 647L254 563H249V785C276 790 283 800 286 814L135 827V563H28L36 534H135V200C84 183 42 170 17 164ZM400 229V-90H419C477 -90 511 -65 511 -57V-9H754V-80H773C813 -80 868 -56 869 -48V181C890 186 904 195 910 203L798 287L744 229H525L400 281ZM754 20H511V201H754ZM664 577C707 466 801 377 909 324C914 370 943 418 989 434V447C883 468 742 510 677 587C687 588 695 589 700 591H719C758 591 806 609 806 617V697H954C968 697 978 702 981 712C947 749 887 804 887 804L835 725H806V813C827 817 833 825 835 836L700 848V725H560V814C581 817 586 825 588 836L453 848V725H318L326 697H453V581H471C494 581 519 588 537 595C491 496 386 375 284 304L290 293C439 351 594 462 664 577ZM560 697H700V612L560 644Z",503,379,1e3,-90,848],库:["M591 650 445 692C435 661 417 612 396 560H251L259 532H384C359 472 331 410 308 364C292 358 276 349 265 341L373 267L418 315H543V176H226L235 148H543V-89H564C625 -89 660 -65 661 -60V148H934C949 148 960 153 963 164C916 203 840 258 840 258L774 176H661V315H869C883 315 894 320 897 331C855 369 786 423 786 423L726 344H661V468C687 471 695 482 697 495L543 511V344H424C448 396 480 468 507 532H903C918 532 929 537 931 548C885 586 809 642 809 642L742 560H519L548 630C574 628 586 638 591 650ZM867 804 807 722H601C656 752 652 862 459 852L452 846C483 818 520 769 532 725L538 722H249L116 769V451C116 273 111 77 24 -77L35 -85C220 60 230 280 231 451V693H950C964 693 974 698 977 709C936 748 867 804 867 804Z",500.5,381.82,1e3,-89,852.6402780990923],沈:["M94 212C83 212 51 212 51 212V193C71 191 88 187 101 177C125 161 129 65 110 -39C117 -77 141 -90 164 -90C212 -90 245 -57 246 -6C249 84 208 120 207 175C206 201 212 236 218 269C229 325 284 553 316 677L299 680C141 270 141 270 123 233C113 212 108 212 94 212ZM34 608 26 602C58 566 93 508 101 456C201 382 296 573 34 608ZM94 834 86 827C122 789 164 728 178 673C286 602 375 807 94 834ZM771 479 634 491C637 535 639 579 640 625H828L807 486L817 480C853 512 907 568 939 603C959 604 969 606 977 615L878 711L820 653H641L643 802C668 806 678 815 681 830L527 845V653H410C405 671 398 690 390 710H379C375 645 354 597 324 573C231 451 465 396 417 625H527C523 346 490 114 263 -73L274 -88C514 38 596 210 625 415V37C625 -38 642 -60 732 -60H804C932 -60 974 -38 974 8C974 28 968 42 939 55L937 212H925C908 147 891 82 881 63C875 51 871 49 861 48C853 48 836 48 815 48H764C742 48 738 53 738 68V453C760 456 769 466 771 479Z",501.5,377.5,1e3,-90,845],玲:["M583 569 572 564C595 518 617 452 617 394C702 310 817 481 583 569ZM452 176 443 166C544 112 670 10 725 -78C821 -114 861 21 691 110C755 169 832 242 879 289C902 291 913 293 921 302L814 407L748 345H402L411 316H748C724 262 689 186 659 126C606 148 538 166 452 176ZM690 783C717 784 728 792 732 805L574 857C543 716 449 499 336 370L345 362C494 459 610 616 677 755C717 600 790 462 893 378C901 427 932 464 982 491L984 505C865 552 743 643 690 783ZM317 823 259 745H24L32 717H145V459H35L43 430H145V147C90 133 45 122 17 116L80 -16C92 -12 101 -1 104 12C248 96 346 163 410 209L406 220L258 178V430H366C379 430 389 435 391 446C364 480 313 531 313 531L269 459H258V717H394C408 717 419 722 421 733C383 770 317 823 317 823Z",500.5,386.517,1e3,-83.96669150626558,857],用:["M263 509H442V296H255C262 352 263 409 263 462ZM263 537V742H442V537ZM147 771V461C147 272 138 79 29 -73L40 -81C178 13 231 139 251 267H442V-76H463C523 -76 558 -52 558 -44V267H759V69C759 56 754 48 737 48C716 48 619 55 619 55V41C668 33 689 20 704 3C718 -14 723 -42 726 -78C859 -66 876 -22 876 57V720C899 725 914 734 921 743L803 836L748 771H281L147 818ZM759 509V296H558V509ZM759 537H558V742H759Z",475,377.5,1e3,-81,836],百:["M185 547V-83H204C255 -83 304 -55 304 -41V5H700V-78H719C762 -78 820 -52 821 -44V499C842 503 855 511 861 519L746 610L690 547H435C478 594 523 661 559 725H920C935 725 946 730 949 741C901 781 822 839 822 839L753 753H53L61 725H413C409 667 403 596 397 547H312L185 598ZM700 518V301H304V518ZM700 33H304V272H700Z",501,378,1e3,-83,839],章:["M414 859 406 854C427 830 450 789 455 751C551 683 654 858 414 859ZM838 186 774 105H558V209H686V166H707C748 166 806 190 806 198V423C825 427 837 434 842 441L731 526L677 468H312L187 517V147H204C253 147 305 173 305 184V209H437V105H46L54 77H437V-89H459C522 -89 558 -71 558 -66V77H928C943 77 953 82 956 93C911 131 838 186 838 186ZM686 439V354H305V439ZM686 238H305V325H686ZM801 817 739 735H95L104 706H613C602 663 585 607 567 564H386C441 585 455 679 284 706L276 700C294 670 314 624 314 580C323 572 331 567 340 564H37L45 535H940C955 535 966 540 969 551C926 591 855 646 855 646L793 564H603C646 591 690 624 718 651C741 649 752 657 757 669L628 706H887C901 706 912 711 915 722C872 761 801 817 801 817Z",503,385,1e3,-89,859],货:["M603 292 449 323C444 114 430 12 44 -67L50 -84C332 -53 453 0 509 78C659 37 764 -23 823 -68C936 -145 1122 69 521 96C549 144 557 202 565 270C588 270 599 280 603 292ZM305 84V361H697V85H717C755 85 814 105 815 112V345C833 348 845 356 851 363L740 447L688 389H312L189 438V47H206C254 47 305 73 305 84ZM415 796 274 855C231 756 135 626 26 544L35 533C96 556 155 587 207 623V434H227C271 434 316 454 318 461V669C335 672 345 678 349 687L307 702C335 728 359 755 378 780C402 779 411 786 415 796ZM648 837 506 849V625C451 591 394 560 339 535L344 523C398 537 453 553 506 572V543C506 470 531 451 635 451H747C924 451 968 464 968 511C968 530 959 542 927 553L923 638H912C897 598 882 566 873 555C865 548 856 546 843 545C828 544 794 544 758 544H655C622 544 616 548 616 563V614C702 650 780 689 837 726C870 721 887 726 895 737L755 815C721 779 673 739 616 698V812C637 814 646 823 648 837Z",497,385.189,1e3,-84.62145855439252,855],进:["M93 828 83 823C126 765 176 681 191 608C302 528 393 746 93 828ZM854 706 799 625H782V805C808 809 815 819 818 833L675 847V625H557V806C582 809 590 819 593 833L448 847V625H332L340 596H448V454L447 395H304L312 366H445C438 257 415 167 355 88L364 80C485 150 536 246 551 366H675V61H695C735 61 782 85 782 97V366H956C970 366 980 371 983 382C946 421 880 479 880 479L822 395H782V596H928C942 596 951 601 954 612C918 651 854 706 854 706ZM555 395C556 414 557 434 557 454V596H675V395ZM162 128C117 100 60 63 18 39L100 -84C108 -79 113 -70 110 -61C145 -2 198 76 219 110C232 129 242 131 255 110C331 -20 416 -65 629 -65C716 -65 826 -65 895 -65C901 -17 927 24 973 36V48C864 41 774 41 666 40C448 40 345 57 271 146V450C299 455 314 463 322 472L203 568L147 494H29L35 466H162Z",500.5,381.5,1e3,-84,847],退:["M92 828 83 823C125 765 174 680 189 608C298 529 389 744 92 828ZM573 391 563 383C651 312 764 198 808 102C901 52 954 185 791 298C836 314 890 332 920 345C941 339 951 342 956 350L839 439C848 444 854 448 854 450V732C875 736 888 745 895 753L783 838L730 779H525L407 825V231C407 208 403 198 369 175L444 66C453 72 462 81 469 94C567 150 648 206 690 236L687 248L520 209V450H740V418H759C782 418 812 427 832 436C813 405 784 357 758 319C711 346 650 371 573 391ZM520 751H740V631H520ZM520 479V602H740V479ZM166 120C123 94 71 59 31 38L111 -83C119 -77 123 -69 121 -59C154 -2 206 71 226 105C238 122 248 125 262 106C339 -19 423 -64 629 -64C716 -64 824 -64 892 -64C897 -17 923 24 968 34V47C860 40 771 40 666 39C457 39 353 57 277 139V447C305 452 320 460 328 469L207 567L151 492H41L47 463H166Z",499.5,377.5,1e3,-83,838],销:["M962 738 828 806C815 748 781 644 751 574L762 564C820 612 885 679 924 724C948 722 957 728 962 738ZM413 787 403 781C439 731 477 657 484 592C578 515 672 707 413 787ZM795 210H531V345H795ZM260 779C286 781 296 789 299 802L147 850C131 745 77 564 18 464L28 457C50 475 71 495 91 516L96 498H160V332H24L32 304H160V96C160 76 152 67 109 33L220 -67C229 -58 237 -42 241 -22C318 67 380 150 409 194L403 203C357 174 311 146 269 122V304H407C412 304 416 305 419 306V-89H436C486 -89 531 -63 531 -50V182H795V55C795 43 791 36 775 36C753 36 671 42 671 42V28C714 21 733 7 747 -9C760 -27 764 -53 767 -89C892 -78 908 -34 908 43V485C928 489 943 498 949 505L837 591L785 532H723V811C747 815 754 824 756 836L612 849V532H537L419 581V335C385 368 341 405 341 405L289 332H269V498H381C395 498 406 503 408 514C373 549 314 600 314 600L261 527H101C142 573 179 625 209 676H401C415 676 425 681 428 692C392 726 333 776 333 776L281 705H225C239 730 251 755 260 779ZM795 374H531V504H795Z",490,380.5,1e3,-89,850],阳:["M436 765V741L332 838L270 778H197L74 825V-90H94C150 -90 184 -62 184 -53V749H277C263 670 236 555 216 490C271 425 291 349 291 282C291 252 283 235 269 228C261 223 255 222 245 222C234 222 203 222 185 222V210C208 205 225 195 232 184C241 168 246 124 246 89C363 92 402 152 401 248C401 329 354 428 242 492C297 553 364 656 402 717C417 717 428 718 436 722V-88H456C514 -88 549 -63 549 -54V16H797V-72H817C875 -72 916 -44 916 -37V724C939 729 952 738 961 746L851 835L792 765H562L436 813ZM549 381H797V45H549ZM549 410V737H797V410Z",517.5,374,1e3,-90,838],鞋:["M624 844V672H474L482 643H624V455H493L397 528L349 477H316V536H323C362 536 406 553 406 560V695H506C520 695 529 700 532 711C503 742 452 787 452 787L409 724H406V808C429 811 436 820 438 833L305 845V724H216V812C240 816 247 825 249 837L110 850V724H30L38 695H110V528H129C158 528 191 537 206 545V477H168L61 520V198H76C118 198 163 221 163 229V246H204V144H30L38 115H204V-89H224C281 -89 316 -65 316 -58V115H491C505 115 515 120 518 131C480 164 419 210 419 210L366 144H316V246H358V215H376C409 215 461 233 462 239V435L466 436L469 427H946C961 427 971 432 974 443C932 479 864 531 864 531L803 455H745V643H922C936 643 946 648 949 659C911 694 848 742 848 742L793 672H745V802C772 806 780 816 781 830ZM216 695H305V592H216ZM624 416V239H474L482 211H624V-24H415L423 -52H953C967 -52 978 -47 980 -36C939 2 868 56 868 56L807 -24H744V211H925C939 211 949 216 952 227C912 263 846 316 846 316L788 239H744V379C767 383 774 391 775 403ZM163 275V449H212V275ZM358 275H308V449H358Z",505,380.5,1e3,-89,850]},SEAL_STAR="250.00,191.00 261.23,225.55 297.55,225.55 268.17,246.90 279.39,281.45 250.00,260.10 220.61,281.45 231.83,246.90 202.45,225.55 238.77,225.55";
const SLIP_TYPES={purchase:{title:"采购入库单",stamp:"进货专用章",dateLabel:"入库"},sale:{title:"销售单",stamp:"销售专用章",dateLabel:"开单"},shipment:{title:"出库单",stamp:"出库专用章",dateLabel:"出库"},return:{title:"退货单",stamp:"退货专用章",dateLabel:"退货"}};
const frozenTicketMarkup=(()=>{
"use strict";
/** Renderer for an already-issued sales-ticket layout. It never reads current configuration. */
const publicWarehouseFields=new Set(["shop","title","number","date","customer","recipient","phone","delivery_address","sku","color","size","quantity","total_pairs","stamp"]);
const fieldLabels=Object.freeze({shop:"档口",title:"标题",number:"销售单号",date:"日期",customer:"客户",recipient:"收货人",phone:"电话",delivery_address:"收货地址",sku:"型号",color:"颜色",size:"尺码",quantity:"双数",total_pairs:"合计双数",stamp:"销售专用章",unit_price:"单价",subtotal:"小计",total_amount:"总金额",received:"累计实收",paid_words:"大写",note:"备注"});
const printFields=new Set([...publicWarehouseFields,"unit_price","subtotal","total_amount","received","paid_words","note"]);
const fonts=new Set(["original","system","hei","song","kai"]);
const sizes=new Set([8,9,10,11,12,14,16,18,20]);
const sides=new Set(["left","center","right"]);
const orderZones=new Set(["sku","color","size","quantity","unit_price","subtotal"]);
const tailZones=new Set(["total_pairs","total_amount","received","paid_words","note","stamp"]);
const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function frozenTicketMarkup(version,data,{warehouse=false,stamp="",notice=""}={}){
 if(!version||!Number.isSafeInteger(version.version)||version.version<1||!Array.isArray(version.items)||version.items.length>100||!Array.isArray(data?.lines))return null;
 const seen=new Set();
 const list=[];
 for(const i of version.items){
  if(!i||!fonts.has(i.font)||!sizes.has(i.size)||!sides.has(i.align)||!Number.isInteger(i.order)||i.order<1||i.order>100)return null;
  const fixed=i.kind==="fixed_text";
  if(warehouse&&(fixed||!publicWarehouseFields.has(i.field)))continue;
  if(fixed&&(!["head","foot"].includes(i.zone)||typeof i.literal!=="string"||i.literal.length>240))return null;
  if(!fixed&&(i.kind!=="system_field"||!printFields.has(i.field)||seen.has(i.field)))return null;
  if(!fixed)seen.add(i.field);
  const name=warehouse||typeof i.name!=="string"||!i.name.trim()||i.name.length>60?fieldLabels[i.field]:i.name;
  list.push({...i,name,fixed,zone:fixed?i.zone:orderZones.has(i.field)?"columns":tailZones.has(i.field)?"foot":"head"});
 }
 if(!["number","sku","quantity"].every(key=>list.some(i=>!i.fixed&&i.field===key)))return null;
 list.sort((a,b)=>a.order-b.order);
 const inks=new Set(["original","black","gray","red"]);
 const attrs=i=>' class="ticket-print-font-'+i.font+' ticket-print-size-'+i.size+' ticket-print-align-'+i.align+
  ' ticket-print-ink-'+(!warehouse&&inks.has(i.ink)?i.ink:"original")+'"';
 const cell=(tag,i,value,scope="")=>"<"+tag+attrs(i)+scope+">"+escape(value)+"</"+tag+">";
 const renderField=i=>{
  if(i.fixed)return cell("p",i,i.literal);
  if(i.field==="stamp")return stamp; // Only the caller's existing trusted seal renderer supplies markup.
  const value=data[i.field];
  if(value===undefined||value===null||value==="")return "";
  return cell(i.field==="title"?"h2":"p",i,(i.field==="shop"||i.field==="title")?value:(i.name??i.field)+"："+value);
 };
 const cols=list.filter(i=>i.zone==="columns");
 // Versioned print variant. Older receipts keep the earlier renderer and its styles.
 if(version.paperLayout===2){
  const byKey=key=>list.find(i=>!i.fixed&&i.field===key);
  const printKey=key=>byKey(key)?renderField(byKey(key)):"";
  const headers=list.filter(i=>i.zone==="head");
  const contactKeys=new Set(["customer","recipient","phone","date"]);
  const firstContact=headers.findIndex(i=>contactKeys.has(i.field));
  const contacts='<div class="ticket-paper-meta"><div>'+headers.filter(i=>["customer","recipient"].includes(i.field)).map(renderField).join("")+
   '</div><div>'+headers.filter(i=>["phone","date"].includes(i.field)).map(renderField).join("")+'</div></div>';
  const head=headers.map((i,n)=>n===firstContact?contacts:contactKeys.has(i.field)?"":renderField(i)).join("");
  const footer=typeof version.receiptFooter==="string"?version.receiptFooter.slice(0,240).trim():"";
  const tail=list.filter(i=>i.zone==="foot"&&!["total_pairs","total_amount","received","paid_words","stamp"].includes(i.field)).map(renderField).join("");
  const draftPaper=notice==="未保存 · 仅供预览";
  const payout=printKey("received")+printKey("paid_words");
  const delivery=data.delivery?'<p class="ticket-paper-delivery">发货方式：'+escape(data.delivery)+'</p>':"";
  const widths={sku:23,color:14,size:12,quantity:11,unit_price:19,subtotal:21};
  const sum=cols.reduce((n,i)=>n+widths[i.field],0)||1;
  return '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen ticket-paper-v2'+(draftPaper?' sales-thermal-draft':'')+'">'+
   (notice?'<small class="sales-thermal-draft-notice">'+escape(notice)+'</small>':'')+head+
   '<table><colgroup>'+cols.map(i=>'<col style="width:'+(100*widths[i.field]/sum).toFixed(3)+'%">').join("")+'</colgroup><thead><tr>'+
   cols.map(i=>cell("th",i,i.name,' scope="col"')).join("")+'</tr></thead><tbody>'+
   data.lines.map(row=>'<tr>'+cols.map(i=>cell("td",i,row[i.field])).join("")+'</tr>').join("")+'</tbody></table>'+
   '<div class="ticket-paper-total">'+printKey("total_pairs")+printKey("total_amount")+'</div>'+
   (payout?'<div class="ticket-paper-paid">'+payout+(draftPaper&&data.draftBalance?'<small>本单未收：'+escape(data.draftBalance)+'</small>':'')+'</div>':'')+
   delivery+tail+(byKey("stamp")&&stamp?'<div class="sales-thermal-stamp">'+stamp+'</div>':'')+
   (!warehouse&&footer?'<p class="ticket-paper-footer">'+escape(footer)+'</p>':'')+'</article>';
 }
 return '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen">'+(notice?'<small class="sales-thermal-draft-notice">'+escape(notice)+'</small>':'')+list.filter(i=>i.zone==="head").map(renderField).join("")+
  "<table><thead><tr>"+cols.map(i=>cell("th",i,i.name??i.field,' scope="col"')).join("")+"</tr></thead><tbody>"+
  data.lines.map(row=>"<tr>"+cols.map(i=>cell("td",i,row[i.field])).join("")+"</tr>").join("")+
  "</tbody></table>"+list.filter(i=>i.zone==="foot").map(renderField).join("")+"</article>";
}
return frozenTicketMarkup;
})();
if(typeof module!=="undefined"&&module.exports)module.exports={frozenTicketMarkup};
let openShoeSelect=null;
if(typeof window.__bailingSplitState==="undefined")initTestInterface();
;
(()=>{
"use strict";
const tracked=new WeakMap(), attempted=new WeakSet(), purchaseTouched=new WeakSet();let serial=0;
const lang=()=>String(document.documentElement.lang).toLowerCase();
const tr=(zh,en,ja)=>lang().startsWith("ja")?(ja||zh):lang().startsWith("en")?(en||zh):zh;
const T=tr;
function phoneHint(raw){
  if(phoneDigits(raw)>PHONE_MAX_DIGITS)return interfaceLanguage.translate(PHONE_LIMIT_TEXT);
  try{checkedPhone(raw);return ""}catch(_){}
  const input=String(raw).trim().normalize("NFKC").replace(/[–—]/g,"-");
  if((input.match(/\+/g)||[]).length>1||(input.includes("+")&&!input.startsWith("+")))return T("＋只能写在开头，而且只能写一次。","Use only one + at the start.","＋は先頭に1つだけ入力してください。");
  if(input.length>35)return T("号码太长，请去掉多余空格、括号或横线。","The number is too long. Remove extra spaces or punctuation.","番号が長すぎます。余分な空白や記号を削除してください。");
  if(!/^\+?[0-9\s()-]+$/.test(input))return T("电话号码里有不支持的字符。请只填数字、空格、横线或括号，国际号码可在开头加＋。","Remove unsupported characters. Use digits, spaces, hyphens, parentheses, or a leading +.","数字、空白、ハイフン、括弧、先頭の＋のみ使えます。");
  const n=input.replace(/[\s()-]/g,""), international=n.startsWith("+")&&!n.startsWith("+86"), digits=n.replace(/^\+86|^\+/,"");
  if(!digits)return T("请输入电话号码；不填的话，请清空这一栏。","Enter the number or clear this optional field.","電話番号を入力するか、空欄にしてください。");
  if(international){
    if(digits.startsWith("0"))return T("＋后应先写国家或地区代码，不能以 0 开头。","After +, enter a country code that does not start with 0.","＋の後は0以外で始まる国番号を入れてください。");
    return T("＋后输入了 "+digits.length+" 位。请填 8～15 位数字（含国家或地区代码）。","After +, enter 8–15 digits including the country code. You entered "+digits.length+".","＋の後は国番号を含め8～15桁です。入力は"+digits.length+"桁です。");
  }
  if(!n.startsWith("+")&&/^(?:070|080|090)\d{8}$/.test(digits))return T("如果是日本手机，请加 +81，并去掉开头的 0，例如 +81 90…。","For a Japanese mobile, use +81 and omit the first 0, e.g. +81 90…","日本の携帯番号は最初の0を外し、+81 90…のように入力してください。");
  if(digits.startsWith("1"))return digits.length===11?T("大陆手机号应以 13～19 开头，请检查前两位。","Check the first two digits: a mainland China mobile starts with 13–19.","中国本土の携帯番号の先頭2桁は13～19です。"):
    T("你输入了 "+digits.length+" 位。中国大陆手机号应为 11 位，请检查是否漏输或多输。","A mainland China mobile has 11 digits. You entered "+digits.length+".","中国本土の携帯番号は11桁です。入力は"+digits.length+"桁です。");
  return T("座机请填区号和完整号码，例如 024-XXXXXXXX；其他国际号码请加国家或地区代码。","For a landline, include the area code. For an international number, include + and the country code.","固定電話は市外局番を、国際番号は＋と国番号を入れてください。");
}
const labels={party:"客户或供货商",sku:"型号",name:"名称",color:"颜色",size:"尺码",qty:"双数",quantity:"退货双数",price:"销售单价",cost:"每双进价",paid:"收付金额",collection_state:"收款情况",variant_id:"型号",shipment_line_id:"已发货商品",reason:"原因",email:"邮箱",password:"登录密码",value:"金额",refund:"退款金额",resale_price:"再售单价"};
function label(el){if(el.hasAttribute("data-carton-color"))return "颜色";if(el.name==="party")return el.form.classList.contains("sale-entry")?"客户":"供货商";if(el.name==="name"&&el.form?.dataset.purchaseStage)return "鞋名";if(el.name==="occurred_on"&&el.form?.dataset.purchaseStage)return "实际付款日期";return labels[el.name]||el.labels?.[0]?.firstChild?.textContent.trim()||"这一项";}
function fieldHint(el,f){
  const n=el.name,v=el.value, val=el.validity, l=label(el);
  if(el.disabled||el.type==="file"||el.type==="hidden"||el.type==="checkbox"||el.type==="radio")return "";
  if(n==="phone"){if(!el.hasAttribute("data-phone-limit"))return phoneHint(v);try{checkedNewMobilePhone(v,el.dataset.phoneOriginal);return ""}catch(err){return T(err.message,"Enter an 11-digit mainland China mobile number without +86.","中国本土の携帯番号を +86 なしの11桁で入力してください。");}}
  if(n==="party"&&f.classList.contains("sale-entry")&&d?.customers.some(c=>c.inactive_at&&c.name===v.trim()))
    return T("该客户已停用，请在客户管理恢复使用后再开单。","This customer is inactive. Reactivate them in Customers before creating an order.","この顧客は停止中です。顧客管理で利用を再開してから注文を登録してください。");
  if(n==="party"&&f.id==="entry"&&!f.classList.contains("sale-entry")&&d?.suppliers.some(s=>s.inactive_at&&s.name===v.trim()))
    return T("该供货商已停用，请先在供货商管理恢复使用。","This supplier is inactive. Reactivate them in Suppliers before buying.","この仕入先は停止中です。仕入先管理で利用を再開してください。");
  const pairs={confirmPassword:"password",repeatPassword:"nextPassword",key2:"key1",confirmPass:"pass"};
  if(pairs[n]&&v&&v!==f.elements.namedItem(pairs[n])?.value)return T("两次输入不一致，请重新确认。","The two entries do not match.","2回の入力が一致しません。");
  if(n==="paid"&&f.elements.namedItem("collection_state")?.value==="partial"&&(!v||val.customError))return T("实收须大于 0，且小于本单合计。","Enter an amount above zero and below the order total.","実収額は0より大きく、合計より小さくしてください。");
  if(val.badInput)return T("请输入数字。","Enter a number.","数字を入力してください。");
  if(val.valueMissing||(el.required&&el.type!=="password"&&!String(v).trim()))return T((el.tagName==="SELECT"?"请选择":"请填写")+l+"。",el.tagName==="SELECT"?"Choose an option.":"Fill in this field.",el.tagName==="SELECT"?"選択してください。":"入力してください。");
  if(n==="cost"&&el.closest("[data-box-row]")&&v)try{purchaseUnitCents(v)}catch(err){return interfaceLanguage.translate(err.message);}
  if(val.typeMismatch&&el.type==="email")return T("邮箱格式不对，请检查 @ 和后面的地址。","Enter a valid email address.","メールアドレスの形式を確認してください。");
  if(v&&el.minLength>0&&v.length<el.minLength)return T("至少输入 "+el.minLength+" 位。","Enter at least "+el.minLength+" characters.",""+el.minLength+"文字以上で入力してください。");
  if(val.rangeUnderflow)return T(l+"不能小于 "+el.min+"。","Enter "+el.min+" or more.",el.min+"以上を入力してください。");
  if(val.rangeOverflow)return T(l+"不能大于 "+el.max+"。","Enter "+el.max+" or less.",el.max+"以下を入力してください。");
  if(val.stepMismatch)return el.step==="1"?T("请输入整数，不要填小数。","Enter a whole number.","整数を入力してください。"):T("金额最多保留两位小数。","Use up to two decimal places.","小数点以下は2桁までです。");
  return !val.valid&&el.willValidate ? el.validationMessage : "";
}
function errors(f){
  const out=new Map();
  for(const el of f.querySelectorAll("input,select,textarea")){
    if(el.hidden&&el.name!=="variant_id"||el.closest("label[hidden]"))continue;
    const msg=fieldHint(el,f);
    if(msg)out.set(el.name==="variant_id"?el.parentElement.querySelector("[data-sku-picker]")||el:el,msg);
  }
  if(f.id==="entry"){
    for(const row of f.querySelectorAll("[data-box-row]"))if(!row.boxChoice){const picker=row.querySelector('[data-carton-gender][aria-pressed="true"],[data-carton-gender]');if(picker)out.set(picker,row.querySelector("[data-carton-status]")?.textContent||T("请先选鞋类，并按每箱规格配齐双数。","Choose a shoe category and match the pairs per carton.","靴の種類を選び、箱の規格に合う足数を入力してください。"));}
    const collection=f.elements.namedItem("collection_state"),choice=f.querySelector("[data-collection-choice]");
    if(collection&&!collection.value&&choice)out.set(choice,T("请选择收款情况。","Choose how much you received.","入金状況を選択してください。"));
    const stage=f.dataset.purchaseStage;
    if(stage){
      const addBox=f.querySelector('[data-action="add-box"]'); // 表格删空时告诉用户从哪里补。
      if(addBox&&!f.querySelector("#lines > .formline"))out.set(addBox,T("请至少添加一条鞋款明细。","Add at least one shoe line.","靴の明細を1件以上追加してください。"));
      const payment=f.querySelector("[data-purchase-payment]"); // 只在到货入库时核对实际付款。
      if(stage==="received"&&payment&&!f.elements.namedItem("payment_state")?.value)out.set(payment,T("请选择付款情况。","Choose the payment status.","支払い状況を選択してください。"));
    }
    const paid=f.elements.namedItem("paid");
    if(stage!=="order"&&!f.classList.contains("sale-entry")&&paid&&!out.has(paid)&&![...out.keys()].some(el=>el.closest("#lines"))){
      const sum=[...f.querySelectorAll("#lines > .formline")].reduce((n,row)=>n+purchaseDraftLineCents(row),0);
      if(cents(Number(paid.value))>sum)out.set(paid,T("本次实付不能高于本单采购合计。请核对实付金额或采购明细。","Paid cannot exceed the purchase total. Check the amount or the lines.","支払額は仕入合計を超えられません。金額と明細を確認してください。"));
    }
  }
  return out;
}
function paint(f,out){
  let prev=tracked.get(f);
  if(!prev){prev=new Map();tracked.set(f,prev);}
  for(const [el,node] of prev)if(!out.has(el)){
    node.remove();el.classList.remove("shoe-field-invalid");const ids=(el.getAttribute("aria-describedby")||"").split(/\s+/).filter(id=>id&&id!==node.id);
    if(ids.length)el.setAttribute("aria-describedby",ids.join(" "));else el.removeAttribute("aria-describedby");
    if(el.name!=="qty"||!el.validity.customError)el.removeAttribute("aria-invalid");
    prev.delete(el);
  }
  for(const [el,msg] of out){
    let node=prev.get(el);
    if(!node){
      node=document.createElement("small");node.id="shoe-input-error-"+(++serial);node.className="shoe-field-error";node.setAttribute("aria-live","polite");node.setAttribute("translate","no");node.dataset.noTranslate="";
      const nearby=el.matches("#partyInput")?el.closest(".party-input"):el.matches("[data-collection-choice],[data-purchase-payment]")?el.closest(".sale-collection-buttons"):el.matches("[data-carton-gender]")?el.closest(".carton-inline")?.querySelector("[data-carton-status]"):el;
      const anchor=nearby||el; // 选择器布局变化时仍有保底锚点，不能让验证中断。
      anchor.insertAdjacentElement("afterend",node);prev.set(el,node);
      el.setAttribute("aria-describedby",[(el.getAttribute("aria-describedby")||"").trim(),node.id].filter(Boolean).join(" "));
    }
    el.classList.add("shoe-field-invalid");el.setAttribute("aria-invalid","true");
    if(node.textContent!==msg)node.textContent=msg;
  }
}
function paintPurchasePreviewBlock(f,out){
 if(f.id!=="entry"||f.classList.contains("sale-entry"))return;
 const status=f.querySelector("#entryStatus");if(!status)return;
 if(!out.size){if(status.dataset.previewBlocked){status.hidden=true;status.textContent="";delete status.dataset.previewBlocked;status.classList.remove("carton-invalid");}return}
 const [first]=[...out.keys()].sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 status.hidden=false;status.dataset.previewBlocked="1";status.classList.add("carton-invalid");
 status.textContent=T("暂不能预览：","Cannot preview yet: ","まだプレビューできません：")+out.get(first);
}
function validate(event){
  const f=event.target;if(!(f instanceof HTMLFormElement)||!f.closest("#app, #root, dialog, main, .auth-panel, .panel"))return;
  attempted.add(f);const out=errors(f);paint(f,out);
  paintPurchasePreviewBlock(f,out);
  if(out.size){event.preventDefault();event.stopImmediatePropagation();const first=[...out.keys()].sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)[0];first.focus({preventScroll:true});(tracked.get(f)?.get(first)||first).scrollIntoView({block:f.id==="entry"&&!f.classList.contains("sale-entry")?"center":"nearest"});}
  else attempted.delete(f);
}
document.addEventListener("submit",validate,true);
for(const type of ["input","change","click","focusout","carton-quantities"])document.addEventListener(type,e=>{
 const el=e.target,f=el.closest?.("form");
 if(!f)return; // 鼠标及滚轮事件由同一个校验器刷新提示。
 const purchase=f.id==="entry"&&!f.classList.contains("sale-entry");
 if(purchase&&el.matches("input:not([type=hidden]),select,textarea")&&type!=="click")purchaseTouched.add(el);
 if(attempted.has(f)||purchase)queueMicrotask(()=>{
  if(!f.isConnected)return;
  const out=errors(f);
  if(purchase&&!attempted.has(f))for(const input of out.keys())if(!purchaseTouched.has(input))out.delete(input);
  paint(f,out);
  if(purchase&&attempted.has(f))paintPurchasePreviewBlock(f,out);
 });
},true);
const help={
home:["进货、开单、查库存从这里开始。点待发货的订单可直接继续处理。","Start purchases, sales or stock checks here. Open a pending order to prepare it.","仕入・販売・在庫確認の入口です。出荷待ちの注文から作業を続けられます。"],
purchase:["先选供货商，再填型号、颜色、尺码和进价。整箱进货先选每箱配码和箱数；「实付」只填实际付的钱。","Choose a supplier, then enter the model, color and agreed price per pair. For cartons, choose the sizes, quantities and number of cartons. When entering a price per pair, all pairs in a carton use that price. If you agree a carton amount instead, tap Enter carton amount: the last pair balances the rounding difference so each carton total is exact. Editing the pair price returns to pair-price mode. Enter only what you actually paid.","仕入先を選び、型番・色・サイズ・仕入単価を入力します。箱仕入はサイズ別の足数・箱数と一足あたりの仕入単価を入力します。一足単価で入力する場合、箱内は全て同じ単価です。箱単位の金額で合意した場合は「1箱の金額を入力」を選ぶと、最後の一足で端数を調整し、箱ごとの合計額が一致します。一足単価を直接変更すると単価入力に戻ります。支払額は実際に支払った額を入力します。"],
sale:["先选客户，再选进货型号、颜色和尺码。买过同款会显示上次售价。填双数和单价，核对合计；「实收」只填实际收到的钱。","Choose the customer first, then the model, color and size. A previous price appears if they bought the same model. Enter quantity and unit price and check the total. Record only money actually received.","最初に顧客を選び、仕入型番・色・サイズを指定し、数量と単価を入力します。以前に同じ型番を購入した場合は前回販売単価が表示されます。合計を確認し、実際の入金額だけ登録します。"],
ship:["先核对收货人、电话、地址和配货数量。发微信只是通知，实际发货后再确认出库。","Check the recipient, phone, address and quantities. WeChat only notifies the warehouse; confirm dispatch after the goods ship.","受取人・電話番号・住所・数量を確認します。WeChatは通知用です。実際に発送してから出庫を確定します。"],
stock:["按型号、颜色、尺码或供货商缩小范围。「可用」是还能卖的数量，「锁定」是已开单、待出库的数量。","Filter by model, color, size or supplier. Available stock can be sold; locked stock is reserved for pending dispatch.","型番・色・サイズ・仕入先で絞り込みます。販売可能数は販売できる数、確保済みは出荷待ちの数です。"],
stockboxes:["按箱查看尺码配比。想看某个尺码实际还能卖多少双，返回库存查询。","Review the size mix by box. Use Stock Search to check the available pairs for a particular size.","箱ごとのサイズ内訳を確認します。サイズ別の販売可能数は在庫検索で確認できます。"],
return:["从原单已发货的商品登记退货。实际收到鞋、验货后再确认；已退的钱另外登记。","Start the return from the original shipped item. Confirm after receiving and inspecting it, then record refunds separately.","元の出荷明細から返品を登録します。受取・検品後に確定し、返金は別に記録します。"],
records:["选日期和单据类型，或用单号搜索。点「详情」核对型号、数量、金额及处理状态。","Filter by date or document type, or search by number. Open Details to review items, amounts and status.","日付や伝票種別で絞り込むか、伝票番号で検索します。詳細で商品・金額・状態を確認できます。"],
finance:["选日期并核对实收、实付和退款。先查对应单据和流水，再处理差额；应收不等于已收。","Choose the dates and compare actual receipts, payments and refunds. Check the source documents before resolving differences.","期間を選び、実際の入金・支払・返金を確認します。差額があれば該当する伝票と明細を確認してください。"],
customers:["先搜客户名称，找不到再新增。电话可留空；收货信息保存后供下次开单选用。","Search before adding a customer. Phone is optional. Saved shipping details can be reused on the next order.","新規登録前に顧客名で検索します。電話番号は任意です。配送情報は次回の注文でも使えます。"],
suppliers:["先搜供货商名称，找不到再新增。电话可留空；保存后进货时就能选到。","Search before adding a supplier. Phone is optional. Saved suppliers are available when recording purchases.","登録前に仕入先名で検索します。電話番号は任意です。保存後は仕入登録で選べます。"],
guest:["点「登录」进入共享测试版，无需账号或账套密码。只用测试资料，不要填写真实客户信息或上传真实单据。","Tap Sign in to enter the shared test version without an account or ledger password. Use fictional data only.","ログインを押すとアカウント不要の共有テスト版に入れます。実在する顧客情報や伝票は使わないでください。"],
login:["正式版用邮箱和登录密码进入。能使用通行密钥的设备，也可以选择通行密钥登录。","Sign in with your email and password, or use a passkey on a supported device.","メールアドレスとパスワードでログインします。対応端末ではパスキーも使えます。"],
signup:["输入邮箱并设置登录密码。两次密码须一致，提交后按验证邮件操作。","Enter an email and matching passwords, then follow the verification email.","メールアドレスと同じパスワードを2回入力し、確認メールの案内に従ってください。"],
password:["这里改的是登录密码，不改邮箱，也不改账套密码。","This changes the login password, not your email or ledger password.","変更するのはログインパスワードです。メールアドレスと帳簿のパスワードは変わりません。"],
cloud:["账套密码和登录密码不同。开启云端保存后请妥善保管账套密码，重新登录时用它解锁账本。","The ledger password is separate from the login password. Keep it safe so you can unlock the ledger after signing in.","帳簿のパスワードはログイン用とは別です。帳簿を再び開けるよう安全に保管してください。"],
detail:["这里显示这笔业务的型号、数量和状态。需要找同一笔业务时，复制单号到业务记录查询。","Review the items, quantities and status. Copy the document number to look it up in Business Records.","商品、数量、状態を確認できます。同じ取引を検索するには伝票番号をコピーしてください。"],
delivery:["核对收货人、电话和地址，再保存。如果电话格式不对，按输入框下面的红字修改。","Check the recipient, phone and address before saving. Fix any errors shown below the fields.","保存前に受取人・電話番号・住所を確認し、入力欄の下のエラーを修正してください。"],
attachment:["可拍照或从相册选图。保存前确认照片对应当前单据；体验版只用测试照片。","Take a photo or select one. Check it belongs to this document; use test photos only in the demo.","撮影または写真を選択し、対象の伝票を確認してください。テスト版ではテスト用写真のみ使います。"],
payment:["填写这次实际收付或退款的金额，核对方式后再保存。","Enter the actual amount received, paid or refunded, and check the payment method before saving.","実際の入金・支払・返金額と方法を確認してから保存してください。"],
share:["先核对收货信息。打开微信后选仓库联系人或群并手动发送。","Check the shipping details. Select the warehouse contact or group in WeChat and send manually.","配送情報を確認し、WeChatで倉庫担当者またはグループを選んで手動で送信します。"],
backup:["请妥善保管备份文件和账套密码。恢复前先确认这是你要恢复的账套。","Keep the backup and ledger password safe. Confirm the ledger before restoring.","バックアップと帳簿のパスワードを保管し、復元前に対象を確認してください。"]
};
const helpChinese={"home":"刚进来时，可以从这里开始。\n1. 收到新货，点「"+purchaseEntryLabel()+"」。要卖鞋，点「销售开单」。\n2. 想知道还剩几双，点「库存查询」。需要通知库房或查发货，点「库房发货」。\n3. 想查之前开过的单，点「业务记录」；想查收付款，点「财务对账」。\n想回到这页，点屏幕最下面的「首页」。","purchase":"按和供货商确认的订货资料填这页，货没到也可以先填。\n1. 点「供货商名称」右边的小箭头，再点供货商的名字。\n2. 按双方确认的订货单填「型号」、鞋名和颜色。「每双进价」填你和供货商谈好的一双鞋多少钱。按每双进价填写时，同一箱各尺码使用同一个单价；如果按每箱金额谈价，点「输入每箱金额」，系统按分分摊，最后一双补齐尾差。例如30双500元，前29双每双16.66元，最后一双16.86元，每箱合计精确500元。直接修改每双进价则恢复单价模式。\n3. 整箱先点「女鞋」或「男鞋」，再选每箱 20 双或 30 双。用减号和加号调箱数，下面每个尺码从 0 双开始滚动填写。合计要与所选的每箱双数一致。比如每双40元，20双一箱就是800元，30双一箱就是1200元。两箱的配码不一样就点「添加整箱」分两行录，单价一样就填同一个价。散双点「添加散双」，再填尺码和双数。\n4. 「实付」默认按应付金额填写。还没付就改成 0，只付了部分就改成实际金额。货到后核对实际收到的颜色、尺码和双数，再点「预览进货」，核对后保存待入库单。货未到可保存为待入库单，重新打开后还能改。货已收到，核对单据后可以直接点「确认入库」，库存才会增加。\n想确认入没入进去，点「历史记录」，找刚才那张采购单。","sale":"卖出鞋以后，用这页开销售单。\n1. 点「客户名称」右边的小箭头，点客户的名字。\n2. 选择「进货型号」，再点颜色和尺码。客户买过同型号时，单价下方会显示上次售价。有多个颜色或尺码就点「添加一行」分别填。\n3. 填「双数」和「销售单价」。例如3双、每双80元，合计应是240元。\n4. 「收款情况」选「已收齐」「只收一部分」或「还没收」。如果只收到100元，就选「只收一部分」，在「实收」填100。\n5. 核对后点「预览开单」，再核对并点「确认开单」。开单不等于已发货。\n如果点了没有保存，看各个框下的红字，只改标红的地方，不用重新填整张单。","ship":"已开单、要让库房配货时来这里。\n1. 在「查询」里填客户名称或单号；还没通知库房的，可选「待通知库房」。\n2. 找到单子，核对收货人、电话、地址，以及每个尺码要发几双。\n3. 先点「通知库房」，再点「发送配货单」。在微信里选对库房联系人或群，再手动发送。\n4. 库房说鞋已经发出后，再回系统点「确认发货」。只发了微信，别标成已发货。\n想查已经发过的单，点「发货记录」。","stock":"客人问还有没有货，来这页查。\n1. 在查询框里填鞋盒上的型号。结果太多，再选女鞋/男鞋、供货商、颜色或尺码。\n2. 看「可用」：这是现在还能卖的双数。「锁定」是已开单、留给客户的双数，别再卖给别人。\n3. 想看每箱的配码，点「按箱看」。\n找不到先清掉筛选，再只填型号查一次。","stockboxes":"想看箱子里各个尺码还有多少双，用这页。\n1. 输入型号，或用供货商、颜色、尺码缩小范围。\n2. 找到相应的箱子，看每个尺码剩多少双。\n3. 客人只问某一码还能卖几双时，点「按尺码看」，看该码的「可用」数量。","return":"客户把鞋退回来，用这页登记。\n1. 点「新增退货」，选当初已发货的那款鞋。\n2. 填退回的双数和原因。有退款的，核对「计划退款」再点「保存退货」。\n3. 鞋真正到手、验过以后，才点「确认收到鞋」。鞋还在路上不要先点。\n4. 钱真正退给客户以后，再点「登记已退款」。收到鞋和退钱是两件事。\n想找已办完的退货，点「已结束」。","records":"想查以前开过的单，用这页。\n1. 在「业务类型」选「采购」「销售」「发货」或「退货」。不确定就选「全部」。\n2. 知道单号，就填在「搜索」框里。也可以按型号、客户或供货商查。\n3. 选日期，找到对应的单，点「详情」核对。\n没找到先把日期改成「全部日期」。页面日期按北京时间显示。","finance":"先分清是要查欠款，还是查已经动过的钱。\n1. 客户还欠多少，点「客户欠款」。我们还欠供货商多少，点「待付货款」。\n2. 想看实际收到、付出或退了多少钱，点「收付流水」。选「开始」「结束」日期，只核对你需要的那段时间。\n3. 要核对今天的实际金额，进「每日对账」，先拿微信、支付宝、现金或银行记录逐笔比。\n发现差额先查对应单据，不要为了凑平重复登记。","customers":"客户是买鞋的人或鞋店。\n1. 在「搜索客户」框填店名。找到了，就点那条资料的「编辑」，别重复新增。\n2. 找不到，点「新增客户」，填名称、收货人、地址和电话。电话暂时不知道可以留空。\n3. 点「保存」。下次开销售单，就可从客户名单里选。","suppliers":"供货商是给你供货的人或店。\n1. 先在「搜索供货商」框填店名，找到旧资料就编辑。\n2. 没找到再点「新增供货商」。填名称和已知的联系方式；电话不知道可以留空。\n3. 点「保存」。下次"+purchaseEntryLabel()+"就能从名单里选。","guest":"第一次进来，直接点「登录」。\n不用输邮箱，不用设密码。这是共享测试版，别填真实姓名、电话和地址，也别传真实单据。\n进去看到「工作台」，可以从「"+purchaseEntryLabel()+"」或「销售开单」开始练习。","login":"1. 点「邮箱」下面的空框，输入注册时用的邮箱。\n2. 点「登录密码」空框，输入密码，再点「登录」。\n3. 如果下一页是「解锁云端资料」，请输入店主设置的账套密码，不是登录密码。\n忘记密码不要反复猜，也不要把密码发到群里。","signup":"1. 输入你能收邮件的邮箱。\n2. 输入登录密码，再在「确认登录密码」框原样输一次。\n3. 点「注册」，然后打开验证邮件，按邮件提示操作。两次密码不一样就改标红的框。","password":"1. 填现在的登录密码。\n2. 把想换的新密码输两次，核对一样再保存。\n这里不改邮箱，也不改用来打开账本的账套密码。","cloud":"正式版账套另有一个密码，用来打开账本。\n1. 第一次启用云端保存，按页面要求设置账套密码，两次输一样。\n2. 下次看到「解锁云端资料」，就用这一个密码。它跟登录密码不是一回事。\n把账套密码记在安全的地方，别发到群里。","detail":"先核对单号和客户或供货商，再核对型号、颜色、尺码和双数。\n想回头找这张单，复制单号，到「业务记录」的「搜索」框里粘贴。鞋盒上的型号不是单号。","delivery":"在三个框里分别填收货人、联系电话和地址。\n核对好再点「保存」。如果电话框下有红字，只改电话，不用重填其他框。","attachment":"点「添加照片」，可以拍照或从相册选。\n把整张单拍清楚，别切掉单号、数量或金额。选好照片后，还要保存单据。测试版别上传真实单据。","payment":"填写这次实际收到、付出或退给客户的钱。分几次付的，就只填这一次的金额。\n核对金额和方式后再点保存。没实际收付，就不要先登记。","share":"先核对收货人、地址、型号和双数；打开微信后，选对负责配货的人或群，再手动点发送。\n发出通知不等于鞋已经发出。","backup":"备份文件和账套密码都要妥善保管。恢复前先核对文件和账套是不是你要的，别在不确定时覆盖账目。","box":"左右两列分别选箱型和箱数。手指上下轻轻滑，中间那项就是当前选中的。\n先核对每个尺码一箱几双，再核对总双数。每箱20双、3箱就是60双。确认后回进货页继续填。"};
// CSP fingerprints identify the actual shipped scripts; no manual release date to go stale.
const helpBuildPolicy=document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content||"";
const helpBuildCode=((helpBuildPolicy.match(/\bscript-src\s+([^;]+)/i)?.[1]||"").match(/sha256-[A-Za-z0-9+/=]+/g)||[])
  .map(hash=>hash.slice(7,15)).join(".");
const userNotice=[
"用户须知\n• 共享测试仅用虚构资料，不录入真实客户、电话、地址和订单，不上传真实单据。\n• 正式账套的业务内容在设备上加密；系统管理方仍可见必要的关联编号和密文。请分别保管登录密码和账套密码，不要共享。忘记账套密码后，重置登录密码也不能解锁原账套。\n• 开单、入库和收付款按实际交易核对，保留原始单据。断网或保存结果不明时，先查业务记录，不要重复提交。\n• 数据增长可能达到容量上限，没有固定可用年限。请提前留存重要资料并规划历史归档；未经本人确认，不会因为达到上限而自动删除历史。备份恢复和 Excel 导出仍在完善。\n• 系统辅助经营，不替代专业会计、税务或法律意见。各方依法承担责任。",
"User notice\n• Use fictional information only in the shared demo. Do not enter real customer details, phone numbers, addresses or orders, or upload real documents.\n• Production ledger contents are encrypted on your device. System administrators can still see necessary record identifiers and ciphertext. Keep your login and ledger passwords separate and private. Resetting your login password will not unlock a ledger if you forget its password.\n• Check orders, receipts and payments against actual transactions. Keep original documents. If the network fails or saving is uncertain, check Business Records before submitting again.\n• Growing data can reach storage or save limits; no fixed usage period is guaranteed. Keep copies of important documents and plan to archive older records. Reaching a limit does not erase history without your confirmation. Backup recovery and Excel export are still in development.\n• This system supports operations and does not replace professional accounting, tax or legal advice. Each party retains its responsibilities under law.",
"ご利用上の注意\n• 共有テストでは架空の情報のみ使用してください。実在の顧客・電話番号・住所・注文を入力したり、実際の伝票をアップロードしたりしないでください。\n• 本番の帳簿の取引内容は端末上で暗号化されます。管理者には必要な関連番号と暗号文が見えます。ログイン用と帳簿用のパスワードは別々に保管し、共有しないでください。帳簿用パスワードを忘れると、ログイン用パスワードを変更しても元の帳簿は開けません。\n• 注文・入庫・入出金は実際の取引と照合し、元の伝票を保管してください。通信が切れたり、保存結果が不明な場合は、再送せず先に取引履歴を確認してください。\n• データが増えると容量の上限に達する場合があり、利用可能な年数は保証されません。重要な資料の控えを保管し、過去の記録の保管方法も計画してください。上限に達したことを理由に、ご本人の確認なく履歴を自動削除することはありません。バックアップからの復元と Excel 出力は開発中です。\n• 本システムは業務管理を補助するもので、会計・税務・法律の専門的助言に代わるものではありません。各当事者は法令に従って責任を負います。"
];
function refreshHelp(widget,key){
  const label=T("帮助","Help","ヘルプ");
  const boxHelp=["Swipe the columns to choose the box type and count. Check the pairs for each size and the total before confirming.","各列を上下にスワイプし、箱の種類と箱数を選びます。サイズごとの足数と合計を確認してから確定してください。"];
  const description=key==="box"&&!lang().startsWith("zh")?T(helpChinese.box,...boxHelp):lang().startsWith("zh")&&helpChinese[key]?helpChinese[key]:T(...(help[key]||[helpChinese[key]]));
  if(widget.firstElementChild.textContent!==label)widget.firstElementChild.textContent=label;
  const releaseVersion="V3.20261222.01",buildDate="2026-12-22";
  const version=T("关于本系统 · 测试版","About this system · Test","このシステムについて · テスト版")+" · "+releaseVersion
    +"\n"+T("构建日期 ","Build date ","ビルド日 ")+buildDate
    +(helpBuildCode?T(" · 脚本指纹 "," · Script ID "," · スクリプトID ")+helpBuildCode:"");
  const body=widget.closest("#detail")?description:description+"\n\n"+T(...userNotice)+"\n\n"+version;
  if(widget.lastElementChild.textContent!==body)widget.lastElementChild.textContent=body;
}
new MutationObserver(()=>{
  for(const widget of document.querySelectorAll(".shoe-page-help[data-help-key]"))refreshHelp(widget,widget.dataset.helpKey);
}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
function addHelp(heading,key){
  if(!heading||(!help[key]&&!helpChinese[key]))return;
  const auth=heading.closest(".auth-panel"),row=heading.parentElement;
  const anchor=auth?heading:(heading.closest(".top")||(row?.classList.contains("row")?row:heading));
  const next=anchor.nextElementSibling;
  if(next?.classList.contains("shoe-page-help")||next?.classList.contains("shoe-help-lane"))return;
  const widget=document.createElement("details");widget.className="shoe-page-help";widget.setAttribute("translate","no");widget.append(document.createElement("summary"),document.createElement("p"));
  widget.dataset.helpKey=key;refreshHelp(widget,key);
  if(auth)anchor.insertAdjacentElement("afterend",widget);
  else{
    const lane=document.createElement("div");lane.className="shoe-help-lane";lane.append(widget);
    anchor.insertAdjacentElement("afterend",lane);
  }
  widget.addEventListener("toggle",()=>{
    if(!widget.open||widget.closest(".auth-panel"))return;
    const box=widget.getBoundingClientRect(), card=widget.lastChild;
    card.style.left=(Math.max(10,Math.min(box.left,document.documentElement.clientWidth-card.offsetWidth-10))-box.left)+"px";
    card.style.right="auto";
    card.style.maxHeight=Math.max(130,Math.min(440,(window.visualViewport?.height||window.innerHeight)-box.bottom-18))+"px";
  });
}
function scan(){
  for(const f of document.querySelectorAll("#app form,#detail form"))f.noValidate=true;
  const app=document.getElementById("app"),m=document.getElementById("detail");
  if(app){
    const heading=app.querySelector("h1");
    const headingText=heading?.textContent||"";
    const key=app.querySelector("#unlockForm")?"cloud":app.querySelector("#signupForm")?"signup":app.querySelector(".change-login-form,#recoveryForm")?"password":app.querySelector("#loginForm")?"login":app.querySelector(".auth-panel")?(/测试版|Test|テスト/.test(headingText)?"guest":"login"):app.querySelector(".page-title,.main-title-accessible")?(typeof screen==="string"?screen:"home"):"";
    addHelp(heading,key);
  }
  if(m){
    const head=m.querySelector("h2,h3"), title=head?.textContent||"", key=m.querySelector("#partyForm")?(/供货商|supplier|仕入先/i.test(title)?"suppliers":"customers"):m.querySelector("#deliveryForm")?"delivery":m.querySelector("#returnForm")?"return":m.querySelector(".box-wheel[data-box-type]")?"box":m.querySelector("#enableCloudForm")?"cloud":m.querySelector(".change-login-form")?"password":m.querySelector("#finPayment,#refundPayment")?"payment":/照片|photo|写真/i.test(title)?"attachment":/微信|WeChat/i.test(title)?"share":/备份|backup|バックアップ/i.test(title)?"backup":/详情|details|詳細/i.test(title)?"detail":"";
    addHelp(head,key);
  }
}
const css=document.createElement("style");
css.textContent=".shoe-field-invalid{outline:2px solid #b92323!important;outline-offset:-2px!important;border-color:#b92323!important}.shoe-field-error{display:block;color:#a51a1a;font-size:13px;line-height:1.4;margin:4px 0 0;text-align:left;white-space:normal;font-weight:600}.shoe-page-help{flex:none;margin:0 0 0 4px;font-size:13px;position:relative;z-index:5}.shoe-page-help summary{cursor:pointer;color:var(--green,#236049);font-weight:600;white-space:nowrap}.shoe-page-help p{position:absolute;right:0;top:100%;margin:5px 0 0;width:min(420px,calc(100vw - 24px));max-height:min(55vh,440px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;box-sizing:border-box;white-space:pre-line;background:#fff;color:#24342c;font-size:16px;line-height:1.65;font-weight:400;padding:12px;border:1px solid #a6c2b3;border-radius:8px;box-shadow:0 4px 18px #182d2030}.auth-panel>.shoe-page-help{margin:4px 0 10px}.auth-panel>.shoe-page-help p{position:static;width:auto;box-shadow:none}.page-title{overflow:visible}.shoe-help-lane{display:flex;justify-content:flex-end;clear:both;margin:0 0 3px;min-width:0}.shoe-help-lane .shoe-page-help{margin:0}#app .shoe-help-lane .shoe-page-help{z-index:1}";
document.head.append(css);
let helpTouch=null;
document.addEventListener("touchstart",event=>{
  const content=event.target.closest?.(".shoe-page-help[open] p");
  const point=event.touches[0];
  helpTouch=content&&point?{content,x:point.clientX,y:point.clientY,moved:false}:null;
},{capture:true,passive:true});
document.addEventListener("touchmove",event=>{
  const point=event.touches[0];
  if(helpTouch&&point&&Math.hypot(point.clientX-helpTouch.x,point.clientY-helpTouch.y)>8)helpTouch.moved=true;
},{capture:true,passive:true});
document.addEventListener("touchend",event=>{
  if(!helpTouch||helpTouch.moved||!helpTouch.content.contains(event.target)||event.touches.length)return;
  if(event.cancelable)event.preventDefault();
  const panel=helpTouch.content.closest(".shoe-page-help");
  if(panel)panel.open=false;
  helpTouch=null;
},{capture:true,passive:false});
document.addEventListener("click",event=>{
  const clicked=event.target;
  if(helpTouch?.moved&&helpTouch.content.contains(clicked)){helpTouch=null;return;}
  helpTouch=null;
  for(const panel of document.querySelectorAll(".shoe-page-help[open]")){
    const summary=panel.firstElementChild;
    if(!summary||!summary.contains(clicked))panel.open=false;
  }
},true);
scan();for(const el of [document.getElementById("app"),document.getElementById("detail")])if(el)new MutationObserver(scan).observe(el,{childList:true,subtree:true});
})();
;
