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
 let failNextWrite=false, vault={revision:1,write_id:crypto.randomUUID(),payload:{version:1,salt:base64(salt),iv:base64(iv),cipher:base64(cipher)}};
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
     if(failNextWrite){failNextWrite=false;return send({message:'模拟保存失败'},503);}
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
  await p.locator('#entry [name=paid]').fill('100');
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
  await p.locator('[name=collection_state]').selectOption('partial');
  await p.locator('#entry [name=paid]').fill('100');
  await button('确认开单（待通知）').click();
  await waitN(5);
  console.log(device,'purchase and sale saved');
  const rev=async n=>{
    const end=Date.now()+5000;
    while(vault.revision<n&&Date.now()<end)await new Promise(r=>setTimeout(r,30));
    assert.equal(vault.revision,n);
  };
  const snapshot=async()=>JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(
    {name:'AES-GCM',iv:Buffer.from(vault.payload.iv,'base64')},key,Buffer.from(vault.payload.cipher,'base64'))));
  const tab=async key=>p.locator('[data-finance-tab="'+key+'"]').click();
  const contains=async(sel,re)=>{await p.locator(sel).filter({hasText:re}).first().waitFor();};
  const money=async (name,value)=>{
    const row=p.locator('#finContent .tile').filter({has:p.getByText(name,{exact:true})});
    await row.waitFor();
    assert.equal((await row.locator('strong').textContent()).trim(),'¥'+value.toFixed(2),name);
  };
  const summary=async pairs=>{for(const [name,value] of pairs)await money(name,value);};
  const stock=async expected=>{
    await nav('stock');
    const row=p.locator('#stocklist tbody tr').filter({hasText:'QA903'});await row.waitFor();
    assert.deepEqual((await row.locator('td').allTextContents()).slice(1,5).map(Number),expected);
  };
  const close=async()=>{
    if(await p.locator('#detail').isVisible()) await button('关闭',p.locator('#detail')).click();
    await p.locator('#detail').waitFor({state:'hidden'});
  };
  // A01: customer party edits must not change the linked historical sale.
  await nav('home');
  await button('客户管理').click();
  await p.locator('#partyList tr').filter({hasText:'测试客户'}).getByRole('button',{name:'编辑'}).click();
  await p.locator('#partyForm [name=delivery_address]').fill('新收货地址');
  await p.locator('#partyForm').getByRole('button',{name:'保存',exact:true}).click();
  await p.locator('#partyForm').waitFor({state:'hidden'});
  await rev(6);
  // A02-A04: opening sale reserves, no prematurely recognized gross profit.
  await stock([7,2,5,0]);
  await nav('finance');
  await summary([['实际收款',100],['实际付供应商',100],['实际退款',0],['现金净流入',0],['累计客户未收',40],['累计供应商未付',180]]);
  await tab('profit');await money('已发货毛利（扣退货）',0);
  await tab('daily');
  const reconcile=async(income,expense,n)=>{
    await p.locator('#finCheck [name=income]').fill(String(income));
    await p.locator('#finCheck [name=expense]').fill(String(expense));
    await button('保存对账').click();await rev(n);
    await contains('#finContent p.finance-ok',/无差额/);
  };
  await reconcile(100,100,7);
  assert.equal((await snapshot()).payments.length,2);
  // A05: network decline is not a receipt; input survives and retry posts once.
  await tab('sale');
  await p.locator('[data-fin-pay^="sale:"]').click();
  const pay=p.locator('#detail form');
  await pay.locator('[name=value]').fill('40');
  await pay.locator('[name=note]').fill('尾款测试');
  failNextWrite=true;
  await pay.locator('button[type=submit]').click();
  await contains('#detail [role=status]',/保存未确认/);
  assert.equal(vault.revision,7);assert.equal((await snapshot()).payments.length,2);
  assert.equal(await pay.locator('[name=value]').inputValue(),'40');
  assert.equal(await pay.locator('[name=note]').inputValue(),'尾款测试');
  await p.waitForFunction(()=>!document.querySelector('#detail [type=submit]').disabled);
  await pay.locator('button[type=submit]').click();await rev(8);
  await p.locator('#detail').waitFor({state:'hidden'});
  assert.equal((await snapshot()).payments.filter(x=>x.notes==='尾款测试').length,1);
  await tab('daily');
  await contains('#finContent p.finance-alert',/收款差额 ¥-40.00/);
  await summary([['实际收款',140],['累计客户未收',0]]);
  console.log(device,'reconciliation before ship; failed payment retry passed');
  // Before shipment, no available return item.
  await nav('return');await button('新增退货').click();
  await contains('#detail',/没有可退的已发货商品/);await close();
  // A06: generate picking slip in-app; no external messaging.
  await nav('ship');
  await p.locator('[data-action^="notify:"]').click();await rev(9);
  await p.locator('#pickingPreview').waitFor({state:'attached'});
  assert.match(await p.locator('#pickingPreview').inputValue(),/旧收货地址/);
  await close();
  await stock([7,2,5,0]);
  await nav('ship');
  await p.locator('[data-action^="ship:"]').click();await rev(10);
  await contains('#shipList tbody tr',/已发货/);
  await stock([5,0,5,0]);
  await nav('finance');await tab('profit');await money('已发货毛利（扣退货）',60);
  // A07: set too many via the real form first; no request may commit.
  async function requestReturn(refundAmount,count,attemptExcess=false){
    await nav('return');await button('新增退货').click();
    const f=p.locator('#returnForm');
    await f.locator('[name=shipment_line_id]').selectOption({index:1});
    await f.locator('[name=reason]').fill('联合测试退货');
    await f.locator('[name=refund]').fill(String(refundAmount));
    await f.locator('[name=resale_price]').fill('39');
    if(attemptExcess){
      const prior=vault.revision;
      await f.locator('[name=quantity]').fill('3');
      assert.equal(await f.locator('[name=quantity]').evaluate(e=>e.validity.rangeOverflow),true);
      await button('保存退货',f).click();
      assert.equal(vault.revision,prior);assert.equal(await f.isVisible(),true);
    }
    await f.locator('[name=quantity]').fill(String(count));await button('保存退货',f).click();
  }
  await requestReturn(70,1,true);await rev(11);await p.locator('#returnForm').waitFor({state:'hidden'});
  await stock([5,0,5,0]);
  await nav('finance');await tab('daily');await money('实际退款',0);
  // A08: receipt restores discounted stock, no cash movement yet.
  await nav('return');await p.locator('[data-action^="approve:"]').click();await rev(12);
  await contains('#returnList',/待退款/);
  await stock([6,0,6,1]);
  await nav('finance');await tab('daily');await money('实际退款',0);
  await tab('profit');await summary([['已发货毛利（扣退货）',30],['退货冲减销售',70]]);
  const refund=async(value,n)=>{
    await nav('return');await p.locator('#returnList [data-action^="refund:"]').click();
    const f=p.locator('#refundPayment');
    const max=await f.locator('[name=value]').getAttribute('max');
    await f.locator('[name=value]').fill(String(Number(max)+1));
    assert.equal(await f.locator('[name=value]').evaluate(e=>e.validity.rangeOverflow),true);
    const before=vault.revision;await button('确认已退款',f).click();
    assert.equal(vault.revision,before);
    await f.locator('[name=value]').fill(String(value));await button('确认已退款',f).click();await rev(n);
    await f.waitFor({state:'hidden'});await close();
  };
  await refund(30,13);
  await contains('#returnList',/尚未退 ¥40.00/);
  await nav('finance');await tab('daily');await money('实际退款',30);
  await refund(40,14);
  await p.locator('[data-return-filter=done]').click();
  await contains('#returnList',/已登记退款/);
  // A09: rejected return should leave stock, cash and profit untouched.
  await requestReturn(0,1);await rev(15);await p.locator('#returnForm').waitFor({state:'hidden'});
  await p.locator('[data-action^="reject:"]').click();await rev(16);
  await p.locator('[data-return-filter=done]').click();await contains('#returnList',/已拒绝/);
  await stock([6,0,6,1]);
  // A10-A11: settle supplier and verify the three independent measures.
  await nav('finance');await tab('purchase');
  await p.locator('[data-fin-pay^="purchase:"]').click();
  await pay.locator('[name=value]').fill('180');await pay.locator('button[type=submit]').click();await rev(17);
  await p.locator('#detail').waitFor({state:'hidden'});
  await tab('daily');
  await summary([['实际收款',140],['实际付供应商',280],['实际退款',70],['现金净流入',-210],['累计客户未收',0],['累计供应商未付',0]]);
  await contains('#finContent p.finance-alert',/支出差额 ¥-250.00/);
  await reconcile(140,350,18);
  const d=await snapshot();
  assert.equal(d.payments.length,6);
  await tab('flows');
  await summary([['收入',140],['支出（含退款）',350]]);
  assert.equal(await p.locator('#finContent tbody tr').count(),6);
  await contains('#finContent tr',/退款.*¥30.00/s);await contains('#finContent tr',/退款.*¥40.00/s);
  await tab('profit');
  for(const period of ['month','year','today']){
    await p.locator('[data-fin-period='+period+']').click();await money('已发货毛利（扣退货）',30);
  }
  console.log(device,'shipment, partial refund, rejected return, cash -210 and profit 30 passed');
  // A12: read after real login/unlock in a second tab, retaining revisions.
  p=await context.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>errors.push(e.message));
  await enter();await stock([6,0,6,1]);
  await button('按箱看').click();await p.getByRole('heading',{name:/库存/}).first().waitFor();
  await nav('home');await button('业务记录').first().click();
  for(const re of [/JH-/,/XS-/,/FH-/])await contains('#app',re);
  await nav('ship');await contains('#shipList',/旧收货地址/);
  await nav('finance');await tab('daily');await contains('#finContent p.finance-ok',/无差额/);
  await summary([['实际退款',70],['现金净流入',-210]]);
  const {tables,summary:result}=await buildPreview(d,user);
  assert.equal(tables.purchase_orders[0].supplier_id,tables.suppliers[0].id);
  assert.equal(tables.sales_orders[0].customer_id,tables.customers[0].id);
  assert.equal(tables.sales_orders[0].shipping_address,'旧收货地址');
  assert.equal(tables.customers[0].address,'新收货地址');
  assert.equal(Object.keys(d.shops[0].daily_checks).length,1);
  assert.equal(tables.settings.length,0); // current preflight does not migrate this history
  assert.ok(result.blockers.includes('每日对账结果尚未接入分表'));
  assert.equal(result.canCutOver,false);
  assert.deepEqual(errors,[]);
  await rev(18);
  console.log(device,'FULL FLOW PASS; date controls and persisted reconciliation verified');
 }catch(e){console.log(device,'STATE',String(await p.locator('body').innerText()).slice(-3400),'ERR',errors,'API',calls);throw e;}
 finally{await context.close();}
}
} finally { await chrome.close();
server.close(); }
