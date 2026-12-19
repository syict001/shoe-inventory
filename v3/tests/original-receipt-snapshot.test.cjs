const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const dir of ['v3','v3-test']){
 const page=fs.readFileSync(path.join(__dirname,'../..',dir,'index.html'),'utf8');
 const core=page.slice(page.indexOf('const TABLES=['),page.indexOf('typeof module<"u"&&(module.exports={TABLES'));
 const receipt=page.slice(page.indexOf('const RECEIPT_SHOP_NAME='),page.indexOf('function showBusinessReceipt('));
 const finance=fs.readFileSync(path.join(__dirname,'../../src/pages/reconciliation/reconciliation.service.js'),'utf8');
 const api=new Function('appCloneData','fdate','e','fmt','cents','yuan','sumC','rememberBoxPresets',core+receipt+finance+
  '\nreturn {empty,purchase,sale,notifyWarehouse,ship,requestReturn,editPendingReturn,returnDraftToken,decide,recordReturnRefund,recordFinancePayment,receiptMarkup,receiptData,editPendingSale,pendingSaleEditVersion};'
 )(structuredClone,s=>new Date(s).toISOString().slice(0,10),value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;'),v=>'¥'+Number(v).toFixed(2),v=>Math.round(Number(v)*100),v=>v/100,(rows,fn)=>rows.reduce((n,x)=>n+fn(x),0),(_data,presets)=>assert.equal(presets.length,0));
 const find=(d,t,id)=>d[t].find(row=>row.id===id);
 function example(){
  const d=api.empty();
  const purchase=api.purchase(d,{supplier:'原供货商',lines:[{sku:'ORIGINAL-SKU',name:'原款',color:'黑',size:'40',qty:10,cost:15}]});
  const sale=api.sale(d,{customer:'原客户',delivery:{delivery_address:'虚构地址'},lines:[{variant_id:d.variants[0].id,qty:4,price:50}],paid:60});
  return {d,purchase,sale};
 }
 test(dir+' four receipts freeze names, product details, dates and printable amounts separately from payments',()=>{
  const {d,purchase,sale}=example();
  api.notifyWarehouse(d,sale);const shipment=api.ship(d,sale);
  const sl=d.shipment_lines[0],values={shipment_line_id:sl.id,quantity:1,refund:20,reason:'退鞋',resale_price:10};
  const ret=api.requestReturn(d,values);
  assert.equal(find(d,'returns',ret).receipt_snapshot,undefined);
  assert.doesNotMatch(api.receiptMarkup(d,ret,false,'return'),/退货专用章/);
  const initialLine=d.return_lines[0],token=api.returnDraftToken(find(d,'returns',ret),initialLine);
  api.editPendingReturn(d,ret,{...values,quantity:2,refund:25},token);
  assert.equal(find(d,'returns',ret).receipt_snapshot,undefined);
  api.decide(d,ret,true);
  const kinds={purchase,sale,shipment,return:ret},before={},asJson=JSON.parse(JSON.stringify(d));
  for(const [kind,id] of Object.entries(kinds)){
   const snapshot=api.receiptData(asJson,kind,id);
   assert.equal(snapshot.version,1);assert.equal(snapshot.revision,1);
   assert.match((before[kind]=api.receiptMarkup(d,id,false,kind)),/ORIGINAL-SKU/);
   assert.equal(snapshot.lines[0].size,'40');
  }
  assert.equal(find(d,'returns',ret).receipt_snapshot.lines[0].sum,25);
  assert.equal(find(d,'returns',ret).receipt_snapshot.lines[0].qty,2);
  assert.ok(find(d,'shipments',shipment).receipt_snapshot.lines.every(x=>!('price' in x)&&!('sum' in x)&&!('unit_cost' in x)));
  assert.doesNotMatch(before.shipment,/采购价|单价|¥/u);
  d.suppliers[0].name='更新供货商';d.customers[0].name='更新客户';d.products[0].sku='RENAME';d.products[0].name='改款';d.variants[0].color='蓝';d.variants[0].size='41';
  api.recordFinancePayment(d,'sale',sale,10,'微信');api.recordFinancePayment(d,'sale',sale,5,'微信');
  api.recordFinancePayment(d,'purchase',purchase,10,'微信');api.recordFinancePayment(d,'purchase',purchase,15,'微信');
  api.recordReturnRefund(d,ret,5,'微信');api.recordReturnRefund(d,ret,10,'微信');
  for(const [kind,id] of Object.entries(kinds))assert.equal(api.receiptMarkup(d,id,false,kind),before[kind]);
  const data=api.receiptData(d,'sale',sale);data.lines[0].sku='external mutation';
  assert.equal(api.receiptData(d,'sale',sale).lines[0].sku,'ORIGINAL-SKU');
 });
 test(dir+' authorized sale correction preserves the previously issued snapshot',()=>{
  const {d,sale}=example(),old=find(d,'sales',sale),line=d.sale_lines[0];
  const first=structuredClone(old.receipt_snapshot);
  const revise=()=>api.editPendingSale(d,sale,{customer_id:old.customer_id,delivery:{delivery_address:'测试地址'},lines:[{id:line.id,qty:2,price:45}],expected:api.pendingSaleEditVersion(d,find(d,'sales',sale))});
  revise();
  const doc=find(d,'sales',sale);
  assert.equal(doc.receipt_snapshot.revision,2);
  assert.deepEqual(doc.edit_history[0].previous_receipt,first);
  assert.equal(doc.receipt_snapshot.number,first.number);
  assert.equal(doc.receipt_snapshot.lines[0].price,45);
  assert.equal(doc.receipt_snapshot.lines[0].qty,2);
  api.notifyWarehouse(d,sale);
  assert.throws(revise,/不能直接修改/);
  assert.equal(find(d,'sales',sale).receipt_snapshot.revision,2);
 });
 test(dir+' legacy receipts are not stamped as new snapshots or silently recovered',()=>{
  const {d,sale}=example();delete find(d,'sales',sale).receipt_snapshot;
  api.notifyWarehouse(d,sale);
  d.customers[0].name='当前客户名称';
  const html=api.receiptMarkup(d,sale,false,'sale');
  assert.match(html,/历史单据 · 未存原单快照/);
  assert.match(html,/当前客户名称/);
  assert.equal(find(d,'sales',sale).receipt_snapshot,undefined);
 });
}
