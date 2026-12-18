const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');

for(const version of ['v3','v3-test']){
 const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
 const start=html.indexOf('function saleFacetsForModel(');
 assert.notEqual(start,-1);
 const facets=new Function(html.slice(start,html.indexOf('function filterSaleRow(',start))+'return saleFacetsForModel;')();
 const stock=[
  {id:'A1',product_id:'A',color:'黑色',size:'40'},
  {id:'A2',product_id:'A',color:'黑色',size:'41'},
  {id:'A3',product_id:'A',color:'灰色',size:'42'},
  {id:'B1',product_id:'B',color:'白色',size:'37'}
 ];
 test(version+' model selection limits facets and never silently selects among ambiguous sizes',()=>{
  assert.deepEqual(facets(stock,'').variants,[]);
  const unfiltered=facets(stock,'A');
  assert.deepEqual(unfiltered.variants.map(x=>x.id),['A1','A2','A3']);
  assert.equal(unfiltered.color,'');
  assert.equal(unfiltered.size,'');
  assert.equal(facets(stock,'A','黑色').size,'');
  assert.equal(facets(stock,'A','灰色','40').size,'42');
  assert.deepEqual(facets(stock,'A','','41').variants.map(x=>x.id),['A2']);
  assert.equal(facets(stock,'B','灰色','42').size,'37');
 });
}

for(const version of ['v3','v3-test']){
 const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
 const start=html.indexOf('function latestPurchaseByModel(');
 assert.notEqual(start,-1);
 const source=html.slice(start,html.indexOf('function updateSkuTrigger(',start));
 test(version+' model picker sorts by latest purchase including repeat purchases; one option per model',()=>{
  const d={
   products:[{id:'pA',sku:'A-2',name:'次新'}, {id:'pZ',sku:'Z-9',name:'复购'}, {id:'pNone',sku:'N-1',name:'无入库日期'}],
   variants:[{id:'a',product_id:'pA'},{id:'z1',product_id:'pZ'},{id:'z2',product_id:'pZ'},{id:'n',product_id:'pNone'}],
   purchases:[{id:'first-z',created_at:'2026-12-10T00:00:00Z'},{id:'second-a',created_at:'2026-12-15T00:00:00Z'},{id:'last-z',created_at:'2026-12-16T00:00:00Z'}],
   purchase_lines:[{purchase_id:'last-z',variant_id:'z2'},{purchase_id:'second-a',variant_id:'a'},{purchase_id:'first-z',variant_id:'z1'}]
  };
  const options=new Function('d','get','e',source+'return saleModelOptions;')(d,(x,table,id)=>x[table].find(row=>row.id===id),String);
  const ids=[...options(d.variants).matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(ids,['pZ','pA','pNone']);
 });
}
