import {chromium, devices} from 'playwright-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {buildPreview} from './preview.mjs';

const dir = new URL('../', import.meta.url);
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const name=path==='/v3/'?'index.html':path.replace(/^\/v3\//,'');
 if(!/^[a-zA-Z0-9_.-]+$/.test(name)){res.writeHead(404).end();return;}
 try{const data=await readFile(new URL(name,dir));const ext=name.split('.').pop();
 res.writeHead(200,{'Content-Type':{html:'text/html; charset=utf-8',js:'application/javascript',wav:'audio/wav',webmanifest:'application/manifest+json',png:'image/png'}[ext]??'text/plain'}).end(data);
 }catch{res.writeHead(404).end();}
});
server.listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const local='http://127.0.0.1:'+server.address().port;
const chrome=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const user='11111111-1111-4111-8111-111111111111';
const pass='Staging-only sample password! 512';
const ref='https://pswtuqtasfkthpahyudq.supabase.co';
const base64=b=>Buffer.from(b).toString('base64');
const text=new TextEncoder();
async function derive(salt){
 const raw=await crypto.subtle.importKey('raw',text.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
try {
for(const device of ['iPhone 13','Pixel 7']) {
 const main=await readFile(new URL('index.html',dir),'utf8');
 const list=JSON.parse(main.match(/const TABLES=(\[.*?\]),SHOP=/)[1]);
 const seed=Object.fromEntries(list.map(name=>[name,[]]));
 seed.shops.push({id:'demo-shop',name:'虚构档口',environment:'production'});
 const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(salt);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,text.encode(JSON.stringify(seed)));
 let vault={revision:1,write_id:crypto.randomUUID(),payload:{version:1,salt:base64(salt),iv:base64(iv),cipher:base64(cipher)}};
 const context=await chrome.newContext({...devices[device],locale:'zh-CN',serviceWorkers:'block'});
 const calls=[], errors=[];
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===local)return route.continue();
  if(url.origin!==ref)return route.abort();
  const method=req.method(),path=url.pathname;
  if(method==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'}});
  calls.push(method+' '+path);
  const send=(json,status=200)=>route.fulfill({status,json,headers:{'access-control-allow-origin':'*'}});
  if(path==='/auth/v1/token') return send({access_token:'synthetic',refresh_token:'synthetic',expires_in:3600,user:{id:user,email:'fixture@example.invalid'}});
  if(path==='/rest/v1/inventory_v3_vault'){
     if(method==='GET') return send([vault]);
     assert.equal(method,'PATCH');assert.equal(url.searchParams.get('revision'),'eq.'+vault.revision);
     vault=req.postDataJSON();return send([vault]);
  }
  if(path.startsWith('/rest/v1/rpc/inventory_v3_visit'))return send([]);
  return send({message:'API not available in test'},404);
 });
 let p=await context.newPage();p.setDefaultTimeout(5000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.accept());
 const button=(label,root=p)=>root.getByRole('button',{name:label,exact:true});
 const target=(sel,parent=p)=>parent.locator(sel);
 const nav=async k=>p.locator('nav [data-go="'+k+'"]').click();
 async function enter(){
  await p.goto(local+'/v3/');
  await target('#loginForm [name=email]').fill('fixture@example.invalid');
  await target('#loginForm [name=password]').fill(pass);
  await button('登录').click();
  await target('#unlockForm [name=pass]').fill(pass);
  await button('进入云端系统').click();
  await button('加密备份').waitFor();
 }
 async function saveParty(type,name,address){
  await button('新增'+type).click();
  const form=target('#partyForm');
  await target('[name=name]',form).fill(name);
  await target('textarea[name$=address]',form).fill(address);
  await form.getByRole('button',{name:'保存',exact:true}).click();
  await form.waitFor({state:'hidden'});
  await p.getByText(name,{exact:true}).waitFor();
 }
 async function selectParty(name){
  await p.locator('#partyToggle').click();
  await p.locator('#shoeSelectWheel').getByRole('option',{name,exact:true}).click();
  const dlg=p.locator('#shoeSelectWheel');
  if(await dlg.isVisible()) await dlg.getByRole('button',{name:/^(确定|完成)$/}).click();
  assert.equal(await p.locator('#partyInput').inputValue(),name);
 }
 async function waitN(n){await p.waitForFunction(()=>document.querySelector('#cloudStatus').textContent.includes('已保存'));assert.equal(vault.revision,n);}
 try{
  await enter();
  console.log(device,'signed in');
  await button('供货商管理').click();
  await saveParty('供货商','测试供货商','虚构供货商地址');
  await button('客户管理').click();
  await saveParty('客户','测试客户','旧收货地址');
  console.log(device,'directory saved');
  await nav('purchase');
  await selectParty('测试供货商');
  await button('移除').first().click();
  // If the app provides a replacement default row, use a fresh loose-pair row.
  await button('＋ 添加散双').click();
  const line=p.locator('#lines .formline:not([data-box-row])').last();
  await line.waitFor();
  for(const [k,v] of Object.entries({sku:'QA903',name:'模拟鞋',color:'黑色',size:'38',qty:'7',cost:'40'}))await line.locator('[name="'+k+'"]').fill(v);
  await line.locator('[name=category]').selectOption('女鞋');
  while(await p.locator('#lines [data-box-row]').count())await p.locator('#lines [data-box-row] [data-action=remove]').first().click();
  await button('确认入库').click();
  await waitN(4);
  await nav('sale');
  await selectParty('测试客户');
  assert.equal(await p.locator('#entry [name=delivery_address]').inputValue(),'旧收货地址');
  await p.locator('[data-sku-picker]').click();
  await p.locator('#shoeSelectWheel').getByRole('option',{name:/QA903/}).first().click();
  if(await p.locator('#shoeSelectWheel').isVisible())await p.locator('#shoeSelectWheel').getByRole('button',{name:/^(确定|完成)$/}).click();
  await p.locator('[name=qty]').fill('2');
  await p.locator('[name=price]').fill('70');
  await p.locator('[name=collection_state]').selectOption('full');
  await button('确认开单（待通知）').click();
  await waitN(5);
  console.log(device,'purchase and sale saved');
  await nav('home');
  await button('客户管理').click();
  await p.locator('#partyList tr').filter({hasText:'测试客户'}).getByRole('button',{name:'编辑'}).click();
  await p.locator('#partyForm [name=delivery_address]').fill('新收货地址');
  await p.locator('#partyForm').getByRole('button',{name:'保存',exact:true}).click();
  await p.locator('#partyForm').waitFor({state:'hidden'});
  assert.equal(vault.revision,6);
  p=await context.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>errors.push(e.message));
  await enter();
  await nav('stock');
  await p.getByText(/QA903/).first().waitFor();
  const payload=vault.payload;
  const d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(payload.iv,'base64')},key,Buffer.from(payload.cipher,'base64'))));
  const {tables,summary}=await buildPreview(d,user);
  assert.equal(tables.purchase_orders[0].supplier_id,tables.suppliers[0].id);
  assert.equal(tables.sales_orders[0].customer_id,tables.customers[0].id);
  assert.equal(tables.sales_orders[0].shipping_address,'旧收货地址');
  assert.equal(tables.customers[0].address,'新收货地址');
  assert.equal(tables.inventory[0].quantity-tables.inventory[0].reserved_qty,5);
  assert.equal(tables.financial_transactions[0].amount,140);
  assert.ok(!summary.canCutOver);
  assert.deepEqual(errors,[]);
  assert.equal(calls.filter(x=>x.startsWith('PATCH')).length,5);
  console.log(device,'reopen / decrypt + supplier, customer, stock 5, received 140 PASS');
 }catch(e){console.log(device,'STATE',String(await p.locator('body').innerText()).slice(-3400),'ERR',errors,'API',calls);throw e;}
 finally{await context.close();}
}
} finally { await chrome.close();
server.close(); }
