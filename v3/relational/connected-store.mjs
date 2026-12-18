// A disposable localhost-only relational adapter for SYNTHETIC fixtures.
// Does not use any credentials, endpoint, or data from the live application.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {buildPreview,ORDER} from './preview.mjs';

export const owner='11111111-1111-4111-8111-111111111111';
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const columns={
 suppliers:['suppliers',{name:'name',address:'address',phone:'phone',wechat:'wechat',notes:'remark',active:'active'}],
 customers:['customers',{name:'name',delivery_address:'address',phone:'phone',wechat:'wechat',notes:'remark',active:'active'}],
 products:['products',{sku:'product_code',name:'name',category:'category',active:'active',image_url:'image_url'}],
 variants:['product_skus',{product_id:'products/product_id',color:'color',size:'size',sku_code:'sku_code',sale_price:'#sale_price'}],
 purchases:['purchase_orders',{supplier_id:'suppliers/supplier_id',doc_no:'order_no',notes:'notes'}],
 purchase_lines:['purchase_items',{purchase_id:'purchases/purchase_id',variant_id:'variants/sku_id',qty:'#quantity',unit_cost:'#unit_cost',box_title:'box_title'}],
 sales:['sales_orders',{customer_id:'customers/customer_id',doc_no:'order_no',notes:'notes',recipient:'recipient',phone:'phone',delivery_address:'shipping_address',warehouse_notified_at:'@warehouse_notified_at',cancel_reason:'cancel_reason',status:'~status'}],
 sale_lines:['sales_items',{sale_id:'sales/sales_id',variant_id:'variants/sku_id',qty:'#quantity',unit_price:'#unit_price',unit_cost:'#unit_cost',lot_id:'$lot_id'}],
 shipments:['shipments',{sale_id:'sales/sales_id',doc_no:'order_no',status:'~status',shipped_at:'@shipped_at',carrier:'carrier',tracking_no:'tracking_no'}],
 shipment_lines:['shipment_items',{shipment_id:'shipments/shipment_id',sale_line_id:'sale_lines/sales_item_id',qty:'#quantity'}],
 returns:['return_orders',{sale_id:'sales/sales_id',doc_no:'order_no',status:'~status',reason:'reason',approved_at:'@approved_at'}],
 return_lines:['return_items',{return_id:'returns/return_id',shipment_line_id:'shipment_lines/shipment_item_id',qty:'#quantity',refund_amount:'#refund_amount',resale_price:'#resale_price'}],
 inventory_movements:['inventory_logs',{lot_id:'$lot_id',shipment_line_id:'shipment_lines/shipment_item_id',qty_delta:'#quantity_change'}],
 payments:['financial_transactions',{amount:'#amount',method:'payment_method',notes:'notes',direction:'!kind',sale_id:'%sales_id',purchase_id:'%purchase_id',return_id:'%return_id'}],
};
const paymentSource={sales_id:'sales',purchase_id:'purchases',return_id:'returns'};
const states={reserved:'待发货',shipped:'已发货',cancelled:'已取消',pending:'待收货审核',received:'已收货',rejected:'已拒绝'};
const extraLists=['shop_members','attachments','notification_settings','notification_outbox'];
const normalized=(v)=>v instanceof Date?v.toISOString():v;
const tableById=(rows)=>new Map(rows.map(row=>[row.id,row]));
const settingsRow=(key,value)=>({user_id:owner,id:crypto.randomUUID(),setting_key:key,setting_value:value});
const insist=(truth,err)=>{if(!truth)throw Error(err);};
const canonical=(v)=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const same=(a,b)=>isDeepStrictEqual(canonical(a),canonical(b));
function setupReferences(tables, shapes){
 const byType=Object.fromEntries(Object.entries(shapes).map(([t,items])=>[t,new Map(items.map(([id,ref])=>[ref,id]))]));
 const lotMap=new Map();
 for(const r of tables.inventory) {
   const id=r.purchase_item_id?byType.purchase_lines.get(r.purchase_item_id):byType.return_lines.get(r.return_item_id);
   insist(id,'库存批次来源缺失');
   lotMap.set(r.id,id);
 }
 const allocations=new Map(tables.payment_allocations.map(r=>[r.transaction_id,r]));
 for(const r of tables.financial_transactions) {
  const a=allocations.get(r.id);
  insist(a&&Number(a.amount)===Number(r.amount),'付款与分配不一致');
 }
 return {byType,lotMap,allocations};
}
function readField(expr,row,x) {
 const c=expr[0], f=expr.slice(1);
 if(c==='#') return row[f]==null?row[f]:Number(row[f]);
 if(c==='@') return normalized(row[f]);
 if(c==='~') return states[row[f]];
 if(c==='!') return row[f]==='receipt'?'收入':'支出';
 if(c==='$') return x.lotMap.get(row[f]);
 if(c==='%') return x.byType[paymentSource[f]].get(x.allocations.get(row.id)?.[f]);
 if(expr.includes('/')){
   const [who,col]=expr.split('/');
   return x.byType[who].get(row[col]);
 }
 return normalized(row[expr]);
}

