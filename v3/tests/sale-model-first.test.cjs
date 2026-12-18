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
