"use strict";
 (function(){
 const assets=[{"name":"app-99e9a9b8341a1849.css","hash":"99e9a9b8341a18492e627a146a2a362d40c5267ff1c062fedadcd4a76a7ccaae"},{"name":"app-836a179d6a6f8f41.js","hash":"836a179d6a6f8f41477d01bbc58a87cd8c110b2ff5209d4098bfb88a6f9713a9"},{"name":"auth-e4c34fd93b4480cd.js","hash":"e4c34fd93b4480cdc1f1d0398c18bc1b21579bc15c9a976b020d5b2cda039cc1"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-c90317f366ce5d87.js","hash":"c90317f366ce5d8754ad7aaeab49a699ff3e4f154e5d960310097b2118dfe612"},{"name":"domain-2-48e2c0883f18d63d.js","hash":"48e2c0883f18d63dc89a9aaab7cdc92c8f8479c71c7db0842c123762c57ed7cc"},{"name":"pages-1-4298467e1a931822.js","hash":"4298467e1a931822b71745a412fd4d529b9d2bd4f0881c64a0ef25bf14860704"},{"name":"pages-2-581519dcba264850.js","hash":"581519dcba264850ae7161cb14fcc734f3bf77a3f06ea8965bbe6cf315b2be35"},{"name":"pages-3-430c12ca40db8490.js","hash":"430c12ca40db849011022b82a872daa083b92fae03488bf5c9543a418f74a22b"},{"name":"pages-4-6c92a1a5f1e9ee4d.js","hash":"6c92a1a5f1e9ee4df11e49b24acab6936a5b0b2a4101b7ca4ec302b053ede3af"},{"name":"pages-5-8a804647a623ad20.js","hash":"8a804647a623ad20360f68ddad85a7c6e3bf2c055d0fb6e1a211c0e72684bff3"},{"name":"pages-6-4ef6eedaa5965c88.js","hash":"4ef6eedaa5965c8802ee57edfe459fa6a9b6ab7e02c7100f311dbb9001f828fb"},{"name":"settings-b17c8b31ed13e501.js","hash":"b17c8b31ed13e50158f54281e38eef1b539efe1f13ebe8e1cfa2f3d9b2da0f52"},{"name":"shared-df50d3eb1b6e8690.js","hash":"df50d3eb1b6e86905953807857eb8971a8d0c61db660949dec79c5ef82b7ac8b"},{"name":"tickets-ba9c56a372d375f8.js","hash":"ba9c56a372d375f8d3131ffcd616f82ef951847cd8669d52a5ac34620eff2b9e"},{"name":"startup-1-034d55adaf7d1806.js","hash":"034d55adaf7d1806c25f78cbfb380f9e01a54d584f83a410ecf7d7e3f4262de8"},{"name":"startup-2-dd4b8d5504526acf.js","hash":"dd4b8d5504526acf3b07023ea91480eb2bd9c6a4abeaa5cdbb2b34bcede87a11"},{"name":"startup-3-d5fe2ab991083de8.js","hash":"d5fe2ab991083de872b0edef72e23c1fff8c4828359f1959738f53e4e3100cae"},{"name":"startup-4-70fbb672c01e99ee.js","hash":"70fbb672c01e99ee2ff8592710c9f099c6fa5cb0e070b145bd34ebaeac08288d"}], program=[{"name":"app-836a179d6a6f8f41.js","integrity":"sha256-g2oXnWpvj0FHfQG7xYqHzYwRCy/1IJ1AmL+4im+XE6k="},{"name":"auth-e4c34fd93b4480cd.js","integrity":"sha256-5MNP2TtEgM3B8dA5jBi8GyFXm8FcmpdrAg1bLNoDnME="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-c90317f366ce5d87.js","integrity":"sha256-yQMX82bOXYdUrXquq0mmmf8+TxVOXZYDEAl7IRjf5hI="},{"name":"domain-2-48e2c0883f18d63d.js","integrity":"sha256-SOLAiD8Y1j3Impqqt83JLI+EecccfbCELBI3YsV+18w="},{"name":"pages-1-4298467e1a931822.js","integrity":"sha256-QphGfhqTGCK3F0WkEv1NUpudK9TwiBxkoO8lvxSGBwQ="},{"name":"pages-2-581519dcba264850.js","integrity":"sha256-WBUZ3LomSFCucWHLFPzHNPO/d6PwbqiWW75s8xWyvjU="},{"name":"pages-3-430c12ca40db8490.js","integrity":"sha256-QwwSykDbhJARAiuCqHLaoIO5L64DSIv1yVQ6QY90ois="},{"name":"pages-4-6c92a1a5f1e9ee4d.js","integrity":"sha256-bJKhpfHp7k3xHkmySsq2k2pbCypBAbfKTsMCsFPt468="},{"name":"pages-5-8a804647a623ad20.js","integrity":"sha256-ioBGR6YjrSA2D2jdrYWnxuO/LAVdD7bhohHA5yaEv/M="},{"name":"pages-6-4ef6eedaa5965c88.js","integrity":"sha256-Tvbu2qWWXIgC7lft/kWfpqm2q34CxxAPMR27kAH4KPs="},{"name":"settings-b17c8b31ed13e501.js","integrity":"sha256-sXyLMe0T5QFY9UKB447vG1Oe/h8T6+jhz6Lz2bLaD1I="},{"name":"shared-df50d3eb1b6e8690.js","integrity":"sha256-31DT6xtuhpBZU4B4V+uJcajQxh22YJSd7HnF74K3rIs="},{"name":"tickets-ba9c56a372d375f8.js","integrity":"sha256-upxWo3LTdfjTEx/81hb4LvlRhHzYZp1Spaw0Yg7/K54="},{"name":"startup-1-034d55adaf7d1806.js","integrity":"sha256-A01Vra99GAbCX3jL+zgPngGlTVhPg6QQ7PfX4/QmLeg="},{"name":"startup-2-dd4b8d5504526acf.js","integrity":"sha256-3UuNVQRSas87BwI+qRSA6yvZxqSr6qXNuys0vO3oehE="},{"name":"startup-3-d5fe2ab991083de8.js","integrity":"sha256-1f4quZEIPehysO3vcuI8H/+MSCg1nxlZc49T5OMQDK4="},{"name":"startup-4-70fbb672c01e99ee.js","integrity":"sha256-cPu2csAeme4v+FknEMnwmcb6XLDgcLFFvTTrrqwIKI0="}];
 if(window.__bailingSplitState==="failed")return;
 window.__bailingSplitState="starting";
 let failed=false, done=false;
 const body=document.body, text=()=>document.getElementById("appBootMessage");
 const savedInert=body.inert;
 body.inert=true;
 function lock(e){if(!done){e.preventDefault();e.stopImmediatePropagation();}}
 for(const event of ["click","submit","keydown","touchstart","pointerdown"])document.addEventListener(event,lock,true);
 function fail(message){if(failed)return;failed=true;done=false;window.__bailingSplitState="failed";body.inert=true;
 delete window.__bailingStartTestApp;
 // 手机里留着旧页面时，旧文件已被新版换掉：换个地址重开一次，仍失败才提示。
 if(typeof window.__bailingReopen==="function"&&window.__bailingReopen())return;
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