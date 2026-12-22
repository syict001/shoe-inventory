"use strict";
function renderWarehouseHome(){
 const available=warehouseSnapshot.stock.reduce((sum,v)=>sum+v.available,0),pending=warehouseSnapshot.orders.filter(o=>o.status==="待发货").length;
 root.innerHTML=compactMainTitle("工作台")+'<div class="notice">测试版 · 库房</div><div class="tiles"><button type="button" class="tile home-stat" data-action="ship-pending"><span>库房发货</span><strong>待发货 '+pending+' 单<i aria-hidden="true">›</i></strong></button><button type="button" class="tile home-stat" data-action="home-stock"><span>库存查询</span><strong>可用 '+available+' 双<i aria-hidden="true">›</i></strong></button></div>';
}
function homeOwnerNotice(){return (mode==="cloud"?"账号加密云存储 · 同一账号跨设备同步":mode==="preview"?"可以试进货、开单和查库存。这里的操作只留在本页，退出或刷新后清空，不会写入云端账套。":"公开共享体验 · 所有访客可见 · 请只录入虚构资料")}
function homeOwnerStats(){const all=inventory(d),pending=d.sales.filter(s=>s.status==="待发货").length,rr=d.returns.filter(s=>s.status==="待收货审核").length;return [["可用库存",all.reduce((s,v)=>s+v.available,0)+" 双","home-stock"],["待发货",pending+" 单","ship-pending"],["待审核退货",rr+" 单","return-review"]].map(([l,v,a])=>'<button type="button" class="tile home-stat" data-action="'+a+'"><span>'+l+'</span><strong>'+v+'<i aria-hidden="true">›</i></strong></button>').join("")}
function home(){if(mode==="warehouse"){renderWarehouseHome();return}root.innerHTML=compactMainTitle("工作台",(mode==="cloud"?btn("加密备份","backup")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':mode==="preview"?btn("启用云端保存","enable-cloud")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':""))+'<div class="notice">'+homeOwnerNotice()+'</div>'+(mode==="demo"?"":'<div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers")+btn("供货商管理","suppliers")+"</div>")+'<div class="tiles home-summary-strip">'+homeOwnerStats()+'</div><div class="row home-pending-head"><h2>待发货订单</h2>'+btn("更多","ship-pending")+"</div>"+homeOrderRows(d.sales.filter(s=>s.status==="待发货").slice(-5).reverse())}
function homeOrderRows(orders){
 if(!orders.length)return '<div class="empty">暂无订单</div>';
 return '<div class="home-order-list">'+orders.map(order=>{
  const customer=get(d,"customers",order.customer_id),number=orderNumber(order);
  const qty=d.sale_lines.filter(line=>line.sale_id===order.id).reduce((sum,line)=>sum+line.qty,0);
  return '<button type="button" class="home-order-row" data-action="detail:sale:'+e(order.id)+'"><span class="home-order-name">'+e(customer.name)+'</span><span class="home-order-number">'+e(number)+'</span><span class="home-order-qty">'+e(qty+" 双")+' ›</span></button>';
 }).join("")+'</div>';
}
function boxOptions(data){var _a;const presets=(_a=data.shops[0])==null?void 0:_a.box_presets;return[{title:"女鞋 · 20 双标准箱",category:"女鞋",sizes:BOX_WOMEN,counts:[3,4,5,5,3]},{title:"女鞋 · 自配",category:"女鞋",sizes:BOX_WOMEN,counts:[]},{title:"男鞋 · 自配",category:"男鞋",sizes:BOX_MEN,counts:[]}].concat(Array.isArray(presets)?presets.filter(p=>p&&typeof p.title=="string"&&p.title.trim()&&p.title.length<=24&&validRun(p.sizes,p.counts)).slice(0,30):[])}
function normalizedCartonSize(raw){
 const input=String(raw??"").normalize("NFKC").trim(); // 支持全角输入，不吞掉非数字内容。
 if(!/^\d{1,2}(?:\.\d{1,2})?$/.test(input))return null; // 最多两位整数与两位小数。
 const size=Number(input); // 41 与 41.0 是同一尺码。
 return size>0?size:null; // 不产生 0 码。
}
function validRun(sizes,counts){
 if(!Array.isArray(sizes)||!Array.isArray(counts)||!sizes.length||sizes.length!==counts.length)return false; // 每个尺码对应一个双数。
 const normalized=sizes.map(normalizedCartonSize); // 校验保存的数据，而不只校验前端。
 return normalized.every(size=>size!==null)&&new Set(normalized).size===sizes.length&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=BOX_SIZE_MAX)&&counts.some(n=>n>0); // 防止重复鞋码、负数和空箱。
}
function sizeRun(sizes,counts){if(Array.isArray(counts)&&counts.some(n=>Number.isSafeInteger(n)&&n>BOX_SIZE_MAX))check(false,"每箱每个尺码最多 20 双，请调整配码。");check(validRun(sizes,counts),"请至少填一个尺码的双数");return sizes.map((size,i)=>({size:String(size),qty:counts[i]})).filter(row=>row.qty)}
function checkedBoxRun(sizes,counts,capacity){
  const run=sizeRun(sizes,counts);
  check(capacity===20||capacity===30,"每箱规格只能选 20 双或 30 双。");
  check(boxQty(counts)===capacity,"配码合计必须等于所选的每箱双数。");
  return run;
}
function purchaseUnitCents(raw){const str=String(raw??"").trim();check(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(str),"请输入非负金额，最多两位小数。");const [whole,fraction=""]=str.split("."),value=Number(whole)*100+Number(fraction.padEnd(2,"0"));check(Number.isSafeInteger(value)&&value<=1e11,"金额超出范围。");return value}
function purchaseDraftLineCents(row){
 const pick=row.boxChoice;
 if(row.hasAttribute("data-box-row")&&pick&&Object.hasOwn(pick,"amount_cents"))return cartonPriceParts(pick.amount_cents,pick.capacity).total*pick.boxes;
 const quantity=row.hasAttribute("data-box-row")?(pick?pick.boxes*boxQty(pick.counts):0):(Number(row.querySelector("[name=qty]").value)||0);
 return quantity*cents(Number(row.querySelector("[name=cost]").value)||0);
}
function purchaseProjectedLineCents(row){
 const unit=row.querySelector("[name=cost]");if(!unit||!unit.value||unit.validity.badInput)return 0;
 try{
  const price=purchaseUnitCents(unit.value);
  if(row.hasAttribute("data-box-row")){
   const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent);
   return (capacity===20||capacity===30)&&Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX?(cartonPriceCents(row)?.total??price*capacity)*boxes:0;
  }
  const count=Number(row.querySelector("[name=qty]").value);return Number.isSafeInteger(count)&&count>0&&count<=1e6?price*count:0;
 }catch(err){return 0;}
}
function paintCartonCost(row){
 const el=row.querySelector("[name=cost]"),out=row.querySelector("[data-carton-amount]");
 const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent),tr=x=>interfaceLanguage.translate(x);
 let next="";
 if(el.value&&!el.validity.badInput)try{
   const part=cartonPriceCents(row),centsPerBox=part?.total??purchaseUnitCents(el.value)*capacity;
   next=tr("每箱金额")+" "+fmt(centsPerBox/100)+" · "+tr("本行金额")+" "+fmt(centsPerBox*boxes/100);
   if(part&&part.unit!==part.tail)next+=" · "+tr("末双进价")+" "+fmt(part.tail/100);
   else if(row.cartonPriceModeNotice)next+=" · "+tr("箱规已更改，按每双进价计算。");
 }catch(err){}
 const valid=!!next;out.hidden=!valid;if(out.textContent!==next)out.textContent=next;
}
function expandPurchaseBoxes(groups){
 const lines=[],presets=[];let boxNo=0;
 for(const row of groups){
  if(!row.box){lines.push(row);continue;}
  const{sizes,counts,boxes,title,presetName,capacity}=row.box;
  check(Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX,"每组箱数须为 1–99");
  const run=checkedBoxRun(sizes,counts,capacity),boxTitle=word(title),unit=purchaseUnitCents(row.cost);
  const part=Object.hasOwn(row.box,"amount_cents")?cartonPriceParts(row.box.amount_cents,capacity):null;
  if(part)check(unit===part.unit,"每箱金额与每双进价不一致，请核对草稿。");
  if(presetName)presets.push({title:word(presetName),sizes,counts,...shoeCategories.includes(row.category)?{category:row.category}:{}});
  for(let i=0;i<boxes;i++){
   boxNo++;
   const emit=(item,n,price)=>{if(n)lines.push({sku:row.sku,name:row.name,color:row.color,cost:price/100,category:row.category,brand:row.brand,size:item.size,qty:n,box_no:boxNo,box_title:boxTitle});};
   for(const [j,item] of run.entries()){
    // Same variant and carton, separate positive lots. Last *nonzero* size in input order, exactly one pair.
    if(part&&part.tail!==part.unit&&j===run.length-1){emit(item,item.qty-1,unit);emit(item,1,part.tail);}else emit(item,item.qty,unit);
   }
  }
 }
 check(boxNo<=BOX_MAX,"一张进货单最多登记 99 箱，请分单入库");return {lines,presets};
}
function rememberBoxPresets(data,presets){if(!presets.length)return;const shop=data.shops[0],saved=Array.isArray(shop.box_presets)?shop.box_presets.slice():[];for(const p of presets){const prev=saved.find(x=>x.title===p.title);if(prev){check(JSON.stringify([prev.sizes,prev.counts])===JSON.stringify([p.sizes,p.counts]),"箱型名称已存在，请换一个名称");continue}check(saved.length<30,"已保存 30 个箱型，请取消保存新箱型"),saved.push(p)}shop.box_presets=saved}
function boxQty(counts){return counts.reduce((n,c)=>n+(Number(c)||0),0)}
function boxLine(){
 const colorName="carton_color_"+(++cartonColorSerial);
 return '<div class="formline" data-box-row><div class="row"><h3>整箱进货 <span class="carton-range" translate="no"><span data-carton-range="zh"></span><span data-carton-range="en"></span><span data-carton-range="ja"></span></span></h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field(colorName,"颜色","text",'required autocomplete="off" data-carton-color')+brandEditField()+'</div>'
 +'<div class="carton-inline"><input type="hidden" name="category" value=""><div class="carton-genders" role="group" aria-label="鞋类"><button type="button" class="secondary" data-carton-gender="女鞋" aria-pressed="false">女鞋</button><button type="button" class="secondary" data-carton-gender="男鞋" aria-pressed="false">男鞋</button></div>'
 +'<div class="carton-controls"><div class="carton-capacity-choice" role="group" aria-label="每箱规格"><span class="carton-box-label">每箱规格</span><div class="carton-capacity-options"><button type="button" class="secondary" data-carton-capacity-value="20" aria-pressed="true">20 双</button><button type="button" class="secondary" data-carton-capacity-value="30" aria-pressed="false">30 双</button></div><select data-carton-capacity hidden aria-hidden="true" tabindex="-1"><option value="20">20 双</option><option value="30">30 双</option></select></div><div><span class="carton-box-label">箱数</span><div class="carton-stepper" role="group" aria-label="箱数"><button type="button" class="secondary" data-carton-less aria-label="减少一箱">−</button><output data-carton-boxes aria-live="polite">1</output><button type="button" class="secondary" data-carton-more aria-label="增加一箱">+</button></div></div></div>'
 +'<p class="meta carton-status" data-carton-status role="status"></p><div data-carton-fields hidden></div></div>'+purchasePriceField('min="0" max="1000000000" step=".01" inputmode="decimal" required')+'<span class="meta carton-amount" data-carton-amount role="status" hidden></span></div>';
}
function boxSizeQuantityWheel(host,picked,onPick,maximum=BOX_SIZE_MAX,labelFor=String){
 const style=getComputedStyle(host);
 const step=parseFloat(style.getPropertyValue('--qty-wheel-step'))||33;
 // The viewport and center detent are separately declared. Keep the original
 // formal dimensions as fallback until its presentation is approved.
 const viewport=parseFloat(style.getPropertyValue('--qty-wheel-height'))||step*3;
 const inset=Math.max(0,(viewport-step)/2);
 const track=document.createElement("div");track.className="box-qty-track";track.style.height=(maximum*step+viewport)+"px";
 const cells=Array.from({length:11},()=>{const el=document.createElement("span");el.className="box-qty-option";el.setAttribute("aria-hidden","true");wheelFeedback.face(el);track.appendChild(el);return el});
 host.appendChild(track);
 const clamp=n=>Math.max(0,Math.min(maximum,n));let index=-1,timer,touch=null;
 wheelFeedback.bind(host);
 function choose(n,snap=false){
  const next=clamp(n);
  if(next!==index&&index>=0)wheelFeedback.tick(host);
  if(next!==index){
   index=next;host.setAttribute("aria-valuenow",String(index));
   cells.forEach((el,i)=>{const value=index+i-5;el.hidden=value<0||value>maximum;if(!el.hidden){el.dataset.wheelValue=String(value);el.firstElementChild.textContent=labelFor(value);el.style.top=(value*step+inset)+"px";el.classList.toggle("selected",value===index)}});
   onPick(index);
  }
  if(snap&&host.scrollTop!==index*step)host.scrollTop=index*step;
  wheelFeedback.qtyPaint(host,cells,step);
 }
 host.addEventListener("scroll",()=>{choose(Math.round(host.scrollTop/step));clearTimeout(timer);timer=setTimeout(()=>{if(host.isConnected)choose(Math.round(host.scrollTop/step),true)},140)},{passive:true});
 host.addEventListener("click",ev=>{const option=ev.target.closest("[data-wheel-value]");if(option)choose(Number(option.dataset.wheelValue),true)});
 host.addEventListener("keydown",ev=>{const steps={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10};if(Object.prototype.hasOwnProperty.call(steps,ev.key)){ev.preventDefault();choose(index+steps[ev.key],true)}if(ev.key==="Home"||ev.key==="End"){ev.preventDefault();choose(ev.key==="Home"?0:maximum,true)}});
 // Older mobile browsers may chain a vertical touch beyond a scroll edge.
 // Prevent only the outward movement at an actual wheel boundary; ordinary
 // in-range touch scrolling/momentum and multi-touch remain native.
 host.addEventListener("touchstart",ev=>{const t=ev.touches.length===1?ev.touches[0]:null;touch=t?{id:t.identifier,x:t.clientX,y:t.clientY}:null},{passive:true});
 host.addEventListener("touchmove",ev=>{const t=ev.touches.length===1?ev.touches[0]:null;if(!t||!touch||t.identifier!==touch.id){touch=null;return}const dx=t.clientX-touch.x,dy=t.clientY-touch.y;touch={id:t.identifier,x:t.clientX,y:t.clientY};const top=host.scrollTop,bottom=host.scrollHeight-host.clientHeight;if(ev.cancelable&&Math.abs(dy)>Math.abs(dx)&&((dy>0&&top<=1)||(dy<0&&top>=bottom-1)))ev.preventDefault()},{passive:false});
 for(const type of ["touchend","touchcancel"])host.addEventListener(type,()=>{touch=null},{passive:true});
 choose(picked,true);
}
function cartonPriceParts(total,capacity){
 check(Number.isInteger(capacity)&&(capacity===20||capacity===30),"请先选择每箱规格。");
 check(Number.isSafeInteger(total)&&total>=0&&total<=capacity*1e11,"金额超出范围。");
 const unit=Math.floor(total/capacity),tail=total-unit*(capacity-1);
 check(tail<=1e11,"金额超出范围。");
 return {total,unit,tail};
}
function parseCartonPrice(raw,capacity){
 // Reuse the unit-amount syntax and limit, preserving compatibility with existing numeric controls.
 return cartonPriceParts(purchaseUnitCents(raw),capacity);
}
function cartonPriceCents(row){
 return row.cartonPriceCents===undefined?null:cartonPriceParts(row.cartonPriceCents,Number(row.querySelector("[data-carton-capacity]").value));
}
function wireCartonPriceInput(row){
 const price=row.querySelector("[name=cost]"),capacity=row.querySelector("[data-carton-capacity]"),amount=row.querySelector("[data-carton-amount]");
 if(!price||!capacity||!amount||row.querySelector("[data-carton-price-input]"))return;
 const tr=message=>interfaceLanguage.translate(message);
 const button=document.createElement("button");button.type="button";button.className="secondary";button.dataset.cartonPriceInput="";
 button.setAttribute("aria-label","输入每箱金额");button.title="输入每箱金额";
 const placeholder=document.createElement("span");placeholder.className="carton-price-placeholder";placeholder.textContent="输入每箱金额";
 amount.insertAdjacentElement("beforebegin",button);button.append(placeholder,amount);
 let converting=false;
 function apply(total,emit=true){
  const result=cartonPriceParts(total,Number(capacity.value));
  row.cartonPriceCents=total;delete row.cartonPriceModeNotice;
  if(row.boxChoice)row.boxChoice.amount_cents=total;
  price.value=(result.unit/100).toFixed(2);
  if(emit){converting=true;draftTouched=true;try{price.dispatchEvent(new Event("input",{bubbles:true}));}finally{converting=false;}}
 }
 // The original unit-price field remains editable. Editing it explicitly exits carton-price mode.
 price.addEventListener("input",()=>{if(converting)return;delete row.cartonPriceCents;delete row.cartonPriceModeNotice;if(row.boxChoice)delete row.boxChoice.amount_cents;});
 const capacityChange=capacity.onchange;
 capacity.onchange=event=>{
  if(row.cartonPriceCents!==undefined){delete row.cartonPriceCents;if(row.boxChoice)delete row.boxChoice.amount_cents;row.cartonPriceModeNotice=true;}
  draftTouched=true;capacityChange?.call(capacity,event);
 };
 const restoreDraft=row.restoreCartonDraft;
 row.restoreCartonDraft=group=>{
  if(group.box&&Object.hasOwn(group.box,"amount_cents")){
   const result=cartonPriceParts(group.box.amount_cents,Number(group.box.capacity));
   check(purchaseUnitCents(group.cost)===result.unit,"每箱金额与每双进价不一致，请核对草稿。");
   row.cartonPriceCents=result.total;
  }
  restoreDraft(group);
 };
 const readWork=row.readCartonWork;
 row.readCartonWork=()=>{const work=readWork();if(row.cartonPriceCents!==undefined)work.amount_cents=row.cartonPriceCents;return work};
 const restoreWork=row.restoreCartonWork;
 row.restoreCartonWork=work=>{
  if(Object.hasOwn(work,"amount_cents")){
   const result=cartonPriceParts(work.amount_cents,Number(work.capacity));
   check(purchaseUnitCents(price.value)===result.unit,"每箱金额与每双进价不一致，请核对草稿。");
   row.cartonPriceCents=result.total;
  }
  restoreWork(work);
 };
 button.onclick=()=>{
  if(saving||dlg.open||!row.isConnected)return;
  const count=Number(capacity.value);
  if(![20,30].includes(count)){appAlert("请先选择每箱规格。");return;}
  const previous=price.value,previousCarton=row.cartonPriceCents;
  dlg.innerHTML='<div class="row"><h2>'+e(tr("输入每箱金额"))+'</h2></div><form data-carton-price-form novalidate><label>'+e(tr("每箱金额"))+'<input type="text" inputmode="decimal" autocomplete="off"></label><p class="meta">'+e(tr("每箱规格"))+' '+count+' '+e(tr("双"))+'</p><p class="meta">'+e(tr("每箱金额按分均摊，最后一双补齐尾差。"))+'</p><p data-carton-price-error role="alert" class="meta" hidden></p><div class="actions"><button type="button" data-carton-price-cancel class="secondary">'+e(tr("取消"))+'</button><button type="submit">'+e(tr("确定"))+'</button></div></form>';
  const form=dlg.querySelector("[data-carton-price-form]"),input=form.querySelector("input"),error=form.querySelector("[data-carton-price-error]");
  if(previous&&!price.validity.badInput)try{input.value=((previousCarton??purchaseUnitCents(previous)*count)/100).toFixed(2);}catch{}
  const report=message=>{error.textContent=tr(message);error.hidden=false};
  form.querySelector("[data-carton-price-cancel]").onclick=()=>dlg.close();
  form.onsubmit=event=>{
   event.preventDefault();
   if(saving||!row.isConnected||Number(capacity.value)!==count||price.value!==previous||row.cartonPriceCents!==previousCarton){report("进货明细已变化，请关闭后重试。");return;}
   let result;try{result=parseCartonPrice(input.value,count);}catch(err){report(err.message);return;}
   apply(result.total);
   dlg.close();button.focus({preventScroll:true});
  };
  dlg.showModal();dlg.scrollTop=0;input.focus();
 };
}
function wireCartonRow(row,calc){
 const $=selector=>row.querySelector(selector); // 只修改本组整箱。
 const category=$("[name=category]"),capacity=$("[data-carton-capacity]"),amount=$("[data-carton-boxes]"),fields=$("[data-carton-fields]"),notice=$("[data-carton-status]");
 const drafts=Object.fromEntries([["女鞋",BOX_WOMEN],["男鞋",BOX_MEN]].map(([key,sizes])=>[key,{sizes:[...sizes],counts:sizes.map(()=>0)}])); // 男女鞋各自保留填写结果。
 let boxes=1; // 箱数仍共用现有加减按钮。
 const tr=text=>interfaceLanguage.translate(text); // 复用界面语言的翻译。
 const capacityButtons=[...row.querySelectorAll("[data-carton-capacity-value]")];
 function update(){
  for(const button of capacityButtons)button.setAttribute("aria-pressed",String(button.dataset.cartonCapacityValue===capacity.value));
  const active=drafts[category.value]; // 没选鞋类前不产生有效配码。
  const target=Number(capacity.value),total=boxQty(active?.counts??[]),diff=target-total; // 每箱合计仍要符合箱规格。
  amount.textContent=String(boxes); // 显示当前箱数。
  $("[data-carton-less]").disabled=boxes<=1;$("[data-carton-more]").disabled=boxes>=BOX_MAX; // 沿用原箱数上下限。
  row.boxChoice=active&&diff===0?{boxes,sizes:[...active.sizes],counts:[...active.counts],title:category.value+" · 自配",capacity:target,presetName:"",...(row.cartonPriceCents!==undefined?{amount_cents:row.cartonPriceCents}:{})}:null; // 保存完整尺码与数量，而不是只存滚轮位置。
  const status=!active?tr("先选女鞋或男鞋。"):diff?tr(diff>0?"还差 {n} 双。":"超出 {n} 双，请减少双数。").replace("{n}",String(Math.abs(diff))):tr("配码已配齐。")+" "+total+" × "+boxes+" = "+total*boxes+" "+tr("双"); // 即时报不齐或超出。
  if(notice.textContent!==status)notice.textContent=status; // 数量没变化时不要重复朗读。
  notice.classList.toggle("carton-invalid",!!active&&diff!==0); // 尚未选择不标红。
  calc(); // 更新单据合计。
 }
 function appendWheel(grid,active,index){
  const size=active.sizes[index]; // 鞋码已标准化，可以安全显示。
  const column=document.createElement("div"); // 把新滚轮接在末尾，不重建已选滚轮。
  column.className="box-size-column";
  column.innerHTML='<span aria-hidden="true">'+e(size+"码")+'</span><div class="box-size-dial"><div class="box-qty-wheel" data-box-size="'+index+'" role="spinbutton" tabindex="0" aria-label="'+e(size+"码双数")+'" aria-valuemin="0" aria-valuemax="'+BOX_SIZE_MAX+'"></div></div>';
  column.dataset.cartonSize=size;
  const after=[...grid.children].find(peer=>Number(peer.dataset.cartonSize)>Number(size));
  grid.insertBefore(column,after??grid.querySelector("[data-add-carton-size]")); // 只排序显示，不重排原票和整箱尾差的计算顺序。
  boxSizeQuantityWheel(column.querySelector("[data-box-size]"),active.counts[index],number=>{
   const changed=active.counts[index]!==number; // 初始化和真正滚动要分开处理。
   if(changed){active.counts[index]=number;draftTouched=true;} // 用户拨动只改这一列。
   update();
   if(changed)row.dispatchEvent(new Event("carton-quantities",{bubbles:true})); // 保留已有配码监听。
  });
  return column; // 添加后可以把对应滚轮滚入视野。
 }
 function renderWheels(){
  const active=drafts[category.value]; // 只渲染当前鞋类。
  fields.hidden=false;
  fields.innerHTML='<div class="box-size-grid"><button type="button" class="secondary" data-add-carton-size aria-label="添加鞋码" aria-expanded="false">＋</button></div><div class="fields" data-carton-size-editor hidden style="display:none"><label>鞋码<input type="text" inputmode="decimal" maxlength="6" autocomplete="off" data-custom-carton-size></label><button type="button" class="secondary" data-confirm-carton-size>添加</button><p class="meta" data-custom-carton-error role="status" hidden></p></div>';
  const grid=fields.querySelector(".box-size-grid"),toggle=fields.querySelector("[data-add-carton-size]"),editor=fields.querySelector("[data-carton-size-editor]"),input=editor.querySelector("input"),error=editor.querySelector("[data-custom-carton-error]");
  for(let i=0;i<active.sizes.length;i++)appendWheel(grid,active,i); // 按原顺序恢复滚轮。
  const report=message=>{error.textContent=tr(message);error.hidden=!message;}; // 提示留在鞋码输入旁。
  const show=visible=>{editor.hidden=!visible;editor.style.display=visible?"":"none";toggle.setAttribute("aria-expanded",String(visible));if(visible)input.focus();}; // 添加完收起输入，不影响数量滚轮。
  function addSize(){
   const size=normalizedCartonSize(input.value); // 去掉多余零、兼容全角数字。
   if(size===null){report("请输入有效鞋码，例如 41 或 41.5。");return;}
   if(active.sizes.length>=30){report("每组最多添加到 30 个鞋码。");return;}
   if(active.sizes.includes(size)){report("这个鞋码已经有滚轮。");return;}
   active.sizes.push(size);active.counts.push(0); // 新鞋码从零开始，不自动改变总数。
   draftTouched=true; // 离开时沿用已有未保存提示。
   const column=appendWheel(grid,active,active.sizes.length-1); // 不清空前面的尺码。
   input.value="";input.setCustomValidity("");report("");show(false);
   column.querySelector("[data-box-size]").focus();
  }
  toggle.onclick=()=>{const opening=editor.hidden;if(!opening){input.value="";input.setCustomValidity("");}report("");show(opening);}; // 展开或者收起手动录入。
  editor.querySelector("[data-confirm-carton-size]").onclick=addSize;
  input.oninput=()=>{input.setCustomValidity(input.value.trim()?tr("请先点添加鞋码。"):"");report("");}; // 防止输入了新尺码但未添加就保存。
  input.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();addSize();}}; // 回车只添加尺码，不提交进货单。
 }
 function select(key){
  category.value=key; // 选择鞋类后默认滚轮可见。
  for(const peer of row.querySelectorAll("[data-carton-gender]"))peer.setAttribute("aria-pressed",String(peer.dataset.cartonGender===key));
  renderWheels();update();
 }
 for(const chip of row.querySelectorAll("[data-carton-gender]"))chip.onclick=()=>{if(category.value!==chip.dataset.cartonGender){draftTouched=true;select(chip.dataset.cartonGender);}};
 row.readCartonWork=()=>appCloneData({category:category.value,capacity:capacity.value,boxes,drafts}); // 草稿保留未配齐双数及尚未选定鞋类的箱规。
 row.restoreCartonWork=work=>{
  boxes=work.boxes;capacity.value=work.capacity;
  for(const key of Object.keys(drafts))if(work.drafts?.[key])drafts[key]=appCloneData(work.drafts[key]);
  if(Object.hasOwn(drafts,work.category))select(work.category);else update();
 };
 row.restoreCartonDraft=group=>{
  const choice=group.box,key=group.category;
  if(!Object.hasOwn(drafts,key))return; // 不猜旧记录的鞋类。
  drafts[key]={sizes:choice.sizes.map(normalizedCartonSize),counts:[...choice.counts]}; // 原样恢复已存动态尺码及数量。
  boxes=choice.boxes;capacity.value=String(choice.capacity);
  select(key);draftTouched=false;
 };
 const step=dir=>{boxes=Math.max(1,Math.min(BOX_MAX,boxes+dir));draftTouched=true;update();}; // 每组箱数改动不重建滚轮。
 $("[data-carton-less]").onclick=()=>step(-1);$("[data-carton-more]").onclick=()=>step(1);
 capacity.onchange=update;
 for(const button of capacityButtons)button.onclick=()=>{
  const next=button.dataset.cartonCapacityValue;if(next===capacity.value)return;
  capacity.value=next;draftTouched=true;capacity.dispatchEvent(new Event("change",{bubbles:true}));
 };
 wireCartonPriceInput(row); // Alternate price input; original unit-price field remains canonical.
 update();
}
function boxBalances(data,purchaseId){const byBox=new Map,variants=new Map(data.variants.map(v=>[v.id,v])),movements=new Map,held=new Map,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));for(const m of data.inventory_movements)movements.set(m.lot_id,(movements.get(m.lot_id)||0)+m.qty_delta);for(const l of data.sale_lines)pending.has(l.sale_id)&&held.set(l.lot_id,(held.get(l.lot_id)||0)+l.qty);for(const l of data.purchase_lines){if(!l.box_no||purchaseId&&l.purchase_id!==purchaseId)continue;const key=l.purchase_id+":"+l.box_no,v=variants.get(l.variant_id);if(!v)continue;byBox.has(key)||byBox.set(key,{doc:l.purchase_id,no:l.box_no,title:l.box_title,variant:v,sizes:[],physical:0,available:0});const box=byBox.get(key),physical=movements.get(l.id)||0,available=physical-(held.get(l.id)||0);const old=box.sizes.find(item=>item.size===v.size);old?(old.physical+=physical,old.available+=available):box.sizes.push({size:v.size,physical,available});box.physical+=physical,box.available+=available}return[...byBox.values()]}
function boxCard(box,includeDoc=!1){const v=box.variant,p=get(d,"products",v.product_id);return'<div class="record box-record"><div class="row"><b>'+e(orderNumber(get(d,"purchases",box.doc))+" · 第 "+box.no+" 箱")+"</b><small>实物 "+box.physical+" · 可用 "+box.available+" 双</small></div><p>"+e(p.sku+" · "+p.name+" · "+v.color+" · "+box.title)+'</p><div class="meta">'+e(box.sizes.map(s=>s.size+"码×"+s.physical).join(" · "))+"</div>"+(includeDoc?btn("采购详情","detail:purchase:"+box.doc):"")+"</div>"}
function emptyStockQuery(){return{category:"",supplier:"",color:"",size:"",term:"",boxTerm:""}}
function stockBySupplierLedger(data,supplier=""){const variants=new Map(data.variants.map(v=>[v.id,v])),stock2=new Map,source=supplier?lotSupplierLookup(data):null,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));function row(id){const v=variants.get(id);return v?(stock2.has(id)||stock2.set(id,{...v,physical:0,reserved:0,available:0,discounted:0}),stock2.get(id)):null}if(!supplier)for(const v of data.variants)row(v.id);for(const m of data.inventory_movements){if(source&&source(m.lot_id)!==supplier)continue;const a=row(m.variant_id);a&&(a.physical+=m.qty_delta,a.available+=m.qty_delta,m.condition==="折价"&&(a.discounted+=m.qty_delta))}for(const l of data.sale_lines){if(!pending.has(l.sale_id)||source&&source(l.lot_id)!==supplier)continue;const a=row(l.variant_id);a&&(a.reserved+=l.qty,a.available-=l.qty,l.condition==="折价"&&(a.discounted-=l.qty))}return[...stock2.values()]}
function stockBySupplier(data,supplier=""){if(mode==="warehouse")return data.variants.flatMap((v,i)=>{
const entry=warehouseSnapshot.stock[i],parts=entry.by_supplier||[];
if(!supplier)return [{...v,...entry}];
const match=parts.find(row=>row.id===supplier);
return match?[{...v,...entry,physical:match.physical,reserved:match.reserved,available:match.available,discounted:match.discounted,by_supplier:[match]}]:[];
});return stockBySupplierLedger(data,supplier);}
function stockCategoryMatches(v){const actual=get(d,"products",v.product_id).category;return!stockQuery.category||(stockQuery.category==="unknown"?!shoeCategories.includes(actual):actual===stockQuery.category)}
function stockFilterPanel(box){const name=box?"boxTerm":"term",id=box?"boxSearch":"search",placeholder=box?"单号、型号、鞋名、颜色或箱号":"型号、鞋名、颜色或尺码";return'<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row'+(box?"":" stock-size-tools")+'"><input id="'+id+'" aria-label="库存关键词" placeholder="'+placeholder+'" value="'+e(stockQuery[name])+'"><button type="button" class="secondary" data-stock-clear>清除筛选</button>'+(box?"":btn("按箱看","stock-boxes"))+'</div><div class="stock-option-row"><details class="stock-advanced"'+(stockDetailsOpen?' open':'')+'><summary><span>筛选条件</span> <span data-stock-active translate="no"></span></summary><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label>供货商<select data-stock-query="supplier">'+saleSupplierOptions()+'</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></details><label class="stock-zero-option"><input type="checkbox" data-stock-hide-zero'+(stockQuery.hideZero?' checked':'')+'> <span>隐藏零库存</span></label></div></section>'}
function wireStockFilters(box,draw){const panel=root.querySelector(".stock-filter-panel"),term=box?"boxTerm":"term",search=panel.querySelector("input"),controls=Object.fromEntries([...panel.querySelectorAll("[data-stock-query]")].map(x=>[x.dataset.stockQuery,x]));function paint(){[...controls.supplier.options].some(o=>o.value===stockQuery.supplier)||(stockQuery.supplier="");const variants=stockBySupplier(d,stockQuery.supplier).filter(stockCategoryMatches);for(const key of["color","size"]){const other=key==="color"?"size":"color",chosen=stockQuery[key],peer=stockQuery[other],filtered=variants.filter(v=>!peer||String(v[other])===peer);chosen&&!filtered.some(v=>String(v[key])===chosen)&&filtered.push({[key]:chosen}),controls[key].innerHTML=saleFacetOptions(filtered,key)}for(const[key,el]of Object.entries(controls))el.value=stockQuery[key];search.value=stockQuery[term],panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean)}panel.addEventListener("change",ev=>{const key=ev.target.dataset.stockQuery;key&&(stockQuery[key]=ev.target.value,paint(),draw())}),search.oninput=()=>{stockQuery[term]=search.value,panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean),draw()},panel.querySelector("[data-stock-clear]").onclick=()=>{stockQuery=emptyStockQuery(),paint(),draw()},paint()}
function stockRowVisible(row){
 return !stockQuery.hideZero||!(row.physical===0&&row.reserved===0&&row.available===0&&row.discounted===0);
}
function stockBoxVisible(box){
 return !stockQuery.hideZero||!(box.physical===0&&box.available===0&&box.sizes.every(s=>s.physical===0&&s.available===0));
}
function wireStockViewOptions(box,draw){
 const panel=root.querySelector(".stock-filter-panel"),details=panel.querySelector(".stock-advanced"),checkbox=panel.querySelector("[data-stock-hide-zero]"),count=panel.querySelector("[data-stock-active]");
 function paint(){
  checkbox.checked=!!stockQuery.hideZero;
  const n=["category","supplier","color","size"].filter(k=>stockQuery[k]).length;
  count.textContent=n?"("+n+")":"";
 }
 function refresh(){paint();draw();}
 details.addEventListener("toggle",()=>{stockDetailsOpen=details.open;});
 checkbox.addEventListener("change",()=>{stockQuery.hideZero=checkbox.checked;panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean);refresh();});
 wireStockFilters(box,refresh);paint();
}
function stockBoxes(){root.innerHTML=head("按箱查库存",btn("按尺码看","stock-sizes"))+stockFilterPanel(!0)+'<div id="boxList"></div>';const list=document.getElementById("boxList");let page=1;function draw(){const k=stockQuery.boxTerm.trim().toLowerCase(),orders=new Map(d.purchases.map(p=>[p.id,p])),rows=boxBalances(d).reverse().filter(b=>{var _a;if(!stockBoxVisible(b)||!stockCategoryMatches(b.variant)||stockQuery.supplier&&((_a=orders.get(b.doc))==null?void 0:_a.supplier_id)!==stockQuery.supplier||stockQuery.color&&b.variant.color!==stockQuery.color||stockQuery.size&&!b.sizes.some(v=>String(v.size)===stockQuery.size))return!1;const p=get(d,"products",b.variant.product_id);return[orderLookupText(get(d,"purchases",b.doc)),b.no+"箱",p.sku,p.name,b.variant.color,b.title].join(" ").toLowerCase().includes(k)}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),list.innerHTML='<div class="record-count">共 '+rows.length+" 箱</div>"+(rows.length?businessCardSortBar("stock-boxes",[["model","型号"],["physical","实物"],["available","可用"]])+businessListSorted("stock-boxes",rows,{model:b=>get(d,"products",b.variant.product_id).sku,physical:b=>b.physical,available:b=>b.available}).slice((page-1)*20,page*20).map(b=>boxCard(b,!0)).join(""):'<div class="empty">暂无整箱记录</div>')+'<div class="row record-paging"><button data-box-prev '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+"</small><button data-box-next "+(page===pages?"disabled":"")+">下一页</button></div>",wireBusinessListSort(list,"stock-boxes",()=>{page=1;draw()}),list.querySelector("[data-box-prev]").onclick=()=>{page--,draw()},list.querySelector("[data-box-next]").onclick=()=>{page++,draw()}}wireStockViewOptions(!0,()=>{page=1,draw()}),draw()}
function stepPurchasePrice(raw,step){
 if(![-1000,-100,100,1000].includes(step))return null;
 try{
  const unit=raw===""?0:purchaseUnitCents(raw),next=Math.max(0,unit+step);
  return next>1e11?null:String(next/100);
 }catch{return null;}
}
function previousPurchasePrices(data,supplierName){
 const supplier=data.suppliers.find(row=>row.name===String(supplierName??"").trim()&&!row.inactive_at);
 if(!supplier)return new Map();
 const orders=new Map(data.purchases.filter(row=>row.supplier_id===supplier.id&&!row.voided_at&&row.status!=="已取消").map(row=>[row.id,Date.parse(row.created_at)]));
 const variants=new Map(data.variants.map(v=>[v.id,v.product_id])),models=new Map(data.products.map(p=>[p.id,p.sku]));
 const results=new Map();
 for(const line of data.purchase_lines){
  const time=orders.get(line.purchase_id),sku=models.get(variants.get(line.variant_id));
  if(!Number.isFinite(time)||!sku)continue;
  const prior=results.get(sku);
  if(!prior||time>prior.time)results.set(sku,{time,values:new Set(),invalid:false});
  const result=results.get(sku);
  if(time!==result.time)continue;
  try{if(line.unit_cost==null||line.unit_cost==="")throw Error();result.values.add(purchaseUnitCents(line.unit_cost));}catch{result.invalid=true;}
 }
 // Only suggest a single unambiguous cost in the latest matching receipt(s); never guess across models.
 return new Map([...results].filter(([,value])=>!value.invalid&&value.values.size===1).map(([sku,value])=>[sku,[...value.values][0]]));
}
function centeredPairPriceField(name,title,attrs){
 return '<label class="pair-price-field"><span>'+e(title)+'</span><input name="'+e(name)+'" type="number" '+attrs+'></label>';
}
function pairPriceSteps(kind,fieldMarkup){
 const action=(step,label,title)=>'<button type="button" class="secondary" data-pair-price-step="'+step+'" aria-label="'+kind+title+'">'+label+'</button>';
 return action(-1000,"−10","减十元")+action(-100,"−1","减一元")+fieldMarkup+action(100,"＋1","加一元")+action(1000,"＋10","加十元");
}
function purchasePriceField(attrs){
 return '<div class="purchase-pair-price"><div class="purchase-pair-inline purchase-pair-captioned"><span class="purchase-pair-caption" aria-hidden="true">每双进价</span>'+pairPriceSteps("进价",centeredPairPriceField("cost","每双进价",attrs))+'</div>'+
  '<div class="purchase-pair-secondary"><button type="button" class="secondary" data-pair-price-clear hidden>清空进价</button>'+
  '<button type="button" class="secondary" data-pair-price-previous hidden><span>沿用上次</span> <span data-pair-price-value translate="no"></span></button></div></div>';
}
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
 const repeat=row.querySelector("[data-sale-repeat]");
 if(row._saleMatrix){repeat.hidden=false;repeat.disabled=!model||!color.value;}else repeat.hidden=!model||!color.value;
 for(const button of row.querySelectorAll("[data-sale-category]"))button.disabled=!!model&&!!button.dataset.saleCategory&&button.dataset.saleCategory!==modelCategory;
 const totals=new Map((modelVariants.get(model)||[]).map(v=>[v.id,tally(v.id)]));
 const stock=modelVariants.get(model)||[];
 const colors=[...color.options].filter(o=>o.value);
 if(row._saleMatrix)for(const option of colors)option.disabled=option.value!==color.value&&!stock.some(v=>v.color===option.value&&totals.get(v.id)>0);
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
 // 测试版统一使用同一份库存筛选选项；正式版保留现有样式。
 const otherPicker=typeof saleOtherSupplierMarkup==="function";
 host.classList.toggle("sale-supplier-with-other",otherPicker);
 host.classList.add("supplier-picker-shared");
 if(otherPicker){
  const markup=saleOtherSupplierMarkup(select,names);
  if(host._buttons!==markup){host._buttons=markup;host.innerHTML=markup;}
  return;
 }
 const items=[...select.options].map(option=>{
  const id=option.value,name=id?(names.get(id)||option.label):interfaceLanguage.translate("全部");
  const detail=id?interfaceLanguage.translate("可开 {n} 双").replace("{n}",String(counts.get(id)||0)):"";
  return {id,name,detail,selected:select.value===id,disabled:option.disabled};
 });
 const currentName=select.value&&!items.some(item=>item.id===select.value)?names.get(select.value)||"":"";
 const markup=supplierPickerMarkup("sale",items,"",currentName);
 if(host._buttons!==markup){
  const previous=host.querySelector(".supplier-tab-strip"),left=previous?.scrollLeft||0;
  const changed=host._supplierCurrent!==select.value;
  host._supplierCurrent=select.value;host._buttons=markup;host.innerHTML=markup;
  host.querySelector(".supplier-tab-strip").scrollLeft=left;
  if(changed)supplierPickerReveal(host);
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
function previousSalePrices(data,customerName,customerId){
 const name=String(customerName||"").trim(),result=new Map();
 if(!name)return result;
 let customer;try{customer=resolveSaleCustomer(data,name,customerId)}catch{return result;}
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
 const color='<div class="sale-chip-line sale-color-filter"><span class="sale-sku-label">颜色</span><select name="sale_color" data-sale-facet '+'aria-hidden="true" hidden tabindex="-1" '+'disabled>\'+saleFacetOptions([],"color","请选择颜色")+\'</select><div class="sale-chip-row" role="group" aria-label="颜色" data-sale-chip-group="color"></div></div>';
 const size='<div class="sale-chip-line sale-size-section"><div class="sale-size-header"><span class="sale-sku-label">尺码</span><p class="meta" data-hint>先选择进货型号</p></div><select name="sale_size" data-sale-facet aria-hidden="true" hidden disabled>\'+saleFacetOptions([],"size","请选择尺码")+\'</select><div class="sale-chip-row" role="group" aria-label="尺码" data-sale-chip-group="size"></div></div>';
 const condition='<div class="sale-chip-line sale-grade-filter"><span class="sale-sku-label">商品状态</span><select name="condition" '+'aria-hidden="true" hidden tabindex="-1"'+'><option>正品</option><option>折价</option></select><div class="sale-chip-row" role="group" aria-label="商品状态" data-sale-chip-group="condition"></div></div>';
 const filters=compact?'<div class="sale-compact-filters">'+category+color+condition+'</div>'+size:category+color+size+condition;
 return '<div class="formline"><div class="row"><h3>开单明细'+(compact?' <span data-sale-line-number></span>':"")+'</h3><div class="sale-line-actions"><button type="button" class="secondary" data-sale-repeat hidden>'+(compact?"同款":"加一行同款")+'</button>'+(compact?'<button type="button" class="secondary" data-sale-clear>清除</button>'+btn("移除","remove"):'<details class="sale-row-more"><summary>更多</summary><div><button type="button" class="secondary" data-sale-clear>清除筛选</button>'+btn("移除","remove")+'</div></details>')+'</div></div><div class="sale-supplier"><span class="sale-sku-label">供货商</span><select name="supplier_id" hidden aria-hidden="true" tabindex="-1">'+saleSupplierOptions(true)+'</select><div class="sale-chip-row sale-supplier-buttons" role="group" aria-label="供货商" data-sale-supplier-buttons></div></div><div class="sale-sku-control"><span class="sale-sku-label">进货型号</span><select name="sale_model" data-sale-facet tabindex="-1" aria-hidden="true" hidden>'+saleModelOptions(available)+'</select><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden><option value=""></option></select><div class="sale-sku-actions"><button type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择进货型号</span><span aria-hidden="true">▾</span></button><button type="button" class="secondary sale-intake-trigger" data-sale-intake aria-haspopup="dialog" disabled>'+(compact?"入库明细":"看入库明细")+'</button></div><p class="meta" data-sku-required role="alert" hidden>请先选择型号</p></div>'+filters+'<div class="fields">'+field("qty","双数","number",'inputmode="numeric" required min="1" step="1"')+'<div class="purchase-pair-price purchase-pair-inline sale-pair-captioned" data-sale-pair-price><span class="sale-pair-caption" aria-hidden="true">'+(compact?"销售单价 ¥":"每双售价")+'</span>'+pairPriceSteps("售价",centeredPairPriceField("price","每双售价",'inputmode="decimal" required min="0" step=".01"'))+(compact?'<div class="sale-line-subtotal"><span>小计</span><strong data-sale-subtotal>0.00</strong></div>':'')+'</div></div><details class="sale-price-reference" hidden><summary>价格参考</summary><p class="meta" data-sale-cost-hint role="status" hidden></p><p class="meta" data-sale-price-history role="status" hidden></p></details><p class="meta" data-price-warning role="status" hidden></p></div>'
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
