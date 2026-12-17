const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('sales combine category and brand; stock labels old products without changing quantities',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 let payload=seed(),revision=1,writes=0,alerts=[];
 for(const [sku,category,brand] of [['W40','女鞋','试验品牌 A'],['M40','男鞋','试验品牌 A'],['MX40','男鞋','试验品牌 B'],['U40','','']]){
  purchase(payload,{supplier:'虚构供货商',lines:[{sku,name:'测试鞋',color:'黑',size:'40',qty:10,cost:10}]});
  const p=payload.products.find(p=>p.sku===sku);if(category)p.category=category;if(brand)p.brand=brand;
 }
 const dom=new DOM(html,{url:'https://local-category.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.alert=s=>alerts.push(s);w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{const a=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(a.p_revision===revision?{revision}:{revision,payload});writes++;payload=a.p_payload;return Response.json({status:'saved',revision:++revision})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 const filter=(category,row=q('#lines .formline'))=>row.querySelector('[data-sale-category="'+category+'"]').click();
 const choices=()=>q('[name=variant_id]').textContent;
 try{
  await q('#demoEntry').onclick();
  q('#nav [data-go="sale"]').click();
  assert.match(choices(),/W40/);assert.match(choices(),/M40/);assert.match(choices(),/U40/);
  filter('女鞋');assert.match(choices(),/W40/);assert.doesNotMatch(choices(),/M40|U40/);
  filter('男鞋');assert.match(choices(),/M40/);assert.match(choices(),/MX40/);assert.doesNotMatch(choices(),/W40|U40/);
  const brand=q('[name=saleBrand]');brand.value='brand:试验品牌 a';brand.dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(choices(),/M40/);assert.doesNotMatch(choices(),/MX40|W40/);
  const f=q('#entry'),sel=f.elements.variant_id;sel.value=sel.options[1].value;f.elements.qty.value=2;f.elements.price.value=25;
  f.elements.price.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(f.elements.paid.value,'50.00');
  filter('女鞋');assert.equal(sel.value,'');assert.equal(f.elements.paid.value,'0.00');
  assert.equal(writes,0);
  q('#nav [data-go="stock"]').click();
  const row=[...w.document.querySelectorAll('#stocklist tbody tr')].find(r=>r.textContent.includes('U40'));
  row.querySelector('button').click();q('[data-action^="shoe-category:"]').click();
  const stockBefore=JSON.stringify(payload.inventory_movements);
  const mark=q('#shoeCategoryForm');mark.elements.category.value='男鞋';mark.elements.brandPick.value='new:';mark.elements.brandPick.dispatchEvent(new w.Event('change',{bubbles:true}));mark.elements.brandNew.value='新试验品牌';mark.requestSubmit();
  await settle();await settle();
  assert.equal(writes,1);assert.equal(payload.products.find(p=>p.sku==='U40').category,'男鞋');
  assert.equal(payload.products.find(p=>p.sku==='U40').brand,'新试验品牌');assert.equal(JSON.stringify(payload.inventory_movements),stockBefore);
  q('#detail [data-action="close"]').click();q('#nav [data-go="sale"]').click();filter('男鞋');
  assert.match(choices(),/U40/);
  const after=q('[name=saleBrand]');after.value='brand:新试验品牌';after.dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(choices(),/U40/);assert.doesNotMatch(choices(),/M40|MX40/);
  q('#nav [data-go="purchase"]').click();q('[data-action="box-pick"]').click();q('[data-box-confirm]').click();
  assert.equal(q('[data-box-row] [name=category]').value,'女鞋');
  assert.equal(writes,1);assert.deepEqual(alerts,[]);
 }finally{await settle();w.close()}
});
