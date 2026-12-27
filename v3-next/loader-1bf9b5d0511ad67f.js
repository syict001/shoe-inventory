"use strict";
 (function(){
 const assets=[{"name":"app-2e7cb2e38dae680c.css","hash":"2e7cb2e38dae680c38e8e98fae76baffb212d443e33d75d1903c645adc21c3f4"},{"name":"app-2520262691665257.js","hash":"25202626916652570bde3fdfbfc7d015f10a08e431372f731bdcc7b4fcd15adc"},{"name":"auth-bcee3f8d76d20283.js","hash":"bcee3f8d76d20283add396452898033ddb7c0d98cd9e98ca2ba8656353559607"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-c5fef8563c9f0166.js","hash":"c5fef8563c9f01664f7061da555cae071b80c7a08772082e4e5261ed3f125854"},{"name":"domain-2-447e3a9ab33187c2.js","hash":"447e3a9ab33187c27c6f19a1976a2be2ec6a6920ec71268528f966f93c2be830"},{"name":"pages-1-281f62bd63391e90.js","hash":"281f62bd63391e90dcda99f4afc7a9ed9738f67135e247767d0b6e4500ebceba"},{"name":"pages-2-859f965185b05677.js","hash":"859f965185b056778885d9f826b3419d094f76863e6ce19155e232e19845e895"},{"name":"pages-3-973ec5f4d8ba82a1.js","hash":"973ec5f4d8ba82a1afca9eeedd97244e4b71ccc28ca4d2cbe200956477ded5fe"},{"name":"pages-4-4f62d28359d89a56.js","hash":"4f62d28359d89a56df4ebf3f1589f83ef1c0d935adb133e97266573527865031"},{"name":"pages-5-78df1e59fb17899e.js","hash":"78df1e59fb17899e41092d9a4dbc21961629c196916594a5628be6716dcf1d55"},{"name":"pages-6-c65c976b62157a21.js","hash":"c65c976b62157a219317dd1f3b74bc625652a6c43f1dfc214032919b08c79c44"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-246208faa8efb716.js","hash":"246208faa8efb716b241153b78a740fd70322a92b73a0398040ffcf8b4263ebe"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-dc998c5a9177c5c1.js","hash":"dc998c5a9177c5c118e1e329cf94c639a66ce7520844b1172af3f2559b2d0390"},{"name":"startup-1-70f2d4531b2895af.js","hash":"70f2d4531b2895af8f057dfd0ca74d4949f8d9f4d5f977840edbadd8e654f42e"},{"name":"startup-2-785cf5bad71773b9.js","hash":"785cf5bad71773b94333b0986acca96ab6b39b5e73c354b8168f06ad46f13d06"},{"name":"startup-3-16c85b6cb6946406.js","hash":"16c85b6cb69464067496d2a538ea4a06f8af44aa5670912fb7d987ac66409818"},{"name":"startup-4-61951ae8669cebfd.js","hash":"61951ae8669cebfddd74c1c723671bf4c2c6329f6189d9b191f740bb62192b6d"}], program=[{"name":"app-2520262691665257.js","integrity":"sha256-JSAmJpFmUlcL3j/fv8fQFfEKCOQxNy9zG9zHtPzRWtw="},{"name":"auth-bcee3f8d76d20283.js","integrity":"sha256-vO4/jXbSAoOt05ZFKJgDPdt8DZjNnpjKK6hlY1NVlgc="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-c5fef8563c9f0166.js","integrity":"sha256-xf74VjyfAWZPcGHaVVyuBxuAx6CHcgguTlJh7T8SWFQ="},{"name":"domain-2-447e3a9ab33187c2.js","integrity":"sha256-RH46mrMxh8J8bxmhl2or4uxqaSDscSaFKPlm+Twr6DA="},{"name":"pages-1-281f62bd63391e90.js","integrity":"sha256-KB9ivWM5HpDc2pn0r8ep7Zc49nE14kd2fQtuRQDrzro="},{"name":"pages-2-859f965185b05677.js","integrity":"sha256-hZ+WUYWwVneIhdn4JrNBnQlPdoY+bOGRVeIy4ZhF6JU="},{"name":"pages-3-973ec5f4d8ba82a1.js","integrity":"sha256-lz7F9Ni6gqGvyp7u3ZckTktxzMKMpNLL4gCVZHfe1f4="},{"name":"pages-4-4f62d28359d89a56.js","integrity":"sha256-T2LSg1nYmlbfTr8/FYn4PvHA2TWtsTPpcmZXNSeGUDE="},{"name":"pages-5-78df1e59fb17899e.js","integrity":"sha256-eN8eWfsXiZ5BCS2aTbwhlhYpwZaRZZSlYovmcW3PHVU="},{"name":"pages-6-c65c976b62157a21.js","integrity":"sha256-xlyXa2IVeiGTF90fO3S8YlZSpsQ/HfwhQDKRmwjHnEQ="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-246208faa8efb716.js","integrity":"sha256-JGII+qjvtxayQRU7eKdA/XAyKpK3OgOYBA/8+LQmPr4="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-dc998c5a9177c5c1.js","integrity":"sha256-3JmMWpF3xcEY4eMpz5TGOaZs51IIRLEXKvPyVZstA5A="},{"name":"startup-1-70f2d4531b2895af.js","integrity":"sha256-cPLUUxsola+PBX39DKdNSUn42fTV+XeEDtut2OZU9C4="},{"name":"startup-2-785cf5bad71773b9.js","integrity":"sha256-eFz1utcXc7lDM7CYasyparazm15zw1S4Fo8GrUbxPQY="},{"name":"startup-3-16c85b6cb6946406.js","integrity":"sha256-FshbbLaUZAZ0ltKlOOpKBvivRKpWcJEvt9mHrGZAmBg="},{"name":"startup-4-61951ae8669cebfd.js","integrity":"sha256-YZUa6Gac6/3ddMHHI2cb9MLGMp9hidmxkfdAu2IZK20="}];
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