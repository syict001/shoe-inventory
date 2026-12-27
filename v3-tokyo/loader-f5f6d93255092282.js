"use strict";
 (function(){
 const assets=[{"name":"app-59832c37a0d25fe9.css","hash":"59832c37a0d25fe9e71120420e5bc972115ce342d893894fc1b24e8bcb8240e0"},{"name":"app-c09f99dfddc9e49a.js","hash":"c09f99dfddc9e49a0664ab017bc092b3d1d8b1729b4eea0ca74380e86899c21f"},{"name":"auth-354bbea9e56e54a3.js","hash":"354bbea9e56e54a3c7f87a1225342ee71799a4622e07465db3099862bf392aa3"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-7361a9c3dbc45361.js","hash":"7361a9c3dbc45361534e4f2a8bd13ab38c9a97271bc491edfbeec7dc1f3e71f2"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-b734f70b3a39b05d.js","hash":"b734f70b3a39b05db2d34e85a82af9c654064282badb72bcda22d1043a1ac2fa"},{"name":"pages-2-636be98cb9defd83.js","hash":"636be98cb9defd8335113d06ab943285a0f8e0fd9e20346a280fe56817c0c0bf"},{"name":"pages-3-205e1f2428a1a35c.js","hash":"205e1f2428a1a35c95c694320bd16f9eaa0d084bda55944ea5ed6c25fac5fba5"},{"name":"pages-4-8417ac1f3a74b57b.js","hash":"8417ac1f3a74b57b7702255234874ef9a95b8bf683b214ad4f877aaf8ee258b3"},{"name":"pages-5-81cb47cc22628311.js","hash":"81cb47cc22628311afd6ac94a1180466d1abaffc2ab059c262e51e990e505c6e"},{"name":"pages-6-de9cf07ef0fb94ea.js","hash":"de9cf07ef0fb94ea65d29173c6d071c9ac637fc9c18e7b4bc92579081f6174d9"},{"name":"settings-8eee029d85cf9c09.js","hash":"8eee029d85cf9c09bf32f27d5c958e73185e910b075c29dbb6227c98e17f43d1"},{"name":"shared-77aac9f0477133dd.js","hash":"77aac9f0477133ddcadde95aed0449e8455ccce4a01396e4202a4d2b98dfd42a"},{"name":"tickets-a6a8424fedf2f968.js","hash":"a6a8424fedf2f968c2f573ccd6f0254b958dacdf6bd252a9ae12f2bca29307aa"},{"name":"startup-1-15672e6696f7468c.js","hash":"15672e6696f7468c54f21436b42f32714c3f3c2e772cb6ac7426d71306d4bbc3"},{"name":"startup-2-9e873b56753e880b.js","hash":"9e873b56753e880bbe94f930ca64457a5116b104470a804f03f52cc6ef4a8a02"},{"name":"startup-3-5465b88fd7e53216.js","hash":"5465b88fd7e5321659ffd631d0e2344659d6490b08f64433fa02037da79834be"},{"name":"startup-4-85a68e8c83d3847c.js","hash":"85a68e8c83d3847cdf9c1b216ac6296acd8a544f6478df10eb2e6261d5884e8f"}], program=[{"name":"app-c09f99dfddc9e49a.js","integrity":"sha256-wJ+Z393J5JoGZKsBe8CSs9HYsXKbTuoMp0OA6GiZwh8="},{"name":"auth-354bbea9e56e54a3.js","integrity":"sha256-NUu+qeVuVKPH+HoSJTQu5xeZpGIuB0ZdswmYYr85KqM="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-7361a9c3dbc45361.js","integrity":"sha256-c2Gpw9vEU2FTTk8qi9E6s4yalycbxJHt++7H3B8+cfI="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-b734f70b3a39b05d.js","integrity":"sha256-tzT3Czo5sF2y006FqCr5xlQGQoK623K82iLRBDoawvo="},{"name":"pages-2-636be98cb9defd83.js","integrity":"sha256-Y2vpjLne/YM1ET0Gq5QyhaD44P2eIDRqKA/laBfAwL8="},{"name":"pages-3-205e1f2428a1a35c.js","integrity":"sha256-IF4fJCiho1yVxpQyC9FvnqoNCEvaVZROpe1sJfrF+6U="},{"name":"pages-4-8417ac1f3a74b57b.js","integrity":"sha256-hBesHzp0tXt3AiVSNIdO+albi/aDshStT4d6r47iWLM="},{"name":"pages-5-81cb47cc22628311.js","integrity":"sha256-gctHzCJigxGv1qyUoRgEZtGrr/wqsFnCYuUemQ5QXG4="},{"name":"pages-6-de9cf07ef0fb94ea.js","integrity":"sha256-3pzwfvD7lOpl0pFzxtBxyaxjf8nBjntLySV5CB9hdNk="},{"name":"settings-8eee029d85cf9c09.js","integrity":"sha256-ju4CnYXPnAm/MvJ9XJWOcxhekQsHXCnbtiJ8mOF/Q9E="},{"name":"shared-77aac9f0477133dd.js","integrity":"sha256-d6rJ8EdxM93K3ela7QRJ6EVczOSgE5bkICpNK5jf1Co="},{"name":"tickets-a6a8424fedf2f968.js","integrity":"sha256-pqhCT+3y+WjC9XPM1vAlS5WNrN9r0lKprhLyvKKTB6o="},{"name":"startup-1-15672e6696f7468c.js","integrity":"sha256-FWcuZpb3RoxU8hQ2tC8ycUw/PC53LLasdCbXEwbUu8M="},{"name":"startup-2-9e873b56753e880b.js","integrity":"sha256-noc7VnU+iAu+lPkwymRFelEWsQRHCoBPA/Usxu9KigI="},{"name":"startup-3-5465b88fd7e53216.js","integrity":"sha256-VGW4j9flMhZZ/9Yx0OI0RlnWSQsI9kQz+gIDfaeYNL4="},{"name":"startup-4-85a68e8c83d3847c.js","integrity":"sha256-haaOjIPThHzfnBshasYpas2KVE9keN8Q6y5iYdWITo8="}];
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