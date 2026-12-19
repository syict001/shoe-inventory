const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase,sale}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
for(const version of ['v3','v3-test'])test(version+' inventory filters scope stock and boxes to the supplier',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8'),data=seed();
 const shoe={sku:'STOCK38',name:'库存测试鞋',color:'黑',size:'38'};
 const fox='雪狐狸专卖',other='另一家测试';
 const a=purchase(data,{supplier:fox,lines:[{...shoe,qty:5,cost:11},{...shoe,color:'白',size:'39',qty:2,cost:11}]});
 const b=purchase(data,{supplier:other,lines:[{...shoe,qty:7,cost:12}]});
 const v1=data.purchase_lines.find(l=>l.purchase_id===a),v2=data.purchase_lines.find(l=>l.purchase_id===b);
 Object.assign(v1,{box_no:1,box_title:'测试箱 A'});Object.assign(v2,{box_no:1,box_title:'测试箱 B'});
 data.products.find(p=>p.sku===shoe.sku).category='女鞋';
 sale(data,{customer:'虚构客户',lines:[{variant_id:v1.variant_id,qty:2,price:20}]});
 const id=data.suppliers.find(p=>p.name===fox).id;
 let writes=0;
 const dom=new DOM(html,{url:'https://stock-test.invalid/'+version+'/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.fetch=async(url)=>{if(!url.endsWith('_read'))writes++;return Response.json({revision:1,payload:data})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 const select=(name,value)=>{const f=q('[data-stock-query='+name+']');f.value=value;f.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const matching=()=>[...w.document.querySelectorAll('#stocklist tbody tr')].find(r=>r.textContent.includes('STOCK38')&&r.textContent.includes('黑'));
 try{
  // Production does not show a demo entry; mount fictional stock directly without login or network.
  w.stockFixture=data;w.eval("startWork('demo',window.stockFixture)");delete w.stockFixture;
  q('#nav [data-go="stock"]').click();
  assert.deepEqual([...matching().cells].slice(1,4).map(c=>c.textContent),['12','2','10']);
  select('category','女鞋');select('supplier',id);
  assert.deepEqual([...matching().cells].slice(1,4).map(c=>c.textContent),['5','2','3']);
  select('color','黑');assert.deepEqual([...q('[data-stock-query=size]').options].map(o=>o.value),['','38']);
  select('size','38');assert.equal(q('#stocklist tbody').rows.length,1);
  matching().querySelector('button').click();assert.match(q('#detail').textContent,/供货商（当前筛选）雪狐狸专卖/);assert.match(q('#detail').textContent,/可用库存3 双/);
  q('#detail [data-action="close"]').click();
  q('[data-action="stock-boxes"]').click();assert.match(q('#boxList').textContent,/测试箱 A/);assert.doesNotMatch(q('#boxList').textContent,/测试箱 B/);
  q('[data-stock-clear]').click();assert.match(q('#boxList').textContent,/测试箱 A/);assert.match(q('#boxList').textContent,/测试箱 B/);
  assert.equal(writes,0);
 }finally{await settle();w.close()}
});

test('test warehouse reads inventory quantities without the owner-only box and price controls',{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../../v3-test/index.html'),'utf8');
 const snapshot={revision:1,orders:[],stock:[{model:'PILOT38',category:'女鞋',color:'黑',size:'38',physical:12,reserved:2,available:10,discounted:0}]};
 const requests=[];
 const dom=new DOM(html,{url:'https://stock-test.invalid/v3-test/?entry=warehouse',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.fetch=async(url)=>{requests.push(url);return Response.json(snapshot)};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 try{
  q('#warehouseGuestLogin').click();
  await settle();
  q('#nav [data-go="stock"]').click();
  const row=q('#stocklist tbody tr');
  assert.match(row.textContent,/PILOT38/);
  assert.deepEqual([...row.cells].slice(1,4).map(c=>c.textContent),['12','2','10']);
  assert.equal(q('[data-action="stock-boxes"]'),null);
  row.querySelector('button').click();
  assert.match(q('#detail').textContent,/10 双/);
  assert.match(q('#detail').textContent,/库存成本\*\*\*/);
  assert.doesNotMatch(q('#detail').textContent,/¥/);
  const warehouseRequests=requests.filter(url=>url.includes('_warehouse_'));
  assert(warehouseRequests.length>0);
  assert(warehouseRequests.every(url=>url.endsWith('_read')));
 }finally{await settle();w.close()}
});
