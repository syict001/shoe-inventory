import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const cryptoHash=s=>createHash('sha256').update(s).digest('base64');

export async function buildGuestPage({local=false}={}){
 const html=await readFile(new URL('../../index.html',import.meta.url),'utf8');
 const chunks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(chunks.length!==2)throw Error('unexpected V3 template');
 const orig=chunks[1][1],start=orig.indexOf('function authGate(){'),end=orig.indexOf('function registerGate(',start);
 if(start<0||end<=start)throw Error('missing V3 guest entry');
 const guest=`function authGate(){
 cancelLoginDeadlineTimer();showPasskeySetup(false);V3Cloud.clear();V3Visit.hide();mode="gate";
 resetNavigation();d=null;nav.hidden=true;document.getElementById("account").hidden=true;
 document.getElementById("cloudStatus").textContent="";V3Demo.clear();
 root.innerHTML='<section class="panel auth-panel"><h1>百玲鞋业进销存 · 测试版</h1><button type="button" id="guestEnter">登录</button><p class="meta" role="status" id="guestStatus"></p><p class="meta">无需账号和密码。测试资料公开共享，请勿填真实客户、电话、地址或上传真实单据。</p></section>';
 const button=document.getElementById("guestEnter"),status=document.getElementById("guestStatus");
 button.onclick=async()=>{button.disabled=true;status.textContent="正在打开测试账套…";try{startWork("demo",await V3Demo.sync())}catch(err){status.textContent=err.message||"测试版暂时打不开，请重试"}finally{button.disabled=false}};
 }`;
 let js=orig.slice(0,start)+guest+orig.slice(end);
 js=js.replaceAll('"inventory_v3_demo_read"','"inventory_v3_guest_read"').replaceAll('"inventory_v3_demo_write"','"inventory_v3_guest_write"');
 // There is no password recovery or credential check in this guest entrance.
 js=js.replace('if(new URLSearchParams(location.hash.slice(1)).get("type")==="recovery")developerRecovery();else{','{');
 js=js.replace('if("serviceWorker" in navigator)navigator.serviceWorker.register("./shoe-sw.js",{scope:"./"}).catch(()=>{});','');
 js=js.replaceAll('./roller-click-','../v3/roller-click-');
 if(local)js=js.replaceAll('https://pswtuqtasfkthpahyudq.supabase.co','');
 let page=html.replace(orig,()=>js).replace(cryptoHash(orig),cryptoHash(js))
  .replace('<link rel="manifest" href="./manifest.webmanifest">','')
  .replaceAll('href="./shoe-icon-','href="../v3/shoe-icon-')
  .replace('</head>','<style>#installShoeApp{display:none!important}</style></head>')
  .replace('<body>','<body><div style="padding:8px;text-align:center;background:#fff1bf;color:#503e00">公开测试环境 · 不影响正式账套</div>');
 if(local)page=page.replace(/connect-src [^;]+;/,"connect-src 'self';");
 return page;
}
if(process.argv[2])await writeFile(process.argv[2],await buildGuestPage());
