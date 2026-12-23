"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-64df6cc3ebbc2ffe.js","hash":"64df6cc3ebbc2ffebcaab3884d6db1f8bd64f62301e787a8020ae25121b631ec"},{"name":"auth-e38742c4cc462eb1.js","hash":"e38742c4cc462eb1edb6d3db534c6560d6524c28d39d809e3711252be82bb869"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-8060db52463710cd.js","hash":"8060db52463710cd4874f1b0b0938582a4e2215651af229d745f85e50910fa06"},{"name":"domain-2-eb2e4517b2ca31da.js","hash":"eb2e4517b2ca31da3e789d03f7d0cd6432cd8b1072eb1b4cfd2acfc6547099fc"},{"name":"pages-1-f22ee87091724ebf.js","hash":"f22ee87091724ebfe1e0ee084188f62c193ffc17826f611291be2f97a64e4dc2"},{"name":"pages-2-b397b1011ac66644.js","hash":"b397b1011ac666442b0c39a1e09339d5d7fdb88b82d3c4c888b0d897412d56d0"},{"name":"pages-3-c5a0e04068fee333.js","hash":"c5a0e04068fee3334fa65e8dde16b75905c3f076025de3418d45ad0e8d3c8406"},{"name":"pages-4-00deb0bd11ebc413.js","hash":"00deb0bd11ebc413b30fb72565f32b09bf261174c53fee964a1c83c21c48b4d7"},{"name":"pages-5-500b54f87986d046.js","hash":"500b54f87986d046505a78c471065a5c1b73c5ef0e73188ee75cc089d4ba393f"},{"name":"pages-6-953017be2ab5d953.js","hash":"953017be2ab5d953a7efb45649f5e6d8a09baf9c67d157ccea0d93987df25e93"},{"name":"settings-07dffc02006d11cc.js","hash":"07dffc02006d11cc86af5f3cf9b558464ee16bfaa709cd8dec6d7d7c112e533c"},{"name":"shared-5e1c67f863a68139.js","hash":"5e1c67f863a681394ba7b15762047441aa92f43553db21428a0cef12eb00216b"},{"name":"tickets-8cbfabcc72b9b547.js","hash":"8cbfabcc72b9b5472f37b164c1d1decce218a9fa1dc13018540cfcbfd5efdbef"},{"name":"startup-1-98fc245d63ab7a60.js","hash":"98fc245d63ab7a60b836a4e48d76b76fab93e4a061a4faca1b77f40e5d2134ac"},{"name":"startup-2-a6e390d978c00324.js","hash":"a6e390d978c003245680c9de60d341ccf6167f30d09f294c4a052735413c0e66"},{"name":"startup-3-d079242098c3d30a.js","hash":"d079242098c3d30a979f5f8b7668e3e0407553cbfb7cf4e4647d3cfa09c26d0b"}], program=[{"name":"app-64df6cc3ebbc2ffe.js","integrity":"sha256-ZN9sw+u8L/68qrOITW2x+L1k9iMB54eoAgriUSG2Mew="},{"name":"auth-e38742c4cc462eb1.js","integrity":"sha256-44dCxMxGLrHtttPbU0xlYNZSTCjTnYCeNxElK+gruGk="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-8060db52463710cd.js","integrity":"sha256-gGDbUkY3EM1IdPGwsJOFgqTiIVZRryKddF+F5QkQ+gY="},{"name":"domain-2-eb2e4517b2ca31da.js","integrity":"sha256-6y5FF7LKMdo+eJ0D99DNZDLNixBy6xtM/SrPxlRwmfw="},{"name":"pages-1-f22ee87091724ebf.js","integrity":"sha256-8i7ocJFyTr/h4O4IQYj2LBk//BeCb2ESkb4vl6ZOTcI="},{"name":"pages-2-b397b1011ac66644.js","integrity":"sha256-s5exARrGZkQrDDmh4JM51df9uIuC08TIiLDYl0EtVtA="},{"name":"pages-3-c5a0e04068fee333.js","integrity":"sha256-xaDgQGj+4zNPpl6N3ha3WQXD8HYCXeNBjUWtDo08hAY="},{"name":"pages-4-00deb0bd11ebc413.js","integrity":"sha256-AN6wvRHrxBOzD7clZfMrCb8mEXTFP+6WShyDwhxItNc="},{"name":"pages-5-500b54f87986d046.js","integrity":"sha256-UAtU+HmG0EZQWnjEcQZaXBtzxe8OcxiO51zAidS6OT8="},{"name":"pages-6-953017be2ab5d953.js","integrity":"sha256-lTAXviq12VOn77RWSfXm2KCbr5xn0VfM6g2TmH3yXpM="},{"name":"settings-07dffc02006d11cc.js","integrity":"sha256-B9/8AgBtEcyGr188+bVYRk7ha/qnCc2N7G19fBEuUzw="},{"name":"shared-5e1c67f863a68139.js","integrity":"sha256-Xhxn+GOmgTlLp7FXYgR0QaqS9DVT2yFCigzvEusAIWs="},{"name":"tickets-8cbfabcc72b9b547.js","integrity":"sha256-jL+rzHK5tUcvN7FkwdHezOIYqfodwTAYVAz8v9Xv2+8="},{"name":"startup-1-98fc245d63ab7a60.js","integrity":"sha256-mPwkXWOremC4NqTkjXa3b6uT5KBhpPrKG3f0Dl0hNKw="},{"name":"startup-2-a6e390d978c00324.js","integrity":"sha256-puOQ2XjAAyRWgMneYNNBzPYWfzDQnylMSgUnNUE8DmY="},{"name":"startup-3-d079242098c3d30a.js","integrity":"sha256-0HkkIJjD0wqXn1+Ldmjj4EB1U8v7fPTkZH08+gnCbQs="}];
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