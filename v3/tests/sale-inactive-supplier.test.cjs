const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
for(const version of ['v3','v3-test']){
 test(version+' hides exhausted inactive suppliers without dropping draft supplier constraints',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
  const a=html.indexOf('function refreshEligibleSuppliers(');
  const b=html.indexOf('function showDraftSaleStock(',a);
  const n=html.indexOf('function ', b+'function showDraftSaleStock'.length);
  const source=html.slice(a,n);
  const ctx=vm.createContext({
   d:{variants:[{id:'regular',product_id:'sku'},{id:'other',product_id:'other-sku'}],products:[],suppliers:[
    {id:'sold',name:'停用售罄',inactive_at:'date'},
    {id:'left',name:'停用有货',inactive_at:'date'},
    {id:'other',name:'停用其他型号有货',inactive_at:'date'},
    {id:'active',name:'正常缺货'}
   ]},orderedSuppliers:s=>s,interfaceLanguage:{translate:s=>s},e:s=>s,shortSaleSupplier:s=>s,
   paintSaleSupplierButtons:()=>{},updateSkuTrigger:()=>{},refreshSaleChips:()=>{}
  });
  vm.runInContext(source,ctx);
  const rowFor=(supplier='')=>{
   const fields={variant_id:{value:'regular',options:[]},condition:{value:'正品'},supplier_id:{value:supplier},price:{value:''},qty:{value:'0',setAttribute(){},removeAttribute(){}},sale_model:{value:'sku'},sale_color:{value:''},sale_size:{value:''}};
   return {dataset:{},fields,querySelector:s=>['[data-hint]','[data-sale-cost-hint]','[data-price-warning]'].includes(s)?{dataset:{}}:s.includes('aria-pressed')?{dataset:{saleCategory:''}}:fields[s.slice(6,-1)]};
  };
  const lots=[{lot_id:'sold',available:0,physical:2,variant_id:'regular',condition:'正品'},{lot_id:'left',available:2,variant_id:'regular',condition:'正品'},{lot_id:'other',available:1,variant_id:'other',condition:'正品'}];
  const row=rowFor(), selected=rowFor('sold');
  ctx.showDraftSaleStock([row,selected],lots,id=>id);
  assert.doesNotMatch(row.fields.supplier_id.innerHTML,/value="sold"/);
  assert.match(row.fields.supplier_id.innerHTML,/value="left">/);
  assert.match(row.fields.supplier_id.innerHTML,/value="other" disabled/);
  assert.match(row.fields.supplier_id.innerHTML,/value="active" disabled/);
  assert.match(selected.fields.supplier_id.innerHTML,/value="sold" disabled/);
  assert.equal(selected.fields.supplier_id.value,'sold');
  assert.equal(selected.fields.qty.max,'0');
  lots[0].available=1;
  ctx.showDraftSaleStock([row],lots,id=>id);
  assert.match(row.fields.supplier_id.innerHTML,/value="sold">/);
 });
}
