const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const exported={exports:{}};new Function('module',core)(exported);
const {seed,purchase,boxOptions,expandPurchaseBoxes,boxBalances,sale,notifyWarehouse,ship}=exported.exports;
test('one box is traceable and keeps physical and reserved stock separated by size',()=>{
 const d=seed(),opts=boxOptions(d),choice={...opts[0],boxes:3},row={sku:'BOX-TEST',name:'盒装测试鞋',color:'黑',cost:10,box:choice};
 const packed=expandPurchaseBoxes([row]);
 assert.equal(packed.lines.length,15);
 assert.deepEqual(packed.lines.map(l=>l.qty),[3,4,5,5,3,3,4,5,5,3,3,4,5,5,3]);
 const id=purchase(d,{supplier:'虚构供应商',...packed});
 assert.equal(boxBalances(d,id).length,3);
 assert.deepEqual(boxBalances(d,id).map(b=>b.physical),[20,20,20]);
 const variant_id=d.variants.find(v=>v.size==='36'&&v.color==='黑').id;
 const saleId=sale(d,{customer:'虚构客户',delivery:{delivery_address:'虚构地址'},lines:[{variant_id,qty:4,price:17}]});
 assert.deepEqual(boxBalances(d,id).map(b=>b.available),[17,19,20]);
 notifyWarehouse(d,saleId);ship(d,saleId);
 assert.deepEqual(boxBalances(d,id).map(b=>b.physical),[17,19,20]);
 assert.deepEqual(boxBalances(d,id).map(b=>b.sizes[0].physical),[0,2,3]);
 assert.throws(()=>expandPurchaseBoxes([{...row,box:{...opts[2],boxes:1}}]),/尺码的双数/);
 const custom=expandPurchaseBoxes([{...row,box:{...opts[2],counts:[1,2,3,4,5],boxes:1,presetName:'试用男鞋箱'}}]);
 purchase(d,{supplier:'虚构供应商',...custom});
 assert.deepEqual(boxOptions(JSON.parse(JSON.stringify(d)))[3].counts,[1,2,3,4,5]);
 assert.throws(()=>purchase(d,{supplier:'虚构供应商',paid:99999,...custom}),/付款不能超过/);
 assert.equal(boxOptions(d).length,4);
});
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('mobile entry wheels expand three standard boxes and do not write before confirming stock', {skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const {TextEncoder,TextDecoder}=require('node:util');
 let data=seed(),revision=1,writes=0,alerts=[],payload;
 const dom=new DOM(html,{url:'https://local-box-ui.example/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.alert=x=>alerts.push(x);w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{
   if(url.endsWith('_read'))return Response.json({revision,payload:data});
   writes++;payload=JSON.parse(o.body).p_payload;data=payload;
   return Response.json({status:'saved',revision:++revision});
  };
 }});
 const w=dom.window, doc=w.document, q=s=>doc.querySelector(s);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 try{
  await q('#demoEntry').onclick();
  q('[data-go="purchase"]').click();
  q('[data-action="box-pick"]').click();
  assert.equal(q('[data-box-confirm]').textContent,'确定');
  const dial=q('[data-box-count]');
  dial.scrollTop=80;dial.dispatchEvent(new w.Event('scroll'));
  assert.match(q('[data-box-preview]').textContent,/20 双 × 3 箱 = 60 双/);
  q('[data-box-confirm]').click();
  assert.equal(q('#detail').open,false);
  assert.equal(writes,0);
  const form=q('#entry'), fill=(name,val)=>{form.elements[name].value=val;form.elements[name].dispatchEvent(new w.Event('input',{bubbles:true}))};
  fill('party','虚构供货商');fill('sku','PACK-01');fill('name','虚构鞋');fill('color','黑');fill('cost','10');
  assert.match(q('#total').textContent,/3 箱 · 60 双 · ¥600\.00/);
  form.requestSubmit(form.querySelector('button:not([type])'));
  await settle();
  assert.deepEqual(alerts,[]);
  assert.equal(writes,1, q("#entryStatus")?.textContent+" "+q("#total")?.textContent);
  const id=payload.purchases.at(-1).id;
  assert.deepEqual(boxBalances(payload,id).map(b=>b.physical),[20,20,20]);
  q('[data-go="stock"]').click();q('[data-action="stock-boxes"]').click();
  assert.match(q('#boxList').textContent,/第 3 箱/);
  q('[data-go="purchase"]').click();q('[data-action="box-pick"]').click();
  q('[data-box-type] [data-index="2"]').click();
  assert.match(q('[data-box-preview]').textContent,/40–44/);
  q('[data-box-confirm]').click();
  assert.match(q('[data-box-error]').textContent,/尺码的双数/);
  assert.equal(writes,1, q("#entryStatus")?.textContent+" "+q("#total")?.textContent);
 }finally{await settle();w.close();}
});
