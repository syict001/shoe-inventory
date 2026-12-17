const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
let clock='2026-12-17T15:55:00Z';
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[clock]))}}
const c={exports:{}};new Function('module','Date',core+'\nmodule.exports.hydrate=hydrateOrderNumbers;')(c,FixedDate);
const {empty,purchase,sale,shipmentText,hydrate,notifyWarehouse,ship}=c.exports;
const buy={supplier:'虚构供应商',lines:[{sku:'A05',name:'测试鞋',color:'黑',size:'40',qty:50,cost:20}]};
const sell=(d,qty=1)=>sale(d,{customer:'虚构鞋店',delivery:{delivery_address:'测试地址'},lines:[{variant_id:d.variants[0].id,qty,price:30}]});
function oldRows(){
 clock='2026-12-17T15:55:00Z';
 const d=empty();
 const previous=purchase(d,buy);
 clock='2026-12-17T16:01:00Z';
 const p1=purchase(d,buy),s1=sell(d);
 clock='2026-12-17T16:02:00Z';
 const p2=purchase(d,buy),s2=sell(d);
 for(const row of [...d.purchases,...d.sales])delete row.doc_no;
 d.purchases.reverse();d.sales.reverse();
 return {d,previous,p1,p2,s1,s2};
}
test('backfill is stable, preserves original IDs, uses separate China-day counters and rejects without consuming numbers',()=>{
 const {d,previous,p1,p2,s1,s2}=oldRows();
 const before=structuredClone(d),n=(table,id)=>d[table].find(x=>x.id===id).doc_no;
 const other=structuredClone(d);other.purchases.reverse();other.sales.reverse();hydrate(other);
 hydrate(d);
 assert.equal(n('purchases',previous),'JH-261217-001');
 assert.equal(n('purchases',p1),'JH-261218-001');
 assert.equal(n('purchases',p2),'JH-261218-002');
 assert.equal(n('sales',s1),'XS-261218-001');
 assert.equal(n('sales',s2),'XS-261218-002');
 for(const table of ['purchases','sales']){
  for(const row of d[table])assert.equal(row.doc_no,other[table].find(r=>r.id===row.id).doc_no);
 }
 assert.deepEqual(Object.fromEntries(Object.entries(d).map(([key,rows])=>[key,rows.map(({doc_no,...row})=>row)])),before);
 assert.match(shipmentText(d,s1),/单号：XS-261218-001/);
 const snapshot=structuredClone(d);
 hydrate(d);assert.deepEqual(d,snapshot);
 assert.throws(()=>sell(d,999),/库存不足/);
 assert.deepEqual(d,snapshot);
 assert.equal(n('sales',sell(d)),'XS-261218-003');
 assert.equal(n('purchases',purchase(d,buy)),'JH-261218-003');
 clock='2026-12-18T16:00:00Z';
 assert.equal(n('sales',sell(d)),'XS-261219-001');
});
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('published app finds old and new numbers, aligns China date and prints matching receipts and picking text',{skip:!DOM},async()=>{
 const {d,previous,p1,s1}=oldRows();
 notifyWarehouse(d,s1);
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),copied=[];
 const dom=new DOM(html,{url:'https://numbers-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async x=>copied.push(x)}});
  w.fetch=async(url,o)=>{assert.match(url,/_read$/,'reading or printing must not write data');const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload:d})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 const input=(selector,value,event='input')=>{const el=q(selector);el.value=value;el.dispatchEvent(new w.Event(event,{bubbles:true}))};
 const action=id=>q('[data-action="'+id+'"]').click();
 try{
  await q('#demoEntry').onclick();
  action('records');
  input('#recordSearch',s1.slice(0,8).toUpperCase());assert.match(q('#records').textContent,/XS-261218-001/);
  input('#recordSearch','xs-261218-001');
  assert.equal(q('#records tbody').children.length,1);
  input('#recordPeriod','day','change');input('#recordDay','2026-12-17','change');
  assert.match(q('#records').textContent,/暂无匹配/);
  input('#recordDay','2026-12-18','change');
  action('detail:sale:'+s1);assert.match(q('#detail').textContent,/销售单号XS-261218-001/);
  action('receipt:sale:'+s1);assert.match(q('#saleReceipt').textContent,/销售单号：XS-261218-001/);
  q('#detail [data-action="close"]').click();
  input('#recordSearch','JH-261218-001');action('detail:purchase:'+p1);
  action('receipt:purchase:'+p1);assert.match(q('#saleReceipt').textContent,/进货单号：JH-261218-001/);
  q('#detail [data-action="close"]').click();
  input('#recordSearch',previous);
  assert.match(q('#records').textContent,/暂无匹配/);
  input('#recordDay','2026-12-17','change');assert.match(q('#records').textContent,/JH-261217-001/);
  q('#nav [data-go="ship"]').click();input('#shipSearch','XS-261218-001');
  assert.equal(q('#shipList tbody').children.length,1);
  action('wechat:'+s1);assert.equal(copied.length,0);q('#pickingCopy').click();assert.match(copied[0],/单号：XS-261218-001/);
 }finally{await settle();w.close()}
});

