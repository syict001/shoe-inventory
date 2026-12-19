const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const logic=read('src/pages/suppliers/suppliers.order.test-env.js');
const history=read('src/pages/purchase/purchase.suppliers.test-env.js');
const env=()=>{const ctx={partyPicker(){},wirePartyPicker(){}};vm.createContext(ctx);vm.runInContext(logic+history,ctx);return ctx;};
test('saved order survives serialization, new suppliers follow existing order, stale list rejected',()=>{
 const {orderedSuppliers,saveSupplierOrder}=env();
 const data={suppliers:[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}]};
 assert.deepEqual(orderedSuppliers(data.suppliers).map(x=>x.id),['a','b']);
 saveSupplierOrder(data,['b','a']);
 const fresh=JSON.parse(JSON.stringify(data));
 fresh.suppliers.push({id:'c',name:'Aardvark'});
 assert.deepEqual(orderedSuppliers(fresh.suppliers).map(x=>x.id),['b','a','c']);
 assert.throws(()=>saveSupplierOrder(fresh,['a','b']),/名单已更新/);
 assert.deepEqual(orderedSuppliers(fresh.suppliers).map(x=>x.id),['b','a','c']);
});
test('purchase history is supplier-scoped, newest first, and calculates batch totals',()=>{
 const {purchaseSupplierHistoryRows}=env();
 const r=purchaseSupplierHistoryRows({purchases:[{id:'a',supplier_id:'s',created_at:'2026-12-01'},{id:'z',supplier_id:'other',created_at:'2026-12-19'},{id:'b',supplier_id:'s',created_at:'2026-12-02'}],purchase_lines:[{purchase_id:'b',qty:20,unit_cost:25.15},{purchase_id:'b',qty:1,unit_cost:20.01}]},'s');
 assert.equal(r.map(x=>x.p.id).join(','),'b,a');
 assert.equal(r[0].qty,21);
 assert.equal(r[0].cost,52301);
});
test('sort controls and wrapping overrides stay test-only',()=>{
 const prod=read('v3/index.html'),demo=read('v3-test/index.html');
 for(const token of ['data-sort-grip','data-purchase-supplier-history','function saveSupplierOrder']){
  assert.ok(demo.includes(token));assert.ok(!prod.includes(token));
 }
});
