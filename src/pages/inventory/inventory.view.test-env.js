/* @shoe-part stock */
function stock(){const wh=mode==="warehouse",name=v=>wh?warehouseStockLabel(v):label(d,v);root.innerHTML=head("库存查询",btn("按箱看","stock-boxes"))+stockFilterPanel(!1)+'<div id="stocklist"></div>';let page=1;const draw=()=>{const key=stockQuery.term.trim().toLowerCase(),supplierNames=wh?new Map():stockSupplierNames(d,stockQuery.supplier),supplierLabel=v=>wh?(v.by_supplier||[]).map(row=>d.suppliers.find(s=>s.id===row.id)?.name).filter(Boolean).join("、"):[...(supplierNames.get(v.id)||[])].join("、"),rows=stockBySupplier(d,stockQuery.supplier).filter(v=>stockCategoryMatches(v)&&(!stockQuery.color||v.color===stockQuery.color)&&(!stockQuery.size||String(v.size)===stockQuery.size)&&(name(v)+" "+supplierLabel(v)).toLowerCase().includes(key)),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),document.getElementById("stocklist").innerHTML='<div class="record-count">共 '+rows.length+" 个规格 · 可用 "+rows.reduce((n,v)=>n+v.available,0)+" 双</div>"+(rows.length?"":'<p class="empty">没有符合条件的库存</p>')+'<div class="scroll record-list"><table><thead><tr><th>型号</th><th>实物</th><th>锁定</th><th>可用</th><th>折价</th><th></th></tr></thead><tbody>'+rows.slice((page-1)*20,page*20).map(v=>"<tr><td>"+e(name(v))+"<small>供货商："+e(supplierLabel(v)||(wh&&!warehouseSnapshot.supplierDataReady?"暂未加载":"未记录"))+"</small>"+"</td><td>"+v.physical+"</td><td>"+v.reserved+"</td><td><b>"+v.available+"</b></td><td>"+v.discounted+"</td><td>"+btn("详情",(wh?"wh-stock:":"detail:variant:")+v.id)+"</td></tr>").join("")+'</tbody></table></div><div class="row record-paging"><button id="stockPrev" '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+'</small><button id="stockNext" '+(page===pages?"disabled":"")+">下一页</button></div>",document.getElementById("stockPrev").onclick=()=>{page--,draw()},document.getElementById("stockNext").onclick=()=>{page++,draw()}};wireStockFilters(!1,()=>{page=1,draw()}),draw()}
/* @shoe-part warehouseStockBoxes */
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
    if(!all.has(id))all.set(id,{summary,sizes:new Map(),physical:0,available:0});
    const group=all.get(id);
    group.physical+=lot.physical;group.available+=lot.available;
    group.sizes.set(row.size,(group.sizes.get(row.size)||0)+lot.physical);
   }
  }
  const rows=[...all.values()],pages=Math.max(1,Math.ceil(rows.length/15));page=Math.min(pages,page);
  host.innerHTML='<div class="record-count">共 '+rows.length+' 箱</div>'+(rows.length?rows.slice((page-1)*15,page*15).map(row=>
   '<div class="record"><b>'+e(row.summary)+'</b><p>'+e([...row.sizes].map(([size,qty])=>size+' 码×'+qty).join(' · '))+
   '</p><small>实物 '+row.physical+' · 可用 '+row.available+' 双</small></div>').join(""):'<div class="empty">没有符合条件的箱库存</div>')+
   (pages>1?'<div class="row record-paging"><button id="whBoxPrev" '+(page===1?'disabled':'')+'>上一页</button><small>'+page+' / '+pages+'</small><button id="whBoxNext" '+(page===pages?'disabled':'')+'>下一页</button></div>':'');
  const prev=host.querySelector("#whBoxPrev"),next=host.querySelector("#whBoxNext");
  if(prev)prev.onclick=()=>{page--;draw();};if(next)next.onclick=()=>{page++;draw();};
 }
 wireStockFilters(true,()=>{page=1;draw();});draw();
}
/* @shoe-end */
