/* @shoe-part money */
const money=n=>Math.round(Number(n)*100)/100;
/* @shoe-part check */
function check(x,m){if(!x)throw Error(m)}
/* @shoe-part qty */
function qty(n){return n=Number(n),check(Number.isSafeInteger(n)&&n>0&&n<=1e6,"数量必须为正整数"),n}
/* @shoe-part amount */
function amount(n){return n=Number(n),check(Number.isFinite(n)&&n>=0&&n<=1e9,"金额不正确"),money(n)}
/* @shoe-part word */
function word(v){return v=String(v!=null?v:"").trim(),check(v&&v.length<=120,"请填写名称或编号（最多120字）"),v}
/* @shoe-part add */
function add(d2,t,v){const x={id:uid(),shop_id:SHOP,created_at:stamp(),...v};return d2[t].push(x),x}
/* @shoe-part get */
function get(d2,t,id){const v=d2[t].find(x=>x.id===id);return check(v,"关联记录不存在"),v}
/* @shoe-part atomic */
function atomic(d2,work){const copy=appCloneData(d2),result=work(copy);for(const t of TABLES)d2[t]=copy[t];return result}
/* @shoe-part empty */
function empty(){return Object.fromEntries(TABLES.map(t=>[t,[]]))}
/* @shoe-part party */
function party(d2,t,name){return name=word(name),d2[t].find(x=>x.name===name)||add(d2,t,{name,contact:"",notes:""})}
/* @shoe-part variant */
function variant(d2,r){let p=d2.products.find(x=>x.sku===word(r.sku));if(p||(p=add(d2,"products",{sku:word(r.sku),name:word(r.name)})),r.category&&(check(shoeCategories.includes(r.category),"请选择女鞋或男鞋"),check(!shoeCategories.includes(p.category)||p.category===r.category,"同款已有分类，请到库存详情修改"),p.category=r.category),r.brand){const brand=word(r.brand);check(brand.length<=40,"品牌最多 40 字"),check(!p.brand||p.brand.toLowerCase()===brand.toLowerCase(),"同款已有品牌，请到库存详情修改"),p.brand=p.brand||brand}const color=word(r.color),size=word(r.size);return d2.variants.find(x=>x.product_id===p.id&&x.color===color&&x.size===size)||add(d2,"variants",{product_id:p.id,color,size})}
/* @shoe-part label */
function label(d2,v){const p=get(d2,"products",v.product_id);return p.sku+" · "+p.name+" · "+v.color+" / "+v.size}

/* @shoe-part originalReceipt */
function receiptRecord(data,kind,id){
 const table={purchase:"purchases",sale:"sales",shipment:"shipments",return:"returns"}[kind];
 return get(data,table,id);
}
function originalReceipt(data,kind,id){
 const ref=receiptRecord(data,kind,id);
 const sale=kind==="sale"?ref:kind==="purchase"?null:get(data,"sales",ref.sale_id);
 const party=kind==="purchase"?get(data,"suppliers",ref.supplier_id):get(data,"customers",sale.customer_id);
 let when=ref.created_at, rows, status="", approved=true;
 if(kind==="purchase") rows=data.purchase_lines.filter(x=>x.purchase_id===id).map(x=>[x,x,{price:x.unit_cost}]);
 if(kind==="sale") rows=data.sale_lines.filter(x=>x.sale_id===id).map(x=>[x,x,{price:x.unit_price}]);
 if(kind==="shipment"){
  when=ref.shipped_at||when;
  rows=data.shipment_lines.filter(x=>x.shipment_id===id).map(x=>[x,get(data,"sale_lines",x.sale_line_id),{}]);
 }
 if(kind==="return"){
  status=ref.status;approved=status==="已收货";when=approved&&ref.approved_at||when;
  rows=data.return_lines.filter(x=>x.return_id===id).map(x=>{
   const shipment=get(data,"shipment_lines",x.shipment_line_id);
   return [x,get(data,"sale_lines",shipment.sale_line_id),{sum:x.refund_amount}];
  });
 }
 const lines=rows.map(([line,original,values])=>{
  const variant=get(data,"variants",original.variant_id), product=get(data,"products",variant.product_id);
  return {id:line.id,variant_id:variant.id,sku:product.sku,productName:product.name,color:variant.color,size:variant.size,
   condition:kind==="return"?"":original.condition||"",qty:line.qty,...values};
 });
 return {kind,id,partyId:party.id,party:party.name,number:orderNumber(ref),when,
  saleNumber:kind==="shipment"?orderNumber(sale):"",approved,status,hasPrice:kind!=="shipment",lines};
}
function captureOriginalReceipt(data,kind,id,{reissue=false}={}){
 const record=receiptRecord(data,kind,id);
 if(record.receipt_snapshot&&!reissue)return;
 const receipt=originalReceipt(data,kind,id);
 record.receipt_snapshot=appCloneData({version:1,revision:(record.receipt_snapshot?.revision||0)+1,...receipt});
}

/* @shoe-part seed */
function seed(){const d2=empty();return d2.shops.push({id:SHOP,name:"演示档口",environment:"demo"}),purchase(d2,{supplier:"示例供货商",lines:[{sku:"BL101",name:"轻便跑鞋",color:"黑色",size:"40",qty:100,cost:55},{sku:"BL101",name:"轻便跑鞋",color:"黑色",size:"41",qty:80,cost:55},{sku:"BL102",name:"休闲板鞋",color:"白色",size:"39",qty:60,cost:48}],paid:0}),sale(d2,{customer:"示例客户",lines:[{variant_id:d2.variants[0].id,qty:12,price:89}],paid:0,memo:"示例配货单"}),d2}
/* @shoe-part typeof-module--u----module-exports--TABLES-empty-seed */
typeof module<"u"&&(module.exports={TABLES,empty,seed,purchase,sale,ship,requestReturn,decide,returnRefundInfo,recordReturnRefund,inventory,lots,returned,shipmentText,checkedPhone,saveCustomer,setDelivery,notifyWarehouse,saleState,saveParty,boxOptions,expandPurchaseBoxes,boxBalances,lotSupplierLookup});

/* @shoe-part validData */
function validData(x){return!!x&&TABLES.every(t=>Array.isArray(x[t]))}
/* @shoe-end */
