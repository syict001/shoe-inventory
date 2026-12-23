"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-ddfd9df8636db45c.js","hash":"ddfd9df8636db45c34a3bc8b553b42269c2106c1be2b049f4f2c9ed7e25c809b"},{"name":"auth-310b990a990e9169.js","hash":"310b990a990e9169e535741a6c6865b5bddef95fa51c1e1c385e318ffb9717e9"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-8060db52463710cd.js","hash":"8060db52463710cd4874f1b0b0938582a4e2215651af229d745f85e50910fa06"},{"name":"domain-2-ff9b4a1b1ff2fc75.js","hash":"ff9b4a1b1ff2fc753c92cac86087ff174285bffe029d44c130b607c2effdd0a2"},{"name":"pages-1-763e72e17a793f0e.js","hash":"763e72e17a793f0e726375df6774575d7614c35b453186ecf18a4aafa291021b"},{"name":"pages-2-73a67cd44849f08b.js","hash":"73a67cd44849f08b83547d9112ee2b912df313c819eff76abca3d28d5ef9080d"},{"name":"pages-3-9ae6d91402f11d79.js","hash":"9ae6d91402f11d791342c17e02693151458eee93d64fb7e4249ee67fb4f9a81b"},{"name":"pages-4-00deb0bd11ebc413.js","hash":"00deb0bd11ebc413b30fb72565f32b09bf261174c53fee964a1c83c21c48b4d7"},{"name":"pages-5-9f99f45d5440a411.js","hash":"9f99f45d5440a41112b32aa3dad1500ffaec8eed40b5d1e8589f52f1d7dded0b"},{"name":"pages-6-244edc51ce82c86d.js","hash":"244edc51ce82c86d8f4d13e9ac54ab8a8a5b37427b65177d8d4e6317c455264f"},{"name":"settings-776e3d713c76bd14.js","hash":"776e3d713c76bd1485f86217ca00324647cc865625fe068d61a057864997c074"},{"name":"shared-5e1c67f863a68139.js","hash":"5e1c67f863a681394ba7b15762047441aa92f43553db21428a0cef12eb00216b"},{"name":"tickets-8cbfabcc72b9b547.js","hash":"8cbfabcc72b9b5472f37b164c1d1decce218a9fa1dc13018540cfcbfd5efdbef"},{"name":"startup-1-996a13808685cf1d.js","hash":"996a13808685cf1ddd259335ea14ff090d0219de8befa8bd10f874575adc8891"},{"name":"startup-2-0a782d1d5b98f240.js","hash":"0a782d1d5b98f2409e280a201c825cd727ad08913da873abd3a550b2b6043bd1"},{"name":"startup-3-e03adec7f599f7aa.js","hash":"e03adec7f599f7aa5d5478e5ba37810906b3bacf5d03bf77a8f44132bd517bf5"}], program=[{"name":"app-ddfd9df8636db45c.js","integrity":"sha256-3f2d+GNttFw0o7yLVTtCJpwhBsG+KwSfTyye1+JcgJs="},{"name":"auth-310b990a990e9169.js","integrity":"sha256-MQuZCpkOkWnlNXQabGhltb3e+V+lHB4cOF4xj/uXF+k="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-8060db52463710cd.js","integrity":"sha256-gGDbUkY3EM1IdPGwsJOFgqTiIVZRryKddF+F5QkQ+gY="},{"name":"domain-2-ff9b4a1b1ff2fc75.js","integrity":"sha256-/5tKGx/y/HU8ksrIYIf/F0KFv/4CnUTBMLYHwu/90KI="},{"name":"pages-1-763e72e17a793f0e.js","integrity":"sha256-dj5y4Xp5Pw5yY3XfZ3RXXXYUw1tFMYbs8YpKr6KRAhs="},{"name":"pages-2-73a67cd44849f08b.js","integrity":"sha256-c6Z81EhJ8IuDVH2REu4rkS3zE8gZ7/dqvKPSjV75CA0="},{"name":"pages-3-9ae6d91402f11d79.js","integrity":"sha256-mubZFALxHXkTQsF+AmkxUUWO7pPWT7fkJJ7mf7T5qBs="},{"name":"pages-4-00deb0bd11ebc413.js","integrity":"sha256-AN6wvRHrxBOzD7clZfMrCb8mEXTFP+6WShyDwhxItNc="},{"name":"pages-5-9f99f45d5440a411.js","integrity":"sha256-n5n0XVRApBESsyqj2tFQD/rsju1AtdHoWJ9S8dfd7Qs="},{"name":"pages-6-244edc51ce82c86d.js","integrity":"sha256-JE7cUc6CyG2PTRPprFSriopbN0J7ZRd9jU5jF8RVJk8="},{"name":"settings-776e3d713c76bd14.js","integrity":"sha256-d249cTx2vRSF+GIXygAyRkfMhlYl/gaNYaBXhkmXwHQ="},{"name":"shared-5e1c67f863a68139.js","integrity":"sha256-Xhxn+GOmgTlLp7FXYgR0QaqS9DVT2yFCigzvEusAIWs="},{"name":"tickets-8cbfabcc72b9b547.js","integrity":"sha256-jL+rzHK5tUcvN7FkwdHezOIYqfodwTAYVAz8v9Xv2+8="},{"name":"startup-1-996a13808685cf1d.js","integrity":"sha256-mWoTgIaFzx3dJZM16hT/CQ0CGd6L76i9EPh0V1rciJE="},{"name":"startup-2-0a782d1d5b98f240.js","integrity":"sha256-CngtHVuY8kCeKAogHIJc1yetCJE9qHOr06VQsrYEO9E="},{"name":"startup-3-e03adec7f599f7aa.js","integrity":"sha256-4Drex/WZ96pdVHjlujeBCQazus9dA793qPRBMr1Re/U="}];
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