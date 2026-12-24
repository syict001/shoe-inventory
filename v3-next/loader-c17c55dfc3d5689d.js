"use strict";
 (function(){
 const assets=[{"name":"app-0cfa35c9715e6a91.css","hash":"0cfa35c9715e6a91fa525833de36959133ac513e5935997ad4da4718fb83e5de"},{"name":"app-b70c1082217b3c7e.js","hash":"b70c1082217b3c7e3398e4ecb912f988198b6dc9bb3ff72816663dff73a5a6fd"},{"name":"auth-65dd6550e5b91d3f.js","hash":"65dd6550e5b91d3f3a88c17e7014b4f7ee652c89048147e20bdc2b374dff6b9b"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-418a052c394b6c09.js","hash":"418a052c394b6c09e2dffda4a2bca70becaf18d56c2348b2097457931c7c6c72"},{"name":"domain-2-86cdf16a55fb8e09.js","hash":"86cdf16a55fb8e095ebc2b9eeb173e21836b978c802654bd4421dbaf1526d4b7"},{"name":"pages-1-a45141c9cb9163f1.js","hash":"a45141c9cb9163f18513e09666c27d6d1fd8747f939c24bd49a50f17fe2bf073"},{"name":"pages-2-243ec930cafef838.js","hash":"243ec930cafef838010b07f8504fae2bcac8b83019944a63a820b23b58545b60"},{"name":"pages-3-b7293006b1a0c5f8.js","hash":"b7293006b1a0c5f84f9a6baf86cba756929c3181506cdc790c090aec04522170"},{"name":"pages-4-de1b4ae78961aebb.js","hash":"de1b4ae78961aebb54cfe9fdf86a476f5153cd031de09880d18d80afe84bac18"},{"name":"pages-5-6b4c0997592d654e.js","hash":"6b4c0997592d654e4af868ff5545888c248ef7441bf7568d39c75963f62083de"},{"name":"pages-6-59b900ba39507b83.js","hash":"59b900ba39507b83922b43bf1374902436653dbe46e375ab3a46097129e7990f"},{"name":"pages-7-1c950235c6293276.js","hash":"1c950235c629327628606888f13890690be59a085c5dfd691d08405db4bc3db3"},{"name":"settings-9c7e8f466236d96b.js","hash":"9c7e8f466236d96b3284bb377ecf92e393f0e5c1a5ea5155ba0e95af6bf209a3"},{"name":"shared-a30423ad00c03cac.js","hash":"a30423ad00c03cac74471202b6189d4780e48348b20fca4017d6adb2ac2f1777"},{"name":"tickets-5d94d52cbaa2719b.js","hash":"5d94d52cbaa2719bf8742acbcfb16d2e6d41ad13f3d5ec377d0b84480133f8d0"},{"name":"startup-1-142f231a44540cca.js","hash":"142f231a44540cca4e05c32e8363469155e9c284a6bc1f4dee81579b955d2963"},{"name":"startup-2-aeded842f9716685.js","hash":"aeded842f9716685a7eb34c9b6ddd9b2803fb56b045d2e5b893f2f350d95cfa4"},{"name":"startup-3-b16e499f95ebceb8.js","hash":"b16e499f95ebceb83cb03f0fd98bbabc9567dc9dfb4f18862147e8c8ea57232a"},{"name":"startup-4-fc67c8942a67c51d.js","hash":"fc67c8942a67c51d1f2b60d9bef80277247b9a2bea4530f1a26a0eac995fc3bd"}], program=[{"name":"app-b70c1082217b3c7e.js","integrity":"sha256-twwQgiF7PH4zmOTsuRL5iBmLbcm7P/coFmY9/3Olpv0="},{"name":"auth-65dd6550e5b91d3f.js","integrity":"sha256-Zd1lUOW5HT86iMF+cBS09+5lLIkEgUfiC9wrN03/a5s="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-418a052c394b6c09.js","integrity":"sha256-QYoFLDlLbAni3/2korynC+yvGNVsI0iyCXRXkxx8bHI="},{"name":"domain-2-86cdf16a55fb8e09.js","integrity":"sha256-hs3xalX7jglevCue6xc+IYNrl4yAJlS9RCHbrxUm1Lc="},{"name":"pages-1-a45141c9cb9163f1.js","integrity":"sha256-pFFBycuRY/GFE+CWZsJ9bR/YdH+TnCS9SaUPF/4r8HM="},{"name":"pages-2-243ec930cafef838.js","integrity":"sha256-JD7JMMr++DgBCwf4UE+uK8rIuDAZlEpjqCCyO1hUW2A="},{"name":"pages-3-b7293006b1a0c5f8.js","integrity":"sha256-tykwBrGgxfhPmmuvhsunVpKcMYFQbNx5DAkK7ARSIXA="},{"name":"pages-4-de1b4ae78961aebb.js","integrity":"sha256-3htK54lhrrtUz+n9+GpHb1FTzQMd4JiA0Y2Ar+hLrBg="},{"name":"pages-5-6b4c0997592d654e.js","integrity":"sha256-a0wJl1ktZU5K+Gj/VUWIjCSO90Qb91aNOcdZY/Ygg94="},{"name":"pages-6-59b900ba39507b83.js","integrity":"sha256-WbkAujlQe4OSK0O/E3SQJDZlPb5G43WrOkYJcSnnmQ8="},{"name":"pages-7-1c950235c6293276.js","integrity":"sha256-HJUCNcYpMnYoYGiI8TiQaQvlmghcXf1pHQhAXbS8PbM="},{"name":"settings-9c7e8f466236d96b.js","integrity":"sha256-nH6PRmI22WsyhLs3fs+S45Pw5cGl6lFVug6Vr2vyCaM="},{"name":"shared-a30423ad00c03cac.js","integrity":"sha256-owQjrQDAPKx0RxICthidR4Dkg0iyD8pAF9atsqwvF3c="},{"name":"tickets-5d94d52cbaa2719b.js","integrity":"sha256-XZTVLLqicZv4dCrLz7FtLm1BrRPz1ew3fQuESAEz+NA="},{"name":"startup-1-142f231a44540cca.js","integrity":"sha256-FC8jGkRUDMpOBcMug2NGkVXpwoSmvB9N7oFXm5VdKWM="},{"name":"startup-2-aeded842f9716685.js","integrity":"sha256-rt7YQvlxZoWn6zTJtt3ZsoA/tWsEXS5biT8vNQ2Vz6Q="},{"name":"startup-3-b16e499f95ebceb8.js","integrity":"sha256-sW5Jn5Xrzrg8sD8P2Yu6vJVn3J37TxiGIUfoyOpXIyo="},{"name":"startup-4-fc67c8942a67c51d.js","integrity":"sha256-/GfIlCpnxR0fK2DZvvgCdyR7mivqRTDxomoOrJlfw70="}];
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