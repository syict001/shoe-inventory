"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-8a08a0f456f2e32c.css","hash":"8a08a0f456f2e32c17f4c40a2a988435ee5019c2c3acde6c30d83d8f819bcd2a"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-5d2e1c596c898776.css","hash":"5d2e1c596c8987766a6cb5b991780cd23937222aa39f6f44aaf81ac988fe98a5"},{"name":"runtime-15-8792715a1443fa1a.css","hash":"8792715a1443fa1ace517fa5453ff7ae1a3ae8d34838413c0b00f850e459d590"},{"name":"runtime-16-4b4efdc1cba28686.css","hash":"4b4efdc1cba286866bc1fa44fc6415ee32c3764c17ac06337b49abdc0bfa390b"},{"name":"runtime-17-4b9e4b94b036accf.js","hash":"4b9e4b94b036accf2bc7332de616ecec0af154dc170e024853000cd337d9dada"},{"name":"runtime-18-f75aa9a96de26189.js","hash":"f75aa9a96de261891d3cd6683064fe569637e48d92a40ecb9a849ee35aa9c9e5"},{"name":"runtime-19-120d532112025253.js","hash":"120d5321120252539743f7c2dcc3166b82de8c0707950e4a75f199bb0434f2e4"},{"name":"runtime-20-9eea8cc4d9549227.js","hash":"9eea8cc4d95492273ef34631ee5908eedcd4c9ed32c206b0ebb54a0753dafd48"},{"name":"runtime-21-a083a713d689cd15.js","hash":"a083a713d689cd15b25a0d1961f99061e7ba48e898f7c85e7df0c32fad440c75"},{"name":"runtime-22-00031eee7f9b8a2c.js","hash":"00031eee7f9b8a2c629005bbc0f1ba51ef0e77f1199a227fbe4acdfd4322e44a"},{"name":"runtime-23-2ff4217fa95b7c3d.js","hash":"2ff4217fa95b7c3d571b061ffae5c31416bd288200d4b1c855b5cd1d114cc8f0"},{"name":"runtime-24-a1ef1459e12a49dd.js","hash":"a1ef1459e12a49dd57bcbd49015bd578d18688fee852e3534d7c832c0f62d89a"},{"name":"runtime-25-691ac43ba68c8f86.js","hash":"691ac43ba68c8f8686a608ea53a851819d532af48a711ede0dd49babf77c501c"}], program=[{"name":"runtime-17-4b9e4b94b036accf.js","integrity":"sha256-S55LlLA2rM8rxzMt5hbs7ArxVNwXDgJIUwAM0zfZ2to="},{"name":"runtime-18-f75aa9a96de26189.js","integrity":"sha256-91qpqW3iYYkdPNZoMGT+VpY35I2SpA7LmoSe41qpyeU="},{"name":"runtime-19-120d532112025253.js","integrity":"sha256-Eg1TIRICUlOXQ/fC3MMWa4LejAcHlQ5KdfGZuwQ08uQ="},{"name":"runtime-20-9eea8cc4d9549227.js","integrity":"sha256-nuqMxNlUkic+80Yx7lkI7tzUye0ywgaw67VKB1Pa/Ug="},{"name":"runtime-21-a083a713d689cd15.js","integrity":"sha256-oIOnE9aJzRWyWg0ZYfmQYee6SOiY98heffDDL61EDHU="},{"name":"runtime-22-00031eee7f9b8a2c.js","integrity":"sha256-AAMe7n+biixikAW7wPG6Ue8Od/EZmiJ/vkrN/UMi5Eo="},{"name":"runtime-23-2ff4217fa95b7c3d.js","integrity":"sha256-L/Qhf6lbfD1XGwYf+uXDFBa9KIIA1LHIVbXNHRFMyPA="},{"name":"runtime-24-a1ef1459e12a49dd.js","integrity":"sha256-oe8UWeEqSd1XvL1JAVvVeNGGiP7oUuNTTXyDLA9i2Jo="},{"name":"runtime-25-691ac43ba68c8f86.js","integrity":"sha256-aRrEO6aMj4aGpgjqU6hRgZ1TKvSKcR7eDdSbq/d8UBw="}];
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