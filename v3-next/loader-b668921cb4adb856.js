"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-bdfc7c0814bf9d18.js","hash":"bdfc7c0814bf9d18e392b3138c71d1190f3b565e4e0fe83b56e1469266d9218e"},{"name":"auth-430626bdc56da2d4.js","hash":"430626bdc56da2d40d25bbeb44d71fe3018ed4478b4d833f2eceec383b39d018"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-b40ada4274bcd893.js","hash":"b40ada4274bcd8933ad9ef7e6be90b0ca03b3f7a79825c80975a0367eaa83b47"},{"name":"domain-2-0c5672f8a481c547.js","hash":"0c5672f8a481c547b8e474ee82bc93be588d3a2477ad848cb4f2ffdf2105b3f7"},{"name":"pages-1-5066867ed1bc621e.js","hash":"5066867ed1bc621e7cda848d23d3952530a6f2fb60ad2865c6ef9c268df36202"},{"name":"pages-2-4c8c35f3e83d79dd.js","hash":"4c8c35f3e83d79dd426bef6dd17af38edbc11d8398d79457f9febfedfe5ec889"},{"name":"pages-3-2a0b121f51435e8a.js","hash":"2a0b121f51435e8ac7c5f14910ce1845af623c9aa6b18a9c40d3d5cf0f90f24d"},{"name":"pages-4-97753d20ea7ad472.js","hash":"97753d20ea7ad4727fbf325ab86cd5b36a13193c838bef69cb65c1f3f56286a9"},{"name":"pages-5-9010532ee1a4590f.js","hash":"9010532ee1a4590f1605bdf8ab0e2b2a4f28ebc232460ee68633d03d2150448a"},{"name":"pages-6-244edc51ce82c86d.js","hash":"244edc51ce82c86d8f4d13e9ac54ab8a8a5b37427b65177d8d4e6317c455264f"},{"name":"settings-d518fc50a85e6d27.js","hash":"d518fc50a85e6d27bd8940f9259162cca04e565fc4c7f29072a45f4b1d23cd72"},{"name":"shared-da6c461385a0bd47.js","hash":"da6c461385a0bd47f40c23ab821ac73a47b424d5416b3f28828a11545cf5c71a"},{"name":"tickets-7015bf50880192a1.js","hash":"7015bf50880192a13c59b1f00809050b02ce4754e8b11272914ae1f473fea450"},{"name":"startup-1-dba12d525e3b5c81.js","hash":"dba12d525e3b5c81c771c534480288505957ded9a54a35866c5ddd123b84d176"},{"name":"startup-2-76775cdf21f831cf.js","hash":"76775cdf21f831cf59726f0913ef9222eb0df2f4f5425f5f1451da29bfe3d4e8"},{"name":"startup-3-7113ad87b0ea93b1.js","hash":"7113ad87b0ea93b164300058092066b2625dfe73e6d637f5f47d1d57cf745f24"}], program=[{"name":"app-bdfc7c0814bf9d18.js","integrity":"sha256-vfx8CBS/nRjjkrMTjHHRGQ87Vl5OD+g7VuFGkmbZIY4="},{"name":"auth-430626bdc56da2d4.js","integrity":"sha256-QwYmvcVtotQNJbvrRNcf4wGO1EeLTYM/Ls7sODs50Bg="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-b40ada4274bcd893.js","integrity":"sha256-tAraQnS82JM62e9+a+kLDKA7P3p5glyAl1oDZ+qoO0c="},{"name":"domain-2-0c5672f8a481c547.js","integrity":"sha256-DFZy+KSBxUe45HTugryTvliNOiR3rYSMtPL/3yEFs/c="},{"name":"pages-1-5066867ed1bc621e.js","integrity":"sha256-UGaGftG8Yh582oSNI9OVJTCm8vtgrShlxu+cJo3zYgI="},{"name":"pages-2-4c8c35f3e83d79dd.js","integrity":"sha256-TIw18+g9ed1Ca+9t0XrzjtvBHYOY15RX+f6/7f5eyIk="},{"name":"pages-3-2a0b121f51435e8a.js","integrity":"sha256-KgsSH1FDXorHxfFJEM4YRa9iPJqmsYqcQNPVzw+Q8k0="},{"name":"pages-4-97753d20ea7ad472.js","integrity":"sha256-l3U9IOp61HJ/vzJauGzVs2oTGTyDi+9py2XB8/Vihqk="},{"name":"pages-5-9010532ee1a4590f.js","integrity":"sha256-kBBTLuGkWQ8WBb34qw4rKk8o68IyRg7mhjPQPSFQRIo="},{"name":"pages-6-244edc51ce82c86d.js","integrity":"sha256-JE7cUc6CyG2PTRPprFSriopbN0J7ZRd9jU5jF8RVJk8="},{"name":"settings-d518fc50a85e6d27.js","integrity":"sha256-1Rj8UKhebSe9iUD5JZFizKBOVl/Ex/KQcqRfSx0jzXI="},{"name":"shared-da6c461385a0bd47.js","integrity":"sha256-2mxGE4WgvUf0DCOrghrHOke0JNVBaz8ogooRVFz1xxo="},{"name":"tickets-7015bf50880192a1.js","integrity":"sha256-cBW/UIgBkqE8WbHwCAkFCwLOR1TosRJykUrh9HP+pFA="},{"name":"startup-1-dba12d525e3b5c81.js","integrity":"sha256-26EtUl47XIHHccU0SAKIUFlX3tmlSjWGbF3dEjuE0XY="},{"name":"startup-2-76775cdf21f831cf.js","integrity":"sha256-dndc3yH4Mc9Zcm8JE++SIusN8vT1Ql9fFFHaKb/j1Og="},{"name":"startup-3-7113ad87b0ea93b1.js","integrity":"sha256-cROth7Dqk7FkMABYCSBmsmJd/nPm1jf19H0dV890XyQ="}];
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