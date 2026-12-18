import test from 'node:test';
import assert from 'node:assert/strict';
import {openConnectedStore} from './connected-store.mjs';
test('fixture tables are authoritative, CAS rejects stale writes and supplementary records survive',async()=>{
 const app=await openConnectedStore();
 try{
  const seed=(await app.read()).payload,id=()=>crypto.randomUUID(), created_at=new Date().toISOString();
  const shop_id=seed.shops[0].id;
  const record=values=>({id:id(),created_at,shop_id,...values});
  const supplier=record({name:'虚构供货商',phone:'',address:'虚构地址'});
  const product=record({name:'虚构鞋',sku:'QA',category:'女鞋'});
  const v=record({product_id:product.id,color:'黑',size:'38'});
  const p=record({supplier_id:supplier.id,doc_no:'JH-261218-001',notes:''});
  const l=record({purchase_id:p.id,variant_id:v.id,qty:2,unit_cost:40});
  const m=record({purchase_line_id:l.id,variant_id:v.id,lot_id:l.id,qty_delta:2,condition:'正品',unit_cost:40});
  seed.suppliers.push(supplier);seed.products.push(product);seed.variants.push(v);seed.purchases.push(p);seed.purchase_lines.push(l);seed.inventory_movements.push(m);
  seed.attachments.push(record({business_id:p.id,business_type:'purchase',photo:'data:image/jpeg;base64,VEVTVA=='}));
  seed.shops[0].daily_checks={'2026-12-18':{income:0,expense:80,notes:'虚构对账'}};
  const now=id(),saved=await app.save(1,seed,now);
  assert.deepEqual(saved,{status:'saved',revision:2});
  assert.deepEqual((await app.read()).payload,seed);
  assert.deepEqual(await app.save(1,seed,now),saved);
  const different=structuredClone(seed);different.suppliers[0].name='这一笔不应覆盖';
  assert.deepEqual(await app.save(1,different,id()),{status:'conflict'});
  const invalid=structuredClone(seed);invalid.purchase_lines[0].unit_cost=-1;
  await assert.rejects(app.save(2,invalid,id()),/check constraint/);
  assert.deepEqual((await app.read()).payload,seed);
  const data=(await app.db.query("select (select count(*)::int from purchase_orders) p,(select sum(available_qty)::int from inventory) available,(select count(*)::int from settings where setting_key='qa-attachments') photos")).rows[0];
  assert.deepEqual(data,{p:1,available:2,photos:1});
  await app.db.exec("update public.suppliers set name='数据库修改后'");
  assert.equal((await app.read()).payload.suppliers[0].name,'数据库修改后');
  assert.match((await app.read()).payload.attachments[0].photo,/^data:image\/jpeg;base64,/);
 }finally{await app.close();}
});
