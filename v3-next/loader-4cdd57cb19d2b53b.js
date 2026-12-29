"use strict";
 (function(){
 const assets=[{"name":"app-748b53f5fc196046.css","hash":"748b53f5fc196046ab09246856590cdcb0c56eff4422ec4db33299a0d7ba947f"},{"name":"app-2520262691665257.js","hash":"25202626916652570bde3fdfbfc7d015f10a08e431372f731bdcc7b4fcd15adc"},{"name":"auth-bcee3f8d76d20283.js","hash":"bcee3f8d76d20283add396452898033ddb7c0d98cd9e98ca2ba8656353559607"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-85d48c3f6fb48e57.js","hash":"85d48c3f6fb48e57f4a29717615a5db1db75ccafef19f590493d49ac3d772d5c"},{"name":"domain-2-9cccbc9c1184fdd3.js","hash":"9cccbc9c1184fdd38721fea794fd4ea40b9c603e996704cd6f047ce1c53b7bab"},{"name":"pages-1-dad7926e61bb974e.js","hash":"dad7926e61bb974ec8ca71119637184192325833892d0f03fd7bd5a1f1968df4"},{"name":"pages-2-4ae4d3e0ef4603ab.js","hash":"4ae4d3e0ef4603ab330451aa335a077b50069b839646d0d42c9ad13436bece4f"},{"name":"pages-3-765e6e41ca73c3d8.js","hash":"765e6e41ca73c3d81cf772057beaf78b6c069ae98a28fd3cbef4898e2c986ec0"},{"name":"pages-4-bd46ba883fb1b3b3.js","hash":"bd46ba883fb1b3b3b6668fe1f2f85a2e4c678153b7ed231f947f43ff284f3519"},{"name":"pages-5-f8def0829803c7a9.js","hash":"f8def0829803c7a95ae30f854d41c23178d0ef88cc356197c98584aae02144ed"},{"name":"pages-6-bfa154c034d69df4.js","hash":"bfa154c034d69df40162d231122a8b9fe29543eb22c5ee7685ec189c12340152"},{"name":"pages-7-a75cdd6e0279ea13.js","hash":"a75cdd6e0279ea13d88825fa7471c3efff4337f254d644e54f624ba1c08716d5"},{"name":"settings-5a45748908bae518.js","hash":"5a45748908bae518beeec8c0685d139094d67b46d6533e6def91089e4d80d947"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-1-8965d1b8ee98bce7.js","hash":"8965d1b8ee98bce7aad50a39f7c01fba934a9524cf3d7ee22d8dd1159a32fa3f"},{"name":"tickets-2-c661b3c197ff9cff.js","hash":"c661b3c197ff9cff13c293d9bcf14d9c9455a17a6a402cd172b494f4cfb29a35"},{"name":"startup-1-b81dbf4e5b8b206e.js","hash":"b81dbf4e5b8b206e27e99320952592cd431e9c447ae9d31b8c50cf9ed21eb18a"},{"name":"startup-2-a6330b3e8d0d1e5d.js","hash":"a6330b3e8d0d1e5d77df6a01ac2d47b85f759a6452b228b70877b2e04a3c4b20"},{"name":"startup-3-c2faf626d65de2e3.js","hash":"c2faf626d65de2e3c56ac443f68f8b57e06dfb53413a145450468859674d1b2e"},{"name":"startup-4-927d417b522ad8af.js","hash":"927d417b522ad8afe8518e1fe0550c8721068362c9a9e308ea0d00f697106287"}], program=[{"name":"app-2520262691665257.js","integrity":"sha256-JSAmJpFmUlcL3j/fv8fQFfEKCOQxNy9zG9zHtPzRWtw="},{"name":"auth-bcee3f8d76d20283.js","integrity":"sha256-vO4/jXbSAoOt05ZFKJgDPdt8DZjNnpjKK6hlY1NVlgc="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-85d48c3f6fb48e57.js","integrity":"sha256-hdSMP2+0jlf0opcXYVpdsdt1zK/vGfWQST1JrD13LVw="},{"name":"domain-2-9cccbc9c1184fdd3.js","integrity":"sha256-nMy8nBGE/dOHIf6nlP1OpAucYD6ZZwTNbwR84cU7e6s="},{"name":"pages-1-dad7926e61bb974e.js","integrity":"sha256-2teSbmG7l07IynERljcYQZIyWDOJLQ8D/XvVofGWjfQ="},{"name":"pages-2-4ae4d3e0ef4603ab.js","integrity":"sha256-SuTT4O9GA6szBFGqM1oHe1AGm4OWRtDULJrRNDa+zk8="},{"name":"pages-3-765e6e41ca73c3d8.js","integrity":"sha256-dl5uQcpzw9gc93IFe+r3i2wGmumKKP08vvSJjiyYbsA="},{"name":"pages-4-bd46ba883fb1b3b3.js","integrity":"sha256-vUa6iD+xs7O2Zo/h8vhaLkxngVO37SMflH9D/yhPNRk="},{"name":"pages-5-f8def0829803c7a9.js","integrity":"sha256-+N7wgpgDx6la4w+FTUHCMXjQ74jMNWGXyYWEquAhRO0="},{"name":"pages-6-bfa154c034d69df4.js","integrity":"sha256-v6FUwDTWnfQBYtIxEiqLn+KVQ+sixe52hewYnBI0AVI="},{"name":"pages-7-a75cdd6e0279ea13.js","integrity":"sha256-p1zdbgJ56hPYiCX6dHHD7/9DN/JU1kTlT2JLocCHFtU="},{"name":"settings-5a45748908bae518.js","integrity":"sha256-WkV0iQi65Ri+7sjAaF0TkJTWe0bWUz5t75EInk2A2Uc="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-1-8965d1b8ee98bce7.js","integrity":"sha256-iWXRuO6YvOeq1Qo598AfupNKlSTPPX7iLY3RFZoy+j8="},{"name":"tickets-2-c661b3c197ff9cff.js","integrity":"sha256-xmGzwZf/nP8TwpPZvPFNnJRVoXpqQCzRcrSU9M+ymjU="},{"name":"startup-1-b81dbf4e5b8b206e.js","integrity":"sha256-uB2/TluLIG4n6ZMglSWSzUMenER66dMbjFDPntIesYo="},{"name":"startup-2-a6330b3e8d0d1e5d.js","integrity":"sha256-pjMLPo0NHl1332oBrC1HuF91mmRSsii3CHey4Eo8SyA="},{"name":"startup-3-c2faf626d65de2e3.js","integrity":"sha256-wvr2JtZd4uPFasRD9o+LV+Bt+1NBOhRUUEaIWWdNGy4="},{"name":"startup-4-927d417b522ad8af.js","integrity":"sha256-kn1Be1Iq2K/oUY4f4FUMhyEGg2LJqeMI6g0A9pcQYoc="}];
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