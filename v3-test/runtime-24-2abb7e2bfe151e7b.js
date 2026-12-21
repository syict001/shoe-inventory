"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-d6bd64fb8d0b0302.css","hash":"d6bd64fb8d0b030256512de1a5fe5af780e21124b5051e8f2f1b898f6d7004e0"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-36eb491ca22a9f8c.css","hash":"36eb491ca22a9f8c3327b07f070c4745e8b0a2fc40c71d8f3a48317556194da9"},{"name":"runtime-15-2b33ba6f382ead63.js","hash":"2b33ba6f382ead63843e0060779182dcf0ecfc6d8c63f909bc62cf14ecf1d287"},{"name":"runtime-16-24ddbc2a90437466.js","hash":"24ddbc2a90437466fc8e7d762dfcdaefcfec9671636a9acec0deff30bdfb3e88"},{"name":"runtime-17-5cf31649aae95d10.js","hash":"5cf31649aae95d104cd030f573067c6e9f83865b33036c5ee38059e08c7df81e"},{"name":"runtime-18-497cc40ffb73a892.js","hash":"497cc40ffb73a892c8ccd88c3591aed08803b6a8ddf202488d7e396d37cfb03b"},{"name":"runtime-19-734481f7f62c74b0.js","hash":"734481f7f62c74b04286f1a69c1a210530e48352906790266ee5b3e1837d9349"},{"name":"runtime-20-29775dd88c5522ed.js","hash":"29775dd88c5522ed3e9baa6b03bf6f5faf4fdda1f4b4db60bf0c25ea8a1214ce"},{"name":"runtime-21-f263e2f5a5cea802.js","hash":"f263e2f5a5cea80255afa15b1b4a304405f592fb758d707ea6f3eabb49a4946d"},{"name":"runtime-22-05cfa34eebc95a15.js","hash":"05cfa34eebc95a1532167e1cea6105ef1ac52d2b0e490e76a4a7c8501bb03744"},{"name":"runtime-23-f8f106716cbd3bae.js","hash":"f8f106716cbd3bae76aa6bc32c010d5683be750df294f8141a64c4a24fba0880"}], program=[{"name":"runtime-15-2b33ba6f382ead63.js","integrity":"sha256-KzO6bzgurWOEPgBgd5GC3PDs/G2MY/kJvGLPFOzx0oc="},{"name":"runtime-16-24ddbc2a90437466.js","integrity":"sha256-JN28KpBDdGb8jn12Lfza78/slnFjaprOwN7/ML37Pog="},{"name":"runtime-17-5cf31649aae95d10.js","integrity":"sha256-XPMWSarpXRBM0DD1cwZ8bp+DhlszA2xe44BZ4Ix9+B4="},{"name":"runtime-18-497cc40ffb73a892.js","integrity":"sha256-SXzED/tzqJLIzNiMNZGu0IgDtqjd8gJIjX45bTfPsDs="},{"name":"runtime-19-734481f7f62c74b0.js","integrity":"sha256-c0SB9/YsdLBChvGmnBohBTDkg1KQZ5AmbuWz4YN9k0k="},{"name":"runtime-20-29775dd88c5522ed.js","integrity":"sha256-KXdd2IxVIu0+m6prA79vX69P3aH0tNtgvwwl6ooSFM4="},{"name":"runtime-21-f263e2f5a5cea802.js","integrity":"sha256-8mPi9aXOqAJVr6FbG0owRAX1kvt1jXB+pvPqu0mklG0="},{"name":"runtime-22-05cfa34eebc95a15.js","integrity":"sha256-Bc+jTuvJWhUyFn4c6mEF7xrFLSsOSQ52pKfIUBuwN0Q="},{"name":"runtime-23-f8f106716cbd3bae.js","integrity":"sha256-+PEGcWy9O652qmvDLAENVoO+dQ3ylPgUGmTEok+6CIA="}];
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