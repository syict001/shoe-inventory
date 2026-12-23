"use strict";
 (function(){
 const assets=[{"name":"app-92fd4d15aac5b51c.css","hash":"92fd4d15aac5b51c46489a15806c31fcca19ce92d0d7d6ea4de5b8f9e3ab5e2a"},{"name":"app-bdfc7c0814bf9d18.js","hash":"bdfc7c0814bf9d18e392b3138c71d1190f3b565e4e0fe83b56e1469266d9218e"},{"name":"auth-0e624fe2bd1615b2.js","hash":"0e624fe2bd1615b2c12850e78fa82cc0200b2246e01ceb3c057486c200b4b6b9"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-d068e1d9aa63b245.js","hash":"d068e1d9aa63b245874dd3788ca889c4e7a16831adafce25205b17cf3424add9"},{"name":"domain-2-c48bcac4890bec1c.js","hash":"c48bcac4890bec1c3c99ebc9006535a93d58a2d9483a1192e5c073f0c2ddb0b7"},{"name":"pages-1-b1727089d6e9c672.js","hash":"b1727089d6e9c672f0e05e67a12dc647140a7ebfe551bcc42e475e9e926f8a47"},{"name":"pages-2-fa7e1235ad80ae82.js","hash":"fa7e1235ad80ae8229351c32580356b31edba05ab331780fb62c90da260864ab"},{"name":"pages-3-60f794031b8d1a91.js","hash":"60f794031b8d1a91938158ed11cd8867627a69ab71340b36e6e07d2e9caf0526"},{"name":"pages-4-dcda5c5900c477c3.js","hash":"dcda5c5900c477c36f344b48841672cdb18efc94579eba402cf3a00eb411b61a"},{"name":"pages-5-59d58c931a88c221.js","hash":"59d58c931a88c221aca2ab43dff4506c9a8e84eb2df2e35de4130ec2646d0dee"},{"name":"pages-6-edc3861b9d6b4e6f.js","hash":"edc3861b9d6b4e6f549695b42d5789ebfe259c5aafa88530e4c90aa8b5c8dc5e"},{"name":"settings-a183e73a92c6584a.js","hash":"a183e73a92c6584a9a346f6fa5309c544b87c1947a45d296cc7ee8d39ab76cfc"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-8c0e74c85618e329.js","hash":"8c0e74c85618e329e7a2eca7ea54ff73517e83fb0354844cc621914d807556e6"},{"name":"startup-1-e69ff879ebaaf3fe.js","hash":"e69ff879ebaaf3fe5d4ddde9355c739e6c386fe2f0ccad23905d46f0bdd7bd21"},{"name":"startup-2-2137025449e31319.js","hash":"2137025449e3131938063090f0af754282d8881961e055e970ed795b04ca7a16"},{"name":"startup-3-2f070b2debb529d9.js","hash":"2f070b2debb529d9455c10620e7422205be1c95136746d8b2f3f56adb45781ac"},{"name":"startup-4-8c37f4fd119fe1db.js","hash":"8c37f4fd119fe1db7439facdd9e1fef961dd50388186979a16e81901ee2bd527"}], program=[{"name":"app-bdfc7c0814bf9d18.js","integrity":"sha256-vfx8CBS/nRjjkrMTjHHRGQ87Vl5OD+g7VuFGkmbZIY4="},{"name":"auth-0e624fe2bd1615b2.js","integrity":"sha256-DmJP4r0WFbLBKFDnj6gswCALIkbgHOs8BXSGwgC0trk="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-d068e1d9aa63b245.js","integrity":"sha256-0Gjh2apjskWHTdN4jKiJxOehaDGtr84lIFsXzzQkrdk="},{"name":"domain-2-c48bcac4890bec1c.js","integrity":"sha256-xIvKxIkL7Bw8mevJAGU1qT1YotlIOhGS5cBz8MLdsLc="},{"name":"pages-1-b1727089d6e9c672.js","integrity":"sha256-sXJwidbpxnLw4F5noS3GRxQKfr/lUbzELkdenpJvikc="},{"name":"pages-2-fa7e1235ad80ae82.js","integrity":"sha256-+n4SNa2AroIpNRwyWANWsx7boFqzMXgPtiyQ2iYIZKs="},{"name":"pages-3-60f794031b8d1a91.js","integrity":"sha256-YPeUAxuNGpGTgVjtEc2IZ2J6aatxNAs25uB9LpyvBSY="},{"name":"pages-4-dcda5c5900c477c3.js","integrity":"sha256-3NpcWQDEd8NvNEtIhBZyzbGO/JRXnrpALPOgDrQRtho="},{"name":"pages-5-59d58c931a88c221.js","integrity":"sha256-WdWMkxqIwiGsoqtD3/RQbJqOhOst8uNd5BMOwmRtDe4="},{"name":"pages-6-edc3861b9d6b4e6f.js","integrity":"sha256-7cOGG51rTm9UlpW0LVeJ6/4lnFqvqIUw5MkKqLXI3F4="},{"name":"settings-a183e73a92c6584a.js","integrity":"sha256-oYPnOpLGWEqaNG9vpTCcVEuHwZR6RdKWzH7o05q3bPw="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-8c0e74c85618e329.js","integrity":"sha256-jA50yFYY4ynnouyn6lT/c1F+g/sDVIRMxiGRTYB1VuY="},{"name":"startup-1-e69ff879ebaaf3fe.js","integrity":"sha256-5p/4eeuq8/5dTd3pNVxznmw4b+LwzK0jkF1G8L3XvSE="},{"name":"startup-2-2137025449e31319.js","integrity":"sha256-ITcCVEnjExk4BjCQ8K91QoLYiBlh4FXpcO15WwTKehY="},{"name":"startup-3-2f070b2debb529d9.js","integrity":"sha256-LwcLLeu1KdlFXBBiDnQiIFvhyVE2dG2LLz9WrbRXgaw="},{"name":"startup-4-8c37f4fd119fe1db.js","integrity":"sha256-jDf0/RGf4dt0OfrN2eH++WHdUDiBhpeaFugZAe4r1Sc="}];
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