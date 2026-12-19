/* @shoe-part partiesPage */
function partiesPage(table){
 const customer=table==="customers",label2=customer?"客户":"供货商",ratings=customer?buildCustomerRatings(d):null;
 root.innerHTML=head(label2+"管理",(customer?"":'<button type="button" class="secondary" data-open-supplier-order>排序</button>')+btn("新增"+label2,"partynew:"+table,""))+'<div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers",customer?"":"secondary")+btn("供货商管理","suppliers",customer?"secondary":"")+'</div><div class="panel record-filters"><label>搜索'+label2+'<input id="partySearch" placeholder="'+(customer?"名称、联系人、电话、地址或微信":"名称、联系人、电话或地址")+'"></label>'+'<label>状态<select id="'+(customer?"customerListFilter":"supplierListFilter")+'"><option value="all">全部</option><option value="active">正常</option><option value="inactive">已停用</option></select></label>'+(customer?'<div id="customerRegionFilters" class="customer-region-filters"></div>':'')+'</div><div id="partyList"></div>';
 if(!customer)root.querySelector("[data-open-supplier-order]").onclick=showSupplierOrder;
 if(customer)root.querySelector(".record-filters").insertAdjacentHTML("beforeend",customerRatingHelp());
 const search=document.getElementById("partySearch"),state=document.getElementById(customer?"customerListFilter":"supplierListFilter"),list=document.getElementById("partyList");
 if(state)state.value=customer?customerListFilter:supplierListFilter;
 const regionSelection=customer?wireCustomerRegionFilters(document.getElementById("customerRegionFilters"),d.customers,()=>draw()):{};
 const draw=()=>{
  const key=search.value.trim().toLowerCase(),phoneKey=key.replace(/[\s()+\-]/g,""),byPhone=/^[0-9]{2,}$/.test(phoneKey),linked=customer?new Set(d.sales.map(o=>o.customer_id)):supplierReferences(d),listFilter=customer?customerListFilter:supplierListFilter;
  const rows=(customer?d[table]:orderedSuppliers(d[table])).filter(c=>(!customer||customerRegionMatches(c,regionSelection))&&(listFilter==="all"||(listFilter==="inactive"?!!c.inactive_at:!c.inactive_at))&&([c.name,c.contact,c.phone,c.recipient,c.delivery_address,c.address,c.notes,...(customer?[c.wechat_id,c.wechat_nickname]:[])].join(" ").toLowerCase().includes(key)||(customer&&byPhone&&(c.phone||"").replace(/[^0-9]/g,"").includes(phoneKey))));
  if(customer)rows.sort((a,b)=>(ratings.get(b.id)?.stars||0)-(ratings.get(a.id)?.stars||0)||a.name.localeCompare(b.name,"zh-CN"));
  list.innerHTML='<div class="record-count">共 '+rows.length+" 条</div>"+(rows.length?'<div class="record-list"><table><thead><tr><th>名称</th><th>联系人/电话</th><th>地址</th><th>操作</th></tr></thead><tbody>'+rows.map(c=>{
   const used=linked?.has(c.id),action=c.inactive_at?"restore":used?"disable":"delete",actionLabel=action==="restore"?"恢复使用":action==="disable"?"停用":"删除";
   const actions=customer?btn(actionLabel,"customer-state:"+action+":"+c.id,action==="delete"?"danger":"secondary"):supplierRowActions(c,used);
   return '<tr><td><b>'+e(c.name)+'</b>'+(c.inactive_at?'<small>已停用</small>':'')+(customer?customerRatingBadge(ratings.get(c.id)):"")+'</td><td>'+e(c.contact||c.recipient||"—")+'<small>'+phoneDialDisplay(c.phone)+'</small>'+(customer?customerWechatDisplay(c):"")+'</td><td>'+e((customer?c.delivery_address:c.address)||"未填写")+'</td><td>'+(customer?btn("交易记录","customer-transactions:"+c.id):"")+btn("编辑","partyedit:"+table+":"+c.id)+actions+'</td></tr>';
  }).join("")+'</tbody></table></div>':'<div class="empty">暂无匹配资料</div>');
 };
 if(customer)list.addEventListener("click",ev=>{const button=ev.target.closest("[data-copy-customer-wechat]");if(button)copyCustomerWechat(button);});
 search.oninput=draw;if(state)state.onchange=()=>{if(customer)customerListFilter=state.value;else supplierListFilter=state.value;draw()};draw();
}

/* @shoe-end */
