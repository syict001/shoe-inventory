"use strict";
function deliveryFields(info={}, {heading=true}={}){return'<div class="formline">'+(heading?"<h3>收货资料</h3>":"")+'<div class="fields">' +field("recipient","收货人","text",'value="'+e(info.recipient||"")+'" maxlength="120"')+phoneField("联系电话",info.phone)+'</div><label>收货地址<textarea name="delivery_address" maxlength="500" rows="2">'+e(info.delivery_address||"")+'</textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" style="width:18px;min-height:18px" name="save_default" checked>保存为客户常用地址</label></div>'}
function saleEntryContact(){
 // The entry builder creates the original fields synchronously after this returns.
 // Rearrange those exact nodes only; no input values, validation or handlers are replaced.
 queueMicrotask(()=>mountSaleCompactExtras(document.querySelector("form#entry.sale-entry")));
 // 不复制字段或给字段改名；选择客户仍由既有逻辑回填原有三个收货控件。
 return '<section class="sale-entry-contact" aria-labelledby="saleEntryContactTitle"><h3 id="saleEntryContactTitle">客户及收货信息</h3>'+
  partyPicker(false)+'<details class="sale-contact-details" open><summary><span>收货资料</span><small data-sale-contact-summary translate="no"></small></summary>'+deliveryFields({}, {heading:false})+"</details></section>";
}
function mountSaleCompactExtras(form){
 if(!form?.isConnected||form.querySelector(".sale-compact-footer"))return;
 const memo=form.elements.memo?.closest("label"),photo=form.querySelector(".entry-photo"),
  paid=form.elements.paid?.closest("label")?.parentElement,method=form.elements.payMethod?.closest("label"),
  total=form.querySelector("#total"),preview=form.querySelector("[data-entry-preview]"),payment=form.querySelector(".sale-payment");
 if(!memo||!photo||!paid||!method||!total||!preview||!payment)return;
 paid.classList.add("sale-paid-fields");method.classList.add("sale-method-field");
 const extra=document.createElement("details");extra.className="sale-entry-extras";
 const summary=document.createElement("summary");summary.textContent="更多信息";
 extra.append(summary,memo,photo);payment.after(extra);
 const add=form.querySelector(':scope > button[data-action="add"]');
 if(add){
  const actions=document.createElement("div");actions.className="sale-secondary-actions";extra.before(actions);actions.append(add,extra);
 }

 const footer=document.createElement("div");footer.className="sale-compact-footer";preview.before(footer);footer.append(total,preview);
 // The scroll region and footer are separate layout rows, never an overlay.
 // All controls stay inside the same original form (including the submitter).
 const content=document.createElement("div");content.className="sale-scroll-content";
 for(const child of [...form.children])if(child!==footer)content.append(child);
 form.prepend(content);
 form.classList.add("sale-docked");
 paintSaleKeyboardFooter();
}
function paintSaleKeyboardFooter(){
 const form=document.querySelector("form#entry.sale-entry"),vp=window.visualViewport;
 if(!form)return;
 const active=document.activeElement,editing=form.contains(active)&&active?.matches("input:not([type=file]),textarea");
 // Keyboard resize can transiently blur or replace the active input (Chromium
 // CI observed document.body as focus during the resize). The large unzoomed
 // visual-viewport reduction is the signal; keep the toolbar out until it recovers.
 const narrow=!!(vp&&vp.scale<1.1&&window.innerHeight-vp.height>120);
 form.classList.toggle("sale-keyboard-open",narrow);
 const height=Math.round(vp&&vp.scale<1.1?vp.height:window.innerHeight),value=height+"px";
 if(document.body.style.getPropertyValue("--sale-dock-height")!==value)document.body.style.setProperty("--sale-dock-height",value);
 if(narrow&&editing&&active) requestAnimationFrame(()=>{if(form.contains(active)&&document.activeElement===active)active.scrollIntoView({block:"nearest"});});
}
function paintSaleContactDisclosure(form,collapse=false){
 const details=form?.querySelector(".sale-contact-details");if(!details)return;
 const filled=["recipient","phone","delivery_address"].every(name=>String(form.elements[name]?.value||"").trim());
 const lang=document.documentElement.lang?.split("-")[0]||"zh";
 const messages={zh:["待填写","已填写"],en:["Not complete","Entered"],ja:["未入力あり","入力済み"]};
 details.querySelector("[data-sale-contact-summary]").textContent=(messages[lang]||messages.zh)[filled?1:0];
 if(collapse)details.open=!filled;
}
function prepareSaleSizeMatrix(row){
 if(row._saleMatrix)return row._saleMatrix;
 row.classList.add("sale-size-matrix-row");
 const qty=matrixField(row,"qty");
 qty.required=false;qty.disabled=true;qty.closest("label").hidden=true;
 matrixField(row,"variant_id").required=false;
 const price=matrixField(row,"price");
 row.querySelector("[data-sale-pair-price]").addEventListener("click",event=>{
  const button=event.target.closest("[data-pair-price-step]");
  if(!button||saving||price.disabled||price.validity.badInput)return;
  const next=stepPurchasePrice(price.value,Number(button.dataset.pairPriceStep));
  if(next===null||next===price.value)return;
  price.value=next;draftTouched=true;
  price.dispatchEvent(new Event("input",{bubbles:true}));
 });
 const details=document.createElement("details");details.className="sale-matrix-prices";
 details.innerHTML='<summary>个别尺码不同价格</summary><div data-matrix-overrides></div>';
 const cost=document.createElement("section");cost.className="sale-matrix-cost";
 cost.setAttribute("aria-label","预计进货成本和毛利");
 cost.innerHTML='<p data-matrix-cost-amount></p><p data-matrix-profit></p><p data-matrix-loss role="status" hidden></p>';
 // 成本和警示在售价下方可见，不藏到入库明细或历史价格里。
 const prices=document.createElement("section");
 prices.dataset.matrixPriceHistory="";prices.hidden=true;
 row.querySelector(".fields").after(prices,cost,details);
 const status=document.createElement("p");status.className="sale-matrix-error";status.setAttribute("role","alert");status.hidden=true;
 row.querySelector(".fields").before(status);
 const qtyError=document.createElement("p");
 qtyError.className="sale-matrix-error";qtyError.dataset.saleMatrixQtyError="";
 qtyError.setAttribute("role","status");qtyError.hidden=true;
 row.querySelector('[data-sale-chip-group="size"]').closest(".sale-chip-line").after(qtyError);
 const state={signature:null,values:new Map(),overrides:new Map(),picks:new Map(),projections:new Map(),sizes:new Map(),status,details,qtyError};
 row._saleMatrix=state;
 return state;
}
function syncSaleMatrixScope(row){
 const state=prepareSaleSizeMatrix(row),signature=JSON.stringify(matrixScope(row));
 if(state.signature!==signature){
  if(state.signature!==null&&state.values.size){
   state.details.open=false;
   state.status.hidden=false;
   state.status.textContent="商品选项已改变，请重新核对尺码和双数。";
  }
  state.signature=signature;state.values.clear();state.overrides.clear();state.picks.clear();state.projections.clear();
 }
 return state;
}
function paintInlineSaleQtyWheel(row,cell,input,state,size,canEdit){
 const limit=canEdit?Number(input.max):0, signature=state.signature,variant=state.picks.get(size)?.id;
 const max=Number.isSafeInteger(limit)&&limit>0?Math.min(limit,500000):0;
 const raw=Number(input.value)||0, picked=Math.max(0,Math.min(max,raw));
 const dial=cell.querySelector(".sale-inline-qty");
 const key=JSON.stringify([signature,variant,max]);
 let wheel=dial.firstElementChild;
 if(dial._saleWheelKey!==key||Number(wheel?.getAttribute("aria-valuenow"))!==picked){
  dial._saleWheelKey=key;
  wheel=document.createElement("div");
  wheel.className="box-qty-wheel";
  wheel.dataset.saleMatrixQty=size;
  wheel.tabIndex=max?0:-1;
  wheel.setAttribute("role","spinbutton");
  wheel.setAttribute("aria-valuemin","0");
  wheel.setAttribute("aria-valuemax",String(max));
  wheel.setAttribute("aria-disabled",String(!max));
  dial.replaceChildren(wheel);
  let ready=false;
  const setQuantity=n=>{
   if(!ready||!max||!wheel.isConnected||input.disabled||saving||screen!=="sale"||
    row._saleMatrix?.signature!==signature||row._saleMatrix?.picks.get(size)?.id!==variant||
    !Number.isSafeInteger(n)||n<0||n>Number(input.max))return;
   const value=n?String(n):"";
   if(input.value!==value){input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));}
  };
  boxSizeQuantityWheel(wheel,picked,setQuantity,max);
  ready=true;
  // If stock shrinks, explicitly tapping the highlighted cap can correct the old quantity.
  wheel.addEventListener("click",ev=>{
   if(Number(input.value)<=Number(input.max))return;
   const option=ev.target.closest("[data-wheel-value]");
   if(option)setQuantity(Number(option.dataset.wheelValue));
  });
 }
 wheel.setAttribute("aria-label",size+" "+interfaceLanguage.translate("码双数"));
 wheel.toggleAttribute("aria-invalid",input.hasAttribute("aria-invalid"));
}
function saleMatrixQuantityNotice(size,raw,available){
 const qty=Number(raw);
 if(!Number.isSafeInteger(qty)||qty<1)return size+" 码请输入整双数量";
 return qty>available?size+" 码最多 "+available+" 双，已填 "+qty+" 双":"";
}
function paintSaleMatrixSizes(row,sizes,enabled){
 const state=syncSaleMatrixScope(row),host=row.querySelector('[data-sale-chip-group="size"]');
 if(!host.classList.contains("sale-matrix-size-grid")){host.classList.add("sale-matrix-size-grid");host.replaceChildren();}
 host.closest(".sale-chip-line").classList.toggle("sale-matrix-all-out",enabled&&sizes.length>0&&sizes.every(v=>v.left===0));
 const used=new Set();
 for(const v of sizes){
  used.add(v.size);
  let cell=state.sizes.get(v.size);
  if(!cell){
   cell=document.createElement("div");
   cell.className="sale-matrix-cell";
   cell.innerHTML='<span class="sale-matrix-label"></span><small data-matrix-left></small><div class="box-size-dial sale-inline-qty"></div>';
   cell.querySelector(".sale-matrix-label").textContent=v.size;
   state.sizes.set(v.size,cell);host.append(cell);
  }
  const canEdit=enabled&&v.left>0&&!!v.id;
  cell.classList.toggle("sale-matrix-no-stock",!canEdit);
  cell.querySelector("[data-matrix-left]").textContent="余 "+v.left;
  if(v.id)state.picks.set(v.size,v);
  else state.picks.delete(v.size);
  // Keep the field in the same position for every size; zero stock cannot be entered.
  let input=cell.querySelector("input");
  if(!input){
   input=document.createElement("input");input.type="number";input.inputMode="none";input.readOnly=true;
   input.min="1";input.step="1";input.hidden=true;
   cell.append(input);
   input.addEventListener("input",()=>{
    if(input.disabled)return;
    if(input.value===""||input.value==="0"){state.values.delete(v.size);state.overrides.delete(v.size);}
    else state.values.set(v.size,input.value);
    input.toggleAttribute("aria-invalid",!!input.value&&input.value!=="0"&&!input.validity.valid);
    state.status.hidden=true;draftTouched=true;
   });
  }
  input.disabled=!canEdit;
  input.max=String(v.left);
  const entered=canEdit?(state.values.get(v.size)||""):"";
  if((input.disabled||document.activeElement!==input)&&input.value!==entered)input.value=entered;
  input.toggleAttribute("aria-invalid",!input.disabled&&!!input.value&&input.value!=="0"&&!input.validity.valid);
  paintInlineSaleQtyWheel(row,cell,input,state,v.size,canEdit);
 }
 for(const [key,cell] of state.sizes)if(!used.has(key)){cell.remove();state.sizes.delete(key);state.picks.delete(key);}
 const soldOut=[...state.values.keys()].filter(key=>!(state.picks.get(key)?.left>0));
 if(soldOut.length){state.status.hidden=false;state.status.textContent=soldOut.join("、")+" 码已无余量，请清除本行筛选后重新录入。";}
 const warnings=[...state.values].map(([size,raw])=>saleMatrixQuantityNotice(size,raw,state.picks.get(size)?.left||0)).filter(Boolean);
 const notice=warnings.join("；");
 if(state.qtyError.textContent!==notice)state.qtyError.textContent=notice;
 state.qtyError.hidden=!notice;
 paintSaleMatrixPrices(state);
}
function paintSaleMatrixPrices(state){
 const host=state.details.querySelector("[data-matrix-overrides]");
 state.details.hidden=!state.values.size;
 for(const child of [...host.children])if(!state.values.has(child.dataset.saleMatrixPrice))child.remove();
 for(const key of state.values.keys()){
  if([...host.children].some(c=>c.dataset.saleMatrixPrice===key))continue;
  const label=document.createElement("label");label.dataset.saleMatrixPrice=key;label.textContent=key+" 码单价";
  const input=document.createElement("input");input.type="number";input.inputMode="decimal";input.min="0";input.step=".01";input.placeholder="留空用共用单价";
  input.value=state.overrides.get(key)||"";
  input.addEventListener("input",()=>{
   if(input.value)state.overrides.set(key,input.value);else state.overrides.delete(key);
   state.status.hidden=true;draftTouched=true;
  });
  label.append(input);host.append(label);
 }
}
function saleMatrixRows(host,includeControls){
 const result=[];
 for(const row of host.children){
  const state=syncSaleMatrixScope(row);
  if(includeControls)result.push(row);
  const [model,supplier,color,grade]=matrixScope(row),base=matrixField(row,"price").value;
  if(!model||!color)continue;
  for(const [key,value] of state.values){
   const v=state.picks.get(key),n=Number(value);
   if(!v?.id||!Number.isSafeInteger(n)||n<1)continue;
   let item=state.projections.get(key);
   if(!item){
    const holder=document.createElement("div");
    holder.innerHTML=saleLine();item=holder.firstElementChild;
    item._saleMatrixOwner=row;
    state.projections.set(key,item);
   }
   matrixOption(matrixField(item,"sale_model"),model);
   matrixOption(matrixField(item,"supplier_id"),supplier);
   matrixOption(matrixField(item,"sale_color"),color);
   matrixOption(matrixField(item,"sale_size"),key);
   matrixOption(matrixField(item,"variant_id"),v.id);
   matrixOption(matrixField(item,"condition"),grade);
   matrixField(item,"qty").value=value;
   matrixField(item,"price").value=state.overrides.get(key)??base;
   result.push(item);
  }
 }
 return result;
}
function validateSaleMatrix(host,form){
 for(const [i,row] of [...host.children].entries()){
  const state=syncSaleMatrixScope(row),scope=matrixScope(row);
  let message="",focus=null;
  if(!scope[0]){message="先选择进货型号";focus=row.querySelector("[data-sku-picker]");}
  else if(!scope[2]){message="先选择颜色";focus=row.querySelector('[data-sale-option="sale_color"]:enabled');}
  else if(!state.values.size){message="至少填写一个有货尺码的双数";focus=row.querySelector(".sale-matrix-cell:not(.sale-matrix-no-stock) [data-sale-matrix-qty]");}
  for(const [key,raw] of state.values){
   if(message)break;
   const n=Number(raw),left=state.picks.get(key)?.left||0;
   if(!Number.isSafeInteger(n)||n<=0||n>left){message=key+" 码请输入 1 到 "+left+" 双内的整数";focus=state.sizes.get(key)?.querySelector("[data-sale-matrix-qty]");}
   const override=state.details.querySelector('[data-sale-matrix-price="'+CSS.escape(key)+'"] input');
   if(!message&&override&&!override.validity.valid){message=key+" 码单价不正确";state.details.open=true;focus=override;}
  }
  if(!message)continue;
  const note=form.querySelector("#entryStatus"),full="第 "+(i+1)+" 项："+message;
  note.hidden=false;note.textContent=full;state.status.hidden=false;state.status.textContent=full;
  (focus||state.status).scrollIntoView({block:"nearest"});return false;
 }
 return true;
}
function saleMatrixCostCents(value){
 if(value===null||value===undefined||String(value).trim()==="")return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;
}
function summarizeSaleMatrixCost(rows){
 let qty=0,allocated=0,known=0,below=0,cost=0,revenue=0,allPriced=true,min=Infinity,max=-Infinity;
 for(const row of rows){
  qty+=row.qty;
  const salePrice=saleMatrixCostCents(row.price);
  if(salePrice===null)allPriced=false;
  else revenue+=salePrice*row.qty;
  for(const lot of row.allocations){
   allocated+=lot.qty;
   const unit=saleMatrixCostCents(lot.cost);
   if(unit===null)continue;
   known+=lot.qty;cost+=unit*lot.qty;
   min=Math.min(min,unit);max=Math.max(max,unit);
   if(salePrice!==null&&salePrice<unit)below+=lot.qty;
  }
 }
 return {qty,allocated,known,below,cost,revenue,allPriced,min,max};
}
function saleMatrixYuan(amount){return (amount/100).toFixed(2).replace(/\.?0+$/,"");}
function saleMatrixMultipleLabel(revenue,cost){
 if(cost===0)return "成本为 0，不计算售价倍数";
 const ratio=revenue/cost;
 if(ratio>0&&ratio<0.01)return "售价不到成本的 0.01 倍";
 const rounded=Number(ratio.toFixed(2));
 return "售价"+(rounded===ratio?"为":"约为")+"成本的 "+rounded+" 倍";
}
function matrixCustomerPriceOrders(data,name){
 const customer=data.customers.find(c=>c.name===name&&!c.inactive_at);
 const results=new Map();
 if(!customer)return results;
 const sales=new Map(data.sales.map((order,index)=>[order.id,{order,index}]).filter(([,x])=>x.order.customer_id===customer.id&&x.order.status!=="已取消"));
 const variants=new Map(data.variants.map(v=>[v.id,v]));
 for(const line of data.sale_lines){
  const entry=sales.get(line.sale_id),variant=variants.get(line.variant_id),price=saleMatrixCostCents(line.unit_price);
  if(!entry||!variant||price===null)continue;
  if(!results.has(variant.product_id))results.set(variant.product_id,new Map());
  const orders=results.get(variant.product_id);
  if(!orders.has(line.sale_id))orders.set(line.sale_id,{...entry,prices:new Map()});
  const color=variant.color||"",condition=line.condition||"",key=JSON.stringify([price,color,condition]);
  orders.get(line.sale_id).prices.set(key,{price,color,condition});
 }
 const time=order=>{const value=Date.parse(order.created_at);return Number.isFinite(value)?value:-Infinity};
 for(const [id,orders] of results)results.set(id,[...orders.values()].sort((a,b)=>time(b.order)-time(a.order)||b.index-a.index));
 return results;
}
function paintMatrixCustomerPrices(lines){
 const name=String(lines.closest("form")?.elements.party?.value||"").trim();
 let cache=lines._matrixPriceHistory;
 if(!cache||cache.data!==d||cache.name!==name)lines._matrixPriceHistory=cache={data:d,name,index:matrixCustomerPriceOrders(d,name)};
 for(const row of lines.children){
  const host=row.querySelector("[data-matrix-price-history]");
  if(!host)continue;
  const model=matrixField(row,"sale_model").value, entries=cache.index.get(model);
  if(host._pricedCache===cache&&host._pricedModel===model)continue;
  host._pricedCache=cache;host._pricedModel=model;
  host.hidden=!entries?.length;
  const title=interfaceLanguage.translate("已售单价记录");
  const latest=entries?.[0]?[...entries[0].prices.values()].map(x=>fmt(x.price/100)+"/"+interfaceLanguage.translate("双")).join(" · "):"";
  host.innerHTML=entries?.length?'<details class="sale-matrix-history"><summary><span>'+e(title)+'</span><small>'+e(latest)+'</small></summary><ul>'+entries.map(({order,prices})=>{
   const when=Number.isFinite(Date.parse(order.created_at))?beijingDateKey(order.created_at):"";
   const detail=[...prices.values()].map(x=>{
    const tags=[x.color,x.condition?interfaceLanguage.translate(x.condition):""].filter(Boolean);
    return fmt(x.price/100)+"/"+interfaceLanguage.translate("双")+(tags.length?"（"+tags.join(" · ")+"）":"");
   });
   return '<li><span>'+e([when,orderNumber(order)].filter(Boolean).join(" · "))+'</span>：'+e(detail.join("；"))+'</li>';
  }).join("")+'</ul></details>':"";
 }
}
function paintSaleMatrixCosts(lines,stockRows){
 paintMatrixCustomerPrices(lines);
 const byRow=new Map();
 for(const item of stockRows){
  if(!item._saleMatrixOwner||!item._saleMatrixCost)continue;
  const list=byRow.get(item._saleMatrixOwner)||[];
  list.push(item._saleMatrixCost);byRow.set(item._saleMatrixOwner,list);
 }
 const range=(low,high)=>saleMatrixYuan(low)+(high===low?"":"～"+saleMatrixYuan(high))+" 元/双";
 for(const row of lines.children){
  const block=row.querySelector(".sale-matrix-cost");
  if(!block)continue;
  const amount=block.querySelector("[data-matrix-cost-amount]"),profit=block.querySelector("[data-matrix-profit]"),warn=block.querySelector("[data-matrix-loss]");
  const projected=summarizeSaleMatrixCost(byRow.get(row)||[]);
  const shown=!!matrixField(row,"sale_model").value;
  block.hidden=!shown;
  let costText="",profitText="",warning="";
  if(shown&&!projected.qty){
   const options=(row._saleMatrixCostOptions||[]).map(saleMatrixCostCents),actual=options.filter(x=>x!==null);
   if(actual.length)costText="在库批次进货价："+range(Math.min(...actual),Math.max(...actual))+(actual.length!==options.length?"（部分成本待核）":"");
   else if(options.length)costText="在库批次成本待核";
   profitText="填双数和销售单价后显示预计毛利";
  }else if(shown){
   const {qty,allocated,known,below,min,max,cost,revenue,allPriced}=projected;
   if(allocated<qty)costText="库存不足，预计成本未算全";
   else if(known<qty)costText="有 "+(qty-known)+" 双的进货成本待核";
   else{
    costText="批次进货价："+range(min,max)+" · 本项成本 "+saleMatrixYuan(cost)+" 元";
    if(allPriced){
     const margin=revenue-cost;
     profitText=margin===0?"预计持平":margin<0?"预计赔 "+saleMatrixYuan(-margin)+" 元":"预计赚 "+saleMatrixYuan(margin)+" 元";
     profitText+=" · "+saleMatrixMultipleLabel(revenue,cost);
    }else profitText="填销售单价后显示预计毛利";
   }
   if(below)warning="售价低于进货价：涉及 "+below+" 双";
  }
  for(const [el,value] of [[amount,costText],[profit,profitText],[warn,warning]]){
   if(el.textContent!==value)el.textContent=value;
   el.hidden=!value;
  }
  block.toggleAttribute("data-loss",projected.allocated===projected.qty&&projected.known===projected.qty&&projected.allPriced&&projected.revenue<projected.cost);
 }
}
function saleSupplierShortcut(id){
 if(!id)return true;
 // Read existing suppliers from the current ledger. Initial positions are by creation order, never fixed names.
 const eligible=(d?.suppliers||[]).filter(p=>p.id);
 const ordered=eligible.slice().sort((a,b)=>String(a.created_at||"").localeCompare(String(b.created_at||""))||String(a.id).localeCompare(String(b.id)));
 return ordered.slice(0,5).some(p=>p.id===id&&!p.inactive_at);
}
function saleOtherSupplierOption(option,names){
 // 继承原库存逻辑的 disabled；未知供应商和「全部」不进入候选。
 return !!option.value&&!option.disabled&&names.has(option.value)&&!saleSupplierShortcut(option.value,names.get(option.value));
}
function saleOtherSupplierMarkup(select,names){
 // 快捷和滚轮都读取同一原控件，快捷选中时也不能只留两个字的缩写。
 const selected=names.get(select.value)||"";
 const prompt=interfaceLanguage.translate("其他供应商");
 const label=selected?prompt+"；已选："+selected:prompt;
 // 共享条带负责显示所选完整名称，其他入口只负责原搜索。
 return '<button type="button" class="secondary sale-other-supplier supplier-picker-other" data-sale-other-supplier aria-haspopup="dialog" aria-label="'+
  e(label)+'">'+e("其他")+'<span aria-hidden="true"> ▾</span></button>';
}
function bindSaleOtherSupplier(form){
 // 事件委托覆盖后续添加的商品行，不增建任何会被开单读取的字段。
 form.addEventListener("click",event=>{
  const trigger=event.target.closest("[data-sale-other-supplier]");
  if(!trigger||dlg.open)return;
  const row=trigger.closest(".formline"),select=row?.querySelector("[name=supplier_id]");
  if(!select)return;
  // 复用原滚轮和原选择框，确认时沿用原 change 事件与库存校验。
  const names=new Map(d.suppliers.map(item=>[item.id,item.name]));
  openShoeSelect(select,{
   title:interfaceLanguage.translate("其他供应商"),search:true,trigger,
   valid:option=>saleOtherSupplierOption(option,names),
   label:option=>names.get(option.value)||option.label,
   onClose:()=>{
    // 选中后原按钮区可能重绘；恢复至这行的新按钮。
    if(row.isConnected)requestAnimationFrame(()=>row.querySelector("[data-sale-other-supplier]")?.focus({preventScroll:true}));
   }
  });
 });
}
function customerRegionEditor(c){
 const r=customerRegion(c);
 return '<div class="customer-region-edit">'+customerRegionKeys.map(k=>field(k,customerRegionLabels[k],"text",'maxlength="40" value="'+e(r[k])+'"')).join("")+'</div>';
}
function wireCustomerRegionFilters(box,rows,onChange){
 const selected={};
 const draw=()=>{
  box.innerHTML=customerRegionKeys.map((k,i)=>{
   const options=i&&!selected[customerRegionKeys[i-1]]?[]:customerRegionOptions(rows,k,selected);
   return options.length?'<details><summary>'+customerRegionLabels[k]+'：'+e(selected[k]||interfaceLanguage.translate("全部"))+'</summary><div class="customer-region-choices">'+["",...options].map(value=>'<button type="button" class="secondary" data-region-key="'+k+'" data-region-value="'+e(value)+'" aria-pressed="'+String((selected[k]||"")===value)+'">'+e(value||interfaceLanguage.translate("全部"))+'</button>').join("")+'</div></details>':'';
  }).join("");
 };
 box.onclick=ev=>{
  const b=ev.target.closest("button[data-region-key]");if(!b)return;
  const {regionKey:k,regionValue:value}=b.dataset,index=customerRegionKeys.indexOf(k);if(index<0)return;
  if((selected[k]||"")!==value){selected[k]=value;for(const after of customerRegionKeys.slice(index+1))delete selected[after]}
  draw();onChange();box.querySelectorAll("summary")[index]?.focus();
 };
 draw();
 return selected;
}
function customerWechatFields(c){
 return '<div class="fields customer-wechat-fields">'+field("wechat_id","微信号","text",'maxlength="64" autocapitalize="none" spellcheck="false" autocomplete="off" value="'+e(c.wechat_id||"")+'"')+field("wechat_nickname","微信昵称","text",'maxlength="64" autocomplete="off" value="'+e(c.wechat_nickname||"")+'"')+'</div>'+(mode==="demo"?'<p class="meta">测试版是公开共享的，请勿填写真实微信号或昵称。</p>':"");
}
function customerWechatDisplay(c){
 const id=String(c.wechat_id||"").trim(),nickname=String(c.wechat_nickname||"").trim();
 return (nickname?'<small>微信昵称：<span translate="no">'+e(nickname)+'</span></small>':"")+(id?'<div class="customer-wechat-id"><small>微信号：<span translate="no">'+e(id)+'</span></small><button type="button" class="secondary" data-copy-customer-wechat="'+e(c.id)+'">复制微信号</button><span class="meta" data-copy-wechat-status role="status" hidden></span><input readonly data-copy-wechat-fallback aria-label="微信号" value="'+e(id)+'" hidden></div>':"");
}
async function copyCustomerWechat(button){
 const id=String(d.customers.find(c=>c.id===button.dataset.copyCustomerWechat)?.wechat_id||"").trim();
 const box=button.closest(".customer-wechat-id"),note=box.querySelector("[data-copy-wechat-status]"),fallback=box.querySelector("[data-copy-wechat-fallback]");
 if(!id||button.disabled)return;
 button.disabled=true;
 const report=text=>{note.textContent=interfaceLanguage.translate(text);note.hidden=false;};
 try{
  if(typeof navigator.clipboard?.writeText!=="function")throw Error("clipboard unavailable");
  await navigator.clipboard.writeText(id);
  fallback.hidden=true;report("微信号已复制");
 }catch(err){
  if(!box.isConnected)return;
  fallback.value=id;fallback.hidden=false;fallback.focus({preventScroll:true});fallback.select();
  let copied=false;try{copied=typeof document.execCommand==="function"&&document.execCommand("copy")}catch(_){}
  if(copied){fallback.hidden=true;report("微信号已复制");}
  else report("已选中微信号，请用手机的复制菜单。");
 }finally{button.disabled=false;}
}
function buildCustomerRatings(data){
 const shipped=new Map(data.sales.filter(s=>s.status==="已发货").map(s=>[s.id,{customer:s.customer_id,pairs:0,total:0}]));
 const received=new Set(data.returns.filter(r=>r.status==="已收货").map(r=>r.id));
 const shipmentLines=new Map(data.shipment_lines.map(l=>[l.id,l.sale_line_id])),returnedPairs=new Map();
 for(const line of data.return_lines){
  if(!received.has(line.return_id))continue;
  const saleLine=shipmentLines.get(line.shipment_line_id);
  if(saleLine)returnedPairs.set(saleLine,(returnedPairs.get(saleLine)||0)+Number(line.qty||0));
 }
 for(const line of data.sale_lines){
  const order=shipped.get(line.sale_id);if(!order)continue;
  const pairs=Math.max(0,Number(line.qty)-Math.max(0,returnedPairs.get(line.id)||0));
  order.pairs+=pairs;order.total+=pairs*cents(line.unit_price);
 }
 const ratings=new Map();
 for(const o of shipped.values()){
  if(!(o.pairs>0))continue;
  const r=ratings.get(o.customer)||{count:0,total:0,stars:0};
  r.count++;r.total+=o.total;ratings.set(o.customer,r);
 }
 for(const r of ratings.values()){
  const countScore=customerStarOrderSteps.filter(v=>r.count>=v).length;
  const amountScore=customerStarAmountSteps.filter(v=>r.total>=v).length;
  r.stars=1+Math.floor((countScore+amountScore)/2);
 }
 return ratings;
}
function customerRatingBadge(r){
 const tr=key=>interfaceLanguage.translate(key);
 if(!r||!r.stars)return '<small class="customer-rating-empty">'+e(tr("暂无成交"))+'</small>';
 const title=tr("客户星级：{n} / 5").replace("{n}",String(r.stars));
 const meta=tr("成交 {n} 单 · 净额 {amount}").replace("{n}",String(r.count)).replace("{amount}",fmt(yuan(r.total)));
 return '<small class="customer-rating-stars" role="img" aria-label="'+e(title)+'" title="'+e(title)+'"><span aria-hidden="true">'+"★".repeat(r.stars)+'</span><span aria-hidden="true" class="customer-rating-unfilled">'+"☆".repeat(5-r.stars)+'</span></small><small class="customer-rating-meta">'+e(meta)+'</small>';
}
function customerRatingHelp(){
 return '<details class="customer-rating-help"><summary>星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}
function supplierRowActions(supplier,used){
 const action=supplier.inactive_at?"restore":used?"disable":"";
 return (action?btn(action==="restore"?"恢复使用":"停用","supplier-state:"+action+":"+supplier.id):"")
  +btn("删除","supplier-state:delete:"+supplier.id,used?"secondary":"danger");
}
function orderedSuppliers(rows){
 const rank=s=>Number.isSafeInteger(s.display_order)&&s.display_order>=0?s.display_order:Number.MAX_SAFE_INTEGER;
 return rows.slice().sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,"zh-CN"));
}
function saveSupplierOrder(data,ids){
 const rows=new Map(data.suppliers.map(s=>[String(s.id),s]));
 if(ids.length!==rows.size||new Set(ids).size!==rows.size||ids.some(id=>!rows.has(id)))throw Error("供货商名单已更新，请关闭后重新排序。");
 ids.forEach((id,i)=>{rows.get(id).display_order=i;});
}
function showSupplierOrder(){
 const rows=orderedSuppliers(d.suppliers),ids=rows.map(s=>String(s.id));
 if(ids.length<2){appAlert("至少需要两家供货商才能排序。");return}
 dlg.innerHTML='<div class="row"><h2>供货商排序</h2>'+btn("关闭","close")+'</div><p>拖动左侧把手，或点上下箭头。保存后，进货和销售会同步更新。</p><div class="supplier-order-list" data-supplier-order-list></div><p class="meta" data-supplier-order-status role="status"></p><button type="button" data-supplier-order-save>保存顺序</button>';
 const list=dlg.querySelector("[data-supplier-order-list]"),status=dlg.querySelector("[data-supplier-order-status]"),save=dlg.querySelector("[data-supplier-order-save]"),close=dlg.querySelector('[data-action="close"]');
 list.innerHTML=rows.map(s=>'<div class="supplier-order-row" data-sort-id="'+e(s.id)+'"><span class="supplier-sort-grip" data-sort-grip aria-hidden="true">⠿</span><span>'+e(s.name)+(s.inactive_at?'（已停用）':'')+'</span><button type="button" class="secondary" data-sort-step="-1" aria-label="上移">↑</button><button type="button" class="secondary" data-sort-step="1" aria-label="下移">↓</button></div>').join("");
 function boundaries(){[...list.children].forEach((row,i)=>{row.querySelector('[data-sort-step="-1"]').disabled=i===0;row.querySelector('[data-sort-step="1"]').disabled=i===ids.length-1;});}
 let drag=null;
 list.onclick=ev=>{
  const button=ev.target.closest("[data-sort-step]");if(!button||save.disabled)return;
  const row=button.closest("[data-sort-id]"),adjacent=Number(button.dataset.sortStep)<0?row.previousElementSibling:row.nextElementSibling;
  if(!adjacent)return;
  if(adjacent===row.previousElementSibling)list.insertBefore(row,adjacent);else list.insertBefore(adjacent,row);
  boundaries();(button.disabled?row.querySelector("button:not([disabled])"):button)?.focus();
 };
 list.onpointerdown=ev=>{
  if(save.disabled||drag||ev.button!==0||!ev.target.closest("[data-sort-grip]"))return;
  ev.preventDefault();drag={row:ev.target.closest("[data-sort-id]"),id:ev.pointerId,y:ev.clientY};
  list.setPointerCapture(ev.pointerId);drag.row.classList.add("sorting");
 };
 list.onpointermove=ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  drag.y=ev.clientY;
  const hover=document.elementFromPoint(ev.clientX,ev.clientY)?.closest("[data-sort-id]");
  if(!hover||hover===drag.row||hover.parentNode!==list)return;
  const rect=hover.getBoundingClientRect();
  list.insertBefore(drag.row,ev.clientY<rect.top+rect.height/2?hover:hover.nextElementSibling);
 };
 const timer=setInterval(()=>{
  if(!dlg.open||!list.isConnected){clearInterval(timer);return}
  if(!drag)return;
  const rect=list.getBoundingClientRect();
  if(drag.y<rect.top+22)list.scrollTop-=10;else if(drag.y>rect.bottom-22)list.scrollTop+=10;
 },35);
 list.onpointerup=list.onpointercancel=list.onlostpointercapture=ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  drag.row.classList.remove("sorting");drag=null;boundaries();
 };
 save.onclick=async()=>{
  if(drag||save.disabled)return;
  const next=[...list.children].map(row=>row.dataset.sortId);
  if(next.every((id,i)=>id===ids[i])){dlg.close();return}
  save.disabled=close.disabled=true;
  try{
   status.textContent="正在保存…";
   if(await act(()=>saveSupplierOrder(d,next),m=>{status.textContent=m;},null,false)){dlg.close();render();}
  }catch(err){status.textContent=err.message;}finally{save.disabled=close.disabled=false;}
 };
 boundaries();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function partiesPage(table){
 const customer=table==="customers",label2=customer?"客户":"供货商",ratings=customer?buildCustomerRatings(d):null;
 root.innerHTML=head(label2+"管理",(customer?"":'<button type="button" class="secondary" data-open-supplier-order>排序</button>')+btn("新增"+label2,"partynew:"+table,""))+'<div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers",customer?"":"secondary")+btn("供货商管理","suppliers",customer?"secondary":"")+'</div><div class="panel record-filters"><label>搜索'+label2+'<input id="partySearch" placeholder="'+(customer?"名称、联系人、电话、地址或微信":"名称、联系人、电话或地址")+'"></label>'+'<label>状态<select id="'+(customer?"customerListFilter":"supplierListFilter")+'"><option value="all">全部</option><option value="active">正常</option><option value="inactive">已停用</option></select></label>'+(customer?'<div id="customerRegionFilters" class="customer-region-filters"></div>':'')+'</div><div id="partyList"></div>';
 if(!customer)root.querySelector("[data-open-supplier-order]").onclick=showSupplierOrder;
 if(customer)root.querySelector(".record-filters").insertAdjacentHTML("beforeend",customerRatingHelp());
 const search=document.getElementById("partySearch"),state=document.getElementById(customer?"customerListFilter":"supplierListFilter"),list=document.getElementById("partyList");
 if(state)state.value=customer?customerListFilter:supplierListFilter;
 let page=partyPageState[table]||0;const pageSize=50;
 const regionSelection=customer?wireCustomerRegionFilters(document.getElementById("customerRegionFilters"),d.customers,()=>{page=0;draw()}):{};
 const draw=()=>{
  const key=search.value.trim().toLowerCase(),phoneKey=key.replace(/[\s()+\-]/g,""),byPhone=/^[0-9]{2,}$/.test(phoneKey),linked=customer?new Set(d.sales.map(o=>o.customer_id)):supplierReferences(d),listFilter=customer?customerListFilter:supplierListFilter;
  const rows=(customer?d[table]:orderedSuppliers(d[table])).filter(c=>(!customer||customerRegionMatches(c,regionSelection))&&(listFilter==="all"||(listFilter==="inactive"?!!c.inactive_at:!c.inactive_at))&&([c.name,c.contact,c.phone,c.recipient,c.delivery_address,c.address,c.notes,...(customer?[c.wechat_id,c.wechat_nickname]:[])].join(" ").toLowerCase().includes(key)||(customer&&byPhone&&(c.phone||"").replace(/[^0-9]/g,"").includes(phoneKey))));
  if(customer)rows.sort((a,b)=>(ratings.get(b.id)?.stars||0)-(ratings.get(a.id)?.stars||0)||a.name.localeCompare(b.name,"zh-CN"));
  const ordered=businessListSorted(table,rows,{name:c=>c.name,contact:c=>c.contact||c.recipient||c.phone,address:c=>customer?c.delivery_address:c.address}),pageCount=Math.max(1,Math.ceil(ordered.length/pageSize));page=Math.min(page,pageCount-1);partyPageState[table]=page;
 const visible=ordered.slice(page*pageSize,(page+1)*pageSize),pager=pageCount>1?'<div class="row" style="justify-content:space-between;gap:6px;margin:8px 0"><button type="button" class="secondary" data-party-page="prev" '+(page===0?"disabled":"")+'>上一页</button><span class="meta">第 '+(page+1)+' / '+pageCount+' 页</span><button type="button" class="secondary" data-party-page="next" '+(page+1>=pageCount?"disabled":"")+'>下一页</button></div>':"";
  list.innerHTML='<div class="record-count">共 '+rows.length+" 条</div>"+pager+(rows.length?'<div class="record-list"><table><thead><tr>'+businessListHead(table,"name","名称")+businessListHead(table,"contact","联系人/电话")+businessListHead(table,"address","地址")+'<th>操作</th></tr></thead><tbody>'+visible.map(c=>{
   const used=linked?.has(c.id),action=c.inactive_at?"restore":used?"disable":"delete",actionLabel=action==="restore"?"恢复使用":action==="disable"?"停用":"删除";
   const actions=customer?btn(actionLabel,"customer-state:"+action+":"+c.id,action==="delete"?"danger":"secondary"):supplierRowActions(c,used);
   return '<tr><td><b>'+e(c.name)+'</b>'+(c.inactive_at?'<small>已停用</small>':'')+(customer?customerRatingBadge(ratings.get(c.id)):"")+'</td><td>'+e(c.contact||c.recipient||"—")+'<small>'+phoneDialDisplay(c.phone)+'</small>'+(customer?customerWechatDisplay(c):"")+'</td><td>'+e((customer?c.delivery_address:c.address)||"未填写")+'</td><td>'+(customer?btn("交易记录","customer-transactions:"+c.id):"")+btn("编辑","partyedit:"+table+":"+c.id)+actions+'</td></tr>';
  }).join("")+'</tbody></table></div>'+pager:'<div class="empty">暂无匹配资料</div>');
 wireBusinessListSort(list,table,()=>{page=0;draw()}); // 客户、供货商各自记住所选列。
 };
 if(customer)list.addEventListener("click",ev=>{const button=ev.target.closest("[data-copy-customer-wechat]");if(button)copyCustomerWechat(button);});
 list.addEventListener("click",ev=>{const button=ev.target.closest("[data-party-page]");if(!button||button.disabled)return;ev.stopPropagation();page=Math.max(0,page+(button.dataset.partyPage==="next"?1:-1));draw();});
 search.oninput=()=>{page=0;draw()};if(state)state.onchange=()=>{if(customer)customerListFilter=state.value;else supplierListFilter=state.value;page=0;draw()};draw();
}
function customerStateDialog(action,id){
 if(saving||!["delete","disable","restore"].includes(action))return;
 const customer=get(d,"customers",id),label2=action==="delete"?"删除":action==="disable"?"停用":"恢复使用";
 const pending=action==="disable"&&d.sales.some(s=>s.customer_id===id&&s.status==="待发货");
 const warning=action==="delete"?"此客户没有销售单。删除后，这条客户资料不能恢复。":action==="disable"?(pending?"这个客户还有未发货订单，请先发货或取消该订单，再停用客户。":"停用后不能再为这个客户开新单。历史销售、发货、退货和对账仍可查看。"):"恢复后，可以再次为这个客户开单。";
 dlg.innerHTML='<div class="row"><h2>'+label2+'客户</h2>'+btn("关闭","close")+'</div><p><strong>'+e(customer.name)+'</strong></p><p>'+e(warning)+'</p>'+(pending?'':('<button type="button" data-customer-confirm class="'+(action==="delete"?"danger":"")+'">'+label2+'</button>'))+'<p role="status" class="meta" data-customer-status hidden></p>';
 const button=dlg.querySelector("[data-customer-confirm]"),message=dlg.querySelector("[data-customer-status]");
 if(button)button.onclick=async()=>{if(saving||button.disabled)return;const close=dlg.querySelector('[data-action="close"]'),report=m=>{message.hidden=false;message.textContent=m};button.disabled=close.disabled=true;report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(err){}if(!button.isConnected||!dlg.open)return;if(await act(()=>customerStateChange(d,id,action),report))dlg.close()}catch(err){report(err.message)}finally{button.disabled=close.disabled=false}};
 dlg.open||dlg.showModal();
}
function supplierStateDialog(action,id){
 if(saving||!["delete","disable","restore"].includes(action))return;
 const supplier=get(d,"suppliers",id),blocked=action==="delete"&&supplierReferences(d).has(id);
 const title=action==="delete"?"删除供货商":action==="disable"?"停用供货商":"恢复供货商";
 const buttonText=action==="delete"?"删除":action==="disable"?"停用":"恢复使用";
 const warning=action==="delete"?(blocked?"这家供货商已有采购单，不能删除。请使用「停用」保留历史单据。":"此供货商没有历史采购单。删除后，这条资料不能恢复。"):action==="disable"?"停用后不能再向此供货商新开采购单。已有库存可照常销售，历史单据和对账记录仍可查看。":"恢复后，进货时可以再次选择这个供货商。";
 dlg.innerHTML='<div class="row"><h2>'+title+'</h2>'+btn("关闭","close")+'</div><p><strong>'+e(supplier.name)+'</strong></p><p>'+e(warning)+'</p>'+(blocked?'':('<button type="button" data-supplier-confirm class="'+(action==="delete"?"danger":"")+'">'+buttonText+'</button>'))+'<p role="status" class="meta" data-supplier-status hidden></p>';
 const button=dlg.querySelector("[data-supplier-confirm]"),message=dlg.querySelector("[data-supplier-status]");
 if(button)button.onclick=async()=>{if(saving||button.disabled)return;const close=dlg.querySelector('[data-action="close"]'),report=m=>{message.hidden=false;message.textContent=m};button.disabled=close.disabled=true;report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(err){}if(!button.isConnected||!dlg.open)return;if(await act(()=>supplierStateChange(d,id,action),report))dlg.close()}catch(err){report(err.message)}finally{button.disabled=close.disabled=false}};
 dlg.open||dlg.showModal();
}
function partyEditor(table,id){const c=id?get(d,table,id):{},customer=table==="customers",label2=customer?"客户":"供货商";dlg.innerHTML='<div class="row"><h2>'+(id?"编辑":"新增")+label2+"</h2>"+btn("关闭","close")+'</div><form id="partyForm">'+field("name",label2+"名称","text",'required maxlength="120" value="'+e(c.name||"")+'"')+field("contact","联系人","text",'maxlength="120" value="'+e(c.contact||"")+'"')+(customer?field("recipient","收货人","text",'maxlength="120" value="'+e(c.recipient||"")+'"'):"")+phoneField("电话",c.phone)+(customer?customerWechatFields(c)+customerRegionEditor(c):"")+'<label>地址<textarea name="'+(customer?"delivery_address":"address")+'" maxlength="500" rows="3">'+e((customer?c.delivery_address:c.address)||"")+'</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">'+e(c.notes||"")+'</textarea></label><button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),message=f.querySelector("[data-save-status]"),close=dlg.querySelector('[data-action="close"]'),report=value=>{message.hidden=!1,message.textContent=value};f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const v={};for(const key of["name","contact","recipient","phone","address","delivery_address","notes",...customerRegionKeys,...customerWechatKeys]){const input=f.elements.namedItem(key);input&&(v[key]=input.value)}button.disabled=!0,close.disabled=!0,button.textContent="保存中…",report("正在保存到数据库…");try{await act(()=>saveParty(d,table,id,v),report)&&(dlg.close(),document.getElementById("cloudStatus").textContent=label2+"已保存到数据库")}catch(err){report("保存状态未确认，请先核对列表再试。")}finally{button.disabled=!1,close.disabled=!1,button.textContent="保存"}},dlg.open||dlg.showModal()}
function confirmWarehouseSent(data,id){return atomic(data,x=>{const sale=get(x,"sales",id);check(sale.status==="待发货"&&sale.warehouse_notified_at,"订单已发货、取消或未加入队列");if(sale.wechat_sent_at)return id;const recordedAt=stamp(),events=x.notification_outbox.filter(n=>n.sale_id===id&&n.event_type==="warehouse_request");for(const n of events){if(n.status==="pending"){n.status="sent_manual";n.sent_at=recordedAt;n.delivery_method="manual_wechat_confirmation"}}sale.wechat_sent_at=recordedAt;return id})}
function warehousePickingAmountEnabled(data){
 const shop=data?.shops?.[0]; // 与已存在的店铺设置选取方式一致。
 if(mode!=="demo"||!shop)return false; // 库房、未登录和临时预览一律不读金额，正式入口不变。
 if(!Object.prototype.hasOwnProperty.call(shop,"warehouse_picking_amounts"))return true; // 现有店铺未配置时按店主确认的默认值。
 return shop.warehouse_picking_amounts===true; // 显式关闭或异常值保持脱敏。
}
function warehousePickingMoneyRows(data,id,enabled){
 if(!enabled||!warehousePickingAmountEnabled(data))return [["销售金额","***"],["累计实收","***"],["大写","***"]]; // 分享数据本身不含真实金额。
 let total="待核对",actual="未登记",words="—"; // 缺数据时不把未登记误印为零元。
 try{
  const slip=receiptData(data,"sale",id); // 与销售热敏单使用同一份原单。
  const lines=slip?.lines; // 明细异常时不生成错误的销售合计。
  if(lines?.length&&lines.every(item=>Number.isSafeInteger(item.qty)&&item.qty>0&&item.price!=null&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price)))){
   const gross=lines.reduce((sum,item)=>sum+item.qty*cents(item.price),0); // 先用整数分计算。
   if(Number.isSafeInteger(gross))total=(gross/100).toFixed(2)+" 元"; // 合计值精确到分。
  }
  const paid=salesThermalReceived(data,id); // 沿用已入账、未冲销、非退款的累计实收。
  if(Number.isSafeInteger(paid)){
   actual=(paid/100).toFixed(2)+" 元"; // 实收与销售合计是独立的数据。
   words=salesThermalMoneyWords(paid)||"—"; // 大写只从实际收款生成。
  }else if(paid!==null)actual="待核对"; // 异常流水不印凭证金额。
 }catch(err){actual="待核对";} // 历史原单异常仍能输出配货内容。
 return [["销售金额",total],["累计实收",actual],["大写",words]]; // 不输出单价、成本或毛利。
}
function openWarehousePickingAmountSettings(goBack){
 if(mode!=="demo"||saving||!d?.shops?.[0])return; // 库房即使直接调用也进不了设置。
 dlg.oncancel=event=>{if(event.target!==dlg)return;if(typeof goBack==="function"){event.preventDefault();if(!saving)goBack();}};
 const shop=d.shops[0],baseline=shop.warehouse_picking_amounts; // 检查保存前是否收到新的设置。
 dlg.innerHTML='<div class="ios-management"><div class="ios-settings-head"><h2>微信配货单设置</h2>'+(typeof goBack==="function"?'<button id="closePickingSettings" type="button" class="secondary">关闭（返回账票管理）</button>':btn("关闭","close"))+'</div><div class="ios-settings-card"><label class="ios-settings-row">'+managementIcon("money")+'<span class="ios-settings-label">显示实际金额</span><input type="checkbox" role="switch" class="ios-money-toggle" id="warehousePickingAmountsEnabled"'+(warehousePickingAmountEnabled(d)?" checked":"")+'></label></div><p class="notice">开启后，新生成的微信配货图片和复制文字会显示销售金额、累计实收及大写，收到转发的人都能看到。关闭后，这三项均显示 ***。库房账号的系统权限不变。</p><div class="actions"><button type="button" id="saveWarehousePickingAmounts">保存设置</button></div><p id="warehousePickingAmountsStatus" role="status" hidden></p></div>'; // 把信息披露范围在保存前说清。
 const close=dlg.querySelector("#closePickingSettings");if(close)close.onclick=()=>{if(!saving)goBack();};
 const toggle=dlg.querySelector("#warehousePickingAmountsEnabled"),save=dlg.querySelector("#saveWarehousePickingAmounts"),status=dlg.querySelector("#warehousePickingAmountsStatus"); // 保存时只读取此弹窗的显式值。
 /** @param {string} message 设置保存进度；@returns {void} 仅更新当前窗。 */
 const report=message=>{if(status.isConnected){status.hidden=false;status.textContent=message;}}; // 已关闭时不重开弹窗。
 save.onclick=async()=>{
  if(mode!=="demo"||saving||save.disabled)return; // 与现有测试店主设置权限及双击保护一致。
  const next=toggle.checked; // 用布尔值保存，显式关闭不会恢复默认开。
  save.disabled=toggle.disabled=true; // 直到云端确认，不给重复提交。
  try{
   const ok=await act(()=>atomic(d,data=>{
    const current=data.shops[0]; // 只改当前店铺一项配置，不改订单与库房角色数据。
    check(current?.id===shop.id&&current.warehouse_picking_amounts===baseline,"配货单设置已被更新，请重新打开。"); // 避免覆盖其他设备的更新。
    current.warehouse_picking_amounts=next; // 使用现有账套保存；不加表列。
   }),report,()=>{},false);
   if(ok&&save.isConnected){
    save.onclick=null; // 此窗持有旧设置，成功后重开以取得新版本。
    report(next?"已开启。新生成的配货单会显示金额。":"已关闭。新生成的配货单金额显示 ***。");
   }
  }finally{if(save.isConnected&&save.onclick){save.disabled=toggle.disabled=false;}} // 失败可保留当前值并重试。
 };
 if(!dlg.open)dlg.showModal(); // 从管理弹窗内打开时不重复调用 showModal。
 dlg.scrollTop=0; // 从隐私提示处开始。
}
function warehousePickingPaperData(data,id){
 const sale=get(data,"sales",id),customer=get(data,"customers",sale.customer_id); // 用订单实际收货资料及客户名称。
 const supplierForLot=lotSupplierLookup(data), suppliers=new Map(data.suppliers.map(s=>[s.id,s.name])); // 供货来源与原配货单保持一致。
 const groups=new Map(); // 同一规格但不同货品状态或供货来源不混发。
 for(const line of data.sale_lines){
  if(line.sale_id!==id)continue; // 不把其他订单明细带到这张单。
  const supplier=supplierForLot(line.lot_id),key=JSON.stringify([line.variant_id,line.condition,supplier,supplier?"":line.lot_id]); // 供应商未知时保留批次边界。
  if(!groups.has(key)){
   const variant=get(data,"variants",line.variant_id),product=get(data,"products",variant.product_id); // 型号、颜色、尺码独立取值。
   groups.set(key,{model:product.sku,name:product.name,color:variant.color,size:variant.size,condition:line.condition,supplier:suppliers.get(supplier),qty:0}); // 不向分享层传入金额、用户或账套凭证。
  }
  groups.get(key).qty+=line.qty; // 同组汇总双数。
 }
 const items=[...groups.values()]; // 保持销售明细原有排列顺序。
 const date=sale.created_at?fdate(sale.created_at):"",number=orderNumber(sale); // 出库尚未发生，章内日期使用单据原开单日期。
 const time=date?new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date(sale.created_at)):""; // 与开单日期使用同一业务时区。
 const fields=[["单号",number],["开单时间",time||"未记录"],["开单日期",date||"未记录"],["状态","待发货（非出库凭证）"],["客户",customer.name],["收货人",sale.recipient||customer.name],["电话",sale.phone||"未填写"],["地址",sale.delivery_address||"未填写"]]; // 收货电话保留卖家分享所需的既有信息。
 const amountsVisible=warehousePickingAmountEnabled(data); // 复制和图片共享同一份受控数据。
 const moneyRows=warehousePickingMoneyRows(data,id,amountsVisible); // 未获准时只生成星号。
 return {number,date,fields,items,amountsVisible,moneyRows,total:items.reduce((sum,item)=>sum+item.qty,0)}; // 页脚显示整单合计而不是页内数量。
}
function warehousePickingPaperText(paper){
 const header=paper.fields.map(([label,value])=>label+"："+value); // 与图片使用同一组业务字段。
 const rows=paper.items.map(item=>[item.model,item.color,item.size+"码",item.qty+"双",item.condition,item.supplier].filter(Boolean).join(" / ")); // 用分隔符，不依赖微信等宽字体。
 const moneyRows=paper.moneyRows.map(([label,value])=>label+"："+value); // 复制的数据在构建 DTO 时已脱敏或授权。
 return ["【仓库配货单】",...header,...rows,"合计："+paper.total+" 双",...moneyRows].join("\n"); // 明确剪贴板是纯文字。
}
function warehousePickingWrap(g,value,width){
 const lines=[]; // 单元格值不通过截断解决窄纸问题。
 let row=""; // 当前测量行。
 for(const ch of Array.from(String(value??"—"))){
  if(row&&g.measureText(row+ch).width>width){
   lines.push(row); // 满行后开启下一行。
   row=""; // 新行从当前字符起。
  }
  row+=ch; // 不拆 UTF-16 代理对。
 }
 lines.push(row); // 允许缺省字段占一行。
 return lines;
}
async function renderWarehousePickingPaper(paper){
 const canvasWidth=720,left=40,right=680,lineHeight=34,bodyFont="25px "+WAREHOUSE_PICKING_FONT; // 按窄幅票据约束列宽。
 const measure=document.createElement("canvas").getContext("2d"); // 同一套字体测量行高。
 if(!measure)throw Error("无法生成配货单图片。"); // 保留复制文字入口。
 measure.font=bodyFont; // 按实际绘制字号换行。
 const fieldMap=new Map(paper.fields); // 纯文字与 JPEG 仍共享同一份数据。
 const fieldWidth=right-left,fieldGap=16,rightColumnWidth=300,leftColumnWidth=fieldWidth-rightColumnWidth-fieldGap; // 元信息分成两个独立栏。
 const fieldX=[left,left+leftColumnWidth+fieldGap]; // 地址可使用整张票据宽度。
 const fieldRows=[["单号","状态"],["客户","开单日期"],["电话","开单时间"]]; // 参考纸质票据并排显示客户和日期、电话和时间。
 if(fieldMap.get("收货人")!==fieldMap.get("客户"))fieldRows.push(["收货人"]); // 与客户同名时不重复印。
 fieldRows.push(["地址"]); // 长地址单独成组并完整显示。
 const fieldHeight=31; // 头部信息比商品明细略紧凑。
 const fields=fieldRows.map(keys=>keys.map((key,index)=>{
  const width=keys.length===1?fieldWidth:index===0?leftColumnWidth:rightColumnWidth; // 两列分别测宽，长文本不会挤进相邻列。
  const value=fieldMap.get(key)??"—"; // 历史缺值不回填当日信息。
  return warehousePickingWrap(measure,key==="状态"?value:key+"："+value,width); // 状态无需重复印标签。
 }));
 const fieldsHeight=fields.reduce((height,row)=>height+Math.max(...row.map(cell=>cell.length))*fieldHeight,0); // 根据每组最高列算高度。
 const widths=[231,128,116,149],columns=[left+2,left+233,left+361,right-4]; // 型号、颜色、尺码、数量清晰分列。
 const items=paper.items.map(item=>{
  const cells=[item.model,item.color,item.size,item.qty].map((value,index)=>warehousePickingWrap(measure,value,widths[index]-10)); // 数据按各列宽折行。
  const extra=[item.name,item.condition,item.supplier].filter(Boolean).join(" · "); // 保留仓库核货需要的货品和来源。
  const sub=extra?warehousePickingWrap(measure,extra,right-left-12):[]; // 辅助信息放在所属行下方，不跟型号、颜色混写。
  const primaryLines=Math.max(...cells.map(cell=>cell.length)); // 行高由折行最多的主列决定。
  return {cells,sub,primaryLines,height:primaryLines*lineHeight+sub.length*lineHeight+17}; // 页内始终保持整行。
 });
 const chunks=[[]]; // 多页都保留单号、状态与四列标题。
 let used=0; // 跟踪当前页明细高度。
 for(const row of items){
  if(used&&used+row.height>1120){
   chunks.push([]); // 约束单页高度便于手机分享与保存。
   used=0; // 从新页重新累计。
  }
  chunks[chunks.length-1].push(row); // 一组配货明细不拆成两页。
  used+=row.height; // 按实际绘制行高计算。
 }
 const validDate=/^\d{4}-\d{2}-\d{2}$/.test(paper.date??""); // 历史缺开单日期不能冒用今日日期。
 const stamp=validDate?await new Promise((resolve,reject)=>{
  const img=new Image(); // 使用现有系统原单章，不另造图样。
  img.onload=()=>resolve(img); // 完成后才允许图片分享。
  img.onerror=()=>reject(Error("配货章无法加载。")); // 不悄悄分享一张没盖章的图片。
  img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(receiptStamp(RECEIPT_SHOP_NAME,paper.date,WAREHOUSE_PICKING_STAMP)); // 含日期、星、店名和现有分隔线。
 }):null; // 无原日期时在落款处明确未盖章。
 const settlement=paper.moneyRows.flatMap(([label,value])=>warehousePickingWrap(measure,label+"："+value,right-left-170)); // 不借用章位，超长大写金额单独折行。
 const safeNumber=String(paper.number??"").replace(/[^A-Za-z0-9-]/g,"").slice(0,40)||"order"; // 文件名不包含地址、电话或自由文本。
 return chunks.map((page,index)=>{
  const last=index===chunks.length-1,stampSize=142,fieldsTop=104,footerHeight=last?Math.max(stamp?stampSize+26:0,41+lineHeight*(settlement.length+1+(stamp?0:1)))+(chunks.length>1?23:0):66; // 章放末页页脚，不覆盖总数和明细。
  const canvas=document.createElement("canvas"); // 每页独立生成 JPEG。
  canvas.width=canvasWidth; // 微信展示与下载使用相同宽度。
  canvas.height=fieldsTop+fieldsHeight+55+page.reduce((sum,row)=>sum+row.height,0)+footerHeight; // 不强设最小高度，合计与章贴着明细。
  const g=canvas.getContext("2d"); // 由同一个画布产生预览与分享源。
  if(!g)throw Error("无法生成配货单图片。"); // 空画布不对外分享。
  g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height); // 热敏票据的干净白底。
  g.fillStyle="#242424";g.textBaseline="top";g.textAlign="center"; // 同一页抬头居中。
  g.font="bold 34px "+WAREHOUSE_PICKING_FONT;g.fillText(RECEIPT_SHOP_NAME,canvas.width/2,18); // 真实店铺名称而非照片中的商户。
  g.font="bold 37px "+WAREHOUSE_PICKING_FONT;g.fillText("仓库配货单",canvas.width/2,58); // 配货用途明确，不冒充销售小票。
  g.font=bodyFont;g.textAlign="left"; // 顶部基本信息和正文统一字号。
  let y=fieldsTop; // 先排列单号、客户与物流字段。
  for(const row of fields){
   row.forEach((cell,column)=>cell.forEach((text,line)=>g.fillText(text,fieldX[column],y+line*fieldHeight))); // 对齐同组字段的首行。
   y+=Math.max(...row.map(cell=>cell.length))*fieldHeight; // 两列均写完后再开始下一组。
  }
  const rule=top=>{
   g.strokeStyle="#555";g.lineWidth=1;g.setLineDash([6,4]); // 轻量虚线区分票据信息和商品。
   g.beginPath();g.moveTo(left,top);g.lineTo(right,top);g.stroke();g.setLineDash([]); // 不给外框加粗。
  };
  rule(y+1);y+=13; // 浅线下显示对齐表头。
  g.font="bold "+bodyFont; // 表头与明细略作层次区分。
  ["型号","颜色","尺码","双数"].forEach((value,column)=>{
   g.textAlign=column===3?"right":"left"; // 数字右对齐，便于扫看。
   g.fillText(value,columns[column],y); // 表头与相同下方列对齐。
  });
  y+=42;g.font=bodyFont; // 预留表头与首行之间的阅读间距。
  for(const row of page){
   row.cells.forEach((cell,column)=>{
    g.textAlign=column===3?"right":"left"; // 数量与表头同一个右边界。
    cell.forEach((part,line)=>g.fillText(part,columns[column],y+line*lineHeight)); // 长字段也留在自己的列内。
   });
   g.textAlign="left";g.fillStyle="#555"; // 货品来源附属信息降低视觉重量。
   row.sub.forEach((part,line)=>g.fillText(part,left+2,y+(row.primaryLines+line)*lineHeight)); // 与上一主行归为同一商品。
   g.fillStyle="#242424";y+=row.height; // 不让下一行覆盖上一行的补充信息。
  }
  rule(y);y+=15; // 数量合计与明细分隔。
  g.textAlign="left"; // 总数放左下，章放右下。
  g.font="bold 30px "+WAREHOUSE_PICKING_FONT;g.fillText(last?"合计："+paper.total+" 双":"未完 · 见下页",left,y); // 仅末页给整单总数。
  if(last){
   g.font=bodyFont; // 金额独立分区，无论开关状态都保留相同标签。
   settlement.forEach((part,index)=>g.fillText(part,left,y+lineHeight*(index+1))); // 在图像像素层只输出受控金额 DTO。
  }
  if(last&&stamp)g.drawImage(stamp,right-stampSize,y,stampSize,stampSize); // 合计同区右侧放原章，留开文字且不加空白带。
  if(last&&!stamp)g.fillText("缺开单日期，未盖章",left,y+lineHeight*(settlement.length+1)); // 旧单缺日期不给虚假日期的章。
  if(chunks.length>1){
   g.font=bodyFont;const x=last?right-75:left;g.fillText((index+1)+" / "+chunks.length,x,canvas.height-29); // 群里收到多张图也能按页码核对。
  }
  const data=canvas.toDataURL("image/jpeg",0.94); // 缩放后保留文字的清晰度。
  if(!data.startsWith("data:image/jpeg;base64,"))throw Error("无法生成配货单图片。"); // 避免发送空白图。
  return {data,name:"picking-"+safeNumber+(chunks.length>1?"-"+(index+1):"")+".jpg"}; // 文件名与旧入口兼容。
 });
}
function savePickingNotice(data,id,confirmedWechat){
 return atomic(data,draft=>{
  const order=get(draft,"sales",id); // 以保存时的订单状态判断。
  check(order.status==="待发货"&&order.delivery_address?.trim(),"订单已发货、取消或缺少收货地址"); // 不替作废或无地址订单入队。
  if(!order.warehouse_notified_at)notifyWarehouse(draft,id); // 已入队时避免重复创建通知。
  if(confirmedWechat)confirmWarehouseSent(draft,id); // 只有人工确认才写微信已发送。
  return id; // 两个标记在同一次账套保存中更新。
 });
}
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
  if(typeof shoeConfirmMark==="function")shoeConfirmMark(go,closedLabel);else go.textContent=closedLabel;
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
function shipmentMoreActions(order,shipment){
 if(mode==="warehouse"||mode==="gate")return "";
 const actions=sellerSaleRowActions(order)+relatedDocumentAction(shipment?"shipment":"sale",shipment?.id||order.id);
 return actions?'<details class="ship-more-actions"><summary>'+e(returnActionLabel("更多","More","その他"))+'</summary><div class="ship-more-items">'+actions+'</div></details>':"";
}
function shipping(){const wh=mode==="warehouse",canTrack=wh||mode==="demo";let tracking={};
const logisticsFor=id=>Object.hasOwn(tracking,id)?tracking[id]:{};
const logisticsText=id=>{const x=logisticsFor(id),fee=Number.isSafeInteger(x.freight_fen)?x.freight_fen/100:null;return [x.tracking_no,x.carrier,x.courier_name,x.phone_last4,x.note,fee===null?"":String(fee)+" "+fee.toFixed(2)].join(" ");};
root.innerHTML=compactMainTitle("发货一览")+'<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label>' + '<label>供货商<select id="shipSupplier">'+saleSupplierOptions()+'</select></label><div class="ship-query-tools"><label>查询<input id="shipSearch" placeholder="'+(wh?"收货人、型号、单号或地址":"客户、型号、单号或地址")+(canTrack?"、物流信息":"")+'"></label>'+(wh?btn("发货记录","wh-shipment-history"):btn("发货记录","records-shipment"))+'</div>'+(canTrack?'<small class="meta" style="grid-column:1/-1">也可搜物流单号、公司、快递员、电话后四位、运费或备注。</small><small class="meta" style="grid-column:1/-1" role="status" aria-live="polite" data-logistics-search-status translate="no"></small>':'')+'</div><div id="shipList"></div>';const state=document.getElementById("shipFilter"),search=document.getElementById("shipSearch"),supplier=document.getElementById("shipSupplier"),matchesSupplier=wh?((lines,id)=>!id||lines.some(l=>String(l.supplier_id)===id)):shipmentSupplierMatcher(d),host=document.getElementById("shipList");if(wh)for(const o of [...state.options])if(["待通知库房","已取消"].includes(o.value))o.remove();state.value=shipFilterKey;let page=1;const limit=15,draw=()=>{const key=search.value.trim().toLowerCase(),rows=businessListSorted("shipping",d.sales.map(s=>{const ls=wh?s.whItems:d.sale_lines.filter(l=>l.sale_id===s.id),c=wh?{name:s.recipient||""}:get(d,"customers",s.customer_id),sh=d.shipments.find(x=>x.sale_id===s.id),names=[...new Set(ls.map(l=>wh?warehouseDesc(l):label(d,get(d,"variants",l.variant_id))))];return{s,c,sh,names,ls,source:wh?[...new Set(ls.map(l=>l.supplier_name).filter(Boolean))].join("、"):"",qty:ls.reduce((n,l)=>n+l.qty,0)}}).filter(x=>(!supplier||matchesSupplier(x.ls,supplier.value))&&(state.value==="all"||(state.value==="pending"?x.s.status==="待发货":saleState(x.s)===state.value))&&(x.c.name+" "+orderLookupText(x.s)+" "+(x.sh?orderLookupText(x.sh)+" ":"")+(x.s.delivery_address||"")+" "+(wh?(x.s.phone||""):"")+" "+logisticsText(x.s.id)+" "+x.source+" "+x.names.join(" ")).toLowerCase().includes(key)).sort((a,b)=>{var _a,_b;return+(a.s.status==="已发货")-+(b.s.status==="已发货")||(((_a=b.sh)==null?void 0:_a.shipped_at)||b.s.created_at).localeCompare(((_b=a.sh)==null?void 0:_b.shipped_at)||a.s.created_at)}),{date:x=>x.sh?.shipped_at||x.s.created_at,party:x=>x.c.name,qty:x=>x.qty}),pages=Math.max(1,Math.ceil(rows.length/limit));page=Math.min(page,pages),host.innerHTML='<div class="record-count">共 '+rows.length+" 单</div>"+(rows.length?'<div class="record-list"><table><colgroup><col style="width:17%"><col style="width:40%"><col style="width:12%"><col style="width:31%"></colgroup><thead><tr>'+businessListHead("shipping","date","状态/日期")+businessListHead("shipping","party",wh?"收货人/收货地址":"客户/收货地址")+businessListHead("shipping","qty","双数")+'<th>操作</th></tr></thead><tbody>'+rows.slice((page-1)*limit,page*limit).map(({s,c,sh,names,source,qty:qty2})=>'<tr><td><small class="record-status '+(s.status==="待发货"?"record-pending":"")+'">'+e(saleState(s))+"</small><small>"+e(recordDateKey((sh==null?void 0:sh.shipped_at)||s.created_at))+"</small></td><td><b>"+e(c.name)+"</b><small>"+e(orderNumber(s))+"</small>"+(sh?"<small>"+e(orderNumber(sh))+"</small>":"")+(logisticsFor(s.id).tracking_no?"<small>物流单号："+e(logisticsFor(s.id).tracking_no)+"</small>":"")+"<small>"+e(names[0]||"")+(names.length>1?" 等"+names.length+"款规格":"")+"</small>"+(source?"<small>供货商："+e(source)+"</small>":"")+"<small>"+e(s.delivery_address||"未填写地址")+"</small></td><td>"+qty2+"</td><td>"+'<div class="ship-primary-actions">'+(wh?btn("详情","wh-pick:"+s.id)+(s.status==="待发货"?btn("确认发货","wh-ship:"+s.id):""):btn("详情","detail:"+(sh?"shipment:"+sh.id:"sale:"+s.id))+shipmentActions(s))+"</div>"+shipmentMoreActions(s,sh)+"</td></tr>").join("")+"</tbody></table></div>":'<div class="empty">暂无匹配订单</div>')+(pages>1?'<div class="row record-paging"><button id="shipPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="shipNext" '+(page===pages?"disabled":"")+">下一页</button></div>":"");wireBusinessListSort(host,"shipping",()=>{page=1;draw();});const prev=document.getElementById("shipPrev"),next=document.getElementById("shipNext");prev&&(prev.onclick=()=>{page--,draw()}),next&&(next.onclick=()=>{page++,draw()})};state.onchange=()=>{shipFilterKey=state.value;rememberScreen();page=1;draw()},search.oninput=()=>{page=1;draw()};if(supplier)supplier.onchange=search.oninput;draw();if(canTrack){const logisticsStatus=root.querySelector("[data-logistics-search-status]");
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
function stock(){const wh=mode==="warehouse",name=v=>wh?warehouseStockLabel(v):label(d,v);root.innerHTML=compactMainTitle("库存查询")+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=wh?new Map():stockSupplierNames(d,stockQuery.supplier),supplierLabel=v=>wh?(v.by_supplier||[]).map(row=>d.suppliers.find(s=>s.id===row.id)?.name).filter(Boolean).join("、"):[...(supplierNames.get(v.id)||[])].join("、"),rows=businessListSorted("stock",stockBySupplier(d,stockQuery.supplier).filter(v=>stockRowVisible(v)&&stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(name(v)+" "+supplierLabel(v)).toLowerCase().includes(key)),{model:name,physical:v=>v.physical,reserved:v=>v.reserved,available:v=>v.available,discounted:v=>v.discounted}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr>'+businessListHead("stock","model","型号")+businessListHead("stock","physical","实物")+businessListHead("stock","reserved","锁定")+businessListHead("stock","available","可用")+businessListHead("stock","discounted","折价")+'<th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(name(v))+"<small>供货商："+e(supplierLabel(v)||(wh&&!warehouseSnapshot.supplierDataReady?"暂未加载":"未记录"))+"</small>"+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情",(wh?"wh-stock:":"detail:variant:")+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",wireBusinessListSort(document.getElementById("stocklist"),"stock",()=>{page=1;draw()}),document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockViewOptions(!1,()=>{page=1,draw()}),draw()}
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
    if(!all.has(id))all.set(id,{summary,sizes:new Map(),physical:0,available:0,allZero:true});
    const group=all.get(id);
    group.physical+=lot.physical;group.available+=lot.available;group.allZero&&=lot.physical===0&&lot.available===0&&lot.reserved===0;
    group.sizes.set(row.size,(group.sizes.get(row.size)||0)+lot.physical);
   }
  }
  const rows=[...all.values()].filter(row=>!stockQuery.hideZero||!row.allZero),pages=Math.max(1,Math.ceil(rows.length/15));page=Math.min(pages,page);
  host.innerHTML='<div class="record-count">共 '+rows.length+' 箱</div>'+(rows.length?businessCardSortBar("warehouse-boxes",[["title","箱号"],["physical","实物"],["available","可用"]])+businessListSorted("warehouse-boxes",rows,{title:r=>r.summary,physical:r=>r.physical,available:r=>r.available}).slice((page-1)*15,page*15).map(row=>
   '<div class="record"><b>'+e(row.summary)+'</b><p>'+e([...row.sizes].map(([size,qty])=>size+' 码×'+qty).join(' · '))+
   '</p><small>实物 '+row.physical+' · 可用 '+row.available+' 双</small></div>').join(""):'<div class="empty">没有符合条件的箱库存</div>')+
   (pages>1?'<div class="row record-paging"><button id="whBoxPrev" '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button id="whBoxNext" '+(page===pages?'disabled':'')+'>下一页</button></div>':'');
  wireBusinessListSort(host,"warehouse-boxes",()=>{page=1;draw();});
  const prev=host.querySelector("#whBoxPrev"),next=host.querySelector("#whBoxNext");
  if(prev)prev.onclick=()=>{page--;draw();};if(next)next.onclick=()=>{page++;draw();};
 }
 wireStockViewOptions(true,()=>{page=1;draw();});draw();
}
function pendingReturnActions(data,r){
 if(r.status!=="待收货审核")return "";
 let draft;try{draft=pendingReturnDraft(data,r.id)}catch{return ""}
 return (draft.lines.length===1?btn("编辑","return-edit:"+r.id):"")+btn("撤回","return-withdraw:"+r.id,"danger");
}
function returnActionLabel(zh,en,ja){return document.documentElement.lang.startsWith("en")?en:document.documentElement.lang.startsWith("ja")?ja:zh}
