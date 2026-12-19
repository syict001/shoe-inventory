/* @shoe-part lotSupplierLookup */
function lotSupplierLookup(data){const index=items2=>new Map(items2.map(x=>[x.id,x])),purchases=index(data.purchases),purchaseLines=index(data.purchase_lines),returnLines=index(data.return_lines),shipmentLines=index(data.shipment_lines),saleLines=index(data.sale_lines),origins=new Map(data.inventory_movements.filter(x=>x.qty_delta>0).map(x=>[x.lot_id,x])),cache=new Map;return initial=>{var _a,_b,_c,_d;let current=initial,supplier="";const visited=new Set;for(;current&&!visited.has(current);){if(cache.has(current)){supplier=cache.get(current);break}visited.add(current);const origin=origins.get(current);if(!origin)break;if(origin.purchase_line_id){supplier=((_b=purchases.get((_a=purchaseLines.get(origin.purchase_line_id))==null?void 0:_a.purchase_id))==null?void 0:_b.supplier_id)||"";break}const shipment=shipmentLines.get((_c=returnLines.get(origin.return_line_id))==null?void 0:_c.shipment_line_id);current=(_d=saleLines.get(shipment==null?void 0:shipment.sale_line_id))==null?void 0:_d.lot_id}for(const id of visited)cache.set(id,supplier);return supplier}}
/* @shoe-part sale */
function sale(d2,{customer,lines,memo="",paid=0,delivery,collection=""}){return atomic(d2,x=>{check(lines.length>0,"请添加销售明细");const c=party(x,"customers",customer);check(!c.inactive_at,"该客户已停用，请在客户管理恢复使用后再开单。");const head2=addOrder(x,"sales","XS",{customer_id:c.id,status:"待发货",notes:String(memo).slice(0,300),...deliveryInfo(delivery||c)});delivery!=null&&delivery.save_default&&Object.assign(c,deliveryInfo(delivery));let total=0;const supplierOf=lines.some(r=>r.supplier_id)?lotSupplierLookup(x):null;for(const r of lines){const q=qty(r.qty),price=amount(r.price),condition=r.condition||"正品",supplier=r.supplier_id?get(x,"suppliers",r.supplier_id):null,eligible=lots(x).filter(l=>l.variant_id===r.variant_id&&l.available>0&&l.condition===condition&&(!supplier||supplierOf(l.lot_id)===supplier.id));r.lot_id&&eligible.splice(0,eligible.length,...eligible.filter(l=>l.lot_id===r.lot_id)),check(eligible.reduce((n,l)=>n+l.available,0)>=q,supplier?supplier.name+"的可用库存不足":"可用库存不足");let left=q;for(const l of eligible){const take=Math.min(left,l.available);if(take&&(add(x,"sale_lines",{sale_id:head2.id,variant_id:l.variant_id,lot_id:l.lot_id,qty:take,unit_price:price,unit_cost:l.unit_cost,condition:l.condition}),left-=take),!left)break}total+=q*price}return paid=amount(paid),check(paid<=money(total),"收款不能超过销售金额"),collection&&(check(["full","partial","none"].includes(collection),"请选择收款情况"),check(collection==="full"?paid===money(total):collection==="none"?paid===0:paid>0&&paid<money(total),"实收金额和收款情况不一致")),paid&&add(x,"payments",{sale_id:head2.id,amount:paid,direction:"收入"}),head2.id})}
/* @shoe-part cancelSale */
function cancelSale(data,id,reason,refundConfirmed=false,method="",expectedPaid=0){return atomic(data,x=>{const s=get(x,"sales",id);check(s.status==="待发货"&&!x.shipments.some(sh=>sh.sale_id===id),"已发货或已取消的单据不能取消");const paid=money(x.payments.filter(p=>p.sale_id===id&&p.direction==="收入").reduce((n,p)=>n+Number(p.amount),0));check(paid===expectedPaid,"收款金额已被其他设备修改，请重新核对");check(!paid||refundConfirmed,"已收款订单必须先实际全额退款");if(paid){check(["微信","支付宝","现金","银行转账","其他"].includes(method),"请选择退款方式");add(x,"payments",{sale_id:id,amount:paid,direction:"支出",method,notes:"取消订单全额退款",cancel_refund:true})}s.status="已取消";s.cancelled_at=stamp();s.cancel_reason=word(reason);for(const n of x.notification_outbox.filter(n=>n.sale_id===id&&n.status==="pending"))n.status="cancelled";return id})}

