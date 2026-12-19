/* @shoe-part openSaleConfirm */
function openSaleConfirm(form,draft,photo){
 if(dlg.open||saving||!form.isConnected)return;
 const copy=appCloneData(d),sampleId=saleWithExtras(copy,draft,photo),supplierSignature=saleSupplierSignature(copy,sampleId);
 const fieldRow=(k,v)=>'<div><dt>'+e(k)+'</dt><dd>'+e(v||"未填写")+'</dd></div>';
 dlg.innerHTML='<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>'+btn("返回修改","close")+'</div><p class="meta">请核对，确认后才会生成销售单。</p>'+saleDetail(sampleId,fieldRow,()=>"",copy,true)+(photo?'<img class="sale-review-photo" alt="附件照片" src="'+e(photo)+'">':"")+'<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button type="button" data-sale-confirm-submit>确认开单</button></div></section>';
 const confirm=dlg.querySelector("[data-sale-confirm-submit]"),back=dlg.querySelector('[data-action="close"]'),note=dlg.querySelector("[data-sale-confirm-status]");
 const report=msg=>{note.hidden=false;note.textContent=interfaceLanguage.translate(msg)};
 let attemptedId;
 function closeAfterSave(){
  draftTouched=false;
  const waitBack=navState?.layer==="detail"&&history.state?.shoeNav===navSession;
  if(waitBack){
   let done=false;
   const proceed=()=>{if(done)return;done=true;window.removeEventListener("popstate",proceed);if(screen==="sale"&&form.isConnected)route("ship")};
   window.addEventListener("popstate",proceed,{once:true});setTimeout(proceed,450);dlg.close();
  }else{dlg.close();route("ship")}
 }
 confirm.onclick=async()=>{
  if(saving||confirm.disabled||!dlg.open||!form.isConnected)return;
  confirm.disabled=back.disabled=true;
  report("正在保存到数据库…");
  if(syncPending)try{await syncPending}catch(err){}
  if(!confirm.isConnected||!dlg.open||!form.isConnected)return;
  try{
   const ok=(attemptedId&&d.sales.some(s=>s.id===attemptedId))||await act(()=>{const savedId=saleWithExtras(d,draft,photo);check(saleSupplierSignature(d,savedId)===supplierSignature,"供货来源已变化，请返回修改，再预览确认。");attemptedId=savedId},report,()=>{},false);
   if(ok&&confirm.isConnected&&dlg.open)closeAfterSave();
   else if(confirm.isConnected){confirm.disabled=back.disabled=false}
  }catch(err){if(confirm.isConnected){report(err.message);confirm.disabled=back.disabled=false}}
 };
 dlg.showModal();dlg.scrollTop=0;
}

