"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-d6bd64fb8d0b0302.css","hash":"d6bd64fb8d0b030256512de1a5fe5af780e21124b5051e8f2f1b898f6d7004e0"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-136863f79bf8127e.css","hash":"136863f79bf8127ebc3d582154e3ca7bd960209aaa57b9e3a1250a9d36565741"},{"name":"runtime-15-66d8b283614eb0a6.js","hash":"66d8b283614eb0a67a55a7409844c2fb06fa09ef484ef44d32a4f1cc7bf2351e"},{"name":"runtime-16-1e29cbd260ef4f64.js","hash":"1e29cbd260ef4f644885462ea57ad779865efd2ec94315ba0042b40502da3fdd"},{"name":"runtime-17-7fa10e6a788c6ecf.js","hash":"7fa10e6a788c6ecfe0c43e3eb0eb4e29a5316659e6875cd70bd9ef5b3b2494f2"},{"name":"runtime-18-020e3fcab071463c.js","hash":"020e3fcab071463c793c3a0bfb72cc4df5e9bff98ba93365c00bb8083c5db660"},{"name":"runtime-19-6d603c823beb8fb4.js","hash":"6d603c823beb8fb4024b696bb8fcfb9a445d5b00cbee10a7e41f4a63b6a75267"},{"name":"runtime-20-8048a066e6acfab1.js","hash":"8048a066e6acfab14d4cc4116aae1427e7d6eb1b99d41e8624413a5e213f52ae"},{"name":"runtime-21-29523391f6d14810.js","hash":"29523391f6d14810a8fbca7735f6ecce4974bac44cd57c9bf1392663e5338153"},{"name":"runtime-22-f7de52ad9dbf4315.js","hash":"f7de52ad9dbf431590c9b7b1db02aaec2d0fb80903c04ba16f13beb9207856a5"},{"name":"runtime-23-2fdc68ead36b1f78.js","hash":"2fdc68ead36b1f78bb980e90639d75e3acbb7b91e8a0fce58c899aa92b9ea9f5"}], program=[{"name":"runtime-15-66d8b283614eb0a6.js","integrity":"sha256-Ztiyg2FOsKZ6VadAmETC+wb6Ce9ITvRNMqTxzHvyNR4="},{"name":"runtime-16-1e29cbd260ef4f64.js","integrity":"sha256-HinL0mDvT2RIhUYupXrXeYZe/S7JQxW6AEK0BQLaP90="},{"name":"runtime-17-7fa10e6a788c6ecf.js","integrity":"sha256-f6EOaniMbs/gxD4+sOtOKaUxZlnmh1zXC9nvWzsklPI="},{"name":"runtime-18-020e3fcab071463c.js","integrity":"sha256-Ag4/yrBxRjx5PDoL+3LMTfXpv/mLqTNlwAu4CDxdtmA="},{"name":"runtime-19-6d603c823beb8fb4.js","integrity":"sha256-bWA8gjvrj7QCS2lruPz7mkRdWwDL7hCn5B9KY7anUmc="},{"name":"runtime-20-8048a066e6acfab1.js","integrity":"sha256-gEigZuas+rFNTMQRaq4UJ+fW6xuZ1B6GJEE6XiE/Uq4="},{"name":"runtime-21-29523391f6d14810.js","integrity":"sha256-KVIzkfbRSBCo+8p3Nfbszkl0usRM1Xyb8TkmY+UzgVM="},{"name":"runtime-22-f7de52ad9dbf4315.js","integrity":"sha256-995SrZ2/QxWQybex2wKq7C0PuAkDwEuhbxO+uSB4VqU="},{"name":"runtime-23-2fdc68ead36b1f78.js","integrity":"sha256-L9xo6tNrH3i7mA6QY51146y7e5HooPzljImaqSueqfU="}];
 if(window.__bailingSplitState==="failed")return;
 window.__bailingSplitState="starting";
 let failed=false, done=false;
 const body=document.body, text=()=>document.getElementById("appBootMessage");
 const savedInert=body.inert;
 body.inert=true;
 function lock(e){if(!done){e.preventDefault();e.stopImmediatePropagation();}}
 for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.addEventListener(event,lock,true);
 function fail(message){failed=true;done=false;window.__bailingSplitState="failed";body.inert=true;
 delete window.__bailingStartTestApp;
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
   const start=window.__bailingStartTestApp;delete window.__bailingStartTestApp;
   if(typeof start!=="function")throw Error("startup callback missing");
   start();if(failed)throw Error("startup aborted");
   done=true;window.__bailingSplitState="ready";body.inert=savedInert;
   for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.removeEventListener(event,lock,true);
  } catch(err){fail(err.message);}
 })();
 }());