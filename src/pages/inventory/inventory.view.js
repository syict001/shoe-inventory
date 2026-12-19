/* @shoe-part boxCard */
function boxCard(box,includeDoc=!1){const v=box.variant,p=get(d,"products",v.product_id);return'<div class="record box-record"><div class="row"><b>'+e(orderNumber(get(d,"purchases",box.doc))+" · 第 "+box.no+" 箱")+"</b><small>实物 "+box.physical+" · 可用 "+box.available+" 双</small></div><p>"+e(p.sku+" · "+p.name+" · "+v.color+" · "+box.title)+'</p><div class="meta">'+e(box.sizes.map(s=>s.size+"码×"+s.physical).join(" · "))+"</div>"+(includeDoc?btn("采购详情","detail:purchase:"+box.doc):"")+"</div>"}
/* @shoe-part stockFilterPanel */
function stockFilterPanel(box){const name=box?"boxTerm":"term",id=box?"boxSearch":"search",placeholder=box?"单号、型号、鞋名、颜色或箱号":"型号、鞋名、颜色或尺码";return'<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row"><input id="'+id+'" aria-label="库存关键词" placeholder="'+placeholder+'" value="'+e(stockQuery[name])+'"><button type="button" class="secondary" data-stock-clear>清除筛选</button></div><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label>供货商<select data-stock-query="supplier">'+saleSupplierOptions()+'</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></section>'}
/* @shoe-part wireStockFilters */
function wireStockFilters(box,draw){const panel=root.querySelector(".stock-filter-panel"),term=box?"boxTerm":"term",search=panel.querySelector("input"),controls=Object.fromEntries([...panel.querySelectorAll("[data-stock-query]")].map(x=>[x.dataset.stockQuery,x]));function paint(){[...controls.supplier.options].some(o=>o.value===stockQuery.supplier)||(stockQuery.supplier="");const variants=stockBySupplier(d,stockQuery.supplier).filter(stockCategoryMatches);for(const key of["color","size"]){const other=key==="color"?"size":"color",chosen=stockQuery[key],peer=stockQuery[other],filtered=variants.filter(v=>!peer||String(v[other])===peer);chosen&&!filtered.some(v=>String(v[key])===chosen)&&filtered.push({[key]:chosen}),controls[key].innerHTML=saleFacetOptions(filtered,key)}for(const[key,el]of Object.entries(controls))el.value=stockQuery[key];search.value=stockQuery[term],panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean)}panel.addEventListener("change",ev=>{const key=ev.target.dataset.stockQuery;key&&(stockQuery[key]=ev.target.value,paint(),draw())}),search.oninput=()=>{stockQuery[term]=search.value,panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean),draw()},panel.querySelector("[data-stock-clear]").onclick=()=>{stockQuery=emptyStockQuery(),paint(),draw()},paint()}
/* @shoe-part stockBoxes */
function stockBoxes(){root.innerHTML=head("按箱查库存",btn("按尺码看","stock-sizes"))+stockFilterPanel(!0)+'<div id="boxList"></div>';const list=document.getElementById("boxList");let page=1;function draw(){const k=stockQuery.boxTerm.trim().toLowerCase(),orders=new Map(d.purchases.map(p=>[p.id,p])),rows=boxBalances(d).reverse().filter(b=>{var _a;if(!stockCategoryMatches(b.variant)||stockQuery.supplier&&((_a=orders.get(b.doc))==null?void 0:_a.supplier_id)!==stockQuery.supplier||stockQuery.color&&b.variant.color!==stockQuery.color||stockQuery.size&&!b.sizes.some(v=>String(v.size)===stockQuery.size))return!1;const p=get(d,"products",b.variant.product_id);return[orderLookupText(get(d,"purchases",b.doc)),b.no+"箱",p.sku,p.name,b.variant.color,b.title].join(" ").toLowerCase().includes(k)}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),list.innerHTML='<div class="record-count">共 '+rows.length+" 箱</div>"+(rows.length?rows.slice((page-1)*20,page*20).map(b=>boxCard(b,!0)).join(""):'<div class="empty">暂无整箱记录</div>')+'<div class="row record-paging"><button data-box-prev '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+"</small><button data-box-next "+(page===pages?"disabled":"")+">下一页</button></div>",list.querySelector("[data-box-prev]").onclick=()=>{page--,draw()},list.querySelector("[data-box-next]").onclick=()=>{page++,draw()}}wireStockFilters(!0,()=>{page=1,draw()}),draw()}
/* @shoe-part stock */
function stock(){root.innerHTML=head("库存查询",btn("按箱看","stock-boxes"))+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=stockSupplierNames(d,stockQuery.supplier),rows=stockBySupplier(d,stockQuery.supplier).filter(v=>stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(label(d,v)+" "+[...(supplierNames.get(v.id)||[])].join(" ")).toLowerCase().includes(key)),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr><th>型号</th><th>实物</th><th>锁定</th><th>可用</th><th>折价</th><th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(label(d,v))+stockSupplierBadge(supplierNames.get(v.id))+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情","detail:variant:"+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockFilters(!1,()=>{page=1,draw()}),draw()}
/* @shoe-part openStockAdjustment */
function openStockAdjustment(id){
 const supply=screen==="stock"?stockQuery.supplier:"",source=lotSupplierLookup(d);
 const options=lots(d).filter(m=>m.variant_id===id&&(!supply||source(m.lot_id)===supply)).map(m=>{
  const purchaseLine=d.purchase_lines.find(l=>l.id===m.purchase_line_id),purchase=d.purchases.find(p=>p.id===purchaseLine?.purchase_id);
  const supplier=d.suppliers.find(s=>s.id===source(m.lot_id));
  const name=[purchase?orderNumber(purchase):"退货回库",purchaseLine?.box_no?"第 "+purchaseLine.box_no+" 箱":"",supplier?.name,dt(m.created_at),m.condition,fmt(m.unit_cost)+"/双","可用 "+m.available+" 双",m.lot_id.slice(0,8)].filter(Boolean).join(" · ");
  return '<option value="'+e(m.lot_id)+'">'+e(name)+'</option>';
 }).join("");
 if(!options){appAlert("没有可供调整的原批次，请先办理采购入库或退货入库。");return}
 correctionDialog("库存盘亏调整",'<p class="meta">登记盘点后发现的短少数量，沿用该批次成本，单独记流水。不修改原采购或销售，也不会扣减待发货锁定库存。</p><label>库存批次<select name="lot" required><option value="">请选择库存批次</option>'+options+
  '</select></label><label>调整数量（双）<input name="count" type="number" inputmode="numeric" min="1" max="1000000" step="1" required></label>',
  f=>adjustStockLot(d,id,f.lot.value,f.count.value,f.reason.value,supply),"variant",id);
}


/* @shoe-part warehouseStockLabel */
function warehouseStockLabel(v){return warehouseDesc(warehouseSnapshot.stock[Number(v.id.slice(2))]);}

/* @shoe-part warehouseStockDetail */
function warehouseStockDetail(id){
 const raw=warehouseSnapshot.stock[Number(id.slice(2))];if(!raw)return;
 const row=stockBySupplier(d,stockQuery.supplier).find(x=>x.id===id)||raw;
 const names=(row.by_supplier||[]).map(x=>d.suppliers.find(s=>s.id===x.id)?.name).filter(Boolean);
 const lots=(raw.lots||[]).filter(x=>!stockQuery.supplier||x.supplier_id===stockQuery.supplier);
 const batches=lots.length?'<h3>库存批次</h3>'+lots.map(x=>'<div class="record"><b>'+e(x.supplier_name||"未记录供货商")+'</b><p>'+
  e([x.purchase_no,x.box_no?"第 "+x.box_no+" 箱":"",x.arrival?recordDateKey(x.arrival):"",x.condition].filter(Boolean).join(" · "))+
  '</p><small>实物 '+e(x.physical)+' · 锁定 '+e(x.reserved)+' · 可用 '+e(x.available)+' 双</small></div>').join(""):"";
 dlg.innerHTML='<style>#detail .detail-field{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee}#detail .detail-field b{text-align:right;overflow-wrap:anywhere}</style><div class="row"><h2>库存商品详情</h2>'+btn("关闭","close")+'</div><p><b>'+e(warehouseDesc(row))+'</b></p>'+
 warehouseDetailField("供货商",names.join("、")||(warehouseSnapshot.supplierDataReady?"未记录":"暂未加载"))+
 warehouseDetailField("鞋类",row.category)+warehouseDetailField("实物库存",row.physical+" 双")+
 warehouseDetailField("锁定库存",row.reserved+" 双")+warehouseDetailField("可用库存",row.available+" 双")+
 warehouseDetailField("折价库存",row.discounted+" 双")+warehouseDetailField("库存成本","***")+batches;
 dlg.showModal();
}


/* @shoe-end */
