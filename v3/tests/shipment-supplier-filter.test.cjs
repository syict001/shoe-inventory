'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const vm=require('node:vm');
const at=(id,props)=>({id,...props});
const logisticsFixture={tracking_no:'SF00099',carrier:'演示快递公司',courier_name:'示例快递员',phone_last4:'0123',freight_fen:1240,note:'一大一小'};
const order=(id,status)=>at(id,{status,created_at:'2026-12-19T00:00:00Z',customer_id:'c',delivery_address:'地址'});
const data={
 suppliers:[at('a',{name:'雪狐狸'}),at('b',{name:'迈瑞雪'}),at('other',{name:'其他'})],
 purchases:[at('pa',{supplier_id:'a'}),at('pb',{supplier_id:'b'})],
 purchase_lines:[at('pla',{purchase_id:'pa',variant_id:'v',qty:1,unit_cost:10}),at('plb',{purchase_id:'pb',variant_id:'v',qty:1,unit_cost:10})],
 customers:[at('c',{name:'测试客户'})],variants:[at('v',{name:'同型号'})],
 sales:[order('XS-MIXED','已发货'),order('XS-RETURNED','已发货'),order('XS-PENDING','待发货'),order('XS-UNKNOWN','已发货')],
 sale_lines:[
  at('sa',{sale_id:'XS-MIXED',lot_id:'la'}),at('sb',{sale_id:'XS-MIXED',lot_id:'lb'}),
  at('sr',{sale_id:'XS-RETURNED',lot_id:'lr'}),at('sp',{sale_id:'XS-PENDING',lot_id:'lb'}),
  at('su',{sale_id:'XS-UNKNOWN',lot_id:'unknown'})
 ].map(l=>({...l,variant_id:'v',qty:1,unit_price:50})),
 shipments:[at('FH-MIXED',{sale_id:'XS-MIXED'}),at('FH-RETURNED',{sale_id:'XS-RETURNED'}),at('FH-UNKNOWN',{sale_id:'XS-UNKNOWN'})]
  .map(l=>({...l,status:'已发货',shipped_at:'2026-12-19T01:00:00Z'})),
 shipment_lines:[at('slA',{shipment_id:'FH-MIXED',sale_line_id:'sa'}),at('slB',{shipment_id:'FH-MIXED',sale_line_id:'sb'}),
  at('slR',{shipment_id:'FH-RETURNED',sale_line_id:'sr'}),at('slU',{shipment_id:'FH-UNKNOWN',sale_line_id:'su'})]
  .map(l=>({...l,qty:1})),
 return_lines:[at('rl',{shipment_line_id:'slA'})], returns:[],
 inventory_movements:[
  {lot_id:'la',purchase_line_id:'pla',qty_delta:1},{lot_id:'lb',purchase_line_id:'plb',qty_delta:1},
  {lot_id:'lr',return_line_id:'rl',qty_delta:1}
 ]
};
function load(entry,mode='owner',authenticated=false){
 const html=readFileSync(resolve(__dirname,'../..',entry,'index.html'),'utf8');
 const elements=new Map();
 const root={set innerHTML(s){
  this.html=s;elements.clear();
  for(const [,id] of s.matchAll(/ id="([^"]+)"/g))elements.set(id,{value:'',hidden:true,innerHTML:'',options:[]});
  if(elements.has('recordPeriod'))elements.get('recordPeriod').value='all';
 }};
 const env=vm.createContext({
  root,document:{getElementById:id=>elements.get(id)||null},d:mode==='warehouse'?{...data,sales:data.sales.map(s=>({...s,whItems:data.sale_lines.filter(l=>l.sale_id===s.id).map(l=>{
    const supplier_id={la:'a',lb:'b',lr:'a'}[l.lot_id];
    return {qty:l.qty,model:'同型号',supplier_id,supplier_name:data.suppliers.find(s=>s.id===supplier_id)?.name};
   })}))}:data,
  mode:mode==='owner'?'demo':mode,warehouseGuest:!authenticated,
  requestOwnerShipmentLogistics:async type=>type==='search_logistics'?{'XS-MIXED':logisticsFixture}:{},
  warehouseRpc:async type=>type==='search_logistics'?{'XS-MIXED':logisticsFixture}:{},shipFilterKey:'all',filter:'shipment',
  e:String,head:String,btn:()=>'',shipmentActions:()=>'',rememberScreen:()=>{},
  get:(d,key,id)=>d[key].find(x=>x.id===id),saleState:s=>s.status,warehouseDesc:x=>x.model,
  label:(d,v)=>v.name,orderLookupText:x=>x.id,orderNumber:x=>x.id,fmt:String,
  recordDateKey:d=>String(d).slice(0,10),beijingClock:d=>new Date(d),
  recordDateRange:()=>['','']
 });
 const names=['lotSupplierLookup','shipmentSupplierMatcher','saleSupplierOptions','shipping','recordRows','records'];
 const template=readFileSync(resolve(__dirname,'../../src/templates',entry==='v3'?'production.html':'test.html'),'utf8');
 vm.runInContext(names.map(name=>{
  const token=[...template.matchAll(/@@SHOE:([^#]+)#([^@]+)@@/g)].find(([,file,part])=>part===name);
  assert(token,name+' missing from entry template');
  const source=readFileSync(resolve(__dirname,'../../src',token[1]),'utf8');
  const part=source.split('/* @shoe-part '+name+' */\n')[1].split(/\n\/\* @shoe-(?:part |end)/)[0];
  assert(html.includes(part),name+' missing from built entry');
  return part;
 }).join('\n'),env);
 const choose=(id,value,event='onchange')=>{const el=elements.get(id);el.value=value;el[event]()};
 const result=id=>elements.get(id).innerHTML;
 return {root,env,choose,result,elements};
}
for(const entry of ['v3','v3-test']){
 test(entry+': 出库按实际批次供货商匹配，并叠加状态、搜索',()=>{
  const {root,env,choose,result}=load(entry);
  vm.runInContext('shipping()',env);
  assert.match(root.html,/id="shipSupplier".*雪狐狸/);
  choose('shipSupplier','a');
  assert.match(result('shipList'),/XS-MIXED/);
  assert.match(result('shipList'),/XS-RETURNED/);
  assert.doesNotMatch(result('shipList'),/XS-PENDING|XS-UNKNOWN/);
  choose('shipSupplier','b');
  assert.match(result('shipList'),/XS-MIXED/);
  assert.match(result('shipList'),/XS-PENDING/);
  assert.doesNotMatch(result('shipList'),/XS-RETURNED/);
  choose('shipFilter','已发货');
  assert.doesNotMatch(result('shipList'),/XS-PENDING/);
  choose('shipSearch','no-match','oninput');
  assert.match(result('shipList'),/暂无匹配订单/);
  choose('shipSearch','','oninput');
  choose('shipSupplier','');
  assert.match(result('shipList'),/XS-UNKNOWN/);
 });
 test(entry+': 发货记录用实际出库明细，其他业务类型不受影响',()=>{
  const {env,choose,result,elements}=load(entry);
  vm.runInContext('records()',env);
  assert.equal(elements.get('recordSupplierField').hidden,false);
  choose('recordSupplier','a');
  assert.match(result('records'),/FH-MIXED/);
  assert.match(result('records'),/FH-RETURNED/);
  assert.doesNotMatch(result('records'),/FH-UNKNOWN/);
  choose('recordSupplier','b');
  assert.match(result('records'),/FH-MIXED/);
  assert.doesNotMatch(result('records'),/FH-RETURNED/);
  choose('recordType','sale');
  assert.equal(elements.get('recordSupplierField').hidden,true);
  assert.match(result('records'),/XS-UNKNOWN/);
 });
}
test('库房显示供货商筛选并按出库明细匹配',()=>{
 const {env,root,result,choose}=load('v3-test','warehouse');
 vm.runInContext('shipping()',env);
 assert.match(root.html,/id="shipSupplier"/);
 assert.match(result('shipList'),/XS-MIXED/);
 choose('shipSupplier','a');
 assert.match(result('shipList'),/XS-MIXED/);
 assert.match(result('shipList'),/XS-RETURNED/);
 assert.doesNotMatch(result('shipList'),/XS-PENDING/);
 choose('shipSupplier','b');
 assert.match(result('shipList'),/XS-PENDING/);
 assert.doesNotMatch(result('shipList'),/XS-RETURNED/);
 choose('shipSupplier','');
 choose('shipSearch','雪狐狸','oninput');
 assert.match(result('shipList'),/XS-RETURNED/);
 assert.doesNotMatch(result('shipList'),/XS-PENDING/);
});

for(const mode of ['owner','warehouse'])test('登录后 '+mode+' 可以用物流单号找发货单',async()=>{
 const {env,root,result,choose}=load('v3-test',mode,true);
 vm.runInContext('shipping()',env);
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(root.html,/placeholder="[^"]*物流信息/);
 assert.match(result('shipList'),/物流单号：SF00099/);
 for(const key of ['sf00099','演示快递公司','示例快递员','0123','12.40','一大一小']){
  choose('shipSearch',key,'oninput');
  assert.match(result('shipList'),/XS-MIXED/);
  assert.doesNotMatch(result('shipList'),/XS-PENDING|XS-UNKNOWN|XS-RETURNED/);
 }
});
