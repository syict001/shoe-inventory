"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-51defa87bb4d4193.css","hash":"51defa87bb4d41937741681093d36f693b240eb0a298a37634bae06d81cb2b27"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-c9d7c425ddb07453.js","hash":"c9d7c425ddb07453518b1739b5dfd62f0bd95f8bcac9e0d65b7185cc5624b083"},{"name":"runtime-15-a8fdec3c8b954cab.js","hash":"a8fdec3c8b954cab514c4dff7d06c75eb5c36118e4e2dc054f197869e5a72a87"},{"name":"runtime-16-99d5d1abee65bb92.js","hash":"99d5d1abee65bb9276fc91b887a97bb41ad2b625e8fb89f104b08181f9553daa"},{"name":"runtime-17-3f89b8cbf6271274.js","hash":"3f89b8cbf62712749fee85954fdc7e05d43cdd9a479fcd63c4a97c6f223a9ef9"},{"name":"runtime-18-e9b085c2476c06be.js","hash":"e9b085c2476c06be3557acbc62191d8e6ab452052f2b4b99fc3e471b42bcd2d6"},{"name":"runtime-19-fb86356dfd1d16e7.js","hash":"fb86356dfd1d16e73f8fc9c3f20b0ad6d978bcf60db1820402c39847a4239370"},{"name":"runtime-20-55b679d0592f0cdf.js","hash":"55b679d0592f0cdfa882e04587b1964828b7e8a94dcf83c1734373da6dedad99"},{"name":"runtime-21-dffc0d387f024aea.js","hash":"dffc0d387f024aeafe5728c90447c93eac311875956024b0754dc440c326f514"}], program=[{"name":"runtime-14-c9d7c425ddb07453.js","integrity":"sha256-ydfEJd2wdFNRixc5td/WLwvZX4vKyeDWW3GFzFYksIM="},{"name":"runtime-15-a8fdec3c8b954cab.js","integrity":"sha256-qP3sPIuVTKtRTE3/fQbHXrXDYRjk4twFTxl4aeWnKoc="},{"name":"runtime-16-99d5d1abee65bb92.js","integrity":"sha256-mdXRq+5lu5J2/JG4h6l7tBrStiXo+4nxBLCBgflVPao="},{"name":"runtime-17-3f89b8cbf6271274.js","integrity":"sha256-P4m4y/YnEnSf7oWVT9x+BdQ83ZpHn81jxKl8byI6nvk="},{"name":"runtime-18-e9b085c2476c06be.js","integrity":"sha256-6bCFwkdsBr41V6y8Yhkdjmq0UgUvK0uZ/D5HG0K80tY="},{"name":"runtime-19-fb86356dfd1d16e7.js","integrity":"sha256-+4Y1bf0dFuc/j8nD8gsK1tl4vPYNsYIEAsOYR6Qjk3A="},{"name":"runtime-20-55b679d0592f0cdf.js","integrity":"sha256-VbZ50FkvDN+oguBFh7GWSCi36KlNz4PBc0Nz2m3trZk="},{"name":"runtime-21-dffc0d387f024aea.js","integrity":"sha256-3/wNOH8CSur+VyjJBEfJPqwxGHWVYCSwdU3EQMMm9RQ="}];
 if(window.__bailingSplitState==="failed")return;
 window.__bailingSplitState="starting";
 let failed=false, done=false;
 const body=document.body, text=()=>document.getElementById("appBootMessage");
 const savedInert=body.inert;
 body.inert=true;
 function lock(e){if(!done){e.preventDefault();e.stopImmediatePropagation();}}
 for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.addEventListener(event,lock,true);
 function fail(message){failed=true;done=false;window.__bailingSplitState="failed";body.inert=true;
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
  const element=document.createElement("script"),timer=setTimeout(()=>reject(Error("script timeout "+a.name)),15000);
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
   done=true;window.__bailingSplitState="ready";body.inert=savedInert;
   for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.removeEventListener(event,lock,true);
  } catch(err){fail(err.message);}
 })();
 }());