// Store record identity/order and fields the target schema cannot represent,
// not a second copy of names, numeric quantities, prices, addresses or flows.
async function project(data) {
 insist(data?.shops?.length===1&&data.shops[0].environment==='demo','仅接受隔离体验账套');
 const shop=data.shops[0], {daily_checks,...remainingShop}=shop;
 const {tables}=await buildPreview({...data,shops:[{...shop,environment:'production'}]},owner);
 const shapes=Object.fromEntries(Object.entries(columns).map(([t,[dest]])=>[
  t,data[t].map((row,i)=>[row.id,tables[dest][i].id])
 ]));
 const refs=setupReferences(tables,shapes);
 for(const [t,[dest,map]] of Object.entries(columns)){
   for(const [i,row] of data[t].entries()){
     const model=tables[dest][i];
     const mapped=[],extra={};
     for(const [name,value] of Object.entries(row)){
       if(name==='id'||name==='shop_id')continue;
       const expr=name==='created_at'?'@created_at':map[name];
       const fromTarget=expr&&readField(expr,model,refs);
       // Null versus blank/missing is preserved without replacing a populated column.
       if(expr&&(same(fromTarget,value)||(fromTarget===null&&value===''))) {
         mapped.push(value===''&&fromTarget===null?[name,'blank']:name);
       } else if(expr&&fromTarget!=null&&value!=null){
         throw Error('测试转换：'+t+'.'+name+' 无法无损转换');
       } else {extra[name]=value;}
     }
     shapes[t][i].push(mapped,extra);
   }
 }
 const known=new Set(['shops',...Object.keys(columns),...extraLists]);
 const originals=Object.fromEntries(Object.entries(data).filter(([k])=>!known.has(k)));
 tables.settings.push(settingsRow('qa-layout',{shop:remainingShop,shapes,originals}));
 if(daily_checks!==undefined)tables.settings.push(settingsRow('qa-daily-reconciliation',daily_checks));
 for(const t of extraLists)if(data[t]?.length)tables.settings.push(settingsRow('qa-'+t,data[t]));
 return tables;
}
function restore(tables) {
 const cfg=new Map(tables.settings.map(r=>[r.setting_key,r.setting_value]));
 const metadata=cfg.get('qa-layout');
 if(!metadata) return null;
 const {shop,shapes,originals}=metadata;
 const refs=setupReferences(tables,shapes), output={...originals,shops:[{...shop}]};
 const daily=cfg.get('qa-daily-reconciliation');
 if(daily!==undefined)output.shops[0].daily_checks=daily;
 for(const t of extraLists)output[t]=cfg.get('qa-'+t)??[];
 for(const [t,[dest,map]] of Object.entries(columns)){
  const byId=tableById(tables[dest]);
  insist(byId.size===shapes[t].length,'分表行数与索引不符：'+t);
  output[t]=shapes[t].map(([id,ref,mapped,extra])=>{
   const row=byId.get(ref);
   insist(row,'分表记录不存在：'+t);
   const record={id,shop_id:shop.id,...extra};
   for(const d of mapped){
     const [name,blank]=typeof d==='string'?[d,false]:d;
     const value=readField(name==='created_at'?'@created_at':map[name],row,refs);
     record[name]=blank&&value===null?'':value;
   }
   return record;
  });
 }
 const lots=new Map();
 for(const m of output.inventory_movements)lots.set(m.lot_id,(lots.get(m.lot_id)||0)+m.qty_delta);
 const reserved=new Map();
 const sales=tableById(output.sales);
 for(const l of output.sale_lines)if(sales.get(l.sale_id)?.status==='待发货')reserved.set(l.lot_id,(reserved.get(l.lot_id)||0)+l.qty);
 for(const lot of tables.inventory){
  const key=refs.lotMap.get(lot.id);
  insist(lot.quantity===(lots.get(key)||0)&&lot.reserved_qty===(reserved.get(key)||0),'库存表、流水、锁定数量不一致');
 }
 return output;
}

