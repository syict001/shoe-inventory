"use strict";
 (function(){
 const assets=[{"name":"app-deae73bc00d3aa8a.css","hash":"deae73bc00d3aa8a1cc5e28479c51b955bd66ccd4b364aac5d972c52095d263f"},{"name":"app-c09f99dfddc9e49a.js","hash":"c09f99dfddc9e49a0664ab017bc092b3d1d8b1729b4eea0ca74380e86899c21f"},{"name":"auth-354bbea9e56e54a3.js","hash":"354bbea9e56e54a3c7f87a1225342ee71799a4622e07465db3099862bf392aa3"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-7361a9c3dbc45361.js","hash":"7361a9c3dbc45361534e4f2a8bd13ab38c9a97271bc491edfbeec7dc1f3e71f2"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-ca251262ed9ac80c.js","hash":"ca251262ed9ac80ca7b0873fe5ec9fb2ceb8964dc03a37e8ed3df30cb2a0e313"},{"name":"pages-2-636be98cb9defd83.js","hash":"636be98cb9defd8335113d06ab943285a0f8e0fd9e20346a280fe56817c0c0bf"},{"name":"pages-3-205e1f2428a1a35c.js","hash":"205e1f2428a1a35c95c694320bd16f9eaa0d084bda55944ea5ed6c25fac5fba5"},{"name":"pages-4-8417ac1f3a74b57b.js","hash":"8417ac1f3a74b57b7702255234874ef9a95b8bf683b214ad4f877aaf8ee258b3"},{"name":"pages-5-81cb47cc22628311.js","hash":"81cb47cc22628311afd6ac94a1180466d1abaffc2ab059c262e51e990e505c6e"},{"name":"pages-6-de9cf07ef0fb94ea.js","hash":"de9cf07ef0fb94ea65d29173c6d071c9ac637fc9c18e7b4bc92579081f6174d9"},{"name":"settings-d5a7f15aa626d00a.js","hash":"d5a7f15aa626d00a9440bd18ce4ee0aba07ce87fe700d741b41aa6f2067de10f"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-fca6fc4b05d51a2b.js","hash":"fca6fc4b05d51a2b2f9337278a79a8b28a706e2dc691ddab3c93c80657e2714d"},{"name":"startup-1-3feaaa8b0ecf152f.js","hash":"3feaaa8b0ecf152fb0a3c4aa2f48bb6cb07fb89b1161bb310e402dd0ee0fb9dc"},{"name":"startup-2-9e873b56753e880b.js","hash":"9e873b56753e880bbe94f930ca64457a5116b104470a804f03f52cc6ef4a8a02"},{"name":"startup-3-5465b88fd7e53216.js","hash":"5465b88fd7e5321659ffd631d0e2344659d6490b08f64433fa02037da79834be"},{"name":"startup-4-ba8da19db2af29ad.js","hash":"ba8da19db2af29adfc522c54fe7f2c862ed0c7007e9ba9faef144c4526c8e056"}], program=[{"name":"app-c09f99dfddc9e49a.js","integrity":"sha256-wJ+Z393J5JoGZKsBe8CSs9HYsXKbTuoMp0OA6GiZwh8="},{"name":"auth-354bbea9e56e54a3.js","integrity":"sha256-NUu+qeVuVKPH+HoSJTQu5xeZpGIuB0ZdswmYYr85KqM="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-7361a9c3dbc45361.js","integrity":"sha256-c2Gpw9vEU2FTTk8qi9E6s4yalycbxJHt++7H3B8+cfI="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-ca251262ed9ac80c.js","integrity":"sha256-yiUSYu2ayAynsIc/5eyfss64lk3AOjfo7T3zDLKg4xM="},{"name":"pages-2-636be98cb9defd83.js","integrity":"sha256-Y2vpjLne/YM1ET0Gq5QyhaD44P2eIDRqKA/laBfAwL8="},{"name":"pages-3-205e1f2428a1a35c.js","integrity":"sha256-IF4fJCiho1yVxpQyC9FvnqoNCEvaVZROpe1sJfrF+6U="},{"name":"pages-4-8417ac1f3a74b57b.js","integrity":"sha256-hBesHzp0tXt3AiVSNIdO+albi/aDshStT4d6r47iWLM="},{"name":"pages-5-81cb47cc22628311.js","integrity":"sha256-gctHzCJigxGv1qyUoRgEZtGrr/wqsFnCYuUemQ5QXG4="},{"name":"pages-6-de9cf07ef0fb94ea.js","integrity":"sha256-3pzwfvD7lOpl0pFzxtBxyaxjf8nBjntLySV5CB9hdNk="},{"name":"settings-d5a7f15aa626d00a.js","integrity":"sha256-1afxWqYm0AqUQL0Yzk7gq6B86H/nANdBtBqm8gZ94Q8="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-fca6fc4b05d51a2b.js","integrity":"sha256-/Kb8SwXVGisvkzcninmosopwbi3Gkd2rPJPIBlficU0="},{"name":"startup-1-3feaaa8b0ecf152f.js","integrity":"sha256-P+qqiw7PFS+wo8SqL0i7bLB/uJsRYbsxDkAt0O4Pudw="},{"name":"startup-2-9e873b56753e880b.js","integrity":"sha256-noc7VnU+iAu+lPkwymRFelEWsQRHCoBPA/Usxu9KigI="},{"name":"startup-3-5465b88fd7e53216.js","integrity":"sha256-VGW4j9flMhZZ/9Yx0OI0RlnWSQsI9kQz+gIDfaeYNL4="},{"name":"startup-4-ba8da19db2af29ad.js","integrity":"sha256-uo2hnbKvKa38UixU/n8shi7QxwB+m6n67xRMRSbI4FY="}];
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