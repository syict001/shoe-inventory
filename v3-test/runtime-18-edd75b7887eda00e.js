"use strict";
function entry(buy,pending=null,workDraft=null){if(buy&&typeof formalPurchaseEntry==="function")return formalPurchaseEntry(pending,workDraft);const stagedPurchase=buy&&typeof preparePurchaseStages==="function";const requireCash=(!buy&&typeof formalPurchaseEntry==="function")||typeof requiredTestEntryCash==="function"&&requiredTestEntryCash();
 const groupedContact=!buy&&typeof saleEntryContact==="function";const saleMatrix=!buy&&typeof saleMatrixRows==="function";
 const title=buy?(stagedPurchase?(pending?"到货入库":"订货"):purchaseEntryLabel()):"销售开单";
 const essential=buy&&!stagedPurchase?btn("订货","supplier-order"):"";
 const shortcuts=mode==="demo"?"":btn(buy?"供货商管理":"客户管理",buy?"suppliers":"customers")+btn("历史记录",buy?"records-purchase":"records-sale");
 root.innerHTML=(pending||workDraft?head(title,essential+shortcuts,buy?"purchase-entry-head":""):(typeof compactMainTitle==="function"?compactMainTitle(title,essential+shortcuts):head(title,essential+shortcuts)))+(buy?pendingPurchaseList()+(stagedPurchase&&typeof supplierWorkDraftList==="function"?supplierWorkDraftList(d):""):"")+'<form id="entry" class="panel'+(buy?"":" sale-entry")+'">'+(groupedContact?saleEntryContact():partyPicker(buy))+'<div id="lines">'+(buy?boxLine():saleLine())+"</div>"+(buy?'<div class="actions">'+btn("＋ 添加整箱","add-box")+btn("＋ 添加散双","add")+"</div>":btn("＋ 添加一行","add")+(groupedContact?"":deliveryFields()))+(buy?"":'<div class="sale-collection-label"><span class="sale-sku-label">收款情况</span><select name="collection_state" hidden aria-hidden="true"><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select><div class="sale-collection-buttons" role="group" aria-label="收款情况"><button type="button" data-collection-choice="full" aria-pressed="false">已收齐</button><button type="button" data-collection-choice="partial" aria-pressed="false">只收一部分</button><button type="button" data-collection-choice="none" aria-pressed="false">还没收</button></div></div>')+(requireCash?testEntryCashFields(buy):"")+'<div class="fields'+(buy?"":" sale-payment")+'" style="margin-top:14px">'+(buy?'<div>'+field("paid","实付","number",'value="0" min="0" step=".01" inputmode="decimal" aria-describedby="purchasePaidHint" required')+'<small class="meta" id="purchasePaidHint"></small></div>':"<div>"+field("paid","实收（元）","number",'value="" min="0" step=".01" inputmode="decimal" readonly aria-describedby="paidHint"')+'<small class="meta" id="paidHint">先选择收款情况。</small></div>')+'<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label><label>备注<input name="memo" maxlength="300"></label></div><div class="entry-photo"><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">添加照片</span><input class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button data-entry-preview style="width:100%;margin-top:10px">'+(buy?"预览进货":"预览开单")+"</button></form>";if(!buy&&mode==="demo"&&typeof testSaleLook==="function")root.dataset.saleDemoTheme=testSaleLook(root);const f=document.getElementById("entry"),lines=document.getElementById("lines");const photoInput=f.elements.image,photoStatus=f.querySelector("#entryPhotoStatus");photoInput.addEventListener("change",()=>{const selected=photoInput.files&&photoInput.files[0];if(selected){photoStatus.setAttribute("translate","no");photoStatus.textContent=selected.name}else{photoStatus.removeAttribute("translate");photoStatus.textContent="未选照片（可不填）"}});let partialPaid="",stockSnapshot=null,stockLots=[],stockSource=null,lastPriceData=null,lastPriceName="",lastPrices=new Map();
 const paintPurchasePrices=buy?wirePurchasePriceControls(f,lines):null;
 if(buy)f.elements.party.addEventListener("change",()=>paintPurchasePrices());
 if(!buy)f.addEventListener("click",ev=>{
  const button=ev.target.closest("[data-sale-clear]");
  if(!button)return;
  const row=button.closest(".formline"),qty=row.querySelector("[name=qty]"),price=row.querySelector("[name=price]");
  if((qty.value!==""||price.value!==""||qty.validity.badInput||price.validity.badInput||row._saleMatrix?.values.size)&&!appConfirm("清除本行筛选也会清空本行的双数和售价。继续吗？"))return;
  for(const name of ["sale_model","sale_color","sale_size","supplier_id"])row.querySelector("[name="+name+"]").value="";
  for(const chip of row.querySelectorAll("[data-sale-category]"))chip.setAttribute("aria-pressed",String(chip.dataset.saleCategory===""));
  qty.value=price.value="";delete row.dataset.sameLinePrice;
  if(row._saleMatrix){row._saleMatrix.values.clear();row._saleMatrix.overrides.clear();}
  draftTouched=true;
  filterSaleRow(row,calc,"clear");
  row.querySelector("[data-sku-picker]").focus({preventScroll:true});
 });
 function draftStock(){
  if(buy)return;
  if(stockSnapshot!==d){stockSnapshot=d;stockLots=lots(d);stockSource=lotSupplierLookup(d)}
  const stockRows=saleMatrix?saleMatrixRows(lines,true):lines.children;
  showDraftSaleStock(stockRows,stockLots,stockSource);
  if(saleMatrix)paintSaleMatrixCosts(lines,stockRows);
  const name=f.elements.party.value.trim();
  if(lastPriceData!==d||lastPriceName!==name){lastPriceData=d;lastPriceName=name;lastPrices=previousSalePrices(d,name)}
  paintPreviousSalePrices(lines.children,lastPrices);
 }buy||(f.refreshDraftStock=draftStock,draftStock());const paidInput=f.elements.paid,collectionInput=buy?null:f.elements.collection_state,paidHint=buy?null:document.getElementById("paidHint");function paintCollection(rawTotal){if(buy)return;const kind=collectionInput.value,total=money(rawTotal),partial=kind==="partial";for(const b of f.querySelectorAll("[data-collection-choice]"))b.setAttribute("aria-pressed",String(b.dataset.collectionChoice===kind));paidInput.readOnly=!partial,paidInput.required=partial,f.elements.payMethod.disabled=!(kind==="full"||partial),kind==="full"?paidInput.value=total.toFixed(2):kind==="none"?paidInput.value="0.00":partial||(paidInput.value="");const v=Number(paidInput.value),invalid=partial&&(!paidInput.value||!(v>0&&v<total)),explanation=kind==="full"?"按本单合计实收。":kind==="none"?"本单不记收款。":partial?"填写实际收到的金额，须大于 0 且小于应收。":"先选择收款情况。";paidHint.textContent=explanation,paidInput.setCustomValidity(invalid?explanation:"");if(requireCash)paintTestEntryCashDate(f,kind);}function paintPurchasePaid(){
 if(!buy||f.dataset.purchaseStage==="order")return; // 订货步骤不计算或预填实付。
 if(requireCash){paintTestPurchasePayment(f,paidInput,[...lines.children].reduce((sum,row)=>sum+purchaseProjectedLineCents(row),0));return;}
 const hint=f.querySelector("#purchasePaidHint"),auto=f.purchaseAutoPaid!==false;
 if(auto){
  const due=[...lines.children].reduce((sum,row)=>sum+purchaseProjectedLineCents(row),0);
  paidInput.value=Number.isSafeInteger(due)?(due/100).toFixed(2):"";
 }
 hint.textContent=interfaceLanguage.translate(auto?"已按应付金额自动填好，未付款改为 0。":"已手动填写实付，不再随金额自动变动。");
}
function paintCartonRows(lines){
 let first=1,index=0;
 for(const row of lines.children){
  if(!row.hasAttribute("data-box-row"))continue;
  const count=Number(row.querySelector("[data-carton-boxes]").textContent)||1,last=first+count-1,range=first===last?String(first):first+"–"+last;
  row.dataset.cartonTone=String(index++%2);
  const labels={zh:"第"+range+"箱",en:(count===1?"Box ":"Boxes ")+range,ja:range+"箱目"};
  for(const item of row.querySelectorAll("[data-carton-range]")){const next=labels[item.dataset.cartonRange];if(item.textContent!==next)item.textContent=next;}
  first=last+1;
 }
}
const readSaleRow=row=>Object.fromEntries(["variant_id","supplier_id","condition","qty","price"].map(name=>[name,row.querySelector("[name="+name+"]")?.value??""]));
calc.existingSelection=(row,variantId)=>{
 if(saleMatrix)return -1;
 const rows=[...lines.children],index=rows.indexOf(row),items=rows.map(readSaleRow);
 return index<0?-1:existingSaleSelection(items,index,{...items[index],variant_id:variantId});
};
function calc(){if(buy){paintCartonRows(lines);paintPurchasePrices();}let q=0,a=0,b=0;for(const el of (saleMatrix?saleMatrixRows(lines,false):lines.children)){const pick=el.boxChoice;let n=el.hasAttribute("data-box-row")?pick?boxQty(pick.counts)*pick.boxes:0:Number(el.querySelector("[name=qty]").value)||0,isBox=el.hasAttribute("data-box-row");q+=n;if(buy){a+=purchaseDraftLineCents(el);if(isBox){if(pick)b+=pick.boxes;paintCartonCost(el)}}else a+=n*(Number(el.querySelector("[name=price]").value)||0)}document.getElementById("total").textContent="合计 "+(b?b+" 箱 · ":"")+q+" 双 · "+fmt(buy?a/100:a),paintCollection(a),paintPurchasePaid(),draftStock();}collectionInput&&(collectionInput.onchange=()=>{collectionInput.value==="partial"&&(paidInput.value=partialPaid),calc()},paintCollection(0)),wirePartyPicker(f,buy),f.addEventListener("input",ev=>{if(buy&&ev.target===paidInput)f.purchaseAutoPaid=false;ev.target!==collectionInput&&(!buy&&ev.target===paidInput&&collectionInput.value==="partial"&&(partialPaid=paidInput.value),calc())}),f.addEventListener("change",ev=>{if(!buy&&ev.target===f.elements.party){calc();return}if(buy&&ev.target.name==="brandPick"){brandEditorChange(ev.target.closest("[data-brand-editor]"));return}if(!buy&&(["supplier_id","condition"].includes(ev.target.name)||ev.target.hasAttribute("data-sale-facet"))){if(ev.target.name==="sale_model")draftTouched=true;filterSaleRow(ev.target.closest(".formline"),calc,ev.target.name);return}if(buy&&ev.target.name==="category"){ev.target.dataset.manual="1";return}if(!buy&&["variant_id","condition"].includes(ev.target.name)){const row=ev.target.closest(".formline"),v=row.querySelector("[name=variant_id]").value,c=row.querySelector("[name=condition]").value,supplier=row.querySelector("[name=supplier_id]").value,source=supplier?lotSupplierLookup(d):null,matches=lots(d).filter(l=>l.variant_id===v&&l.condition===c&&l.available>0&&(!supplier||source(l.lot_id)===supplier));c==="折价"&&matches.length&&!row.dataset.sameLinePrice&&(row.querySelector("[name=price]").value=matches[0].resale_price||0),delete row.dataset.sameLinePrice,calc()}}),buy||f.addEventListener("invalid",ev=>{if(ev.target.name!=="variant_id")return;ev.preventDefault();const row=ev.target.closest(".formline"),trigger=row.querySelector("[data-sku-picker]");row.querySelector("[data-sku-required]").textContent=interfaceLanguage.translate(row.querySelector("[name=sale_model]").value?"请选择颜色和尺码":"先选择进货型号"),row.querySelector("[data-sku-required]").hidden=!1,trigger.setAttribute("aria-invalid","true"),trigger.focus()},!0),f.addEventListener("click",ev=>{
 const purchasePayment=ev.target.closest("[data-purchase-payment]");
  if(buy&&requireCash&&purchasePayment){const state=purchasePayment.dataset.purchasePayment;draftTouched=true;f.elements.payment_state.value=state;if(state==="partial")paidInput.value="";calc();return;}
  const payment=ev.target.closest("[data-collection-choice]");if(!buy&&payment){draftTouched=true;collectionInput.value=payment.dataset.collectionChoice;collectionInput.dispatchEvent(new Event("change",{bubbles:true}));return}const repeat=ev.target.closest("[data-sale-repeat]");if(!buy&&repeat){addSameSaleLine(repeat.closest(".formline"),calc);return}
 const supplierChip=ev.target.closest("[data-sale-supplier-id]");
 if(!buy&&supplierChip){
  const row=supplierChip.closest(".formline"),select=row.querySelector("[name=supplier_id]"),id=supplierChip.dataset.saleSupplierId;
  if(supplierChip.disabled||select.value===id)return;
  select.value=id;if(select.value!==id)return;
  draftTouched=true;select.dispatchEvent(new Event("change",{bubbles:true}));
  const next=[...row.querySelectorAll("[data-sale-supplier-id]")].find(x=>x.dataset.saleSupplierId===id);
  next?.focus({preventScroll:true});return;
 }const intakeButton=ev.target.closest("[data-sale-intake]");if(!buy&&intakeButton){openSaleIntake(intakeButton);return}const skuButton=ev.target.closest("[data-sku-picker]");if(!buy&&skuButton){draftStock(),openSkuPicker(skuButton.closest(".formline"));return}const chip=ev.target.closest("[data-sale-option]");if(!buy&&chip){const row=chip.closest(".formline"),name=chip.dataset.saleOption,value=chip.dataset.saleValue,input=row.querySelector("select[name="+name+"]");if(chip.disabled||!input||input.value===value)return;input.value=value;if(input.value!==value)return;draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}));const next=[...row.querySelectorAll("[data-sale-option]")].find(x=>x.dataset.saleOption===name&&x.dataset.saleValue===value);next?.focus({preventScroll:true});return}const tag=ev.target.closest("[data-sale-category]");if(!buy&&tag){if(tag.disabled)return;draftTouched=true;const row=tag.closest(".formline");row.querySelectorAll("[data-sale-category]").forEach(b=>{b.setAttribute("aria-pressed",String(b===tag)),b.classList.toggle("secondary",b!==tag)}),filterSaleRow(row,calc);return}const a=ev.target.dataset.action;if(a==="add-box"){lines.insertAdjacentHTML("beforeend",boxLine());wireCartonRow(lines.lastElementChild,calc);return}if(a==="add"){const first=lines.firstElementChild;buy&&lines.children.length===1&&first.hasAttribute("data-box-row")&&!first.boxChoice&&[...first.querySelectorAll("input")].every(el=>!el.value)&&first.remove(),lines.insertAdjacentHTML("beforeend",buy?purchaseLine():saleLine()),calc()}a==="remove"&&(buy||lines.children.length>1)&&(ev.target.closest(".formline").remove(),calc())}),f.onsubmit=async ev=>{ev.preventDefault();const submit=ev.submitter;if(dlg.open||submit?.disabled)return;calc();if(saleMatrix&&!validateSaleMatrix(lines,f))return;if(!buy){const duplicate=saleDuplicateLines((saleMatrix?saleMatrixRows(lines,false):[...lines.children]).map(readSaleRow))[0];if(duplicate){const info=document.getElementById("entryStatus");info.hidden=false;info.textContent=saleDuplicateMessage(duplicate);lines.children[duplicate.first]?.querySelector("[name=qty]")?.focus();return;}}if(!buy&&(!collectionInput.value||!paidInput.checkValidity())){if(collectionInput.value)paidInput.reportValidity();else {const info=document.getElementById("entryStatus");info.hidden=false;info.textContent="请选择收款情况（必选）";f.querySelector("[data-collection-choice]").focus();}return}submit&&(submit.disabled=!0);let linesData,groups=[],presets=[];try{linesData=(saleMatrix?saleMatrixRows(lines,false):[...lines.children]).map(r=>{const values=Object.fromEntries([...r.querySelectorAll("input,select:not([data-sale-facet])")].map(i=>[i.hasAttribute("data-carton-color")?"color":i.name,i.value]));return buy&&(values.brand=chosenBrand(r)),r.hasAttribute("data-box-row")&&(values.box=r.boxChoice||null),values})}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);return}if(buy)try{check(linesData.length>0,"请添加整箱或散双"),check(!linesData.some(l=>l.box===null),"请先选择每一行的箱型和箱数");groups=linesData;const packed=expandPurchaseBoxes(linesData);linesData=packed.lines,presets=packed.presets}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);return}const party2=f.elements.party.value,paid=stagedPurchase&&f.dataset.purchaseStage==="order"?"0":f.elements.paid.value,memo=f.elements.memo.value,file=f.elements.image.files[0];
 const keyPay=f.elements.payMethod.value;
  let cashDetails={};
  if(requireCash&&!(stagedPurchase&&f.dataset.purchaseStage==="order"))try{
   const total=linesData.reduce((sum,line)=>sum+Number(line.qty)*(buy?Number(line.cost):Number(line.price)),0);
   cashDetails=testEntryCashDetails(f,buy,Number(paid),total);
  }catch(err){const feedback=document.getElementById("entryStatus");feedback.hidden=false;feedback.textContent=err.message;if(submit?.isConnected)submit.disabled=false;return;}
 const draft=buy?null:{customer:party2,paid,memo,lines:linesData,collection:collectionInput.value,...cashDetails,method:keyPay,delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked}};
 let photo=f.pendingPhoto||"";if(file)try{photo=await photoData(file)}catch(err){appAlert(err.message),submit&&(submit.disabled=!1);return}if(!f.isConnected)return;const info=document.getElementById("entryStatus"),report=message=>{info.hidden=!1,info.textContent=message};if(syncPending){report(buy?"正在读取数据库，完成后自动保存…":"正在读取最新库存，稍后显示预览…");try{await syncPending}catch(e2){}if(!f.isConnected)return}if(!buy){draftStock();const bad=[...lines.querySelectorAll("[name=qty]")].find(input=>input.getAttribute("aria-invalid")==="true");if(bad){report(bad.validationMessage||"本单数量超过可用库存，请修改"),submit&&(submit.disabled=!1);return}}if(!buy){
  info.hidden=true;
  try{openSaleConfirm(f,draft,photo)}catch(err){report(err.message)}
  finally{if(submit?.isConnected)submit.disabled=false}
  return;
 }
 try{await openPurchaseConfirm(f,{supplier:party2,paid,autoPaid:f.purchaseAutoPaid!==false,memo,lines:linesData,presets,method:keyPay,...cashDetails},groups,photo)}catch(err){report(err.message)}
 finally{if(submit?.isConnected)submit.disabled=false}

 };
 if(buy){if(pending)restorePendingPurchase(f,lines,pending,calc);else wireCartonRow(lines.firstElementChild,calc);}
  if(requireCash&&buy&&!pending)calc(); // 新进货先保持未选择，不自动填成已付款。
  if(stagedPurchase){
   preparePurchaseStages(f,pending);
   if(!pending&&typeof saveSupplierWorkForm==="function"){
    if(workDraft)restoreSupplierWorkDraft(f,lines,workDraft,calc);
    const footer=f.querySelector("[data-entry-preview]");
    footer.insertAdjacentHTML("beforebegin",'<button type="button" class="secondary" data-entry-work-save>保存草稿</button>');
    const save=f.querySelector("[data-entry-work-save]"),status=f.querySelector("#entryStatus");
    save.onclick=async()=>{
     if(save.disabled)return;
     save.disabled=true;
     const report=message=>{status.hidden=false;status.textContent=interfaceLanguage.translate(message);};
     try{if(await saveSupplierWorkForm(f,report))report("草稿已保存。可在订货草稿中继续填写。");}
     finally{if(save.isConnected)save.disabled=false;}
    };
   }
  } // 测试入口明确区分订货和到货，正式版不改流程。
 if(!buy){
  wireSaleSupplierHold(f);
  // 搜索结果仍更新原供应商控件，复用库存与型号刷新。
  if(typeof bindSaleOtherSupplier==="function")bindSaleOtherSupplier(f);
  const historyButton=f.querySelector("[data-open-customer-history]");
  const refreshHistory=()=>{historyButton.disabled=!d.customers.some(c=>c.name===f.elements.party.value.trim())};
  f.elements.party.addEventListener("input",refreshHistory);f.elements.party.addEventListener("change",refreshHistory);
  historyButton.onclick=()=>openCustomerOrderHistory(f.elements.party.value);
  filterSaleRow(lines.firstElementChild,calc,"initial");
 }
}
function purchaseWithExtras(data,draft,photo,excludedPendingId=null){
 // Old historical callers without cashState retain date-unknown compatibility; callers with an explicit state cannot contradict the actual money.
 if(draft.cashState){
  const paid=purchaseUnitCents(draft.paid),total=draft.lines.reduce((sum,line)=>{const next=sum+qty(line.qty)*purchaseUnitCents(line.cost);check(Number.isSafeInteger(next),"金额超出范围。");return next;},0);
  check(paid<=total,"付款不能超过采购金额");
  check(["none","partial","full"].includes(draft.cashState)&&(draft.cashState==="none"?paid===0:draft.cashState==="partial"?paid>0&&paid<total:paid===total&&paid>0),"请核对付款金额与状态");
 }
 const actual=Number(draft.paid)>0&&draft.cashState?confirmedCashDate(draft.occurredOn):null; // 在任何写入前核实实际日期。
 const id=purchase(data,draft,excludedPendingId);
 if(Number(draft.paid)>0){const cash=data.payments.find(p=>p.purchase_id===id);if(cash){cash.method=draft.method||"未记录";if(actual)Object.assign(cash,actual);}}
 if(photo)add(data,"attachments",{business_type:"purchase",business_id:id,storage_path:"local-preview",photo});
 return id;
}
function purchaseDrafts(data){return data.shops[0]?.purchase_drafts||[]}
function supplierOrderData(pending){
 const clean=value=>String(value??"").replace(/[\r\n\t]+/g," ").trim(); // 原文字按字段处理，禁止换行打乱布局。
 let pairs=0,cartons=0; // 对外单只保留箱数和双数，价格由内部采购表保存。
 const rows=pending.groups.map(row=>{
  const boxes=row.box?.boxes??0; // 散双不假装成整箱。
  const sizes=row.box?checkedBoxRun(row.box.sizes,row.box.counts,row.box.capacity):[{size:row.size,qty:Number(row.qty)}]; // 复用入库配码校验和数据。
  const each=sizes.reduce((sum,item)=>sum+item.qty,0),qty=each*(boxes||1); // 配码是每箱，数量列是所有箱合计。
  pairs+=qty;cartons+=boxes; // 与价格无关，供货商按双数和箱数配货。
  return {model:clean(row.sku),color:clean(row.color),boxes,each,sizes,qty}; // 不向对外渲染器传入内部单价和金额。
 });
 check(rows.length>0,"请添加一条订货明细。");
 return {number:clean(pending.doc_no),supplier:clean(pending.supplier),date:beijingDateKey(pending.created_at),arrival:clean(pending.arrival),recipient:clean(pending.delivery?.recipient),phone:clean(pending.delivery?.phone),address:clean(pending.delivery?.address),note:clean(pending.supplier_note),rows,pairs,cartons};
}
function renderSupplierOrderPaper(order,sealImage=null,preview=false){
 if(order.paper?.paperLayout===2&&Object.keys(order.paper.styles??{}).length)return renderStyledSupplierOrderPaper(order,sealImage,preview);
 const width=880,left=44,right=836; // 保留纸张单样式，留更多空间给每箱配码。
 const col=[left,198,346,488,630,right],font=order.paper?.paperLayout===2?'"Songti SC","Noto Serif CJK SC",SimSun,serif':'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
 const modern=order.paper?.paperLayout===2;
 const ink=modern?"#181818":"#241f1d",edge=modern?"#888":"#a68c82",soft=modern?"#292929":"#725f58",red="#a71921"; // 票据的暖色细线，章仍复用系统原样。
 const measure=document.createElement("canvas").getContext("2d");
 if(!measure)throw Error("当前设备无法生成订货图片。");
 /** 按字体实际宽度折行，尺码很多或供货商名称很长也不会盖住金额。 */
 function wrap(text,style,limit){
  measure.font=style;
  const result=[];let row="";
  for(const char of String(text)){if(row&&measure.measureText(row+char).width>limit){result.push(row);row="";}row+=char;}
  if(row)result.push(row);
  return result;
 }
 const normal="29px "+font,detail="26px "+font,bold="bold 32px "+font;
 const infoRows=[
  [["供货商",order.supplier],["订货单号",order.number,true]],
  [["收货人",order.recipient||"未填写"],["联系电话",order.phone||"未填写"]],
  [["收货地址",order.address||"未填写"]],
  [["订货日期",order.date],...(order.arrival?[["希望到货",order.arrival]]:[])]
 ];
 const info=infoRows.map(cells=>{
  const colWidth=(right-left)/cells.length;
  return cells.map(([label,value,emphasis],index)=>{const style=emphasis?"bold 22px "+font:normal;return {label,x:left+index*colWidth,emphasis,style,lines:wrap(value,style,colWidth-126)};}); // 单号优先完整放在一行。
 });
 const infoHeight=info.reduce((sum,cells)=>sum+Math.max(...cells.map(cell=>cell.lines.length))*36,0);
 const rows=order.rows.map(row=>{
  const labels=[wrap(row.model,bold,col[1]-col[0]-20),wrap(row.color,detail,col[2]-col[1]-20),[row.boxes?row.boxes+" 箱":"散双"]];
  const height=Math.max(row.sizes.length,...labels.map(x=>x.length),1)*42;
  return {row,labels,height};
 });
 const sealSize=198; // 右下角章与备注分区，不盖内容。
 const notes=order.note?wrap("给供货商的备注："+order.note,detail,right-left-14-(sealImage?sealSize+30:0)):[]; // 不输出内部备注。
 const footWidth=right-left-14-(sealImage?sealSize+30:0);
 const foot=modern&&typeof order.paper.receiptFooter==="string"?order.paper.receiptFooter.split("\n").flatMap(line=>wrap(line,detail,footWidth).length?wrap(line,detail,footWidth):[""]):[];
 const tableTop=196+infoHeight, pages=[];
 let page=[],used=0;
 for(const row of rows){
  if(page.length&&used+row.height>1000){pages.push(page);page=[];used=0;} // 按完整商品组换页，不切断配码。
  page.push(row);used+=row.height;
 }
 pages.push(page);
 if(pages.length>18)throw Error("订货明细太多，无法一次生成图片。");
 const safeNumber=String(order.number).replace(/[^A-Za-z0-9-]/g,"").slice(0,40)||"preview";
 return pages.map((items,index)=>{
  const last=index===pages.length-1,filledHeight=52+items.reduce((sum,r)=>sum+r.height,0);
  const footerHeight=last?Math.max(160+(notes.length+foot.length)*33,sealImage?sealSize+57:0):70;
  const paperHeight=Math.round(width*1.414); // 竖长纸单，短单保留明细空行，长单按内容加高。
  const blankRows=modern?0:Math.max(0,Math.ceil((paperHeight-tableTop-filledHeight-footerHeight)/42));
  const tableHeight=filledHeight+blankRows*42;
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=tableTop+tableHeight+footerHeight;
  const g=canvas.getContext("2d");if(!g)throw Error("当前设备无法生成订货图片。");
  /** 输出单行，不拉伸文字。 */
  function text(value,x,y,style=normal,color=ink,align="left"){
   g.font=style;g.fillStyle=color;g.textAlign=align;g.fillText(String(value),x,y);
  }
  g.fillStyle="#fff";g.fillRect(0,0,width,canvas.height);
  text(order.paper?.shopName||RECEIPT_SHOP_NAME,width/2,61,"bold 42px "+font,ink,"center");
  text("订货单",width/2,106,(modern?"500 ":"bold ")+"38px "+font,modern?ink:"#79252d","center");
  text(preview?"未保存 · 仅供预览":order.paper?.environment==="formal"&&mode==="cloud"?"订货资料 · 请按明细配货":"测试样单 · 请勿用于实际订货",width/2,145,"23px "+font,red,"center");
  g.fillStyle=edge;g.fillRect(left,163,right-left,1.3); // 细线分开店铺抬头与收货信息。
  let factsY=195;
  for(const cells of info){
   for(const cell of cells){
    text(cell.label,cell.x+6,factsY,detail,soft);
    cell.lines.forEach((line,i)=>text(line,cell.x+120,factsY+i*36,cell.style,cell.emphasis?red:ink));
   }
   factsY+=Math.max(...cells.map(cell=>cell.lines.length))*36;
  }
  if(!modern){g.fillStyle="#f5ebe6";g.fillRect(left,tableTop,right-left,52);} // 原销售单同款表头底色。
  ["型号","颜色","箱数","尺码","配码双数"].forEach((label,i)=>text(label,(col[i]+col[i+1])/2,tableTop+35,"bold "+detail,ink,"center"));
  g.strokeStyle=edge;g.lineWidth=1.15;
  if(!modern)for(const x of col){g.beginPath();g.moveTo(x,tableTop);g.lineTo(x,tableTop+tableHeight);g.stroke();}
  function rule(y){if(modern)g.setLineDash([6,5]);g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.stroke();if(modern)g.setLineDash([]);}
  rule(tableTop);let y=tableTop+52;rule(y);
  for(const item of items){
   item.labels.forEach((lines,i)=>lines.forEach((line,j)=>text(line,(col[i]+col[i+1])/2,y+29+j*42,i===0?bold:detail,ink,"center")));
   item.row.sizes.forEach(({size,qty},i)=>{
    const lineY=y+i*42;
    text(size,(col[3]+col[4])/2,lineY+29,normal,ink,"center");
    text(qty+" 双",(col[4]+right)/2,lineY+29,normal,ink,"center");
    if(i<item.row.sizes.length-1){g.beginPath();g.moveTo(col[3],lineY+42);g.lineTo(right,lineY+42);g.stroke();}
   });
   y+=item.height;rule(y);
  }
  for(let empty=0;empty<blankRows;empty++){y+=42;rule(y);} // 只在纸张里补空格，不制造业务行或数量。
  if(last){
   text("合计 "+(order.cartons?order.cartons+" 箱 · ":"")+order.pairs+" 双",left+10,y+54,bold); // 补单、分享、下载均不输出任何价格。
   if(!order.paper?.footerDefined)text(SUPPLIER_ORDER_DEFAULT_FOOTER,left+10,y+86,"22px "+font,soft);
   notes.forEach((line,i)=>text(line,left+10,y+121+i*33,detail,soft));
   foot.forEach((line,i)=>text(line,left+10,y+121+(notes.length+i)*33,detail,ink));
   if(sealImage===true)drawSupplierSealOnCanvas(g,right-sealSize-9,y+16,sealSize,order.date,order.paper?.sealText,order.paper?.sealIssuer);
   else if(sealImage)g.drawImage(sealImage,right-sealSize-9,y+16,sealSize,sealSize); // 多页单仅末页右下角盖章。
  }
  if(pages.length>1)text((index+1)+" / "+pages.length,right-8,canvas.height-20,detail,soft,"right");
  return {name:"supplier-order-"+safeNumber+"-"+(index+1)+".jpg",data:canvas.toDataURL("image/jpeg",0.94),sealHit:last&&sealImage?{left:(right-sealSize-9+36)/canvas.width,top:(y+16+106)/canvas.height,width:(sealSize-72)/canvas.width,height:42/canvas.height}:null};
 });
}
function renderStyledSupplierOrderPaper(order,sealImage=null,preview=false){
 const width=880,left=44,right=836; // 保留纸张单样式，留更多空间给每箱配码。
 const col=[left,198,346,488,630,right],font=order.paper?.paperLayout===2?'"Songti SC","Noto Serif CJK SC",SimSun,serif':'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
 const modern=order.paper?.paperLayout===2;
 const ink=modern?"#181818":"#241f1d",edge=modern?"#888":"#a68c82",soft=modern?"#292929":"#725f58",red="#a71921"; // 票据的暖色细线，章仍复用系统原样。
 const measure=document.createElement("canvas").getContext("2d");
 if(!measure)throw Error("当前设备无法生成订货图片。");
 /** 按字体实际宽度折行，尺码很多或供货商名称很长也不会盖住金额。 */
 function wrap(text,style,limit){
  measure.font=style;
  const result=[];let row="";
  for(const char of String(text)){if(row&&measure.measureText(row+char).width>limit){result.push(row);row="";}row+=char;}
  if(row)result.push(row);
  return result;
 }
 const normal="29px "+font,detail="26px "+font,bold="bold 32px "+font;
 const styleConfig=modern?order.paper.styles??{}:{};
 const fonts={hei:'"SimHei","Noto Sans CJK SC",sans-serif',song:'"Songti SC","Noto Serif CJK SC",SimSun,serif',kai:'"Kaiti SC",KaiTi,serif',system:"system-ui,sans-serif"};
 const inks={black:"#151515",gray:"#505050",red:"#a5252c"};
 const design=(key,fallback,align="left",color=ink)=>{
  const v=Object.hasOwn(styleConfig,key)?styleConfig[key]:null;
  const number=parseInt(fallback.match(/\d+px/)?.[0]||"26",10),size=[8,9,10,11,12,14,16,18,20].includes(v?.size)?v.size*3:number;
  return {custom:!!v,size,font:v?fallback.replace(/\d+px.*/,size+"px "+(Object.hasOwn(fonts,v.font)?fonts[v.font]:font)):fallback,
   align:["left","center","right"].includes(v?.align)?v.align:align,ink:Object.hasOwn(inks,v?.ink)?inks[v.ink]:color};
 };
 const xpos=(align,l,r)=>align==="right"?r:align==="center"?(l+r)/2:l;
 const heads={shop:design("shop","bold 42px "+font,"center"),title:design("title",(modern?"500 ":"bold ")+"38px "+font,"center",modern?ink:"#79252d")};
 const shopY=Math.max(61,heads.shop.size+4),titleY=shopY+Math.max(45,heads.title.size+5),shift=titleY-106;
 const fields=["model","color","boxes","size","pairs"];
 const fieldStyles=fields.map((key,i)=>design(key,i===0?bold:i<3?detail:normal,"center"));
 const itemStep=Math.max(42,...fieldStyles.map(c=>c.size+8)),headerStep=Math.max(52,itemStep+8);
 const infoRows=[
  [["supplier","供货商",order.supplier],["number","订货单号",order.number,true]],
  [["recipient","收货人",order.recipient||"未填写"],["phone","联系电话",order.phone||"未填写"]],
  [["address","收货地址",order.address||"未填写"]],
  [["date","订货日期",order.date],...(order.arrival?[["arrival","希望到货",order.arrival]]:[])]
 ];
 const info=infoRows.map(cells=>{
  const colWidth=(right-left)/cells.length;
  return cells.map(([key,label,value,emphasis],index)=>{const st=design(key,emphasis?"bold 22px "+font:normal,"left",emphasis?red:ink);const combined=st.custom, x=left+index*colWidth;
   return {label,x,x2:x+colWidth,combined,st,lines:wrap(combined?label+"："+value:value,st.font,colWidth-(combined?20:126)),step:Math.max(36,st.size+7)};}); // 单号优先完整放在一行。
 });
 const infoHeight=info.reduce((sum,cells)=>sum+Math.max(...cells.map(cell=>Math.max(1,cell.lines.length)*cell.step)),0);
 const rows=order.rows.map(row=>{
  const labels=[row.model,row.color,row.boxes?row.boxes+" 箱":"散双"].map((v,i)=>wrap(v,fieldStyles[i].font,col[i+1]-col[i]-15));
  const variants=row.sizes.map(({size,qty})=>[size,qty+" 双"].map((v,i)=>wrap(v,fieldStyles[i+3].font,col[i+4]-col[i+3]-15)));
  const variantHeight=variants.reduce((sum,v)=>sum+Math.max(...v.map(lines=>lines.length),1)*itemStep,0);
  const height=Math.max(variantHeight,...labels.map(x=>x.length*itemStep),itemStep);
  return {labels,variants,height};
 });
 const sealSize=198; // 右下角章与备注分区，不盖内容。
 const noteDesign=design("supplier_note",detail,"left",soft),sumDesign=design("total",bold,"left");
 const noteRight=right-(sealImage?sealSize+30:0)-8,noteStep=Math.max(33,noteDesign.size+7);
 const notes=order.note?wrap("给供货商的备注："+order.note,noteDesign.font,noteRight-left-10):[]; // 不输出内部备注。
 const footWidth=right-left-14-(sealImage?sealSize+30:0);
 const foot=modern&&typeof order.paper.receiptFooter==="string"?order.paper.receiptFooter.split("\n").flatMap(line=>wrap(line,detail,footWidth).length?wrap(line,detail,footWidth):[""]):[];
 const tableTop=196+shift+infoHeight, pages=[];
 let page=[],used=0;
 for(const row of rows){
  if(page.length&&used+row.height>1000){pages.push(page);page=[];used=0;} // 按完整商品组换页，不切断配码。
  page.push(row);used+=row.height;
 }
 pages.push(page);
 if(pages.length>18)throw Error("订货明细太多，无法一次生成图片。");
 const safeNumber=String(order.number).replace(/[^A-Za-z0-9-]/g,"").slice(0,40)||"preview";
 return pages.map((items,index)=>{
  const last=index===pages.length-1,filledHeight=headerStep+items.reduce((sum,r)=>sum+r.height,0);
  const footerHeight=last?Math.max(160+notes.length*noteStep+foot.length*33+Math.max(0,sumDesign.size-32),sealImage?sealSize+57:0):70;
  const paperHeight=Math.round(width*1.414); // 竖长纸单，短单保留明细空行，长单按内容加高。
  const blankRows=modern?0:Math.max(0,Math.ceil((paperHeight-tableTop-filledHeight-footerHeight)/42));
  const tableHeight=filledHeight+blankRows*42;
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=tableTop+tableHeight+footerHeight;
  const g=canvas.getContext("2d");if(!g)throw Error("当前设备无法生成订货图片。");
  /** 输出单行，不拉伸文字。 */
  function text(value,x,y,style=normal,color=ink,align="left"){
   g.font=style;g.fillStyle=color;g.textAlign=align;g.fillText(String(value),x,y);
  }
  g.fillStyle="#fff";g.fillRect(0,0,width,canvas.height);
  text(order.paper?.shopName||RECEIPT_SHOP_NAME,xpos(heads.shop.align,left,right),shopY,heads.shop.font,heads.shop.ink,heads.shop.align);
  text("订货单",xpos(heads.title.align,left,right),titleY,heads.title.font,heads.title.ink,heads.title.align);
  text(preview?"未保存 · 仅供预览":order.paper?.environment==="formal"&&mode==="cloud"?"订货资料 · 请按明细配货":"测试样单 · 请勿用于实际订货",width/2,145+shift,"23px "+font,red,"center");
  g.fillStyle=edge;g.fillRect(left,163+shift,right-left,1.3); // 细线分开店铺抬头与收货信息。
  let factsY=195+shift;
  for(const cells of info){
   for(const cell of cells){
    if(!cell.combined)text(cell.label,cell.x+6,factsY,detail,soft);
    const x=cell.combined?xpos(cell.st.align,cell.x+8,cell.x2-8):cell.x+120;
    cell.lines.forEach((line,i)=>text(line,x,factsY+(cell.step-36)+i*cell.step,cell.st.font,cell.st.ink,cell.st.align));
   }
   factsY+=Math.max(...cells.map(cell=>Math.max(1,cell.lines.length)*cell.step));
  }
  if(!modern){g.fillStyle="#f5ebe6";g.fillRect(left,tableTop,right-left,52);} // 原销售单同款表头底色。
  ["型号","颜色","箱数","尺码","配码双数"].forEach((label,i)=>{const st=fieldStyles[i];text(label,xpos(st.align,col[i]+7,col[i+1]-7),tableTop+headerStep-17,"bold "+detail,st.ink,st.align);});
  g.strokeStyle=edge;g.lineWidth=1.15;
  if(!modern)for(const x of col){g.beginPath();g.moveTo(x,tableTop);g.lineTo(x,tableTop+tableHeight);g.stroke();}
  function rule(y){if(modern)g.setLineDash([6,5]);g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.stroke();if(modern)g.setLineDash([]);}
  rule(tableTop);let y=tableTop+headerStep;rule(y);
  for(const item of items){
   const draw=(lines,i,originY)=>{const st=fieldStyles[i],x=xpos(st.align,col[i]+7,col[i+1]-7);lines.forEach((line,j)=>text(line,x,originY+itemStep-13+j*itemStep,st.font,st.ink,st.align));};
   item.labels.forEach((lines,i)=>draw(lines,i,y));
   let sizeY=y;
   for(const [idx,v] of item.variants.entries()){
    v.forEach((lines,i)=>draw(lines,i+3,sizeY));sizeY+=Math.max(...v.map(lines=>lines.length),1)*itemStep;
    if(idx<item.variants.length-1){g.beginPath();g.moveTo(col[3],sizeY);g.lineTo(right,sizeY);g.stroke();}
   }
   y+=item.height;rule(y);
  }
  for(let empty=0;empty<blankRows;empty++){y+=42;rule(y);} // 只在纸张里补空格，不制造业务行或数量。
  if(last){
   const sumShift=Math.max(0,sumDesign.size-32);
   text("合计 "+(order.cartons?order.cartons+" 箱 · ":"")+order.pairs+" 双",xpos(sumDesign.align,left+10,noteRight),y+54+sumShift,sumDesign.font,sumDesign.ink,sumDesign.align); // 补单、分享、下载均不输出任何价格。
   if(!order.paper?.footerDefined)text(SUPPLIER_ORDER_DEFAULT_FOOTER,left+10,y+86+sumShift,"22px "+font,soft);
   notes.forEach((line,i)=>text(line,xpos(noteDesign.align,left+10,noteRight),y+121+sumShift+i*noteStep,noteDesign.font,noteDesign.ink,noteDesign.align));
   foot.forEach((line,i)=>text(line,left+10,y+121+sumShift+notes.length*noteStep+i*33,detail,ink));
   if(sealImage===true)drawSupplierSealOnCanvas(g,right-sealSize-9,y+16,sealSize,order.date,order.paper?.sealText,order.paper?.sealIssuer);
   else if(sealImage)g.drawImage(sealImage,right-sealSize-9,y+16,sealSize,sealSize); // 多页单仅末页右下角盖章。
  }
  if(pages.length>1)text((index+1)+" / "+pages.length,right-8,canvas.height-20,detail,soft,"right");
  return {name:"supplier-order-"+safeNumber+"-"+(index+1)+".jpg",data:canvas.toDataURL("image/jpeg",0.94),sealHit:last&&sealImage?{left:(right-sealSize-9+36)/canvas.width,top:(y+16+106)/canvas.height,width:(sealSize-72)/canvas.width,height:42/canvas.height}:null};
 });
}
function drawSupplierSealOnCanvas(g,x,y,diameter,date,sealText="订货专用章",sealIssuer=SEAL_ISSUER){
 g.save();g.translate(x+diameter/2,y+diameter/2);g.scale(diameter/200,diameter/200);g.strokeStyle="#a71921";g.fillStyle="#a71921";g.textAlign="center";g.textBaseline="middle";
 g.lineWidth=5;g.beginPath();g.arc(0,0,94,0,Math.PI*2);g.stroke();
 const issuer=Array.from(sealIssuer||SEAL_ISSUER);
 const arcStep=Math.min(.27,3.18/Math.max(1,issuer.length-1));
 // Keep full-width glyphs apart on longer custom names without changing the original stamp.
 const customIssuer=sealIssuer&&sealIssuer!==SEAL_ISSUER,issuerRadius=customIssuer?74:70;
 const issuerSize=customIssuer?Math.min(17,Math.floor(2*issuerRadius*Math.sin(arcStep/2)-1)):17;
 for(const [i,ch] of issuer.entries()){
  const angle=(i-(issuer.length-1)/2)*arcStep;
  g.save();g.rotate(angle);g.font='bold '+issuerSize+'px system-ui,"PingFang SC",serif';g.fillText(ch,0,-issuerRadius);g.restore();
 }
 g.beginPath();for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2?10:24;if(i)g.lineTo(r*Math.cos(angle),r*Math.sin(angle));else g.moveTo(0,-24);}g.closePath();g.fill();
 g.font='22px system-ui,"PingFang SC",serif';g.fillText(sealText,0,32,122);
 g.lineWidth=0.8;g.beginPath();g.moveTo(-38,50);g.lineTo(38,50);g.stroke();
 g.font="15px serif";g.fillText(date.replace(/-/g,"."),0,65);g.restore();
}
async function renderStampedSupplierOrderPaper(pending,preview=false){
 const order=supplierOrderData(pending);
 if(pending.paper_snapshot?.kind==="supplier_order"&&pending.paper_snapshot.paperLayout===2)order.paper=pending.paper_snapshot;
 else if(mode!=="demo")order.paper=formalSupplierOrderPaper();
 check((preview||pending.id)&&order.number&&/^\d{4}-\d{2}-\d{2}$/.test(order.date),"订货单尚未保存或缺少订货日期。");
 if(order.paper?.noSeal===true)return renderSupplierOrderPaper(order,null,preview);
 if(order.paper?.sealIssuer&&order.paper.sealIssuer!==SEAL_ISSUER){
  return renderSupplierOrderPaper(order,true,preview);
 }
 try{
  const svg=receiptStamp(RECEIPT_SHOP_NAME,order.date,order.paper?.sealText||"订货专用章",!!order.paper);
  const seal=await new Promise((resolve,reject)=>{
   const image=new Image();
   image.onload=()=>resolve(image);
   image.onerror=()=>reject(new Error("订货章图片无法加载。"));
   image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  });
  return renderSupplierOrderPaper(order,seal,preview);
 }catch(error){
  return renderSupplierOrderPaper(order,true,preview); // 手机限制 SVG 时仍能生成带章的 JPEG。
 }
}
function supplierDeliveryFields(delivery={}){
 return '<fieldset data-supplier-delivery style="min-width:0;border:1px solid #d9e2dc;border-radius:8px;padding:10px;margin:10px 0"><legend>收货信息</legend><div class="fields"><label>收货人<input name="supplierRecipient" maxlength="60" value="'+e(delivery.recipient||"")+'"></label><label>联系电话<input name="supplierPhone" type="tel" inputmode="tel" maxlength="25" value="'+e(delivery.phone||"")+'"></label></div><label>收货地址<input name="supplierAddress" maxlength="180" value="'+e(delivery.address||"")+'"></label><p class="meta">'+(mode==="demo"?"共享测试版请勿填写真实姓名、电话或地址。":"本账套收货资料仅用于当前订货单。")+'</p></fieldset>';
}
function readSupplierDelivery(form){
 const clean=(name,max)=>String(form.elements[name]?.value??"").replace(/[\r\n\t]+/g," ").trim().slice(0,max);
 const delivery={recipient:clean("supplierRecipient",60),phone:clean("supplierPhone",25),address:clean("supplierAddress",180)};
 if(delivery.phone){
  const digits=delivery.phone.replace(/\D/g,"");
  check(/^\+?[\d()\-\s]+$/.test(delivery.phone)&&digits.length>=5&&digits.length<=15,"请检查联系电话：使用 5 至 15 位数字。");
 }
 return delivery;
}
function supplierReceivingBook(data){
 const shop=data.shops[0]||{},stored=shop.supplier_receiving_book;
 if(stored&&Array.isArray(stored.contacts)){
  const contacts=stored.contacts.filter(x=>x?.id&&x.recipient&&x.phone&&x.address);
  return {contacts,defaultId:contacts.some(x=>x.id===stored.defaultId)?stored.defaultId:contacts[0]?.id||"",version:stored.version||""};
 }
 const legacy=shop.supplier_receiving_default;
 const contacts=legacy?.recipient&&legacy.phone&&legacy.address?[{id:"existing-shop",label:"",recipient:legacy.recipient,phone:legacy.phone,address:legacy.address}]:[];
 return {contacts,defaultId:contacts[0]?.id||"",version:legacy?.version||""};
}
function newSupplierOrderDelivery(data,choice=""){
 const book=supplierReceivingBook(data);
 const contact=book.contacts.find(x=>x.id===(choice||book.defaultId));
 check(contact,choice?"所选收货地址已更新，请重新选择。":"请先在「管理 → 收货人管理」保存收货人、电话和地址。");
 const {recipient,phone,address}=contact;
 return {recipient,phone,address};
}
function supplierReceivingOptions(book,name,selected=book.defaultId){
 if(book.contacts.length<2)return "";
 return '<label>收货地址<select name="'+e(name)+'">'+book.contacts.map(x=>'<option value="'+e(x.id)+'"'+(x.id===selected?" selected":"")+'>'+e((x.label?x.label+" · ":"")+x.recipient+" · "+x.address)+'</option>').join("")+'</select></label>';
}
function paintSupplierReceivingSummary(form){
 const summary=form?.querySelector("[data-supplier-receiving-summary]");if(!summary)return;
 const book=supplierReceivingBook(d);
 const addressBox=summary.closest("[data-supplier-receiving-panel]");
 if(addressBox){addressBox.hidden=book.contacts.length===1;addressBox.style.display=book.contacts.length===1?"none":"";}
 if(book.contacts.length===1){summary.replaceChildren();return;} // 只有一个地址时整块隐藏，留给成单读取。
 if(!book.contacts.length){summary.innerHTML='<span style="color:#a52020">尚未设置收货人，请先设置。</span>';return;}
 const earlier=form.elements.supplierReceivingChoice?.value;
 const picked=form.supplierReceivingChoiceTouched&&book.contacts.some(item=>item.id===earlier)?earlier:book.defaultId;
 summary.innerHTML=supplierReceivingOptions(book,"supplierReceivingChoice",picked)+'<div data-supplier-selected-address></div>';
 const selector=form.elements.supplierReceivingChoice;
 const display=()=>{
  const contact=book.contacts.find(item=>item.id===(selector?.value||picked));
  summary.querySelector("[data-supplier-selected-address]").innerHTML='<div><b>'+e(contact.id===book.defaultId?"默认收货信息":"本单收货信息")+'</b></div><div>'+e(contact.recipient)+' · '+e(contact.phone)+'</div><div style="overflow-wrap:anywhere">'+e(contact.address)+'</div>';
 };
 if(selector)selector.onchange=()=>{form.supplierReceivingChoiceTouched=true;display();};
 display();
}
function openSupplierReceivingSettings(){
 if(!["cloud","demo","preview"].includes(mode)||saving)return;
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
 if(!["cloud","demo","preview","local"].includes(mode)||saving||dlg.open)return; // Duplicate taps must not open multiple dialogs.
 const pending=purchaseDrafts(d).find(row=>row.id===id); // Reload by ID from the current purchase list.
 if(!pending)return appAlert("这张待入库单已不存在，请刷新。"); // Do not recreate a processed order.
 if(mode!=="demo"&&!pending.paper_snapshot&&!(pending.delivery?.recipient&&pending.delivery?.phone&&pending.delivery?.address))return appAlert("这张旧待入库单没有原始收货资料，不能补猜后转发。可从待入库列表继续办理到货。"); // 不篡改旧单。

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
  const record={id,doc_no,created_at:current?.created_at||time,updated_at:appRandomUUID(),supplier:draft.supplier,paid:draft.paid,auto_paid:draft.autoPaid===true,...(draft.cashState?{cash_state:draft.cashState,occurred_on:draft.occurredOn}:{}),memo:draft.memo,method:draft.method,arrival:draft.arrival??current?.arrival??"",supplier_note:draft.supplierNote??current?.supplier_note??"",delivery:draft.delivery||current?.delivery||{},groups:appCloneData(groups),photo};
  if(current?.paper_snapshot)record.paper_snapshot=appCloneData(current.paper_snapshot);
  else if(!current&&layout)record.paper_snapshot=supplierOrderPaperSnapshot(x,layout);
  x.shops[0].purchase_drafts=[...saved.filter(r=>r.id!==id),record];
  return id;
 });
}
async function openPurchaseConfirm(form,draft,groups,photo){
 if(!["cloud","demo","preview","local"].includes(mode)||dlg.open||saving||!form.isConnected)return;
 draft={...draft,arrival:form.elements.supplierArrival?.value,supplierNote:form.elements.supplierNote?.value,delivery:form.dataset.purchaseStage==="order"?newSupplierOrderDelivery(d,form.elements.supplierReceivingChoice?.value):undefined,workDraft:form.supplierWorkDraft}; // 新订货抄一份店铺默认，到货时保留原收货资料。
 const base=form.pendingPurchase,id=base?.id||appRandomUUID(),copy=appCloneData(d),sampleId=purchaseWithExtras(copy,draft,photo,id);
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
