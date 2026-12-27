"use strict";
 (function(){
 const assets=[{"name":"app-59832c37a0d25fe9.css","hash":"59832c37a0d25fe9e71120420e5bc972115ce342d893894fc1b24e8bcb8240e0"},{"name":"app-c92f6c98b0df17d8.js","hash":"c92f6c98b0df17d8d44686048448b7db57a4742e3a0cf9c66825b808b88df74d"},{"name":"auth-bcee3f8d76d20283.js","hash":"bcee3f8d76d20283add396452898033ddb7c0d98cd9e98ca2ba8656353559607"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-f0f8aa2395a8a51f.js","hash":"f0f8aa2395a8a51f80ebef91ee8a60906ba9c4534881ceb188f3b85a82d48841"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-b734f70b3a39b05d.js","hash":"b734f70b3a39b05db2d34e85a82af9c654064282badb72bcda22d1043a1ac2fa"},{"name":"pages-2-8ad221fd921c17e8.js","hash":"8ad221fd921c17e8afecaccfeb40339e2e2b387112c99787d76554c41e4670ae"},{"name":"pages-3-831cb2fb9cc3d767.js","hash":"831cb2fb9cc3d76773b8376e15e980b6eb67436fd7839f474f183b6f1732fdb1"},{"name":"pages-4-f2fe4af154f2f7bd.js","hash":"f2fe4af154f2f7bd7e1c623e7142bfef9db78c28d4738299c38c10e93695ea5a"},{"name":"pages-5-44a90e96b350f9c2.js","hash":"44a90e96b350f9c2fc11c39815675d8d93b1f5d10c73310b093add92883faea6"},{"name":"pages-6-c65c976b62157a21.js","hash":"c65c976b62157a219317dd1f3b74bc625652a6c43f1dfc214032919b08c79c44"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-1401576c1ff6a8da.js","hash":"1401576c1ff6a8da053e86c31f76300db995255206093a750d70efa0df607ce9"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-a6a8424fedf2f968.js","hash":"a6a8424fedf2f968c2f573ccd6f0254b958dacdf6bd252a9ae12f2bca29307aa"},{"name":"startup-1-6919405a77c7be14.js","hash":"6919405a77c7be14122e98fdc4dc2709d6cd3df0bf1aaf82f2d6add2ef03f467"},{"name":"startup-2-3aa838b95db91d5f.js","hash":"3aa838b95db91d5fcc6e9812826af974262bea27b69572a028a90d8b528040bf"},{"name":"startup-3-f2fde556cf74d744.js","hash":"f2fde556cf74d74490a70fa7c2feae09155ca834c6d68e89d101162151cc3fcc"},{"name":"startup-4-2a20e9c1048cc001.js","hash":"2a20e9c1048cc001963c3fbf1771392d914b8587d6a9be2ad957d729063eb4ff"}], program=[{"name":"app-c92f6c98b0df17d8.js","integrity":"sha256-yS9smLDfF9jURoYEhEi321ekdC46DPnGaCW4CLiN900="},{"name":"auth-bcee3f8d76d20283.js","integrity":"sha256-vO4/jXbSAoOt05ZFKJgDPdt8DZjNnpjKK6hlY1NVlgc="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-f0f8aa2395a8a51f.js","integrity":"sha256-8PiqI5WopR+A6++R7opgkGupxFNIgc6xiPO4WoLUiEE="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-b734f70b3a39b05d.js","integrity":"sha256-tzT3Czo5sF2y006FqCr5xlQGQoK623K82iLRBDoawvo="},{"name":"pages-2-8ad221fd921c17e8.js","integrity":"sha256-itIh/ZIcF+iv7KzP60Azni4rOHESyZeH12VUxB5GcK4="},{"name":"pages-3-831cb2fb9cc3d767.js","integrity":"sha256-gxyy+5zD12dzuDduFemAtutnQ2/Xg59HTxg7bxcy/bE="},{"name":"pages-4-f2fe4af154f2f7bd.js","integrity":"sha256-8v5K8VTy971+HGI+cUK/7523jCjUc4KZw4wQ6TaV6lo="},{"name":"pages-5-44a90e96b350f9c2.js","integrity":"sha256-RKkOlrNQ+cL8EcOYFWddjZOx9dEMczELCTrdkog/rqY="},{"name":"pages-6-c65c976b62157a21.js","integrity":"sha256-xlyXa2IVeiGTF90fO3S8YlZSpsQ/HfwhQDKRmwjHnEQ="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-1401576c1ff6a8da.js","integrity":"sha256-FAFXbB/2qNoFPobDH3YwDbmVJVIGCTp1DXDvoN9gfOk="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-a6a8424fedf2f968.js","integrity":"sha256-pqhCT+3y+WjC9XPM1vAlS5WNrN9r0lKprhLyvKKTB6o="},{"name":"startup-1-6919405a77c7be14.js","integrity":"sha256-aRlAWnfHvhQSLpj9xNwnCdbNPfC/Gq+C8tat0u8D9Gc="},{"name":"startup-2-3aa838b95db91d5f.js","integrity":"sha256-Oqg4uV25HV/MbpgSgmr5dCYr6ie2lXKgKKkNi1KAQL8="},{"name":"startup-3-f2fde556cf74d744.js","integrity":"sha256-8v3lVs9010SQpw+nwv6uCRVcqDTG1o6J0QEWIVHMP8w="},{"name":"startup-4-2a20e9c1048cc001.js","integrity":"sha256-KiDpwQSMwAGWPD+/F3E5LZFLhYfWqb4q2VfXKQY+tP8="}];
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
   const options={cache:"default",credentials:"same-origin"};if(controller)options.signal=controller.signal;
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