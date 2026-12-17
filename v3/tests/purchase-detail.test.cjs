const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const c={exports:{}};new Function('module',core)(c);
const {empty,purchase,sale,notifyWarehouse,ship}=c.exports;
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('purchase detail matches the sample totals, folds movement links and preserves receipt and cartons',{skip:!DOM},async()=>{
 const d=empty(),shoe={sku:'DEMO-F01',name:'透气运动鞋',cost:45};
 const p=purchase(d,{supplier:'迈瑞雪',memo:'【财务演示】',lines:[{...shoe,color:'黑色',size:'38',qty:100},{...shoe,color:'白色',size:'39',qty:80}]});
 const sales=sale(d,{customer:'测试鞋店',delivery:{delivery_address:'虚构测试地址'},lines:[{variant_id:d.variants[0].id,qty:20,price:70}]});
 notifyWarehouse(d,sales);ship(d,sales);
 const box=purchase(d,{supplier:'迈瑞雪',lines:[{...shoe,color:'黑色',size:'38',qty:3,box_no:1},{...shoe,color:'黑色',size:'38',qty:3,box_no:2},{...shoe,color:'黑色',size:'38',qty:2,cost:50}]});
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const dom=new DOM(html,{url:'https://purchase-detail-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{assert.match(url,/_read$/,'detail never saves records');const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload:d})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),wait=()=>new Promise(r=>setImmediate(r));
 const action=(name)=>q('[data-action="'+name+'"]').click();
 const rows=()=>[...w.document.querySelectorAll('.purchase-detail-table tbody tr')].map(tr=>[...tr.cells].slice(1).map(c=>c.textContent));
 try{
  await q('#demoEntry').onclick();action('records');action('detail:purchase:'+p);
  assert.match(q('.purchase-detail-meta').textContent,/迈瑞雪.*财务演示/);
  assert.deepEqual(rows(),[['100','¥45.00','¥4500.00'],['80','¥45.00','¥3600.00']]);
  assert.equal(q('.purchase-detail-table tbody tr th').textContent,'DEMO-F01 黑色/38');
  const names=[...w.document.querySelectorAll('.purchase-detail-more')].find(el=>el.querySelector('summary').textContent==='商品名称');
  assert.equal(names.open,false);names.querySelector('summary').click();
  assert.match(names.textContent,/DEMO-F01 透气运动鞋/);
  assert.match(q('.purchase-detail-total').textContent,/合计 180 双¥8100.00/);
  assert.match(q('.purchase-detail-total svg').getAttribute('aria-label'),/进货专用章/);
  const more=q('.purchase-detail-more');
  assert.equal(more.open,false);assert.match(more.querySelector('summary').textContent,/关联出入库 · 3 条/);
  more.querySelector('summary').click();assert.equal(more.open,true);
  assert.ok(more.querySelector('[data-action="detail:sale:'+sales+'"]'));
  action('receipt:purchase:'+p);assert.match(q('#saleReceipt').textContent,/合计 180 双¥8100.00/);
  q('#detail [data-action="close"]').click();action('detail:purchase:'+box);
  assert.deepEqual(rows(),[['6','¥45.00','¥270.00'],['2','¥50.00','¥100.00']]);
  assert.match(q('.purchase-detail-total').textContent,/合计 8 双¥370.00/);
  const boxes=q('.purchase-detail-more');assert.equal(boxes.open,false);
  boxes.querySelector('summary').click();
  assert.match(boxes.textContent,/第 1 箱.*第 2 箱/);
 }finally{await wait();w.close()}
});

test('sales detail uses matching single-line rows and folds address, source, shipping and returns',{skip:!DOM},async()=>{
 const {requestReturn}=c.exports;
 const d=empty(),shoe={sku:'DEMO-F01',name:'透气运动鞋',cost:45};
 const p=purchase(d,{supplier:'迈瑞雪',lines:[{...shoe,color:'黑色',size:'38',qty:20},{...shoe,color:'白色',size:'39',qty:20}]});
 const id=sale(d,{customer:'测试鞋店',memo:'测试备注',delivery:{recipient:'测试收货人',phone:'024-0000-0100',delivery_address:'虚构测试地址'},lines:[{variant_id:d.variants[0].id,qty:3,price:65},{variant_id:d.variants[0].id,qty:2,price:65},{variant_id:d.variants[1].id,qty:4,price:70}]});
 notifyWarehouse(d,id);
 const sh=ship(d,id);
 const ret=requestReturn(d,{shipment_line_id:d.shipment_lines.find(l=>l.shipment_id===sh).id,quantity:1,refund:0,reason:'测试退货',resale_price:45});
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const dom=new DOM(html,{url:'https://sales-detail-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{assert.match(url,/_read$/,'detail never saves records');const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload:d})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),wait=()=>new Promise(r=>setImmediate(r));
 const action=(name)=>q('[data-action="'+name+'"]').click();
 try{
  await q('#demoEntry').onclick();action('records');action('detail:sale:'+id);
  const table=q('.compact-sale-detail table');
  assert.deepEqual([...table.tBodies[0].rows].map(row=>[...row.cells].map(cell=>cell.textContent)),[
   ['DEMO-F01 黑色/38','5','¥65.00','¥325.00'],['DEMO-F01 白色/39','4','¥70.00','¥280.00']
  ]);
  assert.match(q('.compact-sale-detail .purchase-detail-total').textContent,/开单合计 9 双¥605.00/);
  const sections=[...w.document.querySelectorAll('.compact-sale-detail details')];
  assert.equal(sections.length,4);assert.ok(sections.every(x=>!x.open));
  for(const section of sections){section.querySelector('summary').click();assert.equal(section.open,true)}
  assert.match(sections[0].textContent,/测试收货人.*虚构测试地址.*测试备注/);
  assert.ok(sections[1].querySelector('[data-action="detail:shipment:'+sh+'"]'));
  assert.ok(sections[2].querySelector('[data-action="detail:return:'+ret+'"]'));
  assert.ok(sections[3].querySelector('[data-action="detail:purchase:'+p+'"]'));
  assert.match(sections[3].textContent,/透气运动鞋.*迈瑞雪/);
  action('receipt:sale:'+id);assert.match(q('#saleReceipt').textContent,/¥605.00/);
  assert.equal(q('#saleReceipt tbody').children.length,3,'ticket rows retain the existing rendering');
 }finally{await wait();w.close()}
});