/* @shoe-part canEditPendingSale */
function canEditPendingSale(data,order){
 return order.status==="待发货"&&!order.warehouse_notified_at&&!order.wechat_sent_at
  && !data.shipments.some(s=>s.sale_id===order.id)
  && !data.returns.some(r=>r.sale_id===order.id)
  && !data.notification_outbox.some(n=>n.sale_id===order.id&&n.event_type==="warehouse_request");
}

/* @shoe-part pendingSaleCash */
function pendingSaleCash(data,id){
 return data.payments.filter(p=>p.sale_id===id);
}

/* @shoe-part pendingSaleNetPaid */
function pendingSaleNetPaid(data,id){
 return pendingSaleCash(data,id).reduce((n,p)=>n+(p.direction==="收入"?1:-1)*Math.round(Number(p.amount)*100),0);
}

/* @shoe-part editPendingSale */
function editPendingSale(data,id,{customer_id,delivery,lines,expected}){
 return atomic(data,x=>{
  const order=get(x,"sales",id),oldLines=x.sale_lines.filter(l=>l.sale_id===id);
  check(canEditPendingSale(x,order),"已通知库房、发货、退货或取消，不能直接修改此销售单。");
  check(expected===pendingSaleEditVersion(x,order),"这张单已变化，请返回详情重新打开再修改。");
  const customer=get(x,"customers",customer_id);
  check(customer_id===order.customer_id||!customer.inactive_at,"此客户已停用，请选择其他客户。");
  check(customer_id===order.customer_id||!pendingSaleCash(x,id).length,"已有收款或退款记录，不能更换客户。");
  check(Array.isArray(lines)&&lines.length===oldLines.length,"开单明细已变化，请重新打开。");
  const oldById=new Map(oldLines.map(l=>[l.id,l])),newById=new Map(),byLot=new Map();
  let total=0,pairs=0;
  for(const line of lines){
   const old=oldById.get(line.id);
   check(old&&!newById.has(line.id),"原开单明细已变化，请重新打开。");
   check(String(line.qty).trim()!==""&&String(line.price).trim()!=="","请填写双数和每双售价。");
   const q=Number(line.qty),p=amount(line.price);
   check(Number.isSafeInteger(q)&&q>=0&&q<=1e6,"双数须为非负整数。");
   newById.set(line.id,{qty:q,unit_price:p});
   byLot.set(old.lot_id,(byLot.get(old.lot_id)||0)+q);
   total+=q*Math.round(p*100);pairs+=q;
  }
  check(pairs>0,"请保留至少一双；整单不要了请取消订单。");
  check(Number.isSafeInteger(total)&&total>=pendingSaleNetPaid(x,id),"修改后的金额不能少于实际已收款。");
  for(const [lotId,requested] of byLot){
   const other=x.sale_lines.filter(l=>l.lot_id===lotId&&l.sale_id!==id&&get(x,"sales",l.sale_id).status==="待发货").reduce((n,l)=>n+l.qty,0);
   check(requested<=lotBalance(x,lotId)-other,"原供货批次库存不足，请减少双数。");
  }
  const deliveryFields=deliveryInfo(delivery);
  const edits=Array.isArray(order.edit_history)?order.edit_history:[];
  edits.push({edited_at:stamp(),customer_id:order.customer_id,delivery:{recipient:order.recipient||"",phone:order.phone||"",delivery_address:order.delivery_address||""},lines:oldLines.map(({id,qty,unit_price,variant_id,lot_id,condition})=>({id,qty,unit_price,variant_id,lot_id,condition}))});
  order.edit_history=edits;
  Object.assign(order,{customer_id,...deliveryFields});
  x.sale_lines=x.sale_lines.filter(l=>l.sale_id!==id||newById.get(l.id).qty>0).map(l=>l.sale_id===id?{...l,...newById.get(l.id)}:l);
  return id;
 });
}

/* @shoe-part pendingSaleEditVersion */
function pendingSaleEditVersion(data,order){
 return JSON.stringify([order,data.sale_lines.filter(l=>l.sale_id===order.id),pendingSaleCash(data,order.id)]);
}

