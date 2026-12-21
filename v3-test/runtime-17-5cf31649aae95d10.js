"use strict";
function wirePurchasePriceControls(form,lines){
 let lastData,lastSupplier,history=new Map();
 const refreshHistory=()=>{
  const supplier=form.elements.party.value.trim();
  if(lastData!==d||lastSupplier!==supplier){lastData=d;lastSupplier=supplier;history=previousPurchasePrices(d,supplier);}
  return history;
 };
 function paint(){
  const prices=refreshHistory();
  for(const row of lines.children){
   const price=row.querySelector("[name=cost]"),sku=row.querySelector("[name=sku]"),clear=row.querySelector("[data-pair-price-clear]"),prior=row.querySelector("[data-pair-price-previous]");
   if(!price||!sku||!clear||!prior)continue;
   const cents=prices.get(sku.value.trim());
   clear.hidden=!price.value&&!price.validity.badInput;
   prior.hidden=cents===undefined;
   const label=prior.querySelector("[data-pair-price-value]"),next=cents===undefined?"":fmt(cents/100);
   if(label.textContent!==next)label.textContent=next;
  }
 }
 form.addEventListener("click",event=>{
  const button=event.target.closest("[data-pair-price-step],[data-pair-price-clear],[data-pair-price-previous]");
  if(!button||saving||button.hidden)return;
  const row=button.closest(".formline"),price=row?.querySelector("[name=cost]");
  if(!price)return;
  let next;
  if(button.hasAttribute("data-pair-price-clear"))next="";
  else if(button.hasAttribute("data-pair-price-previous")){
   const amount=refreshHistory().get(row.querySelector("[name=sku]").value.trim());
   if(amount===undefined)return;
   next=String(amount/100);
  }else{
   if(price.validity.badInput)return;
   next=stepPurchasePrice(price.value,Number(button.dataset.pairPriceStep));
   if(next===null)return;
  }
  const clear=button.hasAttribute("data-pair-price-clear");
  price.value=next;draftTouched=true;
  price.dispatchEvent(new Event("input",{bubbles:true})); // Same calculation/draft path as typing.
  if(clear)row.querySelector('[data-pair-price-step="1000"]')?.focus({preventScroll:true});
 });
 return paint;
}
function purchaseLine(){return'<div class="formline"><div class="row"><h3>进货明细</h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field("color","颜色","text","required")+shoeCategoryField("")+brandEditField()+field("size","尺码","text","required")+field("qty","双数","number",'inputmode="numeric" min="1" step="1" required')+purchasePriceField('inputmode="decimal" min="0" step=".01" required')+"</div></div>"}
function shoeCategoryField(value){return'<label>鞋类<select name="category"><option value="">未标记</option>'+shoeCategories.map(c=>'<option value="'+c+'"'+(c===value?" selected":"")+">"+c+"</option>").join("")+"</select></label>"}
function typedBrand(data,raw){const name=String(raw||"").trim();if(!name)return"";check(name.length<=40,"品牌最多 40 字");const same=data.products.find(p=>typeof p.brand=="string"&&p.brand.toLowerCase()===name.toLowerCase());return same?same.brand:name}
function brandsOf(products){const map=new Map;for(const p of products)typeof p.brand=="string"&&p.brand.trim()&&map.set(p.brand.toLowerCase(),p.brand);return[...map.values()].sort((a,b)=>a.localeCompare(b,"zh-CN"))}
function brandOptions(brands){return brands.map(b=>'<option value="brand:'+e(b.toLowerCase())+'">'+e(b)+"</option>").join("")}
function brandEditField(value=""){const brands=brandsOf(d.products);return'<div data-brand-editor><label>品牌<select name="brandPick"><option value="">未标记</option>'+brandOptions(brands)+'<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace('value="brand:'+e(value.toLowerCase())+'"','value="brand:'+e(value.toLowerCase())+'" selected')}
function brandEditorChange(holder){const el=holder.querySelector("[name=brandNew]"),active=holder.querySelector("[name=brandPick]").value==="new:";holder.querySelector("[data-brand-new]").hidden=!active,el.disabled=!active,el.required=active,active&&el.focus()}
function chosenBrand(holder){const select=holder.querySelector("[name=brandPick]");return select.value?select.value==="new:"?typedBrand(d,holder.querySelector("[name=brandNew]").value):select.options[select.selectedIndex].textContent:""}
function saleVariants(category,supplierId,condition=""){const allowed=inventory(d).filter(v=>v.available>0&&(!category||get(d,"products",v.product_id).category===category));if(!supplierId&&!condition)return allowed;const source=supplierId?lotSupplierLookup(d):null,counts=new Map;for(const l of lots(d))l.available>0&&(!condition||l.condition===condition)&&(!supplierId||source(l.lot_id)===supplierId)&&counts.set(l.variant_id,(counts.get(l.variant_id)||0)+l.available);return allowed.filter(v=>counts.has(v.id)).map(v=>({...v,available:counts.get(v.id)}))}
function shortSaleSupplier(name){return String(name||"").replace(/专卖$/,"").trim()||name}
function saleSupplierOptions(compact=false){return'<option value="">全部供货商</option>'+d.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")).map(p=>'<option value="'+e(p.id)+'">'+e(compact?shortSaleSupplier(p.name):p.name)+"</option>").join("")}
function saleFacetOptions(variants,dimension,placeholder=""){const all=placeholder||(dimension==="color"?"全部颜色":"全部尺码"),values=[...new Set(variants.map(v=>String(v[dimension]||"").trim()).filter(Boolean))];return values.sort((a,b)=>a.localeCompare(b,"zh-CN",{numeric:dimension==="size"})),'<option value="">'+all+"</option>"+values.map(v=>'<option value="'+e(v)+'">'+e(v)+(dimension==="size"?"码":"")+"</option>").join("")}
function saleChoices(category,supplierId,available=saleVariants(category,supplierId)){return'<option value="">'+(available.length?"选择型号":"暂无符合条件的型号")+"</option>"+available.map(v=>{const p=get(d,"products",v.product_id),c=p.category,base=e((shoeCategories.includes(c)?c+" · ":"")+label(d,v));return'<option value="'+e(v.id)+'" data-stock-label="'+base+'" data-shoe-title="'+e(p.sku+" · "+p.name)+'" data-shoe-sku="'+e(p.sku)+'" data-shoe-color="'+e(v.color)+'" data-shoe-size="'+e(v.size)+'">'+base+"</option>"}).join("")}
function editShoeCategory(variantId){const v=get(d,"variants",variantId),p=get(d,"products",v.product_id);dlg.innerHTML='<div class="row"><h2>标记鞋类和品牌</h2>'+btn("取消","close")+"</div><p>"+e(p.sku+" · "+p.name)+'</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">'+shoeCategoryField(p.category)+brandEditField(typeof p.brand=="string"?p.brand:"")+'<button type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),cancel=dlg.querySelector('[data-action="close"]'),status=f.querySelector("[data-category-status]");f.elements.brandPick.onchange=()=>brandEditorChange(f.querySelector("[data-brand-editor]")),f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const c=f.elements.category.value;let brand;try{brand=chosenBrand(f)}catch(err){status.textContent=err.message;return}button.disabled=!0,cancel.disabled=!0,status.textContent="正在保存…";try{if(syncPending)try{await syncPending}catch(e2){}if(!f.isConnected)return;await act(()=>atomic(d,x=>{const row=get(x,"products",v.product_id);check(c===""||shoeCategories.includes(c),"请选择有效鞋类"),c?row.category=c:delete row.category,brand?row.brand=brand:delete row.brand}),m=>{status.textContent=m},()=>{})&&showDetail("variant",variantId)}finally{button.disabled=!1,cancel.disabled=!1}},dlg.open||dlg.showModal()}
function latestPurchaseByModel(data){
 const purchasedAt=new Map(data.purchases.map(order=>[order.id,Date.parse(order.created_at)]));
 const modelForVariant=new Map(data.variants.map(variant=>[variant.id,variant.product_id]));
 const latest=new Map();
 for(const line of data.purchase_lines){
  const model=modelForVariant.get(line.variant_id),time=purchasedAt.get(line.purchase_id);
  if(model&&Number.isFinite(time)&&time>(latest.get(model)??-Infinity))latest.set(model,time);
 }
 return latest;
}
function saleModelOptions(available){
 const products=[...new Set(available.map(v=>v.product_id))].map(id=>get(d,"products",id));
 const latest=latestPurchaseByModel(d);
 products.sort((a,b)=>(latest.get(b.id)??-Infinity)-(latest.get(a.id)??-Infinity)||a.sku.localeCompare(b.sku,"zh-CN",{numeric:true})||a.name.localeCompare(b.name,"zh-CN"));
 return '<option value="">'+(products.length?"选择进货型号":"暂无符合条件的型号")+"</option>"+products.map(p=>'<option value="'+e(p.id)+'" translate="no">'+e(p.sku+" · "+p.name)+"</option>").join("");
}
function updateSkuTrigger(row){
 const model=row.querySelector("[name=sale_model]"),variant=row.querySelector("[name=variant_id]"),button=row.querySelector("[data-sku-picker]"),label2=button.querySelector("[data-sku-trigger-label]"),option=model.options[model.selectedIndex];
 const value=option?.value?option.label:interfaceLanguage.translate(option?.label||"选择进货型号");
 if(label2.textContent!==value)label2.textContent=value;
 label2.setAttribute("translate",option?.value?"no":"yes");
 button.setAttribute("aria-label",interfaceLanguage.translate("进货型号")+"："+value);
 row.querySelector("[data-sale-intake]").disabled=!model.value;
 if(variant.value){button.removeAttribute("aria-invalid");row.querySelector("[data-sku-required]").hidden=true}
}
function openSkuPicker(row){
 if(dlg.open)return;
 const model=row.querySelector("[name=sale_model]"),trigger=row.querySelector("[data-sku-picker]");
 trigger.setAttribute("aria-expanded","true");
 openShoeSelect(model,{title:interfaceLanguage.translate("选择进货型号"),search:true,trigger,valid:o=>!o.dataset.saleUnavailable,onClose:()=>trigger.setAttribute("aria-expanded","false")})
}
function saleChip(name,value,label,active,enabled=true){
 return '<button type="button" data-sale-option="'+e(name)+'" data-sale-value="'+e(value)+'" aria-pressed="'+String(active)+'"'+(enabled?"":" disabled")+">"+e(label)+"</button>";
}
function refreshSaleChips(row,modelVariants,tally){
 const model=row.querySelector("[name=sale_model]").value,color=row.querySelector("[name=sale_color]"),size=row.querySelector("[name=sale_size]"),condition=row.querySelector("[name=condition]").value,modelCategory=model?d.products.find(p=>p.id===model)?.category:"",
 category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory||modelCategory;
 row.querySelector("[data-sale-repeat]").hidden=!!row._saleMatrix||!model||!color.value;
 for(const button of row.querySelectorAll("[data-sale-category]"))button.disabled=!!model&&!!button.dataset.saleCategory&&button.dataset.saleCategory!==modelCategory;
 const totals=new Map((modelVariants.get(model)||[]).map(v=>[v.id,tally(v.id)]));
 const stock=modelVariants.get(model)||[];
 const colors=[...color.options].filter(o=>o.value);
 const actual=[...size.options].filter(o=>o.value).map(o=>o.value);
 const range=category==="男鞋"?BOX_MEN:category==="女鞋"?BOX_WOMEN:[];
 const sizes=[...new Set([...range.map(String),...actual])].sort((a,b)=>a.localeCompare(b,"zh-CN",{numeric:true}));
 const tr=key=>e(interfaceLanguage.translate(key));
 const draw=(name,html)=>{const host=row.querySelector("[data-sale-chip-group="+name+"]");if(host._chips!==html){host._chips=html;host.innerHTML=html}};
 draw("color",colors.length?colors.map(o=>saleChip("sale_color",o.value,o.label,o.value===color.value,stock.some(v=>v.color===o.value&&totals.get(v.id)>0))).join(""):'<span class="meta">'+tr(model?"这个型号没有可选颜色":"先选择进货型号")+"</span>");
 if(row._saleMatrix&&typeof paintSaleMatrixSizes==="function"){
  const enabled=!!model&&!!color.value;
  paintSaleMatrixSizes(row,sizes.map(n=>{
   const v=enabled&&actual.includes(n)?stock.find(v=>v.color===color.value&&String(v.size)===n):null;
   return {size:n,id:v?.id||"",left:v?totals.get(v.id)||0:0};
  }),enabled);
 }else draw("size",sizes.length?sizes.map(n=>{
  const left=actual.includes(n)?stock.filter(v=>(!color.value||v.color===color.value)&&String(v.size)===n).reduce((q,v)=>q+(totals.get(v.id)||0),0):0;
  const title=e(n),available=tr("余{n}").replace("{n}",String(left));
  return '<button type="button" data-sale-option="sale_size" data-sale-value="'+e(n)+'" aria-pressed="'+String(n===size.value)+'"'+(left?"":" disabled")+'>'+title+'<small>'+available+'</small></button>';
 }).join(""):'<span class="meta">'+tr(model?"这个型号没有可选尺码":"先选择进货型号")+"</span>");
 draw("condition",["正品","折价"].map(x=>saleChip("condition",x,interfaceLanguage.translate(x),condition===x)).join(""));
}
function paintSaleSupplierButtons(row,select,counts){
 const host=row.querySelector("[data-sale-supplier-buttons]");
 if(!host)return;
 const names=new Map(d.suppliers.map(s=>[s.id,s.name]));
 // 测试版保留专卖按钮，其余供应商走同一筛选后的选择器；正式版无该钩子。
 const otherPicker=typeof saleOtherSupplierMarkup==="function";
 host.classList.toggle("sale-supplier-with-other",otherPicker);
 const html=[...select.options].filter(option=>!otherPicker||saleSupplierShortcut(option.value,names.get(option.value))).map(option=>{
  const id=option.value,name=id?(names.get(id)||option.label):interfaceLanguage.translate("全部");
  const detail=id?interfaceLanguage.translate("可开 {n} 双").replace("{n}",String(counts.get(id)||0)):"";
  return '<span class="sale-supplier-slot"'+(id?' data-sale-supplier-full="'+e(name)+'" title="'+e(name)+'" translate="no"':'')+'><button type="button" class="secondary" data-sale-supplier-id="'+e(id)+'" aria-pressed="'+String(select.value===id)+'"'+(option.disabled?" disabled":"")+' aria-label="'+e(detail?name+" · "+detail:name)+'">'+e(name)+'</button></span>';
 }).join("");
 const markup='<div class="supplier-tab-strip" role="group" aria-label="常用供货商">'+html+'</div>'+(otherPicker?saleOtherSupplierMarkup(select,names):"");
 if(host._buttons!==markup){
  const previous=host.querySelector(".supplier-tab-strip"),left=previous?.scrollLeft||0;
  host._buttons=markup;host.innerHTML=markup;
  host.querySelector(".supplier-tab-strip").scrollLeft=left;
 }
}
function wireSaleSupplierHold(form){
 const tip=document.createElement("div");tip.className="sale-supplier-full-tip";tip.hidden=true;tip.setAttribute("aria-hidden","true");tip.setAttribute("translate","no");form.append(tip);
 let hold=null,timer=0,suppressed=null;
 const close=()=>{clearTimeout(timer);hold=null;tip.hidden=true;};
 form.addEventListener("pointerdown",ev=>{
  if(ev.isPrimary===false||ev.button!==0)return;
  const slot=ev.target.closest("[data-sale-supplier-full]");
  close();suppressed=null;if(!slot)return;
  const state={slot,id:ev.pointerId,x:ev.clientX,y:ev.clientY};hold=state;
  timer=setTimeout(()=>{
   if(hold!==state||!slot.isConnected)return;
   suppressed=slot;tip.textContent=slot.dataset.saleSupplierFull;tip.hidden=false;
   const rect=slot.getBoundingClientRect(),width=tip.offsetWidth,height=tip.offsetHeight;
   tip.style.left=Math.max(8,Math.min(innerWidth-width-8,rect.left+(rect.width-width)/2))+"px";
   tip.style.top=(rect.top-height>=12?rect.top-height-6:rect.bottom+6)+"px";
  },420);
 });
 form.addEventListener("pointermove",ev=>{
  if(hold&&hold.id===ev.pointerId&&(Math.abs(ev.clientX-hold.x)>9||Math.abs(ev.clientY-hold.y)>9))close();
 });
 for(const name of ["pointerup","pointercancel","pointerleave"])form.addEventListener(name,ev=>{if(hold&&hold.id===ev.pointerId)close();});
 form.addEventListener("contextmenu",ev=>{if(ev.target.closest("[data-sale-supplier-full]"))ev.preventDefault();});
 form.addEventListener("click",ev=>{
  if(suppressed&&ev.target.closest("[data-sale-supplier-full]")===suppressed){ev.preventDefault();ev.stopImmediatePropagation();suppressed=null;}
 },true);
}
function refreshEligibleSuppliers(row,allLots,remaining,source,saleableSources){
 const select=row.querySelector("[name=supplier_id]"),current=select.value;
 const counts=new Map();
  for(const lot of allLots){
   const id=source(lot.lot_id),qty=remaining.get(lot.lot_id)||0;
   if(id&&qty>0)counts.set(id,(counts.get(id)||0)+qty);
  }
  // Keep an existing row tied to its chosen supplier even if stock runs out.
  const list=orderedSuppliers(d.suppliers).filter(s=>!s.inactive_at||saleableSources.has(s.id)||s.id===current);
  const countText=qty=>interfaceLanguage.translate("可开 {n} 双").replace("{n}",String(qty));
 const html='<option value="">全部供货商</option>'+list.map(s=>'<option value="'+e(s.id)+'"'+(counts.has(s.id)?"":" disabled")+'>'+e(shortSaleSupplier(s.name)+" · "+countText(counts.get(s.id)||0))+"</option>").join("");
 if(select._supplierOptions!==html){select._supplierOptions=html;select.innerHTML=html;select.value=current}
 paintSaleSupplierButtons(row,select,counts);
}
function showDraftSaleStock(rows,baseLots,source){const modelVariants=new Map(),variantById=new Map(d.variants.map(v=>[v.id,v])),productById=new Map(d.products.map(p=>[p.id,p]));for(const v of d.variants){if(!modelVariants.has(v.product_id))modelVariants.set(v.product_id,[]);modelVariants.get(v.product_id).push(v)}const remaining=new Map(baseLots.map(l=>[l.lot_id,l.available])),pools=new Map,saleableSources=new Set;for(const l of baseLots){if(!(l.available>0))continue;const supplierId=source(l.lot_id);if(supplierId)saleableSources.add(supplierId);const key=l.variant_id+"|"+l.condition;pools.has(key)||pools.set(key,[]),pools.get(key).push(l)}for(const row of rows){const select=row.querySelector("[name=variant_id]"),id=select.value,condition=row.querySelector("[name=condition]").value,supplier=row.querySelector("[name=supplier_id]").value,qtyInput=row.querySelector("[name=qty]"),hint=row.querySelector("[data-hint]"),eligibleFor=variant2=>{const group=pools.get(variant2+"|"+condition)||[];return supplier?group.filter(l=>source(l.lot_id)===supplier):group},tally=group=>group.reduce((n,l)=>n+(remaining.get(l.lot_id)||0),0),eligible=eligibleFor(id),now=tally(eligible);for(const option of select.options){if(!option.value||!option.dataset.stockLabel)continue;const count=option.value===id?now:tally(eligibleFor(option.value)),text=condition+"可开 "+count+" 双 · "+option.dataset.stockLabel;option.textContent!==text&&(option.textContent=text),option.dataset.stockCount=String(count)}updateSkuTrigger(row);
 const model=row.querySelector("[name=sale_model]").value;
 const color=row.querySelector("[name=sale_color]").value,size=row.querySelector("[name=sale_size]").value;
 const category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
 const modelLots=id?pools.get(id+"|"+condition)||[]:model?(modelVariants.get(model)||[])
  .filter(v=>(!color||v.color===color)&&(!size||String(v.size)===size))
  .flatMap(v=>pools.get(v.id+"|"+condition)||[]):baseLots.filter(l=>
   l.condition===condition&&(!category||productById.get(variantById.get(l.variant_id)?.product_id)?.category===category));
 // 选定型号后，在选择双数前也可参考当前仍可用批次的成本范围。
 if(row._saleMatrix&&model){
  row._saleMatrixCostOptions=modelLots.filter(l=>(!supplier||source(l.lot_id)===supplier)&&(remaining.get(l.lot_id)||0)>0)
   .map(l=>l.unit_cost);
 }else if(row._saleMatrix)row._saleMatrixCostOptions=[];
 refreshEligibleSuppliers(row,modelLots,remaining,source,saleableSources);
 refreshSaleChips(row,modelVariants,variantId=>tally(eligibleFor(variantId)));const entered=Number(qtyInput.value),over=!!id&&entered>now;id?qtyInput.max=String(now):qtyInput.removeAttribute("max");const supplierConflict=row.dataset.supplierConflict==="true",conflictText=interfaceLanguage.translate("这家供货商没有所选货品的可用库存，请换供货商或改选货品。"),msg=supplierConflict?conflictText:over?"第 "+(Array.prototype.indexOf.call(rows,row)+1)+" 行超过本单可开的数量（最多 "+now+" 双）":"";typeof qtyInput.setCustomValidity=="function"&&qtyInput.setCustomValidity(msg),qtyInput.setAttribute("aria-invalid",String(over||supplierConflict)),hint.dataset.stockInvalid=String(over||supplierConflict),hint.textContent=supplierConflict?conflictText:id?condition+"｜本行可开 "+now+" 双"+(over?"，已填 "+entered+" 双，超出 "+(entered-now)+" 双":""):interfaceLanguage.translate(row.querySelector("[name=sale_model]").value?"请选择颜色和尺码":"先选择进货型号");const priceInput=row.querySelector("[name=price]"),price=Number(priceInput.value),priced=priceInput.value!==""&&Number.isFinite(price)&&price>=0,enteredQty=Number.isSafeInteger(entered)&&entered>0?entered:0;const costHint=row.querySelector("[data-sale-cost-hint]"),costs=[];
 const allocations=row._saleMatrixOwner?[]:null;
 let pending=enteredQty||(id?1:0),lowPairs=0,highest=0;for(const l of eligible){if(!pending)break;const free=remaining.get(l.lot_id)||0,take=Math.min(pending,free);if(take){const cost=Number(l.unit_cost);if(allocations&&enteredQty)allocations.push({qty:take,cost:l.unit_cost});if(l.unit_cost!=null&&l.unit_cost!==""&&Number.isFinite(cost))costs.push(cost);priced&&Number.isFinite(cost)&&money(price)<money(cost)&&(lowPairs+=take,highest=Math.max(highest,cost)),enteredQty&&remaining.set(l.lot_id,free-take),pending-=take}}const tr=x=>interfaceLanguage.translate(x);
 if(allocations)row._saleMatrixCost={qty:enteredQty,price:priceInput.value,allocations};
 const low=costs.length?Math.min(...costs):0,high=costs.length?Math.max(...costs):0;
 const costText=costs.length?(enteredQty?tr("本行批次进价"):tr("首批进价"))+"："+fmt(low)+(high!==low?"～"+fmt(high):"")+"/"+tr("双"):"";
 costHint.hidden=!costText;
 if(costHint.textContent!==costText)costHint.textContent=costText;
 const priceWarning=row.querySelector("[data-price-warning]");priceWarning.hidden=!lowPairs,priceWarning.textContent=lowPairs?(enteredQty?lowPairs+" 双售价低于进货价，涉及批次最高 "+fmt(highest)+"/双":"售价低于首批进货价 "+fmt(highest)+"/双")+"，仍可开单。":""}}
function saleFacetsForModel(available,model,color="",size=""){
 const matches=available.filter(v=>model&&v.product_id===model);
 const only=(items,key)=>{const values=[...new Set(items.map(v=>String(v[key])))];return values.length===1?values[0]:""};
 const colors=matches;
 if(!colors.some(v=>v.color===color))color="";
 if(!color)color=only(size?colors.filter(v=>String(v.size)===size):colors,"color");
 const sizes=matches.filter(v=>!color||v.color===color);
 if(!sizes.some(v=>String(v.size)===size))size="";
 if(!size)size=only(sizes,"size");
 if(!color&&size)color=only(sizes.filter(v=>String(v.size)===size),"color");
 const variants=matches.filter(v=>(!color||v.color===color)&&(!size||String(v.size)===size));
 return {colors,sizes:matches.filter(v=>!color||v.color===color),color,size,variants};
}
function filterSaleRow(row,calc,changed){
 const category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
 const supplier=row.querySelector("[name=supplier_id]").value,condition=row.querySelector("[name=condition]").value,model=row.querySelector("[name=sale_model]"),variant=row.querySelector("[name=variant_id]"),color=row.querySelector("[name=sale_color]"),size=row.querySelector("[name=sale_size]"),prior=variant.value,oldModel=model.value,available=saleVariants(category,supplier,condition);
 const keepSelection=changed==="supplier_id"&&!!oldModel,usedColor=color.value,usedSize=size.value,hasModel=available.some(v=>v.product_id===oldModel);
 model.innerHTML=saleModelOptions(available);
 if(keepSelection&&!hasModel){
  const p=get(d,"products",oldModel),option=new Option(p.sku+" · "+p.name,p.id);
  option.dataset.saleUnavailable="1";option.setAttribute("translate","no");model.add(option);
 }
 model.value=keepSelection||hasModel?oldModel:"";
 const facets=saleFacetsForModel(available,model.value,changed==="sale_model"?"":usedColor,changed==="sale_model"?"":usedSize);
 if(changed==="same-line")facets.size="";
 const previous=keepSelection&&prior?d.variants.find(v=>v.id===prior&&v.product_id===oldModel):null;
 const matches=keepSelection?available.filter(v=>v.product_id===oldModel&&(!usedColor||v.color===usedColor)&&(!usedSize||String(v.size)===usedSize)):[];
 if(keepSelection&&(previous||usedColor||usedSize)&&!matches.length){
  facets.color=usedColor;facets.size=usedSize;
  facets.sizes=facets.colors.filter(v=>!usedColor||v.color===usedColor);
  facets.variants=previous?[previous]:[];
 }
 const keepOption=(input,value,label)=>{if(value&&![...input.options].some(o=>o.value===value))input.add(new Option(label,value));input.value=value};
 color.innerHTML=saleFacetOptions(facets.colors,"color","请选择颜色");keepOption(color,facets.color,facets.color);color.disabled=!facets.colors.length;
 size.innerHTML=saleFacetOptions(facets.sizes,"size","请选择尺码");keepOption(size,facets.size,facets.size+"码");size.disabled=!facets.sizes.length;
 variant.innerHTML=saleChoices(category,supplier,facets.variants);
 const candidate=facets.color&&facets.size&&facets.variants.length===1?facets.variants[0].id:"";
 const conflict=candidate?calc.existingSelection?.(row,candidate)??-1:-1;
 let note=row.querySelector("[data-sale-selection-blocked]");
 if(conflict>=0){
  const previous=row._acceptedSaleSelection,existing=[...row.parentElement.children][conflict];
  let message=saleDuplicateMessage({first:conflict}),noticeRow=row,goToQty=false;
  if(previous&&prior===previous.variant&&(previous.variant!==candidate||previous.supplier!==supplier||previous.condition!==condition)&&changed!=="restore-selection"){
   // Undo a rejected change without touching the existing row's quantity or price.
   row.querySelector("[name=supplier_id]").value=previous.supplier;
   row.querySelector("[name=condition]").value=previous.condition;
   keepOption(model,previous.model,previous.model);
   keepOption(color,previous.color,previous.color);
   keepOption(size,previous.size,previous.size+"码");
   keepOption(variant,prior,prior);
   filterSaleRow(row,calc,"restore-selection");
  }else if(!prior&&existing&&changed!=="restore-selection"){
   const triedQty=Number(row.querySelector("[name=qty]").value);
   const triedPrice=row.querySelector("[name=price]").value,originalPrice=existing.querySelector("[name=price]").value;
   if(Number.isSafeInteger(triedQty)&&triedQty>0)message+=" 此行原填 "+triedQty+" 双，数量未自动加入。";
   if(triedPrice!==""&&originalPrice!==""&&Number(triedPrice)!==Number(originalPrice))message+=" 本次输入的单价和原行不同，请在原行核对。";
   row.remove();calc();noticeRow=existing;goToQty=true;
  }else{
   size.value="";variant.value="";row.dataset.supplierConflict="false";calc();
  }
  note=noticeRow.querySelector("[data-sale-selection-blocked]");
  if(!note){
   note=document.createElement("p");note.className="notice";note.setAttribute("data-sale-selection-blocked","");note.setAttribute("role","status");noticeRow.append(note);
  }
  note.hidden=false;note.textContent=message;
  if(goToQty){noticeRow.scrollIntoView({block:"center"});noticeRow.querySelector("[name=qty]").focus({preventScroll:true});}
  return;
 }
 if(note)note.hidden=true;
 variant.value=candidate;
 row._acceptedSaleSelection=candidate?{variant:candidate,supplier,condition,model:model.value,color:color.value,size:size.value}:null;
 row.dataset.supplierConflict=String(!!supplier&&keepSelection&&!matches.length);
 if(prior&&prior!==variant.value){row.querySelector("[name=qty]").value="";row.querySelector("[name=price]").value=""}
 if(changed==="condition"&&prior&&prior===variant.value)row.querySelector("[name=price]").value="";
 if(changed==="condition"||changed==="sale_model")delete row.dataset.sameLinePrice;
 row.querySelector("[data-sku-required]").hidden=true;
 row.querySelector("[data-sku-picker]").removeAttribute("aria-invalid");
 if(variant.value&&(variant.value!==prior||changed==="condition"))variant.dispatchEvent(new Event("change",{bubbles:true}));
 else calc();
}
function previousSalePrices(data,customerName){
 const name=String(customerName||"").trim(),result=new Map();
 if(!name)return result;
 const customer=data.customers.find(c=>c.name===name&&!c.inactive_at);
 if(!customer)return result;
 const orders=new Map();
 for(const [index,sale] of data.sales.entries())if(sale.customer_id===customer.id&&sale.status!=="已取消"){
  const date=Date.parse(sale.created_at);
  orders.set(sale.id,{date:Number.isFinite(date)?date:-Infinity,index});
 }
 if(!orders.size)return result;
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 for(const line of data.sale_lines){
  const order=orders.get(line.sale_id),variant=variants.get(line.variant_id);
  if(!order||!variant||!Number.isFinite(line.unit_price)||line.unit_price<0)continue;
  const sku=variant.product_id,previous=result.get(sku);
  if(!previous||order.date>previous.order.date||(order.date===previous.order.date&&order.index>previous.order.index))result.set(sku,{order,prices:new Map()});
  const match=result.get(sku);
  if(match.order!==order)continue;
  const color=variant.color||"",condition=line.condition||"",price=money(line.unit_price);
  match.prices.set(JSON.stringify([price,color,condition]),{price,color,condition});
 }
 return result;
}
function paintPreviousSalePrices(rows,history){
 for(const row of rows){
  const model=row.querySelector("[name=sale_model]").value,notice=row.querySelector("[data-sale-price-history]");
  const prices=history.get(model)?.prices,ref=row.querySelector(".sale-price-reference");
  ref.hidden=!prices?.size&&row.querySelector("[data-sale-cost-hint]").hidden;if(ref.hidden)ref.open=false;
  notice.hidden=!prices?.size;
  const tr=v=>interfaceLanguage.translate(v);
  const text2=prices?.size?tr("上次售价")+"："+[...prices.values()].map(x=>{
   const details=[x.color,x.condition?tr(x.condition):""].filter(Boolean).join(" · ");
   return fmt(x.price)+"/"+tr("双")+(details?"（"+details+"）":"");
  }).join("；"):"";
  if(notice.textContent!==text2)notice.textContent=text2;
 }
}
function addSameSaleLine(from,calc){
 const original=name=>from.querySelector("[name="+name+"]");
 const model=original("sale_model").value,color=original("sale_color").value,price=original("price").value;
 if(!model||!color)return;
 from.insertAdjacentHTML("afterend",saleLine());
 const row=from.nextElementSibling,field=name=>row.querySelector("[name="+name+"]");
 field("sale_model").value=model;
 if(!field("sale_model").value)field("sale_model").add(new Option("",model)),field("sale_model").value=model;
 field("sale_color").add(new Option(color,color));field("sale_color").value=color;
 field("supplier_id").value=original("supplier_id").value;
 field("condition").value=original("condition").value;
 filterSaleRow(row,calc,"same-line");
 if(price!==""){field("price").value=price;row.dataset.sameLinePrice="1";}
 draftTouched=true;calc();
 (row.querySelector('[data-sale-option="sale_size"]:enabled')||row.querySelector("[data-sku-picker]")).focus({preventScroll:true});
}
function saleLine(){
 const available=saleVariants("","","正品");
 const compact=typeof saleEntryContact==="function";
 // Keep the neutral state for model lookup, but don't show an “all” category in the test UI.
 const neutral='<button type="button" data-sale-category="" aria-pressed="true"'+(compact?' hidden aria-hidden="true" tabindex="-1"':'')+'>全部</button>';
 const category='<div class="sale-chip-line"><span class="sale-sku-label">鞋类</span><div class="sale-chip-row" role="group" aria-label="筛选鞋类">'+neutral+''+(compact?'<button type="button" data-sale-category="男鞋" aria-pressed="false">男鞋</button><button type="button" data-sale-category="女鞋" aria-pressed="false">女鞋</button>':'<button type="button" data-sale-category="女鞋" aria-pressed="false">女鞋</button><button type="button" data-sale-category="男鞋" aria-pressed="false">男鞋</button>')+'</div></div>';
 const color='<div class="sale-chip-line"><span class="sale-sku-label">颜色</span><select name="sale_color" data-sale-facet aria-hidden="true" hidden disabled>\'+saleFacetOptions([],"color","请选择颜色")+\'</select><div class="sale-chip-row" role="group" aria-label="颜色" data-sale-chip-group="color"></div></div>';
 const size='<div class="sale-chip-line sale-size-section"><div class="sale-size-header"><span class="sale-sku-label">尺码</span><p class="meta" data-hint>先选择进货型号</p></div><select name="sale_size" data-sale-facet aria-hidden="true" hidden disabled>\'+saleFacetOptions([],"size","请选择尺码")+\'</select><div class="sale-chip-row" role="group" aria-label="尺码" data-sale-chip-group="size"></div></div>';
 const condition='<div class="sale-chip-line"><span class="sale-sku-label">商品状态</span><select name="condition" aria-hidden="true" hidden><option>正品</option><option>折价</option></select><div class="sale-chip-row" role="group" aria-label="商品状态" data-sale-chip-group="condition"></div></div>';
 const filters=compact?'<div class="sale-compact-filters">'+category+condition+'</div>'+color+size:category+color+size+condition;
 return '<div class="formline"><div class="row"><h3>开单明细</h3><div class="sale-line-actions"><button type="button" class="secondary" data-sale-repeat hidden>加一行同款</button><details class="sale-row-more"><summary>更多</summary><div><button type="button" class="secondary" data-sale-clear>清除筛选</button>'+btn("移除","remove")+'</div></details></div></div><div class="sale-supplier"><span class="sale-sku-label">供货商</span><select name="supplier_id" hidden aria-hidden="true" tabindex="-1">'+saleSupplierOptions(true)+'</select><div class="sale-chip-row sale-supplier-buttons" role="group" aria-label="供货商" data-sale-supplier-buttons></div></div><div class="sale-sku-control"><span class="sale-sku-label">进货型号</span><select name="sale_model" data-sale-facet tabindex="-1" aria-hidden="true" hidden>'+saleModelOptions(available)+'</select><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden><option value=""></option></select><div class="sale-sku-actions"><button type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择进货型号</span><span aria-hidden="true">▾</span></button><button type="button" class="secondary sale-intake-trigger" data-sale-intake aria-haspopup="dialog" disabled>'+(compact?"入库明细":"看入库明细")+'</button></div><p class="meta" data-sku-required role="alert" hidden>请先选择型号</p></div>'+filters+'<div class="fields">'+field("qty","双数","number",'inputmode="numeric" required min="1" step="1"')+'<div class="purchase-pair-price purchase-pair-inline sale-pair-captioned" data-sale-pair-price><span class="sale-pair-caption" aria-hidden="true">每双售价</span>'+pairPriceSteps("售价",centeredPairPriceField("price","每双售价",'inputmode="decimal" required min="0" step=".01"'))+'</div></div><details class="sale-price-reference" hidden><summary>价格参考</summary><p class="meta" data-sale-cost-hint role="status" hidden></p><p class="meta" data-sale-price-history role="status" hidden></p></details><p class="meta" data-price-warning role="status" hidden></p></div>'
}
function partyPicker(buy){const label2=buy?"供货商":"客户";return'<div class="party-picker"><div class="customer-party-label"><label for="partyInput">'+label2+'名称</label></div><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择'+label2+'" aria-controls="partyOptions" aria-expanded="false"><button type="button" class="secondary" id="partyToggle" aria-label="展开'+label2+'列表">▾</button>'+(buy?"":'<button type="button" class="secondary" data-open-customer-history disabled>历史订单</button>')+'</div><div class="party-options" id="partyOptions" hidden></div></div>'}
function customerLookupRows(data){
 const recent=new Map();
 for(const order of data.sales){
  if(order.status==="已取消")continue;
  const stamp2=Date.parse(order.created_at);
  if(Number.isFinite(stamp2))recent.set(order.customer_id,Math.max(recent.get(order.customer_id)||0,stamp2));
 }
 return data.customers.filter(c=>!c.inactive_at).map(c=>{
  const region=customerRegion(c),phone=String(c.phone||"").replace(/\D/g,"");
  return {c,region,phone,t:recent.get(c.id)||0,words:[c.name,c.contact,c.recipient,c.phone,phone,c.delivery_address,region.province,region.city,region.district].map(v=>String(v||"").toLowerCase().normalize("NFKC")).join(" ")};
 }).sort((a,b)=>b.t-a.t||a.c.name.localeCompare(b.c.name,"zh-CN"));
}
function openCustomerFinder(value,choose,trigger){
 if(dlg.open)return;
 const all=customerLookupRows(d),regions=["province","city","district"],regionLabels=["省 / 直辖市","市","区 / 县"],selected={province:"",city:"",district:""};
 dlg.innerHTML='<div class="row"><h2>选择客户</h2>'+btn("关闭","close")+'</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary>按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
 const search=dlg.querySelector("[data-customer-key]"),chips=dlg.querySelector("[data-customer-chips]"),results=dlg.querySelector("[data-customer-results]"),summary=dlg.querySelector("[data-customer-summary]"),filter=dlg.querySelector("[data-customer-regions]");
 const tr=x=>interfaceLanguage.translate(x),terms=x=>String(x).trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
 const lookup=new Map(all.map(row=>[row.c.id,row.c.name]));
 let pageSize=25;
 function select(name){dlg.close();choose(name);if(trigger.isConnected)trigger.focus({preventScroll:true});}
 function rowsForRegion(row,upTo=regions.length){return regions.slice(0,upTo).every(k=>!selected[k]||row.region[k]===selected[k])}
 function drawResults(){
  const raw=search.value.trim(),tokens=terms(raw),filtered=all.filter(row=>rowsForRegion(row)&&tokens.every(t=>row.words.includes(t)||(/^[\d()+\-]+$/.test(t)&&row.phone.includes(t.replace(/\D/g,""))&&/\d/.test(t))));
  const scoped=!!tokens.length||regions.some(k=>selected[k]);
  const recent=filtered.filter(row=>row.t);
  const featured=!scoped&&recent.length?recent:filtered;
  const shown=scoped?featured.slice(0,pageSize):featured.slice(0,8);
  summary.textContent=scoped?tr("找到 {n} 位客户").replace("{n}",String(filtered.length)):recent.length?tr("最近开单的客户"):tr("搜索客户，或从下面选择");
  results.innerHTML=shown.map(({c,region,phone})=>{
   const details=[region.province,region.city,region.district,c.contact||c.recipient,phone?tr("尾号")+" "+phone.slice(-4):""].filter((x,i,a)=>x&&a.indexOf(x)===i);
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
  if(lookup.has(button.dataset.customerChoice))select(lookup.get(button.dataset.customerChoice));
 };
 filter.ontoggle=()=>{if(filter.open)drawChips()};
 search.value=value.trim();
 drawResults();
 dlg.showModal();dlg.scrollTop=0;
 search.focus({preventScroll:true});search.select();
}
function wirePartyPicker(f,buy){const input=f.elements.party,box=f.querySelector("#partyOptions"),toggle=f.querySelector("#partyToggle"),type=buy?"供货商":"客户",table=buy?"suppliers":"customers";let lastParty="";const autofill=()=>{const name=input.value.trim(),c=d[table].find(c2=>c2.name===name&&(buy||!c2.inactive_at));if(!buy&&name!==lastParty){for(const k of["recipient","phone","delivery_address"])f.elements[k].value=(c?.[k])||"";f.elements.phone.dataset.phoneOriginal=f.elements.phone.value;syncPhoneDial(f.elements.phone);}lastParty=name};if(!buy){
  toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","detail");
  input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");
  toggle.onclick=()=>openCustomerFinder(input.value,name=>{input.value=name;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))},toggle);
  input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true});
  return;
 }const picker=document.createElement("select");picker.hidden=true;picker.setAttribute("aria-hidden","true");picker.setAttribute("aria-label",type);box.append(picker);toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-controls","shoeSelectWheel");input.removeAttribute("aria-controls");input.removeAttribute("aria-expanded");picker.addEventListener("change",()=>{input.value=picker.value;autofill();draftTouched=true;input.dispatchEvent(new Event("change",{bubbles:true}))});toggle.onclick=()=>{const key=input.value.trim(),parties=d[table].filter(c=>!c.inactive_at).sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")),inactive=d[table].some(c=>c.name===key&&c.inactive_at);picker.replaceChildren();for(const c of parties){const o=new Option(c.name+(c.phone?" · "+c.phone:""),c.name);picker.add(o)}if(key&&!inactive&&!parties.some(c=>c.name===key))picker.add(new Option("＋ 使用新"+type+"："+key,key));picker.selectedIndex=Array.from(picker.options).findIndex(o=>o.value===key);if(!picker.options.length){appAlert(buy&&inactive?"该供货商已停用，请先在供货商管理恢复使用。":"暂无"+type+"，直接输入新名称即可");input.focus();return}openShoeSelect(picker,{title:interfaceLanguage.translate("选择"+type),search:true,trigger:toggle,query:key&&!parties.some(c=>c.name===key)?key:""})};input.addEventListener("change",autofill);f.addEventListener("submit",autofill,{capture:true})}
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
function entry(buy,pending=null,workDraft=null){const stagedPurchase=buy&&typeof preparePurchaseStages==="function";const requireCash=typeof requiredTestEntryCash==="function"&&requiredTestEntryCash();
 const groupedContact=!buy&&typeof saleEntryContact==="function";const saleMatrix=!buy&&typeof saleMatrixRows==="function";
 const title=buy?(stagedPurchase?(pending?"到货入库":"订货"):purchaseEntryLabel()):"销售开单";
 const essential=buy&&!stagedPurchase?btn("订货","supplier-order"):"";
 const shortcuts=mode==="demo"?"":btn(buy?"供货商管理":"客户管理",buy?"suppliers":"customers")+btn("历史记录",buy?"records-purchase":"records-sale");
 root.innerHTML=(pending||workDraft?head(title,essential+shortcuts,buy?"purchase-entry-head":""):compactMainTitle(title,essential+shortcuts))+(buy?pendingPurchaseList()+(stagedPurchase&&typeof supplierWorkDraftList==="function"?supplierWorkDraftList(d):""):"")+'<form id="entry" class="panel'+(buy?"":" sale-entry")+'">'+(groupedContact?saleEntryContact():partyPicker(buy))+'<div id="lines">'+(buy?boxLine():saleLine())+"</div>"+(buy?'<div class="actions">'+btn("＋ 添加整箱","add-box")+btn("＋ 添加散双","add")+"</div>":btn("＋ 添加一行","add")+(groupedContact?"":deliveryFields()))+(buy?"":'<div class="sale-collection-label"><span class="sale-sku-label">收款情况</span><select name="collection_state" hidden aria-hidden="true"><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select><div class="sale-collection-buttons" role="group" aria-label="收款情况"><button type="button" data-collection-choice="full" aria-pressed="false">已收齐</button><button type="button" data-collection-choice="partial" aria-pressed="false">只收一部分</button><button type="button" data-collection-choice="none" aria-pressed="false">还没收</button></div></div>')+(requireCash?testEntryCashFields(buy):"")+'<div class="fields'+(buy?"":" sale-payment")+'" style="margin-top:14px">'+(buy?'<div>'+field("paid","实付","number",'value="0" min="0" step=".01" inputmode="decimal" aria-describedby="purchasePaidHint" required')+'<small class="meta" id="purchasePaidHint"></small></div>':"<div>"+field("paid","实收（元）","number",'value="" min="0" step=".01" inputmode="decimal" readonly aria-describedby="paidHint"')+'<small class="meta" id="paidHint">先选择收款情况。</small></div>')+'<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label><label>备注<input name="memo" maxlength="300"></label></div><div class="entry-photo"><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">添加照片</span><input class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button data-entry-preview style="width:100%;margin-top:10px">'+(buy?"预览进货":"预览开单")+"</button></form>";if(!buy&&mode==="demo")root.dataset.saleDemoTheme=testSaleLook(root);const f=document.getElementById("entry"),lines=document.getElementById("lines");const photoInput=f.elements.image,photoStatus=f.querySelector("#entryPhotoStatus");photoInput.addEventListener("change",()=>{const selected=photoInput.files&&photoInput.files[0];if(selected){photoStatus.setAttribute("translate","no");photoStatus.textContent=selected.name}else{photoStatus.removeAttribute("translate");photoStatus.textContent="未选照片（可不填）"}});let partialPaid="",stockSnapshot=null,stockLots=[],stockSource=null,lastPriceData=null,lastPriceName="",lastPrices=new Map();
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
  text(RECEIPT_SHOP_NAME,width/2,61,"bold 42px "+font,ink,"center");
  text("订货单",width/2,106,(modern?"500 ":"bold ")+"38px "+font,modern?ink:"#79252d","center");
  text(preview?"未保存 · 仅供预览":"测试样单 · 请勿用于实际订货",width/2,145,"23px "+font,red,"center");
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
  text(RECEIPT_SHOP_NAME,xpos(heads.shop.align,left,right),shopY,heads.shop.font,heads.shop.ink,heads.shop.align);
  text("订货单",xpos(heads.title.align,left,right),titleY,heads.title.font,heads.title.ink,heads.title.align);
  text(preview?"未保存 · 仅供预览":"测试样单 · 请勿用于实际订货",width/2,145+shift,"23px "+font,red,"center");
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
 check((preview||pending.id)&&order.number&&/^\d{4}-\d{2}-\d{2}$/.test(order.date),"订货单尚未保存或缺少订货日期。");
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
 return '<fieldset data-supplier-delivery style="min-width:0;border:1px solid #d9e2dc;border-radius:8px;padding:10px;margin:10px 0"><legend>收货信息</legend><div class="fields"><label>收货人<input name="supplierRecipient" maxlength="60" value="'+e(delivery.recipient||"")+'"></label><label>联系电话<input name="supplierPhone" type="tel" inputmode="tel" maxlength="25" value="'+e(delivery.phone||"")+'"></label></div><label>收货地址<input name="supplierAddress" maxlength="180" value="'+e(delivery.address||"")+'"></label><p class="meta">共享测试版请勿填写真实姓名、电话或地址。</p></fieldset>';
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
