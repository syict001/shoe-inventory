/* @shoe-part correctPurchaseNote */
function correctPurchaseNote(data,id,next,reason){
 return atomic(data,x=>{
  const p=get(x,"purchases",id),note=String(next??"").trim(),why=word(reason),previous=p.notes??"";
  check(note.length<=300,"备注最多 300 字");check(note!==previous,"备注没有变化");
  p.notes=note;p.note_corrections=[...(p.note_corrections??[]),{previous,next:note,reason:why,created_at:stamp()}];
  return id;
 });
}

/* @shoe-part purchase */
function purchase(d2,{supplier,lines,memo="",paid=0,presets=[]}){return atomic(d2,x=>{rememberBoxPresets(x,presets),check(lines.length>0,"请添加进货明细");const p=party(x,"suppliers",supplierPurchaseName(x,supplier)),head2=addOrder(x,"purchases","JH",{supplier_id:p.id,notes:String(memo).slice(0,300)});let total=0;for(const r of lines){const v=variant(x,r),q=qty(r.qty),cost=amount(r.cost),l=add(x,"purchase_lines",{purchase_id:head2.id,variant_id:v.id,qty:q,unit_cost:cost,...r.box_no?{box_no:r.box_no,box_title:r.box_title}:{}});total+=q*cost,add(x,"inventory_movements",{lot_id:l.id,variant_id:v.id,purchase_line_id:l.id,qty_delta:q,unit_cost:cost,condition:"正品"})}return paid=amount(paid),check(paid<=money(total),"付款不能超过采购金额"),paid&&add(x,"payments",{purchase_id:head2.id,amount:paid,direction:"支出"}),captureOriginalReceipt(x,"purchase",head2.id),head2.id})}
/* @shoe-part validRun */
function validRun(sizes,counts){return Array.isArray(sizes)&&sizes.length===5&&[BOX_WOMEN,BOX_MEN].some(range=>range.every((n,i)=>n===sizes[i]))&&Array.isArray(counts)&&counts.length===5&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999)&&counts.some(n=>n>0)}
/* @shoe-part sizeRun */
function sizeRun(sizes,counts){return check(validRun(sizes,counts),"请至少填一个尺码的双数"),check(counts.every(n=>n<=BOX_SIZE_MAX),"每箱每个尺码最多 20 双，请调整配码。"),sizes.map((size,i)=>({size:String(size),qty:counts[i]})).filter(row=>row.qty)}
/* @shoe-part checkedBoxRun */
function checkedBoxRun(sizes,counts,capacity){
  const run=sizeRun(sizes,counts);
  check(capacity===20||capacity===30,"每箱规格只能选 20 双或 30 双。");
  check(boxQty(counts)===capacity,"配码合计必须等于所选的每箱双数。");
  return run;
}

/* @shoe-part purchaseUnitCents */
function purchaseUnitCents(raw){const str=String(raw??"").trim();check(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(str),"请输入非负金额，最多两位小数。");const [whole,fraction=""]=str.split("."),value=Number(whole)*100+Number(fraction.padEnd(2,"0"));check(Number.isSafeInteger(value)&&value<=1e11,"金额超出范围。");return value}

/* @shoe-part purchaseDraftLineCents */
function purchaseDraftLineCents(row){
  const pick=row.boxChoice,quantity=row.hasAttribute("data-box-row")?(pick?pick.boxes*boxQty(pick.counts):0):(Number(row.querySelector("[name=qty]").value)||0);
  return quantity*cents(Number(row.querySelector("[name=cost]").value)||0);
}

/* @shoe-part purchaseProjectedLineCents */
function purchaseProjectedLineCents(row){
 const unit=row.querySelector("[name=cost]");
 if(!unit||!unit.value||unit.validity.badInput)return 0;
 try{
  const price=purchaseUnitCents(unit.value);
  if(row.hasAttribute("data-box-row")){
   const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent);
   return (capacity===20||capacity===30)&&Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX?price*capacity*boxes:0;
  }
  const count=Number(row.querySelector("[name=qty]").value);
  return Number.isSafeInteger(count)&&count>0&&count<=1e6?price*count:0;
 }catch(err){return 0;}
}

/* @shoe-part expandPurchaseBoxes */
function expandPurchaseBoxes(groups){const lines=[],presets=[];let boxNo=0;for(const row of groups){if(!row.box){lines.push(row);continue}const{sizes,counts,boxes,title,presetName,capacity}=row.box;check(Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX,"每组箱数须为 1–99");const run=checkedBoxRun(sizes,counts,capacity),boxTitle=word(title),unit=purchaseUnitCents(row.cost)/100;presetName&&presets.push({title:word(presetName),sizes,counts,...shoeCategories.includes(row.category)?{category:row.category}:{}});for(let i=0;i<boxes;i++){boxNo++;for(const item of run)lines.push({sku:row.sku,name:row.name,color:row.color,cost:unit,category:row.category,brand:row.brand,size:item.size,qty:item.qty,box_no:boxNo,box_title:boxTitle})}}return check(boxNo<=BOX_MAX,"一张进货单最多登记 99 箱，请分单入库"),{lines,presets}}
/* @shoe-part rememberBoxPresets */
function rememberBoxPresets(data,presets){if(!presets.length)return;const shop=data.shops[0],saved=Array.isArray(shop.box_presets)?shop.box_presets.slice():[];for(const p of presets){const prev=saved.find(x=>x.title===p.title);if(prev){check(JSON.stringify([prev.sizes,prev.counts])===JSON.stringify([p.sizes,p.counts]),"箱型名称已存在，请换一个名称");continue}check(saved.length<30,"已保存 30 个箱型，请取消保存新箱型"),saved.push(p)}shop.box_presets=saved}
/* @shoe-part purchaseWithExtras */
function purchaseWithExtras(data,draft,photo){
 const id=purchase(data,draft);
 if(Number(draft.paid)>0){const cash=data.payments.find(p=>p.purchase_id===id);if(cash)cash.method=draft.method||"未记录"}
 if(photo)add(data,"attachments",{business_type:"purchase",business_id:id,storage_path:"local-preview",photo});
 return id;
}

