"use strict";
 (function(){
 const assets=[{"name":"runtime-01-d404b10f474fd6ff.css","hash":"d404b10f474fd6ff56958a4dd2e5221f2880dd4090860ea2af962139bff3fed2"},{"name":"runtime-02-a7fb4d633f4d6af0.css","hash":"a7fb4d633f4d6af09262080945c84e9af526fa46ab69875f2ca5d0d20eff0b99"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-aabfe72467504d0b.css","hash":"aabfe72467504d0bffe6953dab810c949fead51d365b0f60951f614a82706fc0"},{"name":"runtime-15-8792715a1443fa1a.css","hash":"8792715a1443fa1ace517fa5453ff7ae1a3ae8d34838413c0b00f850e459d590"},{"name":"runtime-16-189c12025706e0ba.css","hash":"189c12025706e0ba6da540ae7f6f9439c552b063a2c566cf70c47469dc3d5f80"},{"name":"runtime-17-e6ef7c6f82131fc0.js","hash":"e6ef7c6f82131fc0cfc925ded7f5fee37e233c8525f3e3fa9f708bb39d841229"},{"name":"runtime-18-857392ca2cb469ef.js","hash":"857392ca2cb469ef299b1a204ca123b0fc72b9df4174ed85d967416063667b37"},{"name":"runtime-19-1566b0ef22b45fe0.js","hash":"1566b0ef22b45fe065c261f7114e7c84d904a8d2f4c4e24c299cc9c0495bba5f"},{"name":"runtime-20-9eea8cc4d9549227.js","hash":"9eea8cc4d95492273ef34631ee5908eedcd4c9ed32c206b0ebb54a0753dafd48"},{"name":"runtime-21-a2c76db30afcb5fd.js","hash":"a2c76db30afcb5fdb8c320a3c840f6fdfc7bf03550717c9213c8c6dd6ddc64f2"},{"name":"runtime-22-098a1fda2923f3d6.js","hash":"098a1fda2923f3d6dfa5b6985942e08b439f90225474d858e9f013000474e23b"},{"name":"runtime-23-970361c355c63938.js","hash":"970361c355c639386183e4fd22f0dc51cd760b2c3a1ec4e4fcf483bd0f1f0448"},{"name":"runtime-24-98cf31fb9fa89617.js","hash":"98cf31fb9fa89617cbdbe9a92b6517e1803052a1e35df753185ad54c6be53931"},{"name":"runtime-25-855e3e4ad07f8f53.js","hash":"855e3e4ad07f8f53290aaaafab7d4b807db9eb49f530c969ba99a1e7f3369838"}], program=[{"name":"runtime-17-e6ef7c6f82131fc0.js","integrity":"sha256-5u98b4ITH8DPySXe1/X+434jPIUl8+P6n3CLs52EEik="},{"name":"runtime-18-857392ca2cb469ef.js","integrity":"sha256-hXOSyiy0ae8pmxogTKEjsPxyud9BdO2F2WdBYGNmezc="},{"name":"runtime-19-1566b0ef22b45fe0.js","integrity":"sha256-FWaw7yK0X+BlwmH3EU58hNkEqNL0xOJMKZzJwElbul8="},{"name":"runtime-20-9eea8cc4d9549227.js","integrity":"sha256-nuqMxNlUkic+80Yx7lkI7tzUye0ywgaw67VKB1Pa/Ug="},{"name":"runtime-21-a2c76db30afcb5fd.js","integrity":"sha256-osdtswr8tf24wyCjyED2/fx78DVQcXySE8jG3W3cZPI="},{"name":"runtime-22-098a1fda2923f3d6.js","integrity":"sha256-CYof2ikj89bfpbaYWULgi0OfkCJUdNhY6fATAAR04js="},{"name":"runtime-23-970361c355c63938.js","integrity":"sha256-lwNhw1XGOThhg+T9IvDcUc12Cyw6HsTk/PSDvQ8fBEg="},{"name":"runtime-24-98cf31fb9fa89617.js","integrity":"sha256-mM8x+5+olhfL2+mpK2UX4YAwUqHjXfdTGFrVTGvlOTE="},{"name":"runtime-25-855e3e4ad07f8f53.js","integrity":"sha256-hV4+StB/j1MpCqqvq31LgH2560n1MMlpupmh5/M2mDg="}];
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