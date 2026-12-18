import {tables} from './format.mjs';

const mask=(row,fields)=>{
 const out={...row};
 for(const [k,v] of Object.entries(fields)) if(k in out)out[k]=v;
 return out;
};
// Input must be from the former publicly shared *demo*, never an account vault.
// Preserve orders, models and quantities. Redact contact fields, free notes and
// old uploaded image bytes before republishing the playground.
export function publicFixture(source,placeholder){
 if(!source||source.shops?.length!==1||source.shops[0].environment!=='demo'||!tables.every(t=>Array.isArray(source[t])))throw Error('only former public demo is supported');
 const d=Object.fromEntries(tables.map(t=>[t,structuredClone(source[t])]));
 const shop=source.shops[0];
 d.shops=[{id:shop.id,name:'百玲公开测试档口',environment:'demo'}];
 if(shop.daily_checks&&typeof shop.daily_checks==='object'){
  d.shops[0].daily_checks=Object.fromEntries(Object.entries(shop.daily_checks).filter(([day])=>/^\d{4}-\d\d-\d\d$/.test(day)).map(([day,v])=>
   [day,{income:Number(v.income)||0,expense:Number(v.expense)||0,systemIncome:Number(v.systemIncome)||0,systemExpense:Number(v.systemExpense)||0,notes:'公开测试对账'}]));
 }
 d.shop_members=[];d.notification_settings=[];
 const publicSuppliers=['雪狐狸专卖','迈瑞雪专卖','名语专卖','赛飞豹专卖','云水溪专卖'];
 d.suppliers=d.suppliers.map((r,i)=>({...mask(r,{phone:'',address:'',contact:'',notes:''}),name:publicSuppliers.includes(r.name)?r.name:'测试供货商 '+(i+1)}));
 d.customers=d.customers.map((r,i)=>({...mask(r,{phone:'',recipient:'测试收货人',delivery_address:'虚构地址，不用于收货',contact:'',notes:''}),name:'测试鞋店 '+(i+1)}));
 d.sales=d.sales.map(r=>mask(r,{phone:'',recipient:'测试收货人',delivery_address:'虚构地址，不用于收货',notes:'',wechat_sent_at:null}));
 d.purchases=d.purchases.map(r=>mask(r,{notes:''}));d.payments=d.payments.map(r=>mask(r,{notes:''}));
 d.returns=d.returns.map(r=>mask(r,{reason:'公开测试退货'}));
 d.attachments=d.attachments.map(r=>({id:r.id,shop_id:r.shop_id,created_at:r.created_at,business_id:r.business_id,business_type:r.business_type,storage_path:'local-preview',photo:placeholder}));
 d.notification_outbox=d.notification_outbox.map(r=>mask(r,{sent_at:null,delivery_method:'测试'}));
 return d;
}
