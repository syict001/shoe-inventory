"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-bdfc7c0814bf9d18.js","hash":"bdfc7c0814bf9d18e392b3138c71d1190f3b565e4e0fe83b56e1469266d9218e"},{"name":"auth-430626bdc56da2d4.js","hash":"430626bdc56da2d40d25bbeb44d71fe3018ed4478b4d833f2eceec383b39d018"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-102addb9350bb176.js","hash":"102addb9350bb1764ed412cec45e2b43b826b06657f1e2bfe2a548eb4e1b1347"},{"name":"domain-2-b704c65e75f66aa5.js","hash":"b704c65e75f66aa5cbae5c8c9b0c2c6b578298594ac05794f7f38b02970d1668"},{"name":"pages-1-ac2238de2a4691c5.js","hash":"ac2238de2a4691c5d37b6cf27d4d68e1ccc4af8d587eb18f890ac1c00954363e"},{"name":"pages-2-4c8c35f3e83d79dd.js","hash":"4c8c35f3e83d79dd426bef6dd17af38edbc11d8398d79457f9febfedfe5ec889"},{"name":"pages-3-cfa727c9df4bf0fc.js","hash":"cfa727c9df4bf0fc04f1f2f357569d56ce0a2b2936399e18086edab851fdbedf"},{"name":"pages-4-97753d20ea7ad472.js","hash":"97753d20ea7ad4727fbf325ab86cd5b36a13193c838bef69cb65c1f3f56286a9"},{"name":"pages-5-dc6116e8e2a139b3.js","hash":"dc6116e8e2a139b39dbeef2f1bb0116d6fa10f776283ea7c7238ae529fffe6d7"},{"name":"pages-6-244edc51ce82c86d.js","hash":"244edc51ce82c86d8f4d13e9ac54ab8a8a5b37427b65177d8d4e6317c455264f"},{"name":"settings-3a76e3468010cdff.js","hash":"3a76e3468010cdff1e26e6e096e10f960fab16781bd9d251175c18a5afe8f79b"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-7015bf50880192a1.js","hash":"7015bf50880192a13c59b1f00809050b02ce4754e8b11272914ae1f473fea450"},{"name":"startup-1-2c4cb92420001b5b.js","hash":"2c4cb92420001b5bef5374add24ef267906409e560ace7ab839852d23f54d284"},{"name":"startup-2-e31b0476e665b8e4.js","hash":"e31b0476e665b8e45b39092df86e021af4c70b302e1db1fe583f393e0f9c1aa1"},{"name":"startup-3-cc430bddbe1f1545.js","hash":"cc430bddbe1f1545de207fc7882a1e6d285c6d061414cf8bc570966333f0f2c3"}], program=[{"name":"app-bdfc7c0814bf9d18.js","integrity":"sha256-vfx8CBS/nRjjkrMTjHHRGQ87Vl5OD+g7VuFGkmbZIY4="},{"name":"auth-430626bdc56da2d4.js","integrity":"sha256-QwYmvcVtotQNJbvrRNcf4wGO1EeLTYM/Ls7sODs50Bg="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-102addb9350bb176.js","integrity":"sha256-ECrduTULsXZO1BLOxF4rQ7gmsGZX8eK/4qVI604bE0c="},{"name":"domain-2-b704c65e75f66aa5.js","integrity":"sha256-twTGXnX2aqXLrlyMmwwsa1eCmFlKwFeU9/OLApcNFmg="},{"name":"pages-1-ac2238de2a4691c5.js","integrity":"sha256-rCI43ipGkcXTe2zyfU1o4czEr41YfrGPiQrBwAlUNj4="},{"name":"pages-2-4c8c35f3e83d79dd.js","integrity":"sha256-TIw18+g9ed1Ca+9t0XrzjtvBHYOY15RX+f6/7f5eyIk="},{"name":"pages-3-cfa727c9df4bf0fc.js","integrity":"sha256-z6cnyd9L8PwE8fLzV1adVs4KKyk2OZ4YCG7auFH9vt8="},{"name":"pages-4-97753d20ea7ad472.js","integrity":"sha256-l3U9IOp61HJ/vzJauGzVs2oTGTyDi+9py2XB8/Vihqk="},{"name":"pages-5-dc6116e8e2a139b3.js","integrity":"sha256-3GEW6OKhObOdvu8vG7ARbW+hD3dig+p8cjiuUp//5tc="},{"name":"pages-6-244edc51ce82c86d.js","integrity":"sha256-JE7cUc6CyG2PTRPprFSriopbN0J7ZRd9jU5jF8RVJk8="},{"name":"settings-3a76e3468010cdff.js","integrity":"sha256-OnbjRoAQzf8eJubgluEPlg+rFngb2dJRF1wYpa/o95s="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-7015bf50880192a1.js","integrity":"sha256-cBW/UIgBkqE8WbHwCAkFCwLOR1TosRJykUrh9HP+pFA="},{"name":"startup-1-2c4cb92420001b5b.js","integrity":"sha256-LEy5JCAAG1vvU3St0k7yZ5BkCeVgrOerg5hS0j9U0oQ="},{"name":"startup-2-e31b0476e665b8e4.js","integrity":"sha256-4xsEduZluORbOQkt+G4CGvTHCzAuHbH+WD85Pg+cGqE="},{"name":"startup-3-cc430bddbe1f1545.js","integrity":"sha256-zEML3b4fFUXeIH/HiCoebShcbQYUFM+LxXCWYzPw8sM="}];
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