/* @shoe-part phoneDigits */
function phoneDigits(value){return (String(value||"").match(/[0-9０-９]/g)||[]).length;}

/* @shoe-part checkedPhone */
function checkedPhone(value){const input=String(value!=null?value:"").trim().replace(/[０-９]/g,ch=>String(ch.charCodeAt(0)-65296)).replace(/＋/g,"+").replace(/[－–—]/g,"-").replace(/（/g,"(").replace(/）/g,")");if(!input)return"";check(phoneDigits(input)<=PHONE_MAX_DIGITS,PHONE_LIMIT_TEXT);check(input.length<=35&&/^\+?[0-9\s()-]+$/.test(input),PHONE_HINT);const number=input.replace(/[\s()-]/g,""),mainland=n=>/^1[3-9]\d{9}$/.test(n)||/^0[1-9]\d{8,10}$/.test(n);let valid;if(number.startsWith("+86")){const local=number.slice(3);valid=mainland(local)||!/^1[3-9]/.test(local)&&/^[1-9]\d{8,10}$/.test(local)&&mainland("0"+local)}else valid=number.startsWith("+")?/^\+[1-9]\d{7,14}$/.test(number):mainland(number);return check(valid,PHONE_HINT),input}
/* @shoe-part e */
const e=s=>String(s!=null?s:"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]),fmt=n=>"¥"+money(n).toFixed(2),dt=x=>beijingDateKey(x)?beijingClock(x).toISOString().slice(0,19).replace("T"," ")+"（北京时间）":"日期未记录",titles={home:"工作台",purchase:"进货入库",sale:"销售开单",ship:"库房发货",stock:"库存查询",return:"退货管理",records:"业务记录"},items=[["home","⌂","首页"],["purchase","↓","进货"],["sale","＋","销售"],["ship","⇢","发货"],["stock","▤","库存"],["return","↶","退货"],["finance","¥","对账"]],btn=(label2,action,cls="secondary")=>'<button type="button" class="'+cls+'" data-action="'+e(action)+'">'+e(label2)+"</button>";
/* @shoe-part head */
function head(t,extra="",className=""){return'<div class="top'+(className?" "+className:"")+'"><div class="page-title">'+(screen!=="home"?btn("返回","back","secondary page-back"):"")+"<h1>"+e(t)+"</h1></div>"+extra+"</div>"}
/* @shoe-part field */
function field(name,label2,type="text",extra=""){return"<label>"+e(label2)+'<input name="'+e(name)+'" type="'+type+'" '+extra+"></label>"}
/* @shoe-part card */
function card(title,status,sub,actions){return'<article class="record"><div class="row"><h3>'+e(title)+"</h3>"+(status?'<span class="status '+(status.startsWith("待")?"pending":"")+'">'+e(status)+"</span>":"")+'</div><p class="meta">'+e(sub)+'</p><div class="actions">'+actions+"</div></article>"}
/* @shoe-part shoeCategoryField */
function shoeCategoryField(value){return'<label>鞋类<select name="category"><option value="">未标记</option>'+shoeCategories.map(c=>'<option value="'+c+'"'+(c===value?" selected":"")+">"+c+"</option>").join("")+"</select></label>"}
/* @shoe-part typedBrand */
function typedBrand(data,raw){const name=String(raw||"").trim();if(!name)return"";check(name.length<=40,"品牌最多 40 字");const same=data.products.find(p=>typeof p.brand=="string"&&p.brand.toLowerCase()===name.toLowerCase());return same?same.brand:name}
/* @shoe-part brandsOf */
function brandsOf(products){const map=new Map;for(const p of products)typeof p.brand=="string"&&p.brand.trim()&&map.set(p.brand.toLowerCase(),p.brand);return[...map.values()].sort((a,b)=>a.localeCompare(b,"zh-CN"))}
/* @shoe-part brandOptions */
function brandOptions(brands){return brands.map(b=>'<option value="brand:'+e(b.toLowerCase())+'">'+e(b)+"</option>").join("")}
/* @shoe-part brandEditField */
function brandEditField(value=""){const brands=brandsOf(d.products);return'<div data-brand-editor><label>品牌<select name="brandPick"><option value="">未标记</option>'+brandOptions(brands)+'<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace('value="brand:'+e(value.toLowerCase())+'"','value="brand:'+e(value.toLowerCase())+'" selected')}
/* @shoe-part brandEditorChange */
function brandEditorChange(holder){const el=holder.querySelector("[name=brandNew]"),active=holder.querySelector("[name=brandPick]").value==="new:";holder.querySelector("[data-brand-new]").hidden=!active,el.disabled=!active,el.required=active,active&&el.focus()}
/* @shoe-part chosenBrand */
function chosenBrand(holder){const select=holder.querySelector("[name=brandPick]");return select.value?select.value==="new:"?typedBrand(d,holder.querySelector("[name=brandNew]").value):select.options[select.selectedIndex].textContent:""}
/* @shoe-part partyPicker */
function partyPicker(buy){const label2=buy?"供货商":"客户";return'<div class="party-picker"><div class="customer-party-label"><label for="partyInput">'+label2+'名称</label></div><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择'+label2+'" aria-controls="partyOptions" aria-expanded="false"><button type="button" class="secondary" id="partyToggle" aria-label="展开'+label2+'列表">▾</button>'+(buy?"":'<button type="button" class="secondary" data-open-customer-history disabled>历史订单</button>')+'</div><div class="party-options" id="partyOptions" hidden></div></div>'}
/* @shoe-part wirePartyPicker */
function wirePartyPicker(f,buy){const input=f.elements.party,box=f.querySelector("#partyOptions"),toggle=f.querySelector("#partyToggle"),type=buy?"供货商":"客户",table=buy?"suppliers":"customers";let lastParty="";const autofill=()=>{const name=input.value.trim(),c=d[table].find(c2=>c2.name===name&&(buy||!c2.inactive_at));if(!buy&&name!==lastParty){for(const k of["recipient","phone","delivery_address"])f.elements[k].value=(c?.[k])||"";syncPhoneDial(f.elements.phone);}lastParty=name};if(!buy){
  toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","detail");
  input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");
  toggle.onclick=()=>openCustomerFinder(input.value,name=>{input.value=name;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))},toggle);
  input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true});
  return;
 }const picker=document.createElement("select");picker.hidden=true;picker.setAttribute("aria-hidden","true");picker.setAttribute("aria-label",type);box.append(picker);toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","shoeSelectWheel");input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");picker.addEventListener("change",()=>{input.value=picker.value;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))});toggle.onclick=()=>{const key=input.value.trim(),parties=d[table].filter(c=>!c.inactive_at).sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")),inactive=d[table].some(c=>c.name===key&&c.inactive_at);picker.replaceChildren();for(const c of parties){const o=new Option(c.name+(c.phone?" · "+c.phone:""),c.name);picker.add(o)}if(key&&!inactive&&!parties.some(c=>c.name===key))picker.add(new Option("＋ 使用新"+type+"："+key,key));picker.selectedIndex=Array.from(picker.options).findIndex(o=>o.value===key);if(!picker.options.length){appAlert(buy&&inactive?"该供货商已停用，请先在供货商管理恢复使用。":"暂无"+type+"，直接输入新名称即可");input.focus();return}openShoeSelect(picker,{title:interfaceLanguage.translate("选择"+type),search:true,trigger:toggle,query:key&&!parties.some(c=>c.name===key)?key:""})};input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true})}
/* @shoe-part entry */
function entry(buy,pending=null){root.innerHTML=head(buy?"进货入库":"销售开单",'<div class="actions'+(buy?" purchase-header-actions":"")+'" style="margin:0;justify-content:flex-end">'+(buy?btn("订货","supplier-order"):"")+btn(buy?"供货商管理":"客户管理",buy?"suppliers":"customers")+btn("历史记录",buy?"records-purchase":"records-sale")+"</div>",buy?"purchase-entry-head":"")+(buy?pendingPurchaseList():"")+'<form id="entry" class="panel'+(buy?"":" sale-entry")+'">'+partyPicker(buy)+'<div id="lines">'+(buy?boxLine():saleLine())+"</div>"+(buy?'<div class="actions">'+btn("＋ 添加整箱","add-box")+btn("＋ 添加散双","add")+"</div>":btn("＋ 添加一行","add")+deliveryFields())+(buy?"":'<div class="sale-collection-label"><span class="sale-sku-label">收款情况</span><select name="collection_state" hidden aria-hidden="true"><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select><div class="sale-collection-buttons" role="group" aria-label="收款情况"><button type="button" data-collection-choice="full" aria-pressed="false">已收齐</button><button type="button" data-collection-choice="partial" aria-pressed="false">只收一部分</button><button type="button" data-collection-choice="none" aria-pressed="false">还没收</button></div></div>')+'<div class="fields'+(buy?"":" sale-payment")+'" style="margin-top:14px">'+(buy?'<div>'+field("paid","实付","number",'value="0" min="0" step=".01" inputmode="decimal" aria-describedby="purchasePaidHint" required')+'<small class="meta" id="purchasePaidHint"></small></div>':"<div>"+field("paid","实收（元）","number",'value="" min="0" step=".01" inputmode="decimal" readonly aria-describedby="paidHint"')+'<small class="meta" id="paidHint">先选择收款情况。</small></div>')+'<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label><label>备注<input name="memo" maxlength="300"></label></div><div class="entry-photo"><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">添加照片</span><input class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button style="width:100%;margin-top:10px">'+(buy?"预览进货":"预览开单")+"</button></form>";const f=document.getElementById("entry"),lines=document.getElementById("lines");const photoInput=f.elements.image,photoStatus=f.querySelector("#entryPhotoStatus");photoInput.addEventListener("change",()=>{const selected=photoInput.files&&photoInput.files[0];if(selected){photoStatus.setAttribute("translate","no");photoStatus.textContent=selected.name}else{photoStatus.removeAttribute("translate");photoStatus.textContent="未选照片（可不填）"}});let partialPaid="",stockSnapshot=null,stockLots=[],stockSource=null,lastPriceData=null,lastPriceName="",lastPrices=new Map();
 if(!buy)f.addEventListener("click",ev=>{
  const button=ev.target.closest("[data-sale-clear]");
  if(!button)return;
  const row=button.closest(".formline"),qty=row.querySelector("[name=qty]"),price=row.querySelector("[name=price]");
  if((qty.value!==""||price.value!==""||qty.validity.badInput||price.validity.badInput)&&!appConfirm("清除本行筛选也会清空本行的双数和售价。继续吗？"))return;
  for(const name of ["sale_model","sale_color","sale_size","supplier_id"])row.querySelector("[name="+name+"]").value="";
  for(const chip of row.querySelectorAll("[data-sale-category]"))chip.setAttribute("aria-pressed",String(chip.dataset.saleCategory===""));
  qty.value=price.value="";delete row.dataset.sameLinePrice;
  draftTouched=true;
  filterSaleRow(row,calc,"clear");
  row.querySelector("[data-sku-picker]").focus({preventScroll:true});
 });
 function draftStock(){
  if(buy)return;
  if(stockSnapshot!==d){stockSnapshot=d;stockLots=lots(d);stockSource=lotSupplierLookup(d)}
  showDraftSaleStock(lines.children,stockLots,stockSource);
  const name=f.elements.party.value.trim();
  if(lastPriceData!==d||lastPriceName!==name){lastPriceData=d;lastPriceName=name;lastPrices=previousSalePrices(d,name)}
  paintPreviousSalePrices(lines.children,lastPrices);
 }buy||(f.refreshDraftStock=draftStock,draftStock());const paidInput=f.elements.paid,collectionInput=buy?null:f.elements.collection_state,paidHint=buy?null:document.getElementById("paidHint");function paintCollection(rawTotal){if(buy)return;const kind=collectionInput.value,total=money(rawTotal),partial=kind==="partial";for(const b of f.querySelectorAll("[data-collection-choice]"))b.setAttribute("aria-pressed",String(b.dataset.collectionChoice===kind));paidInput.readOnly=!partial,paidInput.required=partial,f.elements.payMethod.disabled=!(kind==="full"||partial),kind==="full"?paidInput.value=total.toFixed(2):kind==="none"?paidInput.value="0.00":partial||(paidInput.value="");const v=Number(paidInput.value),invalid=partial&&(!paidInput.value||!(v>0&&v<total)),explanation=kind==="full"?"按本单合计实收。":kind==="none"?"本单不记收款。":partial?"填写实际收到的金额，须大于 0 且小于应收。":"先选择收款情况。";paidHint.textContent=explanation,paidInput.setCustomValidity(invalid?explanation:"")}function paintPurchasePaid(){
 if(!buy)return;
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
function updateSaleDuplicateNotices(focus=false){
 const rows=[...lines.children],items=rows.map(readSaleRow),duplicates=saleDuplicateLines(items),byRow=new Map(duplicates.map(item=>[item.index,item]));
 rows.forEach((row,index)=>{
  let note=row.querySelector("[data-sale-duplicate]"),info=byRow.get(index);
  if(!info){if(note)note.hidden=true;return}
  if(!note){
   note=document.createElement("div");note.className="notice";note.setAttribute("data-sale-duplicate","");
   const message=document.createElement("p");message.setAttribute("role","status");note.append(message);
   const merge=document.createElement("button");merge.type="button";merge.className="secondary";merge.setAttribute("data-sale-merge","");note.append(merge);
   row.append(note);
  }
  note.hidden=false;
  const msg=note.querySelector("p"),message=saleDuplicateMessage(info);
  if(msg.textContent!==message)msg.textContent=message;
  const button=note.querySelector("[data-sale-merge]"),a=Number(items[info.first].qty),b=Number(items[index].qty);
  button.hidden=!(info.samePrice&&Number.isSafeInteger(a)&&a>0&&Number.isSafeInteger(b)&&b>0&&a+b<=1000000);
  button.textContent="合到第 "+(info.first+1)+" 行";
 });
 if(focus&&duplicates.length){
  const first=duplicates[0],row=rows[first.index];
  row.scrollIntoView({block:"center"});row.querySelector(first.differentPrice?"[name=price]":"[name=qty]")?.focus({preventScroll:true});
 }
 return duplicates;
}
function calc(){if(buy)paintCartonRows(lines);let q=0,a=0,b=0;for(const el of lines.children){const pick=el.boxChoice;let n=el.hasAttribute("data-box-row")?pick?boxQty(pick.counts)*pick.boxes:0:Number(el.querySelector("[name=qty]").value)||0,isBox=el.hasAttribute("data-box-row");q+=n;if(buy){a+=purchaseDraftLineCents(el);if(isBox){if(pick)b+=pick.boxes;paintCartonCost(el)}}else a+=n*(Number(el.querySelector("[name=price]").value)||0)}document.getElementById("total").textContent="合计 "+(b?b+" 箱 · ":"")+q+" 双 · "+fmt(buy?a/100:a),paintCollection(a),paintPurchasePaid(),draftStock();if(!buy)updateSaleDuplicateNotices();}collectionInput&&(collectionInput.onchange=()=>{collectionInput.value==="partial"&&(paidInput.value=partialPaid),calc()},paintCollection(0)),wirePartyPicker(f,buy),f.addEventListener("input",ev=>{if(buy&&ev.target===paidInput)f.purchaseAutoPaid=false;ev.target!==collectionInput&&(!buy&&ev.target===paidInput&&collectionInput.value==="partial"&&(partialPaid=paidInput.value),calc())}),f.addEventListener("change",ev=>{if(!buy&&ev.target===f.elements.party){calc();return}if(buy&&ev.target.name==="brandPick"){brandEditorChange(ev.target.closest("[data-brand-editor]"));return}if(!buy&&(["supplier_id","condition"].includes(ev.target.name)||ev.target.hasAttribute("data-sale-facet"))){if(ev.target.name==="sale_model")draftTouched=true;filterSaleRow(ev.target.closest(".formline"),calc,ev.target.name);return}if(buy&&ev.target.name==="category"){ev.target.dataset.manual="1";return}if(!buy&&["variant_id","condition"].includes(ev.target.name)){const row=ev.target.closest(".formline"),v=row.querySelector("[name=variant_id]").value,c=row.querySelector("[name=condition]").value,supplier=row.querySelector("[name=supplier_id]").value,source=supplier?lotSupplierLookup(d):null,matches=lots(d).filter(l=>l.variant_id===v&&l.condition===c&&l.available>0&&(!supplier||source(l.lot_id)===supplier));c==="折价"&&matches.length&&!row.dataset.sameLinePrice&&(row.querySelector("[name=price]").value=matches[0].resale_price||0),delete row.dataset.sameLinePrice,calc()}}),buy||f.addEventListener("invalid",ev=>{if(ev.target.name!=="variant_id")return;ev.preventDefault();const row=ev.target.closest(".formline"),trigger=row.querySelector("[data-sku-picker]");row.querySelector("[data-sku-required]").textContent=interfaceLanguage.translate(row.querySelector("[name=sale_model]").value?"请选择颜色和尺码":"先选择进货型号"),row.querySelector("[data-sku-required]").hidden=!1,trigger.setAttribute("aria-invalid","true"),trigger.focus()},!0),f.addEventListener("click",ev=>{
 const merge=ev.target.closest("[data-sale-merge]");
 if(!buy&&merge){
  const rows=[...lines.children],index=rows.indexOf(merge.closest(".formline")),items=rows.map(readSaleRow);
  const match=saleDuplicateLines(items).find(item=>item.index===index);
  if(!match?.samePrice)return;
  const a=Number(items[match.first].qty),b=Number(items[index].qty);
  if(!Number.isSafeInteger(a)||a<1||!Number.isSafeInteger(b)||b<1||a+b>1000000)return;
  const target=rows[match.first].querySelector("[name=qty]");
  target.value=String(a+b);rows[index].remove();draftTouched=true;calc();target.focus();return;
 }
 const payment=ev.target.closest("[data-collection-choice]");if(!buy&&payment){draftTouched=true;collectionInput.value=payment.dataset.collectionChoice;collectionInput.dispatchEvent(new Event("change",{bubbles:true}));return}const repeat=ev.target.closest("[data-sale-repeat]");if(!buy&&repeat){addSameSaleLine(repeat.closest(".formline"),calc);return}
 const supplierChip=ev.target.closest("[data-sale-supplier-id]");
 if(!buy&&supplierChip){
  const row=supplierChip.closest(".formline"),select=row.querySelector("[name=supplier_id]"),id=supplierChip.dataset.saleSupplierId;
  if(supplierChip.disabled||select.value===id)return;
  select.value=id;if(select.value!==id)return;
  draftTouched=true;select.dispatchEvent(new Event("change",{bubbles:true}));
  const next=[...row.querySelectorAll("[data-sale-supplier-id]")].find(x=>x.dataset.saleSupplierId===id);
  next?.focus({preventScroll:true});return;
 }const intakeButton=ev.target.closest("[data-sale-intake]");if(!buy&&intakeButton){openSaleIntake(intakeButton);return}const skuButton=ev.target.closest("[data-sku-picker]");if(!buy&&skuButton){draftStock(),openSkuPicker(skuButton.closest(".formline"));return}const chip=ev.target.closest("[data-sale-option]");if(!buy&&chip){const row=chip.closest(".formline"),name=chip.dataset.saleOption,value=chip.dataset.saleValue,input=row.querySelector("select[name="+name+"]");if(chip.disabled||!input||input.value===value)return;input.value=value;if(input.value!==value)return;draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}));const next=[...row.querySelectorAll("[data-sale-option]")].find(x=>x.dataset.saleOption===name&&x.dataset.saleValue===value);next?.focus({preventScroll:true});return}const tag=ev.target.closest("[data-sale-category]");if(!buy&&tag){if(tag.disabled)return;draftTouched=true;const row=tag.closest(".formline");row.querySelectorAll("[data-sale-category]").forEach(b=>{b.setAttribute("aria-pressed",String(b===tag)),b.classList.toggle("secondary",b!==tag)}),filterSaleRow(row,calc);return}const a=ev.target.dataset.action;if(a==="add-box"){lines.insertAdjacentHTML("beforeend",boxLine());wireCartonRow(lines.lastElementChild,calc);return}if(a==="add"){const first=lines.firstElementChild;buy&&lines.children.length===1&&first.hasAttribute("data-box-row")&&!first.boxChoice&&[...first.querySelectorAll("input")].every(el=>!el.value)&&first.remove(),lines.insertAdjacentHTML("beforeend",buy?purchaseLine():saleLine()),calc()}a==="remove"&&(buy||lines.children.length>1)&&(ev.target.closest(".formline").remove(),calc())}),f.onsubmit=async ev=>{ev.preventDefault();const submit=ev.submitter;if(dlg.open||submit?.disabled)return;calc();if(!buy&&updateSaleDuplicateNotices(true).length)return;if(!buy&&(!collectionInput.value||!paidInput.checkValidity())){if(collectionInput.value)paidInput.reportValidity();else f.querySelector("[data-collection-choice]").focus();return}submit&&(submit.disabled=!0);let linesData,groups=[],presets=[];try{linesData=[...lines.children].map(r=>{const values=Object.fromEntries([...r.querySelectorAll("input,select:not([data-sale-facet])")].map(i=>[i.hasAttribute("data-carton-color")?"color":i.name,i.value]));return buy&&(values.brand=chosenBrand(r)),r.hasAttribute("data-box-row")&&(values.box=r.boxChoice||null),values})}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);return}if(buy)try{check(linesData.length>0,"请添加整箱或散双"),check(!linesData.some(l=>l.box===null),"请先选择每一行的箱型和箱数");groups=linesData;const packed=expandPurchaseBoxes(linesData);linesData=packed.lines,presets=packed.presets}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);return}const party2=f.elements.party.value,paid=f.elements.paid.value,memo=f.elements.memo.value,file=f.elements.image.files[0];
 const keyPay=f.elements.payMethod.value;
 const draft=buy?null:{customer:party2,paid,memo,lines:linesData,collection:collectionInput.value,method:keyPay,delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked}};
 let photo=f.pendingPhoto||"";if(file)try{photo=await photoData(file)}catch(err){appAlert(err.message),submit&&(submit.disabled=!1);return}if(!f.isConnected)return;const info=document.getElementById("entryStatus"),report=message=>{info.hidden=!1,info.textContent=message};if(syncPending){report(buy?"正在读取数据库，完成后自动保存…":"正在读取最新库存，稍后显示预览…");try{await syncPending}catch(e2){}if(!f.isConnected)return}if(!buy){draftStock();const bad=[...lines.querySelectorAll("[name=qty]")].find(input=>input.getAttribute("aria-invalid")==="true");if(bad){report(bad.validationMessage||"本单数量超过可用库存，请修改"),submit&&(submit.disabled=!1);return}}if(!buy){
  info.hidden=true;
  try{openSaleConfirm(f,draft,photo)}catch(err){report(err.message)}
  finally{if(submit?.isConnected)submit.disabled=false}
  return;
 }
 try{openPurchaseConfirm(f,{supplier:party2,paid,autoPaid:f.purchaseAutoPaid!==false,memo,lines:linesData,presets,method:keyPay},groups,photo)}catch(err){report(err.message)}
 finally{if(submit?.isConnected)submit.disabled=false}

 };
 if(buy){if(pending)restorePendingPurchase(f,lines,pending,calc);else wireCartonRow(lines.firstElementChild,calc);}
 if(!buy){
  wireSaleSupplierHold(f);
  const historyButton=f.querySelector("[data-open-customer-history]");
  const refreshHistory=()=>{historyButton.disabled=!d.customers.some(c=>c.name===f.elements.party.value.trim())};
  f.elements.party.addEventListener("input",refreshHistory);f.elements.party.addEventListener("change",refreshHistory);
  historyButton.onclick=()=>openCustomerOrderHistory(f.elements.party.value);
  filterSaleRow(lines.firstElementChild,calc,"initial");
 }
}

