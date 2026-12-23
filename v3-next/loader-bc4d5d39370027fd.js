"use strict";
 (function(){
 const assets=[{"name":"app-daa0a40583a72bb2.css","hash":"daa0a40583a72bb278bb34925a8040eb6d7f62f89e0de06db93100ab8b33a067"},{"name":"app-80e3c053acb9df42.js","hash":"80e3c053acb9df42a3d2197f1a480a91d8825dca16ab02fb153fb0df55e9bf4e"},{"name":"auth-24de2eb368e5f548.js","hash":"24de2eb368e5f548a981cc2a2396d1d8d3d03225084052aeb8faefbc5c21566c"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-968feda58146909b.js","hash":"968feda58146909be693ea015f20c845f375494c0ffdf88e401e4736fed5bb5b"},{"name":"domain-2-ff9b4a1b1ff2fc75.js","hash":"ff9b4a1b1ff2fc753c92cac86087ff174285bffe029d44c130b607c2effdd0a2"},{"name":"pages-1-b71cca1f1a6139b7.js","hash":"b71cca1f1a6139b7a41662f193e76102eae00cdccbfe784986a28ba83e6a7c04"},{"name":"pages-2-810be4a96b8ee41f.js","hash":"810be4a96b8ee41f639752a844c65998d793448755417b8cac04663e0ec95a2e"},{"name":"pages-3-30a463f08399440c.js","hash":"30a463f08399440c15727d6d52f73bb877da7b8d8e258bf0b4f6cbdd8141a69a"},{"name":"pages-4-bd5436f92d52de06.js","hash":"bd5436f92d52de06b8c53388f43ca14f95b9c3194705c17418385113e3cbdda1"},{"name":"pages-5-a37e43723176e2e5.js","hash":"a37e43723176e2e57f8598b9288a149b082127ff1ca0861ee5573937b6b5f056"},{"name":"pages-6-244edc51ce82c86d.js","hash":"244edc51ce82c86d8f4d13e9ac54ab8a8a5b37427b65177d8d4e6317c455264f"},{"name":"settings-776e3d713c76bd14.js","hash":"776e3d713c76bd1485f86217ca00324647cc865625fe068d61a057864997c074"},{"name":"shared-5e1c67f863a68139.js","hash":"5e1c67f863a681394ba7b15762047441aa92f43553db21428a0cef12eb00216b"},{"name":"tickets-2c89b24500b87e0e.js","hash":"2c89b24500b87e0e4f3844db47524efc0c73dc70d74edfd4eb738487f657aa62"},{"name":"startup-1-409a2f120138c6e2.js","hash":"409a2f120138c6e2d608436d15ec2c52abc7fb0fdbcd134427e8ae3e5f7f27bb"},{"name":"startup-2-282e397dd6541fb2.js","hash":"282e397dd6541fb20b5aed259825f2406e6b8b10480f7ff31662cee87f23761c"},{"name":"startup-3-a4516b97b4a6c69a.js","hash":"a4516b97b4a6c69a45258438c7ccecbdcccd0b1e68004fd5309c06182f38de90"}], program=[{"name":"app-80e3c053acb9df42.js","integrity":"sha256-gOPAU6y530Kj0hl/GkgKkdiCXcoWqwL7FT+w31Xpv04="},{"name":"auth-24de2eb368e5f548.js","integrity":"sha256-JN4us2jl9UipgcwqI5bR2NPQMiUIQFKuuPrvvFwhVmw="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-968feda58146909b.js","integrity":"sha256-lo/tpYFGkJvmk+oBXyDIRfN1SUwP/fiOQB5HNv7Vu1s="},{"name":"domain-2-ff9b4a1b1ff2fc75.js","integrity":"sha256-/5tKGx/y/HU8ksrIYIf/F0KFv/4CnUTBMLYHwu/90KI="},{"name":"pages-1-b71cca1f1a6139b7.js","integrity":"sha256-txzKHxphObekFmLxk+dhAurgDNzL/nhJhqKLqD5qfAQ="},{"name":"pages-2-810be4a96b8ee41f.js","integrity":"sha256-gQvkqWuO5B9jl1KoRMZZmNeTRIdVQXuMrARmPg7JWi4="},{"name":"pages-3-30a463f08399440c.js","integrity":"sha256-MKRj8IOZRAwVcn1tUvc7uHfae42OJYvwtPbL3YFBppo="},{"name":"pages-4-bd5436f92d52de06.js","integrity":"sha256-vVQ2+S1S3ga4xTOI9DyhT5W5wxlHBcF0GDhRE+PL3aE="},{"name":"pages-5-a37e43723176e2e5.js","integrity":"sha256-o35DcjF24uV/hZi5KIoUmwghJ/8coIYe5Vc5N7a18FY="},{"name":"pages-6-244edc51ce82c86d.js","integrity":"sha256-JE7cUc6CyG2PTRPprFSriopbN0J7ZRd9jU5jF8RVJk8="},{"name":"settings-776e3d713c76bd14.js","integrity":"sha256-d249cTx2vRSF+GIXygAyRkfMhlYl/gaNYaBXhkmXwHQ="},{"name":"shared-5e1c67f863a68139.js","integrity":"sha256-Xhxn+GOmgTlLp7FXYgR0QaqS9DVT2yFCigzvEusAIWs="},{"name":"tickets-2c89b24500b87e0e.js","integrity":"sha256-LImyRQC4fg5POETbR1JO/Axz3HDXTt/U63OEh/ZXqmI="},{"name":"startup-1-409a2f120138c6e2.js","integrity":"sha256-QJovEgE4xuLWCENtFewsUqvH+w/bzRNEJ+iuPl9/J7s="},{"name":"startup-2-282e397dd6541fb2.js","integrity":"sha256-KC45fdZUH7ILWu0lmCXyQG5rixBID3/zFmLO6H8jdhw="},{"name":"startup-3-a4516b97b4a6c69a.js","integrity":"sha256-pFFrl7SmxppFJYQ4x8zsvczNCx5oAE/VMJwGGC843pA="}];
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