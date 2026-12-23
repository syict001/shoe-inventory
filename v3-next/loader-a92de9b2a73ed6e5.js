"use strict";
 (function(){
 const assets=[{"name":"app-c6a158e776978ed5.css","hash":"c6a158e776978ed5be39ea7bbf217541d9857472ccd6ccd00f17e92b503e051a"},{"name":"app-f645ead105b6f020.js","hash":"f645ead105b6f020c88be0bdcf8691b052fca1821c285a59836d0603b5927623"},{"name":"auth-a2c02d765578846a.js","hash":"a2c02d765578846a28e59763a0cfea881690b2c2525ef73b985cc6564237badf"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-4e064dddeb510f60.js","hash":"4e064dddeb510f60cf2465cbfd0b852aadbc5516120b2b7cd04fc42725852a33"},{"name":"domain-2-12895d93e87f4912.js","hash":"12895d93e87f49128c3bb2652a0254a1f89b4b8bee0ce095654bfb0c3538dc79"},{"name":"pages-1-294c5128396e7ff0.js","hash":"294c5128396e7ff071a95bbb5af36b51bd9a071d3810d80882bdd3a0434f6e1f"},{"name":"pages-2-74470a44b81a23b8.js","hash":"74470a44b81a23b8a449a5f832b4dbd0e5ad7b526b7e1179106acd1c9252158a"},{"name":"pages-3-27514bca68b5ba11.js","hash":"27514bca68b5ba11eea30162eefd99d0da048a443ecccbcb90b7885c1726b7e3"},{"name":"pages-4-334698fc6a8830e0.js","hash":"334698fc6a8830e030fece4ff3a0996bae98ad296445d568bc65da1a33a3130e"},{"name":"pages-5-9e6c06cb7d7a01f3.js","hash":"9e6c06cb7d7a01f3eca923f8a5e8b63c151c205e0f6b090ff804b71e26f7315e"},{"name":"pages-6-16288434c698716e.js","hash":"16288434c698716ecb5c4e2796cc94df876832f60b14d8c2634638265968717d"},{"name":"settings-2cb0f89122e11b1e.js","hash":"2cb0f89122e11b1e28b0082e0de89eb5e83efbb6570c1725b53494456a95ee89"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-be4e8052ee226ed1.js","hash":"be4e8052ee226ed1c485176b4f26d02eaf22935d65cda9018a592c88c2488f6c"},{"name":"startup-1-2fd2ea060f03fb43.js","hash":"2fd2ea060f03fb43297b22cfdb0853386f2eb5b3f2fdb40ed5d4d469cb2ef789"},{"name":"startup-2-a49ee6bf6a1fa4ae.js","hash":"a49ee6bf6a1fa4ae8252b5d9d4cacae725474c5eae06c5e9577d593fa7a4fda2"},{"name":"startup-3-9370f7f453362bf1.js","hash":"9370f7f453362bf131f54501ea1b7846c58dbdbf9ff282f428b653a33a2dc6a7"},{"name":"startup-4-161fbf3e6af95c85.js","hash":"161fbf3e6af95c851c2b6e2591f3bd17df09c676181195fb327c95c876a95954"}], program=[{"name":"app-f645ead105b6f020.js","integrity":"sha256-9kXq0QW28CDIi+C9z4aRsFL8oYIcKFpZg20GA7WSdiM="},{"name":"auth-a2c02d765578846a.js","integrity":"sha256-osAtdlV4hGoo5ZdjoM/qiBaQssJSXvc7mFzGVkI3ut8="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-4e064dddeb510f60.js","integrity":"sha256-TgZN3etRD2DPJGXL/QuFKq28VRYSCyt80E/EJyWFKjM="},{"name":"domain-2-12895d93e87f4912.js","integrity":"sha256-Eoldk+h/SRKMO7JlKgJUofibS4vuDOCVZUv7DDU43Hk="},{"name":"pages-1-294c5128396e7ff0.js","integrity":"sha256-KUxRKDluf/BxqVu7WvNrUb2aBx04ENgIgr3ToENPbh8="},{"name":"pages-2-74470a44b81a23b8.js","integrity":"sha256-dEcKRLgaI7ikSaX4MrTb0OWte1JrfhF5EGrNHJJSFYo="},{"name":"pages-3-27514bca68b5ba11.js","integrity":"sha256-J1FLymi1uhHuowFi7v2Z0NoEikQ+zMvLkLeIXBcmt+M="},{"name":"pages-4-334698fc6a8830e0.js","integrity":"sha256-M0aY/GqIMOAw/s5P86CZa66YrSlkRdVovGXaGjOjEw4="},{"name":"pages-5-9e6c06cb7d7a01f3.js","integrity":"sha256-nmwGy316AfPsqSP4pei2PBUcIF4PawkP+AS3Hib3MV4="},{"name":"pages-6-16288434c698716e.js","integrity":"sha256-FiiENMaYcW7LXE4nlsyU34doMvYLFNjCY0Y4JllocX0="},{"name":"settings-2cb0f89122e11b1e.js","integrity":"sha256-LLD4kSLhGx4osAguDeieteg++7ZXDBcltTSURWqV7ok="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-be4e8052ee226ed1.js","integrity":"sha256-vk6AUu4ibtHEhRdrTybQLq8ik11lzakBilksiMJIj2w="},{"name":"startup-1-2fd2ea060f03fb43.js","integrity":"sha256-L9LqBg8D+0MpeyLP2whTOG8utbPy/bQO1dTUacsu94k="},{"name":"startup-2-a49ee6bf6a1fa4ae.js","integrity":"sha256-pJ7mv2ofpK6CUrXZ1MrK5yVHTF6uBsXpV31ZP6ek/aI="},{"name":"startup-3-9370f7f453362bf1.js","integrity":"sha256-k3D39FM2K/Ex9UUB6ht4RsWNvb+f8oL0KLZTozotxqc="},{"name":"startup-4-161fbf3e6af95c85.js","integrity":"sha256-Fh+/Pmr5XIUcK24lkfO9F98JxnYYEZX7MnyVyHapWVQ="}];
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