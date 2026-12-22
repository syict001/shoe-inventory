"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-8a08a0f456f2e32c.css","hash":"8a08a0f456f2e32c17f4c40a2a988435ee5019c2c3acde6c30d83d8f819bcd2a"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-5d2e1c596c898776.css","hash":"5d2e1c596c8987766a6cb5b991780cd23937222aa39f6f44aaf81ac988fe98a5"},{"name":"runtime-15-8792715a1443fa1a.css","hash":"8792715a1443fa1ace517fa5453ff7ae1a3ae8d34838413c0b00f850e459d590"},{"name":"runtime-16-189c12025706e0ba.css","hash":"189c12025706e0ba6da540ae7f6f9439c552b063a2c566cf70c47469dc3d5f80"},{"name":"runtime-17-4b9e4b94b036accf.js","hash":"4b9e4b94b036accf2bc7332de616ecec0af154dc170e024853000cd337d9dada"},{"name":"runtime-18-d57b971b37f7f095.js","hash":"d57b971b37f7f095484e20e838af016ca433d73c9c9ea92d2e2558ebf1b37375"},{"name":"runtime-19-120d532112025253.js","hash":"120d5321120252539743f7c2dcc3166b82de8c0707950e4a75f199bb0434f2e4"},{"name":"runtime-20-9eea8cc4d9549227.js","hash":"9eea8cc4d95492273ef34631ee5908eedcd4c9ed32c206b0ebb54a0753dafd48"},{"name":"runtime-21-675d2c9796a976f9.js","hash":"675d2c9796a976f910f9512dbccabddf03f1a3885530b23143d6b9d6e7a1c3c3"},{"name":"runtime-22-4a434af12440dc44.js","hash":"4a434af12440dc449f850d10d83f6489147cdf0a35ad793e628d14345f39a2f3"},{"name":"runtime-23-ea50722289b6e9b8.js","hash":"ea50722289b6e9b8a3edc5bee9642a0b33b85ffb9a6d1579e25176364c0f6fe5"},{"name":"runtime-24-44e95d41c98181ce.js","hash":"44e95d41c98181ce3cf284c196fa84dec7a2da641a0b1fd299fa9baff730561d"},{"name":"runtime-25-c5419953201aee8d.js","hash":"c5419953201aee8de57d9402baecd9a90cf7ff04aaabcc0152a18d7b6bd06d40"}], program=[{"name":"runtime-17-4b9e4b94b036accf.js","integrity":"sha256-S55LlLA2rM8rxzMt5hbs7ArxVNwXDgJIUwAM0zfZ2to="},{"name":"runtime-18-d57b971b37f7f095.js","integrity":"sha256-1XuXGzf38JVITiDoOK8BbKQz1zycnqktLiVY6/Gzc3U="},{"name":"runtime-19-120d532112025253.js","integrity":"sha256-Eg1TIRICUlOXQ/fC3MMWa4LejAcHlQ5KdfGZuwQ08uQ="},{"name":"runtime-20-9eea8cc4d9549227.js","integrity":"sha256-nuqMxNlUkic+80Yx7lkI7tzUye0ywgaw67VKB1Pa/Ug="},{"name":"runtime-21-675d2c9796a976f9.js","integrity":"sha256-Z10sl5apdvkQ+VEtvMq93wPxo4hVMLIxQ9a51uehw8M="},{"name":"runtime-22-4a434af12440dc44.js","integrity":"sha256-SkNK8SRA3ESfhQ0Q2D9kiRR83wo1rXk+Yo0UNF85ovM="},{"name":"runtime-23-ea50722289b6e9b8.js","integrity":"sha256-6lByIom26bij7cW+6WQqCzO4X/uabRV54lF2NkwPb+U="},{"name":"runtime-24-44e95d41c98181ce.js","integrity":"sha256-ROldQcmBgc488oTBlvqE3sei2mQaCx/Smfqbr/cwVh0="},{"name":"runtime-25-c5419953201aee8d.js","integrity":"sha256-xUGZUyAa7o3lfZQCuuzZqQz3/wSqq8wBUqGNe2vQbUA="}];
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