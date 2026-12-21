"use strict";
 (function(){
 const assets=[{"name":"runtime-01-96be7b414b040b10.css","hash":"96be7b414b040b102049949b7faaf2c650d01ea7798b15b2229c0be285c9d1f1"},{"name":"runtime-02-d6bd64fb8d0b0302.css","hash":"d6bd64fb8d0b030256512de1a5fe5af780e21124b5051e8f2f1b898f6d7004e0"},{"name":"runtime-03-cbb4d6b9ec85128e.css","hash":"cbb4d6b9ec85128e64de62936b7b09db7e68145c223168e4d70be38dd4ca4822"},{"name":"runtime-04-030743acdd652350.css","hash":"030743acdd65235091cc1b7daef9d66674d372cdedb9353120b68417b882b3d2"},{"name":"runtime-05-5d44a8860359cd69.css","hash":"5d44a8860359cd69c93bdd136045a94fa6d27bd78beea3801627c2fd973ab4ec"},{"name":"runtime-06-19b3db7e2687601a.css","hash":"19b3db7e2687601af6fcd9a604b648e7ced45e2fecbadb2acbb195bd5fd2a6fc"},{"name":"runtime-07-71c35fd15253b609.css","hash":"71c35fd15253b6090054096d7734d0851b128b69e674f9524b0cc6a5092b29e1"},{"name":"runtime-08-3b6a5ec5e60ad9b7.css","hash":"3b6a5ec5e60ad9b7ae1187a10210c371f8aee55d5024e9673df25ce4e60072d9"},{"name":"runtime-09-343bb61ff3b696d2.css","hash":"343bb61ff3b696d2cdf193e8aac5caf837c7d80b4cfd19307da016e1af1e18b1"},{"name":"runtime-10-7a0900208844dfc8.css","hash":"7a0900208844dfc8be072dabd39cdf159e51998f99c7b0e95a301b72122ad862"},{"name":"runtime-11-a4ffad682cf9a0f9.css","hash":"a4ffad682cf9a0f9f6ae7752571cc6c0e5c8049f136c31dd5a5a4c1ded76051b"},{"name":"runtime-12-40472a28b5d51233.css","hash":"40472a28b5d512338bb2da485e5b8133610ad5e97f5417bf01c20808b07565b2"},{"name":"runtime-13-ebc928f70ddb6d8b.css","hash":"ebc928f70ddb6d8b7f2039b9054f7004a5febe00470f1af0cd54d66ac83df376"},{"name":"runtime-14-136863f79bf8127e.css","hash":"136863f79bf8127ebc3d582154e3ca7bd960209aaa57b9e3a1250a9d36565741"},{"name":"runtime-15-061859d783d75526.js","hash":"061859d783d755267c9c55e220b94bf0a5e2a2c279f4045deabbffc5b5e94392"},{"name":"runtime-16-57f1f54dc12e29dc.js","hash":"57f1f54dc12e29dc9cbdd195fbd92bcd4a66b467c049bdc856ea71f832e2931f"},{"name":"runtime-17-e750a1c3e14928a4.js","hash":"e750a1c3e14928a481f0af178bfc33edff7622c21a53157ae1e2f467e6010e38"},{"name":"runtime-18-edd75b7887eda00e.js","hash":"edd75b7887eda00e0576d5d6dad9aa530002d79aa5ebbffcddbc301b3568b227"},{"name":"runtime-19-49203bd950b44550.js","hash":"49203bd950b445509dd7a7ec9a4864eacc77f704321e05207be75bc0537687ab"},{"name":"runtime-20-1446beaa05118197.js","hash":"1446beaa05118197e234d51c5f16532aad000a7adda438e107fd9bc9f5c9c62b"},{"name":"runtime-21-29523391f6d14810.js","hash":"29523391f6d14810a8fbca7735f6ecce4974bac44cd57c9bf1392663e5338153"},{"name":"runtime-22-f7de52ad9dbf4315.js","hash":"f7de52ad9dbf431590c9b7b1db02aaec2d0fb80903c04ba16f13beb9207856a5"},{"name":"runtime-23-108e9acbd9a9a4f3.js","hash":"108e9acbd9a9a4f3157f843afe45e6e24863c3cec7db8677d08bd8b76fdababc"}], program=[{"name":"runtime-15-061859d783d75526.js","integrity":"sha256-BhhZ14PXVSZ8nFXiILlL8KXiosJ59ARd6rv/xbXpQ5I="},{"name":"runtime-16-57f1f54dc12e29dc.js","integrity":"sha256-V/H1TcEuKdycvdGV+9krzUpmtGfASb3IVupx+DLikx8="},{"name":"runtime-17-e750a1c3e14928a4.js","integrity":"sha256-51Chw+FJKKSB8K8Xi/wz7f92IsIaUxV64eL0Z+YBDjg="},{"name":"runtime-18-edd75b7887eda00e.js","integrity":"sha256-7ddbeIftoA4FdtXW2tmqUwAC15ql67/83bwwGzVosic="},{"name":"runtime-19-49203bd950b44550.js","integrity":"sha256-SSA72VC0RVCd16fsmkhk6sx39wQyHgUge+dbwFN2h6s="},{"name":"runtime-20-1446beaa05118197.js","integrity":"sha256-FEa+qgURgZfiNNUcXxZTKq0ACnrdpDjhB/2byfXJxis="},{"name":"runtime-21-29523391f6d14810.js","integrity":"sha256-KVIzkfbRSBCo+8p3Nfbszkl0usRM1Xyb8TkmY+UzgVM="},{"name":"runtime-22-f7de52ad9dbf4315.js","integrity":"sha256-995SrZ2/QxWQybex2wKq7C0PuAkDwEuhbxO+uSB4VqU="},{"name":"runtime-23-108e9acbd9a9a4f3.js","integrity":"sha256-EI6ay9mppPMVf4Q6/kXm4khjw87H24Z30IvYt2/aurw="}];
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