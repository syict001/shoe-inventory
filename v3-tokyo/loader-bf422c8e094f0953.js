"use strict";
 (function(){
 const assets=[{"name":"app-a37d04d295987bf7.css","hash":"a37d04d295987bf7fcf2b815fa6d7f7d117586cd46ed2af766bdc5e85f55c287"},{"name":"app-31713b63ef1bbb98.js","hash":"31713b63ef1bbb98c8b604e43e8337c3f8c4308f38fdc8790b50cbfe7fadd3a0"},{"name":"auth-4dc9d874553d83d5.js","hash":"4dc9d874553d83d5d71fbc096534c96fe80edd3a21533fb39cc1e083956d76cd"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-07f57d675f1bc815.js","hash":"07f57d675f1bc8154ecf9ce01cc20a03e947e5264dee5a1cd8e9efa3ca6957ed"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-99ec36ffff2d8581.js","hash":"99ec36ffff2d85811f10b91c18b6c46297ba17d41d956c19428f1a3853441b53"},{"name":"pages-2-c2920dcd86dd2526.js","hash":"c2920dcd86dd252602ae96028e3a293ce33cd9773bbdbe6590722938f73ea199"},{"name":"pages-3-d96293dca7a69146.js","hash":"d96293dca7a691467ef50d53383f46660163f7794c8d990788ec0f904d994ac6"},{"name":"pages-4-7f5a04c41355c4b9.js","hash":"7f5a04c41355c4b9620c740df5eb2b0ac1c6a6bf967a7e3f5874624e9c9011ae"},{"name":"pages-5-be5ed5da6641fc06.js","hash":"be5ed5da6641fc0637939761de9510726f15a575c66bd6f532435013f39c6aa5"},{"name":"pages-6-486b7b922e850862.js","hash":"486b7b922e850862ab8006403328656b68b33ee609ea1d0497739e6fb68937c8"},{"name":"settings-648e4787e381c49d.js","hash":"648e4787e381c49da0fdf788d1e9bfaa05c94774256ca0c995bc5a2cdd41c10f"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-a6a8424fedf2f968.js","hash":"a6a8424fedf2f968c2f573ccd6f0254b958dacdf6bd252a9ae12f2bca29307aa"},{"name":"startup-1-46783bfcc0dac898.js","hash":"46783bfcc0dac8985950c9222c0953c9bd274eef3e3823f5b91ea6e94885ba04"},{"name":"startup-2-306ec02d9c77bfc4.js","hash":"306ec02d9c77bfc43618869ab4b312cf99cb9712388fc8f802c86fb49273e078"},{"name":"startup-3-328905608869d441.js","hash":"328905608869d44162f866a7c68f697d6023e890e1130d2afe985c52a92945a6"},{"name":"startup-4-8def0d5fb04bd843.js","hash":"8def0d5fb04bd843db8288d88a4a8a3c8f6d57a02f1e441beef820ebba80c094"}], program=[{"name":"app-31713b63ef1bbb98.js","integrity":"sha256-MXE7Y+8bu5jItgTkPoM3w/jEMI84/ch5C1DL/n+t06A="},{"name":"auth-4dc9d874553d83d5.js","integrity":"sha256-TcnYdFU9g9XXH7wJZTTJb+gO3TohUz+znMHgg5Vtds0="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-07f57d675f1bc815.js","integrity":"sha256-B/V9Z18byBVOz5zgHMIKA+lH5SZN7loc2Onvo8ppV+0="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-99ec36ffff2d8581.js","integrity":"sha256-mew2//8thYEfELkcGLbEYpe6F9QdlWwZQo8aOFNEG1M="},{"name":"pages-2-c2920dcd86dd2526.js","integrity":"sha256-wpINzYbdJSYCrpYCjjopPOM82Xc7vb5lkHIpOPc+oZk="},{"name":"pages-3-d96293dca7a69146.js","integrity":"sha256-2WKT3KemkUZ+9Q1TOD9GZgFj93lMjZkHiOwPkE2ZSsY="},{"name":"pages-4-7f5a04c41355c4b9.js","integrity":"sha256-f1oExBNVxLliDHQN9esrCsHGpr+Wen4/WHRiTpyQEa4="},{"name":"pages-5-be5ed5da6641fc06.js","integrity":"sha256-vl7V2mZB/AY3k5dh3pUQcm8VpXXGa9b1MkNQE/OcaqU="},{"name":"pages-6-486b7b922e850862.js","integrity":"sha256-SGt7ki6FCGKrgAZAMyhla2izPuYJ6h0El3Oeb7aJN8g="},{"name":"settings-648e4787e381c49d.js","integrity":"sha256-ZI5Hh+OBxJ2g/feI0em/qgXJR3QlbKDJlbxaLN1BwQ8="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-a6a8424fedf2f968.js","integrity":"sha256-pqhCT+3y+WjC9XPM1vAlS5WNrN9r0lKprhLyvKKTB6o="},{"name":"startup-1-46783bfcc0dac898.js","integrity":"sha256-Rng7/MDayJhZUMkiLAlTyb0nTu8+OCP1uR6m6UiFugQ="},{"name":"startup-2-306ec02d9c77bfc4.js","integrity":"sha256-MG7ALZx3v8Q2GIaatLMSz5nLlxI4j8j4AshvtJJz4Hg="},{"name":"startup-3-328905608869d441.js","integrity":"sha256-MokFYIhp1EFi+Ganxo9pfWAj6JDhEw0q/phcUqkpRaY="},{"name":"startup-4-8def0d5fb04bd843.js","integrity":"sha256-je8NX7BL2EPbgojYikqKPI9tV6AvHkQb7vgg67qAwJQ="}];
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