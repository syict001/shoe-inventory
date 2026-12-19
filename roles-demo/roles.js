"use strict";
const byId=id=>document.getElementById(id);
const login=byId("login"),workspace=byId("workspace"),content=byId("content"),status=byId("status");
const params=new URLSearchParams(location.search);
byId("entry-version").textContent="测试版 · 角色试用";
let role=null,shipped=false;
const titles={owner:"店主试用",warehouse:"仓库试用"};
const stock=[
 {model:"BL-101",color:"黑色",size:"40",onHand:12,reserved:2},
 {model:"BL-101",color:"黑色",size:"41",onHand:8,reserved:1}
];
function row(label,value){return '<div class="row line"><span>'+label+'</span><strong>'+value+'</strong></div>';}
function panel(title,markup){return '<section class="card"><h2>'+title+'</h2>'+markup+'</section>';}
function ownerView(){
 return panel("销售订单（样例）",row("订单 XS-样例-001",shipped?"已发货":"待发货")+row("客户","示例客户")+row("销售金额","¥450.00"))+
 panel("对账（样例）",row("实收","¥300.00")+row("未收","¥150.00"))+
 panel("库存（样例）",stock.map(x=>row(x.model+" / "+x.size,x.onHand+" 双在库")).join(""));
}
function warehouseView(){
 const pick=panel("配货 / 发货（样例）",row("配货单 PK-样例-001",shipped?"已发货":"待发货")+
 row("BL-101 · 黑色 · 40","2 双")+row("BL-101 · 黑色 · 41","1 双")+
 (shipped?"":'<button id="ship" type="button">确认发货</button>'));
 return pick+panel("库存（样例）",stock.map(x=>row(x.model+" · "+x.color+" · "+x.size,"可用 "+(x.onHand-x.reserved)+" · 在库 "+x.onHand)).join(""))+
 '<p>试用只在这台浏览器模拟发货，不会提交给服务器。可用数已扣掉预留，发货后在库数减少。</p>';
}
function render(){
 byId("title").textContent=titles[role]||"";
 content.innerHTML=role==="owner"?ownerView():warehouseView();
 const ship=byId("ship");
 if(ship)ship.onclick=()=>{
  if(role!=="warehouse"||shipped)return;
  for(const item of stock){item.onHand-=item.reserved;item.reserved=0;}
  shipped=true;render();status.textContent="样例已发货，在库数量已更新。";
 };
}
function enter(selected){
 if(!Object.prototype.hasOwnProperty.call(titles,selected))return;
 role=selected;login.hidden=true;workspace.hidden=false;status.textContent="";render();byId("switch").focus();
}
byId("choices").onclick=ev=>{const button=ev.target.closest("[data-role]");if(button)enter(button.dataset.role);};
byId("switch").onclick=()=>{role=null;content.replaceChildren();status.textContent="";workspace.hidden=true;login.hidden=false;login.querySelector("button").focus();};

enter(params.get("role"));
