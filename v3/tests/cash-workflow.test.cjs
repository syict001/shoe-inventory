const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const c={exports:{}};new Function('module',core)(c);
const {seed,sale,ship,notifyWarehouse,requestReturn,decide,recordReturnRefund,returnRefundInfo,lots}=c.exports;
function orderToReturn(){
 const d=seed(),variant_id=d.variants[0].id;
 const id=sale(d,{customer:'虚构退款客户',delivery:{delivery_address:'测试地址'},lines:[{variant_id,qty:4,price:30}],paid:90,collection:'partial'});
 notifyWarehouse(d,id);const sh=ship(d,id),sl=d.shipment_lines.find(l=>l.shipment_id===sh);
 const ret=requestReturn(d,{shipment_line_id:sl.id,quantity:2,refund:30,reason:'虚构退货',resale_price:20});
 return {d,id,ret};
}
test('received stock and recorded refund are separate; partial refunds and old cash history are safe',()=>{
 const {d,id,ret}=orderToReturn();
 assert.throws(()=>recordReturnRefund(d,ret,10,'微信'),/未收货/);
 const before=d.payments.length;decide(d,ret,true);
 assert.equal(d.payments.length,before);
 const lot=d.return_lines.find(l=>l.return_id===ret).id;
 assert.equal(lots(d).find(l=>l.lot_id===lot).physical,2);
 assert.deepEqual(returnRefundInfo(d,ret),{request:30,paid:0,due:30,status:'待退款',canRecord:true});
 assert.throws(()=>recordReturnRefund(d,ret,31,'微信'),/尚未退/);
 recordReturnRefund(d,ret,10,'微信');
 assert.equal(returnRefundInfo(d,ret).due,20);
 recordReturnRefund(d,ret,20,'现金');
 assert.equal(returnRefundInfo(d,ret).status,'已登记退款');
 assert.throws(()=>recordReturnRefund(d,ret,1,'微信'),/已退完/);
 assert.equal(d.payments.filter(p=>p.return_id===ret).reduce((a,p)=>a+p.amount,0),30);
 assert.equal(d.payments.find(p=>p.sale_id===id).amount,90);
});
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('finance payment save failure keeps entered amount, method and note; retry closes after database confirmation',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 let d=seed(),rev=1,attempts=0,fail=true,release;
 const dom=new DOM(html,{url:'https://fin-dialog-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};
  w.fetch=async(url,o)=>{const body=JSON.parse(o.body);
   if(url.endsWith('_read'))return Response.json(body.p_revision===rev?{revision:rev}:{revision:rev,payload:d});
   attempts++;await new Promise(resolve=>{release=resolve});
   if(fail)return Response.json({status:'rate'});
   assert.equal(body.p_expected,rev);d=body.p_payload;return Response.json({status:'saved',revision:++rev});
  };
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="finance"]').click();
  [...w.document.querySelectorAll('button')].find(b=>b.textContent==='客户欠款').click();
  q('[data-fin-pay^="sale:"]').click();
  const f=q('#finPayment');f.elements.value.value='25';f.elements.method.value='现金';f.elements.note.value='付了第一笔';
  f.requestSubmit();await settle();
  assert.equal(q('#detail').open,true);assert.match(f.querySelector('[role=status]').textContent,/正在保存/);
  release();await settle();await settle();
  assert.equal(q('#detail').open,true);
  assert.match(f.querySelector('[role=status]').textContent,/保存未确认/);
  assert.equal(f.elements.value.value,'25');assert.equal(f.elements.method.value,'现金');assert.equal(f.elements.note.value,'付了第一笔');
  assert.equal(d.payments.length,0);
  fail=false;f.requestSubmit();await settle();release();await settle();await settle();
  assert.equal(q('#detail').open,false);assert.equal(attempts,2);
  assert.deepEqual([d.payments[0].amount,d.payments[0].method,d.payments[0].notes],[25,'现金','付了第一笔']);
 }finally{await settle();w.close()}
});
test('received returns show a separate refund button; refund only appears in cash after confirmation',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 let {d,ret}=orderToReturn(),rev=1;
 const dom=new DOM(html,{url:'https://refund-dialog-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};w.confirm=()=>true;
  w.fetch=async(url,o)=>{const body=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(body.p_revision===rev?{revision:rev}:{revision:rev,payload:d});d=body.p_payload;return Response.json({status:'saved',revision:++rev})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="return"]').click();await settle();
  q('[data-action="approve:'+ret+'"]').click();await settle();await settle();
  assert.equal(d.payments.filter(p=>p.return_id===ret).length,0);
  q('[data-action="refund:'+ret+'"]').click();
  const f=q('#refundPayment');assert.equal(f.elements.value.value,'30');
  f.elements.value.value='10';f.elements.method.value='支付宝';f.requestSubmit();await settle();await settle();
  assert.equal(d.payments.find(p=>p.return_id===ret).amount,10);
  assert.match(q('#detail').textContent,/实际已退¥10\.00/);
  assert.match(q('#detail').textContent,/已退一部分/);
  assert.ok(q('#detail [data-action="refund:'+ret+'"]'));
 }finally{await settle();w.close()}
});
