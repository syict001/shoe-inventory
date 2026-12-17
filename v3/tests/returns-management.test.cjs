const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const extract=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const c={exports:{}};new Function('module',extract)(c);
const {seed,sale,notifyWarehouse,ship,requestReturn,decide}=c.exports;
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),wait=()=>new Promise(r=>setImmediate(r));
function fixture(){
 const d=seed(),id=sale(d,{customer:'虚构鞋店',paid:400,delivery:{delivery_address:'测试地址'},lines:[{variant_id:d.variants[0].id,qty:8,price:50}]});
 notifyWarehouse(d,id);const sh=ship(d,id),lineId=d.shipment_lines.find(l=>l.shipment_id===sh).id;
 const make=(reason,refund)=>requestReturn(d,{shipment_line_id:lineId,quantity:1,reason,refund,resale_price:25});
 const pending=make('待收货测试',20),refund=make('待退款测试',25),done=make('已拒绝测试',10),zero=make('无需退款测试',0);
 decide(d,refund,true);decide(d,done,false);decide(d,zero,true);
 return {d,id,lineId,pending,refund,done,zero};
}
test('management opens on pending receipt and refund items and keeps history available',{skip:!DOM},async()=>{
 const {d,pending,refund,done,zero}=fixture();
 const dom=new DOM(html,{url:'https://returns-management.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async url=>{assert.match(url,/_read$/);return Response.json({revision:1,payload:d})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),row=id=>q('#returnList [data-action="detail:return:'+id+'"]');
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="return"]').click();await wait();
  assert.equal(q('#app h1').textContent,'退货管理');
  assert.equal(q('#returnForm'),null);
  assert.equal(q('[data-return-filter="pending"]').getAttribute('aria-pressed'),'true');
  assert.ok(row(pending));assert.ok(row(refund));assert.equal(row(done),null);assert.equal(row(zero),null);
  assert.ok(q('[data-action="approve:'+pending+'"]'));
  assert.ok(q('[data-action="refund:'+refund+'"]'));
  q('[data-return-filter="done"]').click();assert.ok(row(done));assert.ok(row(zero));assert.equal(row(pending),null);
  q('[data-return-filter="all"]').click();assert.ok(row(pending));assert.ok(row(done));
  q('#nav [data-go="home"]').click();q('#nav [data-go="return"]').click();
  assert.equal(q('[data-return-filter="pending"]').getAttribute('aria-pressed'),'true');
 }finally{await wait();w.close()}
});
test('add return is on demand; failure keeps input and a successful request does not change stock or cash',{skip:!DOM},async()=>{
 const {d,lineId}=fixture();
 let data=d,revision=1,writes=0,reject=true;
 const oldMoves=JSON.stringify(data.inventory_movements),oldPay=JSON.stringify(data.payments);
 const dom=new DOM(html,{url:'https://returns-add.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};
  w.fetch=async(url,o)=>{const b=JSON.parse(o.body);
   if(url.endsWith('_read'))return Response.json(b.p_revision===revision?{revision}:{revision,payload:data});
   writes++;if(reject)return Response.json({status:'rate'});
   assert.equal(b.p_expected,revision);data=b.p_payload;return Response.json({status:'saved',revision:++revision});
  };
 }});
 const w=dom.window,q=s=>w.document.querySelector(s);
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="return"]').click();await wait();
  q('[data-action="return-new"]').click();const f=q('#returnForm');
  assert.equal(q('#detail').open,true);
  assert.match(f.elements.shipment_line_id.textContent,/XS-/);
  f.elements.shipment_line_id.value=lineId;f.elements.shipment_line_id.dispatchEvent(new w.Event('change'));
  assert.equal(f.elements.quantity.max,'5');
  f.elements.quantity.value='2';f.elements.reason.value='新增退货测试';f.elements.refund.value='40';f.elements.resale_price.value='25';
  f.requestSubmit();await wait();await wait();await wait();
  assert.equal(writes,1);assert.equal(q('#detail').open,true);
  assert.match(q('[data-return-save-status]').textContent,/保存未确认/);
  assert.equal(f.elements.reason.value,'新增退货测试');
  assert.equal(f.elements.quantity.value,'2');
  reject=false;f.requestSubmit();await wait();await wait();
  assert.equal(writes,2);assert.equal(q('#detail').open,false);
  assert.equal(data.returns.at(-1).reason,'新增退货测试');
  assert.equal(data.returns.at(-1).status,'待收货审核');
  assert.equal(JSON.stringify(data.inventory_movements),oldMoves);
  assert.equal(JSON.stringify(data.payments),oldPay);
  assert.ok(q('#returnList [data-action="detail:return:'+data.returns.at(-1).id+'"]'));
 }finally{await wait();w.close()}
});