/* @shoe-part saleDetail */
function saleDetail(id,fieldRow,link,data=d,preview=false){const sale2=get(data,"sales",id),customer=get(data,"customers",sale2.customer_id),items2=data.sale_lines.filter(l=>l.sale_id===id),groups=new Map,productNames=new Map,source=lotSupplierLookup(data),supplierNames=new Map(data.suppliers.map(x=>[x.id,x.name]));let pairs=0,total=0;for(const l of items2){const price=cents(l.unit_price),supplierId=source(l.lot_id),key=JSON.stringify([l.variant_id,price,l.condition,supplierId]);groups.has(key)||groups.set(key,{variant:l.variant_id,price,condition:l.condition,supplierId,qty:0}),groups.get(key).qty+=l.qty,pairs+=l.qty,total+=l.qty*price}const rows=[...groups.values()].map(l=>{const v=get(data,"variants",l.variant),model=get(data,"products",v.product_id);return model.name&&productNames.set(model.id,[model.sku,model.name]),'<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+"/"+v.size+(l.condition==="折价"?" 折价":""))+"</span><small class=\"purchase-detail-spec\"> · 供货商："+e(supplierNames.get(l.supplierId)||"未记录")+"</small></th><td>"+e(l.qty)+"</td><td>"+e(fmt(yuan(l.price)))+"</td><td>"+e(fmt(yuan(l.qty*l.price)))+"</td></tr>"}).join("");
 const tableHtml='<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="销售商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="销售商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
 if(preview){
  const paid=sumC(data.payments.filter(x=>x.sale_id===id&&x.direction==="收入"),x=>cents(x.amount));
  const payment=data.payments.find(x=>x.sale_id===id&&x.direction==="收入");
  return '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>客户</dt><dd>'+e(customer.name)+'</dd></div><div><dt>状态</dt><dd>未开单</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+' 双</b></span><strong>'+e(fmt(yuan(total)))+'</strong></div></div><dl class="sale-review-fields">'+fieldRow("实收",fmt(yuan(paid)))+fieldRow("未收",fmt(yuan(total-paid)))+(payment?fieldRow("收款方式",payment.method):"")+fieldRow("收货人",sale2.recipient)+'<div><dt>电话</dt><dd>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</dd></div>'+fieldRow("收货地址",sale2.delivery_address)+(sale2.notes?fieldRow("备注",sale2.notes):"")+'</dl></section>';
 }
 const slip=receiptData(data,"sale",id),shipments=data.shipments.filter(sh=>sh.sale_id===id),returns=data.returns.filter(r=>r.sale_id===id),origins=new Map(data.inventory_movements.filter(m=>m.qty_delta>0).map(m=>[m.lot_id,m])),folded=(title,body)=>'<details class="purchase-detail-more"><summary>'+e(title)+"</summary>"+body+"</details>",delivery=fieldRow("收货人",sale2.recipient||"未填写")+'<div class="detail-field"><span>电话</span><b>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</b></div>'+fieldRow("地址",sale2.delivery_address||"未填写")+(sale2.notes?fieldRow("备注",sale2.notes):""),shipping2=shipments.length?shipments.map(sh=>"<p>"+e(sh.status+" · "+dt(sh.shipped_at||sh.created_at))+" "+link("查看发货","shipment",sh.id)+"</p>").join(""):'<p class="meta">暂无发货记录</p>',returning=returns.length?returns.map(r=>"<p>"+link(r.status+" · "+short(r.id),"return",r.id)+"</p>").join(""):'<p class="meta">暂无退货记录</p>',lotsInfo=items2.map(l=>{const m=origins.get(l.lot_id),origin=m!=null&&m.purchase_line_id?link("查看原采购","purchase",get(data,"purchase_lines",m.purchase_line_id).purchase_id):m!=null&&m.return_line_id?link("查看退货来源","return",get(data,"return_lines",m.return_line_id).return_id):"";return'<div class="record"><p>'+e(label(data,get(data,"variants",l.variant_id))+" · "+l.qty+" 双 · "+l.condition)+"</p><small>"+e("供货商："+(supplierNames.get(source(l.lot_id))||"未记录"))+"</small>"+(origin?'<div class="actions">'+origin+"</div>":"")+"</div>"}).join("");return'<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>销售单号</dt><dd>'+e(orderNumber(sale2))+"</dd></div><div><dt>客户</dt><dd>"+e(customer.name)+"</dd></div><div><dt>状态</dt><dd>"+e(saleState(sale2))+'</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+" 双</b></span><strong>"+e(fmt(yuan(total)))+"</strong></div>"+(sale2.status==="已取消"?'<strong class="finance-alert">已取消 · 单据无效</strong>':receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp))+"</div>"+folded("收货资料及备注",delivery)+folded("发货记录 · "+shipments.length+" 条",shipping2)+folded("退货记录 · "+returns.length+" 条",returning)+folded("商品名称及供货来源",[...productNames.values()].map(([sku,name])=>"<p><b>"+e(sku)+"</b> "+e(name)+"</p>").join("")+lotsInfo)+"</section>"}
/* @shoe-end */
