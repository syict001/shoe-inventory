"use strict";
 (function(){
 const assets=[{"name":"app-be55d8f7303f184d.css","hash":"be55d8f7303f184d3230ed562bdf1971aed2e39ae8ff74adaec37d4356ed6937"},{"name":"app-b355d7e484ffe547.js","hash":"b355d7e484ffe547515c2b8df31a1cc70e2f3c9efe750b0d191b25a34872fe9e"},{"name":"auth-354bbea9e56e54a3.js","hash":"354bbea9e56e54a3c7f87a1225342ee71799a4622e07465db3099862bf392aa3"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-25fe62f3e94486b0.js","hash":"25fe62f3e94486b0813459ba7d0e146763aa6734f929c4968999149c5efb8b5c"},{"name":"domain-2-5b2b6869964f76a3.js","hash":"5b2b6869964f76a3279e56be00c65ef0cf7ff2262602f87b571702bc8192bcda"},{"name":"pages-1-b897cb9539a5ffee.js","hash":"b897cb9539a5ffeefacada4f439518eefce68bb9db53ad34e4eccf73478379b8"},{"name":"pages-2-519542740e47f9aa.js","hash":"519542740e47f9aa4f4b4d87f4682e82a3c7f016d0fae566050430dac6400913"},{"name":"pages-3-575d66b7fcf1377e.js","hash":"575d66b7fcf1377e8aab44dd91ae59e0bf4e3e12ee67532dc2ef7171a94e7eba"},{"name":"pages-4-9b90105d26de2806.js","hash":"9b90105d26de2806d620e3da20d55ebd7d538d4b707532892f0148435e81c1c0"},{"name":"pages-5-a48ecb3ee07533e9.js","hash":"a48ecb3ee07533e99cd8dfad8d33d2c61b2717dbdf1e3cedaa85409a8308856a"},{"name":"pages-6-267acf8427b4d74d.js","hash":"267acf8427b4d74d411779c7b48a2fbd452a0fc60d62d88b6626d59ab381324a"},{"name":"settings-aa7863b300156fd4.js","hash":"aa7863b300156fd43d37114e9830c2e185f1c6a70f39f828cd6bd8766ce5abe9"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-03fe5170800e1bf3.js","hash":"03fe5170800e1bf32ff7cff46c0de1fe5d84a510df172821bfa835b7a1b5446f"},{"name":"startup-1-0282d45567ea01df.js","hash":"0282d45567ea01dfc23793c963705365fdc0013bdceceadcd91924fdfafb6a21"},{"name":"startup-2-ac8166a1e1a8203d.js","hash":"ac8166a1e1a8203d9fb6bbcfaf18f72297a24cb564a4ee8ae19ad7c83eeac074"},{"name":"startup-3-362f111833882f93.js","hash":"362f111833882f932d4f7c1de003fdb632a7f70dd2323b9c002a0930e699ca9b"},{"name":"startup-4-5dd5d007a288644c.js","hash":"5dd5d007a288644cbc6d4ab36635915a330b0a040b868979ceeb06f611d3b9cc"}], program=[{"name":"app-b355d7e484ffe547.js","integrity":"sha256-s1XX5IT/5UdRXCuN8xocxw4vPJ7+dQsNGRslo0hy/p4="},{"name":"auth-354bbea9e56e54a3.js","integrity":"sha256-NUu+qeVuVKPH+HoSJTQu5xeZpGIuB0ZdswmYYr85KqM="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-25fe62f3e94486b0.js","integrity":"sha256-Jf5i8+lEhrCBNFm6fQ4UZ2OqZzT5KcSWiZkUnF77i1w="},{"name":"domain-2-5b2b6869964f76a3.js","integrity":"sha256-WytoaZZPdqMnnla+AMZe8M9/8iYmAvh7VxcCvIGSvNo="},{"name":"pages-1-b897cb9539a5ffee.js","integrity":"sha256-uJfLlTml/+76ytpPQ5UY7vzmi7nbU6005OzPc0eDebg="},{"name":"pages-2-519542740e47f9aa.js","integrity":"sha256-UZVCdA5H+apPS02H9GgugqPH8BbQ+uVmBQQw2sZACRM="},{"name":"pages-3-575d66b7fcf1377e.js","integrity":"sha256-V11mt/zxN36Kq0Tdka5Z4L9OPhLuZ1Mtwu9xcalOfro="},{"name":"pages-4-9b90105d26de2806.js","integrity":"sha256-m5AQXSbeKAbWIOPaINVevX1TjUtwdTKJLwFIQ16BwcA="},{"name":"pages-5-a48ecb3ee07533e9.js","integrity":"sha256-pI7LPuB1M+mc2N+tjTPSxhsnF9vfHjztqoVAmoMIhWo="},{"name":"pages-6-267acf8427b4d74d.js","integrity":"sha256-JnrPhCe0101BF3nHtIovvUUqD8YNYtiLZibVmrOBMko="},{"name":"settings-aa7863b300156fd4.js","integrity":"sha256-qnhjswAVb9Q9NxFOmDDC4YXxxqcPOfgozWvYdmzlq+k="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-03fe5170800e1bf3.js","integrity":"sha256-A/5RcIAOG/Mv98/0bA3h/l2EpRDfFyghv6g1t6G1RG8="},{"name":"startup-1-0282d45567ea01df.js","integrity":"sha256-AoLUVWfqAd/CN5PJY3BTZf3AATvc7Orc2Rkk/fr7aiE="},{"name":"startup-2-ac8166a1e1a8203d.js","integrity":"sha256-rIFmoeGoID2ftrvPrxj3IpeiTLVkpO6K4ZrXyD7qwHQ="},{"name":"startup-3-362f111833882f93.js","integrity":"sha256-Ni8RGDOIL5MtT3wd4AP9tjKn9w3SMjucACoJMOaZyps="},{"name":"startup-4-5dd5d007a288644c.js","integrity":"sha256-XdXQB6KIZEy8bUqzZjWRWjMLCgQLhol5zusG9hHTucw="}];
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