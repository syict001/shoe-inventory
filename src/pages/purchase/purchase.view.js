/* @shoe-part boxOptions */
function boxOptions(data){var _a;const presets=(_a=data.shops[0])==null?void 0:_a.box_presets;return[{title:"女鞋 · 20 双标准箱",category:"女鞋",sizes:BOX_WOMEN,counts:[3,4,5,5,3]},{title:"女鞋 · 自配",category:"女鞋",sizes:BOX_WOMEN,counts:[]},{title:"男鞋 · 自配",category:"男鞋",sizes:BOX_MEN,counts:[]}].concat(Array.isArray(presets)?presets.filter(p=>p&&typeof p.title=="string"&&p.title.trim()&&p.title.length<=24&&validRun(p.sizes,p.counts)).slice(0,30):[])}
/* @shoe-part paintCartonCost */
function paintCartonCost(row){
  const el=row.querySelector("[name=cost]"),out=row.querySelector("[data-carton-amount]");
  const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent);
  let next="";
  if(el.value&&!el.validity.badInput)try{
    const centsPerBox=purchaseUnitCents(el.value)*capacity,tr=x=>interfaceLanguage.translate(x);
    next=tr("每箱金额")+" "+fmt(centsPerBox/100)+" · "+tr("本行金额")+" "+fmt(centsPerBox*boxes/100);
  }catch(err){}
  const valid=!!next;
  out.hidden=!valid;
  if(out.textContent!==next)out.textContent=next;
}

/* @shoe-part boxQty */
function boxQty(counts){return counts.reduce((n,c)=>n+(Number(c)||0),0)}
/* @shoe-part cartonColorSerial */
let cartonColorSerial=0;

/* @shoe-part boxLine */
function boxLine(){
 const colorName="carton_color_"+(++cartonColorSerial);
 return '<div class="formline" data-box-row><div class="row"><h3>整箱进货 <span class="carton-range" translate="no"><span data-carton-range="zh"></span><span data-carton-range="en"></span><span data-carton-range="ja"></span></span></h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field(colorName,"颜色","text",'required autocomplete="off" data-carton-color')+brandEditField()+field("cost","每双进价","number",'min="0" max="1000000000" step=".01" inputmode="decimal" required')+'</div>'
 +'<div class="carton-inline"><input type="hidden" name="category" value=""><div class="carton-genders" role="group" aria-label="鞋类"><button type="button" class="secondary" data-carton-gender="女鞋" aria-pressed="false">女鞋</button><button type="button" class="secondary" data-carton-gender="男鞋" aria-pressed="false">男鞋</button></div>'
 +'<div class="carton-controls"><label>每箱规格<select data-carton-capacity><option value="20">20 双</option><option value="30">30 双</option></select></label><div><span class="carton-box-label">箱数</span><div class="carton-stepper" role="group" aria-label="箱数"><button type="button" class="secondary" data-carton-less aria-label="减少一箱">−</button><output data-carton-boxes aria-live="polite">1</output><button type="button" class="secondary" data-carton-more aria-label="增加一箱">+</button></div></div></div>'
 +'<p class="meta carton-status" data-carton-status role="status"></p><p class="meta carton-amount" data-carton-amount role="status" hidden></p><div data-carton-fields hidden></div></div></div>';
}

