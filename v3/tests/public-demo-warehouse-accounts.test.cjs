'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=x=>fs.readFileSync(require('node:path').join(__dirname,'../..',x),'utf8');
const part=(x,k)=>read(x).split('/* @shoe-part '+k+' */')[1].split(/\/\* @shoe-(?:part|end)/)[0];
test('guest demo account RPC does not send an Auth bearer and rejects an incorrect login',async()=>{
 const sent=[],ctx=vm.createContext({fetch:async()=>{},testOwnerApiUrl:'https://example.test',testOwnerApiKey:'test',appAbortController:()=>new AbortController(),setTimeout,clearTimeout});
 vm.runInContext(part('src/pages/users/users.demo.test-env.js','demoWarehouseAccounts'),ctx);
 const api=ctx.makeDemoWarehouseAccountApi({url:'https://example.test',key:'key',request:async(url,req)=>{sent.push([url,req]);return {ok:true,json:async()=>sent.length===1?{accounts:[{username:'demo.abc',state:'active'}]}:{ok:false}};}});
 assert.equal((await api('list'))[0].username,'demo.abc');
 await assert.rejects(api('login',{username:'demo.abc',password:'wrong-password'}),/核对账号和密码/);
 assert.ok(sent.every(([url,req])=>url.endsWith('/inventory_v3_demo_warehouse_account')&&!req.headers.Authorization));
});
test('test owner guest and authenticated owner see all three management choices, data services remain separate',()=>{
 const apiCalls=[];
 for(const token of ['', 'test-owner-token']){
  const button={},panel={},dlg={querySelector(sel){return sel==='#testOwnerUserAdmin'?button:panel},showModal(){}};
  const ctx=vm.createContext({mode:'demo',testOwnerToken:token,dlg,btn:(label)=>label,callTestWarehouseOwner:'auth',callDemoWarehouseAccount:'demo',mountWarehouseAccounts:(el,o)=>apiCalls.push(o.call)});
  vm.runInContext(part('src/pages/users/users.view.js','showTestOwnerManagement')+'\nshowTestOwnerManagement()',ctx);
  for(const feature of ['客户管理','供货商管理','用户管理'])assert.ok(dlg.innerHTML.includes(feature));
  button.onclick();
 }
 assert.deepEqual(apiCalls,['demo','auth']);
 assert.doesNotMatch(read('v3/index.html'),/inventory_v3_demo_warehouse_account/);
});
