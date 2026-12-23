"use strict";
 (function(){
 const assets=[{"name":"app-92fd4d15aac5b51c.css","hash":"92fd4d15aac5b51c46489a15806c31fcca19ce92d0d7d6ea4de5b8f9e3ab5e2a"},{"name":"app-f645ead105b6f020.js","hash":"f645ead105b6f020c88be0bdcf8691b052fca1821c285a59836d0603b5927623"},{"name":"auth-a2c02d765578846a.js","hash":"a2c02d765578846a28e59763a0cfea881690b2c2525ef73b985cc6564237badf"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-6a17dc1e448f1bea.js","hash":"6a17dc1e448f1bea7c7630b3e303fde530f1e53cb0e1d86bb037da3ec5a734ff"},{"name":"domain-2-12895d93e87f4912.js","hash":"12895d93e87f49128c3bb2652a0254a1f89b4b8bee0ce095654bfb0c3538dc79"},{"name":"pages-1-0649a5a836b16b02.js","hash":"0649a5a836b16b0251e3c0b4608d15b8ea7438ac1a3e2d8eaf48280125a78cd6"},{"name":"pages-2-570e2240ce7b145e.js","hash":"570e2240ce7b145e5b9dd8f07a2ea720d09791282bb8d22b125ef64c2741a469"},{"name":"pages-3-4128e76e070905f2.js","hash":"4128e76e070905f297d1d4791a91692dc0aa59e40ec5fd5a549c6e4cadfb9b9d"},{"name":"pages-4-87197ba538d6de99.js","hash":"87197ba538d6de99973e8ba8f39831d3b5e8102bb750b1db7b07396f83ed141b"},{"name":"pages-5-7a0b02ffb136d1c0.js","hash":"7a0b02ffb136d1c05b62d32b216285891c691af1ed0e69221dcc8e516c4c78ef"},{"name":"pages-6-23c21c9658fa318b.js","hash":"23c21c9658fa318b3ea8c262aee9517dd4cf00117380dc9df8d07a34b5b5e293"},{"name":"settings-a183e73a92c6584a.js","hash":"a183e73a92c6584a9a346f6fa5309c544b87c1947a45d296cc7ee8d39ab76cfc"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-ed522ae55908b6fb.js","hash":"ed522ae55908b6fbeb7fd7dffa77987385266849bb4a36e4cebb19436d0d18b7"},{"name":"startup-1-2d11a50f9dcd6337.js","hash":"2d11a50f9dcd6337d37398df2d34906dffc1559c0cd34c1b687143da0929bc61"},{"name":"startup-2-e5644eee59703cac.js","hash":"e5644eee59703cacb51f9471d56ab1a4d7d94deaaae6fda58a87346fae45b60a"},{"name":"startup-3-5713bb376a14ac52.js","hash":"5713bb376a14ac52eb5641fb8bfe06723c5d434debcb549a6d4b62569351d51e"},{"name":"startup-4-161fbf3e6af95c85.js","hash":"161fbf3e6af95c851c2b6e2591f3bd17df09c676181195fb327c95c876a95954"}], program=[{"name":"app-f645ead105b6f020.js","integrity":"sha256-9kXq0QW28CDIi+C9z4aRsFL8oYIcKFpZg20GA7WSdiM="},{"name":"auth-a2c02d765578846a.js","integrity":"sha256-osAtdlV4hGoo5ZdjoM/qiBaQssJSXvc7mFzGVkI3ut8="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-6a17dc1e448f1bea.js","integrity":"sha256-ahfcHkSPG+p8djCz4wP95TDx5Tyw4dhrsDfaPsWnNP8="},{"name":"domain-2-12895d93e87f4912.js","integrity":"sha256-Eoldk+h/SRKMO7JlKgJUofibS4vuDOCVZUv7DDU43Hk="},{"name":"pages-1-0649a5a836b16b02.js","integrity":"sha256-BkmlqDaxawJR48C0YI0VuOp0OKwaPi2Or0goASWnjNY="},{"name":"pages-2-570e2240ce7b145e.js","integrity":"sha256-Vw4iQM57FF5bndjwei6nINCXkSgruNIrEl72TCdBpGk="},{"name":"pages-3-4128e76e070905f2.js","integrity":"sha256-QSjnbgcJBfKX0dR5GpFpLcCqWeQOxf1aVJxuTK37m50="},{"name":"pages-4-87197ba538d6de99.js","integrity":"sha256-hxl7pTjW3pmXPouo85gx07XoECu3ULHbewc5b4PtFBs="},{"name":"pages-5-7a0b02ffb136d1c0.js","integrity":"sha256-egsC/7E20cBbYtMrIWKFiRxpGvHtDmkiHcyOUWxMeO8="},{"name":"pages-6-23c21c9658fa318b.js","integrity":"sha256-I8Icllj6MYs+qMJirulRfdTPABFzgNyd+NB6NLW14pM="},{"name":"settings-a183e73a92c6584a.js","integrity":"sha256-oYPnOpLGWEqaNG9vpTCcVEuHwZR6RdKWzH7o05q3bPw="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-ed522ae55908b6fb.js","integrity":"sha256-7VIq5VkItvvrf9ff+neYc4UmaEm7SjbkzrsZQ20NGLc="},{"name":"startup-1-2d11a50f9dcd6337.js","integrity":"sha256-LRGlD53NYzfTc5jfLTSQbf/BVZwM00wbaHFD2gkpvGE="},{"name":"startup-2-e5644eee59703cac.js","integrity":"sha256-5WRO7llwPKy1H5Rx1WqxpNfZTeqq5v2lioc0b65Ftgo="},{"name":"startup-3-5713bb376a14ac52.js","integrity":"sha256-VxO7N2oUrFLrVkH7i/4GcjxdQ03ry1SabUtiVpNR1R4="},{"name":"startup-4-161fbf3e6af95c85.js","integrity":"sha256-Fh+/Pmr5XIUcK24lkfO9F98JxnYYEZX7MnyVyHapWVQ="}];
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