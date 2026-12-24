"use strict";
 (function(){
 const assets=[{"name":"app-bc85123eb9cb9228.css","hash":"bc85123eb9cb9228b35f9b34859cbdd87972f184f7ed7fea337ad138ac884e74"},{"name":"app-acc32d34136ed498.js","hash":"acc32d34136ed498cb98e7e47270c1c67c815ee4bdbb39d3af4e121f4f122c8a"},{"name":"auth-a2c02d765578846a.js","hash":"a2c02d765578846a28e59763a0cfea881690b2c2525ef73b985cc6564237badf"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-6c42ddccea64a80a.js","hash":"6c42ddccea64a80a34d49453df9c2b9c5d38612a5542a708e2048f8361e7135f"},{"name":"domain-2-48e2c0883f18d63d.js","hash":"48e2c0883f18d63dc89a9aaab7cdc92c8f8479c71c7db0842c123762c57ed7cc"},{"name":"pages-1-3e3c3b26c522f430.js","hash":"3e3c3b26c522f4303fc0778d44e5e5c10edf7e928283ca3e3f3fb6c07736b81a"},{"name":"pages-2-d0419781f5c21166.js","hash":"d0419781f5c211664067973c39df3b8a546cfafbbadaedf6501b46f1c7233c58"},{"name":"pages-3-df2d720facbe2f58.js","hash":"df2d720facbe2f581ec7488f0b7d7b1a33582c53b4bbdbc8520bc81e4280e0f9"},{"name":"pages-4-f534aabdd0d32074.js","hash":"f534aabdd0d3207427287d8401c3ac8865cc6931a2bdb46d64161f0012515bb3"},{"name":"pages-5-c13dccbe9738d056.js","hash":"c13dccbe9738d056bc228204b3424929cc550b4e244b84c27c4c6c06f053c092"},{"name":"pages-6-dae18a4e78eb7002.js","hash":"dae18a4e78eb700274b3e7ed0c0b43ab9eeed251be90fe884ddae8819695b74c"},{"name":"settings-e9ba7e44d817686f.js","hash":"e9ba7e44d817686f816571308f04a93bb6faf9011bf02d71293872e639da1552"},{"name":"shared-fb2250b8eb14823c.js","hash":"fb2250b8eb14823c63fc9f582a699080cb6a7b1b9db83c9f0beb149a7a2dd5fa"},{"name":"tickets-be4e8052ee226ed1.js","hash":"be4e8052ee226ed1c485176b4f26d02eaf22935d65cda9018a592c88c2488f6c"},{"name":"startup-1-d2a31febc1379e4c.js","hash":"d2a31febc1379e4ca416a27500dd8a35bec03f34546a050eced9b6b3408fbdfe"},{"name":"startup-2-d51cbfccad1de857.js","hash":"d51cbfccad1de857fb96e071311c6002abdf670ea2946eeffa17c18894bd3879"},{"name":"startup-3-4a40b90dfe59a311.js","hash":"4a40b90dfe59a311d8818bbe2bf7a5cf6bc3984a8ae2b39f545a277b7435dc14"},{"name":"startup-4-44717c272de1ac2e.js","hash":"44717c272de1ac2eb5fb3228f0c554c0fdaa67353821d3d11fc4915b0b4eceba"}], program=[{"name":"app-acc32d34136ed498.js","integrity":"sha256-rMMtNBNu1JjLmOfkcnDBxnyBXuS9uznTr04SH08SLIo="},{"name":"auth-a2c02d765578846a.js","integrity":"sha256-osAtdlV4hGoo5ZdjoM/qiBaQssJSXvc7mFzGVkI3ut8="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-6c42ddccea64a80a.js","integrity":"sha256-bELdzOpkqAo01JRT35wrnF04YSpVQqcI4gSPg2HnE18="},{"name":"domain-2-48e2c0883f18d63d.js","integrity":"sha256-SOLAiD8Y1j3Impqqt83JLI+EecccfbCELBI3YsV+18w="},{"name":"pages-1-3e3c3b26c522f430.js","integrity":"sha256-Pjw7JsUi9DA/wHeNROXlwQ7ffpKCg8o+Pz+2wHc2uBo="},{"name":"pages-2-d0419781f5c21166.js","integrity":"sha256-0EGXgfXCEWZAZ5c8Od87ilRs+vu62u32UBtG8ccjPFg="},{"name":"pages-3-df2d720facbe2f58.js","integrity":"sha256-3y1yD6y+L1gex0iPC317GjNYLFO0u9vIUgvIHkKA4Pk="},{"name":"pages-4-f534aabdd0d32074.js","integrity":"sha256-9TSqvdDTIHQnKH2EAcOsiGXMaTGivbRtZBYfABJRW7M="},{"name":"pages-5-c13dccbe9738d056.js","integrity":"sha256-wT3Mvpc40Fa8IoIEs0JJKcxVC04kS4TCfExsBvBTwJI="},{"name":"pages-6-dae18a4e78eb7002.js","integrity":"sha256-2uGKTnjrcAJ0s+ftDAtDq57u0lG+kP6ITdrogZaVt0w="},{"name":"settings-e9ba7e44d817686f.js","integrity":"sha256-6bp+RNgXaG+BZXEwjwSpO7b6+QEb8C1xKThy5jnaFVI="},{"name":"shared-fb2250b8eb14823c.js","integrity":"sha256-+yJQuOsUgjxj/J9YKmmQgMtqexuduDyfC+sUmnot1fo="},{"name":"tickets-be4e8052ee226ed1.js","integrity":"sha256-vk6AUu4ibtHEhRdrTybQLq8ik11lzakBilksiMJIj2w="},{"name":"startup-1-d2a31febc1379e4c.js","integrity":"sha256-0qMf68E3nkykFqJ1AN2KNb7APzRUagUOztm2s0CPvf4="},{"name":"startup-2-d51cbfccad1de857.js","integrity":"sha256-1Ry/zK0d6Ff7luBxMRxgAqvfZw6ilG7v+hfBiJS9OHk="},{"name":"startup-3-4a40b90dfe59a311.js","integrity":"sha256-SkC5Df5ZoxHYgYu+K/elz2vDmEqK4rOfVFone3Q13BQ="},{"name":"startup-4-44717c272de1ac2e.js","integrity":"sha256-RHF8Jy3hrC61+zIo8MVUwP2qZzU4IdPRH8SRWwtOzro="}];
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