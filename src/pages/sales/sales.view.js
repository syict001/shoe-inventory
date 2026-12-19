/* @shoe-part editShoeCategory */
function editShoeCategory(variantId){const v=get(d,"variants",variantId),p=get(d,"products",v.product_id);dlg.innerHTML='<div class="row"><h2>标记鞋类和品牌</h2>'+btn("取消","close")+"</div><p>"+e(p.sku+" · "+p.name)+'</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">'+shoeCategoryField(p.category)+brandEditField(typeof p.brand=="string"?p.brand:"")+'<button type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),cancel=dlg.querySelector('[data-action="close"]'),status=f.querySelector("[data-category-status]");f.elements.brandPick.onchange=()=>brandEditorChange(f.querySelector("[data-brand-editor]")),f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const c=f.elements.category.value;let brand;try{brand=chosenBrand(f)}catch(err){status.textContent=err.message;return}button.disabled=!0,cancel.disabled=!0,status.textContent="正在保存…";try{if(syncPending)try{await syncPending}catch(e2){}if(!f.isConnected)return;await act(()=>atomic(d,x=>{const row=get(x,"products",v.product_id);check(c===""||shoeCategories.includes(c),"请选择有效鞋类"),c?row.category=c:delete row.category,brand?row.brand=brand:delete row.brand}),m=>{status.textContent=m},()=>{})&&showDetail("variant",variantId)}finally{button.disabled=!1,cancel.disabled=!1}},dlg.open||dlg.showModal()}

/* @shoe-part updateSkuTrigger */
function updateSkuTrigger(row){
 const model=row.querySelector("[name=sale_model]"),variant=row.querySelector("[name=variant_id]"),button=row.querySelector("[data-sku-picker]"),label2=button.querySelector("[data-sku-trigger-label]"),option=model.options[model.selectedIndex];
 const value=option?.value?option.label:interfaceLanguage.translate(option?.label||"选择进货型号");
 if(label2.textContent!==value)label2.textContent=value;
 label2.setAttribute("translate",option?.value?"no":"yes");
 button.setAttribute("aria-label",interfaceLanguage.translate("进货型号")+"："+value);
 row.querySelector("[data-sale-intake]").disabled=!model.value;
 if(variant.value){button.removeAttribute("aria-invalid");row.querySelector("[data-sku-required]").hidden=true}
}

/* @shoe-part openSkuPicker */
function openSkuPicker(row){
 if(dlg.open)return;
 const model=row.querySelector("[name=sale_model]"),trigger=row.querySelector("[data-sku-picker]");
 trigger.setAttribute("aria-expanded","true");
 openShoeSelect(model,{title:interfaceLanguage.translate("选择进货型号"),search:true,trigger,valid:o=>!o.dataset.saleUnavailable,onClose:()=>trigger.setAttribute("aria-expanded","false")})
}

/* @shoe-part saleChip */
function saleChip(name,value,label,active,enabled=true){
 return '<button type="button" data-sale-option="'+e(name)+'" data-sale-value="'+e(value)+'" aria-pressed="'+String(active)+'"'+(enabled?"":" disabled")+">"+e(label)+"</button>";
}

/* @shoe-part refreshSaleChips */
function refreshSaleChips(row,modelVariants,tally){
 const model=row.querySelector("[name=sale_model]").value,color=row.querySelector("[name=sale_color]"),size=row.querySelector("[name=sale_size]"),condition=row.querySelector("[name=condition]").value,modelCategory=model?d.products.find(p=>p.id===model)?.category:"",
 category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory||modelCategory;
 row.querySelector("[data-sale-repeat]").hidden=!model||!color.value;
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
 draw("size",sizes.length?sizes.map(n=>{
  const left=actual.includes(n)?stock.filter(v=>(!color.value||v.color===color.value)&&String(v.size)===n).reduce((q,v)=>q+(totals.get(v.id)||0),0):0;
  const title=e(n),available=tr("余{n}").replace("{n}",String(left));
  return '<button type="button" data-sale-option="sale_size" data-sale-value="'+e(n)+'" aria-pressed="'+String(n===size.value)+'"'+(left?"":" disabled")+'>'+title+'<small>'+available+'</small></button>';
 }).join(""):'<span class="meta">'+tr(model?"这个型号没有可选尺码":"先选择进货型号")+"</span>");
 draw("condition",["正品","折价"].map(x=>saleChip("condition",x,interfaceLanguage.translate(x),condition===x)).join(""));
}


/* @shoe-part saleSupplierCode */
function saleSupplierCode(name,used){
 const letters=Array.from(shortSaleSupplier(name));
 const picks=[letters.slice(0,2).join(""),(letters[0]||"")+(letters[letters.length-1]||"")];
 for(let i=1;i<letters.length;i++)picks.push(letters[i-1]+letters[i]);
 for(const code of picks)if(code&&!used.has(code)){used.add(code);return code;}
 for(let n=1;;n++){
  const code=n<36?(letters[0]||"")+n.toString(36).toUpperCase():n.toString(36).toUpperCase();
  if(!used.has(code)){used.add(code);return code;}
 }
}

/* @shoe-part paintSaleSupplierButtons */
function paintSaleSupplierButtons(row,select,counts){
 const host=row.querySelector("[data-sale-supplier-buttons]");
 if(!host)return;
 const names=new Map(d.suppliers.map(s=>[s.id,s.name])),used=new Set(["全部","All"]);
 const html=[...select.options].map(option=>{
  const id=option.value,name=id?(names.get(id)||option.label):interfaceLanguage.translate("全部");
  const code=id?saleSupplierCode(name,used):name;
  const detail=id?interfaceLanguage.translate("可开 {n} 双").replace("{n}",String(counts.get(id)||0)):"";
  return '<span class="sale-supplier-slot"'+(id?' data-sale-supplier-full="'+e(name)+'" title="'+e(name)+'" translate="no"':'')+'><button type="button" class="secondary" data-sale-supplier-id="'+e(id)+'" aria-pressed="'+String(select.value===id)+'"'+(option.disabled?" disabled":"")+' aria-label="'+e(detail?name+" · "+detail:name)+'">'+e(code)+'</button></span>';
 }).join("");
 if(host._buttons!==html){host._buttons=html;host.innerHTML=html;}
}

/* @shoe-part wireSaleSupplierHold */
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

/* @shoe-part refreshEligibleSuppliers */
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

/* @shoe-part showDraftSaleStock */
function showDraftSaleStock(rows,baseLots,source){const modelVariants=new Map(),variantById=new Map(d.variants.map(v=>[v.id,v])),productById=new Map(d.products.map(p=>[p.id,p]));for(const v of d.variants){if(!modelVariants.has(v.product_id))modelVariants.set(v.product_id,[]);modelVariants.get(v.product_id).push(v)}const remaining=new Map(baseLots.map(l=>[l.lot_id,l.available])),pools=new Map,saleableSources=new Set;for(const l of baseLots){if(!(l.available>0))continue;const supplierId=source(l.lot_id);if(supplierId)saleableSources.add(supplierId);const key=l.variant_id+"|"+l.condition;pools.has(key)||pools.set(key,[]),pools.get(key).push(l)}for(const row of rows){const select=row.querySelector("[name=variant_id]"),id=select.value,condition=row.querySelector("[name=condition]").value,supplier=row.querySelector("[name=supplier_id]").value,qtyInput=row.querySelector("[name=qty]"),hint=row.querySelector("[data-hint]"),eligibleFor=variant2=>{const group=pools.get(variant2+"|"+condition)||[];return supplier?group.filter(l=>source(l.lot_id)===supplier):group},tally=group=>group.reduce((n,l)=>n+(remaining.get(l.lot_id)||0),0),eligible=eligibleFor(id),now=tally(eligible);for(const option of select.options){if(!option.value||!option.dataset.stockLabel)continue;const count=option.value===id?now:tally(eligibleFor(option.value)),text=condition+"可开 "+count+" 双 · "+option.dataset.stockLabel;option.textContent!==text&&(option.textContent=text),option.dataset.stockCount=String(count)}updateSkuTrigger(row);
 const model=row.querySelector("[name=sale_model]").value;
 const color=row.querySelector("[name=sale_color]").value,size=row.querySelector("[name=sale_size]").value;
 const category=row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
 const modelLots=id?pools.get(id+"|"+condition)||[]:model?(modelVariants.get(model)||[])
  .filter(v=>(!color||v.color===color)&&(!size||String(v.size)===size))
  .flatMap(v=>pools.get(v.id+"|"+condition)||[]):baseLots.filter(l=>
   l.condition===condition&&(!category||productById.get(variantById.get(l.variant_id)?.product_id)?.category===category));
 refreshEligibleSuppliers(row,modelLots,remaining,source,saleableSources);
 refreshSaleChips(row,modelVariants,variantId=>tally(eligibleFor(variantId)));const entered=Number(qtyInput.value),over=!!id&&entered>now;id?qtyInput.max=String(now):qtyInput.removeAttribute("max");const supplierConflict=row.dataset.supplierConflict==="true",conflictText=interfaceLanguage.translate("这家供货商没有所选货品的可用库存，请换供货商或改选货品。"),msg=supplierConflict?conflictText:over?"第 "+(Array.prototype.indexOf.call(rows,row)+1)+" 行超过本单可开的数量（最多 "+now+" 双）":"";typeof qtyInput.setCustomValidity=="function"&&qtyInput.setCustomValidity(msg),qtyInput.setAttribute("aria-invalid",String(over||supplierConflict)),hint.dataset.stockInvalid=String(over||supplierConflict),hint.textContent=supplierConflict?conflictText:id?condition+"｜本行可开 "+now+" 双"+(over?"，已填 "+entered+" 双，超出 "+(entered-now)+" 双":""):interfaceLanguage.translate(row.querySelector("[name=sale_model]").value?"请选择颜色和尺码":"先选择进货型号");const priceInput=row.querySelector("[name=price]"),price=Number(priceInput.value),priced=priceInput.value!==""&&Number.isFinite(price)&&price>=0,enteredQty=Number.isSafeInteger(entered)&&entered>0?entered:0;const costHint=row.querySelector("[data-sale-cost-hint]"),costs=[];let pending=enteredQty||(id?1:0),lowPairs=0,highest=0;for(const l of eligible){if(!pending)break;const free=remaining.get(l.lot_id)||0,take=Math.min(pending,free);if(take){const cost=Number(l.unit_cost);if(l.unit_cost!=null&&l.unit_cost!==""&&Number.isFinite(cost))costs.push(cost);priced&&Number.isFinite(cost)&&money(price)<money(cost)&&(lowPairs+=take,highest=Math.max(highest,cost)),enteredQty&&remaining.set(l.lot_id,free-take),pending-=take}}const tr=x=>interfaceLanguage.translate(x);
 const low=costs.length?Math.min(...costs):0,high=costs.length?Math.max(...costs):0;
 const costText=costs.length?(enteredQty?tr("本行批次进价"):tr("首批进价"))+"："+fmt(low)+(high!==low?"～"+fmt(high):"")+"/"+tr("双"):"";
 costHint.hidden=!costText;
 if(costHint.textContent!==costText)costHint.textContent=costText;
 const priceWarning=row.querySelector("[data-price-warning]");priceWarning.hidden=!lowPairs,priceWarning.textContent=lowPairs?(enteredQty?lowPairs+" 双售价低于进货价，涉及批次最高 "+fmt(highest)+"/双":"售价低于首批进货价 "+fmt(highest)+"/双")+"，仍可开单。":""}}

/* @shoe-part filterSaleRow */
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

/* @shoe-part paintPreviousSalePrices */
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

/* @shoe-part addSameSaleLine */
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

/* @shoe-part saleLine */
function saleLine(){
 const available=saleVariants("","","正品");
 return '<div class="formline"><div class="row"><h3>开单明细</h3><div class="sale-line-actions"><button type="button" class="secondary" data-sale-repeat hidden>加一行同款</button><button type="button" class="secondary" data-sale-clear>清除筛选</button>'+btn("移除","remove")+'</div></div><div class="sale-supplier"><span class="sale-sku-label">供货商</span><select name="supplier_id" hidden aria-hidden="true" tabindex="-1">'+saleSupplierOptions(true)+'</select><div class="sale-chip-row sale-supplier-buttons" role="group" aria-label="供货商" data-sale-supplier-buttons></div></div><div class="sale-sku-control"><span class="sale-sku-label">进货型号</span><select name="sale_model" data-sale-facet tabindex="-1" aria-hidden="true" hidden>'+saleModelOptions(available)+'</select><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden><option value=""></option></select><div class="sale-sku-actions"><button type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择进货型号</span><span aria-hidden="true">▾</span></button><button type="button" class="secondary sale-intake-trigger" data-sale-intake aria-haspopup="dialog" disabled>看入库明细</button></div><p class="meta" data-sku-required role="alert" hidden>请先选择型号</p></div><div class="sale-chip-line"><span class="sale-sku-label">鞋类</span><div class="sale-chip-row" role="group" aria-label="筛选鞋类"><button type="button" data-sale-category="" aria-pressed="true">全部</button><button type="button" data-sale-category="女鞋" aria-pressed="false">女鞋</button><button type="button" data-sale-category="男鞋" aria-pressed="false">男鞋</button></div></div><div class="sale-chip-line"><span class="sale-sku-label">颜色</span><select name="sale_color" data-sale-facet aria-hidden="true" hidden disabled>'+saleFacetOptions([],"color","请选择颜色")+'</select><div class="sale-chip-row" role="group" aria-label="颜色" data-sale-chip-group="color"></div></div><div class="sale-chip-line"><span class="sale-sku-label">尺码</span><select name="sale_size" data-sale-facet aria-hidden="true" hidden disabled>'+saleFacetOptions([],"size","请选择尺码")+'</select><div class="sale-chip-row" role="group" aria-label="尺码" data-sale-chip-group="size"></div></div><div class="sale-chip-line"><span class="sale-sku-label">商品状态</span><select name="condition" aria-hidden="true" hidden><option>正品</option><option>折价</option></select><div class="sale-chip-row" role="group" aria-label="商品状态" data-sale-chip-group="condition"></div></div><p class="meta" data-hint>先选择进货型号</p><div class="fields">'+field("qty","双数","number",'inputmode="numeric" required min="1" step="1"')+field("price","销售单价","number",'inputmode="decimal" required min="0" step=".01"')+'</div><details class="sale-price-reference" hidden><summary>价格参考</summary><p class="meta" data-sale-cost-hint role="status" hidden></p><p class="meta" data-sale-price-history role="status" hidden></p></details><p class="meta" data-price-warning role="status" hidden></p></div>'
}

/* @shoe-part openSaleConfirm */
function openSaleConfirm(form,draft,photo){
 if(dlg.open||saving||!form.isConnected)return;
 const copy=appCloneData(d),sampleId=saleWithExtras(copy,draft,photo),supplierSignature=saleSupplierSignature(copy,sampleId);
 const fieldRow=(k,v)=>'<div><dt>'+e(k)+'</dt><dd>'+e(v||"未填写")+'</dd></div>';
 dlg.innerHTML='<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>'+btn("返回修改","close")+'</div><p class="meta">请核对，确认后才会生成销售单。</p>'+saleDetail(sampleId,fieldRow,()=>"",copy,true)+(photo?'<img class="sale-review-photo" alt="附件照片" src="'+e(photo)+'">':"")+'<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button type="button" data-sale-confirm-submit>确认开单</button></div></section>';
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
   const ok=(attemptedId&&d.sales.some(s=>s.id===attemptedId))||await act(()=>{const savedId=saleWithExtras(d,draft,photo);check(saleSupplierSignature(d,savedId)===supplierSignature,"供货来源已变化，请返回修改，再预览确认。");attemptedId=savedId},report,()=>{},false);
   if(ok&&confirm.isConnected&&dlg.open)closeAfterSave();
   else if(confirm.isConnected){confirm.disabled=back.disabled=false}
  }catch(err){if(confirm.isConnected){report(err.message);confirm.disabled=back.disabled=false}}
 };
 dlg.showModal();dlg.scrollTop=0;
}

