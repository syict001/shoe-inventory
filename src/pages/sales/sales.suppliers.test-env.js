/* @shoe-part refreshEligibleSuppliers */
function refreshEligibleSuppliers(row,allLots,remaining,source){
 const select=row.querySelector("[name=supplier_id]"),current=select.value;
 const counts=new Map();
  for(const lot of allLots){
   const id=source(lot.lot_id),qty=remaining.get(lot.lot_id)||0;
   if(id&&qty>0)counts.set(id,(counts.get(id)||0)+qty);
  }
  const list=orderedSuppliers(d.suppliers);
  const countText=qty=>interfaceLanguage.translate("可开 {n} 双").replace("{n}",String(qty));
 const html='<option value="">全部供货商</option>'+list.map(s=>'<option value="'+e(s.id)+'"'+(counts.has(s.id)?"":" disabled")+'>'+e(shortSaleSupplier(s.name)+" · "+countText(counts.get(s.id)||0))+"</option>").join("");
 if(select._supplierOptions!==html){select._supplierOptions=html;select.innerHTML=html;select.value=current}
 paintSaleSupplierButtons(row,select,counts);
}

/* @shoe-end */
