const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('sales combine category, supplier, color and size; inventory tags do not change quantities',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 let payload=seed(),revision=1,writes=0,alerts=[];
 for(const [sku,category,supplier] of [['W40','女鞋','雪狐狸专卖'],['M40','男鞋','雪狐狸专卖'],['MX40','男鞋','另一家测试供货商'],['U40','','另一家测试供货商']]){
  purchase(payload,{supplier,lines:[{sku,name:'测试鞋',color:'黑',size:'40',qty:10,cost:10}]});
  const p=payload.products.find(p=>p.sku===sku);if(category)p.category=category;
 }
 const fox=payload.suppliers.find(p=>p.name==='雪狐狸专卖');
 purchase(payload,{supplier:'另一家测试供货商',lines:[{sku:'M40',name:'测试鞋',color:'黑',size:'40',qty:70,cost:12}]});
 purchase(payload,{supplier:'雪狐狸专卖',lines:[{sku:'W40',name:'测试鞋',color:'白',size:'39',qty:7,cost:10},{sku:'W40',name:'测试鞋',color:'白',size:'41',qty:4,cost:10},{sku:'M40',name:'测试鞋',color:'白',size:'39',qty:5,cost:10}]});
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
  assert.equal(q('.sale-sku-label').textContent,'型号');
  assert.match(choices(),/W40/);assert.match(choices(),/M40/);assert.match(choices(),/U40/);
  filter('女鞋');assert.match(choices(),/W40/);assert.doesNotMatch(choices(),/M40|U40/);
  filter('男鞋');assert.match(choices(),/M40/);assert.match(choices(),/MX40/);assert.doesNotMatch(choices(),/W40|U40/);
  const supplier=q('[name=supplier_id]');supplier.value=fox.id;supplier.dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(choices(),/M40/);assert.doesNotMatch(choices(),/MX40|W40|可用/);
  const f=q('#entry'),sel=f.elements.variant_id;sel.value=sel.options[1].value;sel.dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(q('[data-hint]').textContent,/本行可开 10 双/);f.elements.qty.value=2;f.elements.price.value=25;
  f.elements.price.dispatchEvent(new w.Event('input',{bubbles:true}));f.elements.collection_state.value='full';f.elements.collection_state.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(f.elements.paid.value,'50.00');
  filter('女鞋');assert.equal(sel.value,'');assert.equal(f.elements.paid.value,'0.00');
  const facet=(name,value)=>{const x=q('[name='+name+']');x.value=value;x.dispatchEvent(new w.Event('change',{bubbles:true}));return x};
  assert.equal(sel.options.length,4);
  facet('sale_color','白');assert.equal(sel.options.length,3);assert.deepEqual([...q('[name=sale_size]').options].map(x=>x.value),['','39','41']);
  facet('sale_size','39');assert.equal(sel.options.length,2);assert.match(choices(),/白 \/ 39/);assert.doesNotMatch(choices(),/41|M40/);
  q('[data-sku-picker]').click();assert.equal(q('#detail .sku-sheet-head h2').textContent,'选择型号');assert.match(q('#detail .sku-search').textContent,/型号搜索/);assert.equal(q('#detail .sku-choice-list').querySelectorAll('button').length,1);
  q('#detail .sku-choice-item').click();assert.ok(sel.value);
  facet('sale_color','');assert.equal(q('[name=sale_size]').value,'39');
  facet('sale_size','');assert.equal(sel.options.length,4);assert.ok(sel.value);
  assert.equal(writes,0);
  q('#nav [data-go="stock"]').click();assert.equal(q('#stocklist th').textContent,'型号');
  const row=[...w.document.querySelectorAll('#stocklist tbody tr')].find(r=>r.textContent.includes('U40'));
  row.querySelector('button').click();q('[data-action^="shoe-category:"]').click();
  const stockBefore=JSON.stringify(payload.inventory_movements);
  const mark=q('#shoeCategoryForm');mark.elements.category.value='男鞋';mark.elements.brandPick.value='new:';mark.elements.brandPick.dispatchEvent(new w.Event('change',{bubbles:true}));mark.elements.brandNew.value='新试验品牌';mark.requestSubmit();
  await settle();await settle();
  assert.equal(writes,1);assert.equal(payload.products.find(p=>p.sku==='U40').category,'男鞋');
  assert.equal(payload.products.find(p=>p.sku==='U40').brand,'新试验品牌');assert.equal(JSON.stringify(payload.inventory_movements),stockBefore);
  q('#detail [data-action="close"]').click();q('#nav [data-go="sale"]').click();filter('男鞋');
  assert.match(choices(),/U40/);
  const after=q('[name=supplier_id]');after.value=fox.id;after.dispatchEvent(new w.Event('change',{bubbles:true}));assert.match(choices(),/M40/);assert.doesNotMatch(choices(),/U40|MX40/);
  q('#nav [data-go="purchase"]').click();q('[data-action="box-pick"]').click();q('[data-box-confirm]').click();
  assert.equal(q('[data-box-row] [name=category]').value,'女鞋');
  assert.match(q('[data-box-row] [name=sku]').closest('label').textContent,/型号/);
  assert.equal(writes,1);assert.deepEqual(alerts,[]);
 }finally{await settle();w.close()}
});
