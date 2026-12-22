"use strict";
 (function(){
 const assets=[{"name":"runtime-01-92b7099811331405.css","hash":"92b709981133140573667d93eaf0f544a93a8d15a7df007ef4050823249e677e"},{"name":"runtime-02-6d9ad6d55ff88004.css","hash":"6d9ad6d55ff88004313616e5a8697740cb1713e936d804b7548ee07eee0b7c46"},{"name":"runtime-03-85d5ab61a3a93258.css","hash":"85d5ab61a3a932589813bec1ba567e55452533087d8ae92a61e225576fddc093"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-7632ff93ec0f64b8.css","hash":"7632ff93ec0f64b81b9c3fd062eb78dbf5c6e487ab1858e2584399c7e7774218"},{"name":"runtime-06-9e801b8f5d85bb7a.css","hash":"9e801b8f5d85bb7a932a9cc92507acf95540ca3f0ebfccc67bf40acad006cd11"},{"name":"runtime-07-de7729b71ab91ed9.css","hash":"de7729b71ab91ed9351bd851a4b75b20c94e120ff249c700585196b0139e52b2"},{"name":"runtime-08-5d2e1c596c898776.css","hash":"5d2e1c596c8987766a6cb5b991780cd23937222aa39f6f44aaf81ac988fe98a5"},{"name":"runtime-09-b99a843bd2a325fc.js","hash":"b99a843bd2a325fc5aa0ef648184b2893ecc1adc847308fd52378d99a89207dd"},{"name":"runtime-10-e494ea51b78b93be.js","hash":"e494ea51b78b93be3d27d520e722f194afd515ab74f9dcb37de05c7e28f04c26"},{"name":"runtime-11-b0aacccc59d60125.js","hash":"b0aacccc59d6012556344310b44af292b6ed67c4bf27aef7d4d3e5251638ac5b"},{"name":"runtime-12-3bc7263b15c1b233.js","hash":"3bc7263b15c1b233b07942cefbd5d70de8953e7040bf2fc140a27e535fbd5ea6"},{"name":"runtime-13-70791c6593527835.js","hash":"70791c6593527835b8220425032ac67d4ec8bc178ff2845a3870322b9e03ad6f"},{"name":"runtime-14-8e7cd2a7623e26c7.js","hash":"8e7cd2a7623e26c758192d35c52a9d9ed9a308120c8efa652c11a643663530a6"},{"name":"runtime-15-e52cacc912b0e4ce.js","hash":"e52cacc912b0e4ce93fcf6a17007ea0a763475c29ca7108e6b54a3bea01503c9"}], program=[{"name":"runtime-09-b99a843bd2a325fc.js","integrity":"sha256-uZqEO9KjJfxaoO9kgYSyiT7MGtyEcwj9UjeNmaiSB90="},{"name":"runtime-10-e494ea51b78b93be.js","integrity":"sha256-5JTqUbeLk749J9Ug5yLxlK/VFat0+dyzfeBcfijwTCY="},{"name":"runtime-11-b0aacccc59d60125.js","integrity":"sha256-sKrMzFnWASVWNEMQtErykrbtZ8S/J6731NPlJRY4rFs="},{"name":"runtime-12-3bc7263b15c1b233.js","integrity":"sha256-O8cmOxXBsjOweULO+9XXDeiVPnBAvy/BQKJ+U1+9XqY="},{"name":"runtime-13-70791c6593527835.js","integrity":"sha256-cHkcZZNSeDW4IgQlAyrGfU7IvBeP8oRaOHAyK54DrW8="},{"name":"runtime-14-8e7cd2a7623e26c7.js","integrity":"sha256-jnzSp2I+JsdYGS01xSqdntmjCBIMjvplLBGmQ2Y1MKY="},{"name":"runtime-15-e52cacc912b0e4ce.js","integrity":"sha256-5SysyRKw5M6T/PahcAfqCnY0dcKcpxCOa1SjvqAVA8k="}];
 if(window.__bailingSplitState==="failed")return;
 window.__bailingSplitState="starting";
 let failed=false, done=false;
 const body=document.body, text=()=>document.getElementById("appBootMessage");
 const savedInert=body.inert;
 body.inert=true;
 function lock(e){if(!done){e.preventDefault();e.stopImmediatePropagation();}}
 for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.addEventListener(event,lock,true);
 function fail(message){failed=true;done=false;window.__bailingSplitState="failed";body.inert=true;
 delete window.__bailingStartFormalApp;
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
   const options={cache:"force-cache",credentials:"same-origin"};if(controller)options.signal=controller.signal;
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
   const start=window.__bailingStartFormalApp;delete window.__bailingStartFormalApp;
   if(typeof start!=="function")throw Error("startup callback missing");
   start();if(failed)throw Error("startup aborted");
   done=true;window.__bailingSplitState="ready";body.inert=savedInert;
   for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.removeEventListener(event,lock,true);
  } catch(err){fail(err.message);}
 })();
 }());