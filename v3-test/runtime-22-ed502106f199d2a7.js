"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-d6bd64fb8d0b0302.css","hash":"d6bd64fb8d0b030256512de1a5fe5af780e21124b5051e8f2f1b898f6d7004e0"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-2b33ba6f382ead63.js","hash":"2b33ba6f382ead63843e0060779182dcf0ecfc6d8c63f909bc62cf14ecf1d287"},{"name":"runtime-15-6f9244020b77932b.js","hash":"6f9244020b77932b8e748e0cbb9f3e1790e59e609d135a34a56675d901f84bf1"},{"name":"runtime-16-99d5d1abee65bb92.js","hash":"99d5d1abee65bb9276fc91b887a97bb41ad2b625e8fb89f104b08181f9553daa"},{"name":"runtime-17-3f89b8cbf6271274.js","hash":"3f89b8cbf62712749fee85954fdc7e05d43cdd9a479fcd63c4a97c6f223a9ef9"},{"name":"runtime-18-dbe54c4b9321dc84.js","hash":"dbe54c4b9321dc8450994a0e52dd98dfcf2e5d24349bd6e32ce7345c07c76636"},{"name":"runtime-19-deb87c266f6053ec.js","hash":"deb87c266f6053ecbfd4fed40239b6bfe6eb2913da0b17875b4dc4e53ff49e65"},{"name":"runtime-20-6415e8dab358254e.js","hash":"6415e8dab358254ebbcd99632d30b6de1e16d2dad1a3c227776c61cb950cfd72"},{"name":"runtime-21-9538f4308fededf4.js","hash":"9538f4308fededf43768bf09189b3a521478632a23fe3117da3f9d941fac6fb9"}], program=[{"name":"runtime-14-2b33ba6f382ead63.js","integrity":"sha256-KzO6bzgurWOEPgBgd5GC3PDs/G2MY/kJvGLPFOzx0oc="},{"name":"runtime-15-6f9244020b77932b.js","integrity":"sha256-b5JEAgt3kyuOdI4Mu58+F5DlnmCdE1o0pWZ12QH4S/E="},{"name":"runtime-16-99d5d1abee65bb92.js","integrity":"sha256-mdXRq+5lu5J2/JG4h6l7tBrStiXo+4nxBLCBgflVPao="},{"name":"runtime-17-3f89b8cbf6271274.js","integrity":"sha256-P4m4y/YnEnSf7oWVT9x+BdQ83ZpHn81jxKl8byI6nvk="},{"name":"runtime-18-dbe54c4b9321dc84.js","integrity":"sha256-2+VMS5Mh3IRQmUoOUt2Y388uXSQ0m9bjLOc0XAfHZjY="},{"name":"runtime-19-deb87c266f6053ec.js","integrity":"sha256-3rh8Jm9gU+y/1P7UAjm2v+brKRPaCxeHW03E5T/0nmU="},{"name":"runtime-20-6415e8dab358254e.js","integrity":"sha256-ZBXo2rNYJU67zZljLTC23h4W0trRo8Ind2xhy5UM/XI="},{"name":"runtime-21-9538f4308fededf4.js","integrity":"sha256-lTj0MI/t7fQ3aL8JGJs6UhR4Yyoj/jEX2j+dlB+sb7k="}];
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