/* @shoe-part photoData */
async function photoData(f){check(f.size<=12*1024*1024&&f.type.startsWith("image/"),"请选择12MB以内的图片");let url=URL.createObjectURL(f);try{let im=new Image;await new Promise((ok,no)=>{im.onload=ok,im.onerror=()=>no(Error("不能读取图片，请用JPG或PNG")),im.src=url});let c=document.createElement("canvas"),scale=Math.min(1,600/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*scale)),c.height=Math.max(1,Math.round(im.height*scale));let ctx=c.getContext("2d");ctx.fillStyle="#fff",ctx.fillRect(0,0,c.width,c.height),ctx.drawImage(im,0,0,c.width,c.height);let result=c.toDataURL("image/jpeg",.55);return check(result.length<18e4,"照片太大，请另选照片"),result}finally{URL.revokeObjectURL(url)}}

/* @shoe-part phoneDialHref */
function phoneDialHref(raw){
 try{
  const number=checkedPhone(raw).replace(/[\s()-]/g,"");
  return number?"tel:"+number:"";
 }catch(err){return "";}
}

/* @shoe-part phoneDialAnchor */
function phoneDialAnchor(href){
 return '<a class="phone-dial-button" data-phone-dial'+(href?' href="'+e(href)+'"':' aria-disabled="true"')+'>拨号</a>';
}

