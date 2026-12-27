"use strict";
 (function(){
 const assets=[{"name":"app-7f04bd84e1f4280e.css","hash":"7f04bd84e1f4280e6363b8d641683c95e57d18f7a0e32f7b5883ab013a429faf"},{"name":"app-b355d7e484ffe547.js","hash":"b355d7e484ffe547515c2b8df31a1cc70e2f3c9efe750b0d191b25a34872fe9e"},{"name":"auth-354bbea9e56e54a3.js","hash":"354bbea9e56e54a3c7f87a1225342ee71799a4622e07465db3099862bf392aa3"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-7361a9c3dbc45361.js","hash":"7361a9c3dbc45361534e4f2a8bd13ab38c9a97271bc491edfbeec7dc1f3e71f2"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-281f62bd63391e90.js","hash":"281f62bd63391e90dcda99f4afc7a9ed9738f67135e247767d0b6e4500ebceba"},{"name":"pages-2-e5d2f67ae57b382a.js","hash":"e5d2f67ae57b382a80ba536081b1fa009d2bc41b5748963c3bb87a241c4aad3f"},{"name":"pages-3-205e1f2428a1a35c.js","hash":"205e1f2428a1a35c95c694320bd16f9eaa0d084bda55944ea5ed6c25fac5fba5"},{"name":"pages-4-8417ac1f3a74b57b.js","hash":"8417ac1f3a74b57b7702255234874ef9a95b8bf683b214ad4f877aaf8ee258b3"},{"name":"pages-5-0c4da5f567671535.js","hash":"0c4da5f5676715353de3631dc7897c858a95a72261276f327b66f75ccf24ec25"},{"name":"pages-6-de9cf07ef0fb94ea.js","hash":"de9cf07ef0fb94ea65d29173c6d071c9ac637fc9c18e7b4bc92579081f6174d9"},{"name":"settings-abb23052b3091612.js","hash":"abb23052b309161234046497607057f4413cfc978b1fb2f0636dad6f863b7d3e"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-1-5ed87168a106b11c.js","hash":"5ed87168a106b11c0df23286fcb7d6c8d03791e22364098d4fdc7c30224c055e"},{"name":"tickets-2-2a7f4fd8c88b2523.js","hash":"2a7f4fd8c88b25237ea873d183a3530b411f4ef1b1973155280dd77254cae1fa"},{"name":"startup-1-bd5519f353ac0488.js","hash":"bd5519f353ac048804cd7ea7f298f50858e1ca1213224ef7e867d9fc49a2a0b1"},{"name":"startup-2-5be1362cf4a70c08.js","hash":"5be1362cf4a70c08dd20778fadd3d1a42c3df7404ef333d71e7a5c645f498f4c"},{"name":"startup-3-fe4532301ff1be2c.js","hash":"fe4532301ff1be2c1a64eee0a6e11ed41aaaba32e5a0580d31ab290ff75249d6"},{"name":"startup-4-8aa37c65e2a616ca.js","hash":"8aa37c65e2a616ca3f4a73ec81891cc1826a048da48ce81db8eb353d11e025e5"}], program=[{"name":"app-b355d7e484ffe547.js","integrity":"sha256-s1XX5IT/5UdRXCuN8xocxw4vPJ7+dQsNGRslo0hy/p4="},{"name":"auth-354bbea9e56e54a3.js","integrity":"sha256-NUu+qeVuVKPH+HoSJTQu5xeZpGIuB0ZdswmYYr85KqM="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-7361a9c3dbc45361.js","integrity":"sha256-c2Gpw9vEU2FTTk8qi9E6s4yalycbxJHt++7H3B8+cfI="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-281f62bd63391e90.js","integrity":"sha256-KB9ivWM5HpDc2pn0r8ep7Zc49nE14kd2fQtuRQDrzro="},{"name":"pages-2-e5d2f67ae57b382a.js","integrity":"sha256-5dL2euV7OCqAulNggbH6AJ0rxBtXSJY8O7h6JBxKrT8="},{"name":"pages-3-205e1f2428a1a35c.js","integrity":"sha256-IF4fJCiho1yVxpQyC9FvnqoNCEvaVZROpe1sJfrF+6U="},{"name":"pages-4-8417ac1f3a74b57b.js","integrity":"sha256-hBesHzp0tXt3AiVSNIdO+albi/aDshStT4d6r47iWLM="},{"name":"pages-5-0c4da5f567671535.js","integrity":"sha256-DE2l9WdnFTU942Mdx4l8hYqVpyJhJ28ye2b3XM8k7CU="},{"name":"pages-6-de9cf07ef0fb94ea.js","integrity":"sha256-3pzwfvD7lOpl0pFzxtBxyaxjf8nBjntLySV5CB9hdNk="},{"name":"settings-abb23052b3091612.js","integrity":"sha256-q7IwUrMJFhI0BGSXYHBX9EE8/JeLH7LwY22tb4Y7fT4="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-1-5ed87168a106b11c.js","integrity":"sha256-XthxaKEGsRwN8jKG/LfWyNA3keIjZAmNT9x8MCJMBV4="},{"name":"tickets-2-2a7f4fd8c88b2523.js","integrity":"sha256-Kn9P2MiLJSN+qHPRg6NTC0EfTvGxlzFVKA3XclTK4fo="},{"name":"startup-1-bd5519f353ac0488.js","integrity":"sha256-vVUZ81OsBIgEzX6n8pj1CFjhyhITIk736GfZ/EmioLE="},{"name":"startup-2-5be1362cf4a70c08.js","integrity":"sha256-W+E2LPSnDAjdIHePrdPRpCw990BO8zPXHnpcZF9Jj0w="},{"name":"startup-3-fe4532301ff1be2c.js","integrity":"sha256-/kUyMB/xviwaZO7gpuEe1BqqujLloFgNMaspD/dSSdY="},{"name":"startup-4-8aa37c65e2a616ca.js","integrity":"sha256-iqN8ZeKmFso/SnPsgYkcwYJqBI2kjOgduOs1PRHgJeU="}];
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