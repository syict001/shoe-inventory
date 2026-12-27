"use strict";
 (function(){
 const assets=[{"name":"app-be55d8f7303f184d.css","hash":"be55d8f7303f184d3230ed562bdf1971aed2e39ae8ff74adaec37d4356ed6937"},{"name":"app-2520262691665257.js","hash":"25202626916652570bde3fdfbfc7d015f10a08e431372f731bdcc7b4fcd15adc"},{"name":"auth-bcee3f8d76d20283.js","hash":"bcee3f8d76d20283add396452898033ddb7c0d98cd9e98ca2ba8656353559607"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-c5fef8563c9f0166.js","hash":"c5fef8563c9f01664f7061da555cae071b80c7a08772082e4e5261ed3f125854"},{"name":"domain-2-5b2b6869964f76a3.js","hash":"5b2b6869964f76a3279e56be00c65ef0cf7ff2262602f87b571702bc8192bcda"},{"name":"pages-1-b897cb9539a5ffee.js","hash":"b897cb9539a5ffeefacada4f439518eefce68bb9db53ad34e4eccf73478379b8"},{"name":"pages-2-2877b4547986dd94.js","hash":"2877b4547986dd943d2f157e5eef8143210a5bb78e4bf5018c6078146d7132de"},{"name":"pages-3-aa967f00047342f2.js","hash":"aa967f00047342f278ec0c33b7ed9f372d68ae245aee249bcb9d23cb6c6edc63"},{"name":"pages-4-c79ccf1e7017cbbb.js","hash":"c79ccf1e7017cbbb686079c40b0d69fc57f042b24ef1d19f9ce3132a3df7e30d"},{"name":"pages-5-78df1e59fb17899e.js","hash":"78df1e59fb17899e41092d9a4dbc21961629c196916594a5628be6716dcf1d55"},{"name":"pages-6-2050cd46a132937d.js","hash":"2050cd46a132937de208c2ad76e433d9296a7dd72f637b2259794728b5e0376a"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-38aa2ebc9d324e8d.js","hash":"38aa2ebc9d324e8dd3fd237747af03e8c8d01cf12a3b83a92b22c97bfa473480"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-03fe5170800e1bf3.js","hash":"03fe5170800e1bf32ff7cff46c0de1fe5d84a510df172821bfa835b7a1b5446f"},{"name":"startup-1-a257f5dc484218e7.js","hash":"a257f5dc484218e7590316ef073ba6a38be3b13753de0668e9e3cc0fed66804c"},{"name":"startup-2-785cf5bad71773b9.js","hash":"785cf5bad71773b94333b0986acca96ab6b39b5e73c354b8168f06ad46f13d06"},{"name":"startup-3-c3dea1598a7f3a7e.js","hash":"c3dea1598a7f3a7eccbcd9b723993780ccf2847afd0d4250ab79d912f75ed38d"},{"name":"startup-4-61951ae8669cebfd.js","hash":"61951ae8669cebfddd74c1c723671bf4c2c6329f6189d9b191f740bb62192b6d"}], program=[{"name":"app-2520262691665257.js","integrity":"sha256-JSAmJpFmUlcL3j/fv8fQFfEKCOQxNy9zG9zHtPzRWtw="},{"name":"auth-bcee3f8d76d20283.js","integrity":"sha256-vO4/jXbSAoOt05ZFKJgDPdt8DZjNnpjKK6hlY1NVlgc="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-c5fef8563c9f0166.js","integrity":"sha256-xf74VjyfAWZPcGHaVVyuBxuAx6CHcgguTlJh7T8SWFQ="},{"name":"domain-2-5b2b6869964f76a3.js","integrity":"sha256-WytoaZZPdqMnnla+AMZe8M9/8iYmAvh7VxcCvIGSvNo="},{"name":"pages-1-b897cb9539a5ffee.js","integrity":"sha256-uJfLlTml/+76ytpPQ5UY7vzmi7nbU6005OzPc0eDebg="},{"name":"pages-2-2877b4547986dd94.js","integrity":"sha256-KHe0VHmG3ZQ9LxV+Xu+BQyEKW7eOS/UBjGB4FG1xMt4="},{"name":"pages-3-aa967f00047342f2.js","integrity":"sha256-qpZ/AARzQvJ47Awzt+2fNy1oriRa7iSby50jy2xu3GM="},{"name":"pages-4-c79ccf1e7017cbbb.js","integrity":"sha256-x5zPHnAXy7toYHnECw1p/FfwQrJO8dGfnOMTKj334w0="},{"name":"pages-5-78df1e59fb17899e.js","integrity":"sha256-eN8eWfsXiZ5BCS2aTbwhlhYpwZaRZZSlYovmcW3PHVU="},{"name":"pages-6-2050cd46a132937d.js","integrity":"sha256-IFDNRqEyk33iCMKtduQz2SlqfdcvY3siWXlHKLXgN2o="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-38aa2ebc9d324e8d.js","integrity":"sha256-OKouvJ0yTo3T/SN3R68D6MjQHPEqO4OpKyLJe/pHNIA="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-03fe5170800e1bf3.js","integrity":"sha256-A/5RcIAOG/Mv98/0bA3h/l2EpRDfFyghv6g1t6G1RG8="},{"name":"startup-1-a257f5dc484218e7.js","integrity":"sha256-olf13EhCGOdZAxbvBzumo4vjsTdT3gZo6ePMD+1mgEw="},{"name":"startup-2-785cf5bad71773b9.js","integrity":"sha256-eFz1utcXc7lDM7CYasyparazm15zw1S4Fo8GrUbxPQY="},{"name":"startup-3-c3dea1598a7f3a7e.js","integrity":"sha256-w96hWYp/On7MvNm3I5k3gMzyhHr9DUJQq3nZEvde040="},{"name":"startup-4-61951ae8669cebfd.js","integrity":"sha256-YZUa6Gac6/3ddMHHI2cb9MLGMp9hidmxkfdAu2IZK20="}];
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