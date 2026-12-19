/* @shoe-part supplierStateDialog */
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

/* @shoe-part supplierRowActions */
function supplierRowActions(supplier,used){
 const action=supplier.inactive_at?"restore":used?"disable":"";
 return (action?btn(action==="restore"?"恢复使用":"停用","supplier-state:"+action+":"+supplier.id):"")
  +btn("删除","supplier-state:delete:"+supplier.id,used?"secondary":"danger");
}

/* @shoe-end */
