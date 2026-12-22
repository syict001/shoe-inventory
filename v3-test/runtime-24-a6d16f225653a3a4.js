"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-3d9d34a2cbfa41b6.css","hash":"3d9d34a2cbfa41b678559034e35695631fe5cf721d051a31baf286c38b8a448e"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-566736569b3f3b0f.css","hash":"566736569b3f3b0f3eef035559002c305a3a28743bb795517065eb41594fa510"},{"name":"runtime-15-2919fb64411a800e.js","hash":"2919fb64411a800e25c0b57246a2c1012abe3278d4ac6f4779a52d64746336cd"},{"name":"runtime-16-695f00c763acb15a.js","hash":"695f00c763acb15a76aa75052286f0b98cfa5d50f06ce8834e057d6b1b4ecbe9"},{"name":"runtime-17-120d532112025253.js","hash":"120d5321120252539743f7c2dcc3166b82de8c0707950e4a75f199bb0434f2e4"},{"name":"runtime-18-9eea8cc4d9549227.js","hash":"9eea8cc4d95492273ef34631ee5908eedcd4c9ed32c206b0ebb54a0753dafd48"},{"name":"runtime-19-8d353240fbf3fc26.js","hash":"8d353240fbf3fc26f17fa5d3f2562f678cb466a8e2f49c22a04ab4eee7ae2014"},{"name":"runtime-20-6d2540854acc839a.js","hash":"6d2540854acc839a49da0fa7f77614a3a38b972e7f21a6c19585cf03209f03f0"},{"name":"runtime-21-e7ee37bbb4101bae.js","hash":"e7ee37bbb4101baea9bbcf16a7bd992488bcf203dfbf95a80b6066957e71f830"},{"name":"runtime-22-f7de52ad9dbf4315.js","hash":"f7de52ad9dbf431590c9b7b1db02aaec2d0fb80903c04ba16f13beb9207856a5"},{"name":"runtime-23-706dca68e1463918.js","hash":"706dca68e1463918bcf0a73a35848f1752d6cbb0b4e4b72a7f0f7363b1625c45"}], program=[{"name":"runtime-15-2919fb64411a800e.js","integrity":"sha256-KRn7ZEEagA4lwLVyRqLBASq+MnjUrG9HeaUtZHRjNs0="},{"name":"runtime-16-695f00c763acb15a.js","integrity":"sha256-aV8Ax2OssVp2qnUFIobwuYz6XVDwbOiDTgV9axtOy+k="},{"name":"runtime-17-120d532112025253.js","integrity":"sha256-Eg1TIRICUlOXQ/fC3MMWa4LejAcHlQ5KdfGZuwQ08uQ="},{"name":"runtime-18-9eea8cc4d9549227.js","integrity":"sha256-nuqMxNlUkic+80Yx7lkI7tzUye0ywgaw67VKB1Pa/Ug="},{"name":"runtime-19-8d353240fbf3fc26.js","integrity":"sha256-jTUyQPvz/Cbxf6XT8lYvZ4y0Zqji9JwioEq07ueuIBQ="},{"name":"runtime-20-6d2540854acc839a.js","integrity":"sha256-bSVAhUrMg5pJ2g+n93YUo6OLly5/IabBlYXPAyCfA/A="},{"name":"runtime-21-e7ee37bbb4101bae.js","integrity":"sha256-5+43u7QQG66pu88Wp72ZJIi88gPfv5WoC2BmlX5x+DA="},{"name":"runtime-22-f7de52ad9dbf4315.js","integrity":"sha256-995SrZ2/QxWQybex2wKq7C0PuAkDwEuhbxO+uSB4VqU="},{"name":"runtime-23-706dca68e1463918.js","integrity":"sha256-cG3KaOFGORi88Kc6NYSPF1LWy7C05Lcqfw9zY7FiXEU="}];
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