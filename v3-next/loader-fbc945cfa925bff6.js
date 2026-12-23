"use strict";
 (function(){
 const assets=[{"name":"app-92fd4d15aac5b51c.css","hash":"92fd4d15aac5b51c46489a15806c31fcca19ce92d0d7d6ea4de5b8f9e3ab5e2a"},{"name":"app-f645ead105b6f020.js","hash":"f645ead105b6f020c88be0bdcf8691b052fca1821c285a59836d0603b5927623"},{"name":"auth-a2c02d765578846a.js","hash":"a2c02d765578846a28e59763a0cfea881690b2c2525ef73b985cc6564237badf"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-21e3119831d26e9f.js","hash":"21e3119831d26e9f59e9ec52028b738bbb3a4c4d37a0c2125fa4de64ae2be736"},{"name":"domain-2-12895d93e87f4912.js","hash":"12895d93e87f49128c3bb2652a0254a1f89b4b8bee0ce095654bfb0c3538dc79"},{"name":"pages-1-870a833e8cf78f92.js","hash":"870a833e8cf78f92a95b61a8b20bb1b8962ea68b076b1724b1dc4cbc52fd87a5"},{"name":"pages-2-30883017807c6627.js","hash":"30883017807c66272760e5b8fe8b75e190122eb66e8582371c9c4dfd2d4f48e1"},{"name":"pages-3-01fd5beb82ce919a.js","hash":"01fd5beb82ce919a29a7f656ec8ee793f140d216ef3f233f7a5d0513ff6f1fde"},{"name":"pages-4-87197ba538d6de99.js","hash":"87197ba538d6de99973e8ba8f39831d3b5e8102bb750b1db7b07396f83ed141b"},{"name":"pages-5-9e6c06cb7d7a01f3.js","hash":"9e6c06cb7d7a01f3eca923f8a5e8b63c151c205e0f6b090ff804b71e26f7315e"},{"name":"pages-6-16288434c698716e.js","hash":"16288434c698716ecb5c4e2796cc94df876832f60b14d8c2634638265968717d"},{"name":"settings-2cb0f89122e11b1e.js","hash":"2cb0f89122e11b1e28b0082e0de89eb5e83efbb6570c1725b53494456a95ee89"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-5d728eaa56d69316.js","hash":"5d728eaa56d69316b91fa08bf08653587fcbfa55e18a6c67181657c9aa68ee7c"},{"name":"startup-1-9a035111dbe04cf6.js","hash":"9a035111dbe04cf65932b2378a8d7a1a2236372f7b8858d1bcdb8310f1a3526c"},{"name":"startup-2-e5644eee59703cac.js","hash":"e5644eee59703cacb51f9471d56ab1a4d7d94deaaae6fda58a87346fae45b60a"},{"name":"startup-3-9370f7f453362bf1.js","hash":"9370f7f453362bf131f54501ea1b7846c58dbdbf9ff282f428b653a33a2dc6a7"},{"name":"startup-4-161fbf3e6af95c85.js","hash":"161fbf3e6af95c851c2b6e2591f3bd17df09c676181195fb327c95c876a95954"}], program=[{"name":"app-f645ead105b6f020.js","integrity":"sha256-9kXq0QW28CDIi+C9z4aRsFL8oYIcKFpZg20GA7WSdiM="},{"name":"auth-a2c02d765578846a.js","integrity":"sha256-osAtdlV4hGoo5ZdjoM/qiBaQssJSXvc7mFzGVkI3ut8="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-21e3119831d26e9f.js","integrity":"sha256-IeMRmDHSbp9Z6exSAotzi7s6TE03oMISX6TeZK4r5zY="},{"name":"domain-2-12895d93e87f4912.js","integrity":"sha256-Eoldk+h/SRKMO7JlKgJUofibS4vuDOCVZUv7DDU43Hk="},{"name":"pages-1-870a833e8cf78f92.js","integrity":"sha256-hwqDPoz3j5KpW2GosguxuJYuposHaxcksdxMvFL9h6U="},{"name":"pages-2-30883017807c6627.js","integrity":"sha256-MIgwF4B8ZicnYOW4/ot14ZASLrZuhYI3HJxN/S1PSOE="},{"name":"pages-3-01fd5beb82ce919a.js","integrity":"sha256-Af1b64LOkZopp/ZW7I7nk/FA0hbvPyM/el0FE/9vH94="},{"name":"pages-4-87197ba538d6de99.js","integrity":"sha256-hxl7pTjW3pmXPouo85gx07XoECu3ULHbewc5b4PtFBs="},{"name":"pages-5-9e6c06cb7d7a01f3.js","integrity":"sha256-nmwGy316AfPsqSP4pei2PBUcIF4PawkP+AS3Hib3MV4="},{"name":"pages-6-16288434c698716e.js","integrity":"sha256-FiiENMaYcW7LXE4nlsyU34doMvYLFNjCY0Y4JllocX0="},{"name":"settings-2cb0f89122e11b1e.js","integrity":"sha256-LLD4kSLhGx4osAguDeieteg++7ZXDBcltTSURWqV7ok="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-5d728eaa56d69316.js","integrity":"sha256-XXKOqlbWkxa5H6CL8IZTWH/L+lXhimxnGBZXyapo7nw="},{"name":"startup-1-9a035111dbe04cf6.js","integrity":"sha256-mgNREdvgTPZZMrI3io16GiI2Ny97iFjRvNuDEPGjUmw="},{"name":"startup-2-e5644eee59703cac.js","integrity":"sha256-5WRO7llwPKy1H5Rx1WqxpNfZTeqq5v2lioc0b65Ftgo="},{"name":"startup-3-9370f7f453362bf1.js","integrity":"sha256-k3D39FM2K/Ex9UUB6ht4RsWNvb+f8oL0KLZTozotxqc="},{"name":"startup-4-161fbf3e6af95c85.js","integrity":"sha256-Fh+/Pmr5XIUcK24lkfO9F98JxnYYEZX7MnyVyHapWVQ="}];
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