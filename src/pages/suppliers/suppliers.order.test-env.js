/* @shoe-part supplierOrder */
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
/* @shoe-end */