/* @shoe-part saleState */
function saleState(s){return s.status==="待发货"&&!s.warehouse_notified_at?"待通知库房":s.status}
/* @shoe-part saleVariants */
function saleVariants(category,supplierId,condition=""){const allowed=inventory(d).filter(v=>v.available>0&&(!category||get(d,"products",v.product_id).category===category));if(!supplierId&&!condition)return allowed;const source=supplierId?lotSupplierLookup(d):null,counts=new Map;for(const l of lots(d))l.available>0&&(!condition||l.condition===condition)&&(!supplierId||source(l.lot_id)===supplierId)&&counts.set(l.variant_id,(counts.get(l.variant_id)||0)+l.available);return allowed.filter(v=>counts.has(v.id)).map(v=>({...v,available:counts.get(v.id)}))}
/* @shoe-part shortSaleSupplier */
function shortSaleSupplier(name){return String(name||"").replace(/专卖$/,"").trim()||name}

/* @shoe-part saleSupplierOptions */
function saleSupplierOptions(compact=false){return'<option value="">全部供货商</option>'+d.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")).map(p=>'<option value="'+e(p.id)+'">'+e(compact?shortSaleSupplier(p.name):p.name)+"</option>").join("")}
/* @shoe-part saleFacetOptions */
function saleFacetOptions(variants,dimension,placeholder=""){const all=placeholder||(dimension==="color"?"全部颜色":"全部尺码"),values=[...new Set(variants.map(v=>String(v[dimension]||"").trim()).filter(Boolean))];return values.sort((a,b)=>a.localeCompare(b,"zh-CN",{numeric:dimension==="size"})),'<option value="">'+all+"</option>"+values.map(v=>'<option value="'+e(v)+'">'+e(v)+(dimension==="size"?"码":"")+"</option>").join("")}
/* @shoe-part saleChoices */
function saleChoices(category,supplierId,available=saleVariants(category,supplierId)){return'<option value="">'+(available.length?"选择型号":"暂无符合条件的型号")+"</option>"+available.map(v=>{const p=get(d,"products",v.product_id),c=p.category,base=e((shoeCategories.includes(c)?c+" · ":"")+label(d,v));return'<option value="'+e(v.id)+'" data-stock-label="'+base+'" data-shoe-title="'+e(p.sku+" · "+p.name)+'" data-shoe-sku="'+e(p.sku)+'" data-shoe-color="'+e(v.color)+'" data-shoe-size="'+e(v.size)+'">'+base+"</option>"}).join("")}
/* @shoe-part latestPurchaseByModel */
function latestPurchaseByModel(data){
 const purchasedAt=new Map(data.purchases.map(order=>[order.id,Date.parse(order.created_at)]));
 const modelForVariant=new Map(data.variants.map(variant=>[variant.id,variant.product_id]));
 const latest=new Map();
 for(const line of data.purchase_lines){
  const model=modelForVariant.get(line.variant_id),time=purchasedAt.get(line.purchase_id);
  if(model&&Number.isFinite(time)&&time>(latest.get(model)??-Infinity))latest.set(model,time);
 }
 return latest;
}

/* @shoe-part saleModelOptions */
function saleModelOptions(available){
 const products=[...new Set(available.map(v=>v.product_id))].map(id=>get(d,"products",id));
 const latest=latestPurchaseByModel(d);
 products.sort((a,b)=>(latest.get(b.id)??-Infinity)-(latest.get(a.id)??-Infinity)||a.sku.localeCompare(b.sku,"zh-CN",{numeric:true})||a.name.localeCompare(b.name,"zh-CN"));
 return '<option value="">'+(products.length?"选择进货型号":"暂无符合条件的型号")+"</option>"+products.map(p=>'<option value="'+e(p.id)+'" translate="no">'+e(p.sku+" · "+p.name)+"</option>").join("");
}

/* @shoe-part saleFacetsForModel */
function saleFacetsForModel(available,model,color="",size=""){
 const matches=available.filter(v=>model&&v.product_id===model);
 const only=(items,key)=>{const values=[...new Set(items.map(v=>String(v[key])))];return values.length===1?values[0]:""};
 const colors=matches;
 if(!colors.some(v=>v.color===color))color="";
 if(!color)color=only(size?colors.filter(v=>String(v.size)===size):colors,"color");
 const sizes=matches.filter(v=>!color||v.color===color);
 if(!sizes.some(v=>String(v.size)===size))size="";
 if(!size)size=only(sizes,"size");
 if(!color&&size)color=only(sizes.filter(v=>String(v.size)===size),"color");
 const variants=matches.filter(v=>(!color||v.color===color)&&(!size||String(v.size)===size));
 return {colors,sizes:matches.filter(v=>!color||v.color===color),color,size,variants};
}

/* @shoe-part previousSalePrices */
function previousSalePrices(data,customerName){
 const name=String(customerName||"").trim(),result=new Map();
 if(!name)return result;
 const customer=data.customers.find(c=>c.name===name&&!c.inactive_at);
 if(!customer)return result;
 const orders=new Map();
 for(const [index,sale] of data.sales.entries())if(sale.customer_id===customer.id&&sale.status!=="已取消"){
  const date=Date.parse(sale.created_at);
  orders.set(sale.id,{date:Number.isFinite(date)?date:-Infinity,index});
 }
 if(!orders.size)return result;
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 for(const line of data.sale_lines){
  const order=orders.get(line.sale_id),variant=variants.get(line.variant_id);
  if(!order||!variant||!Number.isFinite(line.unit_price)||line.unit_price<0)continue;
  const sku=variant.product_id,previous=result.get(sku);
  if(!previous||order.date>previous.order.date||(order.date===previous.order.date&&order.index>previous.order.index))result.set(sku,{order,prices:new Map()});
  const match=result.get(sku);
  if(match.order!==order)continue;
  const color=variant.color||"",condition=line.condition||"",price=money(line.unit_price);
  match.prices.set(JSON.stringify([price,color,condition]),{price,color,condition});
 }
 return result;
}

/* @shoe-part saleWithExtras */
function saleDuplicateLines(lines){
 const seen=new Map(),duplicates=[];
 for(const [index,line] of lines.entries()){
  if(!line.variant_id)continue;
  const key=JSON.stringify([line.variant_id,line.supplier_id||"",line.condition||"正品"]);
  if(!seen.has(key)){seen.set(key,index);continue}
  const first=seen.get(key),original=lines[first];
  const priced=x=>x!==null&&x!==undefined&&String(x).trim()!==""&&Number.isFinite(Number(x));
  const known=priced(line.price)&&priced(original.price);
  const differentPrice=known&&Math.round(Number(line.price)*100)!==Math.round(Number(original.price)*100);
  duplicates.push({first,index,differentPrice,samePrice:known&&!differentPrice});
 }
 return duplicates;
}
function saleDuplicateMessage({first,index,differentPrice,samePrice}){
 const rows="第 "+(first+1)+" 行和第 "+(index+1)+" 行是同一款鞋";
 if(differentPrice)return rows+"，但单价不同。请核对单价，再合到第 "+(first+1)+" 行开单。";
 return rows+(samePrice?"。":"，请先填好一致的单价。")+"请合到第 "+(first+1)+" 行开单。";
}
function saleWithExtras(data,draft,photo){
 const duplicate=saleDuplicateLines(draft.lines)[0];
 if(duplicate)throw Error(saleDuplicateMessage(duplicate));
 const id=sale(data,draft);
 if(Number(draft.paid)>0){const cash=data.payments.find(p=>p.sale_id===id);if(cash)cash.method=draft.method||"未记录"}
 if(photo)add(data,"attachments",{business_type:"sale",business_id:id,storage_path:"local-preview",photo});
 return id;
}

/* @shoe-part saleIntakeOrders */
function saleIntakeOrders(data,model,supplier){
 const variants=new Set(data.variants.filter(v=>v.product_id===model).map(v=>v.id));
 const ids=new Set(data.purchase_lines.filter(l=>variants.has(l.variant_id)).map(l=>l.purchase_id));
 return data.purchases.filter(p=>ids.has(p.id)&&(!supplier||p.supplier_id===supplier))
  .sort((a,b)=>(+new Date(b.created_at)||0)-(+new Date(a.created_at)||0)||String(orderNumber(b)).localeCompare(String(orderNumber(a)),"en",{numeric:true}));
}

/* @shoe-part saleSupplierSignature */
function saleSupplierSignature(data,saleId){
 const source=lotSupplierLookup(data),allocated=new Map();
 for(const l of data.sale_lines)if(l.sale_id===saleId){
  const k=JSON.stringify([l.variant_id,l.condition||"正品",cents(l.unit_price),source(l.lot_id)]);
  allocated.set(k,(allocated.get(k)||0)+l.qty);
 }
 return JSON.stringify([...allocated].sort(([a],[b])=>a.localeCompare(b)));
}

/* @shoe-end */
