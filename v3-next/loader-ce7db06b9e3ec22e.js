"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-ddfd9df8636db45c.js","hash":"ddfd9df8636db45c34a3bc8b553b42269c2106c1be2b049f4f2c9ed7e25c809b"},{"name":"auth-310b990a990e9169.js","hash":"310b990a990e9169e535741a6c6865b5bddef95fa51c1e1c385e318ffb9717e9"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-968feda58146909b.js","hash":"968feda58146909be693ea015f20c845f375494c0ffdf88e401e4736fed5bb5b"},{"name":"domain-2-ff9b4a1b1ff2fc75.js","hash":"ff9b4a1b1ff2fc753c92cac86087ff174285bffe029d44c130b607c2effdd0a2"},{"name":"pages-1-b71cca1f1a6139b7.js","hash":"b71cca1f1a6139b7a41662f193e76102eae00cdccbfe784986a28ba83e6a7c04"},{"name":"pages-2-74a1f7514af68987.js","hash":"74a1f7514af68987a464e4fa5ba22b43bb6ba0f27008c5f14ed4b9bd7690ae1b"},{"name":"pages-3-30a463f08399440c.js","hash":"30a463f08399440c15727d6d52f73bb877da7b8d8e258bf0b4f6cbdd8141a69a"},{"name":"pages-4-bd5436f92d52de06.js","hash":"bd5436f92d52de06b8c53388f43ca14f95b9c3194705c17418385113e3cbdda1"},{"name":"pages-5-a37e43723176e2e5.js","hash":"a37e43723176e2e57f8598b9288a149b082127ff1ca0861ee5573937b6b5f056"},{"name":"pages-6-244edc51ce82c86d.js","hash":"244edc51ce82c86d8f4d13e9ac54ab8a8a5b37427b65177d8d4e6317c455264f"},{"name":"settings-776e3d713c76bd14.js","hash":"776e3d713c76bd1485f86217ca00324647cc865625fe068d61a057864997c074"},{"name":"shared-5e1c67f863a68139.js","hash":"5e1c67f863a681394ba7b15762047441aa92f43553db21428a0cef12eb00216b"},{"name":"tickets-2c89b24500b87e0e.js","hash":"2c89b24500b87e0e4f3844db47524efc0c73dc70d74edfd4eb738487f657aa62"},{"name":"startup-1-0c28dbeb12dc371f.js","hash":"0c28dbeb12dc371ff218ae389eb9fc7dabde1c03f2ef345f143383ef0db7ad89"},{"name":"startup-2-531ce4079d947594.js","hash":"531ce4079d9475941a9fdcd19162d8caf76286afcf365ca159c98ea9b3d0c244"},{"name":"startup-3-e03adec7f599f7aa.js","hash":"e03adec7f599f7aa5d5478e5ba37810906b3bacf5d03bf77a8f44132bd517bf5"}], program=[{"name":"app-ddfd9df8636db45c.js","integrity":"sha256-3f2d+GNttFw0o7yLVTtCJpwhBsG+KwSfTyye1+JcgJs="},{"name":"auth-310b990a990e9169.js","integrity":"sha256-MQuZCpkOkWnlNXQabGhltb3e+V+lHB4cOF4xj/uXF+k="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-968feda58146909b.js","integrity":"sha256-lo/tpYFGkJvmk+oBXyDIRfN1SUwP/fiOQB5HNv7Vu1s="},{"name":"domain-2-ff9b4a1b1ff2fc75.js","integrity":"sha256-/5tKGx/y/HU8ksrIYIf/F0KFv/4CnUTBMLYHwu/90KI="},{"name":"pages-1-b71cca1f1a6139b7.js","integrity":"sha256-txzKHxphObekFmLxk+dhAurgDNzL/nhJhqKLqD5qfAQ="},{"name":"pages-2-74a1f7514af68987.js","integrity":"sha256-dKH3UUr2iYekZOT6W6IrQ7troPJwCMXxTtS5vXaQrhs="},{"name":"pages-3-30a463f08399440c.js","integrity":"sha256-MKRj8IOZRAwVcn1tUvc7uHfae42OJYvwtPbL3YFBppo="},{"name":"pages-4-bd5436f92d52de06.js","integrity":"sha256-vVQ2+S1S3ga4xTOI9DyhT5W5wxlHBcF0GDhRE+PL3aE="},{"name":"pages-5-a37e43723176e2e5.js","integrity":"sha256-o35DcjF24uV/hZi5KIoUmwghJ/8coIYe5Vc5N7a18FY="},{"name":"pages-6-244edc51ce82c86d.js","integrity":"sha256-JE7cUc6CyG2PTRPprFSriopbN0J7ZRd9jU5jF8RVJk8="},{"name":"settings-776e3d713c76bd14.js","integrity":"sha256-d249cTx2vRSF+GIXygAyRkfMhlYl/gaNYaBXhkmXwHQ="},{"name":"shared-5e1c67f863a68139.js","integrity":"sha256-Xhxn+GOmgTlLp7FXYgR0QaqS9DVT2yFCigzvEusAIWs="},{"name":"tickets-2c89b24500b87e0e.js","integrity":"sha256-LImyRQC4fg5POETbR1JO/Axz3HDXTt/U63OEh/ZXqmI="},{"name":"startup-1-0c28dbeb12dc371f.js","integrity":"sha256-DCjb6xLcNx/yGK44nrn8faveHAPy7zRfFDOD7w23rYk="},{"name":"startup-2-531ce4079d947594.js","integrity":"sha256-UxzkB52UdZQan9zRkWLYyvdihq/PNlyhWcmOqbPQwkQ="},{"name":"startup-3-e03adec7f599f7aa.js","integrity":"sha256-4Drex/WZ96pdVHjlujeBCQazus9dA793qPRBMr1Re/U="}];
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