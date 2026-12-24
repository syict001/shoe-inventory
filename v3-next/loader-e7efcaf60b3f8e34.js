"use strict";
 (function(){
 const assets=[{"name":"app-136bcdb455283a76.css","hash":"136bcdb455283a7645ddd26fcdf0188506998194aaf3fad532abd97d76b3d23e"},{"name":"app-c5cb78bb586d281d.js","hash":"c5cb78bb586d281d6d90fca145c17a92cee78b6cbc856034a44d142ae3362976"},{"name":"auth-65dd6550e5b91d3f.js","hash":"65dd6550e5b91d3f3a88c17e7014b4f7ee652c89048147e20bdc2b374dff6b9b"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-1c5fb7f9b5ee2659.js","hash":"1c5fb7f9b5ee2659e8036b16e90d231e34475b38e2e7903efa926e14eb458198"},{"name":"domain-2-a29db8602764970e.js","hash":"a29db8602764970e76be54f0ba3ed7c360b454063d08036df514e61979d8bf16"},{"name":"pages-1-13027c0361252e44.js","hash":"13027c0361252e44711225e831af737b67e37f27e0b676afe9234d81eb9787b8"},{"name":"pages-2-d9e30601db50902d.js","hash":"d9e30601db50902d052d853ee7f219d25904fab0d3bab12aa6479661e4125619"},{"name":"pages-3-dc882e50a66b0292.js","hash":"dc882e50a66b0292ce7a2c1860b352354aa9ded257e3836a17b1d382a2688d31"},{"name":"pages-4-ba8b8f30ca6d6579.js","hash":"ba8b8f30ca6d65795b2d23a3a4b4a704d40966df9ac3e8af1c329be1d9cda4a5"},{"name":"pages-5-11f07b4600dabeab.js","hash":"11f07b4600dabeabc2453ba8b538971775bd24e6883dcc9ae69641f39d896658"},{"name":"pages-6-08248f62d00b1e7e.js","hash":"08248f62d00b1e7eea82ce7a9149b133b18899f159e92ae5b23bedbb15a0ab39"},{"name":"pages-7-1c950235c6293276.js","hash":"1c950235c629327628606888f13890690be59a085c5dfd691d08405db4bc3db3"},{"name":"settings-2af25d27d911eb31.js","hash":"2af25d27d911eb31fcb0ff3e6173bf7ddb529787d4d21999761ae59d5dd6f36a"},{"name":"shared-7fa3fa11f6b89244.js","hash":"7fa3fa11f6b892448c0c124b900e7e444f0bc65e1bb60f6903a51b01ea1c3d81"},{"name":"tickets-5d94d52cbaa2719b.js","hash":"5d94d52cbaa2719bf8742acbcfb16d2e6d41ad13f3d5ec377d0b84480133f8d0"},{"name":"startup-1-ce902a1d28b2574b.js","hash":"ce902a1d28b2574bdba5a901d6e38be001a1cb355742360e2e9e5cb8b95401cd"},{"name":"startup-2-cb463397a70612c6.js","hash":"cb463397a70612c69a23477d4c732657f8f806fa7cf2909d218b86bb76ece1f5"},{"name":"startup-3-b16e499f95ebceb8.js","hash":"b16e499f95ebceb83cb03f0fd98bbabc9567dc9dfb4f18862147e8c8ea57232a"},{"name":"startup-4-fc67c8942a67c51d.js","hash":"fc67c8942a67c51d1f2b60d9bef80277247b9a2bea4530f1a26a0eac995fc3bd"}], program=[{"name":"app-c5cb78bb586d281d.js","integrity":"sha256-xct4u1htKB1tkPyhRcF6ks7ni2y8hWA0pE0UKuM2KXY="},{"name":"auth-65dd6550e5b91d3f.js","integrity":"sha256-Zd1lUOW5HT86iMF+cBS09+5lLIkEgUfiC9wrN03/a5s="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-1c5fb7f9b5ee2659.js","integrity":"sha256-HF+3+bXuJlnoA2sW6Q0jHjRHWzji55A++pJuFOtFgZg="},{"name":"domain-2-a29db8602764970e.js","integrity":"sha256-op24YCdklw52vlTwuj7Xw2C0VAY9CANt9RTmGXnYvxY="},{"name":"pages-1-13027c0361252e44.js","integrity":"sha256-EwJ8A2ElLkRxEiXoMa9ze2fjfyfgtnav6SNNgeuXh7g="},{"name":"pages-2-d9e30601db50902d.js","integrity":"sha256-2eMGAdtQkC0FLYU+5/IZ0lkE+rDTurEqpkeWYeQSVhk="},{"name":"pages-3-dc882e50a66b0292.js","integrity":"sha256-3IguUKZrApLOeiwYYLNSNUqp3tJX44NqF7HTgqJojTE="},{"name":"pages-4-ba8b8f30ca6d6579.js","integrity":"sha256-uouPMMptZXlbLSOjpLSnBNQJZt+aw+ivHDKb4dnNpKU="},{"name":"pages-5-11f07b4600dabeab.js","integrity":"sha256-EfB7RgDavqvCRTuotTiXF3W9JOaIPcya5pZB852JZlg="},{"name":"pages-6-08248f62d00b1e7e.js","integrity":"sha256-CCSPYtALHn7qgs56kUmxM7GImfFZ6SrlsjvtuxWgqzk="},{"name":"pages-7-1c950235c6293276.js","integrity":"sha256-HJUCNcYpMnYoYGiI8TiQaQvlmghcXf1pHQhAXbS8PbM="},{"name":"settings-2af25d27d911eb31.js","integrity":"sha256-KvJdJ9kR6zH8sP8+YXO/fdtSl4fU0hmZdhrlnV3W82o="},{"name":"shared-7fa3fa11f6b89244.js","integrity":"sha256-f6P6Efa4kkSMDBJLkA5+RE8Lxl4btg9pA6UbAeocPYE="},{"name":"tickets-5d94d52cbaa2719b.js","integrity":"sha256-XZTVLLqicZv4dCrLz7FtLm1BrRPz1ew3fQuESAEz+NA="},{"name":"startup-1-ce902a1d28b2574b.js","integrity":"sha256-zpAqHSiyV0vbpakB1uOL4AGhyzVXQjYOLp5cuLlUAc0="},{"name":"startup-2-cb463397a70612c6.js","integrity":"sha256-y0Yzl6cGEsaaI0d9THMmV/j4Bvp88pCdIYuGu3bs4fU="},{"name":"startup-3-b16e499f95ebceb8.js","integrity":"sha256-sW5Jn5Xrzrg8sD8P2Yu6vJVn3J37TxiGIUfoyOpXIyo="},{"name":"startup-4-fc67c8942a67c51d.js","integrity":"sha256-/GfIlCpnxR0fK2DZvvgCdyR7mivqRTDxomoOrJlfw70="}];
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