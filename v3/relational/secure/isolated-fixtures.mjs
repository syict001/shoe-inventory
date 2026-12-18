import {readFile} from 'node:fs/promises';
export async function sampleData(){
 const source=await readFile(new URL('../../release-327.js',import.meta.url),'utf8');
 const code=source.slice(0,source.indexOf('// V3 independent'))+
    source.slice(source.indexOf('function boxOptions('),source.indexOf('function boxQty('))+
    source.slice(source.indexOf('function boxBalances('),source.indexOf('function boxCard('));
 const mod={exports:{}};new Function('module',code)(mod);
 const c=mod.exports,d=c.seed();
 d.shops[0].environment='production';
 d.shops[0].name='【仅测试】百玲虚构档口';
 d.suppliers[0].name='【仅测试】样例供货商';
 d.customers[0].name='【仅测试】样例客户';
 const variant_id=d.variants[0].id;
 const sale=c.sale(d,{customer:'【仅测试】虚构收货店',delivery:{delivery_address:'【仅测试】虚构地址',recipient:'虚构收货人'},lines:[{variant_id,qty:4,price:89}],paid:356,collection:'full'});
 c.notifyWarehouse(d,sale);
 const shipment=c.ship(d,sale), sl=d.shipment_lines.find(row=>row.shipment_id===shipment);
 const ret=c.requestReturn(d,{shipment_line_id:sl.id,quantity:2,refund:30,reason:'【仅测试】虚构退货',resale_price:20});
 c.decide(d,ret,true);c.recordReturnRefund(d,ret,30,'现金');
 d.attachments.push({id:crypto.randomUUID(),shop_id:d.shops[0].id,created_at:new Date().toISOString(),business_type:'sale',business_id:sale,photo:'data:image/jpeg;base64,VEVTVA=='});
 d.shops[0].daily_checks={'2026-12-18':{income:356,expense:30,notes:'【仅测试】虚构每日对账'}};
 return d;
}
