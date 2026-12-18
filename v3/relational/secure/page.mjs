import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

export const routes={prod:'/v3/',test:'/v3-test/'};
export const rpcPrefix=environment=>'inventory_v3_secure_'+environment+'_';
const sha=s=>createHash('sha256').update(s).digest('base64');
const load=name=>readFile(new URL(name,import.meta.url),'utf8');
function exact(source,match,replace){
 if(!source.includes(match)||source.indexOf(match)!==source.lastIndexOf(match))throw Error('V3 build source changed: '+match.slice(0,45));
 return source.replace(match,()=>replace);
}

// Generates a candidate for each path. No page is installed by this function.
export async function buildPage(environment,{staging=false}={}){
 if(!['test','prod'].includes(environment))throw Error('unknown V3 URL');
 const index=await load('../../index.html');
 const part=[...index.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(part.length!==2)throw Error('V3 inline script layout changed');
 const [f,c]=await Promise.all([load('format.mjs'),load('client.mjs')]);
 const dropExports=s=>s.replace(/^export /gm,'');
 const stripTestMethod=s=>environment==='test'?s:s.replace(/  async openWithTestKey\(bundle\)\{[\s\S]*?\n  \},\n/,'');
 const module='\nconst RelationalClient=(()=>{'+dropExports(f)+'\n'+dropExports(stripTestMethod(c.replace(/^import .+\n/,'')))+'\nreturn secureClient;})();\n';
 const old=part[1][1], start=old.indexOf('const path=()=>TABLE'), end=old.indexOf('function loginDeadline()',start);
 if(start<0||end<0||end<=start)throw Error('V3 vault boundary changed');
 const glue=`let relational=null,relOwner=null;
 const prefix="/rest/v1/rpc/${rpcPrefix(environment)}";
 async function currentCall(name,args){
   const before=session?.user?.id;await refresh();
   if(!before||session?.user?.id!==before)throw Error("登录账号已变化");
   return req(prefix+name,"POST",args);
 }
 function activeRelational(){
   const owner=session?.user?.id;if(!owner)throw Error("请先登录");
   if(!relational||relOwner!==owner){
     relational?.clear();relOwner=owner;
     relational=RelationalClient(owner,{load:revision=>currentCall("load",{p_revision:revision}),save:(revision,id,payload)=>currentCall("save",{p_expected:revision,p_write_id:id,p_payload:payload})},"${environment}");
   }
   return relational;
 }
 ${environment==='test'?`async function openManagedTest(){
   const before=session?.user?.id;
   const active=activeRelational();
   const bundle=await currentCall("access_key",{});
   const data=await active.openWithTestKey(bundle);
   if(!before||session?.user?.id!==before){active.clear();throw Error("登录账号已变化");}
   return data;
 }`:''}
 async function status(){return !!await currentCall("load",{p_revision:null});}
 async function unlock(pass,confirm){return activeRelational().unlock(pass,confirm);}
 async function save(data){return activeRelational().save(data);}
 async function sync(onlyChanges=false){return activeRelational().sync(onlyChanges);}
 function clear(){relational?.clear();relational=null;relOwner=null;session=null;sessionDeadline=0;}
 `;
 let main=old.slice(0,start)+glue+old.slice(end);
 main=exact(main,'const V3Cloud=(()=>{',module+'const V3Cloud=(()=>{');
 const begin=main.indexOf('async function encryptedBackup()');
 const after=main.indexOf('async function visitList(',begin);
 if(begin<0||after<0)throw Error('backup boundary');
 main=main.slice(0,begin)+'async function encryptedBackup(){const row=await currentCall("load",{p_revision:null});if(!row)throw Error("云端资料不存在");return{format:"bailing-relational-encrypted-v1",environment:"'+environment+'",...row}}\n'+main.slice(after);
 main=exact(main,'TABLE="/rest/v1/inventory_v3_vault"','TABLE="/__old-vault-disabled"');
 main=main.replaceAll('https://syict001.github.io/shoe-inventory/v3/','https://syict001.github.io/shoe-inventory'+routes[environment]);
 // No link may cross from these two entrances into the prior shared fixture.
 // Demo selectors still exist internally so the common boot code remains intact.
 if(environment==='test'){
  main=exact(main,'return{loginDeadline,expireLogin,enrollPasskey','return{openManagedTest,loginDeadline,expireLogin,enrollPasskey');
  const gateStart=main.indexOf('async function completeCloudSignIn(');
  const gateEnd=main.indexOf('function ',gateStart+15);
  if(gateStart<0||gateEnd<0)throw Error('test gate not found');
  // Replace only this one-line handler; preserve subsequent declarations and exports.
  const lineEnd=main.indexOf('\n',gateStart);
  if(lineEnd<0)throw Error('test gate boundary');
  const oldGate=main.slice(gateStart,lineEnd);
  if(!oldGate.endsWith('showPasskeySetup(true)}'))throw Error('test gate shape changed');
  main=exact(main,oldGate,'async function completeCloudSignIn(user){checkLoginDeadline();const data=await V3Cloud.openManagedTest();startWork("cloud",data);showPasskeySetup(true)}');
  const visitStart=main.indexOf('async function isVisitDeveloper()');
  const visitEnd=main.indexOf('function canUsePasskeys()',visitStart);
  if(visitStart<0||visitEnd<=visitStart)throw Error('test release cannot isolate visit UI');
  main=main.slice(0,visitStart)+'async function isVisitDeveloper(){return false;}'+main.slice(visitEnd);
  main=main.replaceAll('"/rest/v1/rpc/inventory_v3_visit_auth_login"','"/rest/v1/rpc/__test_visits_disabled"');
  main=main.replace('if("serviceWorker" in navigator)navigator.serviceWorker.register("./shoe-sw.js",{scope:"./"}).catch(()=>{});','');
  main=main.replaceAll('./roller-click-','../v3/roller-click-');
 }
 if(staging){
  main=main.replaceAll('https://pswtuqtasfkthpahyudq.supabase.co','');
 }
 let html=exact(exact(index,old,main),sha(old),sha(main));
 html=html.replace('</head>',`<style>#demoEntry,#demoEntry+p${environment==='test'?',#register':''}{display:none!important}</style></head>`);
 const banner=environment==='test'?'测试环境 · 仅录入虚构资料':'正式环境 · 独立加密账套';
 html=html.replace('<body>','<body><div style="padding:8px;text-align:center;background:#eef3fa;color:#14233a">'+banner+'</div>');
 if(environment==='test') {
   html=html.replace('<link rel="manifest" href="./manifest.webmanifest">','')
     .replaceAll('href="./shoe-icon-','href="../v3/shoe-icon-')
     .replace('</head>','<style>#installShoeApp,#soundSettings{display:none!important}</style></head>');
 }
 if(staging)html=html.replace(/connect-src [^;]+;/,"connect-src 'self';");
 return html;
}
