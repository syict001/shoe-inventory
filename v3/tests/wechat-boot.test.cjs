const test=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');const {webcrypto,createHash}=require('node:crypto');const {seed}=require('../core.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
test('the login shell and CSP-approved bundle are served together',()=>{
 assert.equal(scripts.length,2);
 for(const s of scripts)assert(html.includes("'sha256-"+createHash('sha256').update(s).digest('base64')+"'"));
 assert.match(html,/id="appBootMessage"/);
 assert.doesNotMatch(html,/<script[^>]+src=/);
});
test('built app opens login, public demo and record dialog without post-2018 browser APIs',async()=>{
 const el=id=>({id,hidden:false,innerHTML:'',textContent:'',classList:{add(){}},querySelectorAll(){return[];},addEventListener(){},setAttribute(){this.state=true},hasAttribute(){return !!this.state},removeAttribute(){this.state=false},dispatchEvent(){}});
 const ids=Object.fromEntries(['app','nav','detail','account','loginForm','authMsg','register','demoEntry','cloudStatus'].map(id=>[id,el(id)]));
 const doc={getElementById:id=>ids[id]||null,addEventListener(){},hidden:false};
 const ctx=vm.createContext({document:doc,localStorage:{getItem:()=>null},addEventListener(){},setInterval(){},setTimeout,clearTimeout,TextEncoder,TextDecoder,Event,crypto:{getRandomValues:a=>webcrypto.getRandomValues(a)},fetch:async()=>Response.json({payload:seed(),revision:1,write_id:null})});
 ctx.window=ctx;
 vm.runInContext('Object.fromEntries=undefined;Array.prototype.flatMap=undefined;',ctx);
 vm.runInContext(scripts[1],ctx);
 assert.match(ids.app.innerHTML,/免注册共享体验/);
 await ids.demoEntry.onclick();
 assert.match(ids.app.innerHTML,/工作台/);
 assert.match(ids.cloudStatus.textContent,/公开体验/);
 ids.detail.showModal();assert.equal(ids.detail.open,true);ids.detail.close();assert.equal(ids.detail.open,false);
 assert.match(vm.runInContext('appRandomUUID()',ctx),/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});

test('supplier editing uses ordinary form controls, displays save failure and keeps input for retry',async()=>{
 const ctrl=(value='')=>({value,disabled:false,textContent:'',hidden:true});
 const fields={name:ctrl(),contact:ctrl(),phone:ctrl(),address:ctrl(),notes:ctrl()};
 const button=ctrl(),notice=ctrl(),closeButton=ctrl();
 const form={elements:{namedItem:k=>fields[k]||null},querySelector:k=>k==='button'?button:notice};
 const base=()=>({innerHTML:'',textContent:'',hidden:false,addEventListener(){},setAttribute(){this.state=true},removeAttribute(){this.state=false},hasAttribute(){return !!this.state},dispatchEvent(){},classList:{add(){}},querySelectorAll(){return[]}});
 const ids=Object.fromEntries(['app','nav','detail','account','loginForm','authMsg','register','demoEntry','cloudStatus','partySearch','partyList'].map(k=>[k,base()]));
 ids.detail.querySelector=k=>k==='form'?form:closeButton;
 ids.partySearch.value="";
 let payload=seed(),rev=1,writes=0,reject=true,complete;
 const fetch=async(url,options)=>{
  if(url.endsWith('_read'))return Response.json({payload,revision:rev});
  writes++;
  const candidate=JSON.parse(options.body);
  assert.equal(candidate.p_expected,rev);
  await new Promise(r=>{complete=r});
  if(reject)return Response.json({status:'rate'});
  payload=candidate.p_payload;
  return Response.json({status:'saved',revision:++rev});
 };
 const ctx=vm.createContext({document:{getElementById:k=>ids[k]||null,addEventListener(){},hidden:false},localStorage:{getItem:()=>null},addEventListener(){},setInterval(){},setTimeout,clearTimeout,TextEncoder,TextDecoder,Event,crypto:{getRandomValues:a=>webcrypto.getRandomValues(a)},fetch,alert(){throw Error('dialog save must use inline messages')}});
 ctx.window=ctx;
 vm.runInContext(scripts[1],ctx);
 await ids.demoEntry.onclick();
 vm.runInContext("screen='suppliers';partyEditor('suppliers',d.suppliers[0].id)",ctx);
 fields.name.value=payload.suppliers[0].name;
 fields.contact.value='虚构回归测试';
 const ev={preventDefault(){}};
 const failed=form.onsubmit(ev);
 assert.equal(button.disabled,true);
 assert.equal(ids.detail.open,true);
 assert.match(notice.textContent,/正在保存/);
 await form.onsubmit(ev);assert.equal(writes,1);
 complete();await failed;
 assert.equal(ids.detail.open,true);
 assert.match(notice.textContent,/保存未确认/);
 assert.equal(fields.contact.value,'虚构回归测试');
 assert.equal(rev,1);
 await new Promise(setImmediate);
 await vm.runInContext('syncCloud(true)',ctx);
 reject=false;
 const succeeded=form.onsubmit(ev);complete();await succeeded;
 assert.equal(ids.detail.open,false,notice.textContent);
 assert.equal(payload.suppliers[0].contact,'虚构回归测试');
 assert.equal(rev,2);
 assert.match(ids.partyList.innerHTML,/虚构回归测试/);
 assert.match(ids.cloudStatus.textContent,/供货商已保存/);
});

let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('login hides the old local download without modifying stored data or the shared trial',{skip:!DOM},async()=>{
 const legacyKey='shoe-inventory-v3-local-preview',legacy=JSON.stringify(seed());
 let writes=0;
 const dom=new DOM(html,{url:'https://login-legacy-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.localStorage.setItem(legacyKey,legacy);
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async url=>{if(!url.endsWith('_read'))writes++;return Response.json({revision:1,payload:seed()})};
 }});
 const w=dom.window;try{
  assert.equal(w.document.querySelector('#legacyDemoExport'),null);
  assert.doesNotMatch(w.document.querySelector('#app').textContent,/下载旧的本机体验数据/);
  assert.ok(w.document.querySelector('#loginForm button[type="submit"]'));
  assert.ok(w.document.querySelector('#register'));
  await w.document.querySelector('#demoEntry').onclick();
  assert.match(w.document.querySelector('#app').textContent,/工作台/);
  assert.equal(w.localStorage.getItem(legacyKey),legacy);
  assert.equal(writes,0);
 }finally{await new Promise(r=>setImmediate(r));w.close()}
});