export async function openConnectedStore(directory) {
 const db=new PGlite(directory);
 const refs=JSON.parse(await read('staging-foreign-keys.json'));
 const meta=(await db.query("select to_regclass('public.qa_revision') as t")).rows[0].t;
 if(!meta){
  await db.exec(await read('staging-schema.sql'));
  await db.query('insert into auth.users values($1)',[owner]);
  await db.exec('create table public.qa_revision(singleton int primary key check(singleton=1),revision int not null,write_id text); insert into public.qa_revision values(1,1,null)');
 }
 async function readTables(tx){
   const pairs=[];
   for(const t of ORDER)pairs.push([t,(await tx.query('select * from public.'+t+' where user_id=$1',[owner])).rows]);
   return Object.fromEntries(pairs);
 }
 async function writeTables(tx,tables){
  // Only the temporary DB owns these 19 fixture tables. Do not reuse
  // replacement writes, synthetic identity or plaintext data on production.
  await tx.exec('truncate '+ORDER.map(t=>'public.'+t).join(', '));
  const pending=ORDER.flatMap(t=>tables[t].map(row=>({t,row}))), done=Object.fromEntries(ORDER.map(t=>[t,[]]));
  while(pending.length){
    let inserted=0;
    for(let i=0;i<pending.length;){
      const {t,row}=pending[i];
      if(!refs[t].every(([target,from,to])=>from.some(k=>row[k]==null)||done[target].some(other=>from.every((k,j)=>row[k]===other[to[j]])))){i++;continue;}
      const keys=Object.keys(row).filter(k=>row[k]!==undefined);
      await tx.query('insert into public.'+t+'('+keys.join(',')+') values('+keys.map((_,j)=>'$'+(j+1)).join(',')+')',keys.map(k=>row[k]));
      inserted++;pending.splice(i,1);done[t].push(row);
    }
    insist(inserted,'分表存在缺失或循环引用');
  }
 }
 const blank=Object.fromEntries(['shops','shop_members','products','variants','suppliers','customers','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox'].map(t=>[t,[]]));
 blank.shops=[{id:'demo-shop',name:'隔离测试档口',environment:'demo'}];
 const getRevision=async(tx,lock=false)=>(await tx.query('select revision,write_id from public.qa_revision where singleton=1'+(lock?' for update':''))).rows[0];
 return {db,close:()=>db.close(),
  read(expected=null){return db.transaction(async tx=>{
   const current=await getRevision(tx,true);
   return current.revision===expected?{revision:current.revision}:{...current,payload:restore(await readTables(tx))??blank};
  });},
  save(expected,value,writeId){return db.transaction(async tx=>{
   const current=await getRevision(tx,true);
   if(writeId&&current.write_id===writeId)return {status:'saved',revision:current.revision};
   if(current.revision!==expected)return {status:'conflict'};
   const tables=await project(value);
   await writeTables(tx,tables);
   insist(same(restore(await readTables(tx)),value),'分表保存回读核对失败，事务已回滚');
   await tx.query('update public.qa_revision set revision=$1,write_id=$2 where singleton=1',[expected+1,writeId]);
   return {status:'saved',revision:expected+1};
  });}
 };
}
