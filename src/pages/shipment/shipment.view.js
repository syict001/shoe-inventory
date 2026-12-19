/* @shoe-part shipFilterKey */
let shipFilterKey="all";

/* @shoe-part editDelivery */
function editDelivery(kind,id){const a=get(d,kind==="customer"?"customers":"sales",id),c=kind==="customer"?a:get(d,"customers",a.customer_id),info=kind==="customer"||a.delivery_address?a:c;dlg.innerHTML='<div class="row"><h2>'+e(c.name)+" · 收货资料</h2>"+btn("关闭","close")+'</div><form id="deliveryForm">'+deliveryFields(info)+'<button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),save=f.querySelector("[type=submit]"),close=dlg.querySelector("[data-action=close]"),message=f.querySelector("[data-save-status]");f.onsubmit=async ev=>{if(ev.preventDefault(),save.disabled)return;const v={recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked},report=text=>{message.hidden=!1,message.textContent=text};save.disabled=!0,close.disabled=!0;try{await act(()=>kind==="customer"?saveCustomer(d,id,v):setDelivery(d,id,v),report,()=>dlg.close())}finally{save.disabled=!1,close.disabled=!1}},dlg.open||dlg.showModal()}
/* @shoe-part confirmWarehouseSent */
function confirmWarehouseSent(data,id){return atomic(data,x=>{const sale=get(x,"sales",id);check(sale.status==="待发货"&&sale.warehouse_notified_at,"订单已发货、取消或未加入队列");if(sale.wechat_sent_at)return id;const recordedAt=stamp(),events=x.notification_outbox.filter(n=>n.sale_id===id&&n.event_type==="warehouse_request");for(const n of events){if(n.status==="pending"){n.status="sent_manual";n.sent_at=recordedAt;n.delivery_method="manual_wechat_confirmation"}}sale.wechat_sent_at=recordedAt;return id})}

/* @shoe-part warehouseReminder */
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

/* @shoe-part confirmShipment */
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
  go.textContent=closedLabel;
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


/* @shoe-part shipmentActions */
function shipmentActions(s){return s.status!=="待发货"?"":s.delivery_address?s.warehouse_notified_at?btn("确认发货","ship:"+s.id,"")+btn(s.wechat_sent_at?"微信已发 · 再发":"发送配货单","wechat:"+s.id):btn("通知库房","notify:"+s.id,"")+btn("修改地址","address:"+s.id):btn("填写地址","address:"+s.id)}
/* @shoe-part shipping */
function shipping(){root.innerHTML=head("发货一览",btn("发货记录","records-shipment"))+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label><label>供货商<select id="shipSupplier">'+saleSupplierOptions()+'</select></label><label style="grid-column:1/-1">查询<input id="shipSearch" placeholder="客户、型号、单号或地址"></label></div><div id="shipList"></div>';const state=document.getElementById("shipFilter"),search=document.getElementById("shipSearch"),supplier=document.getElementById("shipSupplier"),matchesSupplier=shipmentSupplierMatcher(d),host=document.getElementById("shipList");state.value=shipFilterKey;let page=1;const limit=15,draw=()=>{const key=search.value.trim().toLowerCase(),rows=d.sales.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,"customers",s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>label(d,get(d,"variants",l.variant_id))))];return{s,c,sh,names,ls,qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>matchesSupplier(x.ls,supplier.value)&&(state.value==="all"||(state.value==="pending"?x.s.status==="待发货":saleState(x.s)===state.value))&&(x.c.name+" "+orderLookupText(x.s)+" "+(x.sh?orderLookupText(x.sh)+" ":"")+(x.s.delivery_address||"")+" "+x.names.join(" ")).toLowerCase().includes(key)).sort((a,b)=>{var _a,_b;return+(a.s.status==="已发货")-+(b.s.status==="已发货")||(((_a=b.sh)==null?void 0:_a.shipped_at)||b.s.created_at).localeCompare(((_b=a.sh)==null?void 0:_b.shipped_at)||a.s.created_at)}),pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages),host.innerHTML='<div class="record-count">共 '+rows.length+" 单</div>"+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr><th>状态/日期</th><th>客户/收货地址</th><th>双数</th><th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,qty:qty2})=>'<tr><td><small class="record-status '+(s.status==="待发货"?"record-pending":"")+'">'+e(saleState(s))+"</small><small>"+e(recordDateKey((sh==null?void 0:sh.shipped_at)||s.created_at))+"</small></td><td><b>"+e(c.name)+"</b><small>"+e(orderNumber(s))+"</small>"+(sh?"<small>"+e(orderNumber(sh))+"</small>":"")+"<small>"+e(names[0]||"")+(names.length>1?" 等"+names.length+"款规格":"")+"</small><small>"+e(s.delivery_address||"未填写地址")+"</small></td><td>"+qty2+"</td><td>"+btn("详情","detail:"+(sh?"shipment:"+sh.id:"sale:"+s.id))+shipmentActions(s)+"</td></tr>").join("")+"</tbody></table></div>":'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="shipNext" '+(page===pages?"disabled":"")+">下一页</button></div>":"");const prev=document.getElementById("shipPrev"),next=document.getElementById("shipNext");prev&&(prev.onclick=()=>{page--,draw()}),next&&(next.onclick=()=>{page++,draw()})};state.onchange=()=>{shipFilterKey=state.value;rememberScreen();page=1;draw()},search.oninput=()=>{page=1;draw()};if(supplier)supplier.onchange=search.oninput;draw()}
/* @shoe-part shipmentNumberField */
function shipmentNumberField(sh){return'<div class="detail-field shipment-number-field"><span>发货单号</span><div class="shipment-number-copy"><b>'+e(orderNumber(sh))+'</b><button type="button" class="secondary" data-action="shipment-no-copy:'+e(sh.id)+'" aria-label="复制发货单号">复制</button></div></div><input class="shipment-copy-fallback" aria-label="发货单号" type="text" readonly hidden><p id="shipmentCopyStatus" class="meta" role="status" aria-live="polite" hidden></p>'}
/* @shoe-part copyShipmentNumber */
async function copyShipmentNumber(id,button){var _a;const number=orderNumber(get(d,"shipments",id)),status=dlg.querySelector("#shipmentCopyStatus"),fallback=dlg.querySelector(".shipment-copy-fallback");if(!status||!fallback||button.disabled)return;const report=message=>{status.hidden=!1,status.textContent=message};button.disabled=!0;try{if(typeof((_a=navigator.clipboard)==null?void 0:_a.writeText)!="function")throw Error("clipboard unavailable");await navigator.clipboard.writeText(number),fallback.isConnected&&(fallback.hidden=!0),report("发货单号已复制")}catch(e2){if(!fallback.isConnected)return;fallback.value=number,fallback.hidden=!1,fallback.focus({preventScroll:!0}),fallback.select();let copied=!1;try{copied=typeof document.execCommand=="function"&&document.execCommand("copy")}catch(e3){}copied?(fallback.hidden=!0,button.focus({preventScroll:!0}),report("发货单号已复制")):report("已选中单号，请用手机的复制菜单。")}finally{button.disabled=!1}}
/* @shoe-part readWarehouseWithSuppliers */
async function readWarehouseWithSuppliers(){
 const [base,response]=await Promise.all([warehouseRpc("read",{}),
  fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_guest_warehouse_supplier_labels",{
   method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:"{}"
  }).then(r=>r.ok?r.json():null).catch(()=>null)]);
 if(!base||response?.revision!==base.revision||!Array.isArray(response?.stock)||!Array.isArray(response?.suppliers))
  return base;
 const productKey=x=>JSON.stringify([x.model||"",x.color||"",String(x.size??""),x.category||""]);
 const byKey=new Map(response.stock.map(row=>[productKey(row),row]));
 const stock=base.stock.map(row=>{
  const safe=byKey.get(productKey(row));
  return safe?{...row,product_name:safe.product_name,by_supplier:safe.by_supplier,lots:safe.lots}:row;
 });
 const orders=base.orders.map(row=>Object.hasOwn(response.orders||{},row.id)?{...row,items:response.orders[row.id]}:row);
 return {...base,stock,orders,suppliers:response.suppliers,supplierDataReady:true};
}

