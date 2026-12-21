"use strict";
function warehouseReminder(id){
 const order=get(d,"sales",id); // 显示当前订单的配货单。
 if(order.status!=="待发货"||!order.delivery_address)return; // 保持原有权限和地址约束。
 const testFlow=typeof warehousePickingPaperData==="function"; // 正式入口保持原有布局与流程。
 let ticket=null,text="",copyAvailable=true; // 即使票据不可用，也保留明确的系统通知操作。
 if(testFlow){
  try{ticket=warehousePickingPaperData(d,id);text=warehousePickingPaperText(ticket);}catch(err){ticket=null;copyAvailable=false;} // 生成数据失败时不回退到另一种未经金额设置处理的票据。
 }else{text=shipmentText(d,id);} // 正式入口继续用原有文本。
 let images=[],files=[],preparingTicket=!!ticket; // 图片失败时继续保留纯文字复制。
 const tr=key=>interfaceLanguage.translate(key); // 保持界面语言入口一致。
 const confirmed=!!(order.warehouse_notified_at&&order.wechat_sent_at); // 只有库房已入队且登记了微信，才能显示已完成。
 const state=confirmed&&testFlow?"已通知库房 · 已登记微信群发送":order.wechat_sent_at?"已确认发到微信群":order.warehouse_notified_at?"已加入库房队列，未确认发微信":"请选择通知方式"; // 重新打开时使用账套实际状态。
 const confirmationLabel=testFlow?"确认已分享并通知库房":"我已发送到微信群"; // 说明点击后会做什么。
 const confirmMarkup=testFlow?'<div id="pickingWeChatConfirm"'+(confirmed?" hidden":"")+'><p class="meta">确认配货单已在微信群发出后，再点下方按钮。重新打开这里也能确认。</p><button type="button" id="pickingSent" style="width:100%">'+e(tr(confirmationLabel))+'</button></div>':'<div id="pickingWeChatConfirm" hidden><button type="button" id="pickingSent">我已发送到微信群</button></div>'; // 测试入口在票据预览上方操作，关闭再开也不丢。
 const moneyHint=ticket?'<p class="notice" id="pickingMoneyState">'+e(tr(ticket.amountsVisible?"本次分享图片和复制文字将包含销售金额和累计实收。":"本次分享图片和复制文字的金额显示为 ***。"))+'</p>':""; // 外发前让操作者确认本次图文的披露范围。
 dlg.innerHTML='<div class="row"><h2>通知库房</h2>'+btn("关闭","close")+'</div><div class="notice" id="pickingSentState">'+e(tr(state))+'</div>'+moneyHint+'<div class="actions picking-primary"><button type="button" id="pickingShareImage">分享到微信群</button><button type="button" class="secondary" id="pickingCopy">复制到剪贴板</button><button type="button" class="secondary" id="pickingDirect">仅通知库房</button></div><p class="meta">仅通知库房：加入系统待发货队列，不发微信。</p><p id="pickingSentFeedback" role="status" aria-live="polite" class="notice" hidden></p>'+(testFlow?confirmMarkup:"")+'<div id="pickingImages"></div><details class="purchase-detail-more"><summary>配货单文字</summary><textarea class="picking-preview" id="pickingPreview" readonly rows="9" spellcheck="false"></textarea></details>'+(testFlow?"":confirmMarkup); // 测试入口把确认按钮放到预览前；正式入口仍由原操作显示。
 const preview=dlg.querySelector("#pickingPreview"),copy=dlg.querySelector("#pickingCopy"),share=dlg.querySelector("#pickingShareImage"),direct=dlg.querySelector("#pickingDirect"); // 保留原有分享、复制和系统通知入口。
 const status=dlg.querySelector("#pickingSentFeedback"),host=dlg.querySelector("#pickingImages"),confirmRow=dlg.querySelector("#pickingWeChatConfirm"),sentButton=dlg.querySelector("#pickingSent"),close=dlg.querySelector('[data-action="close"]'); // 确认操作与系统直接入队分别处理。
 preview.value=text; // 保留无法调用剪贴板时手动复制的途径。
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=tr(message);}}; // 记录完成前不显示成功。
 if(!copyAvailable){copy.disabled=share.disabled=true;report("暂时无法生成配货单，仍可仅通知库房。");} // 禁止分享或复制空白数据，不锁住正式通知动作。
 /** 以同一组 JPEG 生成预览与文件。@param {object[]} pages 已生成的图片。@returns {void} 只更新当前对话框。 */
 const loadPages=pages=>{
  if(!host.isConnected)return; // 开着另一张单时不再写入之前的框。
  images=pages; // 预览使用完整的 JPEG。
  files=images.map(pickingImageFile); // 系统分享使用同样的 JPEG。
  if(files.some(file=>!file))files=[]; // 不分享缺页或转换失败的文件。
  images.forEach((item,n)=>{
   const img=document.createElement("img"); // 微信不支持分享时可长按这个预览保存。
   img.className="picking-image";img.alt="配货单 "+(n+1)+" / "+images.length;img.src=item.data; // 每页沿用源 JPEG。
   if(ticket){img.classList.add("warehouse-ticket-paper");host.append(img);} // 窄票据显示本体，不复用采购卡片边框。
   else{const card=document.createElement("section");card.className="picking-image-card";card.append(img);host.append(card);} // 正式入口保持原样。
  });
 };
 if(ticket){
  renderWarehousePickingPaper(ticket).then(loadPages).catch(()=>report("无法生成配货图片，可复制配货单文字。")).finally(()=>{preparingTicket=false;}); // 章加载完成后才提供可分享图。
 }else if(!testFlow){
  try{loadPages(renderPickingImages(text,orderNumber(order)));}catch(err){} // 原有正式入口仍支持无图片时复制。
 }
 copy.onclick=async()=>{
  if(copy.disabled)return; // 防双点引起重复提示。
  copy.disabled=true;confirmRow.hidden=testFlow?confirmed:!!order.wechat_sent_at; // 复制只为手动发微信，不改通知状态。
  const copySuccess=testFlow&&!confirmed?"配货单已复制。请到微信群粘贴发送，返回后点「确认已分享并通知库房」。":"配货单已复制。需要发微信时，可到群里粘贴。"; // 手动复制时也明确下一步。
  try{
   if(typeof navigator.clipboard?.writeText==="function"){
    try{await navigator.clipboard.writeText(text);report(copySuccess);return;}catch(err){}
   }
   preview.closest("details").open=true;preview.focus();preview.select(); // 旧浏览器中选中文字备用。
   let copied=false;try{copied=typeof document.execCommand==="function"&&document.execCommand("copy");}catch(err){}
   report(copied?copySuccess:"已选中配货单文字，请使用手机菜单复制。");
  }finally{if(copy.isConnected)copy.disabled=false;} // 复制不入队、不写微信发送标记。
 };
 share.onclick=async()=>{
  if(share.disabled)return; // 同时只打开一次系统分享。
  if(preparingTicket){report("正在生成带章配货单，请稍候。");return;} // 不排队替用户打开分享，留住手机手势上下文。
  let canShare=false;try{canShare=files.length>0&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files});}catch(err){}
  if(!canShare){
   confirmRow.hidden=testFlow?confirmed:!!order.wechat_sent_at; // 手动从相册发送后也能确认。
   report(images.length?"当前浏览器不能直接分享这些图片。可长按图片保存，或复制配货单到群里发送。":"暂时无法生成图片，请复制配货单到群里发送。");
   return; // 不因为浏览器不支持而自动改发文字或记录已发送。
  }
  share.disabled=true; // 从用户点击直接唤起分享菜单，不自动指定微信群。
  try{
   await navigator.share({files}); // 若手机版支持，多张图从同一个按钮分享。
   confirmRow.hidden=testFlow?confirmed:!!order.wechat_sent_at; // 返回手机分享菜单本身不是微信送达凭据。
   report(testFlow&&confirmed?"系统已通知库房，本次分享无需再次通知。":"请在微信群确认已发出，再点「"+confirmationLabel+"」。"); // 只提示，绝不自动入队。
   if(testFlow&&!confirmed&&sentButton.isConnected&&dlg.open){
    dlg.scrollTop=0;sentButton.focus({preventScroll:true}); // 回到主要操作区，按钮不会被长预览挤到最下方。
   }
  }catch(err){
   report(err?.name==="AbortError"?"未完成分享，可重试或仅通知库房。":"没有完成分享。可长按保存图片或复制配货单。");
  }finally{if(share.isConnected)share.disabled=false;}
 };
 /**
  * 保存选择并收起对话框。
  * @param {boolean} withWechat - 是否已经由用户确认微信已发送。
  * @returns {Promise<void>} 失败时保留对话框。
  */
 async function submit(withWechat){
  if(direct.disabled||!dlg.open)return; // 避免同时提交系统通知和微信确认。
  direct.disabled=sentButton.disabled=share.disabled=copy.disabled=true;if(close)close.disabled=true;
  report("正在保存…");
  try{
   if(syncPending)try{await syncPending;}catch(err){}
   if(!direct.isConnected||!dlg.open)return; // 等待期间关闭的页面不再保存。
   const current=get(d,"sales",id); // 重新读取同步之后的状态。
   check(current.status==="待发货"&&current.delivery_address?.trim(),"订单已发货、取消或缺少收货地址"); // 已入队订单也需重新校验。
   const already=!!current.warehouse_notified_at&&(!withWechat||!!current.wechat_sent_at);
   const saved=already||await act(()=>savePickingNotice(d,id,withWechat),report,()=>{},true)===true;
   if(!saved){if(status.textContent===tr("正在保存…"))report("保存未确认，请稍后重试。");return;}
   if(dlg.open)dlg.close(); // “仅通知库房”不再要求经过分享确认。
   const cloud=document.getElementById("cloudStatus");
   if(cloud)cloud.textContent=tr(withWechat?"已通知库房并登记微信发送":"已加入库房待发货队列"); // 正确区分两条成功路径。
  }catch(err){report(err?.message||"保存未确认，请稍后重试。");}
  finally{
   if(direct.isConnected){
    direct.disabled=sentButton.disabled=false; // 失败时先恢复通知操作。
    share.disabled=copy.disabled=!copyAvailable; // 不启用缺票据的分享和复制。
   }
   if(close?.isConnected)close.disabled=false;
  }
 }
 direct.onclick=()=>submit(false); // 只走系统待发货队列。
 sentButton.onclick=()=>submit(true); // 从人工确认入口才记录微信已发送。
 dlg.open||dlg.showModal();dlg.scrollTop=0; // 进入此页本身没有副作用。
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
  shoeConfirmMark(go,closedLabel);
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
function shipping(){const wh=mode==="warehouse",canTrack=wh||mode==="demo";let tracking={};
const logisticsFor=id=>Object.hasOwn(tracking,id)?tracking[id]:{};
const logisticsText=id=>{const x=logisticsFor(id),fee=Number.isSafeInteger(x.freight_fen)?x.freight_fen/100:null;return [x.tracking_no,x.carrier,x.courier_name,x.phone_last4,x.note,fee===null?"":String(fee)+" "+fee.toFixed(2)].join(" ");};
root.innerHTML=compactMainTitle("发货一览")+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label>' + '<label>供货商<select id="shipSupplier">'+saleSupplierOptions()+'</select></label><div class="ship-query-tools"><label>查询<input id="shipSearch" placeholder="'+(wh?"收货人、型号、单号或地址":"客户、型号、单号或地址")+(canTrack?"、物流信息":"")+'"></label>'+(wh?btn("发货记录","wh-shipment-history"):btn("发货记录","records-shipment"))+'</div>'+(canTrack?'<small class="meta" style="grid-column:1/-1">也可搜物流单号、公司、快递员、电话后四位、运费或备注。</small><small class="meta" style="grid-column:1/-1" role="status" aria-live="polite" data-logistics-search-status translate="no"></small>':'')+'</div><div id="shipList"></div>';const state=document.getElementById("shipFilter"),search=document.getElementById("shipSearch"),supplier=document.getElementById("shipSupplier"),matchesSupplier=wh?((lines,id)=>!id||lines.some(l=>String(l.supplier_id)===id)):shipmentSupplierMatcher(d),host=document.getElementById("shipList");if(wh)for(const o of [...state.options])if(["待通知库房","已取消"].includes(o.value))o.remove();state.value=shipFilterKey;let page=1;const limit=15,draw=()=>{const key=search.value.trim().toLowerCase(),rows=businessListSorted("shipping",d.sales.map(s=>{const ls=wh?s.whItems:d.sale_lines.filter(l=>l.sale_id===s.id),c=wh?{name:s.recipient||""}:get(d,"customers",s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>wh?warehouseDesc(l):label(d,get(d,"variants",l.variant_id))))];return{s,c,sh,names,ls,source:wh?[...new Set(ls.map(l=>l.supplier_name).filter(Boolean))].join("、"):"",qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>(!supplier||matchesSupplier(x.ls,supplier.value))&&(state.value==="all"||(state.value==="pending"?x.s.status==="待发货":saleState(x.s)===state.value))&&(x.c.name+" "+orderLookupText(x.s)+" "+(x.sh?orderLookupText(x.sh)+" ":"")+(x.s.delivery_address||"")+" "+(wh?(x.s.phone||""):"")+" "+logisticsText(x.s.id)+" "+x.source+" "+x.names.join(" ")).toLowerCase().includes(key)).sort((a,b)=>{var _a,_b;return+(a.s.status==="已发货")-+(b.s.status==="已发货")||(((_a=b.sh)==null?void 0:_a.shipped_at)||b.s.created_at).localeCompare(((_b=a.sh)==null?void 0:_b.shipped_at)||a.s.created_at)}),{date:x=>x.sh?.shipped_at||x.s.created_at,party:x=>x.c.name,qty:x=>x.qty}),pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages),host.innerHTML='<div class="record-count">共 '+rows.length+" 单</div>"+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr>'+businessListHead("shipping","date","状态/日期")+businessListHead("shipping","party",wh?"收货人/收货地址":"客户/收货地址")+businessListHead("shipping","qty","双数")+'<th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,source,qty:qty2})=>'<tr><td><small class="record-status '+(s.status==="待发货"?"record-pending":"")+'">'+e(saleState(s))+"</small><small>"+e(recordDateKey((sh==null?void 0:sh.shipped_at)||s.created_at))+"</small></td><td><b>"+e(c.name)+"</b><small>"+e(orderNumber(s))+"</small>"+(sh?"<small>"+e(orderNumber(sh))+"</small>":"")+(logisticsFor(s.id).tracking_no?"<small>物流单号："+e(logisticsFor(s.id).tracking_no)+"</small>":"")+"<small>"+e(names[0]||"")+(names.length>1?" 等"+names.length+"款规格":"")+"</small>"+(source?"<small>供货商："+e(source)+"</small>":"")+"<small>"+e(s.delivery_address||"未填写地址")+"</small></td><td>"+qty2+"</td><td>"+(wh?btn("详情","wh-pick:"+s.id)+(s.status==="待发货"?btn("确认发货","wh-ship:"+s.id):""):btn("详情","detail:"+(sh?"shipment:"+sh.id:"sale:"+s.id))+shipmentActions(s)+sellerSaleRowActions(s)+relatedDocumentAction(sh?"shipment":"sale",sh?.id||s.id))+"</td></tr>").join("")+"</tbody></table></div>":'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="shipNext" '+(page===pages?"disabled":"")+">下一页</button></div>":"");wireBusinessListSort(host,"shipping",()=>{page=1;draw();});const prev=document.getElementById("shipPrev"),next=document.getElementById("shipNext");prev&&(prev.onclick=()=>{page--,draw()}),next&&(next.onclick=()=>{page++,draw()})};state.onchange=()=>{shipFilterKey=state.value;rememberScreen();page=1;draw()},search.oninput=()=>{page=1;draw()};if(supplier)supplier.onchange=search.oninput;draw();if(canTrack){const logisticsStatus=root.querySelector("[data-logistics-search-status]");
 const currentLogisticsView=()=>document.getElementById("shipList")===host&&logisticsStatus?.isConnected;
 const failedLogistics=()=>{if(!currentLogisticsView())return;logisticsStatus.hidden=false;logisticsStatus.textContent=returnActionLabel("物流信息暂时无法读取，按物流单号等查询结果可能不完整。请切换页面后重试。","Logistics information is temporarily unavailable. Tracking search results may be incomplete. Reopen this page to retry.","物流情報を一時的に取得できません。送り状番号等の検索結果が不完全な場合があります。ページを開き直して再試行してください。");};
 if(logisticsStatus)logisticsStatus.textContent=returnActionLabel("正在读取物流信息…","Loading logistics information…","物流情報を取得中…");
 void (wh?warehouseRpc("search_logistics",{}):requestOwnerShipmentLogistics("search_logistics",{})).then(rows=>{if(!currentLogisticsView())return;if(!rows||typeof rows!=="object"){failedLogistics();return;}tracking=rows;logisticsStatus.hidden=true;logisticsStatus.textContent="";draw();}).catch(failedLogistics);}}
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
function stock(){const wh=mode==="warehouse",name=v=>wh?warehouseStockLabel(v):label(d,v);root.innerHTML=compactMainTitle("库存查询")+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=wh?new Map():stockSupplierNames(d,stockQuery.supplier),supplierLabel=v=>wh?(v.by_supplier||[]).map(row=>d.suppliers.find(s=>s.id===row.id)?.name).filter(Boolean).join("、"):[...(supplierNames.get(v.id)||[])].join("、"),rows=businessListSorted("stock",stockBySupplier(d,stockQuery.supplier).filter(v=>stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(name(v)+" "+supplierLabel(v)).toLowerCase().includes(key)),{model:name,physical:v=>v.physical,reserved:v=>v.reserved,available:v=>v.available,discounted:v=>v.discounted}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr>'+businessListHead("stock","model","型号")+businessListHead("stock","physical","实物")+businessListHead("stock","reserved","锁定")+businessListHead("stock","available","可用")+businessListHead("stock","discounted","折价")+'<th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(name(v))+"<small>供货商："+e(supplierLabel(v)||(wh&&!warehouseSnapshot.supplierDataReady?"暂未加载":"未记录"))+"</small>"+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情",(wh?"wh-stock:":"detail:variant:")+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",wireBusinessListSort(document.getElementById("stocklist"),"stock",()=>{page=1;draw()}),document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockFilters(!1,()=>{page=1,draw()}),draw()}
function warehouseStockBoxes(){
 root.innerHTML=head("按箱查库存",btn("按尺码看","stock-sizes"))+stockFilterPanel(true)+'<div id="boxList"></div>';
 const host=document.getElementById("boxList");
 let page=1;
 function draw(){
  const all=new Map(),key=stockQuery.boxTerm.trim().toLowerCase();
  for(const row of warehouseSnapshot.stock){
   if(stockQuery.category&&(stockQuery.category==="unknown"?shoeCategories.includes(row.category):row.category!==stockQuery.category))continue;
   if(stockQuery.color&&stockQuery.color!==row.color||stockQuery.size&&stockQuery.size!==String(row.size))continue;
   for(const lot of row.lots||[]){
    if(!lot.box_no||!lot.purchase_no||stockQuery.supplier&&stockQuery.supplier!==lot.supplier_id)continue;
    const id=JSON.stringify([lot.purchase_no,lot.box_no,row.model,row.color,lot.supplier_id]),
     summary=[lot.purchase_no,"第 "+lot.box_no+" 箱",row.model,row.product_name,row.color,lot.supplier_name].filter(Boolean).join(" · ");
    if(!summary.toLowerCase().includes(key)&&!String(row.size).toLowerCase().includes(key))continue;
    if(!all.has(id))all.set(id,{summary,sizes:new Map(),physical:0,available:0});
    const group=all.get(id);
    group.physical+=lot.physical;group.available+=lot.available;
    group.sizes.set(row.size,(group.sizes.get(row.size)||0)+lot.physical);
   }
  }
  const rows=[...all.values()],pages=Math.max(1,Math.ceil(rows.length/15));page=Math.min(pages,page);
  host.innerHTML='<div class="record-count">共 '+rows.length+' 箱</div>'+(rows.length?businessCardSortBar("warehouse-boxes",[["title","箱号"],["physical","实物"],["available","可用"]])+businessListSorted("warehouse-boxes",rows,{title:r=>r.summary,physical:r=>r.physical,available:r=>r.available}).slice((page-1)*15,page*15).map(row=>
   '<div class="record"><b>'+e(row.summary)+'</b><p>'+e([...row.sizes].map(([size,qty])=>size+' 码×'+qty).join(' · '))+
   '</p><small>实物 '+row.physical+' · 可用 '+row.available+' 双</small></div>').join(""):'<div class="empty">没有符合条件的箱库存</div>')+
   (pages>1?'<div class="row record-paging"><button id="whBoxPrev" '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button id="whBoxNext" '+(page===pages?'disabled':'')+'>下一页</button></div>':'');
  wireBusinessListSort(host,"warehouse-boxes",()=>{page=1;draw();});
  const prev=host.querySelector("#whBoxPrev"),next=host.querySelector("#whBoxNext");
  if(prev)prev.onclick=()=>{page--;draw();};if(next)next.onclick=()=>{page++;draw();};
 }
 wireStockFilters(true,()=>{page=1;draw();});draw();
}
function pendingReturnActions(data,r){
 if(r.status!=="待收货审核")return "";
 let draft;try{draft=pendingReturnDraft(data,r.id)}catch{return ""}
 return (draft.lines.length===1?btn("编辑","return-edit:"+r.id):"")+btn("撤回","return-withdraw:"+r.id,"danger");
}
function returnActionLabel(zh,en,ja){return document.documentElement.lang.startsWith("en")?en:document.documentElement.lang.startsWith("ja")?ja:zh}
function returnPage(){const records2=d.returns.slice().reverse().map(r=>{const sale2=get(d,"sales",r.sale_id),client=get(d,"customers",sale2.customer_id),f=returnRefundInfo(d,r.id),qty2=d.return_lines.filter(l=>l.return_id===r.id).reduce((n,l)=>n+l.qty,0);return{r,sale:sale2,client,f,qty:qty2,pending:r.status==="待收货审核"||f.canRecord}}),awaiting=records2.filter(x=>x.pending),done=records2.filter(x=>!x.pending),filters=[["pending","待处理",awaiting],["review","待审核",records2.filter(x=>x.r.status==="待收货审核")],["all","全部",records2],["done","已结束",done]],by=filters.find(x=>x[0]===returnView)||filters[0],size=15,pages=Math.max(1,Math.ceil(by[2].length/size));returnPageNo=Math.min(returnPageNo,pages);const rows=businessListSorted("return-cards",by[2],{date:x=>x.r.created_at,customer:x=>x.client.name,qty:x=>x.qty,due:x=>x.f.due}).slice((returnPageNo-1)*size,returnPageNo*size).map(({r,sale:sale2,client,f,qty:qty2})=>{const needsReceipt=r.status==="待收货审核",badge=needsReceipt?"待收货审核":f.canRecord?f.status:returnState(r),detail=btn("详情","detail:return:"+r.id),action=needsReceipt?btn("确认收到鞋","approve:"+r.id,"")+btn("拒绝","reject:"+r.id,"danger")+pendingReturnActions(d,r):f.canRecord?btn("登记已退款","refund:"+r.id,""):"",desc="退货单号 "+short(r.id)+" · 销售单号 "+orderNumber(sale2)+" · "+qty2+" 双"+(f.canRecord?" · 尚未退 "+fmt(f.due):!needsReceipt&&r.status!=="已拒绝"?" · "+f.status:"");return card(client.name,badge,desc,detail+action)}).join("");root.innerHTML=compactMainTitle("退货管理")+'<div class="return-list-tools"><div class="actions return-tabs" role="group" aria-label="筛选退货">'+filters.map(([key,label2,rows2])=>'<button type="button" data-return-filter="'+key+'" aria-pressed="'+(key===returnView)+'" class="'+(key===returnView?"":"secondary")+'">'+label2+" · "+rows2.length+"</button>").join("")+'</div>'+btn("新增退货","return-new","return-create")+'</div>'+businessCardSortBar("return-cards",[["date","日期"],["customer","客户"],["qty","双数"],["due","待退款"]])+'<div id="returnList">'+(rows||'<div class="empty">'+(returnView==="pending"?"没有待处理退货":"暂无退货记录")+"</div>")+"</div>"+(pages>1?'<div class="row record-paging"><button type="button" class="secondary" id="returnPrev" '+(returnPageNo<=1?"disabled":"")+">上一页</button><small>"+returnPageNo+" / "+pages+'</small><button type="button" class="secondary" id="returnNext" '+(returnPageNo>=pages?"disabled":"")+">下一页</button></div>":""),root.querySelectorAll("[data-return-filter]").forEach(b=>b.onclick=()=>{var _a;returnView=b.dataset.returnFilter,returnPageNo=1,rememberScreen(),returnPage(),(_a=root.querySelector('[data-return-filter="'+returnView+'"]'))==null||_a.focus()});wireBusinessListSort(root,"return-cards",()=>{returnPageNo=1;returnPage();});const prev=document.getElementById("returnPrev"),next=document.getElementById("returnNext");prev&&(prev.onclick=()=>{returnPageNo--,returnPage()}),next&&(next.onclick=()=>{returnPageNo++,returnPage()})}
function newReturnDialog(editId){
let draft,line,expected;
if(editId){try{draft=pendingReturnDraft(d,editId);check(draft.lines.length===1,"这张退货单包含多条明细，不能在此修改");line=draft.lines[0];expected=returnDraftToken(draft.r,line)}catch(err){appAlert(err.message);return}}
const available=d.shipment_lines.filter(sl=>!line||sl.id===line.shipment_line_id).map(sl=>({sl,remaining:sl.qty-returned(d,sl.id,editId)})).filter(x=>x.remaining>0),title='<div class="row"><h2>'+(editId?returnActionLabel("编辑退货","Edit return","返品を編集"):"新增退货")+'</h2>'+btn("关闭","close")+"</div>";if(!available.length){dlg.innerHTML=title+'<p class="meta">没有可退的已发货商品。请先确认原销售单已发货。</p>',dlg.open||dlg.showModal(),dlg.scrollTop=0;return}const options=available.map(({sl,remaining})=>{const l=get(d,"sale_lines",sl.sale_line_id),s=get(d,"sales",l.sale_id),c=get(d,"customers",s.customer_id);return'<option value="'+e(sl.id)+'" data-return-max="'+remaining+'">'+e(orderNumber(s)+" · "+c.name+" · "+label(d,get(d,"variants",l.variant_id)))+" · 可退 "+remaining+" 双</option>"}).join("");dlg.innerHTML=title+'<form id="returnForm"><label>原发货明细<select name="shipment_line_id" required><option value="">选原销售型号</option>'+options+'</select></label><div class="fields">'+field("quantity","退货双数","number",'inputmode="numeric" min="1" step="1" required')+field("refund","计划退款（元）","number",'inputmode="decimal" min="0" step=".01" value="0" required')+field("resale_price","折价再售单价","number",'inputmode="decimal" min="0" step=".01" required')+field("reason","退货原因","text",'required maxlength="120"')+'</div><div class="actions"><button type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),save=f.querySelector('[type="submit"]'),close=dlg.querySelector('[data-action="close"]'),notice=f.querySelector("[data-return-save-status]"),item=f.elements.shipment_line_id,amount2=f.elements.quantity;
if(line){item.value=line.shipment_line_id;item.disabled=true;amount2.value=line.qty;f.elements.refund.value=line.refund_amount;f.elements.resale_price.value=line.resale_price;f.elements.reason.value=draft.r.reason}
item.onchange=()=>{var _a;const max=(_a=item.options[item.selectedIndex])==null?void 0:_a.dataset.returnMax;max?amount2.max=max:amount2.removeAttribute("max")};item.onchange();f.onsubmit=async ev=>{if(ev.preventDefault(),save.disabled)return;const values={};for(const k of["shipment_line_id","quantity","refund","resale_price","reason"])values[k]=f.elements[k].value;const report=message=>{notice.hidden=!1,notice.textContent=message};save.disabled=!0,close.disabled=!0,report("正在保存到数据库…");try{await act(()=>editId?editPendingReturn(d,editId,values,expected):requestReturn(d,values),report,()=>{if(!editId){returnView="pending";returnPageNo=1}dlg.close()})}finally{save.disabled=!1,close.disabled=!1}},dlg.open||dlg.showModal(),dlg.scrollTop=0}
function recordRows(){const purchaseRow=p=>{const ls=d.purchase_lines.filter(l=>l.purchase_id===p.id);return{kind:"purchase",type:"进货",id:p.id,docNo:orderNumber(p),date:p.created_at,title:get(d,"suppliers",p.supplier_id).name,status:"已入库",memo:p.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_cost,0)}},saleRow=s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id);return{kind:"sale",type:"销售",id:s.id,docNo:orderNumber(s),date:s.created_at,title:get(d,"customers",s.customer_id).name,status:saleState(s),memo:s.notes,lines:ls,qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.qty*l.unit_price,0)}},returnRow=r=>{const ls=d.return_lines.filter(l=>l.return_id===r.id),s=get(d,"sales",r.sale_id);return{kind:"return",type:"退货",id:r.id,sourceNo:orderLookupText(s),date:r.created_at,title:get(d,"customers",s.customer_id).name,status:returnState(r),memo:r.reason,lines:ls.map(l=>get(d,"sale_lines",get(d,"shipment_lines",l.shipment_line_id).sale_line_id)),qty:ls.reduce((n,l)=>n+l.qty,0),amount:ls.reduce((n,l)=>n+l.refund_amount,0)}},shipmentRow=sh=>{const s=get(d,"sales",sh.sale_id),sl=d.shipment_lines.filter(l=>l.shipment_id===sh.id),ls=sl.map(l=>get(d,"sale_lines",l.sale_line_id));return{kind:"shipment",type:"发货",id:sh.id,docNo:orderNumber(sh),sourceNo:orderLookupText(s),date:sh.shipped_at||sh.created_at,title:get(d,"customers",s.customer_id).name,status:sh.status,memo:s.delivery_address||"",lines:ls,qty:sl.reduce((n,l)=>n+l.qty,0),amount:sl.reduce((n,l)=>n+l.qty*get(d,"sale_lines",l.sale_line_id).unit_price,0)}};return[...d.purchases.map(purchaseRow),...d.sales.map(saleRow),...d.shipments.map(shipmentRow),...d.returns.map(returnRow)].map(x=>({...x,products:[...new Set(x.lines.map(l=>label(d,get(d,"variants",l.variant_id))))]}))}
function recordDateRange(mode2,day,month,from,to,now=new Date){const today=recordDateKey(now),t=beijingClock(now),y=t.getUTCFullYear(),m=t.getUTCMonth(),key=(year,month2,date)=>new Date(Date.UTC(year,month2,date)).toISOString().slice(0,10);if(mode2==="today")return[today,today];if(mode2==="yesterday"){const d2=key(y,m,t.getUTCDate()-1);return[d2,d2]}if(mode2==="week")return[key(y,m,t.getUTCDate()-(t.getUTCDay()+6)%7),today];if(mode2==="month")return[key(y,m,1),key(y,m+1,0)];if(mode2==="lastmonth")return[key(y,m-1,1),key(y,m,0)];if(mode2==="year")return[y+"-01-01",y+"-12-31"];if(mode2==="day")return[day,day];if(mode2==="pickmonth"&&/^\d{4}-\d{2}$/.test(month)){const[yy,mm]=month.split("-").map(Number);if(mm>=1&&mm<=12)return[month+"-01",key(yy,mm,0)]}return mode2==="custom"?[from,to]:["",""]}
function records(){root.innerHTML=compactMainTitle("业务记录")+'<div class="panel record-filters"><label>业务类型<select id="recordType"><option value="all">全部</option><option value="purchase">采购</option><option value="sale">销售</option><option value="shipment">发货</option><option value="return">退货</option></select></label><label>搜索<input id="recordSearch" placeholder="型号、客户、供应商或单号"></label><label style="grid-column:1/-1">日期范围（北京时间）<select id="recordPeriod"><option value="all">全部日期</option><option value="today">今天</option><option value="yesterday">昨天</option><option value="week">本周</option><option value="month">本月</option><option value="lastmonth">上月</option><option value="year">本年</option><option value="day">指定日期</option><option value="pickmonth">指定月份</option><option value="custom">自定义范围</option></select></label><div id="recordSupplierField" style="grid-column:1/-1" hidden><label>供货商<select id="recordSupplier">'+saleSupplierOptions()+'</select></label></div><div id="recordDates" style="grid-column:1/-1" hidden><div id="pickDay" hidden><label>日期<input type="date" id="recordDay"></label></div><div id="pickMonth" hidden><label>月份<input type="month" id="recordMonth"></label></div><div id="pickRange" class="fields" hidden><label>开始日期<input type="date" id="recordFrom"></label><label>结束日期<input type="date" id="recordTo"></label></div></div></div><div id="records"></div>';const f=document.getElementById("recordType"),search=document.getElementById("recordSearch"),supplier=document.getElementById("recordSupplier"),supplierField=document.getElementById("recordSupplierField"),matchesSupplier=shipmentSupplierMatcher(d),host=document.getElementById("records");f.value=filter;let pageNo=1;const limit=15,period=document.getElementById("recordPeriod"),day=document.getElementById("recordDay"),month=document.getElementById("recordMonth"),from=document.getElementById("recordFrom"),to=document.getElementById("recordTo"),today=recordDateKey(new Date);day.value=today,month.value=today.slice(0,7),from.value=today.slice(0,7)+"-01",to.value=today;const draw=()=>{filter=f.value;supplierField.hidden=filter!=="shipment";const key=search.value.trim().toLowerCase(),[start,end]=recordDateRange(period.value,day.value,month.value,from.value,to.value);if(start&&end&&start>end){host.innerHTML='<div class="empty">开始日期不能晚于结束日期</div>';return}const arr=businessListSorted("records",recordRows().filter(x=>{const k=recordDateKey(x.date);return(!start||k>=start)&&(!end||k<=end)&&(filter==="all"||filter===x.kind)&&(filter!=="shipment"||matchesSupplier(x.lines,supplier.value))&&[x.title,x.memo,x.id,x.docNo||short(x.id),x.sourceNo,x.products.join(" ")].join(" ").toLowerCase().includes(key)}).sort((a,b)=>b.date.localeCompare(a.date)),{date:x=>x.date,party:x=>x.title,qty:x=>x.qty,amount:x=>x.amount,status:x=>x.status}),pages=Math.max(1,Math.ceil(arr.length/limit));pageNo=Math.min(pageNo,pages);const rows=arr.slice((pageNo-1)*limit,pageNo*limit).map(x=>{const date=recordDateKey(x.date).slice(5),t=beijingClock(x.date),time=Number.isFinite(+t)?t.toISOString().slice(11,16):"",product=x.products[0]||"";return"<tr><td><b>"+e(x.type)+'</b><small title="'+e(recordDateKey(x.date)+" "+time+" 北京时间")+'">'+e(date)+" "+e(time)+"</small></td><td><b>"+e(x.title)+'</b><small title="'+e(x.products.join("；"))+'">'+e(product)+(x.products.length>1?" 等"+x.products.length+"款规格":"")+"</small><small>"+e(x.docNo||short(x.id))+'</small></td><td class="numeric">'+x.qty+'</td><td class="numeric">'+(x.kind==="return"?"<small>退款</small>":"")+e(fmt(x.amount))+'</td><td><small class="record-status '+(x.status.startsWith("待")?"record-pending":"")+'">'+e(x.status)+"</small>"+btn("详情","detail:"+x.kind+":"+x.id)+(x.kind==="sale"?typeof saleRecordRowActions==="function"?saleRecordRowActions(get(d,"sales",x.id)):shipmentActions(get(d,"sales",x.id)):"")+(typeof relatedDocumentAction==="function"?relatedDocumentAction(x.kind,x.id):"")+"</td></tr>"}).join("");host.innerHTML='<div class="record-count">共 '+arr.length+" 条记录</div>"+(arr.length?'<div class="record-list"><table><colgroup><col style="width:18%"><col style="width:29%"><col style="width:11%"><col style="width:20%"><col style="width:22%"></colgroup><thead><tr>'+businessListHead("records","date","类型/日期")+businessListHead("records","party","往来单位/商品")+businessListHead("records","qty","双数")+businessListHead("records","amount","金额")+businessListHead("records","status","状态/详情")+'</tr></thead><tbody>'+rows+"</tbody></table></div>":'<div class="empty">暂无匹配记录</div>')+(pages>1?'<div class="row record-paging"><button type="button" class="secondary" id="prevPage" '+(pageNo===1?"disabled":"")+">上一页</button><small>"+pageNo+" / "+pages+'</small><button type="button" class="secondary" id="nextPage" '+(pageNo===pages?"disabled":"")+">下一页</button></div>":"");wireBusinessListSort(host,"records",()=>{pageNo=1;draw();});const prev=document.getElementById("prevPage"),next=document.getElementById("nextPage");prev&&(prev.onclick=()=>{pageNo--,draw()}),next&&(next.onclick=()=>{pageNo++,draw()})},reset=()=>{pageNo=1,draw()};f.onchange=reset,search.oninput=reset,supplier.onchange=reset,period.onchange=()=>{const mode2=period.value;document.getElementById("recordDates").hidden=!["day","pickmonth","custom"].includes(mode2),document.getElementById("pickDay").hidden=mode2!=="day",document.getElementById("pickMonth").hidden=mode2!=="pickmonth",document.getElementById("pickRange").hidden=mode2!=="custom",reset()};for(const input of[day,month,from,to])input.onchange=reset;draw()}
function purchaseCorrectionHistory(p){
 const history=p.note_corrections??[];
 return history.length?'<details class="purchase-detail-more"><summary>备注更正记录 · '+history.length+' 条</summary>'+
  history.slice().reverse().map(r=>'<p><small>'+e(dt(r.created_at))+' · '+e(r.reason)+'</small><br>原备注：'+e(r.previous||"（无）")+'<br>新备注：'+e(r.next||"（无）")+'</p>').join("")+"</details>":"";
}
function correctionDialog(title,body,save,kind,id){
 dlg.innerHTML='<div class="row"><h2>'+e(title)+'</h2>'+btn("关闭","close")+'</div><form>'+body+
  '<label>更正原因<input name="reason" maxlength="120" required></label><button type="submit">确认保存</button><p class="meta" role="status"></p></form>';
 const form=dlg.querySelector("form"),submit=form.querySelector('[type="submit"]'),status=form.querySelector('[role="status"]');
 form.onsubmit=async ev=>{
  ev.preventDefault();if(submit.disabled)return;
  submit.disabled=true;status.textContent="正在保存…";
  try{if(await act(()=>save(form.elements),msg=>{status.textContent=msg},()=>{})&&form.isConnected&&dlg.open)showDetail(kind,id)}
  finally{submit.disabled=false}
 };
 dlg.open||dlg.showModal();
}
function editPurchaseCorrection(id){
 const p=get(d,"purchases",id);
 correctionDialog("更正采购备注",'<p class="meta">只更正备注，不会改原采购单的供应商、件数、单价、付款或库存。</p><label>采购备注<textarea name="note" maxlength="300">'+e(p.notes??"")+'</textarea></label>',
  f=>correctPurchaseNote(d,id,f.note.value,f.reason.value),"purchase",id);
}
function openStockAdjustment(id){
 const supply=screen==="stock"?stockQuery.supplier:"",source=lotSupplierLookup(d);
 const options=lots(d).filter(m=>m.variant_id===id&&(!supply||source(m.lot_id)===supply)).map(m=>{
  const purchaseLine=d.purchase_lines.find(l=>l.id===m.purchase_line_id),purchase=d.purchases.find(p=>p.id===purchaseLine?.purchase_id);
  const supplier=d.suppliers.find(s=>s.id===source(m.lot_id));
  const name=[purchase?orderNumber(purchase):"退货回库",purchaseLine?.box_no?"第 "+purchaseLine.box_no+" 箱":"",supplier?.name,dt(m.created_at),m.condition,fmt(m.unit_cost)+"/双","可用 "+m.available+" 双",m.lot_id.slice(0,8)].filter(Boolean).join(" · ");
  return '<option value="'+e(m.lot_id)+'">'+e(name)+'</option>';
 }).join("");
 if(!options){appAlert("没有可供调整的原批次，请先办理采购入库或退货入库。");return}
 correctionDialog("库存盘亏调整",'<p class="meta">登记盘点后发现的短少数量，沿用该批次成本，单独记流水。不修改原采购或销售，也不会扣减待发货锁定库存。</p><label>库存批次<select name="lot" required><option value="">请选择库存批次</option>'+options+
  '</select></label><label>调整数量（双）<input name="count" type="number" inputmode="numeric" min="1" max="1000000" step="1" required></label>',
  f=>adjustStockLot(d,id,f.lot.value,f.count.value,f.reason.value,supply),"variant",id);
}
function saleIntakeOrders(data,model,supplier){
 const variants=new Set(data.variants.filter(v=>v.product_id===model).map(v=>v.id));
 const ids=new Set(data.purchase_lines.filter(l=>variants.has(l.variant_id)).map(l=>l.purchase_id));
 return data.purchases.filter(p=>ids.has(p.id)&&(!supplier||p.supplier_id===supplier))
  .sort((a,b)=>(+new Date(b.created_at)||0)-(+new Date(a.created_at)||0)||String(orderNumber(b)).localeCompare(String(orderNumber(a)),"en",{numeric:true}));
}
function openSaleIntake(trigger){
 if(dlg.open)return;
 const row=trigger.closest(".formline"),model=row.querySelector("[name=sale_model]").value,supplier=row.querySelector("[name=supplier_id]").value;
 if(!model)return;
 const orders=saleIntakeOrders(d,model,supplier),byId=new Map(orders.map(p=>[String(p.id),p]));
 function body(id){
  const purchaseLots=new Map(d.purchase_lines.filter(l=>l.purchase_id===id).map(l=>[l.id,l]));
  const saleById=new Map(d.sales.map(s=>[s.id,s])),variantById=new Map(d.variants.map(v=>[v.id,v]));
  const shipmentById=new Map(d.shipments.map(s=>[s.id,s])),shipmentLineById=new Map(d.shipment_lines.map(l=>[l.id,l]));
  const shipmentFor=movement=>shipmentById.get(shipmentLineById.get(movement.shipment_line_id)?.shipment_id);
  const flow=m=>{
   const shipment=shipmentFor(m),sale=saleById.get(shipment?.sale_id);
   const kind=m.adjustment_reason?(m.qty_delta>0?"盘盈":"盘亏"):m.qty_delta>0?"入库":sale?"已发货":"出库";
   return '<div class="meta">'+e(kind+" · "+Math.abs(m.qty_delta)+" 双 · "+(m.condition||"")+" · "+dt(m.created_at)+(sale?" · "+orderNumber(sale):"")+(shipment?" · "+orderNumber(shipment):""))+'</div>'
    +(m.adjustment_reason?'<div class="meta">'+e(m.adjustment_reason)+'</div>':"");
  };
  const reserved=d.sale_lines.filter(l=>purchaseLots.has(l.lot_id)&&saleById.get(l.sale_id)?.status==="待发货");
  const reservedHtml=reserved.length?'<details class="purchase-detail-more"><summary>待发货锁定</summary>'+reserved.map(l=>{
   const v=variantById.get(l.variant_id);return '<p class="meta">'+e([orderNumber(saleById.get(l.sale_id)),v?label(d,v):"",l.qty+" 双"].filter(Boolean).join(" · "))+'</p>';
  }).join("")+'</details>':"";
  const batch=d.inventory_movements.filter(m=>purchaseLots.has(m.lot_id)),sums=new Map;
  for(const [lotId,line] of purchaseLots){
   const v=variantById.get(line.variant_id);if(!v)continue;
   if(!sums.has(v.id))sums.set(v.id,{v,physical:0,reserved:0});
   sums.get(v.id).physical+=batch.filter(m=>m.lot_id===lotId).reduce((n,m)=>n+Number(m.qty_delta),0);
   sums.get(v.id).reserved+=reserved.filter(l=>l.lot_id===lotId).reduce((n,l)=>n+Number(l.qty),0);
  }
  const stockHtml=sums.size?'<details class="purchase-detail-more"><summary>本批库存</summary>'+[...sums.values()].map(x=>'<p class="meta">'+e(label(d,x.v)+" · 实物 "+x.physical+" 双 · 可用 "+(x.physical-x.reserved)+" 双")+'</p>').join("")+'</details>':"";
  const photos=d.attachments.filter(a=>a.business_type==="purchase"&&a.business_id===id&&typeof a.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo));
  return purchaseDetail(id,flow,d,false,"",true)+stockHtml+reservedHtml+(photos.length?'<details class="purchase-detail-more"><summary>附件照片</summary>'+photos.map(a=>'<img class="sale-intake-photo" loading="lazy" alt="订单照片" src="'+e(a.photo)+'">').join("")+'</details>':"");
 }
 const listed=orders.map(p=>{
  const supplierName=d.suppliers.find(s=>s.id===p.supplier_id)?.name;
  return '<details class="purchase-detail-more sale-intake-order" data-intake-id="'+e(p.id)+'"><summary><span translate="no">'+e([orderNumber(p),beijingDateKey(p.created_at),supplierName].filter(Boolean).join(" · "))+'</span></summary><div></div></details>';
 }).join("");
 dlg.innerHTML='<section class="sale-review sale-intake-sheet" aria-label="入库明细"><div class="row sale-review-head"><h2>入库明细</h2>'+btn("关闭","close")+'</div>'+(orders.length===1?body(orders[0].id):orders.length>1?'<label>查进货单号<input type="search" data-intake-search autocomplete="off" placeholder="查进货单号"></label><p class="meta" data-intake-empty hidden>未找到这个单号</p>'+listed:'<p class="meta">该型号没有入库单</p>')+'</section>';
 const search=dlg.querySelector("[data-intake-search]");
 if(search)search.addEventListener("input",()=>{
  const term=search.value.trim().toLowerCase();let count=0;
  for(const item of dlg.querySelectorAll("[data-intake-id]")){
   const order=byId.get(item.dataset.intakeId);item.hidden=!orderLookupText(order).toLowerCase().includes(term);
   if(!item.hidden)count++;
  }
  dlg.querySelector("[data-intake-empty]").hidden=!!count;
 });
 for(const item of dlg.querySelectorAll("[data-intake-id]"))item.addEventListener("toggle",()=>{
  if(!item.open||item.dataset.loaded)return;
  const purchase=byId.get(item.dataset.intakeId);
  if(purchase){item.lastElementChild.innerHTML=body(purchase.id);item.dataset.loaded="true"}
 });
 dlg.addEventListener("close",()=>{if(trigger.isConnected)trigger.focus({preventScroll:true})},{once:true});
 dlg.showModal();dlg.scrollTop=0;
}
function purchaseDetail(id,flow,data=d,preview=false,previewNumber="",readOnly=false){const p=get(data,"purchases",id),supplier=get(data,"suppliers",p.supplier_id),items2=data.purchase_lines.filter(l=>l.purchase_id===id),groups=new Map,productNames=new Map,lotsById=new Map(items2.map(l=>[l.id,l]));let pairs=0,total=0;for(const l of items2){const price=cents(l.unit_cost),key=JSON.stringify([l.variant_id,price]);groups.has(key)||groups.set(key,{variant:l.variant_id,price,qty:0}),groups.get(key).qty+=l.qty,pairs+=l.qty,total+=l.qty*price}const rows=[...groups.values()].map(l=>{const v=get(data,"variants",l.variant),model=get(data,"products",v.product_id);return model.name&&productNames.set(model.id,[model.sku,model.name]),'<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+"/"+v.size)+"</span></th><td>"+e(l.qty)+"</td><td>"+e(fmt(yuan(l.price)))+"</td><td>"+e(fmt(yuan(l.qty*l.price)))+"</td></tr>"}).join(""),boxed=boxBalances(data,id),movements=data.inventory_movements.filter(m=>lotsById.has(m.lot_id)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),history2='<details class="purchase-detail-more"><summary>关联出入库 · '+movements.length+" 条</summary>"+(movements.length?movements.map(m=>{const l=lotsById.get(m.lot_id),v=get(data,"variants",l.variant_id);return'<div class="purchase-flow-item"><small>'+e(label(data,v)+(l.box_no?" · 第 "+l.box_no+" 箱":""))+"</small>"+flow(m)+"</div>"}).join(""):'<p class="meta">暂无记录</p>')+"</details>",date=beijingDateKey(p.created_at),clock=beijingClock(p.created_at),entered=date?date+" "+clock.toISOString().slice(11,16):"日期未记录",slip=receiptData(data,"purchase",id);return'<section class="purchase-detail"><dl class="purchase-detail-meta"><div><dt>进货单号</dt><dd>'+e(preview?(previewNumber||"未生成"):orderNumber(p))+"</dd></div><div><dt>供应商</dt><dd>"+e(supplier.name)+"</dd></div><div><dt>入库时间（北京时间）</dt><dd>"+e(preview?"确认后入库":entered)+"</dd></div>"+(p.notes?"<div><dt>备注</dt><dd>"+e(p.notes)+"</dd></div>":"")+'</dl><div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="入库商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="入库商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="purchase-detail-total"><div><span>合计 <b>'+e(pairs)+" 双</b></span><strong>"+e(fmt(yuan(total)))+"</strong></div>"+(preview?"":receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp))+"</div>"+(boxed.length?'<details class="purchase-detail-more"><summary>整箱明细 · '+boxed.length+" 箱</summary>"+boxed.map(b=>preview?'<p class="meta">'+e(b.no+" 箱 · "+b.title+" · "+b.sizes.map(s=>s.size+"码×"+s.physical).join(" · "))+"</p>":boxCard(b)).join("")+"</details>":"")+(preview?'<dl class="purchase-detail-meta"><div><dt>本次付款</dt><dd>'+e(fmt(data.payments.filter(x=>x.purchase_id===id).reduce((n,x)=>n+Number(x.amount),0)))+'</dd></div></dl>':typeof relatedDocumentAction==="function"?"":history2)+(productNames.size?'<details class="purchase-detail-more"><summary>商品名称</summary>'+[...productNames.values()].map(([sku,name])=>"<p><b>"+e(sku)+"</b> "+e(name)+"</p>").join("")+"</details>":"")+(preview?"":purchaseCorrectionHistory(p)+(readOnly?"":'<div class="actions">'+btn("更正采购备注","edit-purchase-note:"+id)+"</div>"))+"</section>"}
function saleDetail(id,fieldRow,link,data=d,preview=false){const sale2=get(data,"sales",id),customer=get(data,"customers",sale2.customer_id),items2=data.sale_lines.filter(l=>l.sale_id===id),groups=new Map,productNames=new Map,source=lotSupplierLookup(data),supplierNames=new Map(data.suppliers.map(x=>[x.id,x.name]));let pairs=0,total=0;for(const l of items2){const price=cents(l.unit_price),supplierId=source(l.lot_id),key=JSON.stringify([l.variant_id,price,l.condition,supplierId]);groups.has(key)||groups.set(key,{variant:l.variant_id,price,condition:l.condition,supplierId,qty:0}),groups.get(key).qty+=l.qty,pairs+=l.qty,total+=l.qty*price}const rows=[...groups.values()].map(l=>{const v=get(data,"variants",l.variant),model=get(data,"products",v.product_id);return model.name&&productNames.set(model.id,[model.sku,model.name]),'<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+"/"+v.size+(l.condition==="折价"?" 折价":""))+"</span><small class=\"purchase-detail-spec\"> · 供货商："+e(supplierNames.get(l.supplierId)||"未记录")+"</small></th><td>"+e(l.qty)+"</td><td>"+e(fmt(yuan(l.price)))+"</td><td>"+e(fmt(yuan(l.qty*l.price)))+"</td></tr>"}).join("");
 const tableHtml='<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="销售商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="销售商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
 if(preview){
  const paid=sumC(data.payments.filter(x=>x.sale_id===id&&x.direction==="收入"&&!x.voided_at),x=>cents(x.amount));
  const payment=data.payments.find(x=>x.sale_id===id&&x.direction==="收入"&&!x.voided_at);
  return '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>客户</dt><dd>'+e(customer.name)+'</dd></div><div><dt>状态</dt><dd>未开单</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+' 双</b></span><strong>'+e(fmt(yuan(total)))+'</strong></div></div><dl class="sale-review-fields">'+fieldRow("实收",fmt(yuan(paid)))+fieldRow("未收",fmt(yuan(total-paid)))+(payment?fieldRow("收款方式",payment.method):"")+fieldRow("收货人",sale2.recipient)+'<div><dt>电话</dt><dd>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</dd></div>'+fieldRow("收货地址",sale2.delivery_address)+(sale2.notes?fieldRow("备注",sale2.notes):"")+'</dl></section>';
 }
 const slip=receiptData(data,"sale",id),shipments=data.shipments.filter(sh=>sh.sale_id===id),returns=data.returns.filter(r=>r.sale_id===id),origins=new Map(data.inventory_movements.filter(m=>m.qty_delta>0).map(m=>[m.lot_id,m])),folded=(title,body)=>'<details class="purchase-detail-more"><summary>'+e(title)+"</summary>"+body+"</details>",delivery=fieldRow("收货人",sale2.recipient||"未填写")+'<div class="detail-field"><span>电话</span><b>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</b></div>'+fieldRow("地址",sale2.delivery_address||"未填写")+(sale2.notes?fieldRow("备注",sale2.notes):""),shipping2=shipments.length?shipments.map(sh=>"<p>"+e(sh.status+" · "+dt(sh.shipped_at||sh.created_at))+" "+link("查看发货","shipment",sh.id)+"</p>").join(""):'<p class="meta">暂无发货记录</p>',returning=returns.length?returns.map(r=>"<p>"+link(r.status+" · "+short(r.id),"return",r.id)+"</p>").join(""):'<p class="meta">暂无退货记录</p>',lotsInfo=items2.map(l=>{const m=origins.get(l.lot_id),origin=m!=null&&m.purchase_line_id?link("查看原采购","purchase",get(data,"purchase_lines",m.purchase_line_id).purchase_id):m!=null&&m.return_line_id?link("查看退货来源","return",get(data,"return_lines",m.return_line_id).return_id):"";return'<div class="record"><p>'+e(label(data,get(data,"variants",l.variant_id))+" · "+l.qty+" 双 · "+l.condition)+"</p><small>"+e("供货商："+(supplierNames.get(source(l.lot_id))||"未记录"))+"</small>"+(origin?'<div class="actions">'+origin+"</div>":"")+"</div>"}).join("");return'<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>销售单号</dt><dd>'+e(orderNumber(sale2))+"</dd></div><div><dt>客户</dt><dd>"+e(customer.name)+"</dd></div><div><dt>状态</dt><dd>"+e(saleState(sale2))+'</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+" 双</b></span><strong>"+e(fmt(yuan(total)))+"</strong></div>"+(sale2.status==="已取消"?'<strong class="finance-alert">已取消 · 单据无效</strong>':receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp))+"</div>"+folded("收货资料及备注",delivery)+(typeof relatedDocumentAction==="function"?"":folded("发货记录 · "+shipments.length+" 条",shipping2)+folded("退货记录 · "+returns.length+" 条",returning)+folded("商品名称及供货来源",[...productNames.values()].map(([sku,name])=>"<p><b>"+e(sku)+"</b> "+e(name)+"</p>").join("")+lotsInfo))+"</section>"}
function shipmentNumberField(sh){return'<div class="detail-field shipment-number-field"><span>发货单号</span><div class="shipment-number-copy"><b>'+e(orderNumber(sh))+'</b><button type="button" class="secondary" data-action="shipment-no-copy:'+e(sh.id)+'" aria-label="复制发货单号">复制</button></div></div><input class="shipment-copy-fallback" aria-label="发货单号" type="text" readonly hidden><p id="shipmentCopyStatus" class="meta" role="status" aria-live="polite" hidden></p>'}
async function copyShipmentNumber(id,button){var _a;const number=orderNumber(get(d,"shipments",id)),status=dlg.querySelector("#shipmentCopyStatus"),fallback=dlg.querySelector(".shipment-copy-fallback");if(!status||!fallback||button.disabled)return;const report=message=>{status.hidden=!1,status.textContent=message};button.disabled=!0;try{if(typeof((_a=navigator.clipboard)==null?void 0:_a.writeText)!="function")throw Error("clipboard unavailable");await navigator.clipboard.writeText(number),fallback.isConnected&&(fallback.hidden=!0),report("发货单号已复制")}catch(e2){if(!fallback.isConnected)return;fallback.value=number,fallback.hidden=!1,fallback.focus({preventScroll:!0}),fallback.select();let copied=!1;try{copied=typeof document.execCommand=="function"&&document.execCommand("copy")}catch(e3){}copied?(fallback.hidden=!0,button.focus({preventScroll:!0}),report("发货单号已复制")):report("已选中单号，请用手机的复制菜单。")}finally{button.disabled=!1}}
function relatedDocumentRows(kind,id){
 if(mode==="warehouse"||mode==="gate")return [];
 const refs=new Map(), add=(type,row,label)=>{if(row?.id&&!(type===kind&&row.id===id))refs.set(type+":"+row.id,{type,id:row.id,label,number:orderNumber(row)})};
 const find=(table,ref)=>d[table].find(row=>row.id===ref);
 const saleId=kind==="sale"?id:kind==="shipment"?find("shipments",id)?.sale_id:kind==="return"?find("returns",id)?.sale_id:null;
 const purchases=new Map(d.purchase_lines.map(l=>[l.id,l.purchase_id]));
 const returns=new Map(d.return_lines.map(l=>[l.id,l.return_id]));
 const origins=new Map(d.inventory_movements.filter(m=>m.qty_delta>0).map(m=>[m.lot_id,m]));
 if(saleId){
  add("sale",find("sales",saleId),"原销售单");
  for(const row of d.shipments)if(row.sale_id===saleId)add("shipment",row,"发货单");
  for(const row of d.returns)if(row.sale_id===saleId)add("return",row,"退货单");
  for(const l of d.sale_lines)if(l.sale_id===saleId){
   const origin=origins.get(l.lot_id);
   add("purchase",find("purchases",purchases.get(origin?.purchase_line_id)),"原采购单");
   add("return",find("returns",returns.get(origin?.return_line_id)),"退货来源");
  }
 }
 if(kind==="purchase"||kind==="return") {
  const originalId=kind==="return"?saleId:null;
  const suppliedLots=kind==="purchase"?purchases:returns;
  for(const saleLine of d.sale_lines) {
   const origin=origins.get(saleLine.lot_id);
   const sourceLine=kind==="purchase"?origin?.purchase_line_id:origin?.return_line_id;
   if(suppliedLots.get(sourceLine)!==id||saleLine.sale_id===originalId)continue;
   add("sale",find("sales",saleLine.sale_id),kind==="return"?"再次销售单":"关联销售单");
   for(const row of d.shipments)if(row.sale_id===saleLine.sale_id)add("shipment",row,"发货单");
   for(const row of d.returns)if(row.sale_id===saleLine.sale_id)add("return",row,"退货单");
  }
 }
 return [...refs.values()];
}
function relatedDocumentAction(kind,id){
 return mode!=="warehouse"&&mode!=="gate"&&["purchase","sale","shipment","return"].includes(kind)?btn("关联单据","related-docs:"+kind+":"+id):"";
}
function showRelatedDocumentRows(kind,id){
 if(mode==="warehouse"||mode==="gate"||!["purchase","sale","shipment","return"].includes(kind)||saving||dlg.open)return; // 不向库房入口返回关联资料。
 const rows=relatedDocumentRows(kind,id);
 const lotIds=new Set(kind==="purchase"?d.purchase_lines.filter(l=>l.purchase_id===id).map(l=>l.id):kind==="return"?d.return_lines.filter(l=>l.return_id===id).map(l=>l.id):[]);
 const moves=d.inventory_movements.filter(m=>lotIds.has(m.lot_id)).slice().sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const timeline=moves.length?'<h3>库存流水</h3>'+moves.map(m=>{
  const v=d.variants.find(row=>row.id===m.variant_id),lot=kind==="purchase"?d.purchase_lines.find(l=>l.id===m.lot_id):null;
  return '<div class="record"><p>'+e([m.qty_delta>0?"入库":"出库",Math.abs(m.qty_delta)+" 双",m.condition,v?label(d,v):"",lot?.box_no?"第 "+lot.box_no+" 箱":""].filter(Boolean).join(" · "))+'</p><small>'+e(dt(m.created_at))+'</small></div>';
 }).join(""):"";
 const photos=d.attachments.filter(a=>a.business_type===kind&&a.business_id===id&&typeof a.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo));
 const attachments=photos.length?'<h3>附件照片</h3>'+photos.map(a=>'<img class="photo" alt="订单照片" src="'+e(a.photo)+'">').join(""):"";
 dlg.innerHTML='<div class="row"><h2>关联单据</h2>'+btn("关闭","close")+'</div><div class="record-list">'+(rows.length?rows.map(r=>'<div class="record">'+btn(r.label+" · "+r.number,"receipt:"+r.type+":"+r.id)+'</div>').join(""):'<p class="meta">暂无关联单据</p>')+timeline+attachments+'</div>';
 dlg.showModal();dlg.scrollTop=0;
}
function sellerSaleRowActions(order,{showOriginal=true}={}){
 if(!["cloud","local","demo","preview"].includes(mode))return "";
 const canEdit=canEditPendingSale(d,order);
 const canCancel=order.status==="待发货"&&!d.shipments.some(row=>row.sale_id===order.id);
 return (showOriginal&&salesThermalOrder("sale",order.id)?btn("查看原单","receipt:sale:"+order.id):"")+
  (canEdit?btn("编辑订单","edit-sale:"+order.id):"")+(canCancel?btn("取消订单","cancel-sale:"+order.id,"danger"):"");
}
function saleRecordRowActions(order){
 if(!["cloud","local","demo","preview"].includes(mode))return "";
 const next=order.status!=="待发货"?"":order.warehouse_notified_at?
  btn("确认发货","ship:"+order.id,""):btn("通知库房","notify:"+order.id,"");
 return sellerSaleRowActions(order,{showOriginal:false})+next;
}
function showTapSaleTicket(id){
 if(!["cloud","local","demo","preview"].includes(mode)||saving)return;
 const order=salesThermalOrder("sale",id),row=d.sales.find(s=>s.id===id);
 if(!row)return;
 const paper=order?salesThermalMarkup(d,order,mode==="demo"):
  '<p class="meta">'+e(orderNumber(row)+" · "+(row.status==="已取消"?"已取消，单据无效":"此单暂无可查看的小票"))+'</p>';
 const tools=order?'<div class="row receipt-controls" data-tap-sale-command>'+btn("打印 / 存 PDF","receipt-print","")+'</div>':"";
 dlg.innerHTML='<div data-tap-sale-ticket tabindex="0" role="document" aria-label="销售单；轻点关闭，亦可按 Escape">'+tools+paper+'</div>';
 if(!dlg.dataset.tapSaleBound){
  dlg.dataset.tapSaleBound="1";
  let start=null,moved=false;
  const active=()=>dlg.firstElementChild?.hasAttribute("data-tap-sale-ticket");
  const begin=(x,y)=>{if(active()){start=[x,y,dlg.scrollTop];moved=false}};
  const move=(x,y)=>{if(active()&&start&&(Math.abs(start[0]-x)>10||Math.abs(start[1]-y)>10||Math.abs(start[2]-dlg.scrollTop)>3))moved=true};
  dlg.addEventListener("pointerdown",ev=>begin(ev.clientX,ev.clientY));
  dlg.addEventListener("pointermove",ev=>move(ev.clientX,ev.clientY));
  dlg.addEventListener("pointercancel",()=>{if(active())moved=true});
  dlg.addEventListener("wheel",()=>{if(active())moved=true},{passive:true});
  dlg.addEventListener("click",ev=>{
   if(!active()||ev.target.closest?.("[data-tap-sale-command]"))return;
   ev.preventDefault();ev.stopPropagation();
   if(!moved&&(!start||Math.abs(start[2]-dlg.scrollTop)<=3))dlg.close();
  },true);
  dlg.addEventListener("keydown",ev=>{if(active()&&!ev.target.closest?.("[data-tap-sale-command]")&&(ev.key==="Enter"||ev.key===" ")){ev.preventDefault();dlg.close()}});
 }
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
 dlg.firstElementChild.focus({preventScroll:true});
}
function showDetail(kind,id){if(kind==="sale"){showTapSaleTicket(id);return}let h="";const stampBeside=content=>detailWithSeal(d,kind,id,content),titles2={purchase:"采购入库详情",sale:"销售订单详情",shipment:"库房发货详情",return:"退货业务详情",variant:"库存商品详情"},fieldRow=(k,v)=>'<div class="detail-field"><span>'+e(k)+"</span><b>"+e(v!=null?v:"—")+"</b></div>",product=v=>{const p=get(d,"products",v.product_id);return fieldRow("型号",p.sku)+fieldRow("商品名称",p.name)+fieldRow("颜色",v.color)+fieldRow("尺码",v.size)},lines=(title,arr,render2)=>"<h2>"+title+"</h2>"+(arr.length?arr.map(render2).join(""):'<p class="meta">暂无记录</p>'),link=(t,k,i)=>btn(t,"detail:"+k+":"+i),flow=l=>'<div class="record"><p>'+e(l.adjustment_reason?(l.qty_delta>0?"盘盈":"盘亏"):(l.qty_delta>0?"入库":"出库"))+" · "+Math.abs(l.qty_delta)+" 双 · "+e(l.condition)+'</p><div class="meta">'+dt(l.created_at)+'</div>'+(l.adjustment_reason?'<p class="meta">盘点原因：'+e(l.adjustment_reason)+'</p>':"")+'<div class="actions">'+(l.purchase_line_id&&kind!=="purchase"?link("查看采购","purchase",get(d,"purchase_lines",l.purchase_line_id).purchase_id):"")+(l.shipment_line_id?link("查看销售","sale",get(d,"shipments",get(d,"shipment_lines",l.shipment_line_id).shipment_id).sale_id):"")+(l.return_line_id?link("查看退货","return",get(d,"return_lines",l.return_line_id).return_id):"")+"</div></div>";if(kind==="purchase"&&(h=purchaseDetail(id,flow)),kind==="sale"&&(h=saleDetail(id,fieldRow,link)+(get(d,"sales",id).status==="待发货"?'<div class="actions">'+(canEditPendingSale(d,get(d,"sales",id))?btn("编辑订单","edit-sale:"+id):"")+btn("取消订单","cancel-sale:"+id,"danger")+"</div>":get(d,"sales",id).status==="已取消"?fieldRow("取消原因",get(d,"sales",id).cancel_reason)+fieldRow("取消时间",dt(get(d,"sales",id).cancelled_at)):"")),kind==="shipment"){const sh=get(d,"shipments",id),s=get(d,"sales",sh.sale_id),c=get(d,"customers",s.customer_id),source=lotSupplierLookup(d),supplierNames=new Map(d.suppliers.map(p=>[p.id,p.name]));h=shipmentNumberField(sh)+fieldRow("销售单号",orderNumber(s))+fieldRow("客户",c.name)+fieldRow("状态",sh.status)+fieldRow("发货时间（北京时间）",beijingDateKey(sh.shipped_at||sh.created_at)?beijingClock(sh.shipped_at||sh.created_at).toISOString().slice(0,19).replace("T"," "):"日期未记录")+fieldRow("收货人",s.recipient||"未填写")+'<div class="detail-field"><span>电话</span><b>'+(phoneDialDisplay(s.phone)||"未填写")+'</b></div>'+fieldRow("收货地址",s.delivery_address||"未填写")+stampBeside(lines("发货商品",d.shipment_lines.filter(l=>l.shipment_id===id),l=>{const sl=get(d,"sale_lines",l.sale_line_id);return"<p>"+e(label(d,get(d,"variants",sl.variant_id)))+" · "+l.qty+" 双<small>供货商："+e(supplierNames.get(source(sl.lot_id))||"未记录")+"</small></p>"}))+(mode==="demo"?'<div data-owner-wh-evidence>正在读取物流信息…</div>':"")}if(kind==="return"){let r=get(d,"returns",id),l=d.return_lines.find(x=>x.return_id===id);const f=returnRefundInfo(d,id);h=fieldRow("退货单号",short(id))+fieldRow("状态",returnState(r))+fieldRow("退货原因",r.reason)+fieldRow("退货数量",l.qty+" 双")+fieldRow("计划退款",fmt(f.request))+fieldRow("实际已退",fmt(f.paid))+fieldRow("退款状态",f.status)+(f.canRecord?btn("登记已退款","refund:"+id,""):"")+fieldRow("折价单价",fmt(l.resale_price))+pendingReturnActions(d,r)+stampBeside("")}if(kind==="variant"){let v=get(d,"variants",id);const supply=screen==="stock"?stockQuery.supplier:"",source=supply?lotSupplierLookup(d):null,belongs=l=>!source||source(l.lot_id)===supply,inv=stockBySupplier(d,supply).find(x=>x.id===id)||{physical:0,available:0,discounted:0},p=get(d,"products",v.product_id);h=product(v)+(supply?fieldRow("供货商（当前筛选）",get(d,"suppliers",supply).name):fieldRow("供货商",[...(stockSupplierNames(d).get(id)||[])].join("、")||"未记录"))+fieldRow("鞋类",shoeCategories.includes(p.category)?p.category:"未标记")+fieldRow("品牌",p.brand||"未标记")+'<div class="actions">'+btn("标记鞋类／品牌","shoe-category:"+id)+btn("盘亏调整","adjust-stock-lot:"+id)+"</div>"+fieldRow("实物库存",inv.physical+" 双")+fieldRow("可用库存",inv.available+" 双")+fieldRow("折价库存",inv.discounted+" 双")+lines("待发货锁定",d.sale_lines.filter(l=>l.variant_id===id&&belongs(l)&&get(d,"sales",l.sale_id).status==="待发货"),l=>"<p>"+l.qty+" 双 · "+link("查看销售","sale",l.sale_id)+"</p>")+lines("库存流水",d.inventory_movements.filter(x=>x.variant_id===id&&belongs(x)),flow)}const photos=d.attachments.filter(a=>a.business_type===kind&&a.business_id===id&&typeof a.photo=="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo));photos.length&&(h+="<h2>附件照片</h2>"+photos.map(a=>'<img class="photo" alt="订单照片" src="'+e(a.photo)+'">').join("")),dlg.innerHTML='<style>#detail .detail-field{display:grid;grid-template-columns:minmax(76px,32%) 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee;font-size:14px}#detail .detail-field span{color:#65756a}#detail .detail-field b{text-align:right;overflow-wrap:anywhere;font-weight:600}#detail h2{font-size:16px;margin:16px 0 6px}#detail .record{border:0;box-shadow:none;border-radius:0;padding:8px 0;margin:0;border-bottom:1px solid #e4e9e6}#detail .record .record{padding-left:8px}#detail .detail-head{position:sticky;top:0;background:white;z-index:1;padding:4px 0 10px;border-bottom:1px solid #e4e9e6;margin-bottom:8px}#detail .detail-head strong{font-size:19px}#detail .photo{max-width:96px;max-height:96px;object-fit:cover;cursor:zoom-in}</style><div class="row detail-head'+(kind==="purchase"||kind==="sale"?" purchase-detail-head":"")+'"><strong>'+e(titles2[kind]||"业务详情")+"</strong>"+(SLIP_TYPES[kind]&&!(kind==="sale"&&get(d,"sales",id).status==="已取消")?'<div class="actions" style="margin:0">'+btn(kind==="sale"?"查看原单":kind==="purchase"?"单据预览":SLIP_TYPES[kind].title+"预览","receipt:"+kind+":"+id)+btn("关闭","close")+"</div>":btn("关闭","close"))+"</div>"+h,dlg.querySelectorAll(".photo").forEach(img=>img.onclick=()=>{const full=img.style.maxWidth==="100%";img.style.maxWidth=full?"96px":"100%",img.style.maxHeight=full?"96px":"none",img.style.objectFit=full?"cover":"contain"}),dlg.open||dlg.showModal(),dlg.scrollTop=0;if(kind==="shipment"&&mode==="demo")void loadWarehouseEvidence(dlg.querySelector("[data-owner-wh-evidence]"),get(d,"shipments",id).sale_id,true)}
function sealArcPath(ch,i){const[path,cx,cy]=SEAL_GLYPHS[ch],angle=(i-4.5)*17.4,t=angle*Math.PI/180,x=(250+136*Math.sin(t)).toFixed(3),y=(269-136*Math.cos(t)).toFixed(3);return'<path d="'+path+'" transform="translate('+x+" "+y+") rotate("+angle+") scale(.039 -.039) translate("+-cx+" "+-cy+')"/>'}
function sealLine(value,y,size){const glyphs=Array.from(value,ch=>SEAL_GLYPHS[ch]);if(glyphs.some(x2=>!x2))return'<text x="250" y="'+y+'" text-anchor="middle" dominant-baseline="middle" font-family="serif" font-size="'+size+'">'+e(value)+"</text>";const scale=size/1e3,width=glyphs.reduce((n,g)=>n+g[3],0)*scale,mid=(Math.min(...glyphs.map(g=>g[4]))+Math.max(...glyphs.map(g=>g[5])))/2;let x=250-width/2;return glyphs.map(g=>{const p='<path d="'+g[0]+'" transform="translate('+x.toFixed(3)+" "+(y+mid*scale).toFixed(3)+") scale("+scale+" "+-scale+')"/>';return x+=g[3]*scale,p}).join("")}
function receiptStamp(name,date,stampTitle="销售专用章",compact=false){const red="#a71921",dotDate=date.replace(/-/g,".");return'<svg class="receipt-stamp" width="142" height="142" viewBox="60 79 380 380" role="img" aria-label="'+e(SEAL_ISSUER+" "+stampTitle+" "+date)+'" xmlns="http://www.w3.org/2000/svg"><circle cx="250" cy="269" r="179" fill="none" stroke="'+red+'" stroke-width="10.5"/><g fill="'+red+'"><g data-seal-name="'+e(SEAL_ISSUER)+'">'+Array.from(SEAL_ISSUER,sealArcPath).join("")+'</g><polygon points="'+SEAL_STAR+'"/><g data-seal-kind="'+e(stampTitle)+'">'+sealLine(stampTitle,312,compact?Math.min(42,Math.floor(238/Math.max(1,Array.from(stampTitle).length))):42)+'</g><path d="M178 344H322" fill="none" stroke="'+red+'" stroke-width="1.2"/><g data-seal-date="'+e(dotDate)+'">'+sealLine(dotDate,376,29)+"</g></g></svg>"}
function receiptData(data,kind,id){
 const meta=SLIP_TYPES[kind];
 if(!meta)return null;
 const stored=receiptRecord(data,kind,id).receipt_snapshot;
 if(stored&&(stored.version!==1||stored.kind!==kind||stored.id!==id))throw Error("原单版本无法识别，不能替换成当前资料。");
 const slip=stored?appCloneData(stored):originalReceipt(data,kind,id);
 return {...meta,...slip,date:fdate(slip.when)||"日期未记录",legacy:!stored&&slip.approved};
}
function detailWithSeal(data,kind,id,content){const slip=receiptData(data,kind,id);return slip?slip.approved?'<div class="detail-with-seal"><div class="detail-seal-content">'+content+"</div>"+receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp)+"</div>":content+'<p class="meta">未确认收货，不加盖退货章。</p>':content}
function receiptMarkup(data,id,isDemo,kind="sale"){const{title,stamp:stamp2,date,dateLabel,party:party2,lines,hasPrice,approved,status,number,saleNumber,legacy}=receiptData(data,kind,id);if(kind==="sale")return paperSaleReceipt(data,isDemo,{stamp:stamp2,date,party:party2,lines,number,legacy});const counts=lines.reduce((n,l)=>n+l.qty,0),rowAmount=l=>kind==="return"?cents(l.sum):l.qty*cents(l.price),total=hasPrice?lines.reduce((n,l)=>n+rowAmount(l),0):0,rows=lines.map(l=>{return"<tr><td><b>"+e(l.sku)+"</b><small>"+e(l.color+" / "+l.size+(l.condition==="折价"?" · 折价":""))+"</small></td><td>"+e(l.qty)+"</td>"+(hasPrice?(kind==="return"?"":"<td>"+e(fmt(l.price))+"</td>")+"<td>"+e(fmt(yuan(rowAmount(l))))+"</td>":"")+"</tr>"}).join("");return'<article id="saleReceipt" class="sale-receipt"><header class="receipt-header"><div><strong>'+e(RECEIPT_SHOP_NAME)+"</strong><h2>"+e(title)+"</h2></div>"+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':"")+(legacy?'<span class="receipt-demo">历史单据 · 未存原单快照</span>':"")+'</header><div class="receipt-meta"><span>'+(kind==="purchase"?"供应商":"客户")+"："+e(party2)+"</span><span>"+(kind==="purchase"?"进货单号":kind==="shipment"?"发货单号":"单号")+"："+e(number)+"</span>"+(saleNumber?"<span>销售单号："+e(saleNumber)+"</span>":"")+(status?"<span>状态："+e(status)+"</span>":"")+"</div><table><thead><tr><th>型号</th><th>数量</th>"+(hasPrice?kind==="return"?"<th>计划退款金额</th>":"<th>单价</th><th>金额</th>":"")+"</tr></thead><tbody>"+rows+'</tbody></table><div class="receipt-total"><div class="receipt-summary"><div>合计 <b>'+e(counts)+" 双</b></div>"+(hasPrice?"<strong>"+e(fmt(yuan(total)))+"</strong>":"")+'<div class="receipt-summary-date">'+e(kind==="return"&&!approved?"申请":dateLabel)+"："+e(date)+"</div></div>"+(approved?receiptStamp(RECEIPT_SHOP_NAME,date,stamp2):'<span class="meta">未盖章</span>')+"</div></article>"}
function paperSaleReceipt(data,isDemo,{stamp:stamp2,date,party:party2,lines,number,legacy}){const count=lines.reduce((n,l)=>n+l.qty,0),amountSum=lines.reduce((n,l)=>n+l.qty*cents(l.price),0),rows=lines.map(l=>{return"<tr><td><b>"+e(l.sku)+"</b><small>"+e(l.color+" / "+l.size+(l.condition==="折价"?" · 折价":""))+"</small></td><td>"+e(l.qty)+"</td><td>"+e(fmt(l.price))+"</td><td>"+e(fmt(yuan(l.qty*cents(l.price))))+"</td></tr>"}).join("");return'<article id="saleReceipt" class="sale-receipt paper-sale"><header class="receipt-header paper-heading"><div><strong>'+e(RECEIPT_SHOP_NAME)+"</strong><h2>销售单</h2></div>"+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':"")+(legacy?'<span class="receipt-demo">历史单据 · 未存原单快照</span>':"")+'</header><div class="paper-number"><span>日期：'+e(date)+"</span><b>销售单号："+e(number)+"</b></div><table><thead><tr><th>型号</th><th>数量</th><th>单价</th><th>金额</th></tr></thead><tbody>"+rows+'</tbody></table><div class="paper-sale-footer"><div class="paper-sale-buyer"><span>客户</span><b>'+e(party2)+'</b></div><div class="paper-sale-total"><span>总金额 · '+e(count)+" 双</span><strong>"+e(fmt(yuan(amountSum)))+"</strong></div>"+receiptStamp(RECEIPT_SHOP_NAME,date,stamp2)+"</div></article>"}
function salesThermalOrder(kind,id){
 // 不让库房、登录页或任意非销售单据进入包含价格的小票。
 if(kind!=="sale"||!["cloud","local","demo"].includes(mode))return null;
 // 只查已保存的订单；取消的订单不能生成盖章凭证。
 return d.sales.find(order=>order.id===id&&order.status!=="已取消")||null;
}
function salesThermalReceived(data,id){
 // 只认与该单绑定、未冲销的实际收款，不从应收或单据状态推断。
 const paid=pendingSaleCash(data,id).filter(payment=>payment.direction==="收入"&&!payment.return_id&&!payment.cancel_refund);
 // 金额先转整数分，避免多笔小数收款累加出现舍入差。
 return paid.length?paid.reduce((sum,payment)=>sum+cents(payment.amount),0):null;
}
function salesThermalMoneyWords(value){
 // 不对空金额、非整数和超过安全精度的值生成凭证文字。
 if(!Number.isSafeInteger(value))return "";
 // 分组不做浮点元小数运算，避免票上金额与大写不一致。
 const minor=Math.abs(value)%100;
 const groups=String(Math.floor(Math.abs(value)/100)).match(/.{1,4}(?=(.{4})*$)/g);
 // 千以下用仟/佰/拾；万、亿、兆之间的零只写一次。
 const digits="零壹贰叁肆伍陆柒捌玖", places=["仟","佰","拾",""], big=["","万","亿","兆"];
 let result="", skipped=false;
 // 每组单独读四位，再拼接组位，组内零用一个待写标志表示。
 groups.forEach((part,index)=>{
  if(Number(part)===0){if(result)skipped=true;return;}
  if(result&&(skipped||Number(part)<1000))result+="零";
  const padded=part.padStart(4,"0");
  let group="", innerZero=false;
  [...padded].forEach((digit,i)=>{
   if(digit==="0"){if(group)innerZero=true;return;}
   if(innerZero)group+="零";
   group+=digits[Number(digit)]+places[i];
   innerZero=false;
  });
  result+=group+big[groups.length-1-index];
  skipped=false;
 });
 // 不足一角而有分时，保留“元零…分”，不把分并成角。
 const jiao=Math.floor(minor/10), fen=minor%10;
 const fraction=minor?(jiao?digits[jiao]+"角":"零")+(fen?digits[fen]+"分":""):"整";
 return (value<0?"负":"")+(result||"零")+"元"+fraction;
}
function salesThermalMarkup(data,order,isDemo,{draft=false,warehouse=false}={}){
 // 品名、配码、开单日期和金额都读取原单快照（历史单无快照时保留原有提示）。
 const slip=warehouse?order.ticket:receiptData(data,"sale",order.id);
 // 对合计和实收保持两套展示：前者是开单金额，后者仅来自实际收入流水。
 const quantity=slip.lines.reduce((sum,item)=>sum+item.qty,0);
 // 总价与所有明细小计同口径，先转分后乘数量。
 const gross=warehouse?0:slip.lines.reduce((sum,item)=>sum+item.qty*cents(item.price),0);
 // 原单之外的实时信息，打印时注明为累计实收。
 const received=warehouse?null:salesThermalReceived(data,order.id);
 // 格式固定为元和两位小数，小票只在表头标记金额单位。
 const moneyText=value=>(value/100).toFixed(2);
 // 每个商品属性单独成列；折价保留在型号下，便于同款两种性质区分。
 const rows=slip.lines.map(item=>'<tr><th scope="row">'+e(item.sku)+(item.condition==="折价"?'<small>折价</small>':'')+
  '</th><td>'+e(item.color)+'</td><td>'+e(item.size)+'</td><td>'+e(item.qty)+'</td>'+(warehouse?"":'<td>'+
  e(moneyText(cents(item.price)))+'</td><td>'+e(moneyText(item.qty*cents(item.price)))+'</td>')+'</tr>').join("");
 // 客户来自定稿快照；只有原单确实记录时间才显示北京时间，不补当天时间。
 const originalTime=typeof slip.when==="string"&&/[T ]\d{2}:\d{2}/.test(slip.when)&&beijingDateKey(slip.when)===slip.date?
  beijingClock(slip.when).toISOString().slice(11,19):"";
 // 仿纸票：左栏是客户与不同收货人，右栏是电话和同一行的业务日期、时间。
 const contacts='<div class="sales-thermal-meta-pairs"><div><div>客户：'+e(slip.party)+'</div>'+
  (order.recipient&&order.recipient!==slip.party?'<div>收货人：'+e(order.recipient)+'</div>':"")+
  '</div><div>'+(order.phone?'<div>电话：'+e(order.phone)+'</div>':"")+
  (draft?"":'<div>日期：'+e(slip.date+(originalTime?" "+originalTime:""))+'</div>')+'</div></div>'+(warehouse&&order.delivery_address?'<div>收货地址：'+e(order.delivery_address)+'</div>':"");
 // 只有销售记录明确填写发货方式才显示；微信通知途径、地址、运单状态都不是发货方式。
 const delivery=typeof order.delivery_method==="string"&&order.delivery_method.trim()?
  '<div class="sales-thermal-delivery">发货方式：'+e(order.delivery_method.trim())+'</div>':"";
 // 未登记的流水不印大写；合计、累计实收和大写金额不是同一取值来源。
 const receivedWords=received===null?"":salesThermalMoneyWords(received);
 // 开单预览额外显示本单未收，保留未收、部分收、全收差异；不写进已保存原单。
 const draftBalance=draft?'<small>本单未收：'+e(moneyText(gross-(received??0)))+' 元</small>':"";
 // 原单日期没有记录时，不用打印当日日期造章；正常单据全部复用原有章式。
 const stamp=draft||warehouse&&slip.legacy?"":/^\d{4}-\d{2}-\d{2}$/.test(slip.date)?receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp):
  '<small>原单日期未记录，未盖章</small>';
 // 只有发单时存下的版本能改变票面。旧单或损坏版本继续用下方原版。
 if(!slip.legacy&&slip.ticket_layout){
  const dataForPrint={
   shop:RECEIPT_SHOP_NAME,title:"销售单",number:draft?"保存后生成":slip.number,
   date:draft?"":slip.date+(originalTime?" "+originalTime:""),customer:slip.party,
   recipient:order.recipient!==slip.party?order.recipient:"",phone:order.phone,
   delivery_address:warehouse?order.delivery_address:(slip.delivery_address??order.delivery_address),
   total_pairs:quantity+" 双",total_amount:warehouse?null:moneyText(gross)+" 元",
   received:warehouse?null:received===null?(draft?"0.00 元":"未登记"):moneyText(received)+" 元",
   paid_words:warehouse?null:receivedWords,note:warehouse?null:(slip.note??order.notes),
   draftBalance:draft?moneyText(gross-(received??0))+" 元":null,
   delivery:typeof order.delivery_method==="string"?order.delivery_method.trim():"",
   lines:slip.lines.map(item=>({sku:item.sku+(item.condition==="折价"?"（折价）":""),color:item.color,size:item.size,quantity:item.qty,
    unit_price:warehouse?null:moneyText(cents(item.price)),subtotal:warehouse?null:moneyText(item.qty*cents(item.price))}))
  };
  const printedSeal=slip.ticket_layout.paperLayout===2&&!warehouse&&!draft&&/^\d{4}-\d{2}-\d{2}$/.test(slip.date)&&typeof slip.ticket_layout.sealText==="string"&&slip.ticket_layout.sealText.trim()?receiptStamp(RECEIPT_SHOP_NAME,slip.date,Array.from(slip.ticket_layout.sealText.trim()).slice(0,12).join(""),true):stamp;
  const frozen=frozenTicketMarkup(slip.ticket_layout,dataForPrint,{warehouse,stamp:printedSeal,
   notice:draft?"未保存 · 仅供预览":isDemo?"测试样单 · 不作收款凭证":""});
  if(frozen)return frozen;
 }
 // 标题、档口信息、明细、合计和章依次纵排，既能手机预览也能输出热敏纸。
 return '<article id="saleReceipt" class="sale-receipt sales-thermal'+(draft?" sales-thermal-draft":"")+'"><div class="sales-thermal-head"><strong>'+
  e(RECEIPT_SHOP_NAME)+'</strong><h2>销售单</h2>'+
  (draft?'<small class="sales-thermal-draft-notice">未保存 · 仅供预览</small>':isDemo?'<small>测试样单 · 不作收款凭证</small>':'')+
  (!draft&&slip.legacy?'<small>历史单据 · 未存原单快照</small>':'')+
  '</div><div class="sales-thermal-meta"><div>销售单号：'+e(draft?"保存后生成":slip.number)+'</div>'+contacts+'</div>'+
  '<table><colgroup><col class="sku"><col class="color"><col class="size"><col class="qty">'+
  (warehouse?"":'<col class="price"><col class="amount">')+'</colgroup>'+
  '<thead><tr><th scope="col">型号</th><th scope="col">颜色</th><th scope="col">尺码</th><th scope="col">双数</th>'+
  (warehouse?"":'<th scope="col">单价</th><th scope="col">小计</th>')+'</tr></thead><tbody>'+
  rows+'</tbody></table><div class="sales-thermal-total"><div><b>合计 '+e(quantity)+' 双</b>'+(warehouse?"":'<b>'+e(moneyText(gross))+' 元</b>')+'</div></div>'+
  (warehouse?"":'<div class="sales-thermal-paid"><div><b>'+(draft?"本次填写实收":"累计实收")+'</b><strong>'+
  e(received===null?(draft?"0.00 元":"未登记"):moneyText(received)+" 元")+'</strong></div>'+
  (receivedWords?'<div class="sales-thermal-paid-words">大写：'+e(receivedWords)+'</div>':"")+
  (draft?draftBalance:"<small>退款另计</small>")+'</div>')+delivery+
  (draft?"":'<div class="sales-thermal-stamp">'+stamp+"</div>")+"</article>";
}
function salesThermalDraftMarkup(data,id){
 // 读取同一份试算单，并保留确认前需要核对但不属于正式小票的资料。
 const order=get(data,"sales",id);
 // 只有确实填入的正向流水才有收款方式；未收时不猜默认值。
 const payment=pendingSaleCash(data,id).find(row=>row.direction==="收入"&&!row.return_id&&!row.cancel_refund);
 // 把收货地址、备注和付款方式置于票面之外，确认页仍能核对原表单的关键项。
 const fields=[["收货地址",order.delivery_address],["备注",order.notes],["收款方式",payment?.method]]
   .filter(([,value])=>value).map(([key,value])=>'<div><dt>'+e(key)+'</dt><dd>'+e(value)+'</dd></div>').join("");
 // 同一小票不展示试算章、日期和单号；旁边校对区域也不能打印。
 return salesThermalMarkup(data,order,false,{draft:true})+(fields?'<dl class="sale-review-fields">'+fields+'</dl>':"");
}
function showSalesThermalTicket(id){
 // 即使直接触发按钮事件也要同时过角色和单据校验。
 const order=salesThermalOrder("sale",id);
 // 无效单据不渲染，也不打印上次打开的内容。
 if(!order)return;
 // 按原有收据预览的按钮布局进入当前小票；选择打印机仍由用户操作。
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn("返回详情","detail:sale:"+id)+
  btn("打印 / 存 PDF","receipt-print","")+'</div>'+btn("关闭","close")+'</div>'+salesThermalMarkup(d,order,mode==="demo");
 // 已在销售详情弹窗里时直接替换内容；历史入口也可安全打开。
 if(!dlg.open)dlg.showModal();
 // 让客户和单号首先可见，而不是继承上一张单据的滚动位置。
 dlg.scrollTop=0;
}
function showBusinessReceipt(kind,id){
 // 对账、发货追溯或详情页打开销售单时，统一走同一个热敏小票和打印入口。
 if(kind==="sale"&&salesThermalOrder(kind,id)){showSalesThermalTicket(id);return;}
 // 未保存状态和库房权限不得通过默认销售入口获取含价单据。
 if(kind==="sale"&&["cloud","local","demo","preview"].includes(mode)&&d.sales.some(order=>order.id===id&&order.status==="已取消")){
  appAlert("已取消订单不能生成有效单据");
  return;
 }
 if(kind==="sale"&&mode!=="preview")return;
 // 非销售单据和临时试用仍复用既有预览，避免改动测试授权边界和非销售业务。
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn("返回详情","detail:"+kind+":"+id)+
  btn("打印 / 存 PDF","receipt-print","")+'</div>'+btn("关闭","close")+'</div>'+receiptMarkup(d,id,mode==="demo",kind);
 // 弹窗可从对账列表直接打开，重用已有对话框。
 if(!dlg.open)dlg.showModal();
 // 保持查看原单时从单据抬头开始显示的行为。
 dlg.scrollTop=0;
}
function showTestSaleAfterSave(id){
 // 不允许草稿、无效单或仅内存试用数据进入“已保存”原单。
 if(screen!=="sale"||!salesThermalOrder("sale",id))return false;
 // 从此单不再有离开草稿提示；保存失败时不会调用这个接管函数。
 draftTouched=false;
 // 确认弹窗已有自己的历史项，用发货基础页替换它，不等待异步 history.back。
 if(navState?.layer==="detail"&&history.state?.shoeNav===navSession){
  navWrite({...navSnapshot("",navState.depth),screen:"ship"},true);
 }
 // 关闭确认弹窗，再切换到底层发货界面；原单会单独建立新弹窗历史项。
 dlg.close();
 const postSale="ship";
 route(postSale);
 // 浏览器返回或点关闭都只收起原单，底层仍在既有发货一览。
 if(screen===postSale){
  showBusinessReceipt("sale",id);
  const controls=dlg.querySelector(".receipt-controls");
  if(controls){
   const indicator=document.createElement("span");indicator.className="shoe-save-indicator";indicator.setAttribute("role","status");
   const mark=document.createElement("span");mark.className="shoe-action-check";mark.setAttribute("aria-hidden","true");mark.textContent="✓";
   indicator.append(mark,document.createTextNode(interfaceLanguage.translate("已保存")));
   controls.prepend(indicator);
  }
 }
 return true;
}
function initShoeWheel(){
const modal=document.getElementById("shoeSelectWheel"),list=document.getElementById("shoeWheelList"),title=document.getElementById("shoeWheelTitle"),cancel=document.getElementById("shoeWheelCancel"),ok=document.getElementById("shoeWheelConfirm"),help=document.getElementById("shoeWheelHelp"),search=document.getElementById("shoeWheelSearch");
appDialogCompat("shoeSelectWheel");navigationDialog(modal,"wheel");wheelFeedback.bind(list);wheelFeedback.setupSound(modal);
const nativeToButton=new Map(),rowH=48;let current=null,rows=[],index=-1,scrollTimer=0,queued=false,layoutFrame=0,config={};
const locale=()=>document.documentElement.lang.startsWith("ja")?2:document.documentElement.lang.startsWith("en")?1:0;
const t=(a,b,c)=>[a,b,c][locale()];
function labelOf(s){const label=s.getAttribute("aria-label");if(label)return label;const l=s.labels&&s.labels[0];if(l){const copy=l.cloneNode(true);copy.querySelectorAll("select,button,input,textarea").forEach(n=>n.remove());const value=copy.textContent.trim();if(value)return value}return t("滚动选择","Scroll to select","スクロールして選択")}
function eligible(s){return !s.hidden&&!s.multiple&&s.size<=1&&s.getAttribute("aria-hidden")!=="true"&&!s.closest("[hidden]")}
function sync(){
queued=false;
for(const [s,b] of nativeToButton){if(!s.isConnected||!eligible(s)){b.remove();s.classList.remove("wheel-native");if(b._tab===null)s.removeAttribute("tabindex");else s.setAttribute("tabindex",b._tab);nativeToButton.delete(s)}}
document.querySelectorAll("select").forEach(s=>{
if(!eligible(s))return;
let b=nativeToButton.get(s);
if(!b){b=document.createElement("button");b.type="button";b.className="wheel-trigger";b.setAttribute("aria-haspopup","dialog");b.setAttribute("translate","no");b.setAttribute("data-no-zoom","");b._tab=s.getAttribute("tabindex");const text=document.createElement("span"),arrow=document.createElement("span");arrow.textContent="⌄";arrow.setAttribute("aria-hidden","true");b.append(text,arrow);b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();open(s)});s.after(b);s.classList.add("wheel-native");s.tabIndex=-1;nativeToButton.set(s,b)}
const selected=s.options[s.selectedIndex],value=selected?selected.label:t("请选择","Select","選択");
if(b.firstChild.textContent!==value)b.firstChild.textContent=value;
const aria=labelOf(s)+": "+value;if(b.getAttribute("aria-label")!==aria)b.setAttribute("aria-label",aria);
const disabled=s.matches(":disabled")||!s.options.length;if(b.disabled!==disabled)b.disabled=disabled;
if(b.hidden!==(getComputedStyle(s).display==="none"))b.hidden=getComputedStyle(s).display==="none";
});
if(current&&!current.isConnected&&modal.open)modal.close();
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(sync)}}
function nearest(i,direction=0){if(!rows.length)return -1;i=Math.max(0,Math.min(rows.length-1,i));if(!rows[i].disabled)return i;for(let d=1;d<rows.length;d++){const a=i+d*(direction<0?-1:1),b=i-d*(direction<0?-1:1);if(rows[a]&&!rows[a].disabled)return a;if(rows[b]&&!rows[b].disabled)return b}return -1}
function choose(i,snap=false,direction=0){const n=nearest(i,direction);if(index!==n){if(rows[index]){rows[index].el.setAttribute("aria-selected","false");wheelFeedback.tick(list)}index=n;if(rows[n]){rows[n].el.setAttribute("aria-selected","true");list.setAttribute("aria-activedescendant",rows[n].el.id)}else list.removeAttribute("aria-activedescendant");ok.disabled=n<0}if(snap&&n>=0&&list.scrollTop!==n*rowH)list.scrollTop=n*rowH;wheelFeedback.paint(list,i=>rows[i]?.el,rows.length,rowH)}

function draw(keep){if(!current)return;clearTimeout(scrollTimer);wheelFeedback.clear(list);index=-1;rows=[];ok.disabled=true;list.replaceChildren();const needle=search.hidden?"":search.value.trim().toLowerCase();Array.from(current.options).forEach((o,i)=>{if(o.hidden||o.closest("optgroup")?.hidden||config.valid&&!config.valid(o))return;const label=config.label?config.label(o):o.label;if(needle&&!label.toLowerCase().includes(needle))return;const el=document.createElement("div");el.className="wheel-row";el.id="shoeWheelOption"+i;el.setAttribute("role","option");el.setAttribute("aria-selected","false");const disabled=o.disabled||!!o.closest("optgroup[disabled]");el.setAttribute("aria-disabled",String(disabled));wheelFeedback.face(el).textContent=label;el.dataset.wheelIndex=String(rows.length);rows.push({option:o,el,disabled});list.append(el)});const selected=rows.findIndex(r=>r.option===keep);choose(selected<0?0:selected,true);if(!rows.length)help.textContent=t("暂无符合条件的选项","No matching options","該当する項目がありません");else help.textContent=t("上下滑动，选择中间一项","Scroll to center an option","上下にスクロールして中央の項目を選択")}
function open(s,settings={}){if(modal.open||!s.isConnected||s.matches(":disabled"))return;wheelFeedback.openAudio();wheelFeedback.setupSound(modal);current=s;config=settings;title.textContent=settings.title||labelOf(s);cancel.textContent=t("取消","Cancel","キャンセル");ok.textContent=t("确定","Confirm","確定");search.hidden=!(settings.search||s.options.length>12);search.value=settings.query||"";search.placeholder=t("搜索选项","Search options","項目を検索");search.setAttribute("aria-label",search.placeholder);modal.showModal();draw(s.options[s.selectedIndex]);list.focus({preventScroll:true});cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>{if(modal.open&&current===s)choose(index<0?0:index,true)});}
search.addEventListener("input",()=>{if(config.onSearch)config.onSearch(search.value);draw(rows[index]?.option||current?.options[current.selectedIndex])});
openShoeSelect=open;
list.addEventListener("scroll",()=>{if(!modal.open)return;choose(Math.round(list.scrollTop/rowH));clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(modal.open)choose(Math.round(list.scrollTop/rowH),true)},140)},{passive:true});
list.addEventListener("click",ev=>{const row=ev.target.closest("[data-wheel-index]");if(row){const i=Number(row.dataset.wheelIndex);if(!rows[i]?.disabled)choose(i,true)}});
list.addEventListener("keydown",ev=>{if(["ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(ev.key)){ev.preventDefault();const n={ArrowUp:-1,ArrowDown:1,PageUp:-5,PageDown:5}[ev.key];choose(ev.key==="Home"?0:ev.key==="End"?rows.length-1:index+n,true,n||0)}else if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ok.click()}});
cancel.addEventListener("click",()=>modal.close());
ok.addEventListener("click",()=>{const s=current,i=nearest(Math.round(list.scrollTop/rowH));const option=rows[i]?.option;if(!s||!s.isConnected||s.matches(":disabled")||!option||option.disabled||option.closest("optgroup[disabled]")||!Array.from(s.options).includes(option)||config.valid&&!config.valid(option)){modal.close();return}const changed=s.selectedIndex!==option.index;modal.close();if(changed){s.selectedIndex=option.index;if(root.contains(s)&&["purchase","sale"].includes(screen))draftTouched=true;s.dispatchEvent(new Event("input",{bubbles:true}));s.dispatchEvent(new Event("change",{bubbles:true}))}schedule()});
modal.addEventListener("close",()=>{clearTimeout(scrollTimer);cancelAnimationFrame(layoutFrame);const b=config.trigger||nativeToButton.get(current);if(config.onClose)config.onClose();current=null;config={};rows=[];index=-1;if(b?.isConnected)b.focus({preventScroll:true});schedule()});
document.addEventListener("invalid",ev=>{const b=nativeToButton.get(ev.target);if(b){ev.preventDefault();b.focus();open(ev.target)}},true);
document.addEventListener("input",schedule,true);document.addEventListener("change",schedule,true);new MutationObserver(changes=>{if(changes.some(m=>!(m.type==="attributes"&&m.attributeName==="style"&&m.target.classList.contains("wheel-face"))))schedule()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","hidden","selected","aria-hidden","aria-label","label","value","style","class"],characterData:true});setInterval(()=>{if(!document.hidden)schedule()},500);sync();
}
