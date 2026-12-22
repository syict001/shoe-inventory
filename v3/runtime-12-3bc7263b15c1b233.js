"use strict";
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
function formalSupplierOrderPaper(){return {version:0,receiptFooter:"",sealText:"",styles:{},paperLayout:2,kind:"supplier_order",environment:"formal",shopName:"鞋业订货",noSeal:true};}
function supplierOrderPaperSnapshot(data,layout){
 if(!layout)return null;
 if(layout.environment==="formal")return formalSupplierOrderPaper();
 const active=data.shops[0]?.test_paper_settings;
 return layout.paper.freezePaperAppearance(active,"supplier_order",layout.version);
}
function pendingPurchaseSupplier(data,current,draft,intake){
 const name=word(draft.supplier);
 if(current?.supplier_id){
  const supplier=supplierPurchaseParty(data,name,current.supplier_id);
  // Old and current names are aliases for the bound ID, even after name reuse.
  if(name===current.supplier||name===supplier.name)return {...draft,supplier:current.supplier,supplierId:supplier.id};
  check(!intake,"供货商已修改，请先保存修改，再确认入库。");
  const replacement=supplierPurchaseParty(data,name);
  return {...draft,supplier:name,supplierId:replacement?.id??null};
 }
 const supplier=supplierPurchaseParty(data,name);
 if(intake&&current){
  check(Object.hasOwn(current,"supplier_id"),"旧订货单未绑定供货商，请核对后先保存修改，再确认入库。");
  check(name===current.supplier&&!supplier,"供货商档案已变化，请核对后先保存修改，再确认入库。");
 }
 return {...draft,supplier:name,supplierId:supplier?.id??null};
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
  draft=pendingPurchaseSupplier(x,current,draft,intake);
  if(intake){
   const newId=purchaseWithExtras(x,draft,photo,id),p=get(x,"purchases",newId);
   if(current){p.pending_doc_no=current.doc_no;p.ordered_at=current.created_at;if(current.delivery)p.supplier_delivery=appCloneData(current.delivery);} // 保存到货单上的原订货收货资料，不改客户档案。
   p.pending_purchase_id=id;
   if(current?.supplier_changes)p.supplier_changes=appCloneData(current.supplier_changes);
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
  const record={id,doc_no,created_at:current?.created_at||time,updated_at:appRandomUUID(),supplier:draft.supplier,supplier_id:draft.supplierId,paid:draft.paid,auto_paid:draft.autoPaid===true,...(draft.cashState?{cash_state:draft.cashState,occurred_on:draft.occurredOn}:{}),memo:draft.memo,method:draft.method,arrival:draft.arrival??current?.arrival??"",supplier_note:draft.supplierNote??current?.supplier_note??"",delivery:draft.delivery||current?.delivery||{},groups:appCloneData(groups),photo};
  if(current?.supplier_changes)record.supplier_changes=appCloneData(current.supplier_changes);
  if(current&&(current.supplier_id!==record.supplier_id||current.supplier!==record.supplier))record.supplier_changes=[...(record.supplier_changes||[]),{from_id:current.supplier_id??null,from_name:current.supplier,to_id:record.supplier_id,to_name:record.supplier,changed_at:time}];
  if(current?.paper_snapshot)record.paper_snapshot=appCloneData(current.paper_snapshot);
  else if(!current&&layout)record.paper_snapshot=supplierOrderPaperSnapshot(x,layout);
  x.shops[0].purchase_drafts=[...saved.filter(r=>r.id!==id),record];
  return id;
 });
}
async function openPurchaseConfirm(form,draft,groups,photo){
 if(!["cloud","demo","preview","local"].includes(mode)||dlg.open||saving||!form.isConnected)return;
 draft={...draft,arrival:form.elements.supplierArrival?.value,supplierNote:form.elements.supplierNote?.value,delivery:form.dataset.purchaseStage==="order"?newSupplierOrderDelivery(d,form.elements.supplierReceivingChoice?.value):undefined,workDraft:form.supplierWorkDraft}; // 新订货抄一份店铺默认，到货时保留原收货资料。
 const base=form.pendingPurchase,id=base?.id||appRandomUUID(),copy=appCloneData(d),sampleId=purchaseWithExtras(copy,pendingPurchaseSupplier(copy,purchaseDrafts(copy).find(p=>p.id===id),draft,false),photo,id);
 const ordering=form.dataset.purchaseStage==="order"; // 预览必须符合当前环节，不能借用入库收据样式。
 check(ordering||base,"请从待入库列表选择已到货的订货单。"); // 禁止直接从新订货进入入库确认。
 const paper=ordering&&mode==="demo"&&!base?await import("./fixed-paper-settings.js?v=order3"):null;
 const version=paper?paper.paperTemplate(d.shops[0]?.test_paper_settings,"supplier_order").version:0;
 const layout=paper?{paper,version}:ordering&&mode!=="demo"?{environment:"formal"}:null;
 const paper_snapshot=base?.paper_snapshot??supplierOrderPaperSnapshot(d,layout);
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
function purchaseSupplierHistoryRows(data,id){
 const totals=new Map();
 for(const line of data.purchase_lines){
  const tally=totals.get(line.purchase_id)||{qty:0,cost:0};
  tally.qty+=Number(line.qty)||0;tally.cost+=Math.round(Number(line.unit_cost)*100)*(Number(line.qty)||0);
  totals.set(line.purchase_id,tally);
 }
 return data.purchases.filter(p=>p.supplier_id===id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
  .map(p=>({p,...(totals.get(p.id)||{qty:0,cost:0})}));
}
function showPurchaseSupplierHistory(supplier){
 const rows=purchaseSupplierHistoryRows(d,supplier.id);
 dlg.innerHTML='<div class="row"><h2>交易记录</h2>'+btn("关闭","close")+'</div><p><b>'+e(supplier.name)+'</b></p><div data-purchase-history></div>';
 const host=dlg.querySelector("[data-purchase-history]"),limit=10;let page=0;
 function draw(){
  const pages=Math.max(1,Math.ceil(rows.length/limit));
  host.innerHTML=(rows.length?rows.slice(page*limit,(page+1)*limit).map(({p,qty,cost})=>
   '<div class="record"><b>'+e(orderNumber(p))+'</b><p class="meta">'+e(recordDateKey(p.created_at))+
   ' · '+e(qty)+' 双 · '+e(fmt(cost/100))+'</p>'+btn("进货详情","detail:purchase:"+p.id)+'</div>').join(""):
   '<p class="empty">这家供货商还没有已入库记录。</p>')+
   (pages>1?'<div class="row record-paging"><button data-history-prev '+(page===0?'disabled':'')+'>上一页</button><small>'+(page+1)+' / '+pages+
    '</small><button data-history-next '+(page===pages-1?'disabled':'')+'>下一页</button></div>':'');
  const prev=host.querySelector("[data-history-prev]"),next=host.querySelector("[data-history-next]");
  if(prev)prev.onclick=()=>{page--;draw();};if(next)next.onclick=()=>{page++;draw();};
 }
 draw();dlg.open||dlg.showModal();dlg.scrollTop=0;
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
 row.querySelector(".fields").after(cost,prices,details);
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
function partyEditor(table,id){const c=id?get(d,table,id):{},customer=table==="customers",label2=customer?"客户":"供货商",expectedParty=id?partyEditToken(table,c):null;dlg.innerHTML='<div class="row"><h2>'+(id?"编辑":"新增")+label2+"</h2>"+btn("关闭","close")+'</div><form id="partyForm">'+field("name",label2+"名称","text",'required maxlength="120" value="'+e(c.name||"")+'"')+field("contact","联系人","text",'maxlength="120" value="'+e(c.contact||"")+'"')+(customer?field("recipient","收货人","text",'maxlength="120" value="'+e(c.recipient||"")+'"'):"")+phoneField("电话",c.phone)+(customer?customerWechatFields(c)+customerRegionEditor(c):"")+'<label>地址<textarea name="'+(customer?"delivery_address":"address")+'" maxlength="500" rows="3">'+e((customer?c.delivery_address:c.address)||"")+'</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">'+e(c.notes||"")+'</textarea></label><button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),message=f.querySelector("[data-save-status]"),close=dlg.querySelector('[data-action="close"]'),report=value=>{message.hidden=!1,message.textContent=value};f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const v={};for(const key of["name","contact","recipient","phone","address","delivery_address","notes",...customerRegionKeys,...customerWechatKeys]){const input=f.elements.namedItem(key);input&&(v[key]=input.value)}button.disabled=!0,close.disabled=!0,button.textContent="保存中…",report("正在保存到数据库…");try{await act(()=>saveParty(d,table,id,v,expectedParty),report)&&(dlg.close(),document.getElementById("cloudStatus").textContent=label2+"已保存到数据库")}catch(err){report("保存状态未确认，请先核对列表再试。")}finally{button.disabled=!1,close.disabled=!1,button.textContent="保存"}},dlg.open||dlg.showModal()}
function editDelivery(kind,id){const a=get(d,kind==="customer"?"customers":"sales",id),c=kind==="customer"?a:get(d,"customers",a.customer_id),info=kind==="customer"||a.delivery_address?a:c;dlg.innerHTML='<div class="row"><h2>'+e(c.name)+" · 收货资料</h2>"+btn("关闭","close")+'</div><form id="deliveryForm">'+deliveryFields(info)+'<button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),save=f.querySelector("[type=submit]"),close=dlg.querySelector("[data-action=close]"),message=f.querySelector("[data-save-status]");f.onsubmit=async ev=>{if(ev.preventDefault(),save.disabled)return;const v={recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked},report=text=>{message.hidden=!1,message.textContent=text};save.disabled=!0,close.disabled=!0;try{await act(()=>kind==="customer"?saveCustomer(d,id,v):setDelivery(d,id,v),report,()=>dlg.close())}finally{save.disabled=!1,close.disabled=!1}},dlg.open||dlg.showModal()}
function confirmWarehouseSent(data,id){return atomic(data,x=>{const sale=get(x,"sales",id);check(sale.status==="待发货"&&sale.warehouse_notified_at,"订单已发货、取消或未加入队列");if(sale.wechat_sent_at)return id;const recordedAt=stamp(),events=x.notification_outbox.filter(n=>n.sale_id===id&&n.event_type==="warehouse_request");for(const n of events){if(n.status==="pending"){n.status="sent_manual";n.sent_at=recordedAt;n.delivery_method="manual_wechat_confirmation"}}sale.wechat_sent_at=recordedAt;return id})}
function warehouseReminder(id){
 const sale2=get(d,"sales",id);if(sale2.status!=="待发货"||!sale2.warehouse_notified_at||!sale2.delivery_address)return;
 const text=shipmentText(d,id);let images=[];try{images=renderPickingImages(text,orderNumber(sale2))}catch(err){}
 const files=images.map(pickingImageFile);
 const sent=sale2.wechat_sent_at;
 dlg.innerHTML='<div class="row"><h2>微信发送配货单</h2>'+btn("关闭","close")+'</div><div class="notice" id="pickingSentState">'+(sent?'已手动确认发送 · '+e(dt(sent)):'已加入库房队列 · 微信尚未确认发送')+'</div><div class="actions picking-primary"><button type="button" id="pickingShareImage">分享到微信（图片）</button><button type="button" class="secondary" id="pickingCopy">复制配货单</button></div><p class="meta">微信分享失败时：长按下方配货单图片保存，然后在微信群从相册发送；也可复制文字到群里粘贴。</p><p id="pickingStatus" role="status" aria-live="polite" class="notice" hidden></p><div id="pickingImages"></div><details class="purchase-detail-more"><summary>配货单文字</summary><textarea class="picking-preview" id="pickingPreview" readonly rows="9" spellcheck="false"></textarea></details><div class="actions"><button type="button" id="pickingSent" '+(sent?'disabled':'')+'>'+(sent?'已确认发送':'我已发送到微信群')+'</button></div><p id="pickingSentFeedback" role="status" class="meta" hidden></p><p class="meta">只有你确认已发到微信群后，系统才登记通知已发送。分享菜单返回不代表微信送达。</p>';
 const preview=dlg.querySelector("#pickingPreview"),copy=dlg.querySelector("#pickingCopy"),share=dlg.querySelector("#pickingShareImage"),status=dlg.querySelector("#pickingStatus"),host=dlg.querySelector("#pickingImages"),sentButton=dlg.querySelector("#pickingSent");preview.value=text;
 const report=message=>{status.hidden=false;status.textContent=message};
 function selectText(){preview.closest("details").open=true;preview.focus({preventScroll:true});preview.select();try{preview.setSelectionRange(0,text.length)}catch(err){}}
 copy.onclick=async()=>{copy.disabled=true;try{selectText();let copied=false;try{copied=typeof document.execCommand==="function"&&document.execCommand("copy")}catch(err){}if(!copied&&typeof navigator.clipboard?.writeText==="function"){try{await navigator.clipboard.writeText(text);copied=true}catch(err){}}report(copied?"配货单已复制。请切换到微信，打开库房群，粘贴并发送。":"已选中配货单文字，请长按复制，再到微信粘贴。")}finally{copy.disabled=false}};
 function shareOne(index,button){const file=files[index];if(!canSharePickingFile(file)){report("当前浏览器不支持直接分享图片。请长按下方图片保存，再打开微信从相册发送。");host.scrollIntoView({block:"nearest"});return}
 button.disabled=true;try{navigator.share({files:[file]}).then(()=>report("已返回分享菜单。请在微信确认消息已发出，再点「我已发送到微信群」。"),()=>{report("微信没有完成图片分享。不要重复转发，先确认群内是否收到；未收到请长按图片保存，从微信相册发送。");host.scrollIntoView({block:"nearest"})}).finally(()=>{if(button.isConnected)button.disabled=false})}catch(err){button.disabled=false;report("无法打开图片分享，请长按图片保存后从微信相册发送。")}}
 share.onclick=()=>{if(!images.length){report("图片暂时无法生成，请使用复制配货单。");return}if(images.length>1){report("此配货单有 "+images.length+" 页，请逐张分享或保存全部图片。");host.scrollIntoView({block:"nearest"});return}shareOne(0,share)};
 if(!images.length){share.disabled=true;report("图片暂时无法生成，请复制配货单文字发送。")}
 images.forEach((item,n)=>{const card=document.createElement("section");card.className="picking-image-card";card.innerHTML='<div class="actions"><button class="secondary" type="button">分享'+(images.length>1?'第 '+(n+1)+' 页':'图片')+'</button><a class="picking-download" download>保存到手机</a></div><img class="picking-image" alt="配货单 '+(n+1)+' / '+images.length+'">';const img=card.querySelector("img"),anchor=card.querySelector("a"),button=card.querySelector("button");img.src=item.data;anchor.href=item.data;anchor.download=item.name;anchor.onclick=()=>report("已请求保存图片。如果在微信里，长按图片并选择保存到相册更可靠。");button.onclick=()=>shareOne(n,button);host.appendChild(card)});

 const sentFeedback=dlg.querySelector("#pickingSentFeedback"),sentState=dlg.querySelector("#pickingSentState");
 const close=dlg.querySelector('[data-action="close"]');
 sentButton.onclick=async()=>{
  if(sentButton.disabled||!dlg.open)return;
  const tr=key=>interfaceLanguage.translate(key);
  const feedback=message=>{
   if(!sentFeedback.isConnected)return;
   sentFeedback.hidden=false;sentFeedback.textContent=tr(message);
  };
  sentButton.disabled=true;if(close)close.disabled=true;
  sentButton.textContent=tr("正在保存…");feedback("正在保存…");
  let saved=false;
  try{
   if(syncPending)try{await syncPending}catch(err){}
   if(!sentButton.isConnected||!dlg.open)return;
   saved=await act(()=>confirmWarehouseSent(d,id),feedback,()=>{},true)===true;
   if(!sentButton.isConnected)return;
   if(saved){
    const confirmedAt=get(d,"sales",id).wechat_sent_at;
    sentButton.textContent=tr("已确认发送");
    sentState.textContent=tr("已手动确认发送")+(confirmedAt?" · "+dt(confirmedAt):"");
    feedback("已确认发送");
   }else if(sentFeedback.textContent===tr("正在保存…"))feedback("保存未确认，请稍后重试。");
  }catch(err){feedback(err?.message||"保存未确认，请稍后重试。");}
  finally{
   if(close?.isConnected)close.disabled=false;
   if(sentButton.isConnected&&!saved){sentButton.disabled=false;sentButton.textContent=tr("我已发送到微信群");}
  }
 };

 dlg.open||dlg.showModal();dlg.scrollTop=0
}
function confirmShipment(id){
 if(saving||dlg.open)return;
 const order=get(d,"sales",id);
 if(order.status!=="待发货")return;
 dlg.innerHTML='<div class="row"><h2>确认发货</h2>'+btn("关闭","close")+'</div><p><b>'+e(orderNumber(order))+'</b> · '+e(get(d,"customers",order.customer_id).name)+'</p><p>确认仓库已配货并发出？</p><div class="actions"><button type="button" data-confirm-this-shipment>确认发货</button></div><p class="notice" data-ship-result role="status" tabindex="-1" hidden></p>';
 const go=dlg.querySelector("[data-confirm-this-shipment]"),close=dlg.querySelector('[data-action="close"]'),status=dlg.querySelector("[data-ship-result]");
 const translate=key=>interfaceLanguage.translate(key);
 const report=(message,good=false)=>{status.hidden=false;status.classList.toggle("ship-done",good);status.textContent=message};
 go.onclick=async()=>{
  if(go.disabled||saving||!dlg.open)return;
  go.disabled=close.disabled=true;
  report(translate("正在保存…"));
  if(syncPending)try{await syncPending}catch(err){}
  if(!go.isConnected||!dlg.open)return;
  let shipmentId;
  const ok=await act(()=>{shipmentId=ship(d,id)},message=>report(translate(message)),()=>{},false);
  if(!go.isConnected)return;
  close.disabled=false;
  if(!ok){go.disabled=false;return}
  const shipment=get(d,"shipments",shipmentId),closedLabel=translate("已发货");
  if(typeof shoeConfirmMark==="function")shoeConfirmMark(go,closedLabel);else go.textContent=closedLabel;
  for(const button of root.querySelectorAll("button[data-action]")){
   if(button.dataset.action==="ship:"+id){
    button.disabled=true;button.textContent=closedLabel;
    const badge=button.closest("article,tr")?.querySelector(".status,.record-status");
    if(badge){badge.textContent=closedLabel;badge.classList.remove("pending","record-pending")}
   }else if(button.dataset.action==="wechat:"+id){button.disabled=true}
  }
  const count=root.querySelector(".home-stat[data-action='ship-pending'] strong");
  if(count?.firstChild?.nodeType===3)count.firstChild.data=translate(d.sales.filter(s=>s.status==="待发货").length+" 单");
  report(translate("发货成功")+" · "+orderNumber(shipment),true);
  status.focus({preventScroll:true});
 };
 dlg.showModal();
 dlg.scrollTop=0;
 close.focus({preventScroll:true});
}
function pendingSaleEditor(id){
 const order=get(d,"sales",id);
 if(!canEditPendingSale(d,order)){appAlert("此订单不能直接修改。");return}
 const original=d.sale_lines.filter(l=>l.sale_id===id),expected=pendingSaleEditVersion(d,order);
 const cash=pendingSaleCash(d,id),paid=pendingSaleNetPaid(d,id),source=lotSupplierLookup(d);
 const customers=d.customers.filter(c=>c.id===order.customer_id||!c.inactive_at);
 const customerInput=cash.length?'<p>客户：<strong>'+e(get(d,"customers",order.customer_id).name)+'</strong>（已有收退款记录，不能更换）</p>':'<label>客户<select name="customer_id">'+customers.map(c=>'<option value="'+e(c.id)+'"'+(c.id===order.customer_id?' selected':'')+'>'+e(c.name)+'</option>').join("")+'</select></label>';
 const items=original.map((l,i)=>'<fieldset><legend>'+e(label(d,get(d,"variants",l.variant_id)))+'</legend><p class="meta">'+e(l.condition+(source(l.lot_id)?" · "+get(d,"suppliers",source(l.lot_id)).name:""))+'</p><div class="row">'+field("qty"+i,"双数（0 为移除）","number",'inputmode="numeric" required min="0" max="1000000" step="1" value="'+e(l.qty)+'"')+field("price"+i,"每双售价（元）","number",'inputmode="decimal" required min="0" max="1000000000" step=".01" value="'+e(l.unit_price)+'"')+'</div></fieldset>').join("");
 dlg.innerHTML='<div class="row"><h2>编辑销售单 · '+e(orderNumber(order))+'</h2>'+ (typeof sellerSaleRowActions==="function"?btn("关闭","close"):btn("返回详情","detail:sale:"+id))+'</div><form id="pendingSaleEdit" class="panel">'+(typeof sellerSaleRowActions==="function"?'<p class="meta">客户及收货资料按原单保留；如需更改，请取消后重新开单。</p>':customerInput+field("recipient","收货人","text",'maxlength="120" value="'+e(order.recipient||"")+'"')+phoneField("电话",order.phone)+field("delivery_address","收货地址","text",'maxlength="500" value="'+e(order.delivery_address||"")+'"'))+'<p class="meta">可修改原商品的双数和单价，不能更换商品或供货批次。已收退款不会改动。</p>'+items+'<p data-edit-total aria-live="polite"></p><p class="meta" data-edit-status role="status" hidden></p><button type="submit">保存修改</button></form>';
 const f=dlg.querySelector("form"),save=f.querySelector('[type="submit"]'),status=f.querySelector("[data-edit-status]"),back=dlg.querySelector("[data-action]");
 const getLines=()=>original.map((l,i)=>({id:l.id,qty:f.elements["qty"+i].value,price:f.elements["price"+i].value}));
 const refresh=()=>{const total=getLines().reduce((n,l)=>n+Number(l.qty)*Math.round(Number(l.price)*100),0);f.querySelector("[data-edit-total]").textContent="修改后合计："+fmt(total/100)+" · 已收："+fmt(paid/100)+" · 应收："+fmt(Math.max(0,total-paid)/100)};
 const report=m=>{status.textContent=m;status.hidden=false};
 f.addEventListener("input",refresh);refresh();
 f.addEventListener("submit",async ev=>{
  ev.preventDefault();if(save.disabled)return;
  save.disabled=true;back.disabled=true;status.hidden=true;
  try{await act(()=>editPendingSale(d,id,{expected,customer_id:f.elements.customer_id?.value||order.customer_id,delivery:{recipient:f.elements.recipient?.value??order.recipient,phone:f.elements.phone?.value??order.phone,delivery_address:f.elements.delivery_address?.value??order.delivery_address},lines:getLines()}),report,()=>showDetail("sale",id))}
  finally{save.disabled=false;back.disabled=false}
 });
 dlg.open||dlg.showModal();dlg.scrollTop=0;
}
function shipmentActions(s){if(typeof sellerSaleRowActions==="function")return s.status!=="待发货"?"":s.warehouse_notified_at?btn("确认发货","ship:"+s.id,"")+btn(s.wechat_sent_at?"微信已发 · 再发":"发送配货单","wechat:"+s.id):btn("通知库房","notify:"+s.id,"");return s.status!=="待发货"?"":s.delivery_address?s.warehouse_notified_at?btn("确认发货","ship:"+s.id,"")+btn(s.wechat_sent_at?"微信已发 · 再发":"发送配货单","wechat:"+s.id):btn("通知库房","notify:"+s.id,"")+btn("修改地址","address:"+s.id):btn("填写地址","address:"+s.id)}
function saleCards(arr){return arr.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,"customers",s.customer_id);return card(c.name+" · "+orderNumber(s),saleState(s),ls.reduce((n,l)=>n+l.qty,0)+" 双 · "+fmt(ls.reduce((n,l)=>n+l.qty*l.unit_price,0))+" · "+dt(s.created_at)+" · 收货地址："+(s.delivery_address||"未填写"),btn("详情","detail:sale:"+s.id)+shipmentActions(s))}).join("")||'<div class="empty">暂无订单</div>'}
function shipping(){root.innerHTML=head("发货一览",btn("发货记录","records-shipment"))+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label><label>供货商<select id="shipSupplier">'+saleSupplierOptions()+'</select></label><label style="grid-column:1/-1">查询<input id="shipSearch" placeholder="客户、型号、单号或地址"></label></div><div id="shipList"></div>';const state=document.getElementById("shipFilter"),search=document.getElementById("shipSearch"),supplier=document.getElementById("shipSupplier"),matchesSupplier=shipmentSupplierMatcher(d),host=document.getElementById("shipList");state.value=shipFilterKey;let page=1;const limit=15,draw=()=>{const key=search.value.trim().toLowerCase(),rows=d.sales.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,"customers",s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>label(d,get(d,"variants",l.variant_id))))];return{s,c,sh,names,ls,qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>matchesSupplier(x.ls,supplier.value)&&(state.value==="all"||(state.value==="pending"?x.s.status==="待发货":saleState(x.s)===state.value))&&(x.c.name+" "+orderLookupText(x.s)+" "+(x.sh?orderLookupText(x.sh)+" ":"")+(x.s.delivery_address||"")+" "+x.names.join(" ")).toLowerCase().includes(key)).sort((a,b)=>{var _a,_b;return+(a.s.status==="已发货")-+(b.s.status==="已发货")||(((_a=b.sh)==null?void 0:_a.shipped_at)||b.s.created_at).localeCompare(((_b=a.sh)==null?void 0:_b.shipped_at)||a.s.created_at)}),pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages),host.innerHTML='<div class="record-count">共 '+rows.length+" 单</div>"+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr><th>状态/日期</th><th>客户/收货地址</th><th>双数</th><th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,qty:qty2})=>'<tr><td><small class="record-status '+(s.status==="待发货"?"record-pending":"")+'">'+e(saleState(s))+"</small><small>"+e(recordDateKey((sh==null?void 0:sh.shipped_at)||s.created_at))+"</small></td><td><b>"+e(c.name)+"</b><small>"+e(orderNumber(s))+"</small>"+(sh?"<small>"+e(orderNumber(sh))+"</small>":"")+"<small>"+e(names[0]||"")+(names.length>1?" 等"+names.length+"款规格":"")+"</small><small>"+e(s.delivery_address||"未填写地址")+"</small></td><td>"+qty2+"</td><td>"+btn("详情","detail:"+(sh?"shipment:"+sh.id:"sale:"+s.id))+shipmentActions(s)+"</td></tr>").join("")+"</tbody></table></div>":'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="shipNext" '+(page===pages?"disabled":"")+">下一页</button></div>":"");const prev=document.getElementById("shipPrev"),next=document.getElementById("shipNext");prev&&(prev.onclick=()=>{page--,draw()}),next&&(next.onclick=()=>{page++,draw()})};state.onchange=()=>{shipFilterKey=state.value;rememberScreen();page=1;draw()},search.oninput=()=>{page=1;draw()};if(supplier)supplier.onchange=search.oninput;draw()}
function stockSupplierBadge(names){return names?.size?'<small>供货商：'+e([...names].join("、"))+'</small>':"";}
function stockSupplierNames(data,supplier=""){
 const source=lotSupplierLookup(data),names=new Map(data.suppliers.map(s=>[s.id,s.name])),byVariant=new Map();
 const balances=new Map();
 for(const m of data.inventory_movements)balances.set(m.lot_id,(balances.get(m.lot_id)||0)+m.qty_delta);
 for(const lot of data.inventory_movements){
  if(lot.qty_delta<=0||(balances.get(lot.lot_id)||0)<=0)continue;
  const id=source(lot.lot_id);
  if(!id||supplier&&id!==supplier||!names.has(id))continue;
  if(!byVariant.has(lot.variant_id))byVariant.set(lot.variant_id,new Set());
  byVariant.get(lot.variant_id).add(names.get(id));
 }
 return byVariant;
}
function stock(){const wh=mode==="warehouse",name=v=>wh?warehouseStockLabel(v):label(d,v);root.innerHTML=(typeof compactMainTitle==="function"?compactMainTitle("库存查询"):head("库存查询"))+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=wh?new Map():stockSupplierNames(d,stockQuery.supplier),supplierLabel=v=>wh?(v.by_supplier||[]).map(row=>d.suppliers.find(s=>s.id===row.id)?.name).filter(Boolean).join("、"):[...(supplierNames.get(v.id)||[])].join("、"),rows=businessListSorted("stock",stockBySupplier(d,stockQuery.supplier).filter(v=>stockRowVisible(v)&&stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(name(v)+" "+supplierLabel(v)).toLowerCase().includes(key)),{model:name,physical:v=>v.physical,reserved:v=>v.reserved,available:v=>v.available,discounted:v=>v.discounted}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr>'+businessListHead("stock","model","型号")+businessListHead("stock","physical","实物")+businessListHead("stock","reserved","锁定")+businessListHead("stock","available","可用")+businessListHead("stock","discounted","折价")+'<th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(name(v))+"<small>供货商："+e(supplierLabel(v)||(wh&&!warehouseSnapshot.supplierDataReady?"暂未加载":"未记录"))+"</small>"+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情",(wh?"wh-stock:":"detail:variant:")+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",wireBusinessListSort(document.getElementById("stocklist"),"stock",()=>{page=1;draw()}),document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockViewOptions(!1,()=>{page=1,draw()}),draw()}
function pendingReturnActions(data,r){
 if(r.status!=="待收货审核")return "";
 let draft;try{draft=pendingReturnDraft(data,r.id)}catch{return ""}
 return (draft.lines.length===1?btn("编辑","return-edit:"+r.id):"")+btn("撤回","return-withdraw:"+r.id,"danger");
}
function returnActionLabel(zh,en,ja){return document.documentElement.lang.startsWith("en")?en:document.documentElement.lang.startsWith("ja")?ja:zh}
function returnPage(){if(mode==="warehouse"||mode==="gate")return;const records2=d.returns.slice().reverse().map(r=>{const sale2=get(d,"sales",r.sale_id),client=get(d,"customers",sale2.customer_id),f=returnRefundInfo(d,r.id),qty2=d.return_lines.filter(l=>l.return_id===r.id).reduce((n,l)=>n+l.qty,0);return{r,sale:sale2,client,f,qty:qty2,pending:r.status==="待收货审核"||f.canRecord}}),awaiting=records2.filter(x=>x.pending),done=records2.filter(x=>!x.pending),filters=[["pending","待处理",awaiting],["review","待审核",records2.filter(x=>x.r.status==="待收货审核")],["all","全部",records2],["done","已结束",done]],by=filters.find(x=>x[0]===returnView)||filters[0],size=15,pages=Math.max(1,Math.ceil(by[2].length/size));returnPageNo=Math.min(returnPageNo,pages);const rows=businessListSorted("return-cards",by[2],{date:x=>x.r.created_at,customer:x=>x.client.name,qty:x=>x.qty,due:x=>x.f.due}).slice((returnPageNo-1)*size,returnPageNo*size).map(({r,sale:sale2,client,f,qty:qty2})=>{const needsReceipt=r.status==="待收货审核",badge=needsReceipt?"待收货审核":f.canRecord?f.status:returnState(r),detail=btn("详情","detail:return:"+r.id),action=needsReceipt?btn("确认收到鞋","approve:"+r.id,"")+btn("拒绝","reject:"+r.id,"danger")+pendingReturnActions(d,r):f.canRecord?btn("登记已退款","refund:"+r.id,""):"",desc="退货单号 "+short(r.id)+" · 销售单号 "+orderNumber(sale2)+" · "+qty2+" 双"+(f.canRecord?" · 尚未退 "+fmt(f.due):!needsReceipt&&r.status!=="已拒绝"?" · "+f.status:"");return card(client.name,badge,desc,detail+action)}).join("");const compact=typeof compactMainTitle==="function";root.innerHTML=(compact?compactMainTitle("退货管理")+'<div class="return-list-tools">':head("退货管理",btn("新增退货","return-new","")))+'<div class="actions return-tabs" role="group" aria-label="筛选退货">'+filters.map(([key,label2,rows2])=>'<button type="button" data-return-filter="'+key+'" aria-pressed="'+(key===returnView)+'" class="'+(key===returnView?"":"secondary")+'">'+label2+" · "+rows2.length+"</button>").join("")+'</div>'+(compact?btn("新增退货","return-new","return-create")+'</div>':"")+businessCardSortBar("return-cards",[["date","日期"],["customer","客户"],["qty","双数"],["due","待退款"]])+'<div id="returnList">'+(rows||'<div class="empty">'+(returnView==="pending"?"没有待处理退货":"暂无退货记录")+"</div>")+"</div>"+(pages>1?'<div class="row record-paging"><button type="button" class="secondary" id="returnPrev" '+(returnPageNo<=1?"disabled":"")+">上一页</button><small>"+returnPageNo+" / "+pages+'</small><button type="button" class="secondary" id="returnNext" '+(returnPageNo>=pages?"disabled":"")+">下一页</button></div>":""),root.querySelectorAll("[data-return-filter]").forEach(b=>b.onclick=()=>{var _a;returnView=b.dataset.returnFilter,returnPageNo=1,rememberScreen(),returnPage(),(_a=root.querySelector('[data-return-filter="'+returnView+'"]'))==null||_a.focus()});wireBusinessListSort(root,"return-cards",()=>{returnPageNo=1;returnPage();});const prev=document.getElementById("returnPrev"),next=document.getElementById("returnNext");prev&&(prev.onclick=()=>{returnPageNo--,returnPage()}),next&&(next.onclick=()=>{returnPageNo++,returnPage()})}
function newReturnDialog(editId){
let draft,line,expected;
if(editId){try{draft=pendingReturnDraft(d,editId);check(draft.lines.length===1,"这张退货单包含多条明细，不能在此修改");line=draft.lines[0];expected=returnDraftToken(draft.r,line)}catch(err){appAlert(err.message);return}}
const available=d.shipment_lines.filter(sl=>!line||sl.id===line.shipment_line_id).map(sl=>({sl,remaining:sl.qty-returned(d,sl.id,editId)})).filter(x=>x.remaining>0),title='<div class="row"><h2>'+(editId?returnActionLabel("编辑退货","Edit return","返品を編集"):"新增退货")+'</h2>'+btn("关闭","close")+"</div>";if(!available.length){dlg.innerHTML=title+'<p class="meta">没有可退的已发货商品。请先确认原销售单已发货。</p>',dlg.open||dlg.showModal(),dlg.scrollTop=0;return}const options=available.map(({sl,remaining})=>{const l=get(d,"sale_lines",sl.sale_line_id),s=get(d,"sales",l.sale_id),c=get(d,"customers",s.customer_id);return'<option value="'+e(sl.id)+'" data-return-max="'+remaining+'">'+e(orderNumber(s)+" · "+c.name+" · "+label(d,get(d,"variants",l.variant_id)))+" · 可退 "+remaining+" 双</option>"}).join("");dlg.innerHTML=title+'<form id="returnForm"><label>原发货明细<select name="shipment_line_id" required><option value="">选原销售型号</option>'+options+'</select></label><div class="fields">'+field("quantity","退货双数","number",'inputmode="numeric" min="1" step="1" required')+field("refund","计划退款（元）","number",'inputmode="decimal" min="0" step=".01" value="0" required')+field("resale_price","折价再售单价","number",'inputmode="decimal" min="0" step=".01" required')+field("reason","退货原因","text",'required maxlength="120"')+'</div><div class="actions"><button type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),save=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),notice=f.querySelector("[data-return-save-status]"),item=f.elements.shipment_line_id,amount2=f.elements.quantity;
if(line){item.value=line.shipment_line_id;item.disabled=true;amount2.value=line.qty;f.elements.refund.value=line.refund_amount;f.elements.resale_price.value=line.resale_price;f.elements.reason.value=draft.r.reason}
item.onchange=()=>{var _a;const max=(_a=item.options[item.selectedIndex])==null?void 0:_a.dataset.returnMax;max?amount2.max=max:amount2.removeAttribute("max")};item.onchange();f.onsubmit=async ev=>{if(ev.preventDefault(),save.disabled)return;const values={};for(const k of["shipment_line_id","quantity","refund","resale_price","reason"])values[k]=f.elements[k].value;const report=message=>{notice.hidden=!1,notice.textContent=message};save.disabled=!0,close.disabled=!0,report("正在保存到数据库…");try{await act(()=>editId?editPendingReturn(d,editId,values,expected):requestReturn(d,values),report,()=>{if(!editId){returnView="pending";returnPageNo=1}dlg.close()})}finally{save.disabled=!1,close.disabled=!1}},dlg.open||dlg.showModal(),dlg.scrollTop=0}
function recordRows(){const purchaseRow=p=>{const ls=d.purchase_lines.filter(l=>l.purchase_id===p.id);return{kind:"purchase",type:"进货",id:p.id,docNo:orderNumber(p),date:p.created_at,title:get(d,"suppliers",p.supplier_id).name,status:"已入库",memo:p.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_cost,0)}},saleRow=s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id);return{kind:"sale",type:"销售",id:s.id,docNo:orderNumber(s),date:s.created_at,title:get(d,"customers",s.customer_id).name,status:saleState(s),memo:s.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_price,0)}},returnRow=r=>{const ls=d.return_lines.filter(l=>l.return_id===r.id),s=get(d,"sales",r.sale_id);return{kind:"return",type:"退货",id:r.id,sourceNo:orderLookupText(s),date:r.created_at,title:get(d,"customers",s.customer_id).name,status:returnState(r),memo:r.reason,lines:ls.map(l=>get(d,"sale_lines",get(d,"shipment_lines",l.shipment_line_id).sale_line_id)),qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.refund_amount,0)}},shipmentRow=sh=>{const s=get(d,"sales",sh.sale_id),sl=d.shipment_lines.filter(l=>l.shipment_id===sh.id),ls=sl.map(l=>get(d,"sale_lines",l.sale_line_id));return{kind:"shipment",type:"发货",id:sh.id,docNo:orderNumber(sh),sourceNo:orderLookupText(s),date:sh.shipped_at||sh.created_at,title:get(d,"customers",s.customer_id).name,status:sh.status,memo:s.delivery_address||"",lines:ls,qty:sl.reduce((n,l)=>n+l.qty,0),amount:sl.reduce((n,l)=>n+l.qty*get(d,"sale_lines",l.sale_line_id).unit_price,0)}};return[...d.purchases.map(purchaseRow),...d.sales.map(saleRow),...d.shipments.map(shipmentRow),...d.returns.map(returnRow)].map(x=>({...x,products:[...new Set(x.lines.map(l=>label(d,get(d,"variants",l.variant_id))))]}))}
function recordDateRange(mode2,day,month,from,to,now=new Date){const today=recordDateKey(now),t=beijingClock(now),y=t.getUTCFullYear(),m=t.getUTCMonth(),key=(year,month2,date)=>new Date(Date.UTC(year,month2,date)).toISOString().slice(0,10);if(mode2==="today")return[today,today];if(mode2==="yesterday"){const d2=key(y,m,t.getUTCDate()-1);return[d2,d2]}if(mode2==="week")return[key(y,m,t.getUTCDate()-(t.getUTCDay()+6)%7),today];if(mode2==="month")return[key(y,m,1),key(y,m+1,0)];if(mode2==="lastmonth")return[key(y,m-1,1),key(y,m,0)];if(mode2==="year")return[y+"-01-01",y+"-12-31"];if(mode2==="day")return[day,day];if(mode2==="pickmonth"&&/^\d{4}-\d{2}$/.test(month)){const[yy,mm]=month.split("-").map(Number);if(mm>=1&&mm<=12)return[month+"-01",key(yy,mm,0)]}return mode2==="custom"?[from,to]:["",""]}