/* @shoe-part startWarehouse */
async function startWarehouse(status){
 if(warehouseLoading)return;
 warehouseLoading=true;status.textContent="正在打开库房…";
 try{
  acceptWarehouse(await readWarehouseWithSuppliers());
  V3Cloud.clear();V3Demo.clear();mode="warehouse";screen="home";stockQuery=emptyStockQuery();shipFilterKey="all";resetNavigation();
  document.body.dataset.warehouse="1";nav.hidden=true;
  document.getElementById("account").hidden=false;document.getElementById("account").textContent="退出";
  document.getElementById("cloudStatus").textContent="测试版 · 库房";
  render();window.scrollTo(0,0);
 }catch(err){status.textContent=err.message;}finally{warehouseLoading=false;}
}

/* @shoe-part syncWarehouse */
async function syncWarehouse(){
 if(warehouseLoading||warehouseConfirming||document.hidden||dlg.open)return;
 warehouseLoading=true;
 try{
  const x=await readWarehouseWithSuppliers();
  if(mode!=="warehouse"||!x||x.revision===warehouseSnapshot?.revision&&Boolean(x.supplierDataReady)===Boolean(warehouseSnapshot?.supplierDataReady))return;
  acceptWarehouse(x);refreshView();
 }catch(err){if(mode==="warehouse")document.getElementById("cloudStatus").textContent=err.message;}
 finally{warehouseLoading=false;}
}

/* @shoe-part warehouseLogisticsFields */
const warehouseLogisticsFields=[
 ["carrier","物流公司",80],["tracking_no","物流单号",80],["freight_fen","实际运费（元）",11,"decimal"],
 ["courier_name","快递员姓名",60],["courier_phone","快递员电话",40,"tel"]
];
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

/* @shoe-part warehouseEvidencePreview */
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

/* @shoe-part requestOwnerShipmentLogistics */
async function requestOwnerShipmentLogistics(endpoint,body){
 const prefix=testOwnerToken?"inventory_v3_warehouse_test_":"inventory_v3_guest_warehouse_";
 const r=await fetch(testOwnerApiUrl+"/rest/v1/rpc/"+prefix+endpoint,{method:"POST",
  headers:{apikey:testOwnerApiKey,...(testOwnerToken?{Authorization:"Bearer "+testOwnerToken}:{}),"Content-Type":"application/json"},
  body:JSON.stringify(body),cache:"no-store"});
 if(!r.ok)throw Error("暂时无法读取");
 return r.json();
}

/* @shoe-part loadWarehouseEvidence */
async function loadWarehouseEvidence(host,sale,owner=false){
 if(!host)return;
 try{
  if(!owner){warehouseEvidencePreview(host,await warehouseRpc("evidence",{p_sale:sale}));return;}
  warehouseEvidencePreview(host,await requestOwnerShipmentLogistics("evidence",{p_sale:sale}));
 }catch{if(host.isConnected)host.textContent="暂时无法读取物流信息。";}
}

/* @shoe-part warehouseShipEvidence */
function warehouseShipEvidence(id,button){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 const fields=warehouseLogisticsFields.map(([key,label,max,keyboard])=>'<label>'+e(label)+'<input data-wh-logistics="'+key+'" maxlength="'+max+'"'+(keyboard?' inputmode="'+keyboard+'"':'')+' autocomplete="off"></label>').join("");
 dlg.innerHTML='<div class="row"><h2>确认发货</h2>'+btn("关闭","close")+'</div><p>'+e(order.number)+'</p>'+warehouseDeliveryFields(order)+'<p class="meta">以下物流信息全部选填。测试版请勿上传真实面单或客户资料。</p>'+fields+'<label>发货照片<input type="file" accept="image/*" id="whPhoto"></label><label>物流备注<textarea id="whNote" maxlength="500" placeholder="例如：分两箱发出"></textarea></label><button type="button" id="whSave">确认发货</button><p class="meta" role="status"></p>';
 const go=dlg.querySelector("#whSave"),photo=dlg.querySelector("#whPhoto"),note=dlg.querySelector("#whNote"),
  status=dlg.querySelector("[role=status]"),close=dlg.querySelector('[data-action="close"]');
 const inputs=[go,photo,note,close,button,...dlg.querySelectorAll("[data-wh-logistics]")];
 const disable=value=>{for(const input of inputs)input.disabled=value;};
 const cancel=e=>{if(warehouseConfirming)e.preventDefault();};
 dlg.addEventListener("cancel",cancel);dlg.addEventListener("close",()=>{dlg.removeEventListener("cancel",cancel);void syncWarehouse();},{once:true});
 go.onclick=async()=>{
  if(warehouseConfirming)return;
  let logistics;
  try{logistics=collectWarehouseLogistics(dlg);}catch(err){status.textContent=err.message;return;}
  warehouseConfirming=true;disable(true);status.textContent="正在保存…";
  let done=false;
  try{
   const photoData=await warehousePhotoBase64(photo.files[0]);
   const result=await warehouseRpc("ship_logistics",{p_sale:id,p_revision:warehouseSnapshot.revision,p_note:note.value.trim(),p_photo_base64:photoData,p_logistics:logistics});
   if(result.status==="saved")done=true;
   else status.textContent=({already_shipped:"这张单已经发货，本次没有重复保存。",invalid_photo:"照片格式不正确，请换一张。",note_too_long:"物流备注不能超过 500 个字。",conflict:"订单已更新，请重新核对后再确认。",rate:"提交太频繁，请稍后重试。",stock_short:"实际库存不足。",invalid_logistics:"物流信息格式不正确。",invalid_freight:"实际运费请输入非负金额，最多两位小数。"})[result.status]||"发货未保存，已填内容保留，请重试。";
  }catch(err){status.textContent=err.message;}
  finally{warehouseConfirming=false;disable(false);if(done)dlg.close();}
 };
 dlg.open||dlg.showModal();
}



/* @shoe-part warehouseDetailField */
function warehouseDetailField(label,value){
 return '<div class="detail-field"><span>'+e(label)+'</span><b>'+e(value||"未填写")+'</b></div>';
}

/* @shoe-part warehouseDeliveryFields */
function warehouseDeliveryFields(order){
 return warehouseDetailField("收货人",order.recipient)+warehouseDetailField("电话",order.phone)+warehouseDetailField("收货地址",order.delivery_address);
}

/* @shoe-part warehousePickDetail */
function warehousePickDetail(id){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 const details=warehouseDetailField("销售单号",order.number)+(order.shipment?warehouseDetailField("发货单号",order.shipment):"")+
  warehouseDetailField("状态",order.status)+(order.shipped_at?warehouseDetailField("发货时间",dt(order.shipped_at)):"")+
  warehouseDeliveryFields(order);
 const rows=order.items.map(x=>'<tr><td>'+e(warehouseDesc(x))+'<small>供货商：'+e(x.supplier_name||(warehouseSnapshot.supplierDataReady?"未记录":"暂未加载"))+'</small></td><td>'+e(x.qty)+'</td><td>***</td><td>***</td></tr>').join("");
 dlg.innerHTML='<style>#detail .detail-field{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee}#detail .detail-field b{text-align:right;overflow-wrap:anywhere}</style><div class="row"><h2>库房发货详情</h2>'+btn("关闭","close")+'</div>'+details+
 '<div class="record-list"><table><thead><tr><th>型号</th><th>双数</th><th>单价</th><th>金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
 warehouseDetailField("合计金额","***")+(order.status==="已发货"?'<div data-wh-evidence>正在读取物流信息…</div>':"");
 dlg.showModal();
 if(order.status==="已发货")void loadWarehouseEvidence(dlg.querySelector("[data-wh-evidence]"),id);
}

/* @shoe-end */
