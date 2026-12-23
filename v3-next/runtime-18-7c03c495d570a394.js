"use strict";
function customerReceiptList(view,book,query=""){
 const ids=new Map(d.sales.map(s=>[s.id,s])); // 通过销售单 ID 精确回原单。
 const confirmed=new Map(view.receivables.flatMap(group=>group.orders.map(row=>[row.id,row.amount]))); // 确认欠款和顶部汇总使用同一余额。
 const review=new Set((view.unconfirmed||[]).map(row=>row.saleId)); // 异常订单不提供快速记账。
 const needle=String(query).trim().toLowerCase(); // 搜索客户或单号。
 const matching=book.orders.filter(order=>order.kind==="sale"&&ids.has(order.id)).map(order=>{
  const sale=ids.get(order.id),remaining=Math.max(0,order.balance),paid=Math.max(0,order.paid); // 按净收款和已收货退货计算当前未收。
  const collection=sale.status==="已取消"?"已取消":remaining===0?(paid>0?"已收":"已结清"):paid>0?"部分已收":"未收"; // 从金额推导，不提供人工改状态开关。
  return {order,sale,number:orderNumber(sale),collection,remaining,paid,debt:confirmed.get(order.id)||0,review:review.has(order.id)};
 }).filter(row=>(!needle||(row.order.party+" "+row.number).toLowerCase().includes(needle))&&(receiptListState.filter==="all"||(receiptListState.filter==="open"?row.remaining>0&&row.collection!=="已取消":row.remaining===0&&row.collection!=="已取消"))); // 关闭筛选不会删除已收款订单。
 const group="customer-receipts"; // 一览的排序和毛利互不影响。
 const rows=businessListSorted(group,matching,{date:r=>r.order.date,number:r=>r.number,party:r=>r.order.party,shipment:r=>r.sale.status,collection:r=>r.collection,paid:r=>r.paid,remaining:r=>r.remaining,debt:r=>r.debt}); // 排序完整结果后才分页。
 const size=25,pages=Math.max(1,Math.ceil(rows.length/size));receiptListState.page=Math.min(receiptListState.page,pages); // 搜索后保证页码有效。
 const fields=[["date","日期"],["number","销售单"],["party","客户"],["shipment","发货"],["collection","收款状态"],["paid","实收"],["remaining","未收"],["debt","计入欠款"]]; // 与数据单元格保持同序。
 const cells=rows.slice((receiptListState.page-1)*size,receiptListState.page*size).map(row=>{
  const canRecord=mode!=="preview"&&row.collection!=="已取消"&&row.remaining>0&&!!row.order.partyId&&!row.review; // 测试离线预览和异常单不能登记。
  const action=(canRecord?'<button type="button" class="secondary" data-record-receipt="'+e(row.sale.id)+'">登记收款</button>':"")+'<button type="button" class="secondary" data-receipt-history="'+e(row.sale.id)+'">收款记录</button>'; // 已收后仍可回看历史并撤销误记。
  // The same cells and amounts drive both wide-table and narrow-record views.
  const values=[e(fdate(row.order.date)),readOnlyProfitLink("sale",row.sale,row.number),e(row.order.party),e(row.sale.status),e(row.review?"待核":row.collection),readOnlyFinanceAmount(row.paid),readOnlyFinanceAmount(row.remaining,row.remaining>0),readOnlyFinanceAmount(row.debt,row.debt>0),action];
  return financeAdaptiveRow(fields,values,i=>i>=5&&i<=7,true); // 同一销售单、原字段、排序和操作。
 }).join("");
 const filters='<div class="actions">'+[["all","全部"],["open","未收齐"],["settled","已结清"]].map(([key,label])=>'<button type="button" class="secondary" data-receipt-filter="'+key+'" aria-pressed="'+(receiptListState.filter===key)+'">'+e(label)+'</button>').join("")+'</div>'; // 切换筛选也不写账。
 const pager=pages>1?'<div class="row record-paging"><button type="button" class="secondary" data-receipt-page="-1" '+(receiptListState.page===1?"disabled":"")+'>上一页</button><small>'+receiptListState.page+' / '+pages+'</small><button type="button" class="secondary" data-receipt-page="1" '+(receiptListState.page===pages?"disabled":"")+'>下一页</button></div>':""; // 保留完整历史，手机只显示当前页。
 return filters+(cells?'<div class="finance-profit-scroll finance-adaptive-list finance-receipts-adaptive" role="region" aria-label="客户收款一览" tabindex="0"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">'+fields.map(([key,label])=>businessListHead(group,key,label)).join("")+'<th scope="col">操作</th></tr></thead><tbody role="rowgroup">'+cells+'</tbody></table></div>':'<p class="finance-preview-empty">没有符合条件的销售单。</p>')+pager; // 同一张表展示发货和收款。
}
function wireCustomerReceiptList(view,book){
 const list=document.getElementById("financePreviewResults"),search=document.getElementById("financePreviewSearch"); // 使用既有的客户搜索。
 if(!list||!search||readOnlyFinanceState.tab!=="receivables")return; // 其它财务栏目用既有行为。
 const draw=()=>{
  const left=list.querySelector(".finance-profit-scroll")?.scrollLeft||0; // 重绘后仍留在当前列。
  list.innerHTML=customerReceiptList(view,book,search.value);
  const scroller=list.querySelector(".finance-profit-scroll");if(scroller)scroller.scrollLeft=left;
  wire();wireReadOnlyOriginals(); // 重新连上本轮原单链接。
 };
 const wire=()=>{
  wireBusinessListSort(list,"customer-receipts",()=>{receiptListState.page=1;draw();});
  mountFinanceAdaptiveSort(list); // 先排序再分页。
  list.querySelectorAll("[data-receipt-page]").forEach(x=>x.onclick=()=>{receiptListState.page+=Number(x.dataset.receiptPage);draw();});
  list.querySelectorAll("[data-receipt-filter]").forEach(x=>x.onclick=()=>{receiptListState.filter=x.dataset.receiptFilter;receiptListState.page=1;draw();});
  list.querySelectorAll("[data-record-receipt]").forEach(x=>x.onclick=()=>openCustomerReceipt(x.dataset.recordReceipt));
  list.querySelectorAll("[data-receipt-history]").forEach(x=>x.onclick=()=>showCustomerReceiptHistory(x.dataset.receiptHistory));
 };
 search.oninput=()=>{readOnlyFinanceState.search=search.value;receiptListState.page=1;draw();}; // 搜索不会改变原记录。
 wire();
}
function openCustomerReceipt(id){
 if(mode==="preview"||saving)return; // 离线预览不允许将试算当成实际收款。
 const sale=get(d,"sales",id),order=financeBook(d).orders.find(row=>row.kind==="sale"&&row.id===id); // 显示当前仍未收金额。
 if(!order?.partyId||order.balance<=0||sale.status==="已取消"){appAlert("这张销售单没有可登记的未收金额。");return;}
 const token=appRandomUUID(); // 同一打开的表单重试使用同一收款编号。
 dlg.innerHTML='<div class="row"><h2>登记收款</h2>'+btn("关闭","close")+'</div><p>'+e(order.party+" · "+orderNumber(sale))+' · 当前未收 '+readOnlyFinanceAmount(order.balance)+' 元</p><form id="customerReceiptForm"><label>实际收到金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label>实际到账日<input name="date" type="date" value="'+e(fdate(new Date()))+'" required></label>'+paymentMethods()+'<label>备注<input name="notes" maxlength="300"></label><button type="submit">确认到账并登记</button><p role="status" class="notice" hidden></p></form>'; // 明确是已到账，不把约定付款当成实收。
 const form=dlg.querySelector("#customerReceiptForm"); // 表单不允许脱离销售单保存。
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;
  const input={value:form.elements.amount.value,date:form.elements.date.value,method:form.elements.method.value,notes:form.elements.notes.value,token};
  return persistReceiptForm(form,()=>recordCustomerReceipt(d,id,input),()=>dlg.close()); // 后端确认成功才退出。
 };
 dlg.open||dlg.showModal();
}
function openSupplierPayment(id){
 if(!canWriteReceiptAudit()||saving)return;
 const purchase=d.purchases.find(p=>p.id===id),order=financeBook(d).orders.find(o=>o.kind==="purchase"&&o.id===id);
 if(!purchase||!order?.partyId||order.balance<=0||order.partyId!==purchase.supplier_id){appAlert("这张进货单没有可登记的待付金额。");return;}
 const supplierId=order.partyId,token=appRandomUUID(); // 表单内失败重试使用同一编号。
 dlg.innerHTML='<div class="row"><h2>登记付款</h2>'+btn("关闭","close")+'</div><p>'+e(order.party+" · "+orderNumber(purchase))+' · 当前待付 '+readOnlyFinanceAmount(order.balance)+' 元</p><form id="supplierPaymentForm"><label>实际付出金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" max="'+yuan(order.balance)+'" step="0.01" required></label><label>实际付款日期<input name="date" type="date" value="'+e(fdate(new Date()))+'" max="'+e(fdate(new Date()))+'" required></label>'+paymentMethods()+'<label>备注<input name="notes" maxlength="300"></label><button type="submit">确认付款并登记</button><p role="status" class="notice" hidden></p></form>';
 const form=dlg.querySelector("#supplierPaymentForm");
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;
  const {amount,date,method,notes}=form.elements,input={value:amount.value,date:date.value,method:method.value,notes:notes.value};
  return persistReceiptForm(form,()=>{check(get(d,"purchases",id).supplier_id===supplierId,"往来单位未核实，请先核对原单");return recordFinancePayment(d,"purchase",id,input.value,input.method,input.notes,input.date,token);},()=>dlg.close());
 };
 dlg.open||dlg.showModal();
}
function canWriteReceiptAudit(){
 if(mode==="cloud")return typeof V3Cloud.hasBackupPrecheck==="function"&&V3Cloud.hasBackupPrecheck(); // Verified current owner/session/ledger, not just page mode.
 return mode==="demo";
}
function canReadReceiptAudit(){return canWriteReceiptAudit()||mode==="preview"||mode==="local"||mode==="demo";}
function receiptAuditAmount(fen){return typeof readOnlyFinanceAmount==="function"?readOnlyFinanceAmount(fen):ff(fen);}
function showCustomerReceiptHistory(id){
 if(!canReadReceiptAudit())return;
 const sale=get(d,"sales",id);
 const payments=d.payments.filter(p=>p.sale_id===id&&p.direction==="收入"&&!p.return_id); // 原始收款与撤销保留在本单历史。
 dlg.innerHTML='<div class="row"><h2>收款记录</h2>'+btn("关闭","close")+'</div><p>'+e(orderNumber(sale))+'</p>'+payments.map(p=>'<div class="panel"><p>'+e(p.occurred_on||"到账日待核")+' · '+receiptAuditAmount(cents(p.amount))+' 元 · '+e(p.method||"未记录")+'</p>'+(p.voided_at?'<p class="meta">已撤销 · '+e(dt(p.voided_at))+' · '+e(p.void_reason||"")+'</p>':(canWriteReceiptAudit()&&canVoidCustomerReceipt(d,p)?'<button type="button" class="secondary" data-void-receipt="'+e(p.id)+'">撤销误记</button>':""))+'</div>').join("")+(payments.length?"":'<p class="meta">这张单还没有收款记录。</p>');
 dlg.querySelectorAll("[data-void-receipt]").forEach(x=>x.onclick=()=>openVoidCustomerReceipt(id,x.dataset.voidReceipt)); // 撤销逐笔选择，不是一键清空。
 dlg.open||dlg.showModal();
}
function openVoidCustomerReceipt(saleId,paymentId){
 if(!canWriteReceiptAudit()||saving)return;
 const payment=get(d,"payments",paymentId);if(payment.sale_id!==saleId||!canVoidCustomerReceipt(d,payment)){appAlert("这笔收款当前不能直接撤销。");return;}
 dlg.innerHTML='<div class="row"><h2>撤销误记</h2>'+btn("关闭","close")+'</div><p>只有实际没收到这笔钱才撤销。原记录保留，不会退钱给客户。</p><p>原收款：'+receiptAuditAmount(cents(payment.amount))+' 元</p><form id="voidCustomerReceiptForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
 const form=dlg.querySelector("#voidCustomerReceiptForm");
 form.onsubmit=ev=>{ev.preventDefault();if(!form.reportValidity())return;const reason=form.elements.reason.value;return persistReceiptForm(form,()=>voidCustomerReceipt(d,paymentId,reason),()=>showCustomerReceiptHistory(saleId));};
}
async function persistReceiptForm(form,write,done){
 const button=form.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),status=form.querySelector('[role="status"]');
 if(button.disabled||!canWriteReceiptAudit())return; // 连点和回车不会保存两次。
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=message;}};
 button.disabled=true;if(close)close.disabled=true;report("正在保存…");
 try{
  if(syncPending)try{await syncPending;}catch(err){}
  if(!form.isConnected||!dlg.open||!canWriteReceiptAudit())return;
  const ok=await act(write,report,()=>{},true); // 校验最新余额，使用已有冲突保护。
  if(ok===true)done();else if(status.textContent==="正在保存…")report("保存未确认，请刷新核对后再试。");
 }catch(err){report(err?.message||"保存未确认，请稍后重试。");}
 finally{if(button.isConnected)button.disabled=false;if(close?.isConnected)close.disabled=false;}
}
function independentCustomerReceipt(payment){
 if(!payment||typeof payment.sale_id!=="string"||!payment.sale_id||payment.direction!=="收入"||payment.purchase_id||payment.return_id||payment.cancel_refund)return false;
 const token=value=>typeof value==="string"&&value.length>=16;
 const later=payment.receipt_source==="customer_reconciliation"&&token(payment.receipt_token)&&!payment.manual_cash_token;
 const manual=!payment.receipt_source&&!payment.receipt_token&&token(payment.manual_cash_token);
 if(!later&&!manual)return false;
 const value=cents(payment.amount);
 if(typeof payment.amount!=="number"||!Number.isSafeInteger(value)||value<=0||yuan(value)!==payment.amount||!["微信","支付宝","现金","银行转账","其他"].includes(payment.method))return false;
 try{return confirmedCashDate(payment.occurred_on).occurred_on===payment.occurred_on;}catch{return false;}
}
function canVoidCustomerReceipt(data,payment){
 const sale=data.sales.find(row=>row.id===payment?.sale_id);
 if(!sale||!["待发货","已发货"].includes(sale.status)||!independentCustomerReceipt(payment)||payment.voided_at)return false;
 if(typeof sale.customer_id!=="string"||!sale.customer_id.trim()||!data.customers.some(row=>row.id===sale.customer_id))return false;
 const shipments=data.shipments.filter(row=>row.sale_id===sale.id);
 if(sale.status==="待发货"?shipments.length!==0:shipments.length!==1||shipments[0].status!=="已发货")return false;
 const downstream=data.returns.filter(row=>row.sale_id===sale.id);
 if(downstream.some(row=>!["已拒绝","已撤回"].includes(row.status)))return false;
 const returnedIds=new Set(downstream.map(row=>row.id));
 return !data.payments.some(row=>!row.voided_at&&((row.sale_id===sale.id&&(row.direction==="支出"||row.cancel_refund))||returnedIds.has(row.return_id)));
}
function voidCustomerReceipt(data,paymentId,reason){
 return atomic(data,draft=>{
  const payment=get(draft,"payments",paymentId),note=String(reason??"").trim();
  check(note&&note.length<=300,"请填写撤销原因");
  if(payment.voided_at&&independentCustomerReceipt(payment))return paymentId;
  check(canVoidCustomerReceipt(draft,payment),"这笔收款不能直接撤销：可能已办理退货、原单取消或不是后续登记的收款。");
  payment.voided_at=stamp();payment.void_reason=note;
  return paymentId;
 });
}
function readCurrentMonthlyStatement(book,today){
 return buildMonthlyStatement(d,book,monthlyStatementUI.month||today.slice(0,7),today,{day:fdate,isDate:isCashDate,add:addCents}); // 与现金流水共用实际日期校验。
}
function monthlyOriginal(event){
 return ["sale","purchase","return"].includes(event.kind)?readOnlyOriginalButton(event.kind,event.id):""; // 无法确认原单时不造链接。
}
function renderMonthlyStatement(book,today,unconfirmed=[]){
 const month=monthlyStatementUI.month||today.slice(0,7), model=readCurrentMonthlyStatement(book,today); // 本月默认截至今天。
 const isCustomer=monthlyStatementUI.side==="customer",side=model.sides[monthlyStatementUI.side],group="monthly-"+monthlyStatementUI.side; // 两类往来不相抵。
 const {range}=model,ending=range.isCurrent?"截至今天":"月末余额";
 const fields=isCustomer?[["party","客户"],["opening","月初余额"],["newOrders","本期销售"],["credits","退货／取消"],["paid","实际收款"],["refunds","实际退款"],["closing",ending]]:
 [["party","供货商"],["opening","月初待付"],["newOrders","本期进货"],["paid","实际付款"],["closing",range.isCurrent?"截至今天":"月末待付"]];
 const relevant=model.unknown.filter(row=>!row.side||row.side===monthlyStatementUI.side); // 未归属单据在两边提醒，不计入任何一边的金额。
 const sortKeys=Object.fromEntries(fields.map(([key])=>[key,row=>row[key]]));
 const rows=businessListSorted(group,side.rows,sortKeys).map(row=>financeAdaptiveRow(fields,[...fields.map(([key])=>key==="party"?e(row.party):readOnlyFinanceAmount(row[key],key==="closing"&&row[key]!==0)),'<button type="button" class="secondary" data-monthly-party="'+e(row.id)+'">明细</button>'],i=>i>0&&i<fields.length)).join(""); // 保留原排序与逐笔明细。
 const total=financeAdaptiveRow(fields,[...fields.map(([key])=>'<strong>'+(key==="party"?"合计":readOnlyFinanceAmount(side[key],key==="closing"&&side[key]!==0))+'</strong>'),""],i=>i>0&&i<fields.length); // 末尾合计不参与排序。
 const refundWarning=isCustomer&&unconfirmed.length?'<p class="meta">有退款金额口径待核。此表仍按退货原单和实际退款记录计算。 <button type="button" class="secondary" data-ro-tab="unconfirmed">查看待核</button></p>':""; // 不把此表当成退款规则已经确认。
 const warning=relevant.length?'<details class="panel" id="monthlyNeedsReview"><summary>有 '+relevant.length+' 笔资料待核，未计入上述余额</summary>'+financeTable(["对象","事项","金额","原单"],relevant.map(row=>'<tr><td>'+e(row.party)+'</td><td>'+e(row.label)+' · 日期、归属或原额待核</td><td>'+readOnlyFinanceAmount(row.amount,true)+'</td><td>'+monthlyOriginal(row)+'</td></tr>'))+'</details>':""; // 未知日期保留可查，不能显示为已结账。
 return '<div class="finance-preview-title"><h2>按月对账</h2></div><label>对账月份<input id="monthlyStatementMonth" type="month" value="'+e(month)+'" max="'+e(today.slice(0,7))+'"></label>'+
 '<p class="meta" id="monthlyStatementRange">'+e(range.from+" 至 "+range.to)+(range.isCurrent?'（截至今天）':'（截至月底）')+'</p>'+
 '<div class="actions">'+[["customer","客户往来"],["supplier","供货商往来"]].map(([key,label])=>'<button type="button" class="secondary" data-monthly-side="'+key+'" aria-pressed="'+(monthlyStatementUI.side===key)+'">'+label+'</button>').join("")+'</div>'+
 '<p class="meta">'+(isCustomer?'余额为净额：正数待收，负数为预收或待退，与顶部按单统计的客户欠款不同。':'待付按进货和实际付款统计，不代表已安排付款。')+' 按已知日期计算，不自动结账。</p>'+
 '<div class="finance-profit-scroll finance-adaptive-list finance-monthly-adaptive" role="region" aria-label="月度对账一览" tabindex="0" data-monthly-layout="'+e(monthlyStatementUI.side)+'"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">'+fields.map(([key,label])=>businessListHead(group,key,label)).join("")+'<th scope="col">原单</th></tr></thead><tbody role="rowgroup">'+rows+'</tbody><tfoot role="rowgroup">'+total+'</tfoot></table></div>'+
 (rows?"":'<p class="meta">所选范围内没有已知往来或结转余额。</p>')+warning+refundWarning; // 仅在实际无已知数据时显示空状态。
}
function wireMonthlyStatement(book,today){
 if(readOnlyFinanceState.tab!=="monthly")return; // 只为该栏目绑定事件。
 const month=document.getElementById("monthlyStatementMonth");
 month.onchange=()=>{
  try{monthlyStatementBounds(month.value,today,isCashDate);monthlyStatementUI.month=month.value;renderTestFinanceReadOnly();}
  catch(err){month.value=monthlyStatementUI.month||today.slice(0,7);appAlert(err.message);} // 不允许空月份或未来月份。
 };
 root.querySelectorAll("[data-monthly-side]").forEach(button=>button.onclick=()=>{monthlyStatementUI.side=button.dataset.monthlySide;renderTestFinanceReadOnly();}); // 客户和供货商分别看。
 wireBusinessListSort(root,"monthly-"+monthlyStatementUI.side,()=>{
  const left=root.querySelector(".finance-profit-scroll")?.scrollLeft||0;renderTestFinanceReadOnly();
  const next=root.querySelector(".finance-profit-scroll");if(next)next.scrollLeft=left; // 手机排序保留所看的列。
 });
 root.querySelectorAll("[data-monthly-party]").forEach(button=>button.onclick=()=>{
  const model=readCurrentMonthlyStatement(book,today),row=model.sides[monthlyStatementUI.side].rows.find(x=>x.id===button.dataset.monthlyParty);
  if(!row)return;
  const events=row.events.map(event=>'<tr><td>'+e(event.date)+'</td><td>'+e(event.label)+'</td><td>'+readOnlyFinanceAmount(event.movement,event.movement<0)+'</td><td>'+monthlyOriginal(event)+'</td></tr>'); // 原单、冲减、实收当然按本期实际日期。
  dlg.innerHTML='<div class="row"><h2>'+e(row.party)+' · 对账明细</h2>'+btn("关闭","close")+'</div><p class="meta">'+e(model.range.from+" 至 "+model.range.to)+'</p><p>月初余额 '+readOnlyFinanceAmount(row.opening)+' · 截至余额 '+readOnlyFinanceAmount(row.closing)+'</p>'+
   (events.length?'<div class="finance-reference finance-preview-flow-table">'+financeTable(["日期","事项","余额变动","原单"],events)+'</div>':'<p class="meta">这段时间没有发生额，余额来自月初结转。</p>'); // 月初结转无本期发生时也可查。
  dlg.querySelectorAll("[data-ro-doc]").forEach(control=>control.onclick=()=>{try{showBusinessReceipt(control.dataset.roDoc,control.dataset.roId);}catch(err){appAlert("这张原单无法打开，请到业务记录核对。");}}); // 沿用现有原单格式。
  if(!dlg.open)dlg.showModal();
 });
}
function shipmentSupplierMatcher(data){
 const source=lotSupplierLookup(data);
 return (lines,supplier)=>!supplier||lines.some(line=>String(source(line.lot_id))===supplier);
}
function navWrite(state,replace=false){navState=state;try{history[replace?"replaceState":"pushState"](state,"",location.href)}catch(err){}}
function navSnapshot(layer="",depth=0){return {shoeNav:navSession,screen,filter:typeof filter==="string"?filter:"all",shipFilter:shipFilterKey,returnFilter:returnView,layer,depth}}
function resetNavigation(){navClosePending=null;draftTouched=false;if(mode==="gate"){navSession="";navState=null;return}navSession=appRandomUUID();navWrite(navSnapshot("",0),true)}
function rememberScreen(){if(mode==="gate"||!navSession)return;if(!navState||navState.screen!==screen){draftTouched=false;navWrite(navSnapshot("",(navState?.depth||0)+1));return}if(!navState.layer&&(screen==="records"&&navState.filter!==filter||screen==="ship"&&navState.shipFilter!==shipFilterKey||screen==="return"&&navState.returnFilter!==returnView)){navWrite(navSnapshot("",navState.depth),true)}}
function mayLeaveDraft(){return !draftTouched||!["purchase","sale"].includes(screen)||appConfirm("当前单据尚未保存，返回会丢弃未保存的输入。确定返回吗？")}
function navigationDialog(view,layer){if(!view||view.dataset.navBound)return;view.dataset.navBound="1";const show=view.showModal.bind(view);view.showModal=function(){const wasOpen=view.open;show();if(!wasOpen&&mode!=="gate"&&navSession&&navState?.layer!==layer){navWrite(navSnapshot(layer,(navState?.depth||0)+1))}};view.addEventListener("close",()=>{if(mode==="gate"||view.open||navClosePending===layer||navState?.layer!==layer||history.state?.shoeNav!==navSession)return;navClosePending=layer;try{history.back()}catch(err){navClosePending=null;navWrite(navSnapshot("",Math.max(0,navState.depth-1)),true)}})}
function appBack(){const workLeave=document.getElementById("supplierWorkLeave");if(workLeave?.open&&!saving){workLeave.close();return}if(saving){appAlert("正在保存，请稍候再返回。");return}const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open){wheel.close();return}const zoom=document.getElementById("textZoom");if(zoom?.open){zoom.close();return}if(dlg.open){dlg.close();return}if(mode==="gate")return;if(navState?.depth>0&&history.state?.shoeNav===navSession){history.back();return}if(screen!=="home")route("home")}
function validData(x){return!!x&&TABLES.every(t=>Array.isArray(x[t]))}
function blankData(){const x=empty();x.shops.push({id:SHOP,name:"我的档口",environment:"production"});return x}
function purchaseEntryLabel(){return typeof openSavedSupplierOrder==="function"?"订货入库":"进货入库";}
function lockUI(on){saving=on,root.inert=on,nav.inert=on,document.getElementById("account").disabled=on}
function act(fn,feedback,afterSave,renderAfter=true){const report=feedback||(message=>appAlert(message));if(mode!=="demo"&&V3Cloud.loginDeadline()&&Date.now()>=V3Cloud.loginDeadline()){checkLoginDeadline();return}if(saving||!d){feedback&&report("另一项保存尚未结束，请稍后再试");return}if(syncing){report("正在读取数据库，请稍后再点保存");return}if(cloudBlocked){report("正在重新连接数据库，请稍后再试"),syncCloud(!0);return}let old;const store=mode==="demo"?V3Demo:V3Cloud;try{old=appCloneData(d),fn()}catch(err){old&&(d=old),report(err.message);return}if(mode==="preview"){afterSave&&afterSave();if(renderAfter)render();return Promise.resolve(!0)}return lockUI(!0),document.getElementById("cloudStatus").textContent="正在保存…",store.save(d).then(()=>(document.getElementById("cloudStatus").textContent=mode==="demo"?"公开体验 · 已保存":"已保存至云端",afterSave&&afterSave(),renderAfter&&render(),!0),err=>(d=old,cloudBlocked=!0,document.getElementById("cloudStatus").textContent="保存未确认，正在自动恢复",feedback?report("保存未确认："+(err.message||"连接异常")+"。输入已保留，请核对后重试。"):appAlert(err.message+"。未确认的操作不会显示为成功，系统会自动重新读取，请核对。"),afterSave||render(),!1)).finally(()=>{lockUI(!1),cloudBlocked&&syncCloud(!0)})}
function startWork(next,data){if(!validData(data))throw Error("云端资料格式不正确");mode=next,d=hydrateOrderNumbers(data),stockQuery=emptyStockQuery(),pendingRefresh=!1,screen="home",cloudBlocked=!1,resetNavigation(),document.getElementById("account").textContent=next==="preview"?"退出预览":"退出",document.getElementById("account").hidden=!1,nav.hidden=!1,document.getElementById("cloudStatus").textContent=next==="cloud"?"云端已连接":next==="preview"?"临时试用 · 退出不保留":"公开体验 · 仅限虚构资料",render();if(ownerMode())mountTestOwnerManagementButton()}
function passkeyFriendlyError(err){if(err?.name==="NotAllowedError"||err?.name==="AbortError")return "通行密钥验证取消或未完成。也可以用密码登录。";if(err?.name==="InvalidStateError")return "这台设备可能已开通过通行密钥，请试试用它登录。";return err?.message||"暂时无法使用通行密钥。"}
function showPasskeySetup(visible){const b=document.getElementById("passkeySetup");if(!b)return;b.hidden=!(visible&&V3Cloud.canUsePasskeys());b.onclick=openPasskeySetup}
function openPasskeySetup(){if(saving||!V3Cloud.canUsePasskeys())return;dlg.innerHTML='<div class="row"><h2>开通通行密钥</h2>'+btn("关闭","close")+'</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。</p><button id="createPasskey" type="button">开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';const b=dlg.querySelector("#createPasskey"),status=dlg.querySelector("#passkeySetupStatus");b.onclick=async()=>{b.disabled=true;status.textContent="请在手机上确认…";try{await V3Cloud.enrollPasskey();if(!status.isConnected)return;status.textContent="已开通。下次可以用通行密钥登录。";b.hidden=true}catch(err){if(status.isConnected)status.textContent=passkeyFriendlyError(err)}finally{b.disabled=false}};dlg.open||dlg.showModal()}
function cancelLoginDeadlineTimer(){clearTimeout(loginDeadlineTimer);const note=document.getElementById("loginDeadlineNote");if(note)note.hidden=true}
function checkLoginDeadline(){cancelLoginDeadlineTimer();const deadline=V3Cloud.loginDeadline();if(!deadline)return;const remaining=deadline-Date.now();const note=document.getElementById("loginDeadlineNote");if(remaining<=0){if(saving||syncing){loginDeadlineTimer=setTimeout(checkLoginDeadline,250);return}V3Cloud.expireLogin();if(dlg.open)dlg.close();const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open)wheel.close();authGate();const status=document.getElementById("authMsg");if(status)status.textContent="本次登录已满 1 小时，请重新登录。";return}if(remaining<=120000&&note){note.hidden=false;note.textContent="登录即将到期，请先保存正在填写的单据。"}loginDeadlineTimer=setTimeout(checkLoginDeadline,Math.max(1,remaining>120000?remaining-120000:remaining))}
async function completeCloudSignIn(user){checkLoginDeadline();startPersonalAppearance(user?.id||null);const exists=await V3Cloud.status();if(exists===false)newShopGate();else unlockGate(exists);showPasskeySetup(true)}
async function warehouseRpc(name,args){
 return warehouseAuth.rpc(name,args,warehouseGuest);
}
function acceptWarehouse(x){
 if(!x||!Number.isInteger(x.revision)||!Array.isArray(x.stock)||!Array.isArray(x.orders))throw Error("库房数据格式不正确");
 warehouseSnapshot=x;
 const safe=empty();
 if(Array.isArray(x.suppliers))safe.suppliers=x.suppliers.map(({id,name})=>({id,name}));
 x.stock.forEach((r,i)=>{const id="w-"+i;safe.products.push({id,sku:r.model,name:r.product_name||"",category:r.category});safe.variants.push({id,product_id:id,color:r.color,size:r.size});});
 x.orders.forEach(o=>{
  safe.sales.push({id:o.id,doc_no:o.number,status:o.status,created_at:o.created_at||o.date||"",warehouse_notified_at:o.date||"test",whItems:o.items,recipient:o.recipient||"",phone:o.phone||"",delivery_address:o.delivery_address||""});
  if(o.shipment)safe.shipments.push({id:o.id,doc_no:o.shipment,sale_id:o.id,shipped_at:o.shipped_at||o.date||""});
 });
 d=safe;
}
function warehouseAllocationMatches(original,enriched){
 const matchCondition=Array.isArray(original)&&original.every(r=>typeof r?.condition==="string"&&r.condition);
 const totals=rows=>{
  if(!Array.isArray(rows)||!rows.length)return null;
  const map=new Map();
  for(const r of rows){
   if(!r?.model||!r.color||r.size==null||String(r.size)===""||!Number.isSafeInteger(r.qty)||r.qty<1)return null;
   const key=JSON.stringify([String(r.model),String(r.color),String(r.size),matchCondition?String(r.condition||""):""]),n=(map.get(key)||0)+r.qty;
   if(!Number.isSafeInteger(n))return null;map.set(key,n);
  }
  return map;
 };
 const a=totals(original),b=totals(enriched);
 return !!a&&!!b&&a.size===b.size&&[...a].every(([key,n])=>b.get(key)===n);
}
function warehouseIncompleteAllocation(snapshot){return (snapshot?.orders||[]).filter(o=>o.supplierAllocationIncomplete).map(o=>o.id).sort().join("|");}
async function readWarehouseWithSuppliers(){
 const [base,response]=await Promise.all([warehouseRpc("read",{}),
  fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_guest_warehouse_supplier_labels",{
   method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:"{}"
  }).then(r=>r.ok?r.json():null).catch(()=>null)]);
 if(!base)return base;
 if(response?.revision!==base.revision||!Array.isArray(response?.stock)||!Array.isArray(response?.suppliers))
  return {...base,orders:base.orders.map(row=>({...row,supplierAllocationIncomplete:true})),supplierDataReady:false};
 const productKey=x=>JSON.stringify([x.model||"",x.color||"",String(x.size??""),x.category||""]);
 const byKey=new Map(response.stock.map(row=>[productKey(row),row]));
 const stock=base.stock.map(row=>{
  const safe=byKey.get(productKey(row));
  return safe?{...row,product_name:safe.product_name,by_supplier:safe.by_supplier,lots:safe.lots}:row;
 });
 const orders=base.orders.map(row=>{
  const items=Object.hasOwn(response.orders||{},row.id)?response.orders[row.id]:null;
  if(!warehouseAllocationMatches(row.items,items))return {...row,supplierAllocationIncomplete:true};
  return {...row,items,supplierAllocationIncomplete:items.some(item=>!item.supplier_id||!item.supplier_name)};
 });
 return {...base,stock,orders,suppliers:response.suppliers,supplierDataReady:true};
}
async function startWarehouse(status){
 if(warehouseLoading)return;
 warehouseLoading=true;status.textContent="正在打开库房…";
 try{
  acceptWarehouse(await readWarehouseWithSuppliers());
  V3Cloud.clear();V3Demo.clear();mode="warehouse";screen="home";stockQuery=emptyStockQuery();shipFilterKey="all";resetNavigation();
  document.body.dataset.warehouse="1";nav.hidden=false;
  document.getElementById("account").hidden=false;document.getElementById("account").textContent="退出";
  document.getElementById("cloudStatus").textContent="测试版 · 库房";
  startPersonalAppearance(warehouseAuth.appearanceUid?.()||null,"warehouse");render();window.scrollTo(0,0);
 }catch(err){status.textContent=err.message;}finally{warehouseLoading=false;}
}
function warehouseLogin(){
 root.innerHTML='<section class="panel auth-panel"><h1>库房登录</h1><form id="warehouseLogin"><label>用户名<input name="username" maxlength="32" autocomplete="username" autocapitalize="none"></label><label>密码<input name="password" type="password" maxlength="72" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="warehouseGuestLogin">免用户名密码登录</button></div><p class="meta" role="status"></p></form></section>';
 mountLoginIssueLink();
 const f=root.querySelector("form"),note=f.querySelector("[role=status]"),buttons=[...f.querySelectorAll("button")];
 async function open(guest){
  if(buttons.some(x=>x.disabled))return;
  buttons.forEach(x=>x.disabled=true);note.textContent="正在登录…";
  try{
   if(guest)await warehouseAuth.logout();
   else await warehouseAuth.login(f.elements.username.value,f.elements.password.value);
   warehouseGuest=guest;f.reset();
   await startWarehouse(note);
  }catch(err){note.textContent=err.message;}
  finally{buttons.forEach(x=>x.disabled=false);}
 }
 f.onsubmit=ev=>{ev.preventDefault();void open(false);};
 f.querySelector("#warehouseGuestLogin").onclick=()=>void open(true);
}
async function syncWarehouse(){
 if(warehouseLoading||warehouseConfirming||document.hidden||dlg.open)return;
 warehouseLoading=true;
 try{
  const x=await readWarehouseWithSuppliers();
  if(mode!=="warehouse"||!x||x.revision===warehouseSnapshot?.revision&&Boolean(x.supplierDataReady)===Boolean(warehouseSnapshot?.supplierDataReady)&&warehouseIncompleteAllocation(x)===warehouseIncompleteAllocation(warehouseSnapshot))return;
  acceptWarehouse(x);refreshView();
 }catch(err){if(mode==="warehouse")document.getElementById("cloudStatus").textContent=err.message;}
 finally{warehouseLoading=false;}
}
function warehouseDesc(x){return [x.model,x.product_name,x.color,x.size].filter(Boolean).join(" · ");}
function warehouseStockLabel(v){return warehouseDesc(warehouseSnapshot.stock[Number(v.id.slice(2))]);}
function warehouseStockDetail(id){
 const raw=warehouseSnapshot.stock[Number(id.slice(2))];if(!raw)return;
 const row=stockBySupplier(d,stockQuery.supplier).find(x=>x.id===id)||raw;
 const names=(row.by_supplier||[]).map(x=>d.suppliers.find(s=>s.id===x.id)?.name).filter(Boolean);
 const lots=(raw.lots||[]).filter(x=>!stockQuery.supplier||x.supplier_id===stockQuery.supplier);
 const batches=lots.length?'<h3>库存批次</h3>'+lots.map(x=>'<div class="record"><b>'+e(x.supplier_name||"未记录供货商")+'</b><p>'+
  e([x.purchase_no,x.box_no?"第 "+x.box_no+" 箱":"",x.arrival?recordDateKey(x.arrival):"",x.condition].filter(Boolean).join(" · "))+
  '</p><small>实物 '+e(x.physical)+' · 锁定 '+e(x.reserved)+' · 可用 '+e(x.available)+' 双</small></div>').join(""):"";
 dlg.innerHTML='<style>#detail .detail-field{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee}#detail .detail-field b{text-align:right;overflow-wrap:anywhere}</style><div class="row"><h2>库存商品详情</h2>'+btn("关闭","close")+'</div><p><b>'+e(warehouseDesc(row))+'</b></p>'+
 warehouseDetailField("供货商",names.join("、")||(warehouseSnapshot.supplierDataReady?"未记录":"暂未加载"))+
 warehouseDetailField("鞋类",row.category)+warehouseDetailField("实物库存",row.physical+" 双")+
 warehouseDetailField("锁定库存",row.reserved+" 双")+warehouseDetailField("可用库存",row.available+" 双")+
 warehouseDetailField("折价库存",row.discounted+" 双")+warehouseDetailField("库存成本","***")+batches;
 dlg.showModal();
}
function collectWarehouseLogistics(container){
 const result={};
 for(const [key] of warehouseLogisticsFields){
  const input=container.querySelector('[data-wh-logistics="'+key+'"]'),value=input.value.trim();
  if(!value)continue;
  if(key==="freight_fen"){
   const match=/^([0-9]{1,8})(?:[.,]([0-9]{1,2}))?$/.exec(value);
   if(!match){input.focus();throw Error("实际运费请输入非负金额，最多两位小数。");}
   result[key]=Number(match[1])*100+Number((match[2]||"").padEnd(2,"0"));
  }else result[key]=value;
 }
 return result;
}
function warehouseEvidencePreview(host,value){
 if(!host?.isConnected)return;host.replaceChildren();
 const rows=warehouseLogisticsFields.flatMap(([key,label])=>{
  const field=value?.[key];
  if(key==="freight_fen")return Number.isSafeInteger(field)&&field>=0?[[label,(field/100).toFixed(2)]]:[];
  return typeof field==="string"&&field?[[label,field]]:[];
 });
 if(!rows.length&&!value?.note&&!value?.photo){host.textContent="未填写物流信息。";return;}
 host.insertAdjacentHTML("beforeend",rows.map(([label,field])=>warehouseDetailField(label,field)).join(""));
 if(value.note){const p=document.createElement("p");p.textContent="物流备注："+value.note;p.style.whiteSpace="pre-wrap";host.append(p);}
 if(typeof value.photo==="string"&&value.photo.length<=320000&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.photo)){
  const img=document.createElement("img");img.alt="发货照片";img.style.maxWidth="100%";img.style.maxHeight="320px";img.src="data:image/jpeg;base64,"+value.photo;host.append(img);
 }
}
async function requestOwnerShipmentLogistics(endpoint,body){
 const prefix=testOwnerToken?"inventory_v3_warehouse_test_":"inventory_v3_guest_warehouse_";
 const r=await fetch(testOwnerApiUrl+"/rest/v1/rpc/"+prefix+endpoint,{method:"POST",
  headers:{apikey:testOwnerApiKey,...(testOwnerToken?{Authorization:"Bearer "+testOwnerToken}:{}),"Content-Type":"application/json"},
  body:JSON.stringify(body),cache:"no-store"});
 if(!r.ok)throw Error("暂时无法读取");
 return r.json();
}
async function loadWarehouseEvidence(host,sale,owner=false){
 if(!host)return;
 try{
  if(!owner){warehouseEvidencePreview(host,await warehouseRpc("evidence",{p_sale:sale}));return;}
  warehouseEvidencePreview(host,await requestOwnerShipmentLogistics("evidence",{p_sale:sale}));
 }catch{if(host.isConnected)host.textContent="暂时无法读取物流信息。";}
}
async function warehousePhotoBase64(file){
 if(!file)return "";
 if(file.size>16000000||!file.type.startsWith("image/"))throw Error("请选择不超过 16 MB 的图片。");
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error("照片打不开，请换一张。"));image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>60000000)throw Error("照片尺寸太大，请换一张。");
  const c=document.createElement("canvas"),ctx=c.getContext("2d");if(!ctx)throw Error("这台设备暂时无法处理照片。");
  for(const max of [1024,800,640]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   c.width=Math.max(1,Math.round(image.naturalWidth*scale));c.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
   const encoded=c.toDataURL("image/jpeg",0.72);
   if(encoded.startsWith("data:image/jpeg;base64,")&&encoded.length<=320023)return encoded.slice(23);
  }
  throw Error("照片压缩后仍太大，请换一张。");
 }finally{URL.revokeObjectURL(url);}
}
function shoeConfirmMark(button,label){
 const check=button.ownerDocument.createElement("span");
 check.setAttribute("aria-hidden","true");check.className="shoe-action-check";check.textContent="✓";
 button.classList.add("shoe-action-committed");button.replaceChildren(check,button.ownerDocument.createTextNode(label));button.disabled=true;
}
function warehouseShipEvidence(id,button){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 if(order.supplierAllocationIncomplete){appAlert("供货商配货分配未核实，请刷新后再确认发货。");return;}
 const fields=warehouseLogisticsFields.map(([key,label,max,keyboard])=>'<label>'+e(label)+'<input data-wh-logistics="'+key+'" maxlength="'+max+'"'+(keyboard?' inputmode="'+keyboard+'"':'')+' autocomplete="off"></label>').join("");
 dlg.innerHTML='<div class="row"><h2>确认发货</h2>'+btn("关闭","close")+'</div><p>'+e(order.number)+'</p>'+warehouseDeliveryFields(order)+'<p class="meta">以下物流信息全部选填。测试版请勿上传真实面单或客户资料。</p>'+fields+'<label>发货照片<input type="file" accept="image/*" id="whPhoto"></label><label>物流备注<textarea id="whNote" maxlength="500" placeholder="例如：分两箱发出"></textarea></label><button type="button" id="whSave">确认发货</button><p class="meta" role="status"></p>';
 const go=dlg.querySelector("#whSave"),photo=dlg.querySelector("#whPhoto"),note=dlg.querySelector("#whNote"),
  status=dlg.querySelector("[role=status]"),close=dlg.querySelector('[data-action="close"]');
 const inputs=[go,photo,note,close,button,...dlg.querySelectorAll("[data-wh-logistics]")];
 const disable=value=>{for(const input of inputs)input.disabled=value;};
 const cancel=e=>{if(warehouseConfirming)e.preventDefault();};
 dlg.addEventListener("cancel",cancel);dlg.addEventListener("close",()=>{dlg.removeEventListener("cancel",cancel);void syncWarehouse();},{once:true});
 let committed=false;
 go.onclick=async()=>{
  if(warehouseConfirming||committed||go.disabled)return;
  let logistics;
  try{logistics=collectWarehouseLogistics(dlg);}catch(err){status.textContent=err.message;return;}
  warehouseConfirming=true;disable(true);status.textContent="正在保存…";
  try{
   const photoData=await warehousePhotoBase64(photo.files[0]);
   const result=await warehouseRpc("ship_logistics",{p_sale:id,p_revision:warehouseSnapshot.revision,p_note:note.value.trim(),p_photo_base64:photoData,p_logistics:logistics});
   if(result.status==="saved"){
    committed=true;
    shoeConfirmMark(go,"已发货");
    status.textContent="发货已保存。关闭后刷新一览。";
   }
   else status.textContent=({already_shipped:"这张单已经发货，本次没有重复保存。",invalid_photo:"照片格式不正确，请换一张。",note_too_long:"物流备注不能超过 500 个字。",conflict:"订单已更新，请重新核对后再确认。",rate:"提交太频繁，请稍后重试。",stock_short:"实际库存不足。",invalid_logistics:"物流信息格式不正确。",invalid_freight:"实际运费请输入非负金额，最多两位小数。"})[result.status]||"发货未保存，已填内容保留，请重试。";
  }catch(err){status.textContent=err.message;}
  finally{
   warehouseConfirming=false;
   if(committed){close.disabled=false;close.focus({preventScroll:true});}
   else disable(false);
  }
 };
 dlg.open||dlg.showModal();
}
function warehouseDetailField(label,value){
 return '<div class="detail-field"><span>'+e(label)+'</span><b>'+e(value||"未填写")+'</b></div>';
}
function warehouseDeliveryFields(order){
 return warehouseDetailField("收货人",order.recipient)+warehouseDetailField("电话",order.phone)+warehouseDetailField("收货地址",order.delivery_address);
}
function warehousePickDetail(id){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 const saved=order.sales_ticket;
 const ticket=saved?{...saved,date:fdate(saved.when)||"日期未记录",stamp:SLIP_TYPES.sale.stamp}:
  {number:order.number,party:"未存原单快照",date:order.date||"日期未记录",legacy:true,
   lines:order.items.map(x=>({sku:x.model,color:x.color,size:x.size,qty:x.qty}))};
 // 供货批次是发货辅助信息，不写进销售快照；保留每个型号和尺码对应的供货商。
 const supplierRows=[...new Set(order.items.map(row=>[
  [row.model,row.color,row.size].filter(Boolean).join(" · "),
  row.supplier_name||(warehouseSnapshot.supplierDataReady?"未记录":"暂未加载")
 ].join("：")))];

 const controls='<div class="row receipt-controls"><span>库房查看 · '+e(order.status)+
  '</span>'+btn("关闭","close")+'</div>';
 const logistics=(order.shipment?warehouseDetailField("发货单号",order.shipment):"")+
  (order.shipped_at?warehouseDetailField("发货时间",dt(order.shipped_at)):"")+
  (supplierRows.length?'<details><summary>供货商</summary>'+supplierRows.map(row=>'<div>'+e(row)+'</div>').join("")+'</details>':"");
 dlg.innerHTML=controls+salesThermalMarkup(null,{...order,ticket},true,{warehouse:true})+logistics+
  (order.status==="已发货"?'<div data-wh-evidence>正在读取物流信息…</div>':"");
 dlg.showModal();
 dlg.scrollTop=0;
 if(order.status==="已发货")void loadWarehouseEvidence(dlg.querySelector("[data-wh-evidence]"),id);
}
async function warehouseShip(id,button){
 if(!warehouseConfirming)warehouseShipEvidence(id,button);
}
function makeWarehouseOwnerApi({url,key,getAccessToken,request=fetch}){
 return async (action, fields={})=>{
  const token=await getAccessToken();
  if(!token)throw Error("请先用有权限的店主账号登录。");
  const controller=appAbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await request(url+"/functions/v1/warehouse-test-accounts",{
    method:"POST",cache:"no-store",signal:controller.signal,headers:{apikey:key,Authorization:"Bearer "+token,
     "Content-Type":"application/json"},body:JSON.stringify({...fields,action})
   });
   if(r.status===401||r.status===403)throw Error("请用有权限的店主账号重新登录。");
   if(r.status===429)throw Error("操作太频繁，请稍后再试。");
   if(r.status===400){
    const reply=await r.json().catch(()=>null);
    if(reply?.error==="invalid_username")throw Error("用户名格式不正确，请检查。");
    if(reply?.error==="invalid_password")throw Error("密码至少 12 个字符，首尾不能有空格。");
   }
   if(!r.ok)throw Error("操作未确认，请先刷新账号列表再重试。");
   return await r.json();
  }catch(error){
   if(error.name==="AbortError"||error instanceof TypeError)throw Error("账号服务连接超时或中断，请先刷新账号列表再试。");
   throw error;
  }finally{clearTimeout(timeout);}
 };
}
function mountWarehouseAccounts(root,{call,confirmDisable=globalThis.confirm?.bind(globalThis)}){
 const doc=root.ownerDocument;
 let busy=false, editing=null, rows=[];
 const node=(tag,label)=>{const x=doc.createElement(tag);if(label!==undefined)x.textContent=label;return x;};
 const button=(label)=>{const x=node("button",label);x.type="button";return x;};
 const section=node("section"),title=node("h2","库房账号管理"),status=node("p",""),list=node("ul"),form=node("form");
 status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 status.style.marginTop="8px";status.style.minHeight="1.4em";form.noValidate=true;
 const username=node("input"),password=node("input");
 username.name="username";username.autocomplete="off";username.maxLength=32;username.autocapitalize="none";username.spellcheck=false;username.required=true;
 password.name="password";password.type="password";password.autocomplete="new-password";password.required=true;
 const nameLabel=node("label","用户名"),passLabel=node("label","密码（至少 12 个字符）");
 nameLabel.append(username);passLabel.append(password);
 const save=button("新建账号");save.type="submit";
 const cancel=button("取消重置");cancel.hidden=true;
 const refresh=button("刷新账号列表");
 const hint=node("p","用户名用 3–32 个英文字母、数字、点、下划线或短横线；第一位须是字母或数字。密码至少 12 个字符。");
 hint.className="meta";
 form.append(nameLabel,passLabel,save,cancel,status);
 section.append(title,hint,form,refresh,list);root.replaceChildren(section);
 function lock(flag){busy=flag;for(const b of section.querySelectorAll("button,input"))b.disabled=flag||(b===username&&editing!==null);}
 function edit(name){
  editing=name;username.value=name??"";username.disabled=busy||!!name;password.value="";
  save.textContent=name?"保存新密码":"新建账号";cancel.hidden=!name;
 }
 function show(data){
  if(!Array.isArray(data))throw Error("账号列表暂时无法读取。");
  rows=data.filter(a=>typeof a.username==="string"&&["active","resetting","disabled"].includes(a.state));
  list.replaceChildren();
  if(rows.length===0)list.append(node("li","还没有库房账号。"));
  for(const a of rows){
   const row=node("li"),state={active:"启用",resetting:"重置未完成",disabled:"已停用"}[a.state];
   row.append(node("span",a.username+" · "+state));
   if(a.state==="active"){const reset=button("重置密码");reset.onclick=()=>{edit(a.username);password.focus();};row.append(reset);}
   if(a.state!=="disabled"){
    const disable=button("停用");
    disable.onclick=()=>{if(!busy&&confirmDisable?.("停用后，"+a.username+" 将不能继续使用库房账号。确定停用？"))
     void job(async()=>{await call("disable",{username:a.username});if(editing===a.username)edit(null);await load();},"账号已停用。");};
    row.append(disable);
   }
   list.append(row);
  }
 }
 async function load(){show(await call("list"));}
 async function job(run,done="",working="正在读取账号列表…"){
  if(busy)return;
  lock(true);status.textContent=working;
  try{const result=await run();status.textContent=typeof result==="string"?result:done;}
  catch(e){status.textContent=e?.message||"操作暂时无法确认。";}
  finally{lock(false);}
 }
 refresh.onclick=()=>void job(load);
 cancel.onclick=()=>edit(null);
 form.onsubmit=e=>{
  e.preventDefault();
  if(busy)return;
  const name=(editing??username.value).trim().toLowerCase(),secret=password.value,operation=editing?"reset":"create";
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)){username.focus();status.textContent="用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。";return;}
  if(secret.length<12||new TextEncoder().encode(secret).length>72||secret.trim()!==secret){password.focus();status.textContent="密码至少 12 个字符，且首尾不能有空格。";return;}
  if(operation==="create"&&rows.some(a=>a.username===name)){username.focus();status.textContent="这个用户名已存在，请换一个。";return;}
  const resultText=operation==="create"?"已创建库房账号："+name+"。":"密码已重置，请用新密码登录。";
  void job(async()=>{
   await call(operation,{username:name,password:secret});edit(null);
   try{await load();}catch{return resultText+"账号列表暂未刷新，可以点「刷新账号列表」。";}
  },resultText,operation==="create"?"正在创建库房账号…":"正在重置密码…");
 };
 return {ready:job(load)};
}
function applyAppearance(snapshot){
 const {effective:p}=snapshot,html=document.documentElement;
 Object.assign(html.dataset,{uiShell:"1",uiTheme:p.effectiveTheme,uiDensity:p.density,uiFont:p.font});
 document.body.dataset.interfaceTextSize=p.font==="small"?"compact":p.font;
 // Legacy sales skin is a temporary compatibility bridge, until the common
 // form layout is migrated. Old global localStorage keys are never used.
 const app=document.getElementById("app");if(app)app.dataset.saleDemoTheme=p.effectiveTheme==="blue"?"windows":"mac";
}
function startPersonalAppearance(uid,kind="owner"){
 // A verified ID is only used to segregate local preferences; it is never a role or permission.
 appearanceAccountUid=typeof uid==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)?uid:"";
 appearanceAccountKind=kind;if(appearanceAccountUid){appearanceActiveGuestKey="";personalAppearance.enter({env:"prod",kind:"account",uid:appearanceAccountUid});return;}
 const key=appearanceGuestIdKey+":"+kind,store=appearanceStorage("session");let id;
 try{id=store?.getItem(key)}catch{}
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))id=appRandomUUID();
 try{store?.setItem(key,id)}catch{}
 appearanceActiveGuestKey=key;personalAppearance.enter({env:"prod",kind:"guest",sessionId:id});
}
function leavePersonalAppearance(){
 // Initial page load may resume the same tab's guest profile. Explicit
 // logout of an entered session clears it; a fresh guest is separate.
 personalAppearance.leave();
 if(appearanceActiveGuestKey)try{appearanceStorage("session")?.removeItem(appearanceActiveGuestKey)}catch{}
 appearanceAccountUid="";appearanceAccountKind="";appearanceActiveGuestKey="";
 applyAppearance(personalAppearance.snapshot());
}
function testSaleLook(host){return personalAppearance.snapshot().effective.effectiveTheme==="blue"?"windows":"mac";}
function testSaleTextSize(host){applyAppearance(personalAppearance.snapshot());return host.dataset.interfaceTextSize||"standard";}
function saleAppearanceSettings(){
 const themes=Object.entries(appearanceThemes).map(([id,title])=>'<button type="button" class="ios-settings-row ui-appearance-theme" data-ui-preference-theme="'+e(id)+'" aria-pressed="false"><span class="ui-theme-swatch" data-ui-swatch="'+e(id)+'" aria-hidden="true"></span><span class="ios-settings-label">'+e(title)+'</span><span aria-hidden="true" class="ui-theme-check">✓</span></button>').join("");
 const group=(field,labels)=>'<div class="ui-appearance-segments" role="group" aria-label="'+(field==="density"?"页面密度":"字体大小")+'">'+Object.entries(labels).map(([key,label])=>'<button type="button" data-ui-preference-'+field+'="'+e(key)+'" aria-pressed="false">'+e(label)+'</button>').join("")+'</div>';
 return '<details class="ios-appearance-picker"><summary class="ios-settings-row">'+managementIcon("appearance")+'<span class="ios-settings-label">外观设置</span><span class="ios-settings-tail" data-ui-current-theme></span></summary><div class="ui-appearance-options">'+themes+
 '<button type="button" class="ios-settings-row" data-ui-follow-system role="switch" aria-checked="false"><span class="ios-settings-label">跟随手机深浅模式</span><span class="ios-switch" aria-hidden="true"></span></button>'+
 '<div class="ui-appearance-row"><span>页面密度</span>'+group("density",{compact:"紧凑",standard:"标准",comfortable:"舒适"})+'</div>'+
 '<div class="ios-text-size-demo" data-text-sample="standard"><div class="ios-text-size-sample"><b>销售开单</b><span>预览文字</span></div><div class="ios-text-size-scale"><span aria-hidden="true">字</span><div class="ios-text-size-track"><input type="range" data-sale-text-size min="0" max="2" step="1" value="1" aria-label="界面字号"></div><span aria-hidden="true">字</span></div><output data-sale-text-current hidden></output></div>'+
 '<p class="meta">外观预览及时生效；目前分批适配页面，账票和打印保持原样。体验设置仅本会话或本人本机。</p><button type="button" class="secondary ui-appearance-reset" data-ui-reset>恢复默认设置</button></div></details>';
}
function wireSaleAppearance(node){
 if(!node)return;
 const levels=["small","standard","large"],labels=["紧凑字号","标准字号","较大字号"];
 const current=node.querySelector("[data-ui-current-theme]"),follow=node.querySelector("[data-ui-follow-system]"),range=node.querySelector("[data-sale-text-size]"),sample=node.querySelector(".ios-text-size-demo"),output=node.querySelector("[data-sale-text-current]");
 const paint=()=>{const s=personalAppearance.snapshot(),p=s.preferences;
  for(const field of ["theme","density","font"])for(const b of node.querySelectorAll("[data-ui-preference-"+field+"]"))b.setAttribute("aria-pressed",String(b.getAttribute("data-ui-preference-"+field)===p[field]));
  if(current)current.textContent=interfaceLanguage.translate(appearanceThemes[p.theme]);
  if(follow)follow.setAttribute("aria-checked",String(p.followSystem));
  if(range){const index=levels.indexOf(p.font);range.value=String(index);range.setAttribute("aria-valuetext",interfaceLanguage.translate(labels[index]));}
  if(sample)sample.dataset.textSample=p.font==="small"?"compact":p.font;
  if(output)output.textContent=interfaceLanguage.translate(labels[levels.indexOf(p.font)]);
 };
 const act=patch=>{const epoch=personalAppearance.snapshot().epoch;personalAppearance.change(patch,{expectedEpoch:epoch});paint();};
 for(const field of ["theme","density","font"])for(const b of node.querySelectorAll("[data-ui-preference-"+field+"]"))b.onclick=()=>{const v=b.getAttribute("data-ui-preference-"+field);if(field==="theme")personalAppearance.selectTheme(v,{expectedEpoch:personalAppearance.snapshot().epoch});else act({[field]:v});paint();};
 if(follow)follow.onclick=()=>act({followSystem:!personalAppearance.snapshot().preferences.followSystem});
 if(range)range.oninput=()=>act({font:levels[Number(range.value)]||"standard"});
 const reset=node.querySelector("[data-ui-reset]");if(reset)reset.onclick=()=>{personalAppearance.reset({expectedEpoch:personalAppearance.snapshot().epoch});paint();};
 paint();
}
function wireInterfaceTextSize(node){wireSaleAppearance(node.querySelector(".ios-appearance-picker")||node)}

