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

/* @shoe-part shipping */
function shipping(){const wh=mode==="warehouse",canTrack=wh||mode==="demo";let tracking={};
const logisticsFor=id=>Object.hasOwn(tracking,id)?tracking[id]:{};
const logisticsText=id=>{const x=logisticsFor(id),fee=Number.isSafeInteger(x.freight_fen)?x.freight_fen/100:null;return [x.tracking_no,x.carrier,x.courier_name,x.phone_last4,x.note,fee===null?"":String(fee)+" "+fee.toFixed(2)].join(" ");};
root.innerHTML=head("发货一览",wh?"":btn("发货记录","records-shipment"))+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label>' + '<label>供货商<select id="shipSupplier">'+saleSupplierOptions()+'</select></label><label style="grid-column:1/-1">查询<input id="shipSearch" placeholder="'+(wh?(warehouseGuest?"型号或单号":"收货人、型号、单号或地址"):"客户、型号、单号或地址")+(canTrack?"、物流信息":"")+'"></label>'+(canTrack?'<small class="meta" style="grid-column:1/-1">也可搜物流单号、公司、快递员、电话后四位、运费或备注。</small>':'')+'</div><div id="shipList"></div>';const state=document.getElementById("shipFilter"),search=document.getElementById("shipSearch"),supplier=document.getElementById("shipSupplier"),matchesSupplier=wh?((lines,id)=>!id||lines.some(l=>String(l.supplier_id)===id)):shipmentSupplierMatcher(d),host=document.getElementById("shipList");if(wh)for(const o of [...state.options])if(["待通知库房","已取消"].includes(o.value))o.remove();state.value=shipFilterKey;let page=1;const limit=15,draw=()=>{const key=search.value.trim().toLowerCase(),rows=d.sales.map(s=>{const ls=wh?s.whItems:d.sale_lines.filter(l=>l.sale_id===s.id),c=wh?{name:s.recipient||""}:get(d,"customers",s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>wh?warehouseDesc(l):label(d,get(d,"variants",l.variant_id))))];return{s,c,sh,names,ls,source:wh?[...new Set(ls.map(l=>l.supplier_name).filter(Boolean))].join("、"):"",qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>(!supplier||matchesSupplier(x.ls,supplier.value))&&(state.value==="all"||(state.value==="pending"?x.s.status==="待发货":saleState(x.s)===state.value))&&(x.c.name+" "+orderLookupText(x.s)+" "+(x.sh?orderLookupText(x.sh)+" ":"")+(x.s.delivery_address||"")+" "+logisticsText(x.s.id)+" "+x.source+" "+x.names.join(" ")).toLowerCase().includes(key)).sort((a,b)=>{var _a,_b;return+(a.s.status==="已发货")-+(b.s.status==="已发货")||(((_a=b.sh)==null?void 0:_a.shipped_at)||b.s.created_at).localeCompare(((_b=a.sh)==null?void 0:_b.shipped_at)||a.s.created_at)}),pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages),host.innerHTML='<div class="record-count">共 '+rows.length+" 单</div>"+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr><th>状态/日期</th><th>'+(wh?(warehouseGuest?"单号/型号":"收货人/收货地址"):"客户/收货地址")+'</th><th>双数</th><th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,source,qty:qty2})=>'<tr><td><small class="record-status '+(s.status==="待发货"?"record-pending":"")+'">'+e(saleState(s))+"</small><small>"+e(recordDateKey((sh==null?void 0:sh.shipped_at)||s.created_at))+"</small></td><td><b>"+e(c.name)+"</b><small>"+e(orderNumber(s))+"</small>"+(sh?"<small>"+e(orderNumber(sh))+"</small>":"")+(logisticsFor(s.id).tracking_no?"<small>物流单号："+e(logisticsFor(s.id).tracking_no)+"</small>":"")+"<small>"+e(names[0]||"")+(names.length>1?" 等"+names.length+"款规格":"")+"</small>"+(source?"<small>供货商："+e(source)+"</small>":"")+"<small>"+e(wh&&warehouseGuest?"":s.delivery_address||"未填写地址")+"</small></td><td>"+qty2+"</td><td>"+(wh?btn("详情","wh-pick:"+s.id)+(s.status==="待发货"?btn("确认发货","wh-ship:"+s.id):""):btn("详情","detail:"+(sh?"shipment:"+sh.id:"sale:"+s.id))+shipmentActions(s))+"</td></tr>").join("")+"</tbody></table></div>":'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="shipNext" '+(page===pages?"disabled":"")+">下一页</button></div>":"");const prev=document.getElementById("shipPrev"),next=document.getElementById("shipNext");prev&&(prev.onclick=()=>{page--,draw()}),next&&(next.onclick=()=>{page++,draw()})};state.onchange=()=>{shipFilterKey=state.value;rememberScreen();page=1;draw()},search.oninput=()=>{page=1;draw()};if(supplier)supplier.onchange=search.oninput;draw();if(canTrack)void (wh?warehouseRpc("search_logistics",{}):requestOwnerShipmentLogistics("search_logistics",{})).then(rows=>{if(document.getElementById("shipList")===host&&rows&&typeof rows==="object"){tracking=rows;draw();}}).catch(()=>{});}
/* @shoe-end */
