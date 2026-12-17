const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../release-327.js'),'utf8');
const core=src.slice(0,src.indexOf('// V3 independent'))+src.slice(src.indexOf('function boxOptions('),src.indexOf('function boxQty('))+src.slice(src.indexOf('function boxBalances('),src.indexOf('function boxCard('));
const exported={exports:{}};new Function('module',core)(exported);
const {seed,purchase,sale,ship,lots,shipmentText,notifyWarehouse,requestReturn,decide,lotSupplierLookup}=exported.exports;
test('sales reserve and ship from the chosen supplier only, including resale after return',()=>{
 const d=seed(),variant={sku:'P-40',name:'测试鞋',color:'黑',size:'40'};
 const first=purchase(d,{supplier:'先入库的另一家',lines:[{...variant,qty:5,cost:41}]});
 const second=purchase(d,{supplier:'雪狐狸专卖',lines:[{...variant,qty:3,cost:65}]});
 const fox=d.suppliers.find(x=>x.name==='雪狐狸专卖'),other=d.suppliers.find(x=>x.name==='先入库的另一家');
 const id1=d.purchase_lines.find(x=>x.purchase_id===first).id;
 const id2=d.purchase_lines.find(x=>x.purchase_id===second).id;
 const variant_id=d.purchase_lines.find(x=>x.purchase_id===first).variant_id;
 const base={customer:'虚构测试客户',delivery:{delivery_address:'虚构地址'}};
 const line={variant_id,supplier_id:fox.id,price:90};
 const before=d.sales.length;
 assert.throws(()=>sale(d,{...base,lines:[{...line,qty:4}]}),/雪狐狸专卖的可用库存不足/);
 assert.equal(d.sales.length,before);
 const sold=sale(d,{...base,lines:[{...line,qty:2}]});
 const salesRow=d.sale_lines.find(l=>l.sale_id===sold);
 assert.equal(salesRow.lot_id,id2);assert.equal(salesRow.unit_cost,65);
 assert.equal(lots(d).find(l=>l.lot_id===id1).available,5);
 assert.equal(lots(d).find(l=>l.lot_id===id2).available,1);
 assert.match(shipmentText(d,sold),/雪狐狸专卖/);
 notifyWarehouse(d,sold);
 const sh=ship(d,sold);
 assert.equal(lots(d).find(l=>l.lot_id===id2).physical,1);
 const shipment_line_id=d.shipment_lines.find(l=>l.shipment_id===sh).id;
 const returned=requestReturn(d,{shipment_line_id,quantity:1,refund:0,reason:'测试退货',resale_price:70});
 decide(d,returned,true);
 const returnedLot=d.return_lines.find(l=>l.return_id===returned).id;
 assert.equal(lotSupplierLookup(d)(returnedLot),fox.id);
 assert.throws(()=>sale(d,{...base,lines:[{...line,qty:1,condition:'折价',supplier_id:other.id}]}),/另一家的可用库存不足/);
 const resold=sale(d,{...base,lines:[{...line,qty:1,condition:'折价',price:70}]});
 assert.equal(d.sale_lines.find(l=>l.sale_id===resold).lot_id,returnedLot);
});

test('warehouse copy shows the same short sales number and combines only identical picking specs',()=>{
 const d=seed(),variant={sku:'Aba',name:'Hdhd',color:'灰色',size:'40'};
 const p1=purchase(d,{supplier:'迈瑞雪',lines:[{...variant,qty:3,cost:30},{...variant,qty:2,cost:33},{...variant,size:'41',qty:1,cost:33}]});
 const p2=purchase(d,{supplier:'另一家',lines:[{...variant,qty:1,cost:35}]});
 const first=d.purchase_lines.find(l=>l.purchase_id===p1).variant_id;
 const second=d.purchase_lines.filter(l=>l.purchase_id===p1)[2].variant_id;
 const supplier_id=d.purchases.find(x=>x.id===p1).supplier_id,other=d.purchases.find(x=>x.id===p2).supplier_id;
 const customer='【测试】白云鞋店';
 const make=(lines)=>sale(d,{customer,delivery:{delivery_address:'测试地址'},lines});
 const line={variant_id:first,supplier_id,price:80};
 const id=make([{...line,qty:3},{...line,qty:2}]);
 const before=JSON.stringify(d);
 assert.equal(d.sale_lines.filter(l=>l.sale_id===id).length,2);
 const out=shipmentText(d,id);
 assert.equal(out.split('\n')[1],'单号：'+d.sales.find(s=>s.id===id).doc_no);
 assert.ok(!out.includes(id));
 assert.deepEqual(out.split('\n').filter(x=>x.startsWith('型号：Aba')),['型号：Aba · Hdhd · 灰色 / 40 × 5 双（正品 · 迈瑞雪）']);
 assert.match(out,/合计：5 双/);
 assert.equal(JSON.stringify(d),before);
 notifyWarehouse(d,id);
 const sh=ship(d,id),shipment_line_id=d.shipment_lines.find(l=>l.shipment_id===sh).id;
 const r=requestReturn(d,{shipment_line_id,quantity:1,refund:0,reason:'验收',resale_price:60});
 decide(d,r,true);
 purchase(d,{supplier:'迈瑞雪',lines:[{...variant,qty:1,cost:30}]});
 const mixed=make([{...line,qty:1},{...line,qty:1,condition:'折价'},{...line,qty:1,supplier_id:other},{...line,qty:1,variant_id:second}]);
 assert.deepEqual(shipmentText(d,mixed).split('\n').filter(x=>x.startsWith('型号：Aba')),[
  '型号：Aba · Hdhd · 灰色 / 40 × 1 双（正品 · 迈瑞雪）',
  '型号：Aba · Hdhd · 灰色 / 40 × 1 双（折价 · 迈瑞雪）',
  '型号：Aba · Hdhd · 灰色 / 40 × 1 双（正品 · 另一家）',
  '型号：Aba · Hdhd · 灰色 / 41 × 1 双（正品 · 迈瑞雪）'
 ]);
});

let DOM;try{DOM=require('jsdom').JSDOM}catch{}
test('built shipping screen copies the grouped text to the clipboard',{skip:!DOM},async()=>{
 const d=seed(),variant={sku:'Aba',name:'Hdhd',color:'灰色',size:'40'};
 const p=purchase(d,{supplier:'迈瑞雪',lines:[{...variant,qty:3,cost:30},{...variant,qty:2,cost:33}]});
 const variant_id=d.purchase_lines.find(l=>l.purchase_id===p).variant_id;
 const id=sale(d,{customer:'【测试】白云鞋店',delivery:{delivery_address:'测试地址'},lines:[{variant_id,qty:3,price:80},{variant_id,qty:2,price:80}]});
 notifyWarehouse(d,id);
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const clipboard=[];
 const dom=new DOM(html,{url:'https://copy-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async text=>clipboard.push(text)}});
  w.fetch=async(url,o)=>{
   assert.ok(url.endsWith('_read'),'Copy must not send database writes');
   return Response.json(JSON.parse(o.body).p_revision===1?{revision:1}:{revision:1,payload:d});
  };
 }});
 const w=dom.window,q=s=>w.document.querySelector(s);
 try{
  await q('#demoEntry').onclick();
  q('#nav [data-go="ship"]').click();
  q('[data-action="wechat:'+id+'"]').click();
  assert.equal(clipboard.length,0);
  q('#pickingCopy').click();
  assert.equal(clipboard.length,1);
  assert.match(clipboard[0],new RegExp('单号：'+d.sales.find(s=>s.id===id).doc_no));
  assert.deepEqual(clipboard[0].split('\n').filter(x=>x.startsWith('型号：Aba')),['型号：Aba · Hdhd · 灰色 / 40 × 5 双（正品 · 迈瑞雪）']);
 }finally{await new Promise(r=>setImmediate(r));w.close()}
});