/* @shoe-part phoneDialDisplay */
function phoneDialDisplay(raw){
 const href=phoneDialHref(raw),value=String(raw||"");
 return value?'<span class="phone-dial-display"><span>'+e(value)+'</span>'+(href?phoneDialAnchor(href):"")+'</span>':"";
}

/* @shoe-part phoneField */
function phoneField(label2,value){
 return '<div class="phone-dial-field"><div class="phone-dial-input">'+field("phone",label2,"tel",'data-phone-limit inputmode="tel" autocomplete="tel" maxlength="35" placeholder="手机号 11 位，座机带区号" value="'+e(value||"")+'"')+phoneDialAnchor(phoneDialHref(value))+'</div><small class="phone-limit-note" role="status" data-phone-limit-note hidden>'+PHONE_LIMIT_TEXT+'</small></div>';
}

/* @shoe-part syncPhoneDial */
function syncPhoneDial(input){
 const button=input.closest(".phone-dial-field")?.querySelector("[data-phone-dial]");
 if(!button)return;
 const href=phoneDialHref(input.value);
 if(href){button.setAttribute("href",href);button.removeAttribute("aria-disabled");}
 else{button.removeAttribute("href");button.setAttribute("aria-disabled","true");}
}

/* @shoe-part rejectOverlongPhone */
function rejectOverlongPhone(ev,input,inserted){
 if(typeof inserted!=="string"||!ev.cancelable)return;
 const first=input.selectionStart??input.value.length,last=input.selectionEnd??first;
 const next=input.value.slice(0,first)+inserted+input.value.slice(last);
 if(phoneDigits(next)<=PHONE_MAX_DIGITS)return;
 ev.preventDefault();
 const note=input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]");
 note.hidden=false;
}

