const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('same-order rows share stock, mixed condition is not added to the displayed limit, and excess cannot save',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),data=seed();
 const order=purchase(data,{supplier:'虚构供应商',lines:[{sku:'DRAFT-38',name:'测试鞋',color:'黑',size:'38',qty:65,cost:10}]});
 const l=data.purchase_lines.find(x=>x.purchase_id===order),supplier=data.suppliers.find(x=>x.name==='虚构供应商').id,variant=l.variant_id;
 data.inventory_movements.push({variant_id:variant,lot_id:'discount2',qty_delta:2,condition:'折价',unit_cost:10});
 let revision=1,writes=0,saved;
 const dom=new DOM(html,{url:'https://test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.alert=()=>{};w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{const a=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(a.p_revision===revision?{revision}:{revision,payload:saved||data});writes++;saved=a.p_payload;return Response.json({status:'saved',revision:++revision})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 const set=(scope,name,value,type='input')=>{const e=scope.querySelector('[name='+name+']');e.value=value;e.dispatchEvent(new w.Event(type,{bubbles:true}));return e};
 const hint=row=>row.querySelector('[data-hint]').textContent;
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="sale"]').click();await settle();
  const f=q('#entry');set(f,'party','虚构客户');q('[data-action="add"]').click();
  const [first,second]=q('#lines').children;
  set(first,'supplier_id',supplier,'change');
  first.querySelector('[data-sku-picker]').click();
  const popup=q('#detail');
  assert.equal(popup.open,true);
  const pool=popup.querySelector('.sku-choice-scroll'), item=[...pool.querySelectorAll('[data-sku-option]')].find(o=>o.dataset.skuOption===variant);
  assert.match(item.textContent,/65双38码黑DRAFT-38 · 测试鞋/);
  const search=popup.querySelector('[data-sku-search]');
  search.value=' DRAFT-38 ';search.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(pool.querySelectorAll('button:not([hidden])').length,1);
  search.value='并不存在';search.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(popup.querySelector('[data-sku-no-results]').hidden,false);
  search.value='draft-38';search.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(popup.querySelector('[data-sku-no-results]').hidden,true);
  item.click();assert.equal(popup.open,false);assert.equal(first.querySelector('[name=variant_id]').value,variant);
  set(second,'variant_id',variant,'change');
  const option=row=>[...row.querySelector('[name=variant_id]').options].find(o=>o.value===variant).textContent;
  assert.match(option(first),/正品可开 65 双/);assert.doesNotMatch(option(first),/67/);
  assert.match(hint(first),/正品.*本行可开 65 双/);
  set(first,'price','20');set(first,'qty','65');
  const next=set(second,'qty','60');set(second,'price','20');
  assert.match(option(second),/正品可开 0 双/);
  second.querySelector('[data-sku-picker]').click();
  const offer=[...q('#detail').querySelectorAll('[data-sku-option]')].find(item=>item.dataset.skuOption===variant);
  assert.equal(offer.hidden,true);
  q('#detail [data-action="close"]').click();
  assert.equal(next.max,'0');assert.equal(next.checkValidity(),false);assert.match(hint(second),/本行可开 0 双.*超出 60 双/);
  f.requestSubmit();await settle();assert.equal(writes,0);
  set(second,'condition','折价','change');assert.match(option(second),/折价可开 2 双/);assert.equal(next.max,'2');
  second.querySelector('[data-sku-picker]').click();
  assert.equal([...q('#detail').querySelectorAll('[data-sku-option]')].find(item=>item.dataset.skuOption===variant).hidden,false);
  q('#detail [data-action="close"]').click();
  set(second,'qty','1');set(second,'price','10');assert.equal(next.checkValidity(),true);
  set(first,'qty','50');set(second,'condition','正品','change');assert.match(option(second),/正品可开 15 双/);assert.equal(next.max,'15');
  set(second,'qty','16');assert.equal(next.checkValidity(),false);
  set(second,'qty','15');assert.equal(next.checkValidity(),true);
  set(f,'collection_state','none','change');f.requestSubmit();await settle();await settle();assert.equal(writes,1);
  const id=saved.sales.at(-1).id;assert.equal(saved.sale_lines.filter(l=>l.sale_id===id).reduce((n,l)=>n+l.qty,0),65);
 }finally{await settle();w.close()}
});


test('below-cost warning matches actual FIFO batch and does not block saving',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),data=seed();
 const common={sku:'WARN-BATCH',name:'批次成本测试鞋',color:'黑',size:'38'};
 purchase(data,{supplier:'虚构供应商',lines:[{...common,qty:2,cost:10},{...common,qty:4,cost:18}]});
 const product=data.products.find(x=>x.sku===common.sku),variant=data.variants.find(x=>x.product_id===product.id).id;
 let revision=1,saved,writes=0;
 const dom=new DOM(html,{url:'https://test-cost.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.alert=()=>{};w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{const a=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(a.p_revision===revision?{revision}:{revision,payload:saved||data});writes++;saved=a.p_payload;return Response.json({status:'saved',revision:++revision})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 try{
  await q('#demoEntry').onclick();q('#nav [data-go="sale"]').click();await settle();
  const f=q('#entry');
  const set=(name,value,type='input')=>{const e=f.elements[name];e.value=value;e.dispatchEvent(new w.Event(type,{bubbles:true}))};
  set('party','虚构客户');set('variant_id',variant,'change');set('price',12);set('qty',2);
  const warning=q('[data-price-warning]');assert.equal(warning.hidden,true);
  set('qty',3);assert.equal(warning.hidden,false);assert.match(warning.textContent,/1 双售价低于进货价.*18\.00/);
  set('price',18);assert.equal(warning.hidden,true);
  set('price',12);set('collection_state','none','change');assert.equal(f.checkValidity(),true);
  f.requestSubmit();await settle();await settle();
  assert.equal(writes,1);
  const id=saved.sales.at(-1).id;assert.deepEqual(saved.sale_lines.filter(l=>l.sale_id===id).map(l=>[l.qty,l.unit_cost]),[[2,10],[1,18]]);
 }finally{await settle();w.close()}
});
