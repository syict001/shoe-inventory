const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const version of ['v3','v3-test']){
 const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
 const start=html.indexOf('function previousSalePrices(');
 assert.notEqual(start,-1);
 const previousSalePrices=new Function('money',html.slice(start,html.indexOf('function paintPreviousSalePrices(',start))+'return previousSalePrices;')(v=>Math.round(v*100)/100);
 test(version+' previous model price ignores size, selects most recent valid order and deduplicates prices',()=>{
  const data={
   customers:[{id:'a',name:'老客户'},{id:'b',name:'另一个客户'}],
   variants:[{id:'v1',product_id:'p',color:'黑',size:'36'},{id:'v2',product_id:'p',color:'黑',size:'37'},{id:'v3',product_id:'p',color:'白',size:'38'}],
   sales:[{id:'current',customer_id:'a',created_at:'2026-12-16T00:00:00Z',status:'已发货'},
          {id:'older',customer_id:'a',created_at:'2026-12-15T00:00:00Z',status:'待发货'},
          {id:'cancel',customer_id:'a',created_at:'2026-12-17T00:00:00Z',status:'已取消'},
          {id:'other',customer_id:'b',created_at:'2026-12-18T00:00:00Z',status:'待发货'}],
   sale_lines:[{sale_id:'current',variant_id:'v1',unit_price:72,condition:'正品'},
          {sale_id:'current',variant_id:'v2',unit_price:72,condition:'正品'},
          {sale_id:'current',variant_id:'v3',unit_price:0,condition:'折价'},
          {sale_id:'older',variant_id:'v1',unit_price:20},{sale_id:'cancel',variant_id:'v1',unit_price:99},{sale_id:'other',variant_id:'v1',unit_price:100}]
  };
  assert.deepEqual([...previousSalePrices(data,' 老客户 ').get('p').prices.values()],[{price:72,color:'黑',condition:'正品'},{price:0,color:'白',condition:'折价'}]);
  assert.equal(previousSalePrices(data,'老').size,0);
 });
}