/* @shoe-part document-addEventListener--beforeinput--ev-----const- */
document.addEventListener("beforeinput",ev=>{
 const input=ev.target;
 if(input.matches?.("[data-phone-limit]")&&ev.inputType?.startsWith("insert"))rejectOverlongPhone(ev,input,ev.data);
},true);

/* @shoe-part document-addEventListener--paste--ev-----const-input- */
document.addEventListener("paste",ev=>{
 const input=ev.target;
 if(input.matches?.("[data-phone-limit]"))rejectOverlongPhone(ev,input,ev.clipboardData?.getData("text/plain"));
},true);

/* @shoe-part for-const-type-of---input---change---focusin---docume */
for(const type of ["input","change","focusin"])document.addEventListener(type,ev=>{
 const input=ev.target;
 if(!input.matches?.("[data-phone-limit]"))return;
 syncPhoneDial(input);
 if(type!=="focusin")input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]").hidden=phoneDigits(input.value)<=PHONE_MAX_DIGITS;
});

/* @shoe-part deliveryFields */
function deliveryFields(info={}){return'<div class="formline"><h3>收货资料</h3><div class="fields">'+field("recipient","收货人","text",'value="'+e(info.recipient||"")+'" maxlength="120"')+phoneField("联系电话",info.phone)+'</div><label>收货地址<textarea name="delivery_address" maxlength="500" rows="2">'+e(info.delivery_address||"")+'</textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" style="width:18px;min-height:18px" name="save_default" checked>保存为客户常用地址</label></div>'}
/* @shoe-end */
