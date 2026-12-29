"use strict";
 (function(){
 const assets=[{"name":"app-748b53f5fc196046.css","hash":"748b53f5fc196046ab09246856590cdcb0c56eff4422ec4db33299a0d7ba947f"},{"name":"app-b355d7e484ffe547.js","hash":"b355d7e484ffe547515c2b8df31a1cc70e2f3c9efe750b0d191b25a34872fe9e"},{"name":"auth-354bbea9e56e54a3.js","hash":"354bbea9e56e54a3c7f87a1225342ee71799a4622e07465db3099862bf392aa3"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-38034a9631e045dc.js","hash":"38034a9631e045dc27b25418cfd208730563ac7abc1e18c35f75d0361f4165ae"},{"name":"domain-2-9cccbc9c1184fdd3.js","hash":"9cccbc9c1184fdd38721fea794fd4ea40b9c603e996704cd6f047ce1c53b7bab"},{"name":"pages-1-dad7926e61bb974e.js","hash":"dad7926e61bb974ec8ca71119637184192325833892d0f03fd7bd5a1f1968df4"},{"name":"pages-2-02d6b19077ae3299.js","hash":"02d6b19077ae3299485b5867448006179af8f1980c88c370fab330ae56bf2d1d"},{"name":"pages-3-5912053b6636296a.js","hash":"5912053b6636296ab0971b193d53ab8a43a13e4197b423bcfe819a76520172df"},{"name":"pages-4-1ed030428ba01557.js","hash":"1ed030428ba015578ef0090d0a5895c571b42e449feab36d58da6c9e5fcfaeae"},{"name":"pages-5-f8def0829803c7a9.js","hash":"f8def0829803c7a95ae30f854d41c23178d0ef88cc356197c98584aae02144ed"},{"name":"pages-6-bfa154c034d69df4.js","hash":"bfa154c034d69df40162d231122a8b9fe29543eb22c5ee7685ec189c12340152"},{"name":"pages-7-dd6625f8669ccb3f.js","hash":"dd6625f8669ccb3fab456a1ee55be53e2d60b5e3a50df83faff993c7d965b66d"},{"name":"settings-9c216cfa3ce11eab.js","hash":"9c216cfa3ce11eab191d51528eca617e6f8f4ee13e90ef221b1ff4171f57fa72"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-1-8965d1b8ee98bce7.js","hash":"8965d1b8ee98bce7aad50a39f7c01fba934a9524cf3d7ee22d8dd1159a32fa3f"},{"name":"tickets-2-c661b3c197ff9cff.js","hash":"c661b3c197ff9cff13c293d9bcf14d9c9455a17a6a402cd172b494f4cfb29a35"},{"name":"startup-1-39592f72deb7cd2b.js","hash":"39592f72deb7cd2bae451ca27fe48520dc89492204eceb0631db18dc289b3799"},{"name":"startup-2-3ca6f77d92c0ed97.js","hash":"3ca6f77d92c0ed9781803db8c65fac04dae73d67c31b3a642795e7a63c1e5a58"},{"name":"startup-3-ce584187f969410f.js","hash":"ce584187f969410fc6727b4afb011e01ef59c602027cb7ee8eebda976a253af1"},{"name":"startup-4-2a4c57baae03c6f9.js","hash":"2a4c57baae03c6f93cb0f9cb26cb83db4c1bfc035b38725d21ffc5ca8eb5fd20"}], program=[{"name":"app-b355d7e484ffe547.js","integrity":"sha256-s1XX5IT/5UdRXCuN8xocxw4vPJ7+dQsNGRslo0hy/p4="},{"name":"auth-354bbea9e56e54a3.js","integrity":"sha256-NUu+qeVuVKPH+HoSJTQu5xeZpGIuB0ZdswmYYr85KqM="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-38034a9631e045dc.js","integrity":"sha256-OANKljHgRdwnslQYz9IIcwVjrHq8HhjDX3XQNh9BZa4="},{"name":"domain-2-9cccbc9c1184fdd3.js","integrity":"sha256-nMy8nBGE/dOHIf6nlP1OpAucYD6ZZwTNbwR84cU7e6s="},{"name":"pages-1-dad7926e61bb974e.js","integrity":"sha256-2teSbmG7l07IynERljcYQZIyWDOJLQ8D/XvVofGWjfQ="},{"name":"pages-2-02d6b19077ae3299.js","integrity":"sha256-AtaxkHeuMplIW1hnRIAGF5r48ZgMiMNw+rMwrla/LR0="},{"name":"pages-3-5912053b6636296a.js","integrity":"sha256-WRIFO2Y2KWqwlxsZPVOrikOhPkGXtCO8/oGadlIBct8="},{"name":"pages-4-1ed030428ba01557.js","integrity":"sha256-HtAwQougFVeO8AkNCliVxXG0LkSf6rNtWNpsnl/Prq4="},{"name":"pages-5-f8def0829803c7a9.js","integrity":"sha256-+N7wgpgDx6la4w+FTUHCMXjQ74jMNWGXyYWEquAhRO0="},{"name":"pages-6-bfa154c034d69df4.js","integrity":"sha256-v6FUwDTWnfQBYtIxEiqLn+KVQ+sixe52hewYnBI0AVI="},{"name":"pages-7-dd6625f8669ccb3f.js","integrity":"sha256-3WYl+Gacyz+rRWoe5VvlPi1gteOlDfg/r/mTx9lltm0="},{"name":"settings-9c216cfa3ce11eab.js","integrity":"sha256-nCFs+jzhHqsZHVFSjsphfm+PTuE+kO8iGx/0Fx9X+nI="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-1-8965d1b8ee98bce7.js","integrity":"sha256-iWXRuO6YvOeq1Qo598AfupNKlSTPPX7iLY3RFZoy+j8="},{"name":"tickets-2-c661b3c197ff9cff.js","integrity":"sha256-xmGzwZf/nP8TwpPZvPFNnJRVoXpqQCzRcrSU9M+ymjU="},{"name":"startup-1-39592f72deb7cd2b.js","integrity":"sha256-OVkvct63zSuuRRyif+SFINyJSSIE7OsGMdsY3CibN5k="},{"name":"startup-2-3ca6f77d92c0ed97.js","integrity":"sha256-PKb3fZLA7ZeBgD24xl+sBNrnPWfDGzpkJ5XnpjweWlg="},{"name":"startup-3-ce584187f969410f.js","integrity":"sha256-zlhBh/lpQQ/GcntK+wEeAe9ZxgICfLfujuval2olOvE="},{"name":"startup-4-2a4c57baae03c6f9.js","integrity":"sha256-KkxXuq4Dxvk8sPnLJsuD20wb/ANbOHJdIf/Fyo61/SA="}];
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