"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-16a9541eb1570923.js","hash":"16a9541eb1570923d64577a50fca2fc20da18871ece61431701f1ab2ece39706"},{"name":"auth-e38742c4cc462eb1.js","hash":"e38742c4cc462eb1edb6d3db534c6560d6524c28d39d809e3711252be82bb869"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-9e146c7c68e9bcf8.js","hash":"9e146c7c68e9bcf87f57405d1bdd850487f08a5fc9a3d5a545dd18d681c89634"},{"name":"pages-1-f22ee87091724ebf.js","hash":"f22ee87091724ebfe1e0ee084188f62c193ffc17826f611291be2f97a64e4dc2"},{"name":"pages-2-56b75b25886bd614.js","hash":"56b75b25886bd614be14da46aba68f347a2a83e421cf7c02ef583107fd99fb76"},{"name":"pages-3-c5a0e04068fee333.js","hash":"c5a0e04068fee3334fa65e8dde16b75905c3f076025de3418d45ad0e8d3c8406"},{"name":"pages-4-00deb0bd11ebc413.js","hash":"00deb0bd11ebc413b30fb72565f32b09bf261174c53fee964a1c83c21c48b4d7"},{"name":"pages-5-500b54f87986d046.js","hash":"500b54f87986d046505a78c471065a5c1b73c5ef0e73188ee75cc089d4ba393f"},{"name":"pages-6-953017be2ab5d953.js","hash":"953017be2ab5d953a7efb45649f5e6d8a09baf9c67d157ccea0d93987df25e93"},{"name":"settings-112bc9a28103c4e6.js","hash":"112bc9a28103c4e6b8603e6794ab054aaffac9c6bdf5c3fafab9beabd2b681c9"},{"name":"shared-5e1c67f863a68139.js","hash":"5e1c67f863a681394ba7b15762047441aa92f43553db21428a0cef12eb00216b"},{"name":"tickets-8cbfabcc72b9b547.js","hash":"8cbfabcc72b9b5472f37b164c1d1decce218a9fa1dc13018540cfcbfd5efdbef"},{"name":"startup-1-98fc245d63ab7a60.js","hash":"98fc245d63ab7a60b836a4e48d76b76fab93e4a061a4faca1b77f40e5d2134ac"},{"name":"startup-2-a4b8d4c2a36baba4.js","hash":"a4b8d4c2a36baba461b41582acdda322c9abf4ac5af1c94c23f28962d9e79f39"},{"name":"startup-3-afc7766b98c75d4a.js","hash":"afc7766b98c75d4ad290bb5797820eb231b4ea5a1f382acb28fdb3101d083e05"}], program=[{"name":"app-16a9541eb1570923.js","integrity":"sha256-FqlUHrFXCSPWRXelD8ovwg2hiHHs5hQxcB8asuzjlwY="},{"name":"auth-e38742c4cc462eb1.js","integrity":"sha256-44dCxMxGLrHtttPbU0xlYNZSTCjTnYCeNxElK+gruGk="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-9e146c7c68e9bcf8.js","integrity":"sha256-nhRsfGjpvPh/V0BdG92FBIfwil/Jo9WlRd0Y1oHIljQ="},{"name":"pages-1-f22ee87091724ebf.js","integrity":"sha256-8i7ocJFyTr/h4O4IQYj2LBk//BeCb2ESkb4vl6ZOTcI="},{"name":"pages-2-56b75b25886bd614.js","integrity":"sha256-VrdbJYhr1hS+FNpGq6aPNHoqg+Qhz3wC71gxB/2Z+3Y="},{"name":"pages-3-c5a0e04068fee333.js","integrity":"sha256-xaDgQGj+4zNPpl6N3ha3WQXD8HYCXeNBjUWtDo08hAY="},{"name":"pages-4-00deb0bd11ebc413.js","integrity":"sha256-AN6wvRHrxBOzD7clZfMrCb8mEXTFP+6WShyDwhxItNc="},{"name":"pages-5-500b54f87986d046.js","integrity":"sha256-UAtU+HmG0EZQWnjEcQZaXBtzxe8OcxiO51zAidS6OT8="},{"name":"pages-6-953017be2ab5d953.js","integrity":"sha256-lTAXviq12VOn77RWSfXm2KCbr5xn0VfM6g2TmH3yXpM="},{"name":"settings-112bc9a28103c4e6.js","integrity":"sha256-ESvJooEDxOa4YD5nlKsFSq/6yca99cP6+rm+q9K2gck="},{"name":"shared-5e1c67f863a68139.js","integrity":"sha256-Xhxn+GOmgTlLp7FXYgR0QaqS9DVT2yFCigzvEusAIWs="},{"name":"tickets-8cbfabcc72b9b547.js","integrity":"sha256-jL+rzHK5tUcvN7FkwdHezOIYqfodwTAYVAz8v9Xv2+8="},{"name":"startup-1-98fc245d63ab7a60.js","integrity":"sha256-mPwkXWOremC4NqTkjXa3b6uT5KBhpPrKG3f0Dl0hNKw="},{"name":"startup-2-a4b8d4c2a36baba4.js","integrity":"sha256-pLjUwqNrq6RhtBWCrN2jIsmr9Kxa8clMI/KJYtnnnzk="},{"name":"startup-3-afc7766b98c75d4a.js","integrity":"sha256-r8d2a5jHXUrSkLtXl4IOsjG06lofOCrLKP2zEB0IPgU="}];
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