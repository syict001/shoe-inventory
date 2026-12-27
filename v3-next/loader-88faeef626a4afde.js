"use strict";
 (function(){
 const assets=[{"name":"app-63b304735c0bb2ea.css","hash":"63b304735c0bb2ea242c40517f5ac92482c52dbb508f7a949867e0b587845ac8"},{"name":"app-2520262691665257.js","hash":"25202626916652570bde3fdfbfc7d015f10a08e431372f731bdcc7b4fcd15adc"},{"name":"auth-bcee3f8d76d20283.js","hash":"bcee3f8d76d20283add396452898033ddb7c0d98cd9e98ca2ba8656353559607"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-f0f8aa2395a8a51f.js","hash":"f0f8aa2395a8a51f80ebef91ee8a60906ba9c4534881ceb188f3b85a82d48841"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-281f62bd63391e90.js","hash":"281f62bd63391e90dcda99f4afc7a9ed9738f67135e247767d0b6e4500ebceba"},{"name":"pages-2-8e12b3ca7ff4be50.js","hash":"8e12b3ca7ff4be5097c85c300981b6ce8332480d28e00b7e03f39c254055d5af"},{"name":"pages-3-831cb2fb9cc3d767.js","hash":"831cb2fb9cc3d76773b8376e15e980b6eb67436fd7839f474f183b6f1732fdb1"},{"name":"pages-4-f2fe4af154f2f7bd.js","hash":"f2fe4af154f2f7bd7e1c623e7142bfef9db78c28d4738299c38c10e93695ea5a"},{"name":"pages-5-78df1e59fb17899e.js","hash":"78df1e59fb17899e41092d9a4dbc21961629c196916594a5628be6716dcf1d55"},{"name":"pages-6-c65c976b62157a21.js","hash":"c65c976b62157a219317dd1f3b74bc625652a6c43f1dfc214032919b08c79c44"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-292f89f76a5b5579.js","hash":"292f89f76a5b55797daf63afddbc678605a871fcf494e347d2d0b4cedbab76ab"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-1-d1f7e10e385dc8dd.js","hash":"d1f7e10e385dc8dd043c58ae9cdc119e5844c46197d0ac3fd6cfc8e19d2666bd"},{"name":"tickets-2-2a7f4fd8c88b2523.js","hash":"2a7f4fd8c88b25237ea873d183a3530b411f4ef1b1973155280dd77254cae1fa"},{"name":"startup-1-b93ff3a5c35f04fc.js","hash":"b93ff3a5c35f04fca6c8ba3c2aef7b1cf073c3d35c16a0db0ef6ce05c4039e70"},{"name":"startup-2-c10d6836275eeb0a.js","hash":"c10d6836275eeb0adc51937e0fe7787623952f80690677e626521e158206ca0b"},{"name":"startup-3-e9d67cf488abc8aa.js","hash":"e9d67cf488abc8aadfdaca5b3629421df592b9820362f008a43854f54de9417e"},{"name":"startup-4-0792d9d4cb5c2608.js","hash":"0792d9d4cb5c26086a392bfb699b3724052150d899154e02cc143768c93ac219"}], program=[{"name":"app-2520262691665257.js","integrity":"sha256-JSAmJpFmUlcL3j/fv8fQFfEKCOQxNy9zG9zHtPzRWtw="},{"name":"auth-bcee3f8d76d20283.js","integrity":"sha256-vO4/jXbSAoOt05ZFKJgDPdt8DZjNnpjKK6hlY1NVlgc="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-f0f8aa2395a8a51f.js","integrity":"sha256-8PiqI5WopR+A6++R7opgkGupxFNIgc6xiPO4WoLUiEE="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-281f62bd63391e90.js","integrity":"sha256-KB9ivWM5HpDc2pn0r8ep7Zc49nE14kd2fQtuRQDrzro="},{"name":"pages-2-8e12b3ca7ff4be50.js","integrity":"sha256-jhKzyn/0vlCXyFwwCYG2zoMySA0o4At+A/OcJUBV1a8="},{"name":"pages-3-831cb2fb9cc3d767.js","integrity":"sha256-gxyy+5zD12dzuDduFemAtutnQ2/Xg59HTxg7bxcy/bE="},{"name":"pages-4-f2fe4af154f2f7bd.js","integrity":"sha256-8v5K8VTy971+HGI+cUK/7523jCjUc4KZw4wQ6TaV6lo="},{"name":"pages-5-78df1e59fb17899e.js","integrity":"sha256-eN8eWfsXiZ5BCS2aTbwhlhYpwZaRZZSlYovmcW3PHVU="},{"name":"pages-6-c65c976b62157a21.js","integrity":"sha256-xlyXa2IVeiGTF90fO3S8YlZSpsQ/HfwhQDKRmwjHnEQ="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-292f89f76a5b5579.js","integrity":"sha256-KS+J92pbVXl9r2Ov3bxnhgWocfz0lONH0tC0zturdqs="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-1-d1f7e10e385dc8dd.js","integrity":"sha256-0ffhDjhdyN0EPFiunNwRnlhExGGX0Kw/1s/I4Z0mZr0="},{"name":"tickets-2-2a7f4fd8c88b2523.js","integrity":"sha256-Kn9P2MiLJSN+qHPRg6NTC0EfTvGxlzFVKA3XclTK4fo="},{"name":"startup-1-b93ff3a5c35f04fc.js","integrity":"sha256-uT/zpcNfBPymyLo8Ku97HPBzw9NcFqDbDvbOBcQDnnA="},{"name":"startup-2-c10d6836275eeb0a.js","integrity":"sha256-wQ1oNide6wrcUZN+D+d4diOVL4BpBnfmJlIeFYIGygs="},{"name":"startup-3-e9d67cf488abc8aa.js","integrity":"sha256-6dZ89IiryKrf2spbNilCHfWSuYIDYvAIpDhU9U3pQX4="},{"name":"startup-4-0792d9d4cb5c2608.js","integrity":"sha256-B5LZ1MtcJghqOSv7aZs3JAUhUNiZFU4CzBQ3aMk6whk="}];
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