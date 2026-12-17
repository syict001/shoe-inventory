const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const c={exports:{}};new Function('module',core)(c);
const {checkedPhone,seed,saveParty,sale,setDelivery}=c.exports;
test('phone checks common lengths and treats blanks as optional',()=>{
 for(const valid of ['','  ','024-0000-0101','010-00000001','138 0000 0001','+86 (024) 0000-0101','+86 24 0000-0101','+86 13800000001','+81 90 0000 0001']){
  assert.equal(checkedPhone(valid),valid.trim());
 }
 assert.equal(checkedPhone('０２４－００００－０１０１'),'024-0000-0101');
 for(const wrong of ['1523585','1380000000','138000000001','+86 1380000000','+86 138000000001','+81 012','abc13800000001','--------','+00000000000','+1234567890123456']){
  assert.throws(()=>checkedPhone(wrong),/11 位/,wrong);
 }
});
test('invalid customer, supplier, sale and address update leave the draft data unchanged',()=>{
 const d=seed(),before=structuredClone(d),variant_id=d.variants[0].id,id=d.sales[0].id;
 assert.throws(()=>saveParty(d,'customers',null,{name:'样例客户',phone:'12345'}),/11 位/);
 assert.throws(()=>saveParty(d,'suppliers',null,{name:'样例供货商',phone:'12345'}),/11 位/);
 assert.throws(()=>setDelivery(d,id,{phone:'12345',delivery_address:'演示地址'}),/11 位/);
 assert.throws(()=>sale(d,{customer:'样例客户',lines:[{variant_id,qty:1,price:80}],delivery:{phone:'12345'}}),/11 位/);
 assert.deepEqual(d,before);
 setDelivery(d,id,{phone:'024-0000-0101',delivery_address:'演示地址'});
 assert.equal(d.sales[0].phone,'024-0000-0101');
});
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('shipment address editor shows the phone error inline, then saves without losing the address',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 let d=seed(),revision=1,writes=0;
 const dom=new DOM(html,{url:'https://phone-validation.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{const b=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(b.p_revision===revision?{revision}:{revision,payload:d});writes++;d=b.p_payload;return Response.json({status:'saved',revision:++revision})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),wait=()=>new Promise(r=>setImmediate(r));
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="ship"]').click();await wait();
  q('[data-action^="address:"]').click();
  const f=q('#deliveryForm');
  f.elements.recipient.value='测试店长';f.elements.phone.value='1523585';f.elements.delivery_address.value='测试地址，请勿寄件';
  f.requestSubmit();await wait();
  assert.equal(writes,0);assert.equal(q('#detail').open,true);
  assert.match(q('[data-save-status]').textContent,/11 位/);
  assert.equal(f.elements.delivery_address.value,'测试地址，请勿寄件');
  f.elements.phone.value='024-0000-0101';f.requestSubmit();await wait();await wait();
  assert.equal(writes,1);assert.equal(q('#detail').open,false);
  assert.equal(d.sales[0].phone,'024-0000-0101');
 }finally{await wait();w.close()}
});
