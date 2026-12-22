"use strict";
function openCustomerFinder(value,choose,trigger){
 if(dlg.open)return;
 const all=customerLookupRows(d),regions=["province","city","district"],regionLabels=["省 / 直辖市","市","区 / 县"],selected={province:"",city:"",district:""};
 dlg.innerHTML='<div class="row"><h2>选择客户</h2>'+btn("关闭","close")+'</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary>按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
 const search=dlg.querySelector("[data-customer-key]"),chips=dlg.querySelector("[data-customer-chips]"),results=dlg.querySelector("[data-customer-results]"),summary=dlg.querySelector("[data-customer-summary]"),filter=dlg.querySelector("[data-customer-regions]");
 const tr=x=>interfaceLanguage.translate(x),terms=x=>String(x).trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
 const lookup=new Map(all.map(row=>[row.c.id,row.c.name]));
 const sameName=new Map();for(const {c} of all)sameName.set(c.name,(sameName.get(c.name)||0)+1);
 let pageSize=25;
 function select(name,id){dlg.close();choose(name,id);if(trigger.isConnected)trigger.focus({preventScroll:true});}
 function rowsForRegion(row,upTo=regions.length){return regions.slice(0,upTo).every(k=>!selected[k]||row.region[k]===selected[k])}
 function drawResults(){
  const raw=search.value.trim(),tokens=terms(raw),filtered=all.filter(row=>rowsForRegion(row)&&tokens.every(t=>row.words.includes(t)||(/^[\d()+\-]+$/.test(t)&&row.phone.includes(t.replace(/\D/g,""))&&/\d/.test(t))));
  const scoped=!!tokens.length||regions.some(k=>selected[k]);
  const recent=filtered.filter(row=>row.t);
  const featured=!scoped&&recent.length?recent:filtered;
  const shown=scoped?featured.slice(0,pageSize):featured.slice(0,8);
  summary.textContent=scoped?tr("找到 {n} 位客户").replace("{n}",String(filtered.length)):recent.length?tr("最近开单的客户"):tr("搜索客户，或从下面选择");
  results.innerHTML=shown.map(({c,region,phone})=>{
   const details=[region.province,region.city,region.district,c.contact||c.recipient,phone?tr("尾号")+" "+phone.slice(-4):"",sameName.get(c.name)>1?"编号 "+c.id:""].filter((x,i,a)=>x&&a.indexOf(x)===i);
   return '<button type="button" class="secondary customer-finder-choice" data-customer-choice="'+e(c.id)+'"><strong>'+e(c.name)+'</strong>'+(details.length?'<small>'+e(details.join(" · "))+'</small>':"")+'</button>';
  }).join("")+(scoped&&filtered.length>shown.length?'<button type="button" class="secondary" data-customer-more>显示更多</button>':"")
   +(!shown.length?'<p class="meta">'+e(tr("没有匹配的客户"))+'</p>':"")
   +(raw&&!regions.some(k=>selected[k])&&!all.some(r=>r.c.name===raw)&&!d.customers.some(c=>c.inactive_at&&c.name===raw)?'<button type="button" class="secondary" data-customer-new>'+e(tr("使用新客户")+"："+raw)+'</button>':"");
 }
 function drawChips(){
  chips.innerHTML=regions.map((key,index)=>{
   if(index&&!selected[regions[index-1]])return "";
   const choices=[...new Set(all.filter(row=>rowsForRegion(row,index)).map(row=>row.region[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
   if(!choices.length)return "";
   const items=["",...choices].map(v=>'<button type="button" class="secondary" data-region-key="'+key+'" data-region-value="'+e(v)+'" aria-pressed="'+String(v===selected[key])+'">'+e(v||tr("不限"))+'</button>').join("");
   return '<p class="meta">'+e(tr(regionLabels[index]))+'</p><div class="customer-finder-chips">'+items+'</div>';
  }).join("");
 }
 chips.onclick=ev=>{
  const chip=ev.target.closest("[data-region-key]");if(!chip)return;
  const at=regions.indexOf(chip.dataset.regionKey);if(at<0)return;
  selected[regions[at]]=chip.dataset.regionValue;
  for(let i=at+1;i<regions.length;i++)selected[regions[i]]="";
  pageSize=25;drawChips();drawResults();
 };
 search.oninput=()=>{pageSize=25;drawResults()};
 results.onclick=ev=>{
  const button=ev.target.closest("button");if(!button)return;
  if(button.hasAttribute("data-customer-more")){pageSize+=25;drawResults();return}
  if(button.hasAttribute("data-customer-new")){select(search.value.trim());return}
  if(lookup.has(button.dataset.customerChoice))select(lookup.get(button.dataset.customerChoice),button.dataset.customerChoice);
 };
 filter.ontoggle=()=>{if(filter.open)drawChips()};
 search.value=value.trim();
 drawResults();
 dlg.showModal();dlg.scrollTop=0;
 search.focus({preventScroll:true});search.select();
}
function wirePartyPicker(f,buy){const input=f.elements.party,box=f.querySelector("#partyOptions"),toggle=f.querySelector("#partyToggle"),type=buy?"供货商":"客户",table=buy?"suppliers":"customers";let lastParty="";const autofill=()=>{
 const name=input.value.trim(),id=f.saleCustomerSelection?.name===name?f.saleCustomerSelection.id:undefined,key=JSON.stringify([name,id]);
 if(!buy&&key!==lastParty){
  let c;try{if(name)c=resolveSaleCustomer(d,name,id)}catch{}
  for(const k of["recipient","phone","delivery_address"])f.elements[k].value=c?.[k]||"";
  f.elements.phone.dataset.phoneOriginal=f.elements.phone.value;syncPhoneDial(f.elements.phone);
 }lastParty=key;
};if(!buy){
  toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","detail");
  input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");
  toggle.onclick=()=>openCustomerFinder(input.value,(name,id)=>{input.value=name;f.saleCustomerSelection=id?{name,id}:null;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))},toggle);
  input.addEventListener("input",()=>{f.saleCustomerSelection=null;});
  input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true});
  return;
 }const picker=document.createElement("select");picker.hidden=true;picker.setAttribute("aria-hidden","true");picker.setAttribute("aria-label",type);box.append(picker);toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","shoeSelectWheel");input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");picker.addEventListener("change",()=>{input.value=picker.value;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))});toggle.onclick=()=>{const key=input.value.trim(),parties=d[table].filter(c=>!c.inactive_at).sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")),inactive=d[table].some(c=>c.name===key&&c.inactive_at);picker.replaceChildren();for(const c of parties){const o=new Option(c.name+(c.phone?" · "+c.phone:""),c.name);picker.add(o)}if(key&&!inactive&&!parties.some(c=>c.name===key))picker.add(new Option("＋ 使用新"+type+"："+key,key));picker.selectedIndex=Array.from(picker.options).findIndex(o=>o.value===key);if(!picker.options.length){appAlert(buy&&inactive?"该供货商已停用，请先在供货商管理恢复使用。":"暂无"+type+"，直接输入新名称即可");input.focus();return}openShoeSelect(picker,{title:interfaceLanguage.translate("选择"+type),search:true,trigger:toggle,query:key&&!parties.some(c=>c.name===key)?key:""})};input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true})}
function supplierPickerSlot(kind,item){
 if(kind!=="purchase"&&kind!=="sale")throw Error("Unknown supplier picker");
 const id=String(item.id??""),name=String(item.name??""),detail=String(item.detail??"");
 const pressed=!!item.selected,selectedClass=pressed&&id?" supplier-tab-selected"+(kind==="sale"?" sale-selected-supplier":""):"";
 const full=id?' data-sale-supplier-full="'+e(name)+'" title="'+e(name)+'" translate="no"':"";
 return '<span class="sale-supplier-slot"'+full+'><button type="button" class="secondary'+selectedClass+'" data-'+kind+'-supplier-id="'+e(id)+'" aria-pressed="'+String(pressed)+'"'+(item.disabled?" disabled":"")+' aria-label="'+e(detail?name+" · "+detail:name)+'">'+e(name)+'</button></span>';
}
function supplierPickerCurrentName(kind,name){
 if(!name)return "";
 const alias=kind==="sale"?" sale-selected-supplier":"";
 return '<span class="supplier-tab-current'+alias+'" data-supplier-current-name tabindex="0" title="'+e(name)+'" data-sale-supplier-full="'+e(name)+'" translate="no">'+e(name)+'</span>';
}
function supplierPickerMarkup(kind,items,otherMarkup="",currentName=""){
 return '<div class="supplier-tab-strip" role="group" aria-label="常用供货商">'+supplierPickerCurrentName(kind,currentName)+items.map(item=>supplierPickerSlot(kind,item)).join("")+'</div>'+otherMarkup;
}
function supplierPickerReveal(host){
 const strip=host.querySelector(".supplier-tab-strip"),selected=strip?.querySelector("[data-supplier-current-name],[aria-pressed=true]");
 if(!selected||!strip.clientWidth)return;
 // Scroll only the picker. Never shift the page or a nearby wheel.
 const box=strip.getBoundingClientRect(),target=selected.getBoundingClientRect();
 if(target.left<box.left-1||target.right>box.right+1){
  const delta=target.width>box.width||target.left<box.left?target.left-box.left:target.right-box.right;
  strip.scrollLeft+=delta;
 }
}
function supplierPickerPaintPurchase(host,currentId,currentName){
 const strip=host.querySelector(".supplier-tab-strip");
 if(!strip)return;
 let onShortcut=false;
 for(const button of strip.querySelectorAll("[data-purchase-supplier-id]")){
  const pressed=!!currentId&&button.dataset.purchaseSupplierId===String(currentId);
  onShortcut||=pressed;
  button.setAttribute("aria-pressed",String(pressed));button.classList.toggle("supplier-tab-selected",pressed);
 }
 const name=!onShortcut&&currentId?String(currentName??""):"",previous=strip.querySelector("[data-supplier-current-name]");
 if(previous?.textContent!==name){previous?.remove();if(name)strip.insertAdjacentHTML("afterbegin",supplierPickerCurrentName("purchase",name));}
 if(host._supplierCurrent!==currentId){host._supplierCurrent=currentId;supplierPickerReveal(host);}
}
function requiredTestEntryCash(){
 return mode==="demo"; // 仅测试模板包含该模块，库房账号不进入进销表单。
}
function testEntryCashFields(buy){
 const states=buy?'<div class="sale-collection-label"><span>付款情况（必选）</span><select name="payment_state" hidden aria-hidden="true"><option value="">请选择付款情况</option><option value="none">未付款</option><option value="partial">部分付款</option><option value="full">已付清</option></select><div class="sale-collection-buttons" role="group" aria-label="付款情况"><button type="button" data-purchase-payment="none" aria-pressed="false">未付款</button><button type="button" data-purchase-payment="partial" aria-pressed="false">部分付款</button><button type="button" data-purchase-payment="full" aria-pressed="false">已付清</button></div></div>':""; // 销售已有三个状态；进货移除默认付清。
 return states+'<label data-entry-cash-date hidden>实际'+(buy?"付款":"收款")+'日期（必填）<input type="date" name="occurred_on" disabled></label>'; // 只有真实收付才显示和保存日期。
}
function paintTestEntryCashDate(form,state){
 const field=form.elements.occurred_on; // 不同版本中该字段可以不存在。
 if(!field)return; // 非测试版本完全保留旧行为。
 const active=state==="partial"||state==="full"; // 只有正向收付使用实际日期。
 const wasDisabled=field.disabled; // 同一次输入中用户清空日期时不重新填今天。
 field.disabled=!active; // 不收付时浏览器不提交任何日期。
 field.required=active; // 与业务层校验组成两层保护。
 field.closest("[data-entry-cash-date]").hidden=!active;
 field.max=fdate(new Date()); // 业务日使用与财务一致的中国时区。
 if(active&&wasDisabled&&!field.value)field.value=field.max; // 当场收付默认今天，补录可改。
}
function paintTestPurchasePayment(form,paid,due){
 const state=form.elements.payment_state.value; // 空值一直保留到用户明确选择。
 const partial=state==="partial", full=state==="full"; // 只有部分付款允许手填金额。
 paid.disabled=!state; // 没选状态前不自动填货款。
 paid.readOnly=!partial;
 paid.required=partial||full;
 form.elements.payMethod.disabled=!(partial||full);
 if(full)paid.value=Number.isSafeInteger(due)?(due/100).toFixed(2):"";
 else if(state==="none")paid.value="0.00"; // 未付必须记为零，不产生付款流水。
 else if(!partial)paid.value=""; // 尚未选择不预设钱已经付了。
 for(const button of form.querySelectorAll("[data-purchase-payment]"))button.setAttribute("aria-pressed",String(button.dataset.purchasePayment===state)); // 一眼看出当前选项。
 const message=partial?"实付须大于 0 且小于应付。":full?"实付等于本单应付。":state==="none"?"本单不登记付款。":"先选择付款情况。";
 form.querySelector("#purchasePaidHint").textContent=message;
 paid.setCustomValidity(partial&&!(Number(paid.value)>0&&Number(paid.value)<due/100)?message:"");
 paintTestEntryCashDate(form,state); // 金额与日期联动，但不替用户选状态。
}
function testEntryCashDetails(form,buy,paid,total){
 const state=form.elements[buy?"payment_state":"collection_state"].value; // 只接受表单已选择的状态。
 const sign=buy?"付":"收"; // 提示与业务动作一致。
 check(["none","partial","full"].includes(state),"请选择"+sign+"款情况（必选）");
 const p=cents(paid),t=cents(total); // 用整数分校验全额、部分、未付，避免分位误差。
 check(state==="none"?p===0:state==="partial"?p>0&&p<t:p===t&&p>0,"请核对"+sign+"款金额与状态");
 const occurredOn=p>0?confirmedCashDate(form.elements.occurred_on.value).occurred_on:""; // 无实付或实收不保存日期。
 return {cashState:state,occurredOn}; // 预览与正式确认沿用同一数据，不读取另一个日期。
}
function formalPurchaseEntry(pending=null,workDraft=null){root.innerHTML=head((pending?"到货入库":"订货"),'<div class="actions'+((" purchase-header-actions"))+'" style="margin:0;justify-content:flex-end">'+((btn("收货人管理","supplier-receiving-settings")))+btn(("供货商管理"),("suppliers"))+btn("历史记录",("records-purchase"))+"</div>",("purchase-entry-head"))+((pendingPurchaseList()+supplierWorkDraftList(d)))+'<form id="entry" class="panel'+((""))+'">'+partyPicker(true)+'<div id="lines">'+((boxLine()))+"</div>"+(('<div class="actions">'+btn("＋ 添加整箱","add-box")+btn("＋ 添加散双","add")+"</div>"))+((testEntryCashFields(true)))+((""))+'<div class="fields'+((""))+'" style="margin-top:14px">'+(('<div>'+field("paid","实付","number",'value="" min="0" step=".01" inputmode="decimal" aria-describedby="purchasePaidHint"')+'<small class="meta" id="purchasePaidHint"></small></div>'))+'<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label><label>备注<input name="memo" maxlength="300"></label></div><div class="entry-photo"><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">添加照片</span><input class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button data-entry-preview style="width:100%;margin-top:10px">'+(("预览订货"))+"</button></form>";
const f=document.getElementById("entry"),lines=document.getElementById("lines");
const photoInput=f.elements.image,photoStatus=f.querySelector("#entryPhotoStatus");
photoInput.addEventListener("change",()=>{const selected=photoInput.files&&photoInput.files[0];
if(selected){photoStatus.setAttribute("translate","no");
photoStatus.textContent=selected.name}else{photoStatus.removeAttribute("translate");
photoStatus.textContent="未选照片（可不填）"}});
const paintPurchasePrices=wirePurchasePriceControls(f,lines);
f.elements.party.addEventListener("change",paintPurchasePrices);
const paidInput=f.elements.paid;
function paintPurchasePaid(){if((f.dataset.purchaseStage==="order"))return;
paintTestPurchasePayment(f,paidInput,[...lines.children].reduce((sum,row)=>sum+purchaseProjectedLineCents(row),0));}
function paintCartonRows(lines){let first=1,index=0;
for(const row of lines.children){if(!row.hasAttribute("data-box-row"))continue;
const count=Number(row.querySelector("[data-carton-boxes]").textContent)||1,last=first+count-1,range=first===last?String(first):first+"–"+last;
row.dataset.cartonTone=String(index++%2);
const labels={zh:"第"+range+"箱",en:(count===1?"Box ":"Boxes ")+range,ja:range+"箱目"};
for(const item of row.querySelectorAll("[data-carton-range]")){const next=labels[item.dataset.cartonRange];
if(item.textContent!==next)item.textContent=next;}
first=last+1;}}
function calc(){{paintCartonRows(lines);
paintPurchasePrices();}
let q=0,a=0,b=0;
for(const el of lines.children){const pick=el.boxChoice;
let n=el.hasAttribute("data-box-row")?pick?boxQty(pick.counts)*pick.boxes:0:Number(el.querySelector("[name=qty]").value)||0,isBox=el.hasAttribute("data-box-row");
q+=n;
{a+=purchaseDraftLineCents(el);
if(isBox){if(pick)b+=pick.boxes;
paintCartonCost(el)}}}
document.getElementById("total").textContent="合计 "+(b?b+" 箱 · ":"")+q+" 双 · "+fmt((a/100));paintPurchasePaid();}
wirePartyPicker(f,true);f.addEventListener("input",ev=>{if(ev.target===paidInput)f.purchaseAutoPaid=false;calc()});f.addEventListener("change",ev=>{if((ev.target.name==="brandPick")){brandEditorChange(ev.target.closest("[data-brand-editor]"));
return}
if((ev.target.name==="category")){ev.target.dataset.manual="1";
return}});f.addEventListener("click",ev=>{const purchasePayment=ev.target.closest("[data-purchase-payment]");
if((purchasePayment)){draftTouched=true;
f.elements.payment_state.value=purchasePayment.dataset.purchasePayment;
if(f.elements.payment_state.value==="partial")paidInput.value="";
calc();
return;}
const a=ev.target.dataset.action;
if(a==="add-box"){lines.insertAdjacentHTML("beforeend",boxLine());
wireCartonRow(lines.lastElementChild,calc);
return}
if(a==="add"){const first=lines.firstElementChild;
(lines.children.length===1)&&first.hasAttribute("data-box-row")&&!first.boxChoice&&[...first.querySelectorAll("input")].every(el=>!el.value)&&first.remove(),lines.insertAdjacentHTML("beforeend",(purchaseLine())),calc()}
a==="remove"&&(ev.target.closest(".formline").remove(),calc())}),f.onsubmit=async ev=>{ev.preventDefault();
const submit=ev.submitter;
if(dlg.open||submit?.disabled)return;
if((!f.checkValidity())){f.reportValidity();
return;}
calc();
submit&&(submit.disabled=!0);
let linesData,groups=[],presets=[];
try{linesData=[...lines.children].map(r=>{const values=Object.fromEntries([...r.querySelectorAll("input,select:not([data-sale-facet])")].map(i=>[i.hasAttribute("data-carton-color")?"color":i.name,i.value]));
return (values.brand=chosenBrand(r)),r.hasAttribute("data-box-row")&&(values.box=r.boxChoice||null),values})}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);
return}
try{check(linesData.length>0,"请添加整箱或散双"),check(!linesData.some(l=>l.box===null),"请先选择每一行的箱型和箱数");
groups=linesData;
const packed=expandPurchaseBoxes(linesData);
linesData=packed.lines,presets=packed.presets}catch(err){document.getElementById("total").textContent=err.message,submit&&(submit.disabled=!1);
return}
const party2=f.elements.party.value,paid=(f.dataset.purchaseStage==="order")?0:f.elements.paid.value,memo=f.elements.memo.value,file=f.elements.image.files[0];
const keyPay=f.elements.payMethod.value;
let photo=f.pendingPhoto||"";
if(file)try{photo=await photoData(file)}catch(err){appAlert(err.message),submit&&(submit.disabled=!1);
return}
if(!f.isConnected)return;
const info=document.getElementById("entryStatus"),report=message=>{info.hidden=!1,info.textContent=message};
if(syncPending){report(("正在读取数据库，完成后自动保存…"));
try{await syncPending}catch(e2){}
if(!f.isConnected)return}
try{const base=f.pendingPurchase&&purchaseDrafts(d).find(row=>row.id===f.pendingPurchase.id);
const cashDetails=f.dataset.purchaseStage==="order"?{}:testEntryCashDetails(f,true,paid,linesData.reduce((sum,line)=>sum+Number(line.qty)*purchaseUnitCents(line.cost),0)/100);
await openPurchaseConfirm(f,{supplier:party2,paid,autoPaid:f.purchaseAutoPaid!==false,memo,lines:linesData,presets,method:keyPay,...cashDetails,arrival:f.elements.supplierArrival?.value,supplierNote:f.elements.supplierNote?.value,delivery:base?.delivery},groups,photo)}catch(err){report(err.message)}
 finally{if(submit?.isConnected)submit.disabled=false}};
{if(pending)restorePendingPurchase(f,lines,pending,calc);else wireCartonRow(lines.firstElementChild,calc);
preparePurchaseStages(f,pending);
if(!pending){if(workDraft)restoreSupplierWorkDraft(f,lines,workDraft,calc);
const footer=f.querySelector("[data-entry-preview]");
footer.insertAdjacentHTML("beforebegin",'<button type="button" class="secondary" data-entry-work-save>保存草稿</button>');
const save=f.querySelector("[data-entry-work-save]"),status=f.querySelector("#entryStatus");
save.onclick=async()=>{if(save.disabled)return;
save.disabled=true;
const report=message=>{status.hidden=false;
status.textContent=interfaceLanguage.translate(message);};
try{if(await saveSupplierWorkForm(f,report))report("草稿已保存。可在订货草稿中继续填写。");}finally{if(save.isConnected)save.disabled=false;}};}}}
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
  const name=f.elements.party.value.trim(),id=f.saleCustomerSelection?.name===name?f.saleCustomerSelection.id:undefined,identity=JSON.stringify([name,id]);
  if(lastPriceData!==d||lastPriceName!==identity){lastPriceData=d;lastPriceName=identity;lastPrices=previousSalePrices(d,name,id)}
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
function calc(){if(buy){paintCartonRows(lines);paintPurchasePrices();}let q=0,a=0,b=0;const subtotals=new Map();for(const el of (saleMatrix?saleMatrixRows(lines,false):lines.children)){const pick=el.boxChoice;let n=el.hasAttribute("data-box-row")?pick?boxQty(pick.counts)*pick.boxes:0:Number(el.querySelector("[name=qty]").value)||0,isBox=el.hasAttribute("data-box-row");q+=n;if(buy){a+=purchaseDraftLineCents(el);if(isBox){if(pick)b+=pick.boxes;paintCartonCost(el)}}else{const value=n*(Number(el.querySelector("[name=price]").value)||0),owner=el._saleMatrixOwner||el;a+=value;subtotals.set(owner,(subtotals.get(owner)||0)+value)}}if(!buy)for(const [i,row] of [...lines.children].entries()){const number=row.querySelector("[data-sale-line-number]");if(number)number.textContent=i+1;const out=row.querySelector("[data-sale-subtotal]");if(out)out.textContent=fmt(subtotals.get(row)||0)}document.getElementById("total").textContent="合计 "+(b?b+" 箱 · ":"")+q+" 双 · "+fmt(buy?a/100:a),paintCollection(a),paintPurchasePaid(),draftStock();}collectionInput&&(collectionInput.onchange=()=>{collectionInput.value==="partial"&&(paidInput.value=partialPaid),calc()},paintCollection(0)),wirePartyPicker(f,buy),f.addEventListener("input",ev=>{if(buy&&ev.target===paidInput)f.purchaseAutoPaid=false;ev.target!==collectionInput&&(!buy&&ev.target===paidInput&&collectionInput.value==="partial"&&(partialPaid=paidInput.value),calc())}),f.addEventListener("change",ev=>{if(!buy&&ev.target===f.elements.party){calc();return}if(buy&&ev.target.name==="brandPick"){brandEditorChange(ev.target.closest("[data-brand-editor]"));return}if(!buy&&(["supplier_id","condition"].includes(ev.target.name)||ev.target.hasAttribute("data-sale-facet"))){if(ev.target.name==="sale_model")draftTouched=true;filterSaleRow(ev.target.closest(".formline"),calc,ev.target.name);return}if(buy&&ev.target.name==="category"){ev.target.dataset.manual="1";return}if(!buy&&["variant_id","condition"].includes(ev.target.name)){const row=ev.target.closest(".formline"),v=row.querySelector("[name=variant_id]").value,c=row.querySelector("[name=condition]").value,supplier=row.querySelector("[name=supplier_id]").value,source=supplier?lotSupplierLookup(d):null,matches=lots(d).filter(l=>l.variant_id===v&&l.condition===c&&l.available>0&&(!supplier||source(l.lot_id)===supplier));c==="折价"&&matches.length&&!row.dataset.sameLinePrice&&(row.querySelector("[name=price]").value=matches[0].resale_price||0),delete row.dataset.sameLinePrice,calc()}}),buy||f.addEventListener("invalid",ev=>{if(ev.target.name!=="variant_id")return;ev.preventDefault();const row=ev.target.closest(".formline"),trigger=row.querySelector("[data-sku-picker]");row.querySelector("[data-sku-required]").textContent=interfaceLanguage.translate(row.querySelector("[name=sale_model]").value?"请选择颜色和尺码":"先选择进货型号"),row.querySelector("[data-sku-required]").hidden=!1,trigger.setAttribute("aria-invalid","true"),trigger.focus()},!0),f.addEventListener("click",ev=>{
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
 let chosenCustomer;
 if(!buy)try{chosenCustomer=resolveSaleCustomer(d,party2,f.saleCustomerSelection?.name===party2?f.saleCustomerSelection.id:undefined);}
 catch(err){const note=f.querySelector("#entryStatus");note.hidden=false;note.textContent=err.message;if(submit?.isConnected)submit.disabled=false;return;}
 const draft=buy?null:{customer:party2,customerId:chosenCustomer?.id,customerNew:!chosenCustomer,paid,memo,lines:linesData,collection:collectionInput.value,...cashDetails,method:keyPay,delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value,save_default:f.elements.save_default.checked}};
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
  const historyCustomer=()=>{const name=f.elements.party.value.trim();try{return name?resolveSaleCustomer(d,name,f.saleCustomerSelection?.name===name?f.saleCustomerSelection.id:undefined):null;}catch{return null;}};
  const refreshHistory=()=>{historyButton.disabled=!historyCustomer()};
  f.elements.party.addEventListener("input",refreshHistory);f.elements.party.addEventListener("change",refreshHistory);
  historyButton.onclick=()=>{const c=historyCustomer();if(c)openCustomerOrderHistory(c.name,{saleCustomerId:c.id});};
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
function businessListSorted(group,rows,keys){
 const selected=businessListOrders.get(group), getValue=selected&&Object.hasOwn(keys,selected.key)&&keys[selected.key]; // 只接受明确配置的列。
 if(!getValue)return rows; // 不改变未操作时的默认顺序。
 const missing=value=>value==null||value===""||typeof value==="number"&&!Number.isFinite(value); // 缺数据始终放后面。
 const compare=(a,b)=>typeof a==="number"&&typeof b==="number"?a-b:String(a).localeCompare(String(b),"zh-CN",{numeric:true}); // 金额和双数用数值，单号按自然顺序。
 return rows.map((row,i)=>({row,value:getValue(row),i})).sort((a,b)=>{
  if(missing(a.value)||missing(b.value))return Number(missing(a.value))-Number(missing(b.value))||a.i-b.i; // 空值不伪装成零，遇同值保持默认顺序。
  return compare(a.value,b.value)*selected.direction||a.i-b.i; // 升降序和稳定排序。
 }).map(x=>x.row); // 返回显示用数组。
}
function businessListHead(group,key,label){
 const selected=businessListOrders.get(group), active=selected?.key===key; // 只有当前排序列显示方向。
 return '<th scope="col"'+(active?' aria-sort="'+(selected.direction===1?"ascending":"descending")+'"':"")+'><button type="button" class="business-sort-head" data-list-sort-group="'+e(group)+'" data-list-sort-key="'+e(key)+'">'+e(label)+(active?'<span aria-hidden="true">'+(selected.direction===1?" ↑":" ↓")+'</span>':"")+'</button></th>'; // 方向对辅助工具可读。
}
function wireBusinessListSort(host,group,redraw){
 host.querySelectorAll("[data-list-sort-group]").forEach(button=>{
  if(button.dataset.listSortGroup!==group)return; // 其他表格保留自己的排序。
  button.onclick=()=>{
   const key=button.dataset.listSortKey, old=businessListOrders.get(group), scroller=button.closest(".record-list");
   const left=scroller?.scrollLeft||0; // 横滑后点击右侧列不改变查看位置。
   businessListOrders.set(group,{key,direction:old?.key===key?-old.direction:1}); // 再点同列反向。
   redraw(); // 分页列表回到排序后的第一页。
   const next=[...host.querySelectorAll("[data-list-sort-group]")].find(item=>item.dataset.listSortGroup===group&&item.dataset.listSortKey===key); // 找到替换后的标题。
   const nextScroll=next?.closest(".record-list"); // 同一表的滚动区。
   if(nextScroll)nextScroll.scrollLeft=left; // 保持原滚动位置。
  };
 }); // 不接管现有业务操作。
}
function businessCardSortBar(group,fields){
 const selected=businessListOrders.get(group); // 同组卡片使用相同排序状态。
 return '<div class="actions business-card-sort" role="group" aria-label="列表排序">'+fields.map(([key,label])=>'<button type="button" class="secondary" data-list-sort-group="'+e(group)+'" data-list-sort-key="'+e(key)+'" aria-pressed="'+(selected?.key===key)+'">'+e(label)+(selected?.key===key?(selected.direction===1?" ↑":" ↓"):"")+'</button>').join("")+'</div>'; // 不将卡片强行改成宽表。
}
function openCustomerOrderHistory(name,options={}){
 if(dlg.open&&!options.restore)return;
 const fromManagement=!!options.customerId;
 const customer=d.customers.find(c=>fromManagement?c.id===options.customerId:options.saleCustomerId?c.id===options.saleCustomerId&&c.name===String(name||"").trim():c.name===String(name||"").trim());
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