/* @shoe-part pendingSaleEditor */
function pendingSaleEditor(id){
 const order=get(d,"sales",id);
 if(!canEditPendingSale(d,order)){appAlert("此订单不能直接修改。");return}
 const original=d.sale_lines.filter(l=>l.sale_id===id),expected=pendingSaleEditVersion(d,order);
 const cash=pendingSaleCash(d,id),paid=pendingSaleNetPaid(d,id),source=lotSupplierLookup(d);
 const customers=d.customers.filter(c=>c.id===order.customer_id||!c.inactive_at);
 const customerInput=cash.length?'<p>客户：<strong>'+e(get(d,"customers",order.customer_id).name)+'</strong>（已有收退款记录，不能更换）</p>':'<label>客户<select name="customer_id">'+customers.map(c=>'<option value="'+e(c.id)+'"'+(c.id===order.customer_id?' selected':'')+'>'+e(c.name)+'</option>').join("")+'</select></label>';
 const items=original.map((l,i)=>'<fieldset><legend>'+e(label(d,get(d,"variants",l.variant_id)))+'</legend><p class="meta">'+e(l.condition+(source(l.lot_id)?" · "+get(d,"suppliers",source(l.lot_id)).name:""))+'</p><div class="row">'+field("qty"+i,"双数（0 为移除）","number",'inputmode="numeric" required min="0" max="1000000" step="1" value="'+e(l.qty)+'"')+field("price"+i,"每双售价（元）","number",'inputmode="decimal" required min="0" max="1000000000" step=".01" value="'+e(l.unit_price)+'"')+'</div></fieldset>').join("");
 dlg.innerHTML='<div class="row"><h2>编辑销售单 · '+e(orderNumber(order))+'</h2>'+btn("返回详情","detail:sale:"+id)+'</div><form id="pendingSaleEdit" class="panel">'+customerInput+field("recipient","收货人","text",'maxlength="120" value="'+e(order.recipient||"")+'"')+phoneField("电话",order.phone)+field("delivery_address","收货地址","text",'maxlength="500" value="'+e(order.delivery_address||"")+'"')+'<p class="meta">可修改原商品的双数和单价，不能更换商品或供货批次。已收退款不会改动。</p>'+items+'<p data-edit-total aria-live="polite"></p><p class="meta" data-edit-status role="status" hidden></p><button type="submit">保存修改</button></form>';
 const f=dlg.querySelector("form"),save=f.querySelector('[type="submit"]'),status=f.querySelector("[data-edit-status]"),back=dlg.querySelector("[data-action]");
 const getLines=()=>original.map((l,i)=>({id:l.id,qty:f.elements["qty"+i].value,price:f.elements["price"+i].value}));
 const refresh=()=>{const total=getLines().reduce((n,l)=>n+Number(l.qty)*Math.round(Number(l.price)*100),0);f.querySelector("[data-edit-total]").textContent="修改后合计："+fmt(total/100)+" · 已收："+fmt(paid/100)+" · 应收："+fmt(Math.max(0,total-paid)/100)};
 const report=m=>{status.textContent=m;status.hidden=false};
 f.addEventListener("input",refresh);refresh();
 f.addEventListener("submit",async ev=>{
  ev.preventDefault();if(save.disabled)return;
  save.disabled=true;back.disabled=true;status.hidden=true;
  try{await act(()=>editPendingSale(d,id,{expected,customer_id:f.elements.customer_id?.value||order.customer_id,delivery:{recipient:f.elements.recipient.value,phone:f.elements.phone.value,delivery_address:f.elements.delivery_address.value},lines:getLines()}),report,()=>showDetail("sale",id))}
  finally{save.disabled=false;back.disabled=false}
 });
 dlg.open||dlg.showModal();dlg.scrollTop=0;
}