function managementIcon(key){
 const [color,path]=managementSymbols[key]??managementSymbols.receipt;
 return '<span class="ios-settings-icon" style="--tile:'+color+'" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+path+'"/></svg></span>';
}
function managementLine(label,icon,attrs="",tail="arrow"){
 const end=tail==="switch"?'<span class="ios-switch" aria-hidden="true"></span>':tail==="arrow"?'<span class="ios-settings-tail ios-settings-arrow" aria-hidden="true">›</span>':'<span class="ios-settings-tail">'+e(tail)+'</span>';
 return '<button type="button" class="ios-settings-row" '+attrs+'>'+managementIcon(icon)+'<span class="ios-settings-label"'+(tail==="switch"?' data-settings-sound-label':'')+'>'+e(label)+'</span>'+end+'</button>';
}
function restoreHelpVisibility(body,getStore=()=>localStorage){
 let value="on";try{if(getStore().getItem(helpVisibilityKey)==="off")value="off"}catch{}
 body.dataset.businessHelp=value;
}
function businessPreferenceRows(){
 return '<button type="button" class="ios-settings-row ios-language-picker" data-language-settings>'+managementIcon("language")+'<span class="ios-settings-label">语言</span><span class="ios-language-status"><span class="ios-settings-tail" data-settings-current-language translate="no"></span><span class="ios-settings-arrow" aria-hidden="true">›</span></span></button>'+
  managementLine("显示帮助","help",'data-settings-help role="switch" aria-checked="true"',"switch");
}
function wireBusinessPreferences(view,body,picker,getStore=()=>localStorage,closeHelp=()=>document.querySelectorAll(".shoe-page-help[open]:not(.auth-panel *)").forEach(v=>{v.open=false})){
 const entry=view.querySelector("[data-language-settings]"),help=view.querySelector("[data-settings-help]");
 if(!entry||!help||!picker)return;
 const current=entry.querySelector("[data-settings-current-language]");
 const paintLanguage=()=>{
  const [lang,name]=managementLanguages[picker.value]??managementLanguages.zh;
  current.textContent=name;current.lang=lang;
 };
 paintLanguage();
 entry.onclick=()=>{
  if(saving)return;
  const page=entry.closest(".ios-management");
  if(!page||page.classList.contains("ios-language-layer-open"))return;
  const layer=document.createElement("section"),top=view.scrollTop,priorCancel=view.oncancel;
  layer.className="ios-language-layer";
  const items=Object.entries(managementLanguages).map(([key,[lang,name]])=>'<button type="button" class="ios-settings-row" data-settings-language="'+key+'" aria-pressed="'+String(picker.value===key)+'"><span lang="'+lang+'" translate="no">'+name+'</span><span class="ios-language-check" aria-hidden="true">✓</span></button>').join("");
  layer.innerHTML='<div class="ios-settings-head"><h2>语言</h2><button type="button" class="secondary" data-language-back>关闭（返回管理）</button></div><div class="ios-settings-card ios-language-options" role="group" aria-label="语言">'+items+'</div>';
  const back=()=>{
   layer.remove();page.classList.remove("ios-language-layer-open");view.oncancel=priorCancel;view.scrollTop=top;
   paintLanguage();entry.focus({preventScroll:true});
  };
  view.oncancel=event=>{if(event.target===view){event.preventDefault();back();}};
  page.append(layer);page.classList.add("ios-language-layer-open");view.scrollTop=0;
  const backButton=layer.querySelector("[data-language-back]");backButton.onclick=back;backButton.focus({preventScroll:true});
  for(const button of layer.querySelectorAll("[data-settings-language]"))button.onclick=()=>{
   const choice=button.dataset.settingsLanguage;
   if(!Object.hasOwn(managementLanguages,choice))return;
   if(picker.value!==choice){picker.value=choice;picker.dispatchEvent(new Event("change"));}
   back();
  };
 };
 const announce=()=>help.setAttribute("aria-checked",String(body.dataset.businessHelp!=="off"));
 announce();
 help.onclick=()=>{
  const value=body.dataset.businessHelp==="off"?"on":"off";
  body.dataset.businessHelp=value;try{getStore().setItem(helpVisibilityKey,value)}catch{}
  if(value==="off")closeHelp();
  announce();
 };
}
function sessionExitRow(){return managementLine("退出","user",'data-session-exit',"arrow")}
function wireSessionExit(view){
 const button=view.querySelector("[data-session-exit]"),account=document.getElementById("account");
 if(!button||!account)return;
 button.onclick=()=>{if(saving||syncing||account.hidden)return;view.close();account.click()};
}
function openSessionPreferences(){
 if(mode==="gate"||saving||document.getElementById("account").hidden)return;
 dlg.oncancel=null;
 dlg.innerHTML='<div class="ios-management ui-shell-management"><div class="ios-settings-head"><h2>管理</h2>'+btn("关闭","close")+'</div><section class="ios-settings-group"><h3>偏好设置</h3><div class="ios-settings-card">'+businessPreferenceRows()+saleAppearanceSettings()+'</div></section><section class="ios-settings-group"><div class="ios-settings-card">'+sessionExitRow()+'</div></section></div>';
 wireBusinessPreferences(dlg,document.body,document.getElementById("interfaceLanguage"));
 wireInterfaceTextSize(dlg,document.body);
 wireSessionExit(dlg);
 dlg.open||dlg.showModal();
 testManagementScroll.lock(dlg);
}
function createTestManagementScrollLock(body,win){
 const doc=body.ownerDocument;let saved=null,touch=null;
 const opened=()=>Array.from(body.querySelectorAll('dialog[open]'));
 function sync(){
  const dialogs=opened();
  if(dialogs.length&&!saved){
   saved={x:win.scrollX||0,y:win.scrollY||0};
   body.style.setProperty("--test-management-scroll-top",(-saved.y)+"px");
   body.style.setProperty("--test-modal-scroll-left",(-saved.x)+"px");
   body.classList.add("test-management-scroll-lock");doc.documentElement.classList.add("bailing-modal-locked");
  }
  if(!dialogs.length&&saved){
   const pos=saved;saved=null;touch=null;
   body.classList.remove("test-management-scroll-lock");doc.documentElement.classList.remove("bailing-modal-locked");
   body.style.removeProperty("--test-management-scroll-top");body.style.removeProperty("--test-modal-scroll-left");
   win.scrollTo(pos.x,pos.y);
  }
 }
 function scrollable(target,dy,dialog){
  let node=target;while(node&&node.nodeType===1){
   const style=win.getComputedStyle(node),overflow=style.overflowY||style.overflow;
   if(/auto|scroll|overlay/.test(overflow)&&node.scrollHeight-node.clientHeight>1&&((dy>0&&node.scrollTop<node.scrollHeight-node.clientHeight-1)||(dy<0&&node.scrollTop>1)))return true;
   if(node===dialog)break;node=node.parentElement;
  }return false;
 }
 function targetElement(e){return e.target?.nodeType===1?e.target:e.target?.parentElement;}
 doc.addEventListener("touchstart",e=>{if(saved&&e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null;},{capture:true,passive:true});
 doc.addEventListener("touchmove",e=>{
  if(!saved||e.touches.length!==1||!touch)return;
  const p=e.touches[0],dx=touch.x-p.clientX,dy=touch.y-p.clientY;touch={x:p.clientX,y:p.clientY};
  if(!dy||Math.abs(dx)>Math.abs(dy))return;
  const target=targetElement(e),dialog=target?.closest("dialog[open]");
  if((!dialog||!scrollable(target,dy,dialog))&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 doc.addEventListener("wheel",e=>{
  if(!saved||e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  const target=targetElement(e),dialog=target?.closest("dialog[open]");
  if((!dialog||!scrollable(target,e.deltaY,dialog))&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 // lock is called synchronously by existing management code. Other dialogs
 // are detected by the shared observer, including dynamically created guard.
 return {lock:sync,sync};
}
function showTestOwnerManagement(view="main"){
 if(!ownerMode()||saving)return;
 const ticketsView=view==="tickets";
 dlg.oncancel=ticketsView?(event=>{if(event.target!==dlg)return;event.preventDefault();if(!saving)showTestOwnerManagement();}):null;
 const group=(label,rows)=>'<section class="ios-settings-group"><h3>'+e(label)+'</h3><div class="ios-settings-card">'+rows+'</div></section>';
 dlg.innerHTML='<div class="ios-management'+(ticketsView?'':' ui-shell-management')+'">'+(ticketsView?
  '<div class="ios-settings-head"><h2>账票管理</h2><button type="button" id="ticketSettingsBack">关闭（返回管理）</button></div><div class="ios-settings-card" id="ticketSettingsMenu"></div>':
  '<div class="ios-settings-head"><h2>管理</h2>'+btn("关闭","close")+'</div>'+
  group("基础资料",managementLine("客户管理","customer",'data-action="customers"')+managementLine("供货商管理","supplier",'data-action="suppliers"')+managementLine("收货人管理","recipient",'data-action="supplier-receiving-settings"'))+
  group("单据",managementLine("账票管理","receipt",'id="openTicketSettings"'))+
  group("偏好设置",managementLine("滚轮音效","sound",'data-wheel-sound role="switch" aria-checked="false"',"switch")+businessPreferenceRows()+saleAppearanceSettings())+
  group("账号",(mode==="cloud"&&V3Cloud.hasBackupPrecheck()?managementLine("备份预检（只读）","receipt",'id="formalBackupCheck"'):"")+sessionExitRow()))+'<div id="testOwnerUserContent"></div></div>';
 if(!ticketsView){
  wheelFeedback.setupSound(dlg); // Only the main management page has the sound preference.
  wireSaleAppearance(dlg.querySelector(".ios-appearance-picker"),root);
  wireBusinessPreferences(dlg,document.body,document.getElementById("interfaceLanguage"));
  wireSessionExit(dlg);
  dlg.querySelector("#openTicketSettings").onclick=()=>showTestOwnerManagement("tickets");
 }else{
  dlg.querySelector("#ticketSettingsBack").onclick=()=>{if(!saving)showTestOwnerManagement();};
  const menu=dlg.querySelector("#ticketSettingsMenu");
  const link=(label,icon,callback,disabled=false)=>{menu.insertAdjacentHTML("beforeend",managementLine(label,icon,disabled?"disabled":"",disabled?"未开放":"arrow"));const b=menu.lastElementChild;b.onclick=callback;return b;};
  const soon=(label,icon)=>link(label,icon,null,true);
  const returnToTickets=()=>{if(!saving)showTestOwnerManagement("tickets");};
  const enterTicket=()=>{menu.hidden=true;menu.style.display="none";const back=dlg.querySelector("#ticketSettingsBack");back.textContent="关闭（返回账票管理）";back.onclick=returnToTickets;dlg.oncancel=event=>{if(event.target!==dlg)return;event.preventDefault();returnToTickets();};};
  link("订货单","ticketOrder",()=>{enterTicket();void openTestOrderPaperSettings(dlg.querySelector("#testOwnerUserContent"));});
  soon("采购入库单","ticketIntake");
  const layout=link("销售单","ticketSale",null),content=dlg.querySelector("#testOwnerUserContent");
  link("仓库配货单 · 金额设置","ticketPick",()=>openWarehousePickingAmountSettings(returnToTickets));
  soon("出库单","ticketShip");soon("退货单","ticketReturn");
  layout.onclick=async()=>{
   enterTicket();
   const here=()=>ownerMode()&&dlg.open&&content.isConnected;
   content.textContent="正在打开账票设置…";content.setAttribute("aria-live","polite");layout.disabled=true;layout.querySelector(".ios-settings-label").textContent="正在加载账票设置…";
   try{
    const ticket=await import("./ticket-settings.js?v=back1");
    if(!here())return;
    const host=document.createElement("section"),notice=document.createElement("p");
    notice.className="notice";notice.textContent="模板只影响之后开的销售单。免登录体验里的模板所有人共用。";
    content.replaceChildren(notice,host);
    ticket.mountSharedDemoTicketSettings({host,read:readSharedSaleTicketSettings,makeId:()=>appRandomUUID(),onExit:returnToTickets,
     write:async(base,next)=>{
      if(!here())throw Error("请重新打开账票设置。");
      let failure="";
      if(syncPending)try{await syncPending;}catch{}
      if(!here())throw Error("请重新打开账票设置。");
      const done=await act(()=>{
       const shop=d.shops[0];
       if(!shop)throw Error("账套未初始化。");
       if(JSON.stringify(readSharedSaleTicketSettings())!==JSON.stringify(base))throw Error("模板已被更新，请重新打开设置。");
       shop.test_sale_ticket_settings=appCloneData(next);
      },message=>{failure=message},()=>{},false);
      if(done!==true)throw Error(failure||"模板未保存，请重新打开后再试。");
     }, renderPreview:version=>{
      const order=d?.sales?.find(s=>s.status!=="已取消"&&s.receipt_snapshot?.kind==="sale");
      if(!order)return null;
      const view={...d,sales:d.sales.map(s=>s.id===order.id?{...s,receipt_snapshot:{...s.receipt_snapshot,ticket_layout:version}}:s)};
      return salesThermalMarkup(view,get(view,"sales",order.id),true);
     }});
   }catch(err){if(here())content.textContent=err.message||"暂时无法打开账票设置，请重新进入。";}
   finally{if(layout.isConnected){layout.disabled=false;layout.querySelector(".ios-settings-label").textContent="销售单";}}
  };
 }
 const check=dlg.querySelector("#formalBackupCheck");if(check)check.onclick=openFormalBackupPrecheck;
 dlg.open||dlg.showModal();
 testManagementScroll.lock(dlg);
}
function openFormalBackupPrecheck(){
 if(mode!=="cloud"||!V3Cloud.hasBackupPrecheck()||saving)return;
 dlg.innerHTML='<h2>备份预检（只读）</h2><p>只核对旧正式加密备份，不写入或覆盖账套。外部附件未包含或核对。</p><form id="formalBackupPrecheck"><label>备份文件<input name="archive" type="file" required accept=".json"></label><label>原账套加密密码<input name="password" type="password" minlength="12" maxlength="512" autocomplete="off" required></label><button type="submit">核对备份</button><output role="status" style="display:block;white-space:pre-wrap"></output></form>'+btn("关闭","close");
 const form=dlg.querySelector("#formalBackupPrecheck"),out=form.querySelector("output");
 const current=()=>dlg.open&&form.isConnected&&mode==="cloud"&&V3Cloud.hasBackupPrecheck();
 let cancelled=false;
 const observer=new MutationObserver(()=>{if(!current())stop();});
 function stop(){
  cancelled=true;form.reset();out.textContent="";
  observer.disconnect();dlg.removeEventListener("close",stop);document.removeEventListener("bailing-backup-session-end",stop);
  if(dlg.open&&form.isConnected)dlg.close();
 }
 dlg.addEventListener("close",stop);document.addEventListener("bailing-backup-session-end",stop);
 observer.observe(dlg,{attributes:true,attributeFilter:["open"],childList:true});
 form.onsubmit=async event=>{
  event.preventDefault();
  const send=form.querySelector("button");
  if(cancelled||!current()||send.disabled)return;
  const file=form.elements.archive.files[0],password=form.elements.password.value;
  form.reset();out.textContent="";
  if(!file||file.size>24*1024*1024){out.textContent="请选择 24 MiB 以内的备份文件。";return;}
  send.disabled=true;out.textContent="正在本机核对…";
  const valid=()=>!cancelled&&current();
  try{
   const report=await V3Cloud.precheckBackup(await file.text(),password,valid);
   if(!valid())return;
   out.textContent="核对通过（未恢复）。版本 "+report.revision+"，原票 "+report.originalTickets+" 张，库存 "+report.stock+" 双，锁定 "+report.reserved+" 双。\n"+
    "实收 "+(report.receipts/100).toFixed(2)+" 元 / 实付 "+(report.purchasePayments/100).toFixed(2)+" 元 / 实退 "+(report.refunds/100).toFixed(2)+" 元。\n"+
    "外部附件未包含或核对。";
  }catch{if(valid())out.textContent="备份核对失败。请重新选择文件并确认原账套密码。";}
  finally{if(valid())send.disabled=false;}
 };
 dlg.open||dlg.showModal();
}
function mountTestOwnerManagementButton(){
 document.getElementById("testOwnerManage")?.remove();
 const button=document.createElement("button");
 button.type="button";button.className="secondary";button.id="testOwnerManage";button.textContent="管理";
 button.onclick=showTestOwnerManagement;document.getElementById("account").before(button);
}
function readSharedSaleTicketSettings(){
 const state=ownerMode()?d?.shops?.[0]?.test_sale_ticket_settings:null;
 return state&&Array.isArray(state.rows)&&Array.isArray(state.templates)?state:{rows:[],templates:[]};
}
function hasSharedSaleTicketSettings(){return ownerMode()&&readSharedSaleTicketSettings().templates.length>0;}
async function launchSharedSaleTicketReview(form,draft,photo,proceed){
 if(!hasSharedSaleTicketSettings()||saleTicketPreviewBusy.has(form))return;
 saleTicketPreviewBusy.add(form);
 try{
  const ticket=await import("./ticket-settings.js?v=back1");
  if(ownerMode()&&form.isConnected&&!dlg.open)proceed(form,draft,photo,{ticket,state:appCloneData(readSharedSaleTicketSettings())});
 }catch(err){if(form.isConnected)appAlert(err.message||"票面暂时无法读取。");}
 finally{saleTicketPreviewBusy.delete(form);}
}

async function testIssueRequest(action,body={}){
 const response=await fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_test_issue_"+action,{
  method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:JSON.stringify(body)
 });
 if(!response.ok)throw Error("暂时无法连接，请稍后重试。");
 return response.json();
}
function questionCounterpart(author){
 return author==="开发者"?"店主":author==="店主"?"开发者":"";
}
function issueRoleField(label,preferred=""){
 const roles=["开发者","店主"];
 return '<label>'+label+'<select name="author" required><option value="">请选择</option>'+
  roles.map(role=>'<option'+(role===preferred?' selected':'')+'>'+role+'</option>').join("")+'</select></label>';
}
function issueWaitingText(topic){
 const expected=questionCounterpart(topic.asked_by);
 return expected&&!topic.replies.some(r=>r.answered_by===expected)?"待"+expected+"回答":"";
}
function showTestIssueList(){
 dlg.innerHTML='<div class="row"><h2>问题一览</h2>'+btn("关闭","close")+'</div>'+
 '<p class="meta">提问和答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>'+
 '<details class="panel" id="testNewIssue"><summary>新增问题</summary><form id="testCreateIssue">'+
 issueRoleField("提问人")+
 '<label>问题标题<input name="title" maxlength="120" required></label>'+
 '<label>问题描述<textarea name="body" rows="2" maxlength="800" required></textarea></label>'+
 '<label>建议解决方案（选填）<textarea name="solution" rows="2" maxlength="800"></textarea></label>'+
 '<button type="submit">发布问题</button><p class="meta" role="status"></p></form></details>'+
 '<div id="testIssueBoard" aria-live="polite">正在读取问题…</div>';
 const close=dlg.querySelector('[data-action="close"]');close.onclick=evt=>{evt.stopPropagation();dlg.close();};
 dlg.open||dlg.showModal();dlg.scrollTop=0;
 const board=dlg.querySelector("#testIssueBoard"),form=dlg.querySelector("#testCreateIssue");
 const submitStatus=(r,fallback)=>{if(r.status!=="saved")throw Error(r.status==="rate"?"提交太频繁，请稍后再试。":fallback);};
 const replyList=rows=>rows.length?'<ul>'+rows.map(x=>'<li style="white-space:pre-wrap;overflow-wrap:anywhere">'+'<b>答复人：'+e(x.answered_by||"未署名")+'</b> <small>'+e(dt(x.time))+'</small><br>'+e(x.answer)+'</li>').join("")+'</ul>':"还没有答复。";
 const block=x=>'<section class="panel" data-topic="'+e(x.id)+'"><h3>'+e(x.title)+'</h3>'+
 '<p class="meta">提问人：'+e(x.asked_by||"未署名")+(x.time?' · '+e(dt(x.time)):'')+'</p>'+
 (x.body?'<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>问题描述：</b>'+e(x.body)+'</p>':'')+
 '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>建议解决方案：</b>'+e(x.solution||"待讨论")+'</p>'+
 '<p class="meta" data-issue-waiting>'+e(issueWaitingText(x))+'</p><div class="meta" data-reply-list>'+replyList(x.replies)+'</div><form data-test-issue="'+e(x.id)+'">'+
 issueRoleField("答复人",questionCounterpart(x.asked_by))+'<label>你的答复<textarea name="answer" rows="2" maxlength="800" required></textarea></label>'+
 '<button type="submit">提交答复</button><p class="meta" role="status"></p></form></section>';
 async function refresh(){
  const topics=await testIssueRequest("topics");
  if(!board.isConnected||!Array.isArray(topics))return;
  const existing=new Map([...board.querySelectorAll("[data-topic]")].map(n=>[n.dataset.topic,n]));
  if(!existing.size)board.textContent=topics.length?"":"还没有问题。";
  for(const x of [...topics].reverse()){
   const found=existing.get(x.id);
   if(found){found.querySelector("[data-reply-list]").innerHTML=replyList(x.replies);found.querySelector("[data-issue-waiting]").textContent=issueWaitingText(x);existing.delete(x.id);continue;}
   board.insertAdjacentHTML("afterbegin",block(x));
  }
  for(const n of existing.values())n.remove();
 }
 const sub=async (target,work)=>{
  const button=target.querySelector('button[type="submit"]'),status=target.querySelector("[role=status]");
  button.disabled=true;status.textContent="正在保存…";
  try{status.textContent=await work();target.reset();await refresh().catch(()=>{});}
  catch(err){status.textContent=err.message;}
  finally{button.disabled=false;}
 };
 form.onsubmit=e=>{
  e.preventDefault();
  void sub(form,async()=>{
   submitStatus(await testIssueRequest("create_named",{p_title:form.elements.title.value.trim(),p_body:form.elements.body.value.trim(),p_author:form.elements.author.value.trim(),p_solution:form.elements.solution.value.trim()}),"请填写提问人、问题标题和描述。");
   return "问题已发布。";
  });
 };
 board.onsubmit=e=>{
  e.preventDefault();const f=e.target;
  if(!f.matches("[data-test-issue]"))return;
  void sub(f,async()=>{
   submitStatus(await testIssueRequest("reply_named",{p_issue:f.dataset.testIssue,p_answer:f.elements.answer.value.trim(),p_author:f.elements.author.value.trim()}),"请填写答复人和答复内容。");
   return "答复已保存。";
  });
 };
 void refresh().catch(()=>{if(board.isConnected)board.textContent="暂时无法读取问题，请关闭后重开。";});
}
function mountLoginIssueLink(){
 const panel=root.querySelector(".auth-panel");
 if(!panel||panel.querySelector("#testLoginIssues"))return;
 const p=document.createElement("p"),link=document.createElement("a");
 link.id="testLoginIssues";link.href="#test-issues";link.textContent="问题一览";
 link.onclick=evt=>{evt.preventDefault();showTestIssueList();};p.append(link);panel.append(p);
 const todoRow=document.createElement("p"),todo=document.createElement("a");
 todo.id="testLoginTodo";todo.href="../v3-test/todo/";todo.textContent="待办清单";
 todoRow.append(todo);panel.append(todoRow);
}
function authGate(){leavePersonalAppearance();document.getElementById("testOwnerManage")?.remove();V3Cloud.clear();cancelLoginDeadlineTimer();document.body.dataset.uiShellPage="auth";document.body.dataset.uiBusinessList="0";showPasskeySetup(false);V3Visit.hide(),mode="gate",resetNavigation(),d=null,nav.hidden=!0,document.getElementById("account").hidden=!0,document.getElementById("cloudStatus").textContent="",V3Demo.clear(),root.innerHTML='<section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><form id="loginForm"><label>邮箱<input name="email" type="email" required autocomplete="username"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="register">注册账号</button><button type="button" class="secondary" id="passkeyLogin" hidden>通行密钥登录</button></div></form><p class="meta" id="authMsg" role="status"></p></section>';const f=document.getElementById("loginForm"),msg=document.getElementById("authMsg"),busy=async fn=>{f.querySelectorAll("button,input").forEach(x=>x.disabled=!0);msg.textContent="正在连接…";try{await fn()}catch(e2){msg.textContent=e2.message}finally{f.querySelectorAll("button,input").forEach(x=>x.disabled=!1)}};f.onsubmit=ev=>{ev.preventDefault(),busy(async()=>{await completeCloudSignIn(await V3Cloud.signIn(f.elements.email.value.trim(),f.elements.password.value))})},document.getElementById("passkeyLogin").hidden=!V3Cloud.canUsePasskeys(),document.getElementById("passkeyLogin").onclick=()=>busy(async()=>{try{await completeCloudSignIn(await V3Cloud.passkeySignIn())}catch(err){throw Error(passkeyFriendlyError(err))}}),document.getElementById("register").onclick=()=>registerGate(f.elements.email.value);mountGuestEntry(f,busy);mountLoginIssueLink()}
function mountGuestEntry(form,busy){
 // 免登录体验：读写公开的共享测试账套，与正式账套完全分开。
 const b=document.createElement("button"),p=document.createElement("p");
 b.type="button";b.className="secondary";b.id="guestEntry";b.textContent="免登录体验";
 p.className="meta";p.textContent="免登录体验使用公开的测试数据，所有人都能看到和修改，请勿填写真实客户资料。";
 b.onclick=()=>busy(async()=>{startWork("demo",await V3Demo.sync());startPersonalAppearance(null);});
 form.querySelector(".actions").append(b);form.after(p);
}
function registerGate(email){root.innerHTML='<section class="panel auth-panel"><h1>注册账号</h1><form id="signupForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="'+e(email)+'"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';const f=document.getElementById("signupForm"),msg=document.getElementById("signupMsg"),back=document.getElementById("backLogin");back.onclick=authGate,f.onsubmit=async ev=>{if(ev.preventDefault(),f.elements.password.value!==f.elements.confirmPassword.value){msg.textContent="两次密码不一致";return}ev.submitter.disabled=!0,back.disabled=!0;try{await V3Cloud.signUp(f.elements.email.value.trim(),f.elements.password.value),msg.textContent="已提交注册，请查收验证邮件。验证后返回 V3 登录。"}catch(e2){msg.textContent=e2.message}finally{ev.submitter.disabled=!1,back.disabled=!1}}}
function passwordFormMarkup(){return '<form class="change-login-form"><label>当前登录密码<input name="oldPassword" type="password" required autocomplete="current-password"></label><label>新登录密码<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"></label><label>再次输入新登录密码<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">更改登录密码</button></form>'}
function bindPasswordForm(form){const status=form.querySelector("[role=status]");form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;const current=form.elements.oldPassword.value,next=form.elements.newPassword.value;
if(next.length<12){status.textContent="新登录密码至少 12 位。";return}
if(next!==form.elements.confirmPassword.value){status.textContent="两次输入的新登录密码不一致。";return}
if(next===current){status.textContent="新旧登录密码不能相同。";return}
const submit=form.querySelector('button[type=submit]');submit.disabled=true;lockUI(true);
try{await V3Cloud.changeLoginPassword(current,next);form.reset();status.textContent="登录密码已更改。"}catch(err){status.textContent=err.message||"修改未确认，请重试。"}finally{submit.disabled=false;lockUI(false)}}}
function newShopGate(){mode="gate";resetNavigation();root.innerHTML='<section class="panel auth-panel"><h1>更改登录密码</h1>'+passwordFormMarkup()+'<div class="actions"><button class="secondary" type="button" id="continueNewShop">进入系统</button><button class="secondary" type="button" id="exitNewShop">退出</button><span id="visitPrivateEntry"></span></div></section>';
bindPasswordForm(root.querySelector(".change-login-form"));document.getElementById("continueNewShop").onclick=()=>{if(!saving)startWork("preview",blankData())};document.getElementById("exitNewShop").onclick=async()=>{if(saving)return;try{await V3Cloud.logout()}catch(err){}authGate()};V3Visit.offer()}
function openPasswordChange(){if(saving||!["preview","cloud"].includes(mode))return;dlg.innerHTML='<div class="row"><h2>更改登录密码</h2>'+btn("关闭","close")+'</div>'+passwordFormMarkup();bindPasswordForm(dlg.querySelector(".change-login-form"));dlg.open||dlg.showModal()}
function openEnableCloud(){if(saving||mode!=="preview")return;dlg.innerHTML='<div class="row"><h2>启用云端保存</h2>'+btn("关闭","close")+'</div><p class="meta">正式账套不会带入这次试用的客户、库存或订单。加密密码请妥善保存，忘记后无法解密账套。</p><form id="enableCloudForm"><label>数据加密密码<input name="key1" type="password" minlength="12" required autocomplete="new-password"></label><label>确认数据加密密码<input name="key2" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">启用云端保存</button></form>';const form=dlg.querySelector("form"),msg=form.querySelector("[role=status]");
form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;if(form.elements.key1.value.length<12||form.elements.key1.value!==form.elements.key2.value){msg.textContent="加密密码至少 12 位，且两次输入须一致。";return}lockUI(true);try{if(await V3Cloud.status()!==false)throw Error("此账号已有云端账套，请退出后重新登录解锁。");const data=await V3Cloud.unlock(form.elements.key1.value,form.elements.key2.value,blankData());form.reset();dlg.close();startWork("cloud",data)}catch(err){msg.textContent=err.message||"尚未启用云端保存。"}finally{lockUI(false)}};
dlg.open||dlg.showModal()}
function unlockGate(exists){if(exists==="legacy"){root.innerHTML='<section class="panel auth-panel"><h1>检测到旧版云端资料</h1><p class="notice">旧版数据加密格式及业务结构不同，暂未迁移。为防止旧数据被误认为丢失，系统不会自动创建空白资料。</p><p><a href="https://syict001.github.io/shoe-inventory/">返回旧版查看资料</a></p><button id="legacyBack" class="secondary">返回登录</button><button class="secondary" id="legacyNew">另建 V3 空白账套</button><span id="visitPrivateEntry"></span></section>';document.getElementById("legacyBack").onclick=()=>{V3Cloud.clear();authGate()};document.getElementById("legacyNew").onclick=()=>{if(appConfirm("确认另建空白 V3 账套？旧版数据不会被删除，也不会自动导入。"))unlockGate(false)};V3Visit.offer();return}root.innerHTML='<section class="panel auth-panel"><h1>解锁云端资料</h1><p class="meta">'+(exists?"请输入之前设置的加密密码。":"首次使用新版，请设置独立数据加密密码，忘记后无法恢复。")+'</p><form id="unlockForm"><label>数据加密密码<input name="pass" type="password" minlength="12" '+(exists?"required":"")+' autocomplete="off"></label>'+(exists?"":'<label>确认数据加密密码<input name="confirmPass" type="password" minlength="12" autocomplete="off"></label>')+'<button type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';const f=document.getElementById("unlockForm"),msg=document.getElementById("unlockMsg");f.onsubmit=async ev=>{var _a,_b;ev.preventDefault();if(!exists&&!f.elements.pass.value&&!f.elements.confirmPass.value){startWork("preview",blankData());return}const b=ev.submitter;b.disabled=!0,document.getElementById("backAuth").disabled=!0,msg.textContent="正在读取并解密…";try{const data=await V3Cloud.unlock(f.elements.pass.value,((_a=f.elements.confirmPass)==null?void 0:_a.value)||"",blankData());startWork("cloud",data)}catch(e2){const reason=String(e2?.message||"").trim();msg.textContent=interfaceLanguage.translate(!reason||e2?.name==="OperationError"||e2?.name==="DataError"?"无法解密资料，请核对数据加密密码。":reason)}finally{b.disabled=!1,(_b=document.getElementById("backAuth"))==null||_b.removeAttribute("disabled")}},document.getElementById("backAuth").onclick=()=>{V3Cloud.clear(),authGate()},V3Visit.offer()}
async function syncCloud(quiet=!0){var _a,_b;if(mode==="warehouse")return syncWarehouse();if(mode==="gate"||mode==="preview"||saving||syncing||document.hidden)return;syncing=!0;const activeMode=mode,store=mode==="demo"?V3Demo:V3Cloud;try{syncPending=store.sync(!cloudBlocked);const x=await syncPending;if(mode!==activeMode)return;if(x!==null){if(!validData(x))throw Error("云端格式异常");d=hydrateOrderNumbers(x),pendingRefresh=!0,screen==="sale"&&((_b=(_a=document.getElementById("entry"))==null?void 0:_a.refreshDraftStock)==null||_b.call(_a))}cloudBlocked=!1,document.getElementById("cloudStatus").textContent=mode==="demo"?"共享体验 · 自动更新":"云端 · 自动更新";const editing=dlg.open||["purchase","sale"].includes(screen)||root.contains(document.activeElement)&&["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName);pendingRefresh&&!editing&&(pendingRefresh=!1,refreshView())}catch(err){mode===activeMode&&(cloudBlocked=!0,document.getElementById("cloudStatus").textContent="连接异常 · 自动重试")}finally{syncPending=null,syncing=!1}}
function refreshView(){if(screen==="finance"){financePage();return}const keys=[...root.querySelectorAll("input[id],select[id]")].filter(x=>x.type!=="file").map(x=>[x.id,x.value]),y=window.scrollY;render();for(const[id,value]of keys){const el=document.getElementById(id);el&&(el.value=value,el.dispatchEvent(new Event("change")),el.tagName==="INPUT"&&el.dispatchEvent(new Event("input")))}window.scrollTo(0,y)}
function primaryNavItems(){return mode==="warehouse"?items.filter(([key])=>["home","ship","stock"].includes(key)):[...items,["records","≡","业务记录"]];}
function compactMainTitle(title,actions=""){
 return '<h1 class="main-title-accessible">'+e(title)+'</h1>'+(actions?'<div class="actions main-remaining-actions">'+actions+'</div>':"");
}
function head(t,extra="",className=""){return'<div class="top'+(className?" "+className:"")+'"><div class="page-title">'+(screen!=="home"&&!primaryNavItems().some(([key])=>key===screen)?btn("返回","back","secondary page-back"):"")+"<h1>"+e(t)+"</h1></div>"+extra+"</div>"}
function field(name,label2,type="text",extra=""){return"<label>"+e(label2)+'<input name="'+e(name)+'" type="'+type+'" '+extra+"></label>"}
function card(title,status,sub,actions){return'<article class="record"><div class="row"><h3>'+e(title)+"</h3>"+(status?'<span class="status '+(status.startsWith("待")?"pending":"")+'">'+e(status)+"</span>":"")+'</div><p class="meta">'+e(sub)+'</p><div class="actions">'+actions+"</div></article>"}
function route(s,fromHistory=false,returnFilter="pending"){if(mode==="warehouse"&&!["home","ship","stock"].includes(s))return;if(saving&&!fromHistory){appAlert("正在保存，请稍候再返回。");return}if(!fromHistory&&s!==screen&&offerSupplierWorkDraftBeforeLeave(()=>route(s,false,returnFilter)))return;if(!fromHistory&&s!==screen&&!mayLeaveDraft())return;if(s!==screen)draftTouched=false;s==="return"&&screen!=="return"&&!fromHistory&&(returnView=returnFilter,returnPageNo=1);screen=s;render();window.scrollTo(0,0);syncCloud(!0)}
function renderTopNav(){
 const active=screen==="stockboxes"?"stock":screen,previous=nav.dataset.active??"",scroll=nav.scrollLeft;
 const allowed=primaryNavItems();
 nav.innerHTML=allowed.map(([k,,label])=>'<button type="button" data-go="'+k+'"'+(active===k?' class="active" aria-current="page"':'')+'>'+e(label)+'</button>').join("");
 nav.dataset.active=active;nav.scrollLeft=scroll;
 if(active===previous)return; // Auto-refreshes must not snap the tab strip back while scrolling.
 const selected=nav.querySelector('[aria-current="page"]');
 if(selected)requestAnimationFrame(()=>{
  if(!selected.isConnected||nav.hidden)return;
  const box=nav.getBoundingClientRect(),tab=selected.getBoundingClientRect();
  if(tab.left<box.left)nav.scrollLeft+=tab.left-box.left-5;
  if(tab.right>box.right)nav.scrollLeft+=tab.right-box.right+5;
 });
}
function render(){document.body.dataset.uiShellPage=screen==="home"?"home":"other";document.body.dataset.uiBusinessList=["ship","stock","stockboxes","return","finance","customers","suppliers","records"].includes(screen)?"1":"0";rememberScreen();renderTopNav();screen==="home"?(home(),(mode==="cloud"||mode==="preview")&&V3Visit.offer()):screen==="purchase"?entry(!0):screen==="sale"?entry(!1):screen==="ship"?shipping():screen==="stock"?stock():screen==="stockboxes"?(mode==="warehouse"?warehouseStockBoxes():stockBoxes()):screen==="return"?returnPage():screen==="finance"?financePage():screen==="customers"||screen==="suppliers"?partiesPage(screen):records()}
