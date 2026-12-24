"use strict";
 (function(){
 const assets=[{"name":"app-4b1ae66f002ff572.css","hash":"4b1ae66f002ff572a4dcfb10df95f7eacd72f4747d94972558ad759054092a95"},{"name":"app-39157f1da555d020.js","hash":"39157f1da555d02033e59e85c78b75fd2f652ebaa490e00d0d69910954c2ccf3"},{"name":"auth-a2c02d765578846a.js","hash":"a2c02d765578846a28e59763a0cfea881690b2c2525ef73b985cc6564237badf"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-a95ff7bc6a669677.js","hash":"a95ff7bc6a6696779e8d74cef6ee83cb2aee164497d7c37e72eb8e00f10ddeab"},{"name":"domain-2-7d742c1871c5bbe7.js","hash":"7d742c1871c5bbe776e9f473ce039038abca27bd94f3f445b03f5836db39bc26"},{"name":"pages-1-3e3c3b26c522f430.js","hash":"3e3c3b26c522f4303fc0778d44e5e5c10edf7e928283ca3e3f3fb6c07736b81a"},{"name":"pages-2-9dfb5ed2c2659e7e.js","hash":"9dfb5ed2c2659e7eaf5165439bf4b420efe874c653c05456c64ca2d31bc0fcca"},{"name":"pages-3-27514bca68b5ba11.js","hash":"27514bca68b5ba11eea30162eefd99d0da048a443ecccbcb90b7885c1726b7e3"},{"name":"pages-4-334698fc6a8830e0.js","hash":"334698fc6a8830e030fece4ff3a0996bae98ad296445d568bc65da1a33a3130e"},{"name":"pages-5-740fe1209545194a.js","hash":"740fe1209545194ad456825f6bf22b572c75dbb84611d1832a835d6fde175b34"},{"name":"pages-6-16288434c698716e.js","hash":"16288434c698716ecb5c4e2796cc94df876832f60b14d8c2634638265968717d"},{"name":"settings-2cb0f89122e11b1e.js","hash":"2cb0f89122e11b1e28b0082e0de89eb5e83efbb6570c1725b53494456a95ee89"},{"name":"shared-fb2250b8eb14823c.js","hash":"fb2250b8eb14823c63fc9f582a699080cb6a7b1b9db83c9f0beb149a7a2dd5fa"},{"name":"tickets-be4e8052ee226ed1.js","hash":"be4e8052ee226ed1c485176b4f26d02eaf22935d65cda9018a592c88c2488f6c"},{"name":"startup-1-d4d8331ff7a3e866.js","hash":"d4d8331ff7a3e866aca554e024c373e46bb7f2459c505109c2dd45cdf6768b01"},{"name":"startup-2-2fedfa13a71b0f03.js","hash":"2fedfa13a71b0f03987980833913bf76bd07ba70a3c594cdffe2132aaa7391d2"},{"name":"startup-3-3708779437b8f4ec.js","hash":"3708779437b8f4ecefe38c9c8579814870528c31db90f13a9aba298a2d7a49c1"},{"name":"startup-4-44717c272de1ac2e.js","hash":"44717c272de1ac2eb5fb3228f0c554c0fdaa67353821d3d11fc4915b0b4eceba"}], program=[{"name":"app-39157f1da555d020.js","integrity":"sha256-ORV/HaVV0CAz5Z6Fx4t1/S9lLrqkkOANDWmRCVTCzPM="},{"name":"auth-a2c02d765578846a.js","integrity":"sha256-osAtdlV4hGoo5ZdjoM/qiBaQssJSXvc7mFzGVkI3ut8="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-a95ff7bc6a669677.js","integrity":"sha256-qV/3vGpmlneejXTO9u6DyyruFkSX18N+cuuOAPEN3qs="},{"name":"domain-2-7d742c1871c5bbe7.js","integrity":"sha256-fXQsGHHFu+d26fRzzgOQOKvKJ72U8/RFsD9YNts5vCY="},{"name":"pages-1-3e3c3b26c522f430.js","integrity":"sha256-Pjw7JsUi9DA/wHeNROXlwQ7ffpKCg8o+Pz+2wHc2uBo="},{"name":"pages-2-9dfb5ed2c2659e7e.js","integrity":"sha256-nfte0sJlnn6vUWVDm/S0IO/odMZTwFRWxkyi0xvA/Mo="},{"name":"pages-3-27514bca68b5ba11.js","integrity":"sha256-J1FLymi1uhHuowFi7v2Z0NoEikQ+zMvLkLeIXBcmt+M="},{"name":"pages-4-334698fc6a8830e0.js","integrity":"sha256-M0aY/GqIMOAw/s5P86CZa66YrSlkRdVovGXaGjOjEw4="},{"name":"pages-5-740fe1209545194a.js","integrity":"sha256-dA/hIJVFGUrUVoJfa/IrVyx127hGEdGDKoNdb94XWzQ="},{"name":"pages-6-16288434c698716e.js","integrity":"sha256-FiiENMaYcW7LXE4nlsyU34doMvYLFNjCY0Y4JllocX0="},{"name":"settings-2cb0f89122e11b1e.js","integrity":"sha256-LLD4kSLhGx4osAguDeieteg++7ZXDBcltTSURWqV7ok="},{"name":"shared-fb2250b8eb14823c.js","integrity":"sha256-+yJQuOsUgjxj/J9YKmmQgMtqexuduDyfC+sUmnot1fo="},{"name":"tickets-be4e8052ee226ed1.js","integrity":"sha256-vk6AUu4ibtHEhRdrTybQLq8ik11lzakBilksiMJIj2w="},{"name":"startup-1-d4d8331ff7a3e866.js","integrity":"sha256-1NgzH/ej6GaspVTgJMNz5Gu38kWcUFEJwt1FzfZ2iwE="},{"name":"startup-2-2fedfa13a71b0f03.js","integrity":"sha256-L+36E6cbDwOYeYCDORO/dr0HunCjxZTN/+ITKqpzkdI="},{"name":"startup-3-3708779437b8f4ec.js","integrity":"sha256-Nwh3lDe49Ozv44ychXmBSHBSjDHbkPE6mropii16ScE="},{"name":"startup-4-44717c272de1ac2e.js","integrity":"sha256-RHF8Jy3hrC61+zIo8MVUwP2qZzU4IdPRH8SRWwtOzro="}];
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