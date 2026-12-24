"use strict";
 (function(){
 const assets=[{"name":"app-c5426c08359b3fe2.css","hash":"c5426c08359b3fe26203cb1c909f965d3bac6a67d65abb7cde0241454ec159bc"},{"name":"app-836a179d6a6f8f41.js","hash":"836a179d6a6f8f41477d01bbc58a87cd8c110b2ff5209d4098bfb88a6f9713a9"},{"name":"auth-e4c34fd93b4480cd.js","hash":"e4c34fd93b4480cdc1f1d0398c18bc1b21579bc15c9a976b020d5b2cda039cc1"},{"name":"data-dd7e0fe4f612e924.js","hash":"dd7e0fe4f612e924c52265c11112b8fa52b6078838ae3e81c6f962d0ecc8a1ee"},{"name":"domain-1-1c5fb7f9b5ee2659.js","hash":"1c5fb7f9b5ee2659e8036b16e90d231e34475b38e2e7903efa926e14eb458198"},{"name":"domain-2-a29db8602764970e.js","hash":"a29db8602764970e76be54f0ba3ed7c360b454063d08036df514e61979d8bf16"},{"name":"pages-1-dc9e2d002595b01e.js","hash":"dc9e2d002595b01e5f2b714a89ed29dc1eb9cfff1d70ccb891a03d72d209f37b"},{"name":"pages-2-c2610d6255c76175.js","hash":"c2610d6255c76175e2998756982b2e6720eff6f8473e080f274ee61f6796f7ad"},{"name":"pages-3-dc882e50a66b0292.js","hash":"dc882e50a66b0292ce7a2c1860b352354aa9ded257e3836a17b1d382a2688d31"},{"name":"pages-4-ba8b8f30ca6d6579.js","hash":"ba8b8f30ca6d65795b2d23a3a4b4a704d40966df9ac3e8af1c329be1d9cda4a5"},{"name":"pages-5-7531e5cf2eeda8c9.js","hash":"7531e5cf2eeda8c9d122299b10e9e7f88d09b090b13dae4d5e2f894f576b0f75"},{"name":"pages-6-6899c4fadd498469.js","hash":"6899c4fadd4984691547d3e3409ac9423db7cb19f714583ee0ba5d919f179e81"},{"name":"pages-7-111a7341be2db6d1.js","hash":"111a7341be2db6d1fa5e14a68174957e2f89bb3a0bae3420301fbd7b03f236dd"},{"name":"settings-b17c8b31ed13e501.js","hash":"b17c8b31ed13e50158f54281e38eef1b539efe1f13ebe8e1cfa2f3d9b2da0f52"},{"name":"shared-df50d3eb1b6e8690.js","hash":"df50d3eb1b6e86905953807857eb8971a8d0c61db660949dec79c5ef82b7ac8b"},{"name":"tickets-ba9c56a372d375f8.js","hash":"ba9c56a372d375f8d3131ffcd616f82ef951847cd8669d52a5ac34620eff2b9e"},{"name":"startup-1-c26738fd158ed06f.js","hash":"c26738fd158ed06f82b8eb1bf1e51fbeb45534e8fa72d584c1c84a47e9264434"},{"name":"startup-2-2f115fdfde96b080.js","hash":"2f115fdfde96b080873aa21b046be625d5e886c0e68bdb39ac02b6e90ab736fc"},{"name":"startup-3-b16e499f95ebceb8.js","hash":"b16e499f95ebceb83cb03f0fd98bbabc9567dc9dfb4f18862147e8c8ea57232a"},{"name":"startup-4-70fbb672c01e99ee.js","hash":"70fbb672c01e99ee2ff8592710c9f099c6fa5cb0e070b145bd34ebaeac08288d"}], program=[{"name":"app-836a179d6a6f8f41.js","integrity":"sha256-g2oXnWpvj0FHfQG7xYqHzYwRCy/1IJ1AmL+4im+XE6k="},{"name":"auth-e4c34fd93b4480cd.js","integrity":"sha256-5MNP2TtEgM3B8dA5jBi8GyFXm8FcmpdrAg1bLNoDnME="},{"name":"data-dd7e0fe4f612e924.js","integrity":"sha256-3X4P5PYS6STFImXBERK4+lK2B4g4rj6Bxvli0OzIoe4="},{"name":"domain-1-1c5fb7f9b5ee2659.js","integrity":"sha256-HF+3+bXuJlnoA2sW6Q0jHjRHWzji55A++pJuFOtFgZg="},{"name":"domain-2-a29db8602764970e.js","integrity":"sha256-op24YCdklw52vlTwuj7Xw2C0VAY9CANt9RTmGXnYvxY="},{"name":"pages-1-dc9e2d002595b01e.js","integrity":"sha256-3J4tACWVsB5fK3FKie0p3B65z/8dcMy4kaA9ctIJ83s="},{"name":"pages-2-c2610d6255c76175.js","integrity":"sha256-wmENYlXHYXXimYdWmCsuZyDv9vhHPggPJ07mH2eW960="},{"name":"pages-3-dc882e50a66b0292.js","integrity":"sha256-3IguUKZrApLOeiwYYLNSNUqp3tJX44NqF7HTgqJojTE="},{"name":"pages-4-ba8b8f30ca6d6579.js","integrity":"sha256-uouPMMptZXlbLSOjpLSnBNQJZt+aw+ivHDKb4dnNpKU="},{"name":"pages-5-7531e5cf2eeda8c9.js","integrity":"sha256-dTHlzy7tqMnRIimbEOnn+I0JsJCxPa5NXi+JT1drD3U="},{"name":"pages-6-6899c4fadd498469.js","integrity":"sha256-aJnE+t1JhGkVR9PjQJrJQj23yxn3FFg+4LpdkZ8XnoE="},{"name":"pages-7-111a7341be2db6d1.js","integrity":"sha256-ERpzQb4tttH6XhSmgXSVfi+JuzoLrjQgMB+9ewPyNt0="},{"name":"settings-b17c8b31ed13e501.js","integrity":"sha256-sXyLMe0T5QFY9UKB447vG1Oe/h8T6+jhz6Lz2bLaD1I="},{"name":"shared-df50d3eb1b6e8690.js","integrity":"sha256-31DT6xtuhpBZU4B4V+uJcajQxh22YJSd7HnF74K3rIs="},{"name":"tickets-ba9c56a372d375f8.js","integrity":"sha256-upxWo3LTdfjTEx/81hb4LvlRhHzYZp1Spaw0Yg7/K54="},{"name":"startup-1-c26738fd158ed06f.js","integrity":"sha256-wmc4/RWO0G+CuOsb8eUfvrRVNOj6ctWEwchKR+kmRDQ="},{"name":"startup-2-2f115fdfde96b080.js","integrity":"sha256-LxFf396WsICHOqIbBGvmJdXohsDmi9s5rAK26Qq3Nvw="},{"name":"startup-3-b16e499f95ebceb8.js","integrity":"sha256-sW5Jn5Xrzrg8sD8P2Yu6vJVn3J37TxiGIUfoyOpXIyo="},{"name":"startup-4-70fbb672c01e99ee.js","integrity":"sha256-cPu2csAeme4v+FknEMnwmcb6XLDgcLFFvTTrrqwIKI0="}];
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