/* @shoe-part saleCards */
function saleCards(arr){return arr.map(s=>{const ls=d.sale_lines.filter(l=>l.sale_id===s.id),c=get(d,"customers",s.customer_id);return card(c.name+" · "+orderNumber(s),saleState(s),ls.reduce((n,l)=>n+l.qty,0)+" 双 · "+fmt(ls.reduce((n,l)=>n+l.qty*l.unit_price,0))+" · "+dt(s.created_at)+" · 收货地址："+(s.delivery_address||"未填写"),btn("详情","detail:sale:"+s.id)+shipmentActions(s))}).join("")||'<div class="empty">暂无订单</div>'}
/* @shoe-part openSaleIntake */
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

/* @shoe-part saleDetail */
function saleDetail(id,fieldRow,link,data=d,preview=false){const sale2=get(data,"sales",id),customer=get(data,"customers",sale2.customer_id),items2=data.sale_lines.filter(l=>l.sale_id===id),groups=new Map,productNames=new Map,source=lotSupplierLookup(data),supplierNames=new Map(data.suppliers.map(x=>[x.id,x.name]));let pairs=0,total=0;for(const l of items2){const price=cents(l.unit_price),supplierId=source(l.lot_id),key=JSON.stringify([l.variant_id,price,l.condition,supplierId]);groups.has(key)||groups.set(key,{variant:l.variant_id,price,condition:l.condition,supplierId,qty:0}),groups.get(key).qty+=l.qty,pairs+=l.qty,total+=l.qty*price}const rows=[...groups.values()].map(l=>{const v=get(data,"variants",l.variant),model=get(data,"products",v.product_id);return model.name&&productNames.set(model.id,[model.sku,model.name]),'<tr><th scope="row"><strong>'+e(model.sku)+'</strong><span class="purchase-detail-spec"> '+e(v.color+"/"+v.size+(l.condition==="折价"?" 折价":""))+"</span><small class=\"purchase-detail-spec\"> · 供货商："+e(supplierNames.get(l.supplierId)||"未记录")+"</small></th><td>"+e(l.qty)+"</td><td>"+e(fmt(yuan(l.price)))+"</td><td>"+e(fmt(yuan(l.qty*l.price)))+"</td></tr>"}).join("");
 const tableHtml='<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="销售商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="销售商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
 if(preview){
  const paid=sumC(data.payments.filter(x=>x.sale_id===id&&x.direction==="收入"),x=>cents(x.amount));
  const payment=data.payments.find(x=>x.sale_id===id&&x.direction==="收入");
  return '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>客户</dt><dd>'+e(customer.name)+'</dd></div><div><dt>状态</dt><dd>未开单</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+' 双</b></span><strong>'+e(fmt(yuan(total)))+'</strong></div></div><dl class="sale-review-fields">'+fieldRow("实收",fmt(yuan(paid)))+fieldRow("未收",fmt(yuan(total-paid)))+(payment?fieldRow("收款方式",payment.method):"")+fieldRow("收货人",sale2.recipient)+'<div><dt>电话</dt><dd>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</dd></div>'+fieldRow("收货地址",sale2.delivery_address)+(sale2.notes?fieldRow("备注",sale2.notes):"")+'</dl></section>';
 }
 const slip=receiptData(data,"sale",id),shipments=data.shipments.filter(sh=>sh.sale_id===id),returns=data.returns.filter(r=>r.sale_id===id),origins=new Map(data.inventory_movements.filter(m=>m.qty_delta>0).map(m=>[m.lot_id,m])),folded=(title,body)=>'<details class="purchase-detail-more"><summary>'+e(title)+"</summary>"+body+"</details>",delivery=fieldRow("收货人",sale2.recipient||"未填写")+'<div class="detail-field"><span>电话</span><b>'+(phoneDialDisplay(sale2.phone)||"未填写")+'</b></div>'+fieldRow("地址",sale2.delivery_address||"未填写")+(sale2.notes?fieldRow("备注",sale2.notes):""),shipping2=shipments.length?shipments.map(sh=>"<p>"+e(sh.status+" · "+dt(sh.shipped_at||sh.created_at))+" "+link("查看发货","shipment",sh.id)+"</p>").join(""):'<p class="meta">暂无发货记录</p>',returning=returns.length?returns.map(r=>"<p>"+link(r.status+" · "+short(r.id),"return",r.id)+"</p>").join(""):'<p class="meta">暂无退货记录</p>',lotsInfo=items2.map(l=>{const m=origins.get(l.lot_id),origin=m!=null&&m.purchase_line_id?link("查看原采购","purchase",get(data,"purchase_lines",m.purchase_line_id).purchase_id):m!=null&&m.return_line_id?link("查看退货来源","return",get(data,"return_lines",m.return_line_id).return_id):"";return'<div class="record"><p>'+e(label(data,get(data,"variants",l.variant_id))+" · "+l.qty+" 双 · "+l.condition)+"</p><small>"+e("供货商："+(supplierNames.get(source(l.lot_id))||"未记录"))+"</small>"+(origin?'<div class="actions">'+origin+"</div>":"")+"</div>"}).join("");return'<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>销售单号</dt><dd>'+e(orderNumber(sale2))+"</dd></div><div><dt>客户</dt><dd>"+e(customer.name)+"</dd></div><div><dt>状态</dt><dd>"+e(saleState(sale2))+'</dd></div></dl>'+tableHtml+'<div class="purchase-detail-total"><div><span>开单合计 <b>'+e(pairs)+" 双</b></span><strong>"+e(fmt(yuan(total)))+"</strong></div>"+(sale2.status==="已取消"?'<strong class="finance-alert">已取消 · 单据无效</strong>':receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp))+"</div>"+folded("收货资料及备注",delivery)+folded("发货记录 · "+shipments.length+" 条",shipping2)+folded("退货记录 · "+returns.length+" 条",returning)+folded("商品名称及供货来源",[...productNames.values()].map(([sku,name])=>"<p><b>"+e(sku)+"</b> "+e(name)+"</p>").join("")+lotsInfo)+"</section>"}
/* @shoe-end */