test('concurrent clients cannot commit the same number and retry uses the latest sequence',async()=>{
 const {d}=oldRows(),vm=require('node:vm'),{webcrypto}=require('node:crypto');
 let row={revision:1,payload:d};
 const fetch=async(url,o)=>{
  const b=JSON.parse(o.body);
  if(url.endsWith('_read'))return Response.json(b.p_revision===row.revision?{revision:row.revision}:row);
  if(b.p_expected!==row.revision)return Response.json({status:'conflict'});
  row={revision:row.revision+1,payload:b.p_payload,write_id:b.p_write_id};
  return Response.json({status:'saved',revision:row.revision});
 };
 const client=()=>vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../demo-sync.js'),'utf8')+'\nV3Demo',{fetch,crypto:webcrypto,TABLES:c.exports.TABLES,TextEncoder,AbortController,setTimeout,clearTimeout});
 const a=client(),b=client(),one=hydrate(await a.sync()),two=hydrate(await b.sync());
 const first=sell(one),stale=sell(two);
 assert.equal(one.sales.find(x=>x.id===first).doc_no,two.sales.find(x=>x.id===stale).doc_no);
 await a.save(one);
 await assert.rejects(b.save(two),/没有覆盖/);
 const current=hydrate(await b.sync()),next=sell(current);
 await b.save(current);
 assert.equal(row.payload.sales.find(x=>x.id===first).doc_no,'XS-261218-003');
 assert.equal(row.payload.sales.find(x=>x.id===next).doc_no,'XS-261218-004');
 assert.equal(row.payload.sales.some(x=>x.id===stale),false);
});

test('shipments number independently by actual China dispatch date and keep existing sales numbers',()=>{
 const {d,s1,s2}=oldRows();
 hydrate(d);
 clock='2026-12-18T15:59:59.999Z';
 notifyWarehouse(d,s1);
 const sh1=ship(d,s1);
 assert.equal(d.shipments[0].doc_no,'FH-261218-001');
 assert.equal(d.shipments[0].created_at,d.shipments[0].shipped_at);
 const old=d.shipments[0];delete old.doc_no;old.created_at='2026-12-18T16:00:00.000Z';
 hydrate(d);assert.equal(old.doc_no,'FH-261218-001','actual shipping date takes precedence over record creation date');
 assert.match(shipmentText(d,s1),/单号：XS-261218-001/);
 assert.doesNotMatch(shipmentText(d,s1),/FH-261218-/);
 const before=structuredClone(d);
 assert.throws(()=>ship(d,s1),/已发货/);
 assert.deepEqual(d,before);
 clock='2026-12-18T16:00:00Z';
 notifyWarehouse(d,s2);const sh2=ship(d,s2);
 assert.equal(d.shipments.find(row=>row.id===sh2).doc_no,'FH-261219-001');
 const next=sell(d);
 notifyWarehouse(d,next);const sh3=ship(d,next);
 assert.equal(d.shipments.find(row=>row.id===sh3).doc_no,'FH-261219-002');
 assert.ok(d.shipments.some(row=>row.id===sh1));
});
for(const mode of ['clipboard','manual'])test('dispatch search and copy agree with the printed FH number: '+mode,{skip:!DOM},async()=>{
 const {d,s1}=oldRows();
 hydrate(d);notifyWarehouse(d,s1);
 clock='2026-12-18T16:01:00Z';
 const id=ship(d,s1);delete d.shipments[0].doc_no;
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),copied=[];
 const dom=new DOM(html,{url:'https://dispatch-nos.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  if(mode==='clipboard')Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async value=>copied.push(value)}});
  else w.document.execCommand=()=>false;
  w.fetch=async(url,o)=>{assert.match(url,/_read$/);const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload:d})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),flush=()=>new Promise(r=>setImmediate(r));
 const input=(selector,value)=>{const el=q(selector);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
 const action=name=>q('[data-action="'+name+'"]').click();
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="ship"]').click();await flush();
  input('#shipSearch',id.slice(0,8).toUpperCase());
  assert.equal(q('#shipList tbody').children.length,1);
  assert.match(q('#shipList').textContent,/FH-261219-001/);
  input('#shipSearch','fh-261219-001');
  assert.equal(q('#shipList tbody').children.length,1);
  action('detail:shipment:'+id);
  assert.match(q('#detail').textContent,/发货单号FH-261219-001.*销售单号XS-261218-001/);
  assert.match(q('#detail').textContent,/北京时间.*2026-12-19 00:01:00/);
  action('shipment-no-copy:'+id);await flush();
  const alt=q('.shipment-copy-fallback');
  if(mode==='clipboard'){
   assert.deepEqual(copied,['FH-261219-001']);assert.equal(alt.hidden,true);
   assert.match(q('#shipmentCopyStatus').textContent,/已复制/);
  }else{
   assert.equal(alt.hidden,false);assert.equal(alt.value,'FH-261219-001');
   assert.equal(alt.selectionStart,0);assert.equal(alt.selectionEnd,alt.value.length);
   assert.match(q('#shipmentCopyStatus').textContent,/已选中/);
  }
  action('receipt:shipment:'+id);
  assert.match(q('#saleReceipt').textContent,/发货单号：FH-261219-001.*销售单号：XS-261218-001/);
  q('#detail [data-action="close"]').click();
  action('records-shipment');input('#recordSearch',id.slice(0,8));
  assert.equal(q('#records tbody').children.length,1);
  assert.match(q('#records').textContent,/FH-261219-001/);
  input('#recordSearch','FH-261219-001');
  assert.equal(q('#records tbody').children.length,1);
 }finally{await flush();w.close()}
});
