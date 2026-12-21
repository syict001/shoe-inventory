"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-d6bd64fb8d0b0302.css","hash":"d6bd64fb8d0b030256512de1a5fe5af780e21124b5051e8f2f1b898f6d7004e0"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-136863f79bf8127e.css","hash":"136863f79bf8127ebc3d582154e3ca7bd960209aaa57b9e3a1250a9d36565741"},{"name":"runtime-15-2b28fbaf0ee33dd6.js","hash":"2b28fbaf0ee33dd6b6f74b7edbf0383021641f3ec1916a16a6f8f154ab526670"},{"name":"runtime-16-e572760e76da2f40.js","hash":"e572760e76da2f409ee75499b0aad23f81a0fbd16a8d92a88680cbe62a9fdbcb"},{"name":"runtime-17-0147eadfaa9d998d.js","hash":"0147eadfaa9d998d88fa25ca5ceb212211f851306b40b32279cff99a4dada9d8"},{"name":"runtime-18-d8726c8653bcc451.js","hash":"d8726c8653bcc4511e89c9631c664dd3af8cd719ff2e15801eb82a6188716dc7"},{"name":"runtime-19-a6bf1cd12e151bc8.js","hash":"a6bf1cd12e151bc83316c40b20015449620e4f5fe16e0cb8989f9794b757d40e"},{"name":"runtime-20-3fe8ea34b43b9c34.js","hash":"3fe8ea34b43b9c341fc4e3db9d0dc4a4342effbc19e1d598deff0e1a0fe63574"},{"name":"runtime-21-7f7e804a351a7bc0.js","hash":"7f7e804a351a7bc01ab3441beb38602a5f1a08fa7409aa2581da19a2f908d90b"},{"name":"runtime-22-bd58220a631c05c5.js","hash":"bd58220a631c05c54ff28744835f6915c396aec9ea35b2f776cb2b52c0d068f5"},{"name":"runtime-23-f8f106716cbd3bae.js","hash":"f8f106716cbd3bae76aa6bc32c010d5683be750df294f8141a64c4a24fba0880"}], program=[{"name":"runtime-15-2b28fbaf0ee33dd6.js","integrity":"sha256-Kyj7rw7jPda290t+2/A4MCFkHz7BkWoWpvjxVKtSZnA="},{"name":"runtime-16-e572760e76da2f40.js","integrity":"sha256-5XJ2DnbaL0Ce51SZsKrSP4Gg+9FqjZKohoDL5iqf28s="},{"name":"runtime-17-0147eadfaa9d998d.js","integrity":"sha256-AUfq36qdmY2I+iXKXOshIhH4UTBrQLMiec/5mk2tqdg="},{"name":"runtime-18-d8726c8653bcc451.js","integrity":"sha256-2HJshlO8xFEeicljHGZN06+M1xn/LhWAHrgqYYhxbcc="},{"name":"runtime-19-a6bf1cd12e151bc8.js","integrity":"sha256-pr8c0S4VG8gzFsQLIAFUSWIOT1/hbgy4mJ+XlLdX1A4="},{"name":"runtime-20-3fe8ea34b43b9c34.js","integrity":"sha256-P+jqNLQ7nDQfxOPbnQ3EpDQu/7wZ4dWY3v8OGg/mNXQ="},{"name":"runtime-21-7f7e804a351a7bc0.js","integrity":"sha256-f36ASjUae8Aas0Qb6zhgKl8aCPp0CaolgdoZovkI2Qs="},{"name":"runtime-22-bd58220a631c05c5.js","integrity":"sha256-vVgiCmMcBcVP8odEg19pFcOWrsnqNbL3dssrUsDQaPU="},{"name":"runtime-23-f8f106716cbd3bae.js","integrity":"sha256-+PEGcWy9O652qmvDLAENVoO+dQ3ylPgUGmTEok+6CIA="}];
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