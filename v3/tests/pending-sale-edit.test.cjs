const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const dir of ['v3','v3-test']){
 const html=fs.readFileSync(path.join(__dirname,'../..',dir,'index.html'),'utf8');
 const core=html.slice(html.indexOf('const TABLES=['),html.indexOf('typeof module<"u"&&(module.exports={TABLES'));
 const {empty,sale,add,saveParty,editPendingSale,pendingSaleEditVersion,notifyWarehouse,lots}=new Function('module','appCloneData',core+'\nreturn {empty,sale,add,saveParty,editPendingSale,pendingSaleEditVersion,notifyWarehouse,lots}')(undefined,structuredClone);
 test(dir+' edits pending stock by the original batch and keeps original cash and ids',()=>{
  const d=empty();
  const p=add(d,'products',{sku:'A123',name:'测试鞋'}),v=add(d,'variants',{product_id:p.id,color:'黑',size:'40'});
  add(d,'inventory_movements',{variant_id:v.id,lot_id:'test-lot',qty_delta:5,condition:'正品',unit_cost:15});
  const first=sale(d,{customer:'甲客户',lines:[{variant_id:v.id,qty:2,price:30}],paid:50,delivery:{delivery_address:'新地址'}});
  const second=sale(d,{customer:'乙客户',lines:[{variant_id:v.id,qty:2,price:30}],paid:0});
  const getOrder=()=>d.sales.find(i=>i.id===first);
  const original=getOrder(),line=d.sale_lines.find(l=>l.sale_id===first);
  const initialVersion=pendingSaleEditVersion(d,original),before=structuredClone(d);
  const options={customer_id:original.customer_id,delivery:{delivery_address:'测试收货地址'},lines:[{id:line.id,qty:'3',price:'25.01'}],expected:initialVersion};
  assert.throws(()=>editPendingSale(d,first,{...options,customer_id:d.sales.find(s=>s.id===second).customer_id}),/不能更换客户/);
  assert.throws(()=>editPendingSale(d,first,{...options,lines:[{...options.lines[0],price:'16.66'}]}),/不能少于实际已收款/);
  assert.throws(()=>editPendingSale(d,first,{...options,lines:[{...options.lines[0],qty:'4'}]}),/库存不足/);
  assert.deepEqual(d,before);
  editPendingSale(d,first,options);
  assert.equal(lots(d)[0].available,0);
  assert.equal(getOrder().doc_no,original.doc_no);
  assert.equal(getOrder().delivery_address,'测试收货地址');
  assert.equal(getOrder().edit_history[0].lines[0].qty,2);
  assert.equal(getOrder().edit_history[0].delivery.delivery_address,'新地址');
  assert.deepEqual(d.payments,before.payments);
  assert.equal(d.sale_lines.find(l=>l.id===line.id).qty,3);
  assert.throws(()=>editPendingSale(d,first,options),/已变化/);
  notifyWarehouse(d,first);
  assert.throws(()=>editPendingSale(d,first,{...options,expected:pendingSaleEditVersion(d,getOrder())}),/不能直接修改/);
 });
}
