const {readFileSync}=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
for(const version of ['v3','v3-test']){
 const html=readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
 const code=html.slice(html.indexOf('const TABLES='),html.indexOf('typeof module<"u"'));
 const {empty,add,saveParty,purchase,sale,lots,lotSupplierLookup,supplierStateChange}=new Function('appCloneData','rememberBoxPresets',code+'\nreturn {empty,add,saveParty,purchase,sale,lots,lotSupplierLookup,supplierStateChange};')(structuredClone,()=>{});
 const wire=html.slice(html.indexOf('function wirePartyPicker('),html.indexOf('function entry(buy)'));
 test(version+' never-used supplier deletion and archived purchase/restore; stock and historical lines retained',()=>{
   const d=empty(),unused=saveParty(d,'suppliers',null,{name:'临时供应商'}),partner='雪狐狸专卖';
   supplierStateChange(d,unused,'delete');
   assert.equal(d.suppliers.length,0);
   const variant={sku:'SUP-40',name:'女靴',color:'黑',size:'40',qty:2,cost:31};
   const purchaseId=purchase(d,{supplier:partner,lines:[variant]});
   const supplier=d.suppliers[0].id,purchaseLine=d.purchase_lines[0];
   assert.throws(()=>supplierStateChange(d,supplier,'delete'),/历史采购单/);
   supplierStateChange(d,supplier,'disable');
   assert.ok(d.suppliers[0].inactive_at);
   assert.equal(d.purchases[0].supplier_id,supplier);
   assert.equal(lotSupplierLookup(d)(purchaseLine.id),supplier);
   const before=JSON.stringify(d);
   assert.throws(()=>purchase(d,{supplier:' '+partner+' ',lines:[variant]}),/已停用/);
   assert.equal(JSON.stringify(d),before);
   const saleId=sale(d,{customer:'顾客 A',lines:[{variant_id:purchaseLine.variant_id,supplier_id:supplier,qty:1,price:61}]});
   assert.equal(d.sale_lines.find(l=>l.sale_id===saleId).lot_id,purchaseLine.id);
   assert.equal(lots(d).find(l=>l.lot_id===purchaseLine.id).available,1);
   supplierStateChange(d,supplier,'restore');
   assert.ok(!d.suppliers[0].inactive_at);
   assert.notEqual(purchase(d,{supplier:partner,lines:[variant]}),purchaseId);
   assert.equal(d.suppliers.length,1);
 });
 test(version+' archived purchasing supplier is neither offered nor promoted to new supplier',()=>{
   const data={suppliers:[{name:'可用'},{name:'停用',inactive_at:'yesterday'}]};
   const options=[],selected={options,add(o){options.push(o)},replaceChildren(){options.length=0},setAttribute(){},addEventListener(){}};
   const input={value:'停用',addEventListener(){},removeAttribute(){},focus(){}};
   const toggle={setAttribute(){}},box={append(){}};
   const f={elements:{party:input},querySelector:q=>q==='#partyToggle'?toggle:box,addEventListener(){}};
   const openCalls=[];
   function Option(label,value){this.label=label;this.value=value}
   const setup=new Function('d','document','Option','openShoeSelect','interfaceLanguage',wire+'return wirePartyPicker;')(data,{createElement:()=>selected},Option,(_s,args)=>openCalls.push(args),{translate:s=>s});
   setup(f,true);
   toggle.onclick();
   assert.deepEqual(options.map(x=>x.value),['可用']);
   assert.equal(openCalls.length,1);
   input.value='新的';
   toggle.onclick();
   assert.deepEqual(options.map(x=>x.value),['可用','新的']);
 });
}
