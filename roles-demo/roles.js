"use strict";
const byId=id=>document.getElementById(id);
const login=byId("login"),workspace=byId("workspace"),content=byId("content"),status=byId("status");
const params=new URLSearchParams(location.search);
if(params.get("role")==="owner")location.replace("../v3-test/?entry=owner");
byId("entry-version").textContent="测试版";
let role=null,shipped=false,warehouseTab="pick";
const titles={warehouse:"库房"};
const stock=[
 {model:"BL-101",color:"黑色",size:"40",onHand:12,reserved:2},
 {model:"BL-101",color:"黑色",size:"41",onHand:8,reserved:1}
];
function row(label,value){return '<div class="row line"><span>'+label+'</span><strong>'+value+'</strong></div>';}
function panel(title,markup){return '<section class="card"><h2>'+title+'</h2>'+markup+'</section>';}
function warehouseStock(query=""){
 const key=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return stock.filter(x=>key.every(k=>[x.model,x.color,x.size].join(" ").toLowerCase().includes(k)))
 .map(x=>row(x.model+" · "+x.color+" · "+x.size,"可用 "+(x.onHand-x.reserved)+" · 在库 "+x.onHand)).join("")||'<p>没有匹配的库存。</p>';
}
function warehouseView(){
 const active=key=>warehouseTab===key;
 const tabs='<div class="wh-tabs" role="group" aria-label="仓库功能">'+[["pick","配货发货"],["stock","查库存"]].map(([key,label])=>
 '<button type="button" data-wh-tab="'+key+'" aria-pressed="'+active(key)+'"'+(active(key)?'':' class="secondary"')+'>'+label+'</button>').join("")+'</div>';
 return tabs+(active("stock")?
 panel("查库存（样例）",'<label class="wh-search-label" for="wh-search">型号、颜色或尺码</label><input type="search" id="wh-search" class="wh-search" placeholder="例如 BL-101 或 40"><div id="wh-stock-results" aria-live="polite">'+warehouseStock()+'</div>')+
 '<p>可用数已扣掉预留；发货后在库数减少。</p>':
 panel("配货 / 发货（样例）",row("配货单 PK-样例-001",shipped?"已发货":"待发货")+
 row("BL-101 · 黑色 · 40","2 双")+row("BL-101 · 黑色 · 41","1 双")+
 (shipped?"":'<button id="ship" type="button">确认发货</button>'))+
 '<p>这里仅模拟发货，不会提交给服务器。</p>');
}
function render(){
 byId("title").textContent=titles[role]||"";
 content.innerHTML=warehouseView();
 if(role==="warehouse"){
  content.querySelectorAll("[data-wh-tab]").forEach(button=>{button.onclick=()=>{
   if(warehouseTab===button.dataset.whTab)return;
   const next=button.dataset.whTab;warehouseTab=next;render();
   content.querySelector('[data-wh-tab="'+next+'"]').focus({preventScroll:true});
  };});
  const search=byId("wh-search");
  if(search)search.oninput=()=>{byId("wh-stock-results").innerHTML=warehouseStock(search.value);};
 }
 const ship=byId("ship");
 if(ship)ship.onclick=()=>{
  if(role!=="warehouse"||shipped)return;
  for(const item of stock){item.onHand-=item.reserved;item.reserved=0;}
  shipped=true;render();status.textContent="样例已发货，在库数量已更新。";
 };
}
function enter(selected){
 if(!Object.prototype.hasOwnProperty.call(titles,selected))return;
 role=selected;warehouseTab="pick";login.hidden=true;workspace.hidden=false;status.textContent="";byId("warehouse-header").hidden=false;byId("workspace-notice").hidden=false;render();byId("switch").focus();
}
const loginForm=byId("warehouse-login");
loginForm.onsubmit=ev=>{
 ev.preventDefault();
 const username=loginForm.elements.username.value.trim(),password=loginForm.elements.password.value;
 if((username||password)&&(username!=="warehouse-demo"||password!=="WarehouseDemo2026!")){
  byId("warehouse-login-status").textContent="用户名或密码不正确。";
  return;
 }
 loginForm.reset();byId("warehouse-login-status").textContent="";enter("warehouse");
};
byId("switch").onclick=()=>{
 role=null;content.replaceChildren();status.textContent="";workspace.hidden=true;
 byId("warehouse-header").hidden=true;byId("workspace-notice").hidden=true;login.hidden=false;loginForm.elements.username.focus();
};
