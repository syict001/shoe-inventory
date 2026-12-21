"use strict";
function openSupplierReceivingSettings(){
 if(mode!=="demo"||saving)return;
 dlg.innerHTML='<div class="row"><h2>收货人管理</h2>'+btn("关闭","close")+'</div><p class="meta">只有一个地址时自动带入；多个地址时先用默认，也可单次切换。</p><div data-receiving-book></div><p class="meta" data-receiving-settings-status role="status" hidden></p>';
 const host=dlg.querySelector("[data-receiving-book]"),status=dlg.querySelector("[data-receiving-settings-status]");
 const report=message=>{status.textContent=interfaceLanguage.translate(message);status.hidden=false;};
 function redraw(editId=null){
  const book=supplierReceivingBook(d),existing=book.contacts.find(x=>x.id===editId);
  const entries=book.contacts.map(x=>'<div class="record"><p><b>'+e(x.label||x.recipient)+'</b>'+ (x.id===book.defaultId?' <span class="badge">默认</span>':'')+'</p><p>'+e(x.recipient+' · '+x.phone)+'</p><p style="overflow-wrap:anywhere">'+e(x.address)+'</p><div class="actions"><button type="button" class="secondary" data-receiving-edit="'+e(x.id)+'">编辑</button>'+(x.id!==book.defaultId?'<button type="button" class="secondary" data-receiving-default="'+e(x.id)+'">设为默认</button>':'')+'</div></div>').join("");
  const edit=editId!==null||!book.contacts.length;
  host.innerHTML=entries+(edit?'<form data-supplier-receiving-settings><label>地址名称（选填）<input name="supplierReceivingLabel" maxlength="36" value="'+e(existing?.label||"")+'" placeholder="例如总店、分店"></label>'+supplierDeliveryFields(existing)+'<div class="actions"><button type="submit">保存收货地址</button>'+(book.contacts.length?'<button type="button" class="secondary" data-receiving-cancel>取消编辑</button>':'')+'</div></form>':'<button type="button" data-receiving-add>添加收货地址</button>');
  async function save(change,success){
   if(saving)return;
   const controls=[...host.querySelectorAll("button")];controls.forEach(button=>button.disabled=true);
   try{
    const ok=await act(()=>atomic(d,data=>{
     const live=supplierReceivingBook(data);
     check(live.version===book.version,"收货资料已被其他设备修改，请重新打开收货人管理。");
     const next=change(live);
     data.shops[0].supplier_receiving_book={...next,version:appRandomUUID()}; // 同一账套只有一个默认 ID。
    }),report,()=>{},false);
    if(ok&&host.isConnected){paintSupplierReceivingSummary(document.getElementById("entry"));redraw();report(success);}
   }catch(err){report(err.message);}
   finally{controls.forEach(button=>button.disabled=false);}
  }
  for(const button of host.querySelectorAll("[data-receiving-edit]"))button.onclick=()=>redraw(button.dataset.receivingEdit);
  for(const button of host.querySelectorAll("[data-receiving-default]"))button.onclick=()=>save(live=>({...live,defaultId:button.dataset.receivingDefault}),"已设为默认。");
  const add=host.querySelector("[data-receiving-add]");if(add)add.onclick=()=>redraw("");
  const cancel=host.querySelector("[data-receiving-cancel]");if(cancel)cancel.onclick=()=>redraw();
  const form=host.querySelector("[data-supplier-receiving-settings]");
  if(form)form.onsubmit=async event=>{
   event.preventDefault();
   try{
    const delivery=readSupplierDelivery(form);
    check(delivery.recipient&&delivery.phone&&delivery.address,"请填写收货人、联系电话和收货地址。");
    const label=String(form.elements.supplierReceivingLabel.value||"").trim().slice(0,36);
    const id=existing?.id||appRandomUUID();
    await save(live=>{
     check(existing||live.contacts.length<20,"最多保存 20 个收货地址。");
     const record={id,label,...delivery};
     const contacts=existing?live.contacts.map(x=>x.id===id?record:x):[...live.contacts,record];
     return {contacts,defaultId:live.defaultId||id};
    },"收货地址已保存。");
   }catch(err){report(err.message);}
  };
 }
 redraw();dlg.open||dlg.showModal();dlg.scrollTop=0;
}
function supplierWorkDrafts(data){
 return data.shops[0]?.supplier_order_work_drafts||[];
}
function recordSupplierWorkDraft(data,base,record){
 return atomic(data,copy=>{
  const rows=supplierWorkDrafts(copy),old=rows.find(row=>row.id===record.id);
  check(base?old?.version===base.version:!old,"这份草稿已被修改或生成订货单，请重新打开。");
  check(old||rows.length<25,"草稿最多 25 份，请先处理已有草稿。");
  copy.shops[0].supplier_order_work_drafts=[record,...rows.filter(row=>row.id!==record.id)];
 });
}
function consumeSupplierWorkDraft(data,base){
 if(!base)return;
 const drafts=supplierWorkDrafts(data),current=drafts.find(row=>row.id===base.id);
 check(current?.version===base.version,"这份草稿已被修改或生成订货单，请重新打开。");
 data.shops[0].supplier_order_work_drafts=drafts.filter(row=>row.id!==base.id);
}
function supplierWorkDraftList(data){
 const rows=supplierWorkDrafts(data);
 return rows.length?'<details class="panel purchase-work-drafts" data-order-work-list><summary>订货草稿 · '+rows.length+'</summary>'+rows.map(row=>'<div class="record pending-purchase-card"><b>'+e(row.fields?.party||"未选供货商")+' · '+e(row.lines?.find(x=>x.fields?.sku)?.fields.sku||"未填型号")+'</b>'+btn("继续填写","supplier-work-draft:"+row.id)+'</div>').join("")+'</details>':"";
}
async function captureSupplierWorkDraft(form){
 const fields=Object.fromEntries(["party","memo","supplierArrival","supplierNote"].map(key=>[key,String(form.elements[key]?.value??"")]));
 if(form.supplierReceivingChoiceTouched)fields.supplierReceivingChoice=form.elements.supplierReceivingChoice?.value||""; // 只记用户临时改的地址，不锁死后来变动的默认。
 const lines=[...form.querySelector("#lines").children].map(row=>{
  const names=["sku","name","color","cost","size","qty","category","brandPick","brandNew"];
  const values=Object.fromEntries(names.map(key=>[key,row.querySelector(key==="color"&&row.hasAttribute("data-box-row")?"[data-carton-color]":'[name="'+key+'"]')?.value??""]));
  return {box:row.readCartonWork?.()||null,fields:values};
 });
 let photo=form.pendingPhoto||"";const file=form.elements.image?.files?.[0];if(file)photo=await photoData(file);
 const base=form.supplierWorkDraft;
 return {id:base?.id||appRandomUUID(),version:appRandomUUID(),fields,lines,photo,updated_at:stamp()};
}
function restoreSupplierWorkDraft(form,lines,draft,calc){
 form.supplierWorkDraft={id:draft.id,version:draft.version};
 for(const [key,value] of Object.entries(draft.fields||{}))if(form.elements[key])form.elements[key].value=value;
 const choice=form.elements.supplierReceivingChoice;
 if(choice&&choice.value&&draft.fields?.supplierReceivingChoice){form.supplierReceivingChoiceTouched=true;choice.onchange?.();}
 else if(choice&&!choice.value)paintSupplierReceivingSummary(form); // 地址已变时恢复有效默认。
 form.pendingPhoto=draft.photo||"";
 if(form.pendingPhoto)form.querySelector("#entryPhotoStatus").textContent=interfaceLanguage.translate("已选照片");
 if(draft.lines?.length){
  lines.replaceChildren();
  for(const item of draft.lines){
   lines.insertAdjacentHTML("beforeend",item.box?boxLine():purchaseLine());
   const row=lines.lastElementChild;
   for(const [name,value] of Object.entries(item.fields||{})){
    if(name==="category"&&item.box)continue; // 箱型组件恢复该字段，同时更新按钮。
    const field=row.querySelector(name==="color"&&item.box?"[data-carton-color]":'[name="'+name+'"]');
    if(field)field.value=value;
    if(name==="brandPick"&&value==="new:"&&field)brandEditorChange(field.closest("[data-brand-editor]"));
   }
   if(item.box){wireCartonRow(row,calc);row.restoreCartonWork(item.box);}
  }
 }
 calc();
 draftTouched=false;
}
async function saveSupplierWorkForm(form,report){
 if(saving||!form?.isConnected)return false;
 try{
  if(syncPending)await syncPending;
  if(!form.isConnected||saving)return false;
  const record=await captureSupplierWorkDraft(form);
  if(!form.isConnected||saving)return false;
  const base=form.supplierWorkDraft;
  const ok=await act(()=>recordSupplierWorkDraft(d,base,record),report,()=>{},false);
  if(ok&&form.isConnected){
   form.supplierWorkDraft={id:record.id,version:record.version};
   draftTouched=false;
   document.querySelector("[data-order-work-list]")?.remove(); // 列表立即显示已存草稿，不重画填写中的表单。
   form.insertAdjacentHTML("beforebegin",supplierWorkDraftList(d));
  }
  return ok;
 }catch(err){report(err.message);return false;}
}
function offerSupplierWorkDraftBeforeLeave(proceed){
 const form=document.getElementById("entry");
 if(!draftTouched||screen!=="purchase"||form?.dataset.purchaseStage!=="order")return false;
 let dialog=document.getElementById("supplierWorkLeave");
 if(dialog?.open)return true;
 if(!dialog){dialog=document.createElement("dialog");dialog.id="supplierWorkLeave";dialog.setAttribute("aria-labelledby","supplierWorkLeaveTitle");document.body.append(dialog);}
 dialog.innerHTML='<div class="row"><h2 id="supplierWorkLeaveTitle">订货单尚未保存</h2></div><p>还没填完也可以保存草稿，下次继续填写。</p><p data-work-leave-status class="meta" role="status" hidden></p><div class="actions"><button type="button" data-work-save>保存草稿</button><button type="button" class="secondary" data-work-continue>继续填写</button><button type="button" class="danger" data-work-discard>不保存离开</button></div>';
 const save=dialog.querySelector("[data-work-save]"),status=dialog.querySelector("[data-work-leave-status]"),buttons=[...dialog.querySelectorAll("button")];
 const report=msg=>{status.textContent=interfaceLanguage.translate(msg);status.hidden=false;};
 const finish=()=>{draftTouched=false;dialog.close();proceed();};
 dialog.querySelector("[data-work-continue]").onclick=()=>dialog.close();
 dialog.querySelector("[data-work-discard]").onclick=finish;
 dialog.oncancel=event=>{if(save.disabled)event.preventDefault();};
 save.onclick=async()=>{
  if(save.disabled)return;
  buttons.forEach(button=>button.disabled=true);report("正在保存草稿…");
  try{if(await saveSupplierWorkForm(form,report))finish();}
  finally{buttons.forEach(button=>button.disabled=false);}
 };
 dialog.showModal();
 return true;
}
function configurePurchaseOrderForm(form){
 if(!form.querySelector("[data-supplier-order-fields]"))form.querySelector("#total").insertAdjacentHTML("beforebegin",'<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div><section class="panel" data-supplier-receiving-panel hidden style="display:none"><div class="meta" data-supplier-receiving-summary></div></section>'); // 订货只显示默认资料，不再逐单输入。
 // Preserve the actual controls (including File input and listeners) while moving
 // optional order-only fields into one collapsed disclosure. Receiving details
 // and payment fields retain their existing visibility/validation rules.
 const memo=form.elements.memo?.closest("label"),photo=form.querySelector(".entry-photo"),extras=form.querySelector("[data-supplier-order-fields]");
 if(memo&&photo&&extras&&!form.querySelector(".purchase-more-info")){
  const paymentFields=memo.parentElement;
  const onlyPayment=[...paymentFields.children].filter(el=>el!==memo).every(el=>el.querySelector("[name=paid],[name=payMethod]"));
  const more=document.createElement("details");more.className="purchase-more-info";
  const summary=document.createElement("summary");summary.setAttribute("translate","no");summary.dataset.purchaseMoreSummary="";more.append(summary);
  const putLabel=()=>{const lang=document.documentElement.lang?.split("-")[0]||"zh",label=({zh:"更多信息",en:"More information",ja:"その他の情報"})[lang]||"更多信息";
   const count=["memo","supplierArrival","supplierNote"].filter(name=>String(form.elements[name]?.value||"").trim()).length+Number(!!(form.pendingPhoto||form.elements.image?.files?.length));
   summary.textContent=label+(count?" · "+count:"");};
  summary.paintPurchaseMoreLabel=putLabel;putLabel();queueMicrotask(putLabel);form.addEventListener("change",putLabel);form.addEventListener("input",putLabel);
  form.querySelector("#total").before(more);more.append(memo,photo,extras);
  if(onlyPayment)paymentFields.classList.add("purchase-empty-payment-fields");
  // Existing central submit/invalid validation must always be able to focus an
  // optional field and show its error, including a selected image failure.
  more.addEventListener("invalid",()=>{more.open=true;},true);
 }
 paintSupplierReceivingSummary(form);
 form.querySelector("[data-entry-preview]").textContent=interfaceLanguage.translate("预览订货"); // Make the action explicit.
 const status=form.querySelector("#entryStatus"); // Explain where to finish without adding another form.
 status.hidden=false;status.textContent=interfaceLanguage.translate("选好鞋码和双数，保存后生成订货单，可转发微信。"); // No operation has posted yet.
}
function preparePurchaseStages(form,pending){
 form.noValidate=true; // 由统一校验器显示全部缺项、定位，避免手机只挡住按钮。
 form.dataset.purchaseStage=pending?"received":"order"; // 用阶段决定付款校验，而不是靠标题判断。
 if(pending){
  form.querySelector("[data-entry-preview]").textContent=interfaceLanguage.translate("预览到货入库"); // 仅用于已选待入库单。
  return;
 }
 configurePurchaseOrderForm(form); // 新开单初始化不受弹窗或保存状态影响。
 const hiddenControls=[form.querySelector("[data-purchase-payment]")?.closest(".sale-collection-label"),form.querySelector("[data-entry-cash-date]"),form.elements.paid?.closest("label")?.parentElement,form.elements.payMethod?.closest("label")]; // 订货不核付款日期或金额。
 for(const group of hiddenControls.filter(Boolean)){
  group.hidden=true;group.style.display="none"; // 避免布局样式盖过 hidden。
  for(const input of group.querySelectorAll("input,select,button"))input.disabled=true;
 }
}
async function openSavedSupplierOrder(id){
 if(saving||dlg.open)return; // Duplicate taps must not open multiple dialogs.
 const pending=purchaseDrafts(d).find(row=>row.id===id); // Reload by ID from the current purchase list.
 if(!pending)return appAlert("这张待入库单已不存在，请刷新。"); // Do not recreate a processed order.
 try{
  const originScreen=screen,originForm=document.getElementById("entry");
  const images=await renderStampedSupplierOrderPaper(pending); // 先完成盖章，再打开同一张可分享图片。
  if(dlg.open||saving||screen!==originScreen||document.getElementById("entry")!==originForm)return; // 加载完不打断其他弹窗或已切走的页面。
  dlg.innerHTML='<div class="row"><h2>订货图片预览</h2>'+btn("关闭","close")+'</div><p class="meta">请核对图片，再选择微信好友或群。</p><div class="actions"><button type="button" data-share-order>转发到微信</button></div><p class="meta" data-share-order-status role="status" hidden></p><section data-order-image></section>'; // 打开图片是只读；只有明确保存才修改收货资料。
  const host=dlg.querySelector("[data-order-image]"),status=dlg.querySelector("[data-share-order-status]"),share=dlg.querySelector("[data-share-order]"); // Keep sharing errors inside the dialog.
  const report=msg=>{status.textContent=interfaceLanguage.translate(msg);status.hidden=false}; // Indicate failed sharing clearly.
  function displayImages(){
   host.replaceChildren(); // 补录后替换预览和可下载图片，不留旧图入口。
   for(const item of images){
   const card=document.createElement("section"); // A long order may have several image pages.
   card.className="picking-image-card"; // Use the existing mobile layout.
   card.innerHTML='<div class="actions"><a class="picking-download" download>保存图片</a></div><img class="picking-image" alt="订货单图片">'; // 分享不支持时仍能逐页保存。
   card.querySelector("img").src=item.data; // Display the same file that will be shared.
   const link=card.querySelector("a");link.href=item.data;link.download=item.name; // Download the existing image.
   host.appendChild(card); // Keep image pages in order.
   }
  }
  displayImages();
  share.onclick=async()=>{
   try{
    const files=images.map(pickingImageFile); // 点微信按钮时一次打包整份订货单。
    if(typeof navigator.share!=="function"||typeof navigator.canShare!=="function"||!navigator.canShare({files}))return report("不能直接分享，请先保存图片，再从微信发送。"); // 不能分享时保留已存订单。
    await navigator.share({files}); // 需要用户点击并选联系人，不能替用户直接发送。
   }catch(err){if(err.name!=="AbortError")report("分享未完成，请先保存图片，再从微信发送。");} // 取消不影响已保存的订货单。
  };
  dlg.showModal();dlg.scrollTop=0; // Reuse standard close and navigation.
 }catch(err){appAlert(err.message);} // A bad draft never posts inventory or payment.
}
function openCustomerOrderHistory(name,options={}){
 if(dlg.open&&!options.restore)return;
 const fromManagement=!!options.customerId;
 const customer=d.customers.find(c=>fromManagement?c.id===options.customerId:c.name===String(name||"").trim());
 if(!customer){appAlert("请先选择已有客户。");return}
 const sales=d.sales.filter(s=>s.customer_id===customer.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),saleIds=new Set(sales.map(s=>s.id));
 const productById=new Map(d.products.map(p=>[p.id,p])),variantById=new Map(d.variants.map(v=>[v.id,v])),items=new Map(),returned=new Map();
 for(const line of d.sale_lines){
  if(!saleIds.has(line.sale_id))continue;
  const v=variantById.get(line.variant_id),p=productById.get(v?.product_id);
  if(!p)continue;
  if(!items.has(line.sale_id))items.set(line.sale_id,[]);
  items.get(line.sale_id).push({sku:p.sku,name:p.name,color:v.color,size:v.size,qty:line.qty,price:line.unit_price});
 }
 for(const r of d.returns)if(saleIds.has(r.sale_id))returned.set(r.sale_id,(returned.get(r.sale_id)||0)+1);
 dlg.innerHTML='<div class="row"><h2>'+(fromManagement?"交易记录":"历史订单")+'</h2>'+btn("关闭","close")+'</div><p><strong>'+e(customer.name)+'</strong></p><input type="search" data-sale-history-search aria-label="搜索历史订单" placeholder="输入单号、日期或型号"><p class="meta" data-sale-history-count role="status"></p><div data-sale-history-list></div><button class="secondary" type="button" data-sale-history-more hidden>显示更多</button>';
 const q=dlg.querySelector("[data-sale-history-search]"),count=dlg.querySelector("[data-sale-history-count]"),list=dlg.querySelector("[data-sale-history-list]"),more=dlg.querySelector("[data-sale-history-more]");
 const tr=key=>interfaceLanguage.translate(key);
 let cap=options.cap||20;
 q.value=options.query||"";
 function draw(){
  const keys=q.value.trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  const found=sales.filter(s=>{
   const text=[orderNumber(s),beijingDateKey(s.created_at),s.status,...(items.get(s.id)||[]).flatMap(r=>[r.sku,r.name,r.color,r.size])].join(" ").normalize("NFKC").toLowerCase();
   return keys.every(key=>text.includes(key));
  });
  count.textContent=tr("共 {n} 张历史订单").replace("{n}",String(found.length));
  const totalFor=s=>(items.get(s.id)||[]).reduce((sum,line)=>sum+cents(line.price)*line.qty,0); // 使用原历史成交金额。
  list.innerHTML=(found.length?businessCardSortBar("customer-history",[["date","日期"],["number","单号"],["amount","金额"]]):"")+businessListSorted("customer-history",found,{date:s=>s.created_at,number:s=>orderNumber(s),amount:totalFor}).slice(0,cap).map(s=>{
   const lines=items.get(s.id)||[],total=lines.reduce((n,l)=>n+cents(l.price)*l.qty,0);
   const hint=[beijingDateKey(s.created_at),tr(s.status),returned.has(s.id)?tr("退货")+' '+returned.get(s.id):""].filter(Boolean).join(" · ");
   return '<div class="record"><div class="row"><b>'+e(orderNumber(s))+'</b><strong>'+e(fmt(yuan(total)))+'</strong></div><p class="meta">'+e(hint)+'</p>'+
    lines.map(l=>'<small class="customer-history-line">'+e([l.sku,l.color,String(l.size)+"码","× "+l.qty+" 双",fmt(l.price)+"/双"].filter(Boolean).join(" · "))+'</small>').join("")+(fromManagement?'<button class="secondary" type="button" data-customer-tx-sale="'+e(s.id)+'">查看订单</button>':btn("查看订单","detail:sale:"+s.id))+'</div>';
  }).join("")||'<p>'+e(tr(fromManagement&&!sales.length?"暂无交易记录":"没有匹配的历史订单"))+'</p>';
  more.hidden=found.length<=cap;
  wireBusinessListSort(list,"customer-history",()=>{cap=20;draw();}); // 对全部搜索结果排序后再逐页展示。
 }
 q.oninput=()=>{cap=20;draw()};more.onclick=()=>{cap+=20;draw()};
 if(fromManagement)list.onclick=ev=>{
  const button=ev.target.closest("[data-customer-tx-sale]");
  if(!button||!saleIds.has(button.dataset.customerTxSale))return;
  const previous={customerId:customer.id,restore:true,query:q.value,cap,scroll:dlg.scrollTop};
  showDetail("sale",button.dataset.customerTxSale);
  const header=dlg.querySelector(".detail-head");
  if(header){
   const back=document.createElement("button");
   back.type="button";back.className="secondary";back.textContent=tr("返回交易记录");
   back.onclick=()=>openCustomerOrderHistory("",previous);
   header.after(back);
  }
 };
 draw();if(!dlg.open)dlg.showModal();dlg.scrollTop=options.scroll||0;
}
function pendingPurchaseList(){
 const drafts=purchaseDrafts(d);
 return drafts.length?'<section class="panel"><h3>待入库 · '+drafts.length+'</h3>'+drafts.slice().reverse().map(p=>'<div class="record pending-purchase-card"><b>'+e(p.doc_no)+' · '+e(p.supplier)+'</b><div class="actions pending-purchase-actions">'+btn("到货入库","pending-purchase:"+p.id)+btn("订货图片","saved-supplier-order:"+p.id)+btn("删除","delete-pending-purchase:"+p.id,"danger")+'</div></div>').join("")+'</section>':"";
}
function deletePendingPurchase(id){
 if(saving||!mayLeaveDraft())return;
 const pending=purchaseDrafts(d).find(p=>p.id===id);
 if(!pending||!appConfirm("确定删除这张待入库单？不会影响库存或付款。"))return;
 act(()=>atomic(d,x=>{
  const drafts=purchaseDrafts(x),current=drafts.find(p=>p.id===id);
  check(current&&current.updated_at===pending.updated_at,"这张待入库单已被修改或入库，请返回重新打开。");
  x.shops[0].purchase_drafts=drafts.filter(p=>p.id!==id);
 }),null,()=>{draftTouched=false});
}
function restorePendingPurchase(form,lines,pending,calc){
 form.pendingPurchase={id:pending.id,updated_at:pending.updated_at};
 form.purchaseAutoPaid=pending.auto_paid===true;
 if(form.elements.payment_state){form.elements.payment_state.value=pending.cash_state||"";form.elements.occurred_on.value=pending.occurred_on||"";} // 旧草稿无状态就让用户重选，不猜。
 form.pendingPhoto=pending.photo||"";
 if(form.pendingPhoto)form.querySelector("#entryPhotoStatus").textContent=interfaceLanguage.translate("已选照片");
 for(const name of ["paid","memo","payMethod"])form.elements[name].value=pending[name==="payMethod"?"method":name]??"";
 form.elements.party.value=pending.supplier;
 if(pending.arrival||pending.supplier_note){ // Restore supplier-only fields without turning a received order back into a draft.
  form.querySelector("#total").insertAdjacentHTML("beforebegin",'<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div>');
  form.elements.supplierArrival.value=pending.arrival||""; // Preserve the originally requested date.
  form.elements.supplierNote.value=pending.supplier_note||""; // Never substitute the internal remark.
 }
 lines.innerHTML="";
 for(const group of pending.groups){
  lines.insertAdjacentHTML("beforeend",group.box?boxLine():purchaseLine());
  const r=lines.lastElementChild;
  for(const name of ["sku","name","color","cost","category","size","qty"]){const input=name==="color"&&group.box?r.querySelector("[data-carton-color]"):r.querySelector("[name="+name+"]");if(input&&group[name]!=null)input.value=group[name]}
  r.querySelector("[data-brand-editor]").outerHTML=brandEditField(group.brand||"");
  if(group.brand&&!r.querySelector("[name=brandPick]").value){const select=r.querySelector("[name=brandPick]");select.value="new:";const input=r.querySelector("[name=brandNew]");input.value=group.brand;input.disabled=false;input.required=true;input.closest("label").hidden=false;}
  if(group.box){wireCartonRow(r,calc);r.restoreCartonDraft(group);}
 }
 calc();
 document.getElementById("entryStatus").hidden=false;
 document.getElementById("entryStatus").textContent=interfaceLanguage.translate("正在编辑待入库单")+" "+pending.doc_no;
}
async function openTestOrderPaperSettings(host){
 if(mode!=="demo"||!host?.isConnected)return;
 const current=()=>mode==="demo"&&dlg.open&&host?.isConnected;
 try{
  const paper=await import("./fixed-paper-settings.js?v=order3");if(!current())return;
  let base=paper.paperTemplate(d.shops[0]?.test_paper_settings,"supplier_order");
  const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
  const title=el("h3","订货单票面设置"),notice=el("p","共享测试，请勿填写真实资料。"),footerLabel=el("label","票尾说明（可换行）"),footer=el("textarea"),issuerLabel=el("label","印章外圈店名"),issuer=el("input"),sealLabel=el("label","印章中间文字"),seal=el("input"),sample=el("div"),save=el("button","保存订货单模板"),status=el("p");
  const legacyFooter=[SUPPLIER_ORDER_DEFAULT_FOOTER,base.receiptFooter].filter(Boolean).join("\n");
  footer.rows=3;footer.maxLength=paper.paperFooterLimit("supplier_order");footer.value=base.footerDefined?base.receiptFooter:legacyFooter;footerLabel.append(footer);
  issuer.maxLength=18;issuer.value=base.sealIssuer||SEAL_ISSUER;issuerLabel.append(issuer);
  seal.maxLength=12;seal.value=base.sealText||"订货专用章";sealLabel.append(seal);status.setAttribute("role","status");
  title.id="supplierOrderLayoutTitle";
  const stylesBox=el("section"),restore=el("button","恢复默认样式");restore.type="button";restore.className="secondary";
  const rows=[];
  const orderGroups=[
   ["票头与单号",["shop","title","supplier","number","date","arrival"]],
   ["收货信息",["recipient","phone","address"]],
   ["商品与合计",["model","color","boxes","size","pairs","total","supplier_note"]]
  ];
  function selector(label,options,value){
    const input=el("select");input.setAttribute("aria-label",label);
    for(const [key,text] of options){const o=el("option",String(text));o.value=String(key);input.append(o);}
    input.value=String(value);return input;
  }
  function field(label,input){const w=el("label");w.className="order-style-label";w.append(el("span",label),input);return w;}
  for(const [label,fields] of orderGroups){
   const section=el("section"),heading=el("h3",label),card=el("div");
   section.className="ios-settings-group";card.className="ios-settings-card";section.append(heading,card);
   for(const key of fields){
    const name=paper.supplierStyleFields[key],conf=base.styles[key]??{};
    const font=selector(name+" 字体",Object.entries(paper.paperFonts),conf.font??"original");
    const size=selector(name+" 字号",paper.paperSizes.map(n=>[n,n||"默认"]),conf.size??0);
    const align=selector(name+" 对齐",Object.entries(paper.paperAligns),conf.align??"original");
    const ink=selector(name+" 颜色",Object.entries(paper.paperInks),conf.ink??"original");
    const row=el("details"),summary=el("summary"),main=el("span",name),state=el("span"),arrow=el("span","›"),controls=el("div");
    summary.className="ios-settings-row";main.className="ios-settings-label";state.className="ios-settings-tail";arrow.className="ios-settings-arrow";arrow.setAttribute("aria-hidden","true");controls.className="order-style-fields";
    const showState=()=>{const value=font.value==="original"&&size.value==="0"&&align.value==="original"&&ink.value==="original"?"默认":"已调整";if(state.dataset.settingState!==value){state.dataset.settingState=value;state.textContent=value;}};
    showState();controls.addEventListener("change",showState);
    controls.append(field("字体",font),field("字号",size),field("颜色",ink),field("对齐",align));
    summary.append(main,state,arrow);row.append(summary,controls);card.append(row);
    row.addEventListener("toggle",()=>{if(row.open)for(const other of rows)if(other.row!==row)other.row.open=false;});
    rows.push({key,font,size,align,ink,row,showState});
   }
   stylesBox.append(section);
  }
  const values=()=>({receiptFooter:footer.value,sealIssuer:issuer.value,sealText:seal.value,styles:Object.fromEntries(rows.map(({key,font,size,align,ink})=>[key,{font:font.value,size:Number(size.value),align:align.value,ink:ink.value}]))});
  const editor=el("section"),wordGroup=el("section"),wordCard=el("div"),actions=el("div"),previewGroup=el("section");
  editor.className="ios-order-editor";editor.setAttribute("aria-labelledby",title.id);wordGroup.className="ios-settings-group";wordCard.className="ios-settings-card";
  issuerLabel.className=sealLabel.className="order-style-label";footerLabel.className="order-style-note";wordCard.append(issuerLabel,sealLabel,footerLabel);wordGroup.append(el("h3","章字与票尾"),wordCard);
  notice.className="meta";actions.className="order-style-actions";status.className="order-style-status";save.type="button";actions.append(save,restore);
  previewGroup.className="ios-settings-group";sample.className="ios-settings-card order-style-preview";previewGroup.append(el("h3","样单预览"),sample);
  editor.append(title,notice,wordGroup,actions,status,stylesBox,previewGroup);host.replaceChildren(editor);
  let draw=0;
  const refresh=async()=>{const revision=++draw,order=purchaseDrafts(d)[0];if(!order){sample.textContent="暂无订货单可预览，可先在订货页看开单预览。";return;}
   try{const chosen=paper.updatePaperTemplate(d.shops[0]?.test_paper_settings,"supplier_order",base.version,values());const version=paper.paperTemplate(chosen,"supplier_order").version;
    const pages=await renderStampedSupplierOrderPaper({...order,paper_snapshot:paper.freezePaperAppearance(chosen,"supplier_order",version)},true);
    if(!current()||revision!==draw)return;
    sample.replaceChildren(...pages.map((page,i)=>{const img=el("img"),wrap=el("div");img.className="picking-image";img.src=page.data;img.alt="订货单样式预览 第"+(i+1)+"页";
     wrap.style.position="relative";img.style.display="block";img.style.width="100%";wrap.append(img);
     if(page.sealHit){const hit=el("button");hit.type="button";hit.setAttribute("aria-label","编辑预览章字");hit.style.cssText="position:absolute;min-height:0;padding:0;background:transparent;left:"+(page.sealHit.left*100)+"%;top:"+(page.sealHit.top*100)+"%;width:"+(page.sealHit.width*100)+"%;height:"+(page.sealHit.height*100)+"%;";hit.onclick=()=>{seal.focus();seal.select();};hit.ondblclick=hit.onclick;wrap.append(hit);}
     return wrap;}));
   }catch(error){if(current()&&revision===draw)status.textContent=error.message;}
  };
  footer.onchange=issuer.onchange=seal.onchange=stylesBox.onchange=()=>void refresh();
  restore.onclick=()=>{for(const r of rows){r.font.value=r.align.value=r.ink.value="original";r.size.value="0";r.showState();}status.textContent="已恢复默认预览，点保存才生效。";void refresh();};
  save.onclick=async()=>{if(save.disabled||!current())return;save.disabled=true;
   try{if(syncPending)try{await syncPending}catch{}if(!current())return;
    const fixed=values();let failure="";
    const ok=await act(()=>{const shop=d.shops[0];check(shop,"共享测试账套未初始化。");shop.test_paper_settings=paper.updatePaperTemplate(shop.test_paper_settings,"supplier_order",base.version,fixed);},message=>{failure=message},()=>{},false);
    if(!ok)throw Error(failure||"订货单模板未保存。");base=paper.paperTemplate(d.shops[0]?.test_paper_settings,"supplier_order");status.textContent="已保存；已签发的订货单不变。";void refresh();
   }catch(error){if(current())status.textContent=error.message;}finally{save.disabled=false;}
  };
  void refresh();
 }catch(error){if(current())host.textContent=error.message||"订货单设置暂时无法打开。";}
}
function savePendingPurchase(data,base,id,draft,groups,photo,intake,layout=null){
 // Never post costs different from the stored original carton amount.
 if(groups.some(g=>g.box&&Object.hasOwn(g.box,"amount_cents"))){
  const expanded=expandPurchaseBoxes(groups);
  const fields=r=>[r.sku,r.name,r.color,r.size,r.category,r.brand,Number(r.qty),purchaseUnitCents(r.cost),r.box_no,r.box_title];
  check(JSON.stringify(expanded.lines.map(fields))===JSON.stringify(draft.lines.map(fields)),"每箱金额与入库明细不一致，请重新预览。");
 }
 return atomic(data,x=>{
  const saved=purchaseDrafts(x),current=saved.find(r=>r.id===id);
  if(base)check(current&&current.updated_at===base.updated_at,"这张待入库单已被修改或入库，请返回重新打开。");
  else check(!current,"这张待入库单已保存，请返回重新打开。");
  if(intake){
   const newId=purchaseWithExtras(x,draft,photo,id),p=get(x,"purchases",newId);
   if(current){p.pending_doc_no=current.doc_no;p.ordered_at=current.created_at;if(current.delivery)p.supplier_delivery=appCloneData(current.delivery);} // 保存到货单上的原订货收货资料，不改客户档案。
   p.pending_purchase_id=id;
   if(current?.paper_snapshot?.paperLayout===2)p.supplier_order_snapshot={...supplierOrderData(current),paper:appCloneData(current.paper_snapshot)};
   if(p.receipt_snapshot)p.receipt_snapshot.stamp="入库专用章"; // 只锁定新入库原单，不改已盖过章的历史单。
   x.shops[0].purchase_drafts=saved.filter(r=>r.id!==id);
   return newId;
  }
  check(base||saved.length<25,"待入库单最多 25 张，请先处理已有单据。");
  purchaseWithExtras(appCloneData(x),draft,photo,id);
  consumeSupplierWorkDraft(x,draft.workDraft); // 订货与移除未完草稿一起提交，不重复开单。
  const time=stamp();
  const doc_no=current?.doc_no||("CG-"+orderPrefix("JH",time).split("-")[1]+"-"+id.replace(/-/g,"").slice(0,8).toUpperCase());
  const record={id,doc_no,created_at:current?.created_at||time,updated_at:appRandomUUID(),supplier:draft.supplier,paid:draft.paid,auto_paid:draft.autoPaid===true,...(draft.cashState?{cash_state:draft.cashState,occurred_on:draft.occurredOn}:{}),memo:draft.memo,method:draft.method,arrival:draft.arrival||"",supplier_note:draft.supplierNote||"",delivery:draft.delivery||current?.delivery||{},groups:appCloneData(groups),photo};
  if(current?.paper_snapshot)record.paper_snapshot=appCloneData(current.paper_snapshot);
  else if(!current&&layout){const active=x.shops[0]?.test_paper_settings;record.paper_snapshot=layout.paper.freezePaperAppearance(active,"supplier_order",layout.version);}
  x.shops[0].purchase_drafts=[...saved.filter(r=>r.id!==id),record];
  return id;
 });
}
async function openPurchaseConfirm(form,draft,groups,photo){
 if(dlg.open||saving||!form.isConnected)return;
 draft={...draft,arrival:form.elements.supplierArrival?.value,supplierNote:form.elements.supplierNote?.value,delivery:form.dataset.purchaseStage==="order"?newSupplierOrderDelivery(d,form.elements.supplierReceivingChoice?.value):undefined,workDraft:form.supplierWorkDraft}; // 新订货抄一份店铺默认，到货时保留原收货资料。
 const base=form.pendingPurchase,id=base?.id||appRandomUUID(),copy=appCloneData(d),sampleId=purchaseWithExtras(copy,draft,photo,id);
 const ordering=form.dataset.purchaseStage==="order"; // 预览必须符合当前环节，不能借用入库收据样式。
 check(ordering||base,"请从待入库列表选择已到货的订货单。"); // 禁止直接从新订货进入入库确认。
 const paper=ordering&&mode==="demo"&&!base?await import("./fixed-paper-settings.js?v=order3"):null;
 const settings=d.shops[0]?.test_paper_settings,version=paper?paper.paperTemplate(settings,"supplier_order").version:0;
 const layout=paper?{paper,version}:null;
 const paper_snapshot=base?.paper_snapshot??(layout?paper.freezePaperAppearance(settings,"supplier_order",version):null);
 const preview=ordering
  ?(await renderStampedSupplierOrderPaper({supplier:draft.supplier,doc_no:"保存后生成",created_at:stamp(),arrival:draft.arrival,supplier_note:draft.supplierNote,delivery:draft.delivery,groups,paper_snapshot},true)).map((page,index)=>'<img data-order-paper-preview style="display:block;width:100%;height:auto;margin:6px 0" src="'+e(page.data)+'" alt="订货单第 '+(index+1)+' 页">').join("")
  :purchaseDetail(sampleId,()=>"",copy,true,purchaseDrafts(d).find(p=>p.id===id)?.doc_no); // 到货才展示进货收据与付款。
 if(!form.isConnected||dlg.open||saving)return; // 异步生成预览后仍是原来这张表单才显示。
 dlg.innerHTML='<section class="sale-review"><div class="row sale-review-head"><h2>'+e(ordering?"订货预览":"到货入库预览")+'</h2>'+btn("返回修改","close")+'</div><p class="meta">'+e(ordering?"生成订货单后转发给供货商。货到后再从待入库列表办理入库。":"请核对实际到货和付款。确认后才记入库存和流水。")+'</p>'+(!ordering&&draft.occurredOn?'<p class="meta">实际付款日期：'+e(draft.occurredOn)+'</p>':'')+preview+(!ordering&&photo?'<img class="sale-review-photo" alt="附件照片" src="'+e(photo)+'">':"")+'<div class="sale-review-foot"><p class="meta" data-purchase-confirm-status role="status" aria-live="polite" hidden></p><div class="actions"><button type="button" class="secondary" data-purchase-draft-submit>'+e(ordering?"保存并生成订货单":base?"保存修改":"保存待入库单")+'</button>'+(ordering?"":'<button type="button" data-purchase-confirm-submit>确认入库</button>')+'</div></div></section>';
 const buttons=[...dlg.querySelectorAll("[data-purchase-draft-submit],[data-purchase-confirm-submit],[data-action=close]")],note=dlg.querySelector("[data-purchase-confirm-status]");
 const report=msg=>{note.hidden=false;note.textContent=interfaceLanguage.translate(msg)};
 function finish(intake){
  draftTouched=false;filter="purchase";
  const destination=intake?"records":"purchase";
  const showOrder=!intake&&ordering; // 只有主动订货才自动弹出，不改变普通保存草稿和入库。
  const proceedAfterSave=()=>{route(destination);if(showOrder)openSavedSupplierOrder(id);}; // 从已保存记录生成图片，不重复写账。
  const waitBack=navState?.layer==="detail"&&history.state?.shoeNav===navSession;
  if(waitBack){
   let done=false;
   const proceed=()=>{if(done)return;done=true;window.removeEventListener("popstate",proceed);if(screen==="purchase"&&form.isConnected)proceedAfterSave()};
   window.addEventListener("popstate",proceed,{once:true});setTimeout(proceed,450);dlg.close();
  }else{dlg.close();proceedAfterSave()}
 }
 for(const button of buttons.filter(x=>x.hasAttribute("data-purchase-draft-submit")||x.hasAttribute("data-purchase-confirm-submit")))button.onclick=async()=>{
  if(saving||button.disabled||!dlg.open||!form.isConnected)return;
  const intake=button.hasAttribute("data-purchase-confirm-submit");
  buttons.forEach(x=>x.disabled=true);report("正在保存到数据库…");
  if(syncPending)try{await syncPending}catch(err){}
  if(!button.isConnected||!dlg.open||!form.isConnected)return;
  try{
   const completed=intake?d.purchases.some(p=>p.pending_purchase_id===id):!base&&purchaseDrafts(d).some(p=>p.id===id);
   const ok=completed||await act(()=>savePendingPurchase(d,base,id,draft,groups,photo,intake,layout),report,()=>{},false);
   if(ok&&button.isConnected&&dlg.open)finish(intake);
  }catch(err){if(button.isConnected)report(err.message)}
  finally{if(button.isConnected)buttons.forEach(x=>x.disabled=false)}
 };
 dlg.showModal();dlg.scrollTop=0;
}
function sameSaleSelection(a,b){
 return !!a?.variant_id&&a.variant_id===b.variant_id&&(a.supplier_id||"")===(b.supplier_id||"")&&(a.condition||"正品")===(b.condition||"正品");
}
function existingSaleSelection(lines,index,candidate){
 return lines.findIndex((line,i)=>i!==index&&sameSaleSelection(candidate,line));
}
function saleDuplicateLines(lines){
 return lines.flatMap((line,index)=>{
  const first=lines.findIndex((earlier,i)=>i<index&&sameSaleSelection(line,earlier));
  return first<0?[]:[{first,index}];
 });
}
function saleDuplicateMessage({first}){
 return "这款鞋已在第 "+(first+1)+" 行，同款同码只开一行。请回第 "+(first+1)+" 行增加双数。";
}
function saleWithExtras(data,draft,photo){
 const duplicate=saleDuplicateLines(draft.lines)[0];
 if(duplicate)throw Error(saleDuplicateMessage(duplicate));
 const actual=Number(draft.paid)>0&&draft.cashState?confirmedCashDate(draft.occurredOn):null; // 在任何写入前核实实际日期。
 const id=sale(data,draft);
 if(Number(draft.paid)>0){const cash=data.payments.find(p=>p.sale_id===id);if(cash){cash.method=draft.method||"未记录";if(actual)Object.assign(cash,actual);}}
 if(photo)add(data,"attachments",{business_type:"sale",business_id:id,storage_path:"local-preview",photo});
 return id;
}
function saleSupplierSignature(data,saleId){
 const source=lotSupplierLookup(data),allocated=new Map();
 for(const l of data.sale_lines)if(l.sale_id===saleId){
  const k=JSON.stringify([l.variant_id,l.condition||"正品",cents(l.unit_price),source(l.lot_id)]);
  allocated.set(k,(allocated.get(k)||0)+l.qty);
 }
 return JSON.stringify([...allocated].sort(([a],[b])=>a.localeCompare(b)));
}
function openSaleConfirm(form,draft,photo,trial=null){
 if(dlg.open||saving||!form.isConnected)return;
 if(!trial&&typeof hasSharedSaleTicketSettings==="function"&&hasSharedSaleTicketSettings()){
  void launchSharedSaleTicketReview(form,draft,photo,openSaleConfirm);return;
 }
 const copy=appCloneData(d),sampleId=saleWithExtras(copy,draft,photo),supplierSignature=saleSupplierSignature(copy,sampleId);
 let trialPreview=null;
 if(trial){
  const sample=get(copy,"sales",sampleId);
  trialPreview=trial.ticket.prepareSharedDemoTicket(trial.state,sample.receipt_snapshot);
  if(trialPreview)sample.receipt_snapshot=trialPreview.preview;
 }
 const fieldRow=(k,v)=>'<div><dt>'+e(k)+'</dt><dd>'+e(v||"未填写")+'</dd></div>';
 // 测试版按同一套纸单模板预览；确认、金额校验和附件通用，正式版保留原预览。
 const review=typeof salesThermalDraftMarkup==="function"?salesThermalDraftMarkup(copy,sampleId):saleDetail(sampleId,fieldRow,()=>"",copy,true);
 const paidDateLabel=typeof salesThermalDraftMarkup==="function"?"填写的收款日期：":"实际收款日期：";
 dlg.innerHTML='<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>'+btn("返回修改","close")+'</div><p class="meta">请核对，确认后才会生成销售单。</p>'+(draft.occurredOn?'<p class="meta">'+paidDateLabel+e(draft.occurredOn)+'</p>':'')+review+(photo?'<img class="sale-review-photo" alt="附件照片" src="'+e(photo)+'">':"")+'<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button type="button" data-sale-confirm-submit>确认开单</button></div></section>';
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

   const checked=trial?appCloneData(readSharedSaleTicketSettings()):null;
   if(!confirm.isConnected||!dlg.open||!form.isConnected||trial&&mode!=="demo")return;
   const ok=(attemptedId&&d.sales.some(s=>s.id===attemptedId))||await act(()=>{
    const savedId=saleWithExtras(d,draft,photo);
    check(saleSupplierSignature(d,savedId)===supplierSignature,"供货来源已变化，请返回修改，再预览确认。");
    if(trial){
     const order=get(d,"sales",savedId);
     order.receipt_snapshot=trial.ticket.confirmSharedDemoTicket(checked,trialPreview,order.receipt_snapshot);
    }
    attemptedId=savedId;
   },report,()=>{},false);
   if(ok&&confirm.isConnected&&dlg.open){
    // 测试版可以在同一次保存确认后打开原单；正式版未配置时走原来的发货跳转。
    if(typeof showTestSaleAfterSave!=="function"||!showTestSaleAfterSave(attemptedId))closeAfterSave();
   }
   else if(confirm.isConnected){confirm.disabled=back.disabled=false}
  }catch(err){if(confirm.isConnected){report(err.message);confirm.disabled=back.disabled=false}}
 };
 dlg.showModal();dlg.scrollTop=0;
}
async function photoData(f){check(f.size<=12*1024*1024&&f.type.startsWith("image/"),"请选择12MB以内的图片");let url=URL.createObjectURL(f);try{let im=new Image;await new Promise((ok,no)=>{im.onload=ok,im.onerror=()=>no(Error("不能读取图片，请用JPG或PNG")),im.src=url});let c=document.createElement("canvas"),scale=Math.min(1,600/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale)),c.height=Math.max(1,Math.round(im.height*scale));let ctx=c.getContext("2d");ctx.fillStyle="#fff",ctx.fillRect(0,0,c.width,c.height),ctx.drawImage(im,0,0,c.width,c.height);let result=c.toDataURL("image/jpeg",.55);return check(result.length<18e4,"照片太大，请另选照片"),result}finally{URL.revokeObjectURL(url)}}
function phoneDialHref(raw){
 try{
  const number=checkedPhone(raw).replace(/[\s()-]/g,"");
  return number?"tel:"+number:"";
 }catch(err){return "";}
}
function phoneDialAnchor(href){
 return '<a class="phone-dial-button" data-phone-dial'+(href?' href="'+e(href)+'"':' aria-disabled="true"')+'>拨号</a>';
}
function phoneDialDisplay(raw){
 const href=phoneDialHref(raw),value=String(raw||"");
 return value?'<span class="phone-dial-display"><span>'+e(value)+'</span>'+(href?phoneDialAnchor(href):"")+'</span>':"";
}
function phoneField(label2,value){
 return '<div class="phone-dial-field"><div class="phone-dial-input">'+field("phone",label2,"tel",'data-phone-limit data-phone-original="'+e(value||"")+'" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="11 位手机号，不带 +86" value="'+e(value||"")+'"')+phoneDialAnchor(phoneDialHref(value))+'</div><small class="phone-limit-note" role="status" data-phone-limit-note hidden>'+MOBILE_PHONE_HINT+'</small></div>';
}
function syncPhoneDial(input){
 const button=input.closest(".phone-dial-field")?.querySelector("[data-phone-dial]");
 if(!button)return;
 const href=phoneDialHref(input.value);
 if(href){button.setAttribute("href",href);button.removeAttribute("aria-disabled");}
 else{button.removeAttribute("href");button.setAttribute("aria-disabled","true");}
}
function rejectOverlongPhone(ev,input,inserted){
 if(typeof inserted!=="string"||!ev.cancelable)return;
 const first=input.selectionStart??input.value.length,last=input.selectionEnd??first;
 const next=input.value.slice(0,first)+inserted+input.value.slice(last);
 if(phoneDigits(next)<=MOBILE_PHONE_MAX)return;
 ev.preventDefault();
 const note=input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]");
 note.hidden=false;
}
function deliveryFields(info={}, {heading=true}={}){return'<div class="formline">'+(heading?"<h3>收货资料</h3>":"")+'<div class="fields">' +field("recipient","收货人","text",'value="'+e(info.recipient||"")+'" maxlength="120"')+phoneField("联系电话",info.phone)+'</div><label>收货地址<textarea name="delivery_address" maxlength="500" rows="2">'+e(info.delivery_address||"")+'</textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" style="width:18px;min-height:18px" name="save_default" checked>保存为客户常用地址</label></div>'}
function saleEntryContact(){
 // The entry builder creates the original fields synchronously after this returns.
 // Rearrange those exact nodes only; no input values, validation or handlers are replaced.
 queueMicrotask(()=>mountSaleCompactExtras(document.querySelector("form#entry.sale-entry")));
 // 不复制字段或给字段改名；选择客户仍由既有逻辑回填原有三个收货控件。
 return '<section class="sale-entry-contact" aria-labelledby="saleEntryContactTitle"><h3 id="saleEntryContactTitle">客户及收货信息</h3>'+
  partyPicker(false)+'<details class="sale-contact-details" open><summary><span>收货资料</span><small data-sale-contact-summary translate="no"></small></summary>'+deliveryFields({}, {heading:false})+"</details></section>";
}
function mountSaleCompactExtras(form){
 if(!form?.isConnected||form.querySelector(".sale-compact-footer"))return;
 const memo=form.elements.memo?.closest("label"),photo=form.querySelector(".entry-photo"),
  paid=form.elements.paid?.closest("label")?.parentElement,method=form.elements.payMethod?.closest("label"),
  total=form.querySelector("#total"),preview=form.querySelector("[data-entry-preview]"),payment=form.querySelector(".sale-payment");
 if(!memo||!photo||!paid||!method||!total||!preview||!payment)return;
 paid.classList.add("sale-paid-fields");method.classList.add("sale-method-field");
 const extra=document.createElement("details");extra.className="sale-entry-extras";
 const summary=document.createElement("summary");summary.textContent="更多信息";
 extra.append(summary,memo,photo);payment.after(extra);
 const add=form.querySelector(':scope > button[data-action="add"]');
 if(add){
  const actions=document.createElement("div");actions.className="sale-secondary-actions";extra.before(actions);actions.append(add,extra);
 }

 const footer=document.createElement("div");footer.className="sale-compact-footer";preview.before(footer);footer.append(total,preview);
 // The scroll region and footer are separate layout rows, never an overlay.
 // All controls stay inside the same original form (including the submitter).
 const content=document.createElement("div");content.className="sale-scroll-content";
 for(const child of [...form.children])if(child!==footer)content.append(child);
 form.prepend(content);
 form.classList.add("sale-docked");
 paintSaleKeyboardFooter();
}
function paintSaleKeyboardFooter(){
 const form=document.querySelector("form#entry.sale-entry"),vp=window.visualViewport;
 if(!form)return;
 const active=document.activeElement,editing=form.contains(active)&&active?.matches("input:not([type=file]),textarea");
 // Keyboard resize can transiently blur or replace the active input (Chromium
 // CI observed document.body as focus during the resize). The large unzoomed
 // visual-viewport reduction is the signal; keep the toolbar out until it recovers.
 const narrow=!!(vp&&vp.scale<1.1&&window.innerHeight-vp.height>120);
 form.classList.toggle("sale-keyboard-open",narrow);
 const height=Math.round(vp&&vp.scale<1.1?vp.height:window.innerHeight),value=height+"px";
 if(document.body.style.getPropertyValue("--sale-dock-height")!==value)document.body.style.setProperty("--sale-dock-height",value);
 if(narrow&&editing&&active) requestAnimationFrame(()=>{if(form.contains(active)&&document.activeElement===active)active.scrollIntoView({block:"nearest"});});
}
function paintSaleContactDisclosure(form,collapse=false){
 const details=form?.querySelector(".sale-contact-details");if(!details)return;
 const filled=["recipient","phone","delivery_address"].every(name=>String(form.elements[name]?.value||"").trim());
 const lang=document.documentElement.lang?.split("-")[0]||"zh";
 const messages={zh:["待填写","已填写"],en:["Not complete","Entered"],ja:["未入力あり","入力済み"]};
 details.querySelector("[data-sale-contact-summary]").textContent=(messages[lang]||messages.zh)[filled?1:0];
 if(collapse)details.open=!filled;
}
function prepareSaleSizeMatrix(row){
 if(row._saleMatrix)return row._saleMatrix;
 row.classList.add("sale-size-matrix-row");
 const qty=matrixField(row,"qty");
 qty.required=false;qty.disabled=true;qty.closest("label").hidden=true;
 matrixField(row,"variant_id").required=false;
 const price=matrixField(row,"price");
 row.querySelector("[data-sale-pair-price]").addEventListener("click",event=>{
  const button=event.target.closest("[data-pair-price-step]");
  if(!button||saving||price.disabled||price.validity.badInput)return;
  const next=stepPurchasePrice(price.value,Number(button.dataset.pairPriceStep));
  if(next===null||next===price.value)return;
  price.value=next;draftTouched=true;
  price.dispatchEvent(new Event("input",{bubbles:true}));
 });
 const details=document.createElement("details");details.className="sale-matrix-prices";
 details.innerHTML='<summary>个别尺码不同价格</summary><div data-matrix-overrides></div>';
 const cost=document.createElement("section");cost.className="sale-matrix-cost";
 cost.setAttribute("aria-label","预计进货成本和毛利");
 cost.innerHTML='<p data-matrix-cost-amount></p><p data-matrix-profit></p><p data-matrix-loss role="status" hidden></p>';
 // 成本和警示在售价下方可见，不藏到入库明细或历史价格里。
 const prices=document.createElement("section");
 prices.dataset.matrixPriceHistory="";prices.hidden=true;
 row.querySelector(".fields").after(prices,cost,details);
 const status=document.createElement("p");status.className="sale-matrix-error";status.setAttribute("role","alert");status.hidden=true;
 row.querySelector(".fields").before(status);
 const qtyError=document.createElement("p");
 qtyError.className="sale-matrix-error";qtyError.dataset.saleMatrixQtyError="";
 qtyError.setAttribute("role","status");qtyError.hidden=true;
 row.querySelector('[data-sale-chip-group="size"]').closest(".sale-chip-line").after(qtyError);
 const state={signature:null,values:new Map(),overrides:new Map(),picks:new Map(),projections:new Map(),sizes:new Map(),status,details,qtyError};
 row._saleMatrix=state;
 return state;
}
function syncSaleMatrixScope(row){
 const state=prepareSaleSizeMatrix(row),signature=JSON.stringify(matrixScope(row));
 if(state.signature!==signature){
  if(state.signature!==null&&state.values.size){
   state.details.open=false;
   state.status.hidden=false;
   state.status.textContent="商品选项已改变，请重新核对尺码和双数。";
  }
  state.signature=signature;state.values.clear();state.overrides.clear();state.picks.clear();state.projections.clear();
 }
 return state;
}
function paintInlineSaleQtyWheel(row,cell,input,state,size,canEdit){
 const limit=canEdit?Number(input.max):0, signature=state.signature,variant=state.picks.get(size)?.id;
 const max=Number.isSafeInteger(limit)&&limit>0?Math.min(limit,500000):0;
 const raw=Number(input.value)||0, picked=Math.max(0,Math.min(max,raw));
 const dial=cell.querySelector(".sale-inline-qty");
 const key=JSON.stringify([signature,variant,max]);
 let wheel=dial.firstElementChild;
 if(dial._saleWheelKey!==key||Number(wheel?.getAttribute("aria-valuenow"))!==picked){
  dial._saleWheelKey=key;
  wheel=document.createElement("div");
  wheel.className="box-qty-wheel";
  wheel.dataset.saleMatrixQty=size;
  wheel.tabIndex=max?0:-1;
  wheel.setAttribute("role","spinbutton");
  wheel.setAttribute("aria-valuemin","0");
  wheel.setAttribute("aria-valuemax",String(max));
  wheel.setAttribute("aria-disabled",String(!max));
  dial.replaceChildren(wheel);
  let ready=false;
  const setQuantity=n=>{
   if(!ready||!max||!wheel.isConnected||input.disabled||saving||screen!=="sale"||
    row._saleMatrix?.signature!==signature||row._saleMatrix?.picks.get(size)?.id!==variant||
    !Number.isSafeInteger(n)||n<0||n>Number(input.max))return;
   const value=n?String(n):"";
   if(input.value!==value){input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));}
  };
  boxSizeQuantityWheel(wheel,picked,setQuantity,max);
  ready=true;
  // If stock shrinks, explicitly tapping the highlighted cap can correct the old quantity.
  wheel.addEventListener("click",ev=>{
   if(Number(input.value)<=Number(input.max))return;
   const option=ev.target.closest("[data-wheel-value]");
   if(option)setQuantity(Number(option.dataset.wheelValue));
  });
 }
 wheel.setAttribute("aria-label",size+" "+interfaceLanguage.translate("码双数"));
 wheel.toggleAttribute("aria-invalid",input.hasAttribute("aria-invalid"));
}
function saleMatrixQuantityNotice(size,raw,available){
 const qty=Number(raw);
 if(!Number.isSafeInteger(qty)||qty<1)return size+" 码请输入整双数量";
 return qty>available?size+" 码最多 "+available+" 双，已填 "+qty+" 双":"";
}
function paintSaleMatrixSizes(row,sizes,enabled){
 const state=syncSaleMatrixScope(row),host=row.querySelector('[data-sale-chip-group="size"]');
 if(!host.classList.contains("sale-matrix-size-grid")){host.classList.add("sale-matrix-size-grid");host.replaceChildren();}
 host.closest(".sale-chip-line").classList.toggle("sale-matrix-all-out",enabled&&sizes.length>0&&sizes.every(v=>v.left===0));
 const used=new Set();
 for(const v of sizes){
  used.add(v.size);
  let cell=state.sizes.get(v.size);
  if(!cell){
   cell=document.createElement("div");
   cell.className="sale-matrix-cell";
   cell.innerHTML='<span class="sale-matrix-label"></span><small data-matrix-left></small><div class="box-size-dial sale-inline-qty"></div>';
   cell.querySelector(".sale-matrix-label").textContent=v.size;
   state.sizes.set(v.size,cell);host.append(cell);
  }
  const canEdit=enabled&&v.left>0&&!!v.id;
  cell.classList.toggle("sale-matrix-no-stock",!canEdit);
  cell.querySelector("[data-matrix-left]").textContent="余 "+v.left;
  if(v.id)state.picks.set(v.size,v);
  else state.picks.delete(v.size);
  // Keep the field in the same position for every size; zero stock cannot be entered.
  let input=cell.querySelector("input");
  if(!input){
   input=document.createElement("input");input.type="number";input.inputMode="none";input.readOnly=true;
   input.min="1";input.step="1";input.hidden=true;
   cell.append(input);
   input.addEventListener("input",()=>{
    if(input.disabled)return;
    if(input.value===""||input.value==="0"){state.values.delete(v.size);state.overrides.delete(v.size);}
    else state.values.set(v.size,input.value);
    input.toggleAttribute("aria-invalid",!!input.value&&input.value!=="0"&&!input.validity.valid);
    state.status.hidden=true;draftTouched=true;
   });
  }
  input.disabled=!canEdit;
  input.max=String(v.left);
  const entered=canEdit?(state.values.get(v.size)||""):"";
  if((input.disabled||document.activeElement!==input)&&input.value!==entered)input.value=entered;
  input.toggleAttribute("aria-invalid",!input.disabled&&!!input.value&&input.value!=="0"&&!input.validity.valid);
  paintInlineSaleQtyWheel(row,cell,input,state,v.size,canEdit);
 }
 for(const [key,cell] of state.sizes)if(!used.has(key)){cell.remove();state.sizes.delete(key);state.picks.delete(key);}
 const soldOut=[...state.values.keys()].filter(key=>!(state.picks.get(key)?.left>0));
 if(soldOut.length){state.status.hidden=false;state.status.textContent=soldOut.join("、")+" 码已无余量，请清除本行筛选后重新录入。";}
 const warnings=[...state.values].map(([size,raw])=>saleMatrixQuantityNotice(size,raw,state.picks.get(size)?.left||0)).filter(Boolean);
 const notice=warnings.join("；");
 if(state.qtyError.textContent!==notice)state.qtyError.textContent=notice;
 state.qtyError.hidden=!notice;
 paintSaleMatrixPrices(state);
}
function paintSaleMatrixPrices(state){
 const host=state.details.querySelector("[data-matrix-overrides]");
 state.details.hidden=!state.values.size;
 for(const child of [...host.children])if(!state.values.has(child.dataset.saleMatrixPrice))child.remove();
 for(const key of state.values.keys()){
  if([...host.children].some(c=>c.dataset.saleMatrixPrice===key))continue;
  const label=document.createElement("label");label.dataset.saleMatrixPrice=key;label.textContent=key+" 码单价";
  const input=document.createElement("input");input.type="number";input.inputMode="decimal";input.min="0";input.step=".01";input.placeholder="留空用共用单价";
  input.value=state.overrides.get(key)||"";
  input.addEventListener("input",()=>{
   if(input.value)state.overrides.set(key,input.value);else state.overrides.delete(key);
   state.status.hidden=true;draftTouched=true;
  });
  label.append(input);host.append(label);
 }
}
function saleMatrixRows(host,includeControls){
 const result=[];
 for(const row of host.children){
  const state=syncSaleMatrixScope(row);
  if(includeControls)result.push(row);
  const [model,supplier,color,grade]=matrixScope(row),base=matrixField(row,"price").value;
  if(!model||!color)continue;
  for(const [key,value] of state.values){
   const v=state.picks.get(key),n=Number(value);
   if(!v?.id||!Number.isSafeInteger(n)||n<1)continue;
   let item=state.projections.get(key);
   if(!item){
    const holder=document.createElement("div");
    holder.innerHTML=saleLine();item=holder.firstElementChild;
    item._saleMatrixOwner=row;
    state.projections.set(key,item);
   }
   matrixOption(matrixField(item,"sale_model"),model);
   matrixOption(matrixField(item,"supplier_id"),supplier);
   matrixOption(matrixField(item,"sale_color"),color);
   matrixOption(matrixField(item,"sale_size"),key);
   matrixOption(matrixField(item,"variant_id"),v.id);
   matrixOption(matrixField(item,"condition"),grade);
   matrixField(item,"qty").value=value;
   matrixField(item,"price").value=state.overrides.get(key)??base;
   result.push(item);
  }
 }
 return result;
}
function validateSaleMatrix(host,form){
 for(const [i,row] of [...host.children].entries()){
  const state=syncSaleMatrixScope(row),scope=matrixScope(row);
  let message="",focus=null;
  if(!scope[0]){message="先选择进货型号";focus=row.querySelector("[data-sku-picker]");}
  else if(!scope[2]){message="先选择颜色";focus=row.querySelector('[data-sale-option="sale_color"]:enabled');}
  else if(!state.values.size){message="至少填写一个有货尺码的双数";focus=row.querySelector(".sale-matrix-cell:not(.sale-matrix-no-stock) [data-sale-matrix-qty]");}
  for(const [key,raw] of state.values){
   if(message)break;
   const n=Number(raw),left=state.picks.get(key)?.left||0;
   if(!Number.isSafeInteger(n)||n<=0||n>left){message=key+" 码请输入 1 到 "+left+" 双内的整数";focus=state.sizes.get(key)?.querySelector("[data-sale-matrix-qty]");}
   const override=state.details.querySelector('[data-sale-matrix-price="'+CSS.escape(key)+'"] input');
   if(!message&&override&&!override.validity.valid){message=key+" 码单价不正确";state.details.open=true;focus=override;}
  }
  if(!message)continue;
  const note=form.querySelector("#entryStatus"),full="第 "+(i+1)+" 项："+message;
  note.hidden=false;note.textContent=full;state.status.hidden=false;state.status.textContent=full;
  (focus||state.status).scrollIntoView({block:"nearest"});return false;
 }
 return true;
}
function saleMatrixCostCents(value){
 if(value===null||value===undefined||String(value).trim()==="")return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;
}
function summarizeSaleMatrixCost(rows){
 let qty=0,allocated=0,known=0,below=0,cost=0,revenue=0,allPriced=true,min=Infinity,max=-Infinity;
 for(const row of rows){
  qty+=row.qty;
  const salePrice=saleMatrixCostCents(row.price);
  if(salePrice===null)allPriced=false;
  else revenue+=salePrice*row.qty;
  for(const lot of row.allocations){
   allocated+=lot.qty;
   const unit=saleMatrixCostCents(lot.cost);
   if(unit===null)continue;
   known+=lot.qty;cost+=unit*lot.qty;
   min=Math.min(min,unit);max=Math.max(max,unit);
   if(salePrice!==null&&salePrice<unit)below+=lot.qty;
  }
 }
 return {qty,allocated,known,below,cost,revenue,allPriced,min,max};
}
function saleMatrixYuan(amount){return (amount/100).toFixed(2).replace(/\.?0+$/,"");}
function saleMatrixMultipleLabel(revenue,cost){
 if(cost===0)return "成本为 0，不计算售价倍数";
 const ratio=revenue/cost;
 if(ratio>0&&ratio<0.01)return "售价不到成本的 0.01 倍";
 const rounded=Number(ratio.toFixed(2));
 return "售价"+(rounded===ratio?"为":"约为")+"成本的 "+rounded+" 倍";
}
function matrixCustomerPriceOrders(data,name){
 const customer=data.customers.find(c=>c.name===name&&!c.inactive_at);
 const results=new Map();
 if(!customer)return results;
 const sales=new Map(data.sales.map((order,index)=>[order.id,{order,index}]).filter(([,x])=>x.order.customer_id===customer.id&&x.order.status!=="已取消"));
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 for(const line of data.sale_lines){
  const entry=sales.get(line.sale_id),variant=variants.get(line.variant_id),price=saleMatrixCostCents(line.unit_price);
  if(!entry||!variant||price===null)continue;
  if(!results.has(variant.product_id))results.set(variant.product_id,new Map());
  const orders=results.get(variant.product_id);
  if(!orders.has(line.sale_id))orders.set(line.sale_id,{...entry,prices:new Map()});
  const color=variant.color||"",condition=line.condition||"",key=JSON.stringify([price,color,condition]);
  orders.get(line.sale_id).prices.set(key,{price,color,condition});
 }
 const time=order=>{const value=Date.parse(order.created_at);return Number.isFinite(value)?value:-Infinity};
 for(const [id,orders] of results)results.set(id,[...orders.values()].sort((a,b)=>time(b.order)-time(a.order)||b.index-a.index));
 return results;
}
function paintMatrixCustomerPrices(lines){
 const name=String(lines.closest("form")?.elements.party?.value||"").trim();
 let cache=lines._matrixPriceHistory;
 if(!cache||cache.data!==d||cache.name!==name)lines._matrixPriceHistory=cache={data:d,name,index:matrixCustomerPriceOrders(d,name)};
 for(const row of lines.children){
  const host=row.querySelector("[data-matrix-price-history]");
  if(!host)continue;
  const model=matrixField(row,"sale_model").value, entries=cache.index.get(model);
  if(host._pricedCache===cache&&host._pricedModel===model)continue;
  host._pricedCache=cache;host._pricedModel=model;
  host.hidden=!entries?.length;
  const title=interfaceLanguage.translate("已售单价记录");
  const latest=entries?.[0]?[...entries[0].prices.values()].map(x=>fmt(x.price/100)+"/"+interfaceLanguage.translate("双")).join(" · "):"";
  host.innerHTML=entries?.length?'<details class="sale-matrix-history"><summary><span>'+e(title)+'</span><small>'+e(latest)+'</small></summary><ul>'+entries.map(({order,prices})=>{
   const when=Number.isFinite(Date.parse(order.created_at))?beijingDateKey(order.created_at):"";
   const detail=[...prices.values()].map(x=>{
    const tags=[x.color,x.condition?interfaceLanguage.translate(x.condition):""].filter(Boolean);
    return fmt(x.price/100)+"/"+interfaceLanguage.translate("双")+(tags.length?"（"+tags.join(" · ")+"）":"");
   });
   return '<li><span>'+e([when,orderNumber(order)].filter(Boolean).join(" · "))+'</span>：'+e(detail.join("；"))+'</li>';
  }).join("")+'</ul></details>':"";
 }
}
function paintSaleMatrixCosts(lines,stockRows){
 paintMatrixCustomerPrices(lines);
 const byRow=new Map();
 for(const item of stockRows){
  if(!item._saleMatrixOwner||!item._saleMatrixCost)continue;
  const list=byRow.get(item._saleMatrixOwner)||[];
  list.push(item._saleMatrixCost);byRow.set(item._saleMatrixOwner,list);
 }
 const range=(low,high)=>saleMatrixYuan(low)+(high===low?"":"～"+saleMatrixYuan(high))+" 元/双";
 for(const row of lines.children){
  const block=row.querySelector(".sale-matrix-cost");
  if(!block)continue;
  const amount=block.querySelector("[data-matrix-cost-amount]"),profit=block.querySelector("[data-matrix-profit]"),warn=block.querySelector("[data-matrix-loss]");
  const projected=summarizeSaleMatrixCost(byRow.get(row)||[]);
  const shown=!!matrixField(row,"sale_model").value;
  block.hidden=!shown;
  let costText="",profitText="",warning="";
  if(shown&&!projected.qty){
   const options=(row._saleMatrixCostOptions||[]).map(saleMatrixCostCents),actual=options.filter(x=>x!==null);
   if(actual.length)costText="在库批次进货价："+range(Math.min(...actual),Math.max(...actual))+(actual.length!==options.length?"（部分成本待核）":"");
   else if(options.length)costText="在库批次成本待核";
   profitText="填双数和销售单价后显示预计毛利";
  }else if(shown){
   const {qty,allocated,known,below,min,max,cost,revenue,allPriced}=projected;
   if(allocated<qty)costText="库存不足，预计成本未算全";
   else if(known<qty)costText="有 "+(qty-known)+" 双的进货成本待核";
   else{
    costText="批次进货价："+range(min,max)+" · 本项成本 "+saleMatrixYuan(cost)+" 元";
    if(allPriced){
     const margin=revenue-cost;
     profitText=margin===0?"预计持平":margin<0?"预计赔 "+saleMatrixYuan(-margin)+" 元":"预计赚 "+saleMatrixYuan(margin)+" 元";
     profitText+=" · "+saleMatrixMultipleLabel(revenue,cost);
    }else profitText="填销售单价后显示预计毛利";
   }
   if(below)warning="售价低于进货价：涉及 "+below+" 双";
  }
  for(const [el,value] of [[amount,costText],[profit,profitText],[warn,warning]]){
   if(el.textContent!==value)el.textContent=value;
   el.hidden=!value;
  }
  block.toggleAttribute("data-loss",projected.allocated===projected.qty&&projected.known===projected.qty&&projected.allPriced&&projected.revenue<projected.cost);
 }
}
function saleSupplierShortcut(id){
 if(!id)return true;
 // Read existing suppliers from the current ledger. Initial positions are by creation order, never fixed names.
 const eligible=(d?.suppliers||[]).filter(p=>p.id);
 const ordered=eligible.slice().sort((a,b)=>String(a.created_at||"").localeCompare(String(b.created_at||""))||String(a.id).localeCompare(String(b.id)));
 return ordered.slice(0,5).some(p=>p.id===id&&!p.inactive_at);
}
function saleOtherSupplierOption(option,names){
 // 继承原库存逻辑的 disabled；未知供应商和「全部」不进入候选。
 return !!option.value&&!option.disabled&&names.has(option.value)&&!saleSupplierShortcut(option.value,names.get(option.value));
}
function saleOtherSupplierMarkup(select,names){
 // 快捷和滚轮都读取同一原控件，快捷选中时也不能只留两个字的缩写。
 const selected=names.get(select.value)||"";
 const prompt=interfaceLanguage.translate("其他供应商");
 const label=selected?prompt+"；已选："+selected:prompt;
 // 共享条带负责显示所选完整名称，其他入口只负责原搜索。
 return '<button type="button" class="secondary sale-other-supplier supplier-picker-other" data-sale-other-supplier aria-haspopup="dialog" aria-label="'+
  e(label)+'">'+e("其他")+'<span aria-hidden="true"> ▾</span></button>';
}
function bindSaleOtherSupplier(form){
 // 事件委托覆盖后续添加的商品行，不增建任何会被开单读取的字段。
 form.addEventListener("click",event=>{
  const trigger=event.target.closest("[data-sale-other-supplier]");
  if(!trigger||dlg.open)return;
  const row=trigger.closest(".formline"),select=row?.querySelector("[name=supplier_id]");
  if(!select)return;
  // 复用原滚轮和原选择框，确认时沿用原 change 事件与库存校验。
  const names=new Map(d.suppliers.map(item=>[item.id,item.name]));
  openShoeSelect(select,{
   title:interfaceLanguage.translate("其他供应商"),search:true,trigger,
   valid:option=>saleOtherSupplierOption(option,names),
   label:option=>names.get(option.value)||option.label,
   onClose:()=>{
    // 选中后原按钮区可能重绘；恢复至这行的新按钮。
    if(row.isConnected)requestAnimationFrame(()=>row.querySelector("[data-sale-other-supplier]")?.focus({preventScroll:true}));
   }
  });
 });
}
function customerRegionEditor(c){
 const r=customerRegion(c);
 return '<div class="customer-region-edit">'+customerRegionKeys.map(k=>field(k,customerRegionLabels[k],"text",'maxlength="40" value="'+e(r[k])+'"')).join("")+'</div>';
}
function wireCustomerRegionFilters(box,rows,onChange){
 const selected={};
 const draw=()=>{
  box.innerHTML=customerRegionKeys.map((k,i)=>{
   const options=i&&!selected[customerRegionKeys[i-1]]?[]:customerRegionOptions(rows,k,selected);
   return options.length?'<details><summary>'+customerRegionLabels[k]+'：'+e(selected[k]||interfaceLanguage.translate("全部"))+'</summary><div class="customer-region-choices">'+["",...options].map(value=>'<button type="button" class="secondary" data-region-key="'+k+'" data-region-value="'+e(value)+'" aria-pressed="'+String((selected[k]||"")===value)+'">'+e(value||interfaceLanguage.translate("全部"))+'</button>').join("")+'</div></details>':'';
  }).join("");
 };
 box.onclick=ev=>{
  const b=ev.target.closest("button[data-region-key]");if(!b)return;
  const {regionKey:k,regionValue:value}=b.dataset,index=customerRegionKeys.indexOf(k);if(index<0)return;
  if((selected[k]||"")!==value){selected[k]=value;for(const after of customerRegionKeys.slice(index+1))delete selected[after]}
  draw();onChange();box.querySelectorAll("summary")[index]?.focus();
 };
 draw();
 return selected;
}
function customerWechatFields(c){
 return '<div class="fields customer-wechat-fields">'+field("wechat_id","微信号","text",'maxlength="64" autocapitalize="none" spellcheck="false" autocomplete="off" value="'+e(c.wechat_id||"")+'"')+field("wechat_nickname","微信昵称","text",'maxlength="64" autocomplete="off" value="'+e(c.wechat_nickname||"")+'"')+'</div>'+(mode==="demo"?'<p class="meta">测试版是公开共享的，请勿填写真实微信号或昵称。</p>':"");
}
function customerWechatDisplay(c){
 const id=String(c.wechat_id||"").trim(),nickname=String(c.wechat_nickname||"").trim();
 return (nickname?'<small>微信昵称：<span translate="no">'+e(nickname)+'</span></small>':"")+(id?'<div class="customer-wechat-id"><small>微信号：<span translate="no">'+e(id)+'</span></small><button type="button" class="secondary" data-copy-customer-wechat="'+e(c.id)+'">复制微信号</button><span class="meta" data-copy-wechat-status role="status" hidden></span><input readonly data-copy-wechat-fallback aria-label="微信号" value="'+e(id)+'" hidden></div>':"");
}
async function copyCustomerWechat(button){
 const id=String(d.customers.find(c=>c.id===button.dataset.copyCustomerWechat)?.wechat_id||"").trim();
 const box=button.closest(".customer-wechat-id"),note=box.querySelector("[data-copy-wechat-status]"),fallback=box.querySelector("[data-copy-wechat-fallback]");
 if(!id||button.disabled)return;
 button.disabled=true;
 const report=text=>{note.textContent=interfaceLanguage.translate(text);note.hidden=false;};
 try{
  if(typeof navigator.clipboard?.writeText!=="function")throw Error("clipboard unavailable");
  await navigator.clipboard.writeText(id);
  fallback.hidden=true;report("微信号已复制");
 }catch(err){
  if(!box.isConnected)return;
  fallback.value=id;fallback.hidden=false;fallback.focus({preventScroll:true});fallback.select();
  let copied=false;try{copied=typeof document.execCommand==="function"&&document.execCommand("copy")}catch(_){}
  if(copied){fallback.hidden=true;report("微信号已复制");}
  else report("已选中微信号，请用手机的复制菜单。");
 }finally{button.disabled=false;}
}
function buildCustomerRatings(data){
 const shipped=new Map(data.sales.filter(s=>s.status==="已发货").map(s=>[s.id,{customer:s.customer_id,pairs:0,total:0}]));
 const received=new Set(data.returns.filter(r=>r.status==="已收货").map(r=>r.id));
 const shipmentLines=new Map(data.shipment_lines.map(l=>[l.id,l.sale_line_id])),returnedPairs=new Map();
 for(const line of data.return_lines){
  if(!received.has(line.return_id))continue;
  const saleLine=shipmentLines.get(line.shipment_line_id);
  if(saleLine)returnedPairs.set(saleLine,(returnedPairs.get(saleLine)||0)+Number(line.qty||0));
 }
 for(const line of data.sale_lines){
  const order=shipped.get(line.sale_id);if(!order)continue;
  const pairs=Math.max(0,Number(line.qty)-Math.max(0,returnedPairs.get(line.id)||0));
  order.pairs+=pairs;order.total+=pairs*cents(line.unit_price);
 }
 const ratings=new Map();
 for(const o of shipped.values()){
  if(!(o.pairs>0))continue;
  const r=ratings.get(o.customer)||{count:0,total:0,stars:0};
  r.count++;r.total+=o.total;ratings.set(o.customer,r);
 }
 for(const r of ratings.values()){
  const countScore=customerStarOrderSteps.filter(v=>r.count>=v).length;
  const amountScore=customerStarAmountSteps.filter(v=>r.total>=v).length;
  r.stars=1+Math.floor((countScore+amountScore)/2);
 }
 return ratings;
}
function customerRatingBadge(r){
 const tr=key=>interfaceLanguage.translate(key);
 if(!r||!r.stars)return '<small class="customer-rating-empty">'+e(tr("暂无成交"))+'</small>';
 const title=tr("客户星级：{n} / 5").replace("{n}",String(r.stars));
 const meta=tr("成交 {n} 单 · 净额 {amount}").replace("{n}",String(r.count)).replace("{amount}",fmt(yuan(r.total)));
 return '<small class="customer-rating-stars" role="img" aria-label="'+e(title)+'" title="'+e(title)+'"><span aria-hidden="true">'+"★".repeat(r.stars)+'</span><span aria-hidden="true" class="customer-rating-unfilled">'+"☆".repeat(5-r.stars)+'</span></small><small class="customer-rating-meta">'+e(meta)+'</small>';
}
function customerRatingHelp(){
 return '<details class="customer-rating-help"><summary>星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}
function supplierRowActions(supplier,used){
 const action=supplier.inactive_at?"restore":used?"disable":"";
 return (action?btn(action==="restore"?"恢复使用":"停用","supplier-state:"+action+":"+supplier.id):"")
  +btn("删除","supplier-state:delete:"+supplier.id,used?"secondary":"danger");
}
function orderedSuppliers(rows){
 const rank=s=>Number.isSafeInteger(s.display_order)&&s.display_order>=0?s.display_order:Number.MAX_SAFE_INTEGER;
 return rows.slice().sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,"zh-CN"));
}
function saveSupplierOrder(data,ids){
 const rows=new Map(data.suppliers.map(s=>[String(s.id),s]));
 if(ids.length!==rows.size||new Set(ids).size!==rows.size||ids.some(id=>!rows.has(id)))throw Error("供货商名单已更新，请关闭后重新排序。");
 ids.forEach((id,i)=>{rows.get(id).display_order=i;});
}
function showSupplierOrder(){
 const rows=orderedSuppliers(d.suppliers),ids=rows.map(s=>String(s.id));
 if(ids.length<2){appAlert("至少需要两家供货商才能排序。");return}
 dlg.innerHTML='<div class="row"><h2>供货商排序</h2>'+btn("关闭","close")+'</div><p>拖动左侧把手，或点上下箭头。保存后，进货和销售会同步更新。</p><div class="supplier-order-list" data-supplier-order-list></div><p class="meta" data-supplier-order-status role="status"></p><button type="button" data-supplier-order-save>保存顺序</button>';
 const list=dlg.querySelector("[data-supplier-order-list]"),status=dlg.querySelector("[data-supplier-order-status]"),save=dlg.querySelector("[data-supplier-order-save]"),close=dlg.querySelector('[data-action="close"]');
 list.innerHTML=rows.map(s=>'<div class="supplier-order-row" data-sort-id="'+e(s.id)+'"><span class="supplier-sort-grip" data-sort-grip aria-hidden="true">⠿</span><span>'+e(s.name)+(s.inactive_at?'（已停用）':'')+'</span><button type="button" class="secondary" data-sort-step="-1" aria-label="上移">↑</button><button type="button" class="secondary" data-sort-step="1" aria-label="下移">↓</button></div>').join("");
 function boundaries(){[...list.children].forEach((row,i)=>{row.querySelector('[data-sort-step="-1"]').disabled=i===0;row.querySelector('[data-sort-step="1"]').disabled=i===ids.length-1;});}
 let drag=null;
 list.onclick=ev=>{
  const button=ev.target.closest("[data-sort-step]");if(!button||save.disabled)return;
  const row=button.closest("[data-sort-id]"),adjacent=Number(button.dataset.sortStep)<0?row.previousElementSibling:row.nextElementSibling;
  if(!adjacent)return;
  if(adjacent===row.previousElementSibling)list.insertBefore(row,adjacent);else list.insertBefore(adjacent,row);
  boundaries();(button.disabled?row.querySelector("button:not([disabled])"):button)?.focus();
 };
 list.onpointerdown=ev=>{
  if(save.disabled||drag||ev.button!==0||!ev.target.closest("[data-sort-grip]"))return;
  ev.preventDefault();drag={row:ev.target.closest("[data-sort-id]"),id:ev.pointerId,y:ev.clientY};
  list.setPointerCapture(ev.pointerId);drag.row.classList.add("sorting");
 };
 list.onpointermove=ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  drag.y=ev.clientY;
  const hover=document.elementFromPoint(ev.clientX,ev.clientY)?.closest("[data-sort-id]");
  if(!hover||hover===drag.row||hover.parentNode!==list)return;
  const rect=hover.getBoundingClientRect();
  list.insertBefore(drag.row,ev.clientY<rect.top+rect.height/2?hover:hover.nextElementSibling);
 };
 const timer=setInterval(()=>{
  if(!dlg.open||!list.isConnected){clearInterval(timer);return}
  if(!drag)return;
  const rect=list.getBoundingClientRect();
  if(drag.y<rect.top+22)list.scrollTop-=10;else if(drag.y>rect.bottom-22)list.scrollTop+=10;
 },35);
 list.onpointerup=list.onpointercancel=list.onlostpointercapture=ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  drag.row.classList.remove("sorting");drag=null;boundaries();
 };
 save.onclick=async()=>{
  if(drag||save.disabled)return;
  const next=[...list.children].map(row=>row.dataset.sortId);
  if(next.every((id,i)=>id===ids[i])){dlg.close();return}
  save.disabled=close.disabled=true;
  try{
   status.textContent="正在保存…";
   if(await act(()=>saveSupplierOrder(d,next),m=>{status.textContent=m;},null,false)){dlg.close();render();}
  }catch(err){status.textContent=err.message;}finally{save.disabled=close.disabled=false;}
 };
 boundaries();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function partiesPage(table){
 const customer=table==="customers",label2=customer?"客户":"供货商",ratings=customer?buildCustomerRatings(d):null;
 root.innerHTML=head(label2+"管理",(customer?"":'<button type="button" class="secondary" data-open-supplier-order>排序</button>')+btn("新增"+label2,"partynew:"+table,""))+'<div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers",customer?"":"secondary")+btn("供货商管理","suppliers",customer?"secondary":"")+'</div><div class="panel record-filters"><label>搜索'+label2+'<input id="partySearch" placeholder="'+(customer?"名称、联系人、电话、地址或微信":"名称、联系人、电话或地址")+'"></label>'+'<label>状态<select id="'+(customer?"customerListFilter":"supplierListFilter")+'"><option value="all">全部</option><option value="active">正常</option><option value="inactive">已停用</option></select></label>'+(customer?'<div id="customerRegionFilters" class="customer-region-filters"></div>':'')+'</div><div id="partyList"></div>';
 if(!customer)root.querySelector("[data-open-supplier-order]").onclick=showSupplierOrder;
 if(customer)root.querySelector(".record-filters").insertAdjacentHTML("beforeend",customerRatingHelp());
 const search=document.getElementById("partySearch"),state=document.getElementById(customer?"customerListFilter":"supplierListFilter"),list=document.getElementById("partyList");
 if(state)state.value=customer?customerListFilter:supplierListFilter;
 let page=partyPageState[table]||0;const pageSize=50;
 const regionSelection=customer?wireCustomerRegionFilters(document.getElementById("customerRegionFilters"),d.customers,()=>{page=0;draw()}):{};
 const draw=()=>{
  const key=search.value.trim().toLowerCase(),phoneKey=key.replace(/[\s()+\-]/g,""),byPhone=/^[0-9]{2,}$/.test(phoneKey),linked=customer?new Set(d.sales.map(o=>o.customer_id)):supplierReferences(d),listFilter=customer?customerListFilter:supplierListFilter;
  const rows=(customer?d[table]:orderedSuppliers(d[table])).filter(c=>(!customer||customerRegionMatches(c,regionSelection))&&(listFilter==="all"||(listFilter==="inactive"?!!c.inactive_at:!c.inactive_at))&&([c.name,c.contact,c.phone,c.recipient,c.delivery_address,c.address,c.notes,...(customer?[c.wechat_id,c.wechat_nickname]:[])].join(" ").toLowerCase().includes(key)||(customer&&byPhone&&(c.phone||"").replace(/[^0-9]/g,"").includes(phoneKey))));
  if(customer)rows.sort((a,b)=>(ratings.get(b.id)?.stars||0)-(ratings.get(a.id)?.stars||0)||a.name.localeCompare(b.name,"zh-CN"));
  const ordered=businessListSorted(table,rows,{name:c=>c.name,contact:c=>c.contact||c.recipient||c.phone,address:c=>customer?c.delivery_address:c.address}),pageCount=Math.max(1,Math.ceil(ordered.length/pageSize));page=Math.min(page,pageCount-1);partyPageState[table]=page;
 const visible=ordered.slice(page*pageSize,(page+1)*pageSize),pager=pageCount>1?'<div class="row" style="justify-content:space-between;gap:6px;margin:8px 0"><button type="button" class="secondary" data-party-page="prev" '+(page===0?"disabled":"")+'>上一页</button><span class="meta">第 '+(page+1)+' / '+pageCount+' 页</span><button type="button" class="secondary" data-party-page="next" '+(page+1>=pageCount?"disabled":"")+'>下一页</button></div>':"";
  list.innerHTML='<div class="record-count">共 '+rows.length+" 条</div>"+pager+(rows.length?'<div class="record-list"><table><thead><tr>'+businessListHead(table,"name","名称")+businessListHead(table,"contact","联系人/电话")+businessListHead(table,"address","地址")+'<th>操作</th></tr></thead><tbody>'+visible.map(c=>{
   const used=linked?.has(c.id),action=c.inactive_at?"restore":used?"disable":"delete",actionLabel=action==="restore"?"恢复使用":action==="disable"?"停用":"删除";
   const actions=customer?btn(actionLabel,"customer-state:"+action+":"+c.id,action==="delete"?"danger":"secondary"):supplierRowActions(c,used);
   return '<tr><td><b>'+e(c.name)+'</b>'+(c.inactive_at?'<small>已停用</small>':'')+(customer?customerRatingBadge(ratings.get(c.id)):"")+'</td><td>'+e(c.contact||c.recipient||"—")+'<small>'+phoneDialDisplay(c.phone)+'</small>'+(customer?customerWechatDisplay(c):"")+'</td><td>'+e((customer?c.delivery_address:c.address)||"未填写")+'</td><td>'+(customer?btn("交易记录","customer-transactions:"+c.id):"")+btn("编辑","partyedit:"+table+":"+c.id)+actions+'</td></tr>';
  }).join("")+'</tbody></table></div>'+pager:'<div class="empty">暂无匹配资料</div>');
 wireBusinessListSort(list,table,()=>{page=0;draw()}); // 客户、供货商各自记住所选列。
 };
 if(customer)list.addEventListener("click",ev=>{const button=ev.target.closest("[data-copy-customer-wechat]");if(button)copyCustomerWechat(button);});
 list.addEventListener("click",ev=>{const button=ev.target.closest("[data-party-page]");if(!button||button.disabled)return;ev.stopPropagation();page=Math.max(0,page+(button.dataset.partyPage==="next"?1:-1));draw();});
 search.oninput=()=>{page=0;draw()};if(state)state.onchange=()=>{if(customer)customerListFilter=state.value;else supplierListFilter=state.value;page=0;draw()};draw();
}
function customerStateDialog(action,id){
 if(saving||!["delete","disable","restore"].includes(action))return;
 const customer=get(d,"customers",id),label2=action==="delete"?"删除":action==="disable"?"停用":"恢复使用";
 const pending=action==="disable"&&d.sales.some(s=>s.customer_id===id&&s.status==="待发货");
 const warning=action==="delete"?"此客户没有销售单。删除后，这条客户资料不能恢复。":action==="disable"?(pending?"这个客户还有未发货订单，请先发货或取消该订单，再停用客户。":"停用后不能再为这个客户开新单。历史销售、发货、退货和对账仍可查看。"):"恢复后，可以再次为这个客户开单。";
 dlg.innerHTML='<div class="row"><h2>'+label2+'客户</h2>'+btn("关闭","close")+'</div><p><strong>'+e(customer.name)+'</strong></p><p>'+e(warning)+'</p>'+(pending?'':('<button type="button" data-customer-confirm class="'+(action==="delete"?"danger":"")+'">'+label2+'</button>'))+'<p role="status" class="meta" data-customer-status hidden></p>';
 const button=dlg.querySelector("[data-customer-confirm]"),message=dlg.querySelector("[data-customer-status]");
 if(button)button.onclick=async()=>{if(saving||button.disabled)return;const close=dlg.querySelector('[data-action="close"]'),report=m=>{message.hidden=false;message.textContent=m};button.disabled=close.disabled=true;report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(err){}if(!button.isConnected||!dlg.open)return;if(await act(()=>customerStateChange(d,id,action),report))dlg.close()}catch(err){report(err.message)}finally{button.disabled=close.disabled=false}};
 dlg.open||dlg.showModal();
}
function supplierStateDialog(action,id){
 if(saving||!["delete","disable","restore"].includes(action))return;
 const supplier=get(d,"suppliers",id),blocked=action==="delete"&&supplierReferences(d).has(id);
 const title=action==="delete"?"删除供货商":action==="disable"?"停用供货商":"恢复供货商";
 const buttonText=action==="delete"?"删除":action==="disable"?"停用":"恢复使用";
 const warning=action==="delete"?(blocked?"这家供货商已有采购单，不能删除。请使用「停用」保留历史单据。":"此供货商没有历史采购单。删除后，这条资料不能恢复。"):action==="disable"?"停用后不能再向此供货商新开采购单。已有库存可照常销售，历史单据和对账记录仍可查看。":"恢复后，进货时可以再次选择这个供货商。";
 dlg.innerHTML='<div class="row"><h2>'+title+'</h2>'+btn("关闭","close")+'</div><p><strong>'+e(supplier.name)+'</strong></p><p>'+e(warning)+'</p>'+(blocked?'':('<button type="button" data-supplier-confirm class="'+(action==="delete"?"danger":"")+'">'+buttonText+'</button>'))+'<p role="status" class="meta" data-supplier-status hidden></p>';
 const button=dlg.querySelector("[data-supplier-confirm]"),message=dlg.querySelector("[data-supplier-status]");
 if(button)button.onclick=async()=>{if(saving||button.disabled)return;const close=dlg.querySelector('[data-action="close"]'),report=m=>{message.hidden=false;message.textContent=m};button.disabled=close.disabled=true;report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(err){}if(!button.isConnected||!dlg.open)return;if(await act(()=>supplierStateChange(d,id,action),report))dlg.close()}catch(err){report(err.message)}finally{button.disabled=close.disabled=false}};
 dlg.open||dlg.showModal();
}
function partyEditor(table,id){const c=id?get(d,table,id):{},customer=table==="customers",label2=customer?"客户":"供货商";dlg.innerHTML='<div class="row"><h2>'+(id?"编辑":"新增")+label2+"</h2>"+btn("关闭","close")+'</div><form id="partyForm">'+field("name",label2+"名称","text",'required maxlength="120" value="'+e(c.name||"")+'"')+field("contact","联系人","text",'maxlength="120" value="'+e(c.contact||"")+'"')+(customer?field("recipient","收货人","text",'maxlength="120" value="'+e(c.recipient||"")+'"'):"")+phoneField("电话",c.phone)+(customer?customerWechatFields(c)+customerRegionEditor(c):"")+'<label>地址<textarea name="'+(customer?"delivery_address":"address")+'" maxlength="500" rows="3">'+e((customer?c.delivery_address:c.address)||"")+'</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">'+e(c.notes||"")+'</textarea></label><button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),message=f.querySelector("[data-save-status]"),close=dlg.querySelector('[data-action="close"]'),report=value=>{message.hidden=!1,message.textContent=value};f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const v={};for(const key of["name","contact","recipient","phone","address","delivery_address","notes",...customerRegionKeys,...customerWechatKeys]){const input=f.elements.namedItem(key);input&&(v[key]=input.value)}button.disabled=!0,close.disabled=!0,button.textContent="保存中…",report("正在保存到数据库…");try{await act(()=>saveParty(d,table,id,v),report)&&(dlg.close(),document.getElementById("cloudStatus").textContent=label2+"已保存到数据库")}catch(err){report("保存状态未确认，请先核对列表再试。")}finally{button.disabled=!1,close.disabled=!1,button.textContent="保存"}},dlg.open||dlg.showModal()}
function confirmWarehouseSent(data,id){return atomic(data,x=>{const sale=get(x,"sales",id);check(sale.status==="待发货"&&sale.warehouse_notified_at,"订单已发货、取消或未加入队列");if(sale.wechat_sent_at)return id;const recordedAt=stamp(),events=x.notification_outbox.filter(n=>n.sale_id===id&&n.event_type==="warehouse_request");for(const n of events){if(n.status==="pending"){n.status="sent_manual";n.sent_at=recordedAt;n.delivery_method="manual_wechat_confirmation"}}sale.wechat_sent_at=recordedAt;return id})}
function warehousePickingAmountEnabled(data){
 const shop=data?.shops?.[0]; // 与已存在的店铺设置选取方式一致。
 if(mode!=="demo"||!shop)return false; // 库房、未登录和临时预览一律不读金额，正式入口不变。
 if(!Object.prototype.hasOwnProperty.call(shop,"warehouse_picking_amounts"))return true; // 现有店铺未配置时按店主确认的默认值。
 return shop.warehouse_picking_amounts===true; // 显式关闭或异常值保持脱敏。
}
function warehousePickingMoneyRows(data,id,enabled){
 if(!enabled||!warehousePickingAmountEnabled(data))return [["销售金额","***"],["累计实收","***"],["大写","***"]]; // 分享数据本身不含真实金额。
 let total="待核对",actual="未登记",words="—"; // 缺数据时不把未登记误印为零元。
 try{
  const slip=receiptData(data,"sale",id); // 与销售热敏单使用同一份原单。
  const lines=slip?.lines; // 明细异常时不生成错误的销售合计。
  if(lines?.length&&lines.every(item=>Number.isSafeInteger(item.qty)&&item.qty>0&&item.price!=null&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price)))){
   const gross=lines.reduce((sum,item)=>sum+item.qty*cents(item.price),0); // 先用整数分计算。
   if(Number.isSafeInteger(gross))total=(gross/100).toFixed(2)+" 元"; // 合计值精确到分。
  }
  const paid=salesThermalReceived(data,id); // 沿用已入账、未冲销、非退款的累计实收。
  if(Number.isSafeInteger(paid)){
   actual=(paid/100).toFixed(2)+" 元"; // 实收与销售合计是独立的数据。
   words=salesThermalMoneyWords(paid)||"—"; // 大写只从实际收款生成。
  }else if(paid!==null)actual="待核对"; // 异常流水不印凭证金额。
 }catch(err){actual="待核对";} // 历史原单异常仍能输出配货内容。
 return [["销售金额",total],["累计实收",actual],["大写",words]]; // 不输出单价、成本或毛利。
}
function openWarehousePickingAmountSettings(goBack){
 if(mode!=="demo"||saving||!d?.shops?.[0])return; // 库房即使直接调用也进不了设置。
 dlg.oncancel=event=>{if(event.target!==dlg)return;if(typeof goBack==="function"){event.preventDefault();if(!saving)goBack();}};
 const shop=d.shops[0],baseline=shop.warehouse_picking_amounts; // 检查保存前是否收到新的设置。
 dlg.innerHTML='<div class="ios-management"><div class="ios-settings-head"><h2>微信配货单设置</h2>'+(typeof goBack==="function"?'<button id="closePickingSettings" type="button" class="secondary">关闭（返回账票管理）</button>':btn("关闭","close"))+'</div><div class="ios-settings-card"><label class="ios-settings-row">'+managementIcon("money")+'<span class="ios-settings-label">显示实际金额</span><input type="checkbox" role="switch" class="ios-money-toggle" id="warehousePickingAmountsEnabled"'+(warehousePickingAmountEnabled(d)?" checked":"")+'></label></div><p class="notice">开启后，新生成的微信配货图片和复制文字会显示销售金额、累计实收及大写，收到转发的人都能看到。关闭后，这三项均显示 ***。库房账号的系统权限不变。</p><div class="actions"><button type="button" id="saveWarehousePickingAmounts">保存设置</button></div><p id="warehousePickingAmountsStatus" role="status" hidden></p></div>'; // 把信息披露范围在保存前说清。
 const close=dlg.querySelector("#closePickingSettings");if(close)close.onclick=()=>{if(!saving)goBack();};
 const toggle=dlg.querySelector("#warehousePickingAmountsEnabled"),save=dlg.querySelector("#saveWarehousePickingAmounts"),status=dlg.querySelector("#warehousePickingAmountsStatus"); // 保存时只读取此弹窗的显式值。
 /** @param {string} message 设置保存进度；@returns {void} 仅更新当前窗。 */
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=message;}}; // 已关闭时不重开弹窗。
 save.onclick=async()=>{
  if(mode!=="demo"||saving||save.disabled)return; // 与现有测试店主设置权限及双击保护一致。
  const next=toggle.checked; // 用布尔值保存，显式关闭不会恢复默认开。
  save.disabled=toggle.disabled=true; // 直到云端确认，不给重复提交。
  try{
   const ok=await act(()=>atomic(d,data=>{
    const current=data.shops[0]; // 只改当前店铺一项配置，不改订单与库房角色数据。
    check(current?.id===shop.id&&current.warehouse_picking_amounts===baseline,"配货单设置已被更新，请重新打开。"); // 避免覆盖其他设备的更新。
    current.warehouse_picking_amounts=next; // 使用现有账套保存；不加表列。
   }),report,()=>{},false);
   if(ok&&save.isConnected){
    save.onclick=null; // 此窗持有旧设置，成功后重开以取得新版本。
    report(next?"已开启。新生成的配货单会显示金额。":"已关闭。新生成的配货单金额显示 ***。");
   }
  }finally{if(save.isConnected&&save.onclick){save.disabled=toggle.disabled=false;}} // 失败可保留当前值并重试。
 };
 if(!dlg.open)dlg.showModal(); // 从管理弹窗内打开时不重复调用 showModal。
 dlg.scrollTop=0; // 从隐私提示处开始。
}
function warehousePickingPaperData(data,id){
 const sale=get(data,"sales",id),customer=get(data,"customers",sale.customer_id); // 用订单实际收货资料及客户名称。
 const supplierForLot=lotSupplierLookup(data), suppliers=new Map(data.suppliers.map(s=>[s.id,s.name])); // 供货来源与原配货单保持一致。
 const groups=new Map(); // 同一规格但不同货品状态或供货来源不混发。
 for(const line of data.sale_lines){
  if(line.sale_id!==id)continue; // 不把其他订单明细带到这张单。
  const supplier=supplierForLot(line.lot_id),key=JSON.stringify([line.variant_id,line.condition,supplier,supplier?"":line.lot_id]); // 供应商未知时保留批次边界。
  if(!groups.has(key)){
   const variant=get(data,"variants",line.variant_id),product=get(data,"products",variant.product_id); // 型号、颜色、尺码独立取值。
   groups.set(key,{model:product.sku,name:product.name,color:variant.color,size:variant.size,condition:line.condition,supplier:suppliers.get(supplier),qty:0}); // 不向分享层传入金额、用户或账套凭证。
  }
  groups.get(key).qty+=line.qty; // 同组汇总双数。
 }
 const items=[...groups.values()]; // 保持销售明细原有排列顺序。
 const date=sale.created_at?fdate(sale.created_at):"",number=orderNumber(sale); // 出库尚未发生，章内日期使用单据原开单日期。
 const time=date?new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date(sale.created_at)):""; // 与开单日期使用同一业务时区。
 const fields=[["单号",number],["开单时间",time||"未记录"],["开单日期",date||"未记录"],["状态","待发货（非出库凭证）"],["客户",customer.name],["收货人",sale.recipient||customer.name],["电话",sale.phone||"未填写"],["地址",sale.delivery_address||"未填写"]]; // 收货电话保留卖家分享所需的既有信息。
 const amountsVisible=warehousePickingAmountEnabled(data); // 复制和图片共享同一份受控数据。
 const moneyRows=warehousePickingMoneyRows(data,id,amountsVisible); // 未获准时只生成星号。
 return {number,date,fields,items,amountsVisible,moneyRows,total:items.reduce((sum,item)=>sum+item.qty,0)}; // 页脚显示整单合计而不是页内数量。
}
