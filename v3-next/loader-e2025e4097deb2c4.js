"use strict";
 (function(){
 const assets=[{"name":"app-0cfa35c9715e6a91.css","hash":"0cfa35c9715e6a91fa525833de36959133ac513e5935997ad4da4718fb83e5de"},{"name":"app-788a15065cd95d96.js","hash":"788a15065cd95d968d7ba8133a50eb8ca2554d2457cf9b7f8a26b24093f56a71"},{"name":"auth-65dd6550e5b91d3f.js","hash":"65dd6550e5b91d3f3a88c17e7014b4f7ee652c89048147e20bdc2b374dff6b9b"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-145ae2eba6edca17.js","hash":"145ae2eba6edca17fc8fd01aa4a28097cac43b0bcd0b402cb016a4cbe0a2f141"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-30dea23e8714a866.js","hash":"30dea23e8714a86650a2e90f0ac6b2589508894afb2db0bdafaefe3b627f1c8f"},{"name":"pages-2-8a6868de1db70f22.js","hash":"8a6868de1db70f229435cedcde65e411f2e277c2ca905555277d49fb76482403"},{"name":"pages-3-bb2f3d897d7d090f.js","hash":"bb2f3d897d7d090f63a67ff414099a502766e25cb3cfc89ebf73a58f413ced70"},{"name":"pages-4-d7a9378b7d0145da.js","hash":"d7a9378b7d0145da753a8663d31680e0f39d626b055c0f10d628e56845d4a2bb"},{"name":"pages-5-6b4c0997592d654e.js","hash":"6b4c0997592d654e4af868ff5545888c248ef7441bf7568d39c75963f62083de"},{"name":"pages-6-85b73bca3f6035a7.js","hash":"85b73bca3f6035a795065e930f9faaf96050e6e438a14d43793e65895abcd031"},{"name":"pages-7-1c950235c6293276.js","hash":"1c950235c629327628606888f13890690be59a085c5dfd691d08405db4bc3db3"},{"name":"settings-2af25d27d911eb31.js","hash":"2af25d27d911eb31fcb0ff3e6173bf7ddb529787d4d21999761ae59d5dd6f36a"},{"name":"shared-a30423ad00c03cac.js","hash":"a30423ad00c03cac74471202b6189d4780e48348b20fca4017d6adb2ac2f1777"},{"name":"tickets-669e883e1bd3842e.js","hash":"669e883e1bd3842e07bc4c6671df414026418fbbd07315600abc9cba2c617cbb"},{"name":"startup-1-970b2a01222812f3.js","hash":"970b2a01222812f3aa5d31f0fa33bf04b0fec91d5df780e5c6f7e8ee2c409b7d"},{"name":"startup-2-7f8353b7ec1a4065.js","hash":"7f8353b7ec1a40651a4f28642e3201aa98ebd302dd0e7e20a20d02c26db415dd"},{"name":"startup-3-0ae183477d2d8ed2.js","hash":"0ae183477d2d8ed22fd70c9d1864e1525c92d608cff5e20b2ec43821351765fe"},{"name":"startup-4-fc67c8942a67c51d.js","hash":"fc67c8942a67c51d1f2b60d9bef80277247b9a2bea4530f1a26a0eac995fc3bd"}], program=[{"name":"app-788a15065cd95d96.js","integrity":"sha256-eIoVBlzZXZaNe6gTOlDrjKJVTSRXz5t/iiayQJP1anE="},{"name":"auth-65dd6550e5b91d3f.js","integrity":"sha256-Zd1lUOW5HT86iMF+cBS09+5lLIkEgUfiC9wrN03/a5s="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-145ae2eba6edca17.js","integrity":"sha256-FFri66btyhf8j9AapKKAl8rEOwvNC0AssBaky+Ci8UE="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-30dea23e8714a866.js","integrity":"sha256-MN6iPocUqGZQoukPCsayWJUIiUr7LbC9r67+O2J/HI8="},{"name":"pages-2-8a6868de1db70f22.js","integrity":"sha256-imho3h23DyKUNc7c3mXkEfLid8LKkFVVJ31J+3ZIJAM="},{"name":"pages-3-bb2f3d897d7d090f.js","integrity":"sha256-uy89iX19CQ9jpn/0FAmaUCdm4lyzz8iev3Olj0E87XA="},{"name":"pages-4-d7a9378b7d0145da.js","integrity":"sha256-16k3i30BRdp1OoZj0xaA4POdYmsFXA8Q1ijlaEXUors="},{"name":"pages-5-6b4c0997592d654e.js","integrity":"sha256-a0wJl1ktZU5K+Gj/VUWIjCSO90Qb91aNOcdZY/Ygg94="},{"name":"pages-6-85b73bca3f6035a7.js","integrity":"sha256-hbc7yj9gNaeVBl6TD5+q+WBQ5uQ4oU1DeT5liVq80DE="},{"name":"pages-7-1c950235c6293276.js","integrity":"sha256-HJUCNcYpMnYoYGiI8TiQaQvlmghcXf1pHQhAXbS8PbM="},{"name":"settings-2af25d27d911eb31.js","integrity":"sha256-KvJdJ9kR6zH8sP8+YXO/fdtSl4fU0hmZdhrlnV3W82o="},{"name":"shared-a30423ad00c03cac.js","integrity":"sha256-owQjrQDAPKx0RxICthidR4Dkg0iyD8pAF9atsqwvF3c="},{"name":"tickets-669e883e1bd3842e.js","integrity":"sha256-Zp6IPhvThC4HvExmcd9BQCZBj7vQcxVgCrycuixhfLs="},{"name":"startup-1-970b2a01222812f3.js","integrity":"sha256-lwsqASIoEvOqXTHw+jO/BLD+yR1d94Dlxvfo7ixAm30="},{"name":"startup-2-7f8353b7ec1a4065.js","integrity":"sha256-f4NTt+waQGUaTyhkLjIBqpjr0wLdDn4gog0Cwm20Fd0="},{"name":"startup-3-0ae183477d2d8ed2.js","integrity":"sha256-CuGDR30tjtIv1wydGGThUlyS1gjP9eILLsQ4ITUXZf4="},{"name":"startup-4-fc67c8942a67c51d.js","integrity":"sha256-/GfIlCpnxR0fK2DZvvgCdyR7mivqRTDxomoOrJlfw70="}];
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