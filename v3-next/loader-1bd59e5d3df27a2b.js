"use strict";
 (function(){
 const assets=[{"name":"app-75584b9165eb5c3c.css","hash":"75584b9165eb5c3c562193d29b9256747decbac49091badd38280433fc064f9f"},{"name":"app-836a179d6a6f8f41.js","hash":"836a179d6a6f8f41477d01bbc58a87cd8c110b2ff5209d4098bfb88a6f9713a9"},{"name":"auth-e4c34fd93b4480cd.js","hash":"e4c34fd93b4480cdc1f1d0398c18bc1b21579bc15c9a976b020d5b2cda039cc1"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-c90317f366ce5d87.js","hash":"c90317f366ce5d8754ad7aaeab49a699ff3e4f154e5d960310097b2118dfe612"},{"name":"domain-2-48e2c0883f18d63d.js","hash":"48e2c0883f18d63dc89a9aaab7cdc92c8f8479c71c7db0842c123762c57ed7cc"},{"name":"pages-1-a959a0782b1d3282.js","hash":"a959a0782b1d3282ff66c048361ec040ec3748fdc4bfa1d648658bfcc47703d7"},{"name":"pages-2-6d7f36a15f0c4291.js","hash":"6d7f36a15f0c42918c2b259b2edc58407fba80ebedbf37dfe6b8b1386699d02c"},{"name":"pages-3-33892cab0a42d425.js","hash":"33892cab0a42d4250475df96558938fddae1068120b241c4ce4626361a7fd4d5"},{"name":"pages-4-ba8b8f30ca6d6579.js","hash":"ba8b8f30ca6d65795b2d23a3a4b4a704d40966df9ac3e8af1c329be1d9cda4a5"},{"name":"pages-5-7531e5cf2eeda8c9.js","hash":"7531e5cf2eeda8c9d122299b10e9e7f88d09b090b13dae4d5e2f894f576b0f75"},{"name":"pages-6-00611eb9c4cf2f21.js","hash":"00611eb9c4cf2f210275d22f0cfb6d021eb94a4d473a3a9625937ee03cb65c2e"},{"name":"pages-7-111a7341be2db6d1.js","hash":"111a7341be2db6d1fa5e14a68174957e2f89bb3a0bae3420301fbd7b03f236dd"},{"name":"settings-b17c8b31ed13e501.js","hash":"b17c8b31ed13e50158f54281e38eef1b539efe1f13ebe8e1cfa2f3d9b2da0f52"},{"name":"shared-df50d3eb1b6e8690.js","hash":"df50d3eb1b6e86905953807857eb8971a8d0c61db660949dec79c5ef82b7ac8b"},{"name":"tickets-ba9c56a372d375f8.js","hash":"ba9c56a372d375f8d3131ffcd616f82ef951847cd8669d52a5ac34620eff2b9e"},{"name":"startup-1-5f1cb3ac1e550a58.js","hash":"5f1cb3ac1e550a580aedc976da654e6c08a2ec8875af2aa432801e3dbae1e8c7"},{"name":"startup-2-77aa365fdf77e035.js","hash":"77aa365fdf77e035e1f4e8d9a375d79eafa5e0758e6aa14fe812797f76027b02"},{"name":"startup-3-d5fe2ab991083de8.js","hash":"d5fe2ab991083de872b0edef72e23c1fff8c4828359f1959738f53e4e3100cae"},{"name":"startup-4-70fbb672c01e99ee.js","hash":"70fbb672c01e99ee2ff8592710c9f099c6fa5cb0e070b145bd34ebaeac08288d"}], program=[{"name":"app-836a179d6a6f8f41.js","integrity":"sha256-g2oXnWpvj0FHfQG7xYqHzYwRCy/1IJ1AmL+4im+XE6k="},{"name":"auth-e4c34fd93b4480cd.js","integrity":"sha256-5MNP2TtEgM3B8dA5jBi8GyFXm8FcmpdrAg1bLNoDnME="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-c90317f366ce5d87.js","integrity":"sha256-yQMX82bOXYdUrXquq0mmmf8+TxVOXZYDEAl7IRjf5hI="},{"name":"domain-2-48e2c0883f18d63d.js","integrity":"sha256-SOLAiD8Y1j3Impqqt83JLI+EecccfbCELBI3YsV+18w="},{"name":"pages-1-a959a0782b1d3282.js","integrity":"sha256-qVmgeCsdMoL/ZsBINh7AQOw3SP3Ev6HWSGWL/MR3A9c="},{"name":"pages-2-6d7f36a15f0c4291.js","integrity":"sha256-bX82oV8MQpGMKyWbLtxYQH+6gOvtvzff5rixOGaZ0Cw="},{"name":"pages-3-33892cab0a42d425.js","integrity":"sha256-M4ksqwpC1CUEdd+WVYk4/drhBoEgskHEzkYmNhp/1NU="},{"name":"pages-4-ba8b8f30ca6d6579.js","integrity":"sha256-uouPMMptZXlbLSOjpLSnBNQJZt+aw+ivHDKb4dnNpKU="},{"name":"pages-5-7531e5cf2eeda8c9.js","integrity":"sha256-dTHlzy7tqMnRIimbEOnn+I0JsJCxPa5NXi+JT1drD3U="},{"name":"pages-6-00611eb9c4cf2f21.js","integrity":"sha256-AGEeucTPLyECddIvDPttAh65Sk1HOjqWJZN+4Dy2XC4="},{"name":"pages-7-111a7341be2db6d1.js","integrity":"sha256-ERpzQb4tttH6XhSmgXSVfi+JuzoLrjQgMB+9ewPyNt0="},{"name":"settings-b17c8b31ed13e501.js","integrity":"sha256-sXyLMe0T5QFY9UKB447vG1Oe/h8T6+jhz6Lz2bLaD1I="},{"name":"shared-df50d3eb1b6e8690.js","integrity":"sha256-31DT6xtuhpBZU4B4V+uJcajQxh22YJSd7HnF74K3rIs="},{"name":"tickets-ba9c56a372d375f8.js","integrity":"sha256-upxWo3LTdfjTEx/81hb4LvlRhHzYZp1Spaw0Yg7/K54="},{"name":"startup-1-5f1cb3ac1e550a58.js","integrity":"sha256-XxyzrB5VClgK7cl22mVObAii7Ih1ryqkMoAePbrh6Mc="},{"name":"startup-2-77aa365fdf77e035.js","integrity":"sha256-d6o2X9934DXh9OjZo3XXnq+l4HWOaqFP6BJ5f3YCewI="},{"name":"startup-3-d5fe2ab991083de8.js","integrity":"sha256-1f4quZEIPehysO3vcuI8H/+MSCg1nxlZc49T5OMQDK4="},{"name":"startup-4-70fbb672c01e99ee.js","integrity":"sha256-cPu2csAeme4v+FknEMnwmcb6XLDgcLFFvTTrrqwIKI0="}];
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