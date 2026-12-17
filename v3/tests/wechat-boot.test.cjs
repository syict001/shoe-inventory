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
