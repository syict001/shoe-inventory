"use strict";
 (function(){
 const assets=[{"name":"runtime-01-d404b10f474fd6ff.css","hash":"d404b10f474fd6ff56958a4dd2e5221f2880dd4090860ea2af962139bff3fed2"},{"name":"runtime-02-3d0cf4c4df0d740a.css","hash":"3d0cf4c4df0d740a6453ea57ea2e41fd55a9bd4ceca12605c0171f41952fab66"},{"name":"runtime-03-3f7ca5e020552273.css","hash":"3f7ca5e02055227385031dde11ece78dbee708ab8296dc98e2c89c71a4c4bc50"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-5d2e1c596c898776.css","hash":"5d2e1c596c8987766a6cb5b991780cd23937222aa39f6f44aaf81ac988fe98a5"},{"name":"runtime-15-8792715a1443fa1a.css","hash":"8792715a1443fa1ace517fa5453ff7ae1a3ae8d34838413c0b00f850e459d590"},{"name":"runtime-16-189c12025706e0ba.css","hash":"189c12025706e0ba6da540ae7f6f9439c552b063a2c566cf70c47469dc3d5f80"},{"name":"runtime-17-e6ef7c6f82131fc0.js","hash":"e6ef7c6f82131fc0cfc925ded7f5fee37e233c8525f3e3fa9f708bb39d841229"},{"name":"runtime-18-857392ca2cb469ef.js","hash":"857392ca2cb469ef299b1a204ca123b0fc72b9df4174ed85d967416063667b37"},{"name":"runtime-19-1566b0ef22b45fe0.js","hash":"1566b0ef22b45fe065c261f7114e7c84d904a8d2f4c4e24c299cc9c0495bba5f"},{"name":"runtime-20-9eea8cc4d9549227.js","hash":"9eea8cc4d95492273ef34631ee5908eedcd4c9ed32c206b0ebb54a0753dafd48"},{"name":"runtime-21-2a223b77f34c44de.js","hash":"2a223b77f34c44de1561b2767fbe26644e0fe9d7550e27324afbb69dec3c2797"},{"name":"runtime-22-fbb2fde8ed29c911.js","hash":"fbb2fde8ed29c91123924c7c3263f69fc4195e1eeeaad11d8d08da2d9a75690e"},{"name":"runtime-23-fd65d8680c047bff.js","hash":"fd65d8680c047bfff2ee7b561467c9d8fcf47ab07103d80ef26749b75febd087"},{"name":"runtime-24-2dc103257535af77.js","hash":"2dc103257535af77915a5ea315793839e8b314b23d08bcaaffdb7f2963545350"},{"name":"runtime-25-1da01ad881a579de.js","hash":"1da01ad881a579de1c38ee52caa489776462942db9e9d5321f3fee67ce56e9b3"}], program=[{"name":"runtime-17-e6ef7c6f82131fc0.js","integrity":"sha256-5u98b4ITH8DPySXe1/X+434jPIUl8+P6n3CLs52EEik="},{"name":"runtime-18-857392ca2cb469ef.js","integrity":"sha256-hXOSyiy0ae8pmxogTKEjsPxyud9BdO2F2WdBYGNmezc="},{"name":"runtime-19-1566b0ef22b45fe0.js","integrity":"sha256-FWaw7yK0X+BlwmH3EU58hNkEqNL0xOJMKZzJwElbul8="},{"name":"runtime-20-9eea8cc4d9549227.js","integrity":"sha256-nuqMxNlUkic+80Yx7lkI7tzUye0ywgaw67VKB1Pa/Ug="},{"name":"runtime-21-2a223b77f34c44de.js","integrity":"sha256-KiI7d/NMRN4VYbJ2f74mZE4P6ddVDicySvu2new8J5c="},{"name":"runtime-22-fbb2fde8ed29c911.js","integrity":"sha256-+7L96O0pyREjkkx8MmP2n8QZXh7uqtEdjQjaLZp1aQ4="},{"name":"runtime-23-fd65d8680c047bff.js","integrity":"sha256-/WXYaAwEe//y7ntWFGfJ2Pz0erBxA9gO8mdJt1/r0Ic="},{"name":"runtime-24-2dc103257535af77.js","integrity":"sha256-LcEDJXU1r3eRWl6jFXk4OeizFLI9CLyq/9t/KWNUU1A="},{"name":"runtime-25-1da01ad881a579de.js","integrity":"sha256-HaAa2IGled4cOO5SyqSJd2RilC256dUyHz/uZ85W6bM="}];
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