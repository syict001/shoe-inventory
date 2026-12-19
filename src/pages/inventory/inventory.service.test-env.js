/* @shoe-part stockBySupplier */
function stockBySupplier(data,supplier=""){if(mode==="warehouse")return data.variants.flatMap((v,i)=>{
const entry=warehouseSnapshot.stock[i],parts=entry.by_supplier||[];
if(!supplier)return [{...v,...entry}];
const match=parts.find(row=>row.id===supplier);
return match?[{...v,...entry,physical:match.physical,reserved:match.reserved,available:match.available,discounted:match.discounted,by_supplier:[match]}]:[];
});const variants=new Map(data.variants.map(v=>[v.id,v])),stock2=new Map,source=supplier?lotSupplierLookup(data):null,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));function row(id){const v=variants.get(id);return v?(stock2.has(id)||stock2.set(id,{...v,physical:0,reserved:0,available:0,discounted:0}),stock2.get(id)):null}if(!supplier)for(const v of data.variants)row(v.id);for(const m of data.inventory_movements){if(source&&source(m.lot_id)!==supplier)continue;const a=row(m.variant_id);a&&(a.physical+=m.qty_delta,a.available+=m.qty_delta,m.condition==="折价"&&(a.discounted+=m.qty_delta))}for(const l of data.sale_lines){if(!pending.has(l.sale_id)||source&&source(l.lot_id)!==supplier)continue;const a=row(l.variant_id);a&&(a.reserved+=l.qty,a.available-=l.qty,l.condition==="折价"&&(a.discounted-=l.qty))}return[...stock2.values()]}
/* @shoe-end */
