"use strict";
 (function(){
 const assets=/*ASSETS*/[], program=/*PROGRAM*/[];
 if(window.__bailingSplitState==="failed")return;
 window.__bailingSplitState="starting";
 let failed=false, done=false;
 const body=document.body, text=()=>document.getElementById("appBootMessage");
 const savedInert=body.inert;
 body.inert=true;
 function lock(e){if(!done){e.preventDefault();e.stopImmediatePropagation();}}
 for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.addEventListener(event,lock,true);
 function fail(message){if(failed)return;failed=true;done=false;window.__bailingSplitState="failed";body.inert=true;
 delete window.__bailingStartTestApp;
 // 手机里留着旧页面时，旧文件已被新版换掉：换个地址重开一次，仍失败才提示。
 if(typeof window.__bailingReopen==="function"&&window.__bailingReopen())return;
 const app=document.getElementById("app");if(app&&!text())app.textContent="";
 for(const id of ["nav","account"]){const node=document.getElementById(id);if(node)node.hidden=true;}
 let banner=document.getElementById("releaseLoadingError");
 if(!banner){banner=document.createElement("p");banner.id="releaseLoadingError";banner.setAttribute("role","alert");banner.style.cssText="padding:20px;background:white;color:#9a3412;font-weight:600";body.prepend(banner);}
 banner.textContent="系统文件没有完整加载，请刷新网页后重试。";if(text())text().textContent=banner.textContent;
 console.error("release preflight failed:",message);
 }
 async function check(a){
  const controller=typeof AbortController==="function"?new AbortController():null;
  let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{if(controller)controller.abort();reject(Error("asset timeout "+a.name));},15000);});
  try{
   // 缓存过期（网站定的是 10 分钟）时在这里一起核对；用 force-cache 会拖到后面装脚本时一个一个问服务器，慢网要多等好几秒
   const options={cache:"default",credentials:"same-origin"};if(controller)options.signal=controller.signal;
   const verify=fetch("./"+a.name,options).then(async response=>{
    if(!response.ok)throw Error(a.name+" HTTP "+response.status);
    const buffer=await response.arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),b=>("0"+b.toString(16)).slice(-2)).join("");
    if(hash!==a.hash)throw Error("checksum "+a.name);
   });
   await Promise.race([verify,deadline]);
  }finally{clearTimeout(timer);}
 }
 function install(a){return new Promise((resolve,reject)=>{
  const element=document.createElement("script"),timer=setTimeout(()=>{element.remove();reject(Error("script timeout "+a.name));},15000);
  element.async=false;element.src="./"+a.name;element.integrity=a.integrity;
  element.onload=()=>{clearTimeout(timer);failed?reject(Error("script error "+a.name)):resolve();};
  element.onerror=()=>{clearTimeout(timer);reject(Error("script load "+a.name));};
  document.head.appendChild(element);
 });}
 window.addEventListener("error",e=>{if(!done&&e.message)fail(e.message);});
 (async()=>{
  try{
   if(typeof crypto==="undefined"||!crypto.subtle)throw Error("integrity check unavailable");
   await Promise.all(assets.map(check));
   for(const link of document.querySelectorAll("link[data-bailing-bundle]"))if(!link.sheet)throw Error("stylesheet not loaded "+link.href);
   for(const a of program){if(failed)throw Error("startup aborted");await install(a);}
   if(failed)throw Error("startup aborted");
   const start=window.__bailingStartTestApp;delete window.__bailingStartTestApp;
   if(typeof start!=="function")throw Error("startup callback missing");
   start();if(failed)throw Error("startup aborted");
   done=true;window.__bailingSplitState="ready";body.inert=savedInert;
   for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.removeEventListener(event,lock,true);
  } catch(err){fail(err.message);}
 })();
 }());