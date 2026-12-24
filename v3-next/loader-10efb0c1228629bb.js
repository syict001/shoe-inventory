"use strict";
 (function(){
 const assets=[{"name":"app-7a7074956b0098c1.css","hash":"7a7074956b0098c1c110f11140791e853f4c17bfcc6821b63051b5087015fb2e"},{"name":"app-9a782b71ef445282.js","hash":"9a782b71ef4452823617a2771fd700bb068a034a617b7e0d33dfe22ab2349a1d"},{"name":"auth-e62eebc4f7c51d00.js","hash":"e62eebc4f7c51d00c5f68de8effc1aae315f767149ba2d5a5b74d3895689bbd8"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-6c42ddccea64a80a.js","hash":"6c42ddccea64a80a34d49453df9c2b9c5d38612a5542a708e2048f8361e7135f"},{"name":"domain-2-48e2c0883f18d63d.js","hash":"48e2c0883f18d63dc89a9aaab7cdc92c8f8479c71c7db0842c123762c57ed7cc"},{"name":"pages-1-5c2c4fe15ea94e24.js","hash":"5c2c4fe15ea94e2469adae2dddfda2c2baa979518402d4fd401123c5da77cb8d"},{"name":"pages-2-17c1a5dd70e28e22.js","hash":"17c1a5dd70e28e2201cdd9e861f03c48988b9c66d79903722461365ac71abadb"},{"name":"pages-3-c5f3d244572d5e27.js","hash":"c5f3d244572d5e27ec7db1535d5b79ec81a8a7c7b455bb1e43eb5e85d2bcf08b"},{"name":"pages-4-8a09b376ed75613a.js","hash":"8a09b376ed75613ad855abedde8ce819ec664cc245733e1d8748af092b2c11de"},{"name":"pages-5-842fc6eab7edb58e.js","hash":"842fc6eab7edb58ed1c30d12378ce8be4d3bdb57fbe4915a2207e700b4e3697f"},{"name":"pages-6-4ef6eedaa5965c88.js","hash":"4ef6eedaa5965c8802ee57edfe459fa6a9b6ab7e02c7100f311dbb9001f828fb"},{"name":"settings-499175a4196ef8da.js","hash":"499175a4196ef8da108d26e1da33a4cb81fb65f3162b65fee70cb369e793f6b5"},{"name":"shared-df50d3eb1b6e8690.js","hash":"df50d3eb1b6e86905953807857eb8971a8d0c61db660949dec79c5ef82b7ac8b"},{"name":"tickets-45901170aa74b8ee.js","hash":"45901170aa74b8ee7717f8159106970107c5272d54c8afa3a381de08a7f276e3"},{"name":"startup-1-f4670b53f6bf9af3.js","hash":"f4670b53f6bf9af3d6fb40350d1ae571383677a9ad6c8263dea93c46a1c2095e"},{"name":"startup-2-80fe1110f5d580a6.js","hash":"80fe1110f5d580a64eaa0397e705a174968c2df342fef21c556c68d70bc6b0ce"},{"name":"startup-3-aa5eabd4e597a1ee.js","hash":"aa5eabd4e597a1ee82596d327d6107c1b92a7aa15b5608ff6d62f0b6099ea8a2"},{"name":"startup-4-e915bdb4d4078b21.js","hash":"e915bdb4d4078b21a36e62151d28544b1adb94469c077ee1d5f09d41fe1d43b3"}], program=[{"name":"app-9a782b71ef445282.js","integrity":"sha256-mngrce9EUoI2F6J3H9cAuwaKA0phe34NM9/iKrI0mh0="},{"name":"auth-e62eebc4f7c51d00.js","integrity":"sha256-5i7rxPfFHQDF9o3o7/warjFfdnFJui1aW3TTiVaJu9g="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-6c42ddccea64a80a.js","integrity":"sha256-bELdzOpkqAo01JRT35wrnF04YSpVQqcI4gSPg2HnE18="},{"name":"domain-2-48e2c0883f18d63d.js","integrity":"sha256-SOLAiD8Y1j3Impqqt83JLI+EecccfbCELBI3YsV+18w="},{"name":"pages-1-5c2c4fe15ea94e24.js","integrity":"sha256-XCxP4V6pTiRpra4t3f2iwrqpeVGEAtT9QBEjxdp3y40="},{"name":"pages-2-17c1a5dd70e28e22.js","integrity":"sha256-F8Gl3XDijiIBzdnoYfA8SJiLnGbXmQNyJGE2Wscauts="},{"name":"pages-3-c5f3d244572d5e27.js","integrity":"sha256-xfPSRFctXifsfbFTXVt57IGop8e0VbseQ+tehdK88Is="},{"name":"pages-4-8a09b376ed75613a.js","integrity":"sha256-igmzdu11YTrYVavt3ozoGexmTMJFcz4dh0ivCSssEd4="},{"name":"pages-5-842fc6eab7edb58e.js","integrity":"sha256-hC/G6rfttY7Rww0SN4zovk0721f75JFaIgfnALTjaX8="},{"name":"pages-6-4ef6eedaa5965c88.js","integrity":"sha256-Tvbu2qWWXIgC7lft/kWfpqm2q34CxxAPMR27kAH4KPs="},{"name":"settings-499175a4196ef8da.js","integrity":"sha256-SZF1pBlu+NoQjSbh2jOky4H7ZfMWK2X+5wyzaeeT9rU="},{"name":"shared-df50d3eb1b6e8690.js","integrity":"sha256-31DT6xtuhpBZU4B4V+uJcajQxh22YJSd7HnF74K3rIs="},{"name":"tickets-45901170aa74b8ee.js","integrity":"sha256-RZARcKp0uO53F/gVkQaXAQfFJy1UyK+jo4HeCKfyduM="},{"name":"startup-1-f4670b53f6bf9af3.js","integrity":"sha256-9GcLU/a/mvPW+0A1DRrlcTg2d6mtbIJj3qk8RqHCCV4="},{"name":"startup-2-80fe1110f5d580a6.js","integrity":"sha256-gP4REPXVgKZOqgOX5wWhdJaMLfNC/vIcVWxo1wvGsM4="},{"name":"startup-3-aa5eabd4e597a1ee.js","integrity":"sha256-ql6r1OWXoe6CWW0yfWEHwbkqeqFbVgj/bWLwtgmeqKI="},{"name":"startup-4-e915bdb4d4078b21.js","integrity":"sha256-6RW9tNQHiyGjbmIVHShUSxrblEacB37h1fCdQf4dQ7M="}];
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