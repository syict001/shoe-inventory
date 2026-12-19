'use strict';
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const vm=require('node:vm');
const read=p=>readFileSync(resolve(__dirname,'../..',p),'utf8');
const built=read('v3-test/index.html');
function part(file,key){
 const section=read(file).split('/* @shoe-part '+key+' */\n')[1].split(/\n\/\* @shoe-(?:part |end)/)[0];
 assert(built.includes(section));return section;
}
const inventory='src/pages/inventory/';
test('按供货商筛库存后，显示该供货商的数量而不是全型号库存',()=>{
 const d={variants:[{id:'w-0'},{id:'w-1'}],suppliers:[{id:'a',name:'雪狐狸'},{id:'b',name:'迈瑞雪'}]};
 const a={id:'a',physical:7,reserved:2,available:5,discounted:0};
 const b={id:'b',physical:3,reserved:1,available:2,discounted:0};
 const warehouseSnapshot={supplierDataReady:true,stock:[
  {model:'001',product_name:'轻便鞋',color:'黑',size:'38',physical:10,reserved:3,available:7,discounted:0,by_supplier:[a,b],
   lots:[{supplier_id:'a',supplier_name:'雪狐狸',purchase_no:'CG-01',box_no:'2',physical:7,reserved:2,available:5},{supplier_id:'b',supplier_name:'迈瑞雪',physical:3,reserved:1,available:2}]},
  {model:'002',physical:3,by_supplier:[b]}
 ]};
 const env={mode:'warehouse',d,warehouseSnapshot,stockQuery:{supplier:'a'},dlg:{showModal(){}},
  e:String,warehouseDesc:r=>r.model,warehouseDetailField:(k,v)=>k+':'+v,btn:()=>'',recordDateKey:String};
 vm.runInContext(part(inventory+'inventory.service.test-env.js','stockBySupplier')+'\n'+part(inventory+'inventory.view.js','warehouseStockDetail'),vm.createContext(env));
 const rows=env.stockBySupplier(d,'a');
 assert.equal(rows.length,1);assert.equal(rows[0].physical,7);assert.equal(rows[0].available,5);
 env.warehouseStockDetail('w-0');
 assert.match(env.dlg.innerHTML,/供货商:雪狐狸.*实物库存:7 双/);
 assert.match(env.dlg.innerHTML,/CG-01 · 第 2 箱/);
 assert.match(env.dlg.innerHTML,/库存成本:\*\*\*/);
 assert.doesNotMatch(env.dlg.innerHTML,/迈瑞雪/);
});
test('仓库首页两张卡片可点击，仓库分支允许进入相应列表',()=>{
 const home=part('src/pages/home/home.view.js','renderWarehouseHome');
 assert.match(home,/<button[^>]*data-action="home-stock"/);
 assert.match(home,/<button[^>]*data-action="ship-pending"/);
 assert.match(built,/mode==="warehouse"&&!\["close","back","home-stock","ship-pending","stock-boxes","stock-sizes"\]\.includes\(a\)/);
 assert.match(built,/shipFilterKey="pending";route\("ship"\)/);
});
