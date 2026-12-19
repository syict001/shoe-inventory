/* @shoe-part home */
function home(){const all=inventory(d),pending=d.sales.filter(s=>s.status==="待发货").length,rr=d.returns.filter(s=>s.status==="待收货审核").length;root.innerHTML=head("工作台",btn("业务记录","records")+btn("财务对账","finance")+(mode==="cloud"?btn("加密备份","backup")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':mode==="preview"?btn("启用云端保存","enable-cloud")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':""))+'<div class="notice">'+(mode==="cloud"?"账号加密云存储 · 同一账号跨设备同步":mode==="preview"?"可以试进货、开单和查库存。这里的操作只留在本页，退出或刷新后清空，不会写入云端账套。":"公开共享体验 · 所有访客可见 · 请只录入虚构资料")+'</div><div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers")+btn("供货商管理","suppliers")+'</div><div class="tiles">'+[["可用库存",all.reduce((s,v)=>s+v.available,0)+" 双","home-stock"],["待发货",pending+" 单","ship-pending"],["待审核退货",rr+" 单","return-review"]].map(([l,v,a])=>'<button type="button" class="tile home-stat" data-action="'+a+'"><span>'+l+'</span><strong>'+v+'<i aria-hidden="true">›</i></strong></button>').join("")+'</div><h2>日常业务</h2><div class="shortcuts">'+[["purchase","↓","进货入库","按型号、颜色、尺码"],["sale","＋","销售开单","选型号、确认数量"],["ship","⇢","库房发货","配货并确认出库"],["stock","▤","库存查询","可用、锁定、折价库存"],["return","↶","退货管理","审核、收货、折价再售"],["records","≡","业务记录","查询与详情追踪"]].map(([k,i,t,desc])=>'<button class="shortcut" data-go="'+k+'"><i>'+i+"</i><b>"+t+"</b><small>"+desc+"</small></button>").join("")+'</div><div class="row home-pending-head"><h2>待发货订单</h2>'+btn("更多","ship-pending")+"</div>"+saleCards(d.sales.filter(s=>s.status==="待发货").slice(-3).reverse())}
/* @shoe-part warehouseSupportedItems */
const warehouseSupportedItems=new Set(["ship","stock"]);

/* @shoe-part homeWorkItems */
const homeWorkItems=[["purchase","↓","进货入库","按型号、颜色、尺码"],["sale","＋","销售开单","选型号、确认数量"],["ship","⇢","库房发货","配货并确认出库"],["stock","▤","库存查询","可用、锁定、折价库存"],["return","↶","退货管理","审核、收货、折价再售"],["records","≡","业务记录","查询与详情追踪"]];

/* @shoe-part homeWorkShortcuts */
function homeWorkShortcuts(items){return items.map(([k,i,t,desc])=>'<button class="shortcut" data-go="'+k+'"><i>'+i+"</i><b>"+t+"</b><small>"+desc+"</small></button>").join("")}

/* @shoe-part renderWarehouseHome */
function renderWarehouseHome(){
 const available=warehouseSnapshot.stock.reduce((sum,v)=>sum+v.available,0),pending=warehouseSnapshot.orders.filter(o=>o.status==="待发货").length;
 root.innerHTML=head("工作台","")+'<div class="notice">测试版 · 库房</div><div class="tiles"><button type="button" class="tile home-stat" data-action="home-stock"><span>可用库存</span><strong>'+available+' 双<i aria-hidden="true">›</i></strong></button><button type="button" class="tile home-stat" data-action="ship-pending"><span>待发货</span><strong>'+pending+' 单<i aria-hidden="true">›</i></strong></button></div><h2>日常业务</h2><div class="shortcuts">'+homeWorkShortcuts(homeWorkItems.filter(([key])=>warehouseSupportedItems.has(key)))+'</div>';
}

/* @shoe-end */
