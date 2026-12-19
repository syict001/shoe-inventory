/* @shoe-part purchaseSupplierControls */
const basePartyPicker=partyPicker,baseWirePartyPicker=wirePartyPicker;
partyPicker=function(buy){
 if(!buy)return basePartyPicker(false);
 return '<div class="party-picker"><label for="partyInput">供货商名称</label>'+
  '<div class="purchase-supplier-bar"><div data-purchase-suppliers role="group" aria-label="选择供货商"></div>'+
  '<button type="button" class="secondary" data-purchase-supplier-history disabled>交易记录</button></div>'+
  '<input id="partyInput" name="party" required autocomplete="off" maxlength="120" placeholder="点选供货商，或手填名称">'+
  '</div>';
};
wirePartyPicker=function(form,buy){
 if(!buy)return baseWirePartyPicker(form,false);
 const input=form.elements.party,host=form.querySelector("[data-purchase-suppliers]"),history=form.querySelector("[data-purchase-supplier-history]");
 const all=orderedSuppliers(d.suppliers),suppliers=all.filter(p=>!p.inactive_at);
 const used=new Set(["全部","All"]),codes=new Map(all.map(s=>[s.id,saleSupplierCode(s.name,used)]));
 const byId=new Map(suppliers.map(s=>[String(s.id),s]));
 host.innerHTML=suppliers.map(p=>'<span class="sale-supplier-slot" data-sale-supplier-full="'+e(p.name)+'" title="'+e(p.name)+'" translate="no">'+
  '<button type="button" class="secondary" data-purchase-supplier-id="'+e(p.id)+'" aria-label="'+e(p.name)+
  '" aria-pressed="false">'+e(codes.get(p.id))+'</button></span>').join("");
 if(!suppliers.length)host.innerHTML='<small class="meta">没有可选供货商，可手填名称。</small>';
 const active=()=>d.suppliers.find(s=>s.name===input.value.trim());
 function paint(){
  const selected=active();history.disabled=!selected;
  for(const b of host.querySelectorAll("[data-purchase-supplier-id]"))
   b.setAttribute("aria-pressed",String(b.dataset.purchaseSupplierId===String(selected?.id??"")));
 }
 host.addEventListener("click",ev=>{
  const b=ev.target.closest("[data-purchase-supplier-id]"),selected=b&&byId.get(b.dataset.purchaseSupplierId);
  if(!selected)return;
  input.value=selected.name;draftTouched=true;
  input.dispatchEvent(new Event("input",{bubbles:true}));
  input.dispatchEvent(new Event("change",{bubbles:true}));
 });
 input.addEventListener("input",paint);input.addEventListener("change",paint);
 history.onclick=()=>{const p=active();if(p)showPurchaseSupplierHistory(p);};
 wireSaleSupplierHold(form);paint();
 // Pending purchase drafts restore their form values after initial wiring.
 Promise.resolve().then(()=>{if(form.isConnected)paint();});
};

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
/* @shoe-end */
