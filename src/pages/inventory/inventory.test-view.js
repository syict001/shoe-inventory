// @inventory supplier-names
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

// @inventory size-view
function stock(){const wh=mode==="warehouse",name=v=>wh?warehouseStockLabel(v):label(d,v);root.innerHTML=head("库存查询",wh?"":btn("按箱看","stock-boxes"))+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=wh?new Map():stockSupplierNames(d,stockQuery.supplier),supplierLabel=v=>[...(supplierNames.get(v.id)||[])].join("、"),rows=stockBySupplier(d,stockQuery.supplier).filter(v=>stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(name(v)+" "+supplierLabel(v)).toLowerCase().includes(key)),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr><th>型号</th><th>实物</th><th>锁定</th><th>可用</th><th>折价</th><th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(name(v))+(wh?"":"<small>供货商："+e(supplierLabel(v)||"未记录")+"</small>")+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情",(wh?"wh-stock:":"detail:variant:")+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockFilters(!1,()=>{page=1,draw()}),draw()}