/* @shoe-part purchaseDrafts */
function purchaseDrafts(data){return data.shops[0]?.purchase_drafts||[]}

/* @shoe-part supplierOrderText */
function supplierOrderText(info){
 const name=value=>String(value??"").replace(/[\r\n\t]+/g," ").trim();
 const tr={head:"百玲鞋业订货单"};
 let boxes=0,pairs=0,total=0;
 const lines=info.lines.flatMap((line,i)=>{
  const count=Number(line.boxes),perBox=Number(line.perBox),unit=purchaseUnitCents(line.unit),n=count*perBox,amount=n*unit;
  check(Number.isSafeInteger(count)&&count>=1&&count<=99,"箱数请填 1 到 99 的整数。");
  check(Number.isSafeInteger(perBox)&&perBox>=1&&perBox<=99,"每箱双数请填 1 到 99 的整数。");
  boxes+=count;pairs+=n;total+=amount;
  check(Number.isSafeInteger(total),"订货金额超出范围。");
  return [(i+1)+". "+word(name(line.sku))+" · "+word(name(line.color)),
   "   "+count+" 箱 × "+perBox+" 双 = "+n+" 双 · "+fmt(unit/100)+"/双",
   "   小计 "+fmt(amount/100),...(name(line.sizes)?["   配码："+name(line.sizes)]:[])];
 });
 check(lines.length>0,"请添加一条订货明细。");
 return [info.test?"百玲鞋业订货单（测试）":tr.head,"供货商："+word(name(info.supplier)),"订货日期："+beijingDateKey(info.when),
  ...(info.test?["仅供测试，请勿用来实际订货。"]:[]),...(info.arrival?["希望到货："+name(info.arrival)]:[]),"",
  ...lines,"","合计："+boxes+" 箱 · "+pairs+" 双 · "+fmt(total/100),...(name(info.memo)?["备注："+name(info.memo)]:[])].join("\n");
}

/* @shoe-part supplierOrderModels */
function supplierOrderModels(data,supplierId){
 const ids=new Set(data.purchases.filter(p=>p.supplier_id===supplierId).map(p=>p.id));
 const productByVariant=new Map(data.variants.map(v=>[v.id,v.product_id]));
 const productIds=new Set(data.purchase_lines.filter(l=>ids.has(l.purchase_id)).map(l=>productByVariant.get(l.variant_id)));
 return data.products.filter(p=>productIds.has(p.id)).sort((a,b)=>String(a.sku).localeCompare(String(b.sku),"zh-CN",{numeric:true}));
}

/* @shoe-part deletePendingPurchase */
function deletePendingPurchase(id){
 if(saving||!mayLeaveDraft())return;
 const pending=purchaseDrafts(d).find(p=>p.id===id);
 if(!pending||!appConfirm("确定删除这张待入库单？不会影响库存或付款。"))return;
 act(()=>atomic(d,x=>{
  const drafts=purchaseDrafts(x),current=drafts.find(p=>p.id===id);
  check(current&&current.updated_at===pending.updated_at,"这张待入库单已被修改或入库，请返回重新打开。");
  x.shops[0].purchase_drafts=drafts.filter(p=>p.id!==id);
 }),null,()=>{draftTouched=false});
}

/* @shoe-part savePendingPurchase */
function savePendingPurchase(data,base,id,draft,groups,photo,intake){
 return atomic(data,x=>{
  const saved=purchaseDrafts(x),current=saved.find(r=>r.id===id);
  if(base)check(current&&current.updated_at===base.updated_at,"这张待入库单已被修改或入库，请返回重新打开。");
  else check(!current,"这张待入库单已保存，请返回重新打开。");
  if(intake){
   const newId=purchaseWithExtras(x,draft,photo),p=get(x,"purchases",newId);
   if(current){p.pending_doc_no=current.doc_no;p.ordered_at=current.created_at;}
   p.pending_purchase_id=id;
   x.shops[0].purchase_drafts=saved.filter(r=>r.id!==id);
   return newId;
  }
  check(base||saved.length<25,"待入库单最多 25 张，请先处理已有单据。");
  purchaseWithExtras(appCloneData(x),draft,photo);
  const time=stamp();
  const doc_no=current?.doc_no||("CG-"+orderPrefix("JH",time).split("-")[1]+"-"+id.replace(/-/g,"").slice(0,8).toUpperCase());
  const record={id,doc_no,created_at:current?.created_at||time,updated_at:appRandomUUID(),supplier:draft.supplier,paid:draft.paid,auto_paid:draft.autoPaid===true,memo:draft.memo,method:draft.method,groups:appCloneData(groups),photo};
  x.shops[0].purchase_drafts=[...saved.filter(r=>r.id!==id),record];
  return id;
 });
}

/* @shoe-end */
