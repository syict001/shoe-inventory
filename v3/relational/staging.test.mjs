import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {buildPreview,ORDER} from './preview.mjs';
const file=name=>readFile(new URL(name,import.meta.url),'utf8');
const user='11111111-1111-4111-8111-111111111111';

async function fixture() {
  const f=await file('../release-327.js');
  const code=f.slice(0,f.indexOf('// V3 independent'))+
    f.slice(f.indexOf('function boxOptions('),f.indexOf('function boxQty('))+
    f.slice(f.indexOf('function boxBalances('),f.indexOf('function boxCard('));
  const m={exports:{}};new Function('module',code)(m);
  const c=m.exports,d=c.seed();
  d.shops[0].environment='production';
  d.suppliers[0].name='虚构供货商';
  d.customers[0].name='虚构客户';
  const variant_id=d.variants[0].id;
  const sale=c.sale(d,{customer:'虚构收货客户',delivery:{delivery_address:'原始鞋店地址'},lines:[{variant_id,qty:4,price:89}],paid:356,collection:'full'});
  d.customers.find(x=>x.id===d.sales.find(x=>x.id===sale).customer_id).delivery_address='新的默认地址';
  c.notifyWarehouse(d,sale);
  const sh=c.ship(d,sale), item=d.shipment_lines.find(x=>x.shipment_id===sh);
  const ret=c.requestReturn(d,{shipment_line_id:item.id,quantity:2,refund:30,reason:'模拟退货',resale_price:20});
  c.decide(d,ret,true);c.recordReturnRefund(d,ret,30,'现金');
  c.sale(d,{customer:'折价客户',delivery:{delivery_address:'地址'},lines:[{variant_id,qty:1,price:40,condition:'折价'}],paid:0,collection:'none'});
  return {c,d,sale};
}

// Local PostgreSQL only, disposable fixture. Insert in dependency order even
// where return lots depend on old shipments and new shipments use return lots.
async function populate(tx,tables) {
 const refs=JSON.parse(await file('staging-foreign-keys.json'));
 const waiting=ORDER.flatMap(t=>tables[t].map(row=>({t,row})));
 const done=Object.fromEntries(ORDER.map(t=>[t,[]]));
 while(waiting.length) {
   let inserted=0;
   for(let i=0;i<waiting.length;){
     const {t,row}=waiting[i];
     const ok=refs[t].every(([target,from,to])=>from.some(k=>row[k]==null)||done[target].some(parent=>from.every((k,j)=>row[k]===parent[to[j]])));
     if(!ok){i++;continue;}
     const cols=Object.keys(row);
     await tx.query('insert into public.'+t+'('+cols.join(',')+') values('+cols.map((_,j)=>'$'+(j+1)).join(',')+')',cols.map(k=>row[k]));
     done[t].push(row);waiting.splice(i,1);inserted++;
   }
   assert.ok(inserted,'Missing or cyclic database reference: '+waiting.map(x=>x.t).join(', '));
 }
}

test('existing schema, supplier/customer joins, shipment address, stock and cash reconcile',async()=>{
 const db=new PGlite();
 try {
  await db.exec(await file('staging-schema.sql'));
  await db.query('insert into auth.users values($1)',[user]);
  const {d,c,sale}=await fixture();
  const before=structuredClone(d);
  const {tables,summary}=await buildPreview(d,user);
  assert.deepEqual(d,before);
  assert.equal(Object.keys(summary.counts).length,19);
  assert.equal(summary.canCutOver,false);
  assert.deepEqual(await buildPreview(d,user),{tables,summary},'retry uses same identifiers');
  await db.transaction(tx=>populate(tx,tables));
  const [{s,c:customers}]=(await db.query(`select
   (select count(*)::int from purchase_orders p join suppliers s on (p.user_id,p.supplier_id)=(s.user_id,s.id)) s,
   (select count(*)::int from sales_orders p join customers s on (p.user_id,p.customer_id)=(s.user_id,s.id)) c`)).rows;
  assert.equal(s,d.purchases.length);
  assert.equal(customers,d.sales.length);
  const sales=(await db.query('select shipping_address from sales_orders where id=$1',[sale])).rows;
  assert.equal(sales[0].shipping_address,'原始鞋店地址');
  const inv=(await db.query('select sum(quantity)::int physical,sum(reserved_qty)::int reserved,sum(available_qty)::int available from inventory')).rows[0];
  for(const state of ['physical','reserved','available'])assert.equal(inv[state],c.lots(d).reduce((n,l)=>n+l[state],0),state);
  const cash=(await db.query("select coalesce(sum(case when kind='receipt' then amount else -amount end),0) net from financial_transactions")).rows[0];
  assert.equal(Number(cash.net),d.payments.reduce((n,p)=>n+(p.direction==='收入'?p.amount:-p.amount),0));
  const paymentLinks=(await db.query('select count(*)::int n from payment_allocations p join financial_transactions t on (p.user_id,p.transaction_id)=(t.user_id,t.id)')).rows[0];
  assert.equal(paymentLinks.n,d.payments.length);
  const bad=structuredClone(d);bad.purchases[0].supplier_id='unknown';
  await assert.rejects(buildPreview(bad,user),/缺失的关联/);
  const sample=structuredClone(d);sample.shops[0].environment='demo';
  await assert.rejects(buildPreview(sample,user),/正式账套/);
  const withReconciliation=structuredClone(d);
  withReconciliation.shops[0].daily_checks={'2026-12-18':{income:140,expense:350}};
  const preflight=await buildPreview(withReconciliation,user);
  assert.ok(preflight.summary.blockers.includes('每日对账结果尚未接入分表'));
  assert.equal(preflight.summary.canCutOver,false);
  const withPhoto=structuredClone(d);withPhoto.attachments.push({id:'fixture-photo',shop_id:sample.shops[0].id});
  assert.ok((await buildPreview(withPhoto,user)).summary.blockers.includes('附件照片尚无对应存储入口'));
 } finally {await db.close();}
});
