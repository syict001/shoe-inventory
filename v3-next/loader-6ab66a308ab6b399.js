"use strict";
 (function(){
 const assets=[{"name":"app-a37d04d295987bf7.css","hash":"a37d04d295987bf7fcf2b815fa6d7f7d117586cd46ed2af766bdc5e85f55c287"},{"name":"app-a57f55e29efe6613.js","hash":"a57f55e29efe6613ae746eb53aa5a669a29d73732cffc002e9780869eb6a09bc"},{"name":"auth-b38e21d987722230.js","hash":"b38e21d9877222300c644bede19ab3477d11616ef47a571d3b34e36d46e1ecb1"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-e57d7104cb96df7c.js","hash":"e57d7104cb96df7cc04e0d06a077ad765de051f23156a8a0d153590554729d32"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-99ec36ffff2d8581.js","hash":"99ec36ffff2d85811f10b91c18b6c46297ba17d41d956c19428f1a3853441b53"},{"name":"pages-2-253006d46571b63d.js","hash":"253006d46571b63d08ae554c273e86175dbadb8a632058ac4c283ccae9633771"},{"name":"pages-3-21bd0adb5fdb2d57.js","hash":"21bd0adb5fdb2d57164fb9e836cc1b395cc501b8608d9d2d09d38a916bc5db83"},{"name":"pages-4-514d82a119c5da04.js","hash":"514d82a119c5da04cab8ad2209a83fb5fc623ebd54501e0780a57797f760dc47"},{"name":"pages-5-a0d7a05ddfa227de.js","hash":"a0d7a05ddfa227debea70ff9f4e93d1d5e1e26f1d3eb780c0a4ab9dea2beac5b"},{"name":"pages-6-f8b82307388b7582.js","hash":"f8b82307388b758232460e9adcce98e352801146a229defec4a0d23409c67e87"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-b772ae3cc38187e4.js","hash":"b772ae3cc38187e4e2ff00313d02abaeee7b1bfead7f119c487664fc95315c43"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-a6a8424fedf2f968.js","hash":"a6a8424fedf2f968c2f573ccd6f0254b958dacdf6bd252a9ae12f2bca29307aa"},{"name":"startup-1-46783bfcc0dac898.js","hash":"46783bfcc0dac8985950c9222c0953c9bd274eef3e3823f5b91ea6e94885ba04"},{"name":"startup-2-db6542de69d37773.js","hash":"db6542de69d37773311fe844550a30f32e656d1746b26f7a5c4348194997862f"},{"name":"startup-3-3545f3e2ac780f56.js","hash":"3545f3e2ac780f56cb7dfb12a975bb1e2ce1f230334eae736a3e259ef0433e3f"},{"name":"startup-4-cef2045c19a60027.js","hash":"cef2045c19a6002781e6f7f5943b5e11eb2f78ce36985cdd96711ea981d139c7"}], program=[{"name":"app-a57f55e29efe6613.js","integrity":"sha256-pX9V4p7+ZhOudG61OqWmaaKdc3Ms/8AC6XgIaetqCbw="},{"name":"auth-b38e21d987722230.js","integrity":"sha256-s44h2YdyIjAMZEvt4ZqzR30RYW70elcdOzTjbUbh7LE="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-e57d7104cb96df7c.js","integrity":"sha256-5X1xBMuW33zATg0GoHetdl3gUfIxVqig0VNZBVRynTI="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-99ec36ffff2d8581.js","integrity":"sha256-mew2//8thYEfELkcGLbEYpe6F9QdlWwZQo8aOFNEG1M="},{"name":"pages-2-253006d46571b63d.js","integrity":"sha256-JTAG1GVxtj0IrlVMJz6GF12624pjIFisTCg8yuljN3E="},{"name":"pages-3-21bd0adb5fdb2d57.js","integrity":"sha256-Ib0K21/bLVcWT7noNswbOVzFAbhgjZ0tCdOKkWvF24M="},{"name":"pages-4-514d82a119c5da04.js","integrity":"sha256-UU2CoRnF2gTKuK0iCag/tfxiPr1UUB4HgKV3l/dg3Ec="},{"name":"pages-5-a0d7a05ddfa227de.js","integrity":"sha256-oNegXd+iJ96+pw/59Ok9HV4eJvHT63gMCkq53qK+rFs="},{"name":"pages-6-f8b82307388b7582.js","integrity":"sha256-+LgjBziLdYIyRg6a3M6Y41KAEUaiKd7+xKDSNAnGfoc="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-b772ae3cc38187e4.js","integrity":"sha256-t3KuPMOBh+Ti/wAxPQKrru57G/6tfxGcSHZk/JUxXEM="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-a6a8424fedf2f968.js","integrity":"sha256-pqhCT+3y+WjC9XPM1vAlS5WNrN9r0lKprhLyvKKTB6o="},{"name":"startup-1-46783bfcc0dac898.js","integrity":"sha256-Rng7/MDayJhZUMkiLAlTyb0nTu8+OCP1uR6m6UiFugQ="},{"name":"startup-2-db6542de69d37773.js","integrity":"sha256-22VC3mnTd3MxH+hEVQow8y5lbRdGsm96XENIGUmXhi8="},{"name":"startup-3-3545f3e2ac780f56.js","integrity":"sha256-NUXz4qx4D1bLffsSqXW7Hizh8jAzTq5zaj4lnvBDPj8="},{"name":"startup-4-cef2045c19a60027.js","integrity":"sha256-zvIEXBmmACeB5vf1lDteEesveM42mFzdlnEeqYHROcc="}];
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