/* @shoe-part wireCartonRow */
function wireCartonRow(row,calc){
 const $=s=>row.querySelector(s),category=$("[name=category]"),capacity=$("[data-carton-capacity]"),
       amount=$("[data-carton-boxes]"),fields=$("[data-carton-fields]"),notice=$("[data-carton-status]");
 const drafts={"女鞋":Array(5).fill(0),"男鞋":Array(5).fill(0)};
 let boxes=1,sizes=[],counts=[];
 const tr=text=>interfaceLanguage.translate(text);
 function update(){
  const target=Number(capacity.value),total=boxQty(counts),diff=target-total;
  amount.textContent=String(boxes);
  $("[data-carton-less]").disabled=boxes<=1;$("[data-carton-more]").disabled=boxes>=BOX_MAX;
  const title=category.value+" · 自配";
  row.boxChoice=category.value&&diff===0?{boxes,sizes:sizes.slice(),counts:counts.slice(),title,capacity:target,presetName:""}:null;
  const status=!category.value?tr("先选女鞋或男鞋。"):diff?
    tr(diff>0?"还差 {n} 双。":"超出 {n} 双，请减少双数。").replace("{n}",String(Math.abs(diff))):
    tr("配码已配齐。")+" "+total+" × "+boxes+" = "+total*boxes+" "+tr("双");
  if(notice.textContent!==status)notice.textContent=status;
  notice.classList.toggle("carton-invalid",!!category.value&&diff!==0);
  calc();
 }
 for(const chip of row.querySelectorAll("[data-carton-gender]"))chip.onclick=()=>{
  if(category.value===chip.dataset.cartonGender)return;
  draftTouched=true;
  category.value=chip.dataset.cartonGender;
  sizes=category.value==="女鞋"?BOX_WOMEN:BOX_MEN;counts=drafts[category.value];
  for(const peer of row.querySelectorAll("[data-carton-gender]"))peer.setAttribute("aria-pressed",String(peer===chip));
  fields.hidden=false;
  fields.innerHTML='<div class="box-size-grid">'+sizes.map((size,i)=>'<div class="box-size-column"><span aria-hidden="true">'+e(size+"码")+'</span><div class="box-size-dial"><div class="box-qty-wheel" data-box-size="'+i+'" role="spinbutton" tabindex="0" aria-label="'+e(size+"码双数")+'" aria-valuemin="0" aria-valuemax="'+BOX_SIZE_MAX+'"></div></div></div>').join("")+'</div>';
  fields.querySelectorAll("[data-box-size]").forEach((host,i)=>boxSizeQuantityWheel(host,counts[i],n=>{const changed=counts[i]!==n;if(changed){counts[i]=n;draftTouched=true}update();if(changed)row.dispatchEvent(new Event("carton-quantities",{bubbles:true}));}));
  update();
 };
 row.restoreCartonDraft=group=>{
  const choice=group.box;
  const chip=[...row.querySelectorAll("[data-carton-gender]")].find(b=>b.dataset.cartonGender===group.category);
  if(!chip)return;
  choice.counts.forEach((v,i)=>{drafts[group.category][i]=v});boxes=choice.boxes;capacity.value=String(choice.capacity);
  category.value="";chip.click();update();draftTouched=false;
 };
 const step=dir=>{boxes=Math.max(1,Math.min(BOX_MAX,boxes+dir));draftTouched=true;update()};
 $("[data-carton-less]").onclick=()=>step(-1);$("[data-carton-more]").onclick=()=>step(1);
 capacity.onchange=update;
 update();
}

/* @shoe-part purchaseLine */
function purchaseLine(){return'<div class="formline"><div class="row"><h3>进货明细</h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field("color","颜色","text","required")+shoeCategoryField("")+brandEditField()+field("size","尺码","text","required")+field("qty","双数","number",'inputmode="numeric" min="1" step="1" required')+field("cost","每双进价","number",'inputmode="decimal" min="0" step=".01" required')+"</div></div>"}
/* @shoe-part openSupplierOrder */
function openSupplierOrder(){
 if(saving||dlg.open)return;
 const suppliers=d.suppliers.filter(s=>!s.inactive_at).sort((a,b)=>a.name.localeCompare(b.name,"zh-CN"));
 if(!suppliers.length){appAlert("请先在供货商管理添加供货商。");return}
 const currentParty=document.querySelector("#entry #partyInput")?.value.trim();
 const opt='<option value="">请选择供货商</option>'+suppliers.map(s=>'<option value="'+e(s.id)+'">'+e(shortSaleSupplier(s.name))+'</option>').join("");
 dlg.innerHTML='<div class="row"><h2>订货</h2>'+btn("关闭","close")+'</div><form data-supplier-order novalidate><label>供货商<select name="supplier" required>'+opt+'</select></label><div data-order-lines></div><button type="button" class="secondary" data-add-order-line>＋ 添加鞋款</button><div class="fields"><label>希望到货日期（选填）<input name="arrival" type="date"></label><label>给供货商的备注（选填）<input name="memo" maxlength="120"></label></div><button type="submit">生成订货图片</button><p class="meta" data-order-error role="alert" hidden></p></form><section data-order-image hidden></section>';
 const form=dlg.querySelector("[data-supplier-order]"),rows=form.querySelector("[data-order-lines]"),selector=form.elements.supplier,host=dlg.querySelector("[data-order-image]"),status=form.querySelector("[data-order-error]");
 const report=txt=>{status.textContent=interfaceLanguage.translate(txt);status.hidden=!txt;};
 const addButton=form.querySelector("[data-add-order-line]");
 function fillModels(row){
  const select=row.querySelector('[data-order-model]'),options=supplierOrderModels(d,selector.value);
  select.hidden=options.length===0;select.innerHTML='<option value="">从以前订过的型号选（选填）</option>'+options.map(p=>'<option value="'+e(p.sku)+'">'+e(p.sku+" · "+p.name)+'</option>').join("");
 }
 function addLine(){
  if(rows.children.length>=30)return;
  rows.insertAdjacentHTML("beforeend",'<div class="formline"><div class="row"><b>订货明细</b><button type="button" class="secondary" data-remove-order-line>移除</button></div><select aria-label="以前订过的型号" data-order-model hidden></select><div class="fields"><label>型号<input name="sku" maxlength="45" required></label><label>颜色<input name="color" maxlength="20" required></label><label>箱数<input name="boxes" type="number" inputmode="numeric" min="1" max="99" step="1" value="1" required></label><label>每箱双数<input name="perBox" type="number" inputmode="numeric" min="1" max="99" step="1" required></label><label>每双订货价<input name="unit" type="number" inputmode="decimal" min="0" max="1000000000" step=".01" required></label><label>配码要求（选填）<input name="sizes" maxlength="50" placeholder="例如：40码5双，41码10双"></label></div></div>');
  fillModels(rows.lastElementChild);addButton.disabled=rows.children.length>=30;
 }
 const preselected=suppliers.find(x=>x.name===currentParty);
 if(preselected)selector.value=preselected.id;
 let previous=selector.value;
 selector.onchange=()=>{
  if(previous!==selector.value&&rows.querySelector('[name=sku]')&&[...rows.querySelectorAll('[name=sku]')].some(x=>x.value.trim())){
   if(!appConfirm("更换供货商会清除本次订货明细。继续吗？")){selector.value=previous;return}
   rows.innerHTML="";addLine();
  }
  previous=selector.value;
  for(const row of rows.children)fillModels(row);
 };
 addButton.onclick=addLine;
 rows.onclick=ev=>{const button=ev.target.closest("[data-remove-order-line]");if(button&&rows.children.length>1){button.closest(".formline").remove();addButton.disabled=false}};
 rows.onchange=ev=>{if(ev.target.hasAttribute("data-order-model")&&ev.target.value){const r=ev.target.closest(".formline");r.querySelector("[name=sku]").value=ev.target.value;}}
 form.onsubmit=ev=>{
  ev.preventDefault();report("");
  try{
   const supplier=d.suppliers.find(s=>!s.inactive_at&&s.id===selector.value);
   check(supplier,"请选择供货商。");
   const lines=[...rows.children].map(row=>Object.fromEntries([...row.querySelectorAll("input")].map(x=>[x.name,x.value])));
   const test=location.pathname.includes("/v3-test/")||mode==="demo";
   const when=stamp(),text=supplierOrderText({supplier:shortSaleSupplier(supplier.name),lines,arrival:form.elements.arrival.value,memo:form.elements.memo.value,test,when});
   const images=renderPickingImages(text,beijingDateKey(when)).map(i=>({...i,name:i.name.replace(/^picking-/,"supplier-order-")}));
   host.innerHTML='<div class="row"><h2>订货图片预览</h2><button type="button" class="secondary" data-return-order>返回修改</button></div><p class="meta">请核对图片，再用微信选人发送。不能直接分享时，长按图片保存后，从微信相册发送。</p><p class="meta" data-share-order-status role="status" hidden></p>';
   const shareStatus=host.querySelector("[data-share-order-status]");
   const message=txt=>{shareStatus.textContent=interfaceLanguage.translate(txt);shareStatus.hidden=false};
   for(const [n,item] of images.entries()){
    const file=pickingImageFile(item),card=document.createElement("section");
    card.className="picking-image-card";
    card.innerHTML='<div class="actions"><button type="button" data-share-order>分享图片</button><a class="picking-download" download>保存图片</a></div><img class="picking-image" alt="订货单图片">';
    card.querySelector("img").src=item.data;
    const link=card.querySelector("a");link.href=item.data;link.download=item.name;
    card.querySelector("button").onclick=()=>{
     if(!canSharePickingFile(file)){message("当前浏览器不能直接分享。请长按图片保存，从微信相册发送。");return}
     try{navigator.share({files:[file]}).catch(err=>{if(err.name!=="AbortError")message("分享未完成，请长按图片保存后从微信发送。")});}catch(err){message("分享未完成，请长按图片保存后从微信发送。")}
    };
    if(images.length>1)card.querySelector("img").alt+=" "+(n+1)+" / "+images.length;
    host.appendChild(card);
   }
   host.querySelector("[data-return-order]").onclick=()=>{host.hidden=true;form.hidden=false;dlg.scrollTop=0};
   form.hidden=true;host.hidden=false;dlg.scrollTop=0;
  }catch(err){report(err.message)}
 };
 addLine();
 dlg.showModal();dlg.scrollTop=0;
}


/* @shoe-part pendingPurchaseList */
function pendingPurchaseList(){
 const drafts=purchaseDrafts(d);
 return drafts.length?'<section class="panel"><h3>待入库 · '+drafts.length+'</h3>'+drafts.slice().reverse().map(p=>'<div class="record pending-purchase-card"><b>'+e(p.doc_no)+' · '+e(p.supplier)+'</b><div class="actions pending-purchase-actions">'+btn("编辑 / 入库","pending-purchase:"+p.id)+btn("删除","delete-pending-purchase:"+p.id,"danger")+'</div></div>').join("")+'</section>':"";
}

/* @shoe-part restorePendingPurchase */
function restorePendingPurchase(form,lines,pending,calc){
 form.pendingPurchase={id:pending.id,updated_at:pending.updated_at};
 form.purchaseAutoPaid=pending.auto_paid===true;
 form.pendingPhoto=pending.photo||"";
 if(form.pendingPhoto)form.querySelector("#entryPhotoStatus").textContent=interfaceLanguage.translate("已选照片");
 for(const name of ["paid","memo","payMethod"])form.elements[name].value=pending[name==="payMethod"?"method":name]??"";
 form.elements.party.value=pending.supplier;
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

/* @shoe-part openPurchaseConfirm */
function openPurchaseConfirm(form,draft,groups,photo){
 if(dlg.open||saving||!form.isConnected)return;
 const base=form.pendingPurchase,id=base?.id||appRandomUUID(),copy=appCloneData(d),sampleId=purchaseWithExtras(copy,draft,photo);
 dlg.innerHTML='<section class="sale-review"><div class="row sale-review-head"><h2>进货预览</h2>'+btn("返回修改","close")+'</div><p class="meta">待入库单可继续编辑，确认入库才增加库存和登记付款。</p>'+purchaseDetail(sampleId,()=>"",copy,true,base?purchaseDrafts(d).find(p=>p.id===id)?.doc_no:"")+(photo?'<img class="sale-review-photo" alt="附件照片" src="'+e(photo)+'">':"")+'<div class="sale-review-foot"><p class="meta" data-purchase-confirm-status role="status" aria-live="polite" hidden></p><div class="actions"><button type="button" class="secondary" data-purchase-draft-submit>'+e(base?"保存修改":"保存待入库单")+'</button><button type="button" data-purchase-confirm-submit>确认入库</button></div></div></section>';
 const buttons=[...dlg.querySelectorAll("[data-purchase-draft-submit],[data-purchase-confirm-submit],[data-action=close]")],note=dlg.querySelector("[data-purchase-confirm-status]");
 const report=msg=>{note.hidden=false;note.textContent=interfaceLanguage.translate(msg)};
 function finish(intake){
  draftTouched=false;filter="purchase";
  const destination=intake?"records":"purchase";
  const waitBack=navState?.layer==="detail"&&history.state?.shoeNav===navSession;
  if(waitBack){
   let done=false;
   const proceed=()=>{if(done)return;done=true;window.removeEventListener("popstate",proceed);if(screen==="purchase"&&form.isConnected)route(destination)};
   window.addEventListener("popstate",proceed,{once:true});setTimeout(proceed,450);dlg.close();
  }else{dlg.close();route(destination)}
 }
 for(const button of buttons.filter(x=>x.hasAttribute("data-purchase-draft-submit")||x.hasAttribute("data-purchase-confirm-submit")))button.onclick=async()=>{
  if(saving||button.disabled||!dlg.open||!form.isConnected)return;
  const intake=button.hasAttribute("data-purchase-confirm-submit");
  buttons.forEach(x=>x.disabled=true);report("正在保存到数据库…");
  if(syncPending)try{await syncPending}catch(err){}
  if(!button.isConnected||!dlg.open||!form.isConnected)return;
  try{
   const completed=intake?d.purchases.some(p=>p.pending_purchase_id===id):!base&&purchaseDrafts(d).some(p=>p.id===id);
   const ok=completed||await act(()=>savePendingPurchase(d,base,id,draft,groups,photo,intake),report,()=>{},false);
   if(ok&&button.isConnected&&dlg.open)finish(intake);
  }catch(err){if(button.isConnected)report(err.message)}
  finally{if(button.isConnected)buttons.forEach(x=>x.disabled=false)}
 };
 dlg.showModal();dlg.scrollTop=0;
}

/* @shoe-part purchaseCorrectionHistory */
function purchaseCorrectionHistory(p){
 const history=p.note_corrections??[];
 return history.length?'<details class="purchase-detail-more"><summary>备注更正记录 · '+history.length+' 条</summary>'+
  history.slice().reverse().map(r=>'<p><small>'+e(dt(r.created_at))+' · '+e(r.reason)+'</small><br>原备注：'+e(r.previous||"（无）")+'<br>新备注：'+e(r.next||"（无）")+'</p>').join("")+"</details>":"";
}

/* @shoe-part editPurchaseCorrection */
function editPurchaseCorrection(id){
 const p=get(d,"purchases",id);
 correctionDialog("更正采购备注",'<p class="meta">只更正备注，不会改原采购单的供应商、件数、单价、付款或库存。</p><label>采购备注<textarea name="note" maxlength="300">'+e(p.notes??"")+'</textarea></label>',
  f=>correctPurchaseNote(d,id,f.note.value,f.reason.value),"purchase",id);
}

/* @shoe-part purchaseDetail */
function purchaseDetail(id,flow,data=d,preview=false,previewNumber="",readOnly=false){const p=get(data,"purchases",id),supplier=get(data,"suppliers",p.supplier_id),items2=data.purchase_lines.filter(l=>l.purchase_id===id),groups=new Map,productNames=new Map,lotsById=new Map(items2.map(l=>[l.id,l]));let pairs=0,total=0;for(const l of items2){const price=cents(l.unit_cost),key=JSON.stringify([l.variant_id,price]);groups.has(key)||groups.set(key,{variant:l.variant_id,price,qty:0}),groups.get(key).qty+=l.qty,pairs+=l.qty,total+=l.qty*price}const rows=[...groups.values()].map(l=>{const v=get(data,"variants",l.variant),model=get(data,"products",v.product_id);return model.name&&productNames.set(model.id,[model.sku,model.name]),'<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+"/"+v.size)+"</span></th><td>"+e(l.qty)+"</td><td>"+e(fmt(yuan(l.price)))+"</td><td>"+e(fmt(yuan(l.qty*l.price)))+"</td></tr>"}).join(""),boxed=boxBalances(data,id),movements=data.inventory_movements.filter(m=>lotsById.has(m.lot_id)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),history2='<details class="purchase-detail-more"><summary>关联出入库 · '+movements.length+" 条</summary>"+(movements.length?movements.map(m=>{const l=lotsById.get(m.lot_id),v=get(data,"variants",l.variant_id);return'<div class="purchase-flow-item"><small>'+e(label(data,v)+(l.box_no?" · 第 "+l.box_no+" 箱":""))+"</small>"+flow(m)+"</div>"}).join(""):'<p class="meta">暂无记录</p>')+"</details>",date=beijingDateKey(p.created_at),clock=beijingClock(p.created_at),entered=date?date+" "+clock.toISOString().slice(11,16):"日期未记录",slip=receiptData(data,"purchase",id);return'<section class="purchase-detail"><dl class="purchase-detail-meta"><div><dt>进货单号</dt><dd>'+e(preview?(previewNumber||"未生成"):orderNumber(p))+"</dd></div><div><dt>供应商</dt><dd>"+e(supplier.name)+"</dd></div><div><dt>入库时间（北京时间）</dt><dd>"+e(preview?"确认后入库":entered)+"</dd></div>"+(p.notes?"<div><dt>备注</dt><dd>"+e(p.notes)+"</dd></div>":"")+'</dl><div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="入库商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="入库商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="purchase-detail-total"><div><span>合计 <b>'+e(pairs)+" 双</b></span><strong>"+e(fmt(yuan(total)))+"</strong></div>"+(preview?"":receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp))+"</div>"+(boxed.length?'<details class="purchase-detail-more"><summary>整箱明细 · '+boxed.length+" 箱</summary>"+boxed.map(b=>preview?'<p class="meta">'+e(b.no+" 箱 · "+b.title+" · "+b.sizes.map(s=>s.size+"码×"+s.physical).join(" · "))+"</p>":boxCard(b)).join("")+"</details>":"")+(preview?'<dl class="purchase-detail-meta"><div><dt>本次付款</dt><dd>'+e(fmt(data.payments.filter(x=>x.purchase_id===id).reduce((n,x)=>n+Number(x.amount),0)))+'</dd></div></dl>':history2)+(productNames.size?'<details class="purchase-detail-more"><summary>商品名称</summary>'+[...productNames.values()].map(([sku,name])=>"<p><b>"+e(sku)+"</b> "+e(name)+"</p>").join("")+"</details>":"")+(preview?"":purchaseCorrectionHistory(p)+(readOnly?"":'<div class="actions">'+btn("更正采购备注","edit-purchase-note:"+id)+"</div>"))+"</section>"}
/* @shoe-end */
