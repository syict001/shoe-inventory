"use strict";
 (function(){
 const assets=[{"name":"runtime-01-d404b10f474fd6ff.css","hash":"d404b10f474fd6ff56958a4dd2e5221f2880dd4090860ea2af962139bff3fed2"},{"name":"runtime-02-a7fb4d633f4d6af0.css","hash":"a7fb4d633f4d6af09262080945c84e9af526fa46ab69875f2ca5d0d20eff0b99"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-aabfe72467504d0b.css","hash":"aabfe72467504d0bffe6953dab810c949fead51d365b0f60951f614a82706fc0"},{"name":"runtime-15-8792715a1443fa1a.css","hash":"8792715a1443fa1ace517fa5453ff7ae1a3ae8d34838413c0b00f850e459d590"},{"name":"runtime-16-189c12025706e0ba.css","hash":"189c12025706e0ba6da540ae7f6f9439c552b063a2c566cf70c47469dc3d5f80"},{"name":"runtime-17-cd41182c334d6a0c.js","hash":"cd41182c334d6a0cb5bf9f6a57071986d0fa5c26761ada7dd9b11b0cd8678189"},{"name":"runtime-18-a8ca1902fa0062d9.js","hash":"a8ca1902fa0062d94c6dc8d168ee1013cc8432b4725a8acdf510e5d5e0650054"},{"name":"runtime-19-0e94a96ff54f078e.js","hash":"0e94a96ff54f078e06a62229f56f5abcc0a98d86a5e7809cd6d09a00f6a93af5"},{"name":"runtime-20-8ce18759ab653355.js","hash":"8ce18759ab6533557235921eaddc1fd6f72edda08a8bc8cd34473b44d35d71d0"},{"name":"runtime-21-97c2982e901a7182.js","hash":"97c2982e901a71826ab5facd3b33f19512c3784145cdb417ee7b9afc6f6b3f5d"},{"name":"runtime-22-098a1fda2923f3d6.js","hash":"098a1fda2923f3d6dfa5b6985942e08b439f90225474d858e9f013000474e23b"},{"name":"runtime-23-05e7adfdd5da8a73.js","hash":"05e7adfdd5da8a73efcf0cbf92120d002c26d18d60d130f975f430558c426721"},{"name":"runtime-24-c4f015a0995e7824.js","hash":"c4f015a0995e7824d83ae2af47412a6f21b037de82cdda6873c537d9f71ef5c1"},{"name":"runtime-25-89c1ea273d4a668c.js","hash":"89c1ea273d4a668c08462e0efea10c5dfc75009a0c8924318a2e65fc94b3d5bb"}], program=[{"name":"runtime-17-cd41182c334d6a0c.js","integrity":"sha256-zUEYLDNNagy1v59qVwcZhtD6XCZ2Gtp92bEbDNhngYk="},{"name":"runtime-18-a8ca1902fa0062d9.js","integrity":"sha256-qMoZAvoAYtlMbcjRaO4QE8yEMrRyWorN9RDl1eBlAFQ="},{"name":"runtime-19-0e94a96ff54f078e.js","integrity":"sha256-DpSpb/VPB44GpiIp9W9avMCpjYal54Cc1tCaAPapOvU="},{"name":"runtime-20-8ce18759ab653355.js","integrity":"sha256-jOGHWatlM1VyNZIerdwf1vcu3aCKi8jNNEc7RNNdcdA="},{"name":"runtime-21-97c2982e901a7182.js","integrity":"sha256-l8KYLpAacYJqtfrNOzPxlRLDeEFFzbQX7nua/G9rP10="},{"name":"runtime-22-098a1fda2923f3d6.js","integrity":"sha256-CYof2ikj89bfpbaYWULgi0OfkCJUdNhY6fATAAR04js="},{"name":"runtime-23-05e7adfdd5da8a73.js","integrity":"sha256-Beet/dXainPvzwy/khINACwm0Y1g0TD5dfQwVYxCZyE="},{"name":"runtime-24-c4f015a0995e7824.js","integrity":"sha256-xPAVoJleeCTYOuKvR0EqbyGwN96Czdpoc8U32fce9cE="},{"name":"runtime-25-89c1ea273d4a668c.js","integrity":"sha256-icHqJz1KZowIRi4O/qEMXfx1AJoMiSQxii5l/JSz1bs="}];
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