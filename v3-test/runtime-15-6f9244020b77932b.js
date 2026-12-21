"use strict";
function navigationDialog(view,layer){if(!view||view.dataset.navBound)return;view.dataset.navBound="1";const show=view.showModal.bind(view);view.showModal=function(){const wasOpen=view.open;show();if(!wasOpen&&mode!=="gate"&&navSession&&navState?.layer!==layer){navWrite(navSnapshot(layer,(navState?.depth||0)+1))}};view.addEventListener("close",()=>{if(mode==="gate"||view.open||navState?.layer!==layer||history.state?.shoeNav!==navSession)return;navClosePending=layer;try{history.back()}catch(err){navClosePending=null;navWrite(navSnapshot("",Math.max(0,navState.depth-1)),true)}})}
function appBack(){const workLeave=document.getElementById("supplierWorkLeave");if(workLeave?.open&&!saving){workLeave.close();return}if(saving){appAlert("正在保存，请稍候再返回。");return}const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open){wheel.close();return}const zoom=document.getElementById("textZoom");if(zoom?.open){zoom.close();return}if(dlg.open){dlg.close();return}if(mode==="gate")return;if(navState?.depth>0&&history.state?.shoeNav===navSession){history.back();return}if(screen!=="home")route("home")}
function validData(x){return!!x&&TABLES.every(t=>Array.isArray(x[t]))}
function blankData(){const x=empty();x.shops.push({id:SHOP,name:"我的档口",environment:"production"});return x}
function purchaseEntryLabel(){return typeof openSavedSupplierOrder==="function"?"订货入库":"进货入库";}
function lockUI(on){saving=on,root.inert=on,nav.inert=on,document.getElementById("account").disabled=on}
function act(fn,feedback,afterSave,renderAfter=true){const report=feedback||(message=>appAlert(message));if(mode!=="demo"&&V3Cloud.loginDeadline()&&Date.now()>=V3Cloud.loginDeadline()){checkLoginDeadline();return}if(saving||!d){feedback&&report("另一项保存尚未结束，请稍后再试");return}if(syncing){report("正在读取数据库，请稍后再点保存");return}if(cloudBlocked){report("正在重新连接数据库，请稍后再试"),syncCloud(!0);return}let old;const store=mode==="demo"?V3Demo:V3Cloud;try{old=appCloneData(d),fn()}catch(err){old&&(d=old),report(err.message);return}if(mode==="preview"){afterSave&&afterSave();if(renderAfter)render();return Promise.resolve(!0)}return lockUI(!0),document.getElementById("cloudStatus").textContent="正在保存…",store.save(d).then(()=>(document.getElementById("cloudStatus").textContent=mode==="demo"?"公开体验 · 已保存":"已保存至云端",afterSave&&afterSave(),renderAfter&&render(),!0),err=>(d=old,cloudBlocked=!0,document.getElementById("cloudStatus").textContent="保存未确认，正在自动恢复",feedback?report("保存未确认："+(err.message||"连接异常")+"。输入已保留，请核对后重试。"):appAlert(err.message+"。未确认的操作不会显示为成功，系统会自动重新读取，请核对。"),afterSave||render(),!1)).finally(()=>{lockUI(!1),cloudBlocked&&syncCloud(!0)})}
function startWork(next,data){if(!validData(data))throw Error("云端资料格式不正确");mode=next,d=hydrateOrderNumbers(data),stockQuery=emptyStockQuery(),pendingRefresh=!1,screen="home",cloudBlocked=!1,resetNavigation(),document.getElementById("account").textContent=next==="preview"?"退出预览":"退出",document.getElementById("account").hidden=!1,nav.hidden=!1,document.getElementById("cloudStatus").textContent=next==="cloud"?"云端已连接":next==="preview"?"临时试用 · 退出不保留":"公开体验 · 仅限虚构资料",render()}
function passkeyFriendlyError(err){if(err?.name==="NotAllowedError"||err?.name==="AbortError")return "通行密钥验证取消或未完成。也可以用密码登录。";if(err?.name==="InvalidStateError")return "这台设备可能已开通过通行密钥，请试试用它登录。";return err?.message||"暂时无法使用通行密钥。"}
function showPasskeySetup(visible){const b=document.getElementById("passkeySetup");if(!b)return;b.hidden=!(visible&&V3Cloud.canUsePasskeys());b.onclick=openPasskeySetup}
function openPasskeySetup(){if(saving||!V3Cloud.canUsePasskeys())return;dlg.innerHTML='<div class="row"><h2>开通通行密钥</h2>'+btn("关闭","close")+'</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。</p><button id="createPasskey" type="button">开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';const b=dlg.querySelector("#createPasskey"),status=dlg.querySelector("#passkeySetupStatus");b.onclick=async()=>{b.disabled=true;status.textContent="请在手机上确认…";try{await V3Cloud.enrollPasskey();if(!status.isConnected)return;status.textContent="已开通。下次可以用通行密钥登录。";b.hidden=true}catch(err){if(status.isConnected)status.textContent=passkeyFriendlyError(err)}finally{b.disabled=false}};dlg.open||dlg.showModal()}
function cancelLoginDeadlineTimer(){clearTimeout(loginDeadlineTimer);const note=document.getElementById("loginDeadlineNote");if(note)note.hidden=true}
function checkLoginDeadline(){cancelLoginDeadlineTimer();const deadline=V3Cloud.loginDeadline();if(!deadline)return;const remaining=deadline-Date.now();const note=document.getElementById("loginDeadlineNote");if(remaining<=0){if(saving||syncing){loginDeadlineTimer=setTimeout(checkLoginDeadline,250);return}V3Cloud.expireLogin();if(dlg.open)dlg.close();const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open)wheel.close();authGate();const status=document.getElementById("authMsg");if(status)status.textContent="本次登录已满 1 小时，请重新登录。";return}if(remaining<=120000&&note){note.hidden=false;note.textContent="登录即将到期，请先保存正在填写的单据。"}loginDeadlineTimer=setTimeout(checkLoginDeadline,Math.max(1,remaining>120000?remaining-120000:remaining))}
async function completeCloudSignIn(user){checkLoginDeadline();const exists=await V3Cloud.status();if(exists===false)newShopGate();else unlockGate(exists);showPasskeySetup(true)}
async function warehouseRpc(name,args){
 return warehouseAuth.rpc(name,args,warehouseGuest);
}
function acceptWarehouse(x){
 if(!x||!Number.isInteger(x.revision)||!Array.isArray(x.stock)||!Array.isArray(x.orders))throw Error("库房数据格式不正确");
 warehouseSnapshot=x;
 const safe=empty();
 if(Array.isArray(x.suppliers))safe.suppliers=x.suppliers.map(({id,name})=>({id,name}));
 x.stock.forEach((r,i)=>{const id="w-"+i;safe.products.push({id,sku:r.model,name:r.product_name||"",category:r.category});safe.variants.push({id,product_id:id,color:r.color,size:r.size});});
 x.orders.forEach(o=>{
  safe.sales.push({id:o.id,doc_no:o.number,status:o.status,created_at:o.created_at||o.date||"",warehouse_notified_at:o.date||"test",whItems:o.items,recipient:o.recipient||"",phone:o.phone||"",delivery_address:o.delivery_address||""});
  if(o.shipment)safe.shipments.push({id:o.id,doc_no:o.shipment,sale_id:o.id,shipped_at:o.shipped_at||o.date||""});
 });
 d=safe;
}
async function readWarehouseWithSuppliers(){
 const [base,response]=await Promise.all([warehouseRpc("read",{}),
  fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_guest_warehouse_supplier_labels",{
   method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:"{}"
  }).then(r=>r.ok?r.json():null).catch(()=>null)]);
 if(!base||response?.revision!==base.revision||!Array.isArray(response?.stock)||!Array.isArray(response?.suppliers))
  return base;
 const productKey=x=>JSON.stringify([x.model||"",x.color||"",String(x.size??""),x.category||""]);
 const byKey=new Map(response.stock.map(row=>[productKey(row),row]));
 const stock=base.stock.map(row=>{
  const safe=byKey.get(productKey(row));
  return safe?{...row,product_name:safe.product_name,by_supplier:safe.by_supplier,lots:safe.lots}:row;
 });
 const orders=base.orders.map(row=>Object.hasOwn(response.orders||{},row.id)?{...row,items:response.orders[row.id]}:row);
 return {...base,stock,orders,suppliers:response.suppliers,supplierDataReady:true};
}
async function startWarehouse(status){
 if(warehouseLoading)return;
 warehouseLoading=true;status.textContent="正在打开库房…";
 try{
  acceptWarehouse(await readWarehouseWithSuppliers());
  V3Cloud.clear();V3Demo.clear();mode="warehouse";screen="home";stockQuery=emptyStockQuery();shipFilterKey="all";resetNavigation();
  document.body.dataset.warehouse="1";nav.hidden=false;
  document.getElementById("account").hidden=false;document.getElementById("account").textContent="退出";
  document.getElementById("cloudStatus").textContent="测试版 · 库房";
  render();window.scrollTo(0,0);
 }catch(err){status.textContent=err.message;}finally{warehouseLoading=false;}
}
function warehouseLogin(){
 root.innerHTML='<section class="panel auth-panel"><h1>库房登录</h1><form id="warehouseLogin"><label>用户名<input name="username" maxlength="32" autocomplete="username" autocapitalize="none"></label><label>密码<input name="password" type="password" maxlength="72" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="warehouseGuestLogin">免用户名密码登录</button></div><p class="meta" role="status"></p></form></section>';
 mountLoginIssueLink();
 const f=root.querySelector("form"),note=f.querySelector("[role=status]"),buttons=[...f.querySelectorAll("button")];
 async function open(guest){
  if(buttons.some(x=>x.disabled))return;
  buttons.forEach(x=>x.disabled=true);note.textContent="正在登录…";
  try{
   if(guest)await warehouseAuth.logout();
   else await warehouseAuth.login(f.elements.username.value,f.elements.password.value);
   warehouseGuest=guest;f.reset();
   await startWarehouse(note);
  }catch(err){note.textContent=err.message;}
  finally{buttons.forEach(x=>x.disabled=false);}
 }
 f.onsubmit=ev=>{ev.preventDefault();void open(false);};
 f.querySelector("#warehouseGuestLogin").onclick=()=>void open(true);
}
async function syncWarehouse(){
 if(warehouseLoading||warehouseConfirming||document.hidden||dlg.open)return;
 warehouseLoading=true;
 try{
  const x=await readWarehouseWithSuppliers();
  if(mode!=="warehouse"||!x||x.revision===warehouseSnapshot?.revision&&Boolean(x.supplierDataReady)===Boolean(warehouseSnapshot?.supplierDataReady))return;
  acceptWarehouse(x);refreshView();
 }catch(err){if(mode==="warehouse")document.getElementById("cloudStatus").textContent=err.message;}
 finally{warehouseLoading=false;}
}
function warehouseDesc(x){return [x.model,x.product_name,x.color,x.size].filter(Boolean).join(" · ");}
function warehouseStockLabel(v){return warehouseDesc(warehouseSnapshot.stock[Number(v.id.slice(2))]);}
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
function collectWarehouseLogistics(container){
 const result={};
 for(const [key] of warehouseLogisticsFields){
  const input=container.querySelector('[data-wh-logistics="'+key+'"]'),value=input.value.trim();
  if(!value)continue;
  if(key==="freight_fen"){
   const match=/^([0-9]{1,8})(?:[.,]([0-9]{1,2}))?$/.exec(value);
   if(!match){input.focus();throw Error("实际运费请输入非负金额，最多两位小数。");}
   result[key]=Number(match[1])*100+Number((match[2]||"").padEnd(2,"0"));
  }else result[key]=value;
 }
 return result;
}
function warehouseEvidencePreview(host,value){
 if(!host?.isConnected)return;host.replaceChildren();
 const rows=warehouseLogisticsFields.flatMap(([key,label])=>{
  const field=value?.[key];
  if(key==="freight_fen")return Number.isSafeInteger(field)&&field>=0?[[label,(field/100).toFixed(2)]]:[];
  return typeof field==="string"&&field?[[label,field]]:[];
 });
 if(!rows.length&&!value?.note&&!value?.photo){host.textContent="未填写物流信息。";return;}
 host.insertAdjacentHTML("beforeend",rows.map(([label,field])=>warehouseDetailField(label,field)).join(""));
 if(value.note){const p=document.createElement("p");p.textContent="物流备注："+value.note;p.style.whiteSpace="pre-wrap";host.append(p);}
 if(typeof value.photo==="string"&&value.photo.length<=320000&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.photo)){
  const img=document.createElement("img");img.alt="发货照片";img.style.maxWidth="100%";img.style.maxHeight="320px";img.src="data:image/jpeg;base64,"+value.photo;host.append(img);
 }
}
async function requestOwnerShipmentLogistics(endpoint,body){
 const prefix=testOwnerToken?"inventory_v3_warehouse_test_":"inventory_v3_guest_warehouse_";
 const r=await fetch(testOwnerApiUrl+"/rest/v1/rpc/"+prefix+endpoint,{method:"POST",
  headers:{apikey:testOwnerApiKey,...(testOwnerToken?{Authorization:"Bearer "+testOwnerToken}:{}),"Content-Type":"application/json"},
  body:JSON.stringify(body),cache:"no-store"});
 if(!r.ok)throw Error("暂时无法读取");
 return r.json();
}
async function loadWarehouseEvidence(host,sale,owner=false){
 if(!host)return;
 try{
  if(!owner){warehouseEvidencePreview(host,await warehouseRpc("evidence",{p_sale:sale}));return;}
  warehouseEvidencePreview(host,await requestOwnerShipmentLogistics("evidence",{p_sale:sale}));
 }catch{if(host.isConnected)host.textContent="暂时无法读取物流信息。";}
}
async function warehousePhotoBase64(file){
 if(!file)return "";
 if(file.size>16000000||!file.type.startsWith("image/"))throw Error("请选择不超过 16 MB 的图片。");
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error("照片打不开，请换一张。"));image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>60000000)throw Error("照片尺寸太大，请换一张。");
  const c=document.createElement("canvas"),ctx=c.getContext("2d");if(!ctx)throw Error("这台设备暂时无法处理照片。");
  for(const max of [1024,800,640]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   c.width=Math.max(1,Math.round(image.naturalWidth*scale));c.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
   const encoded=c.toDataURL("image/jpeg",0.72);
   if(encoded.startsWith("data:image/jpeg;base64,")&&encoded.length<=320023)return encoded.slice(23);
  }
  throw Error("照片压缩后仍太大，请换一张。");
 }finally{URL.revokeObjectURL(url);}
}
function shoeConfirmMark(button,label){
 const check=button.ownerDocument.createElement("span");
 check.setAttribute("aria-hidden","true");check.className="shoe-action-check";check.textContent="✓";
 button.classList.add("shoe-action-committed");button.replaceChildren(check,button.ownerDocument.createTextNode(label));button.disabled=true;
}
function warehouseShipEvidence(id,button){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 const fields=warehouseLogisticsFields.map(([key,label,max,keyboard])=>'<label>'+e(label)+'<input data-wh-logistics="'+key+'" maxlength="'+max+'"'+(keyboard?' inputmode="'+keyboard+'"':'')+' autocomplete="off"></label>').join("");
 dlg.innerHTML='<div class="row"><h2>确认发货</h2>'+btn("关闭","close")+'</div><p>'+e(order.number)+'</p>'+warehouseDeliveryFields(order)+'<p class="meta">以下物流信息全部选填。测试版请勿上传真实面单或客户资料。</p>'+fields+'<label>发货照片<input type="file" accept="image/*" id="whPhoto"></label><label>物流备注<textarea id="whNote" maxlength="500" placeholder="例如：分两箱发出"></textarea></label><button type="button" id="whSave">确认发货</button><p class="meta" role="status"></p>';
 const go=dlg.querySelector("#whSave"),photo=dlg.querySelector("#whPhoto"),note=dlg.querySelector("#whNote"),
  status=dlg.querySelector("[role=status]"),close=dlg.querySelector('[data-action="close"]');
 const inputs=[go,photo,note,close,button,...dlg.querySelectorAll("[data-wh-logistics]")];
 const disable=value=>{for(const input of inputs)input.disabled=value;};
 const cancel=e=>{if(warehouseConfirming)e.preventDefault();};
 dlg.addEventListener("cancel",cancel);dlg.addEventListener("close",()=>{dlg.removeEventListener("cancel",cancel);void syncWarehouse();},{once:true});
 let committed=false;
 go.onclick=async()=>{
  if(warehouseConfirming||committed||go.disabled)return;
  let logistics;
  try{logistics=collectWarehouseLogistics(dlg);}catch(err){status.textContent=err.message;return;}
  warehouseConfirming=true;disable(true);status.textContent="正在保存…";
  try{
   const photoData=await warehousePhotoBase64(photo.files[0]);
   const result=await warehouseRpc("ship_logistics",{p_sale:id,p_revision:warehouseSnapshot.revision,p_note:note.value.trim(),p_photo_base64:photoData,p_logistics:logistics});
   if(result.status==="saved"){
    committed=true;
    shoeConfirmMark(go,"已发货");
    status.textContent="发货已保存。关闭后刷新一览。";
   }
   else status.textContent=({already_shipped:"这张单已经发货，本次没有重复保存。",invalid_photo:"照片格式不正确，请换一张。",note_too_long:"物流备注不能超过 500 个字。",conflict:"订单已更新，请重新核对后再确认。",rate:"提交太频繁，请稍后重试。",stock_short:"实际库存不足。",invalid_logistics:"物流信息格式不正确。",invalid_freight:"实际运费请输入非负金额，最多两位小数。"})[result.status]||"发货未保存，已填内容保留，请重试。";
  }catch(err){status.textContent=err.message;}
  finally{
   warehouseConfirming=false;
   if(committed){close.disabled=false;close.focus({preventScroll:true});}
   else disable(false);
  }
 };
 dlg.open||dlg.showModal();
}
function warehouseDetailField(label,value){
 return '<div class="detail-field"><span>'+e(label)+'</span><b>'+e(value||"未填写")+'</b></div>';
}
function warehouseDeliveryFields(order){
 return warehouseDetailField("收货人",order.recipient)+warehouseDetailField("电话",order.phone)+warehouseDetailField("收货地址",order.delivery_address);
}
function warehousePickDetail(id){
 const order=warehouseSnapshot.orders.find(x=>x.id===id);if(!order)return;
 const saved=order.sales_ticket;
 const ticket=saved?{...saved,date:fdate(saved.when)||"日期未记录",stamp:SLIP_TYPES.sale.stamp}:
  {number:order.number,party:"未存原单快照",date:order.date||"日期未记录",legacy:true,
   lines:order.items.map(x=>({sku:x.model,color:x.color,size:x.size,qty:x.qty}))};
 // 供货批次是发货辅助信息，不写进销售快照；保留每个型号和尺码对应的供货商。
 const supplierRows=[...new Set(order.items.map(row=>[
  [row.model,row.color,row.size].filter(Boolean).join(" · "),
  row.supplier_name||(warehouseSnapshot.supplierDataReady?"未记录":"暂未加载")
 ].join("：")))];

 const controls='<div class="row receipt-controls"><span>库房查看 · '+e(order.status)+
  '</span>'+btn("关闭","close")+'</div>';
 const logistics=(order.shipment?warehouseDetailField("发货单号",order.shipment):"")+
  (order.shipped_at?warehouseDetailField("发货时间",dt(order.shipped_at)):"")+
  (supplierRows.length?'<details><summary>供货商</summary>'+supplierRows.map(row=>'<div>'+e(row)+'</div>').join("")+'</details>':"");
 dlg.innerHTML=controls+salesThermalMarkup(null,{...order,ticket},true,{warehouse:true})+logistics+
  (order.status==="已发货"?'<div data-wh-evidence>正在读取物流信息…</div>':"");
 dlg.showModal();
 dlg.scrollTop=0;
 if(order.status==="已发货")void loadWarehouseEvidence(dlg.querySelector("[data-wh-evidence]"),id);
}
async function warehouseShip(id,button){
 if(!warehouseConfirming)warehouseShipEvidence(id,button);
}
function makeWarehouseOwnerApi({url,key,getAccessToken,request=fetch}){
 return async (action, fields={})=>{
  const token=await getAccessToken();
  if(!token)throw Error("请先用有权限的店主账号登录。");
  const controller=appAbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const r=await request(url+"/functions/v1/warehouse-test-accounts",{
    method:"POST",cache:"no-store",signal:controller.signal,headers:{apikey:key,Authorization:"Bearer "+token,
     "Content-Type":"application/json"},body:JSON.stringify({...fields,action})
   });
   if(r.status===401||r.status===403)throw Error("请用有权限的店主账号重新登录。");
   if(r.status===429)throw Error("操作太频繁，请稍后再试。");
   if(r.status===400){
    const reply=await r.json().catch(()=>null);
    if(reply?.error==="invalid_username")throw Error("用户名格式不正确，请检查。");
    if(reply?.error==="invalid_password")throw Error("密码至少 12 个字符，首尾不能有空格。");
   }
   if(!r.ok)throw Error("操作未确认，请先刷新账号列表再重试。");
   return await r.json();
  }catch(error){
   if(error.name==="AbortError"||error instanceof TypeError)throw Error("账号服务连接超时或中断，请先刷新账号列表再试。");
   throw error;
  }finally{clearTimeout(timeout);}
 };
}
function mountWarehouseAccounts(root,{call,confirmDisable=globalThis.confirm?.bind(globalThis)}){
 const doc=root.ownerDocument;
 let busy=false, editing=null, rows=[];
 const node=(tag,label)=>{const x=doc.createElement(tag);if(label!==undefined)x.textContent=label;return x;};
 const button=(label)=>{const x=node("button",label);x.type="button";return x;};
 const section=node("section"),title=node("h2","库房账号管理"),status=node("p",""),list=node("ul"),form=node("form");
 status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 status.style.marginTop="8px";status.style.minHeight="1.4em";form.noValidate=true;
 const username=node("input"),password=node("input");
 username.name="username";username.autocomplete="off";username.maxLength=32;username.autocapitalize="none";username.spellcheck=false;username.required=true;
 password.name="password";password.type="password";password.autocomplete="new-password";password.required=true;
 const nameLabel=node("label","用户名"),passLabel=node("label","密码（至少 12 个字符）");
 nameLabel.append(username);passLabel.append(password);
 const save=button("新建账号");save.type="submit";
 const cancel=button("取消重置");cancel.hidden=true;
 const refresh=button("刷新账号列表");
 const hint=node("p","用户名用 3–32 个英文字母、数字、点、下划线或短横线；第一位须是字母或数字。密码至少 12 个字符。");
 hint.className="meta";
 form.append(nameLabel,passLabel,save,cancel,status);
 section.append(title,hint,form,refresh,list);root.replaceChildren(section);
 function lock(flag){busy=flag;for(const b of section.querySelectorAll("button,input"))b.disabled=flag||(b===username&&editing!==null);}
 function edit(name){
  editing=name;username.value=name??"";username.disabled=busy||!!name;password.value="";
  save.textContent=name?"保存新密码":"新建账号";cancel.hidden=!name;
 }
 function show(data){
  if(!Array.isArray(data))throw Error("账号列表暂时无法读取。");
  rows=data.filter(a=>typeof a.username==="string"&&["active","resetting","disabled"].includes(a.state));
  list.replaceChildren();
  if(rows.length===0)list.append(node("li","还没有库房账号。"));
  for(const a of rows){
   const row=node("li"),state={active:"启用",resetting:"重置未完成",disabled:"已停用"}[a.state];
   row.append(node("span",a.username+" · "+state));
   if(a.state==="active"){const reset=button("重置密码");reset.onclick=()=>{edit(a.username);password.focus();};row.append(reset);}
   if(a.state!=="disabled"){
    const disable=button("停用");
    disable.onclick=()=>{if(!busy&&confirmDisable?.("停用后，"+a.username+" 将不能继续使用库房账号。确定停用？"))
     void job(async()=>{await call("disable",{username:a.username});if(editing===a.username)edit(null);await load();},"账号已停用。");};
    row.append(disable);
   }
   list.append(row);
  }
 }
 async function load(){show(await call("list"));}
 async function job(run,done="",working="正在读取账号列表…"){
  if(busy)return;
  lock(true);status.textContent=working;
  try{const result=await run();status.textContent=typeof result==="string"?result:done;}
  catch(e){status.textContent=e?.message||"操作暂时无法确认。";}
  finally{lock(false);}
 }
 refresh.onclick=()=>void job(load);
 cancel.onclick=()=>edit(null);
 form.onsubmit=e=>{
  e.preventDefault();
  if(busy)return;
  const name=(editing??username.value).trim().toLowerCase(),secret=password.value,operation=editing?"reset":"create";
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)){username.focus();status.textContent="用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。";return;}
  if(secret.length<12||new TextEncoder().encode(secret).length>72||secret.trim()!==secret){password.focus();status.textContent="密码至少 12 个字符，且首尾不能有空格。";return;}
  if(operation==="create"&&rows.some(a=>a.username===name)){username.focus();status.textContent="这个用户名已存在，请换一个。";return;}
  const resultText=operation==="create"?"已创建库房账号："+name+"。":"密码已重置，请用新密码登录。";
  void job(async()=>{
   await call(operation,{username:name,password:secret});edit(null);
   try{await load();}catch{return resultText+"账号列表暂未刷新，可以点「刷新账号列表」。";}
  },resultText,operation==="create"?"正在创建库房账号…":"正在重置密码…");
 };
 return {ready:job(load)};
}
function exitTestOwner(){
 const token=testOwnerToken;testOwnerToken="";document.getElementById("testOwnerManage")?.remove();
 if(token)void fetch(testOwnerApiUrl+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:testOwnerApiKey,Authorization:"Bearer "+token}}).catch(()=>{});
}
function managementIcon(key){
 const [color,path]=managementSymbols[key]??managementSymbols.receipt;
 return '<span class="ios-settings-icon" style="--tile:'+color+'" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+path+'"/></svg></span>';
}
function managementLine(label,icon,attrs="",tail="arrow"){
 const end=tail==="switch"?'<span class="ios-switch" aria-hidden="true"></span>':tail==="arrow"?'<span class="ios-settings-tail ios-settings-arrow" aria-hidden="true">›</span>':'<span class="ios-settings-tail">'+e(tail)+'</span>';
 return '<button type="button" class="ios-settings-row" '+attrs+'>'+managementIcon(icon)+'<span class="ios-settings-label"'+(tail==="switch"?' data-settings-sound-label':'')+'>'+e(label)+'</span>'+end+'</button>';
}
function restoreHelpVisibility(body,getStore=()=>localStorage){
 let value="on";try{if(getStore().getItem(helpVisibilityKey)==="off")value="off"}catch{}
 body.dataset.businessHelp=value;
}
function businessPreferenceRows(){
 return '<button type="button" class="ios-settings-row ios-language-picker" data-language-settings>'+managementIcon("language")+'<span class="ios-settings-label">语言</span><span class="ios-language-status"><span class="ios-settings-tail" data-settings-current-language translate="no"></span><span class="ios-settings-arrow" aria-hidden="true">›</span></span></button>'+
  managementLine("显示帮助","help",'data-settings-help role="switch" aria-checked="true"',"switch");
}
function wireBusinessPreferences(view,body,picker,getStore=()=>localStorage,closeHelp=()=>document.querySelectorAll(".shoe-page-help[open]:not(.auth-panel *)").forEach(v=>{v.open=false})){
 const entry=view.querySelector("[data-language-settings]"),help=view.querySelector("[data-settings-help]");
 if(!entry||!help||!picker)return;
 const current=entry.querySelector("[data-settings-current-language]");
 const paintLanguage=()=>{
  const [lang,name]=managementLanguages[picker.value]??managementLanguages.zh;
  current.textContent=name;current.lang=lang;
 };
 paintLanguage();
 entry.onclick=()=>{
  if(saving)return;
  const page=entry.closest(".ios-management");
  if(!page||page.classList.contains("ios-language-layer-open"))return;
  const layer=document.createElement("section"),top=view.scrollTop,priorCancel=view.oncancel;
  layer.className="ios-language-layer";
  const items=Object.entries(managementLanguages).map(([key,[lang,name]])=>'<button type="button" class="ios-settings-row" data-settings-language="'+key+'" aria-pressed="'+String(picker.value===key)+'"><span lang="'+lang+'" translate="no">'+name+'</span><span class="ios-language-check" aria-hidden="true">✓</span></button>').join("");
  layer.innerHTML='<div class="ios-settings-head"><h2>语言</h2><button type="button" class="secondary" data-language-back>关闭（返回管理）</button></div><div class="ios-settings-card ios-language-options" role="group" aria-label="语言">'+items+'</div>';
  const back=()=>{
   layer.remove();page.classList.remove("ios-language-layer-open");view.oncancel=priorCancel;view.scrollTop=top;
   paintLanguage();entry.focus({preventScroll:true});
  };
  view.oncancel=event=>{if(event.target===view){event.preventDefault();back();}};
  page.append(layer);page.classList.add("ios-language-layer-open");view.scrollTop=0;
  const backButton=layer.querySelector("[data-language-back]");backButton.onclick=back;backButton.focus({preventScroll:true});
  for(const button of layer.querySelectorAll("[data-settings-language]"))button.onclick=()=>{
   const choice=button.dataset.settingsLanguage;
   if(!Object.hasOwn(managementLanguages,choice))return;
   if(picker.value!==choice){picker.value=choice;picker.dispatchEvent(new Event("change"));}
   back();
  };
 };
 const announce=()=>help.setAttribute("aria-checked",String(body.dataset.businessHelp!=="off"));
 announce();
 help.onclick=()=>{
  const value=body.dataset.businessHelp==="off"?"on":"off";
  body.dataset.businessHelp=value;try{getStore().setItem(helpVisibilityKey,value)}catch{}
  if(value==="off")closeHelp();
  announce();
 };
}
function openSessionPreferences(){
 if(mode==="gate"||saving||document.getElementById("account").hidden)return;
 dlg.oncancel=null;
 dlg.innerHTML='<div class="ios-management"><div class="ios-settings-head"><h2>管理</h2>'+btn("关闭","close")+'</div><section class="ios-settings-group"><h3>偏好设置</h3><div class="ios-settings-card">'+businessPreferenceRows()+interfaceTextSizeMarkup()+'</div></section></div>';
 wireBusinessPreferences(dlg,document.body,document.getElementById("interfaceLanguage"));
 wireInterfaceTextSize(dlg,document.body);
 dlg.open||dlg.showModal();
 testManagementScroll.lock(dlg);
}
function createTestManagementScrollLock(body,win){
 const doc=body.ownerDocument;let saved=null,touch=null;
 const opened=()=>Array.from(body.querySelectorAll('dialog[open]'));
 function sync(){
  const dialogs=opened();
  if(dialogs.length&&!saved){
   saved={x:win.scrollX||0,y:win.scrollY||0};
   body.style.setProperty("--test-management-scroll-top",(-saved.y)+"px");
   body.style.setProperty("--test-modal-scroll-left",(-saved.x)+"px");
   body.classList.add("test-management-scroll-lock");doc.documentElement.classList.add("bailing-modal-locked");
  }
  if(!dialogs.length&&saved){
   const pos=saved;saved=null;touch=null;
   body.classList.remove("test-management-scroll-lock");doc.documentElement.classList.remove("bailing-modal-locked");
   body.style.removeProperty("--test-management-scroll-top");body.style.removeProperty("--test-modal-scroll-left");
   win.scrollTo(pos.x,pos.y);
  }
 }
 function scrollable(target,dy,dialog){
  let node=target;while(node&&node.nodeType===1){
   const style=win.getComputedStyle(node),overflow=style.overflowY||style.overflow;
   if(/auto|scroll|overlay/.test(overflow)&&node.scrollHeight-node.clientHeight>1&&((dy>0&&node.scrollTop<node.scrollHeight-node.clientHeight-1)||(dy<0&&node.scrollTop>1)))return true;
   if(node===dialog)break;node=node.parentElement;
  }return false;
 }
 function targetElement(e){return e.target?.nodeType===1?e.target:e.target?.parentElement;}
 doc.addEventListener("touchstart",e=>{if(saved&&e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null;},{capture:true,passive:true});
 doc.addEventListener("touchmove",e=>{
  if(!saved||e.touches.length!==1||!touch)return;
  const p=e.touches[0],dx=touch.x-p.clientX,dy=touch.y-p.clientY;touch={x:p.clientX,y:p.clientY};
  if(!dy||Math.abs(dx)>Math.abs(dy))return;
  const target=targetElement(e),dialog=target?.closest("dialog[open]");
  if((!dialog||!scrollable(target,dy,dialog))&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 doc.addEventListener("wheel",e=>{
  if(!saved||e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  const target=targetElement(e),dialog=target?.closest("dialog[open]");
  if((!dialog||!scrollable(target,e.deltaY,dialog))&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 // lock is called synchronously by existing management code. Other dialogs
 // are detected by the shared observer, including dynamically created guard.
 return {lock:sync,sync};
}
function showTestOwnerManagement(view="main"){
 if(mode!=="demo"||saving)return;
 const ticketsView=view==="tickets";
 dlg.oncancel=ticketsView?(event=>{if(event.target!==dlg)return;event.preventDefault();if(!saving)showTestOwnerManagement();}):null;
 const group=(label,rows)=>'<section class="ios-settings-group"><h3>'+e(label)+'</h3><div class="ios-settings-card">'+rows+'</div></section>';
 dlg.innerHTML='<div class="ios-management">'+(ticketsView?
  '<div class="ios-settings-head"><h2>账票管理</h2><button type="button" id="ticketSettingsBack">关闭（返回管理）</button></div><div class="ios-settings-card" id="ticketSettingsMenu"></div>':
  '<div class="ios-settings-head"><h2>管理</h2>'+btn("关闭","close")+'</div>'+
  group("基础资料",managementLine("客户管理","customer",'data-action="customers"')+managementLine("供货商管理","supplier",'data-action="suppliers"')+managementLine("收货人管理","recipient",'data-action="supplier-receiving-settings"'))+
  group("单据",managementLine("账票管理","receipt",'id="openTicketSettings"'))+
  group("偏好设置",managementLine("滚轮音效","sound",'data-wheel-sound role="switch" aria-checked="false"',"switch")+businessPreferenceRows()+saleAppearanceSettings())+
  (testOwnerToken?group("账号",managementLine("用户管理","user",'id="testOwnerUserAdmin"')):""))+'<div id="testOwnerUserContent"></div></div>';
 if(!ticketsView){
  wheelFeedback.setupSound(dlg); // Only the main management page has the sound preference.
  wireSaleAppearance(dlg.querySelector(".ios-appearance-picker"),root);
  wireBusinessPreferences(dlg,document.body,document.getElementById("interfaceLanguage"));
  dlg.querySelector("#openTicketSettings").onclick=()=>showTestOwnerManagement("tickets");
 }else{
  dlg.querySelector("#ticketSettingsBack").onclick=()=>{if(!saving)showTestOwnerManagement();};
  const menu=dlg.querySelector("#ticketSettingsMenu");
  const link=(label,icon,callback,disabled=false)=>{menu.insertAdjacentHTML("beforeend",managementLine(label,icon,disabled?"disabled":"",disabled?"未开放":"arrow"));const b=menu.lastElementChild;b.onclick=callback;return b;};
  const soon=(label,icon)=>link(label,icon,null,true);
  const returnToTickets=()=>{if(!saving)showTestOwnerManagement("tickets");};
  const enterTicket=()=>{menu.hidden=true;menu.style.display="none";const back=dlg.querySelector("#ticketSettingsBack");back.textContent="关闭（返回账票管理）";back.onclick=returnToTickets;dlg.oncancel=event=>{if(event.target!==dlg)return;event.preventDefault();returnToTickets();};};
  link("订货单","ticketOrder",()=>{enterTicket();void openTestOrderPaperSettings(dlg.querySelector("#testOwnerUserContent"));});
  soon("采购入库单","ticketIntake");
  const layout=link("销售单","ticketSale",null),content=dlg.querySelector("#testOwnerUserContent");
  link("仓库配货单 · 金额设置","ticketPick",()=>openWarehousePickingAmountSettings(returnToTickets));
  soon("出库单","ticketShip");soon("退货单","ticketReturn");
  layout.onclick=async()=>{
   enterTicket();
   const here=()=>mode==="demo"&&dlg.open&&content.isConnected;
   content.textContent="正在打开账票设置…";content.setAttribute("aria-live","polite");layout.disabled=true;layout.querySelector(".ios-settings-label").textContent="正在加载账票设置…";
   try{
    const ticket=await import("./ticket-settings.js?v=back1");
    if(!here())return;
    const host=document.createElement("section"),notice=document.createElement("p");
    notice.className="notice";notice.textContent="共享测试模板，其他访客也会看到。请勿填写真实资料。";
    content.replaceChildren(notice,host);
    ticket.mountSharedDemoTicketSettings({host,read:readSharedSaleTicketSettings,makeId:()=>appRandomUUID(),onExit:returnToTickets,
     write:async(base,next)=>{
      if(!here())throw Error("请重新打开账票设置。");
      let failure="";
      if(syncPending)try{await syncPending;}catch{}
      if(!here())throw Error("请重新打开账票设置。");
      const done=await act(()=>{
       const shop=d.shops[0];
       if(!shop)throw Error("共享测试账套未初始化。");
       if(JSON.stringify(readSharedSaleTicketSettings())!==JSON.stringify(base))throw Error("模板已被更新，请重新打开设置。");
       shop.test_sale_ticket_settings=appCloneData(next);
      },message=>{failure=message},()=>{},false);
      if(done!==true)throw Error(failure||"模板未保存，请重新打开后再试。");
     }, renderPreview:version=>{
      const order=d?.sales?.find(s=>s.status!=="已取消"&&s.receipt_snapshot?.kind==="sale");
      if(!order)return null;
      const view={...d,sales:d.sales.map(s=>s.id===order.id?{...s,receipt_snapshot:{...s.receipt_snapshot,ticket_layout:version}}:s)};
      return salesThermalMarkup(view,get(view,"sales",order.id),true);
     }});
   }catch(err){if(here())content.textContent=err.message||"暂时无法打开账票设置，请重新进入。";}
   finally{if(layout.isConnected){layout.disabled=false;layout.querySelector(".ios-settings-label").textContent="销售单";}}
  };
 }
 const admin=dlg.querySelector("#testOwnerUserAdmin");
 if(admin)admin.onclick=()=>mountWarehouseAccounts(dlg.querySelector("#testOwnerUserContent"),{call:callTestWarehouseOwner});
 dlg.open||dlg.showModal();
 testManagementScroll.lock(dlg);
}
function mountTestOwnerManagementButton(){
 document.getElementById("testOwnerManage")?.remove();
 const button=document.createElement("button");
 button.type="button";button.className="secondary";button.id="testOwnerManage";button.textContent="管理";
 button.onclick=showTestOwnerManagement;document.getElementById("account").before(button);
}
function readSharedSaleTicketSettings(){
 const state=mode==="demo"?d?.shops?.[0]?.test_sale_ticket_settings:null;
 return state&&Array.isArray(state.rows)&&Array.isArray(state.templates)?state:{rows:[],templates:[]};
}
function hasSharedSaleTicketSettings(){return mode==="demo"&&readSharedSaleTicketSettings().templates.length>0;}
async function launchSharedSaleTicketReview(form,draft,photo,proceed){
 if(!hasSharedSaleTicketSettings()||saleTicketPreviewBusy.has(form))return;
 saleTicketPreviewBusy.add(form);
 try{
  const ticket=await import("./ticket-settings.js?v=back1");
  if(mode==="demo"&&form.isConnected&&!dlg.open)proceed(form,draft,photo,{ticket,state:appCloneData(readSharedSaleTicketSettings())});
 }catch(err){if(form.isConnected)appAlert(err.message||"票面暂时无法读取。");}
 finally{saleTicketPreviewBusy.delete(form);}
}
async function enterTestOwner(email,password,note){
 if(testOwnerLoginLock)return;
 if(!email||!password){note.textContent="请输入店主邮箱和密码，或点免用户名密码登录。";return;}
 testOwnerLoginLock=true;note.textContent="正在验证店主账号…";
 try{
  const r=await fetch(testOwnerApiUrl+"/auth/v1/token?grant_type=password",{method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
  if(!r.ok)throw Error("店主账号或密码不正确。");
  const result=await r.json();if(!result.access_token)throw Error("未收到登录凭证。");
  testOwnerToken=result.access_token;
  await callTestWarehouseOwner("list");
  startWork("demo",await V3Demo.sync());
  mountTestOwnerManagementButton();
 }catch(err){if(!note.isConnected)return;exitTestOwner();note.textContent=err.message;}
 finally{testOwnerLoginLock=false;}
}
function testOwnerGate(){
 root.innerHTML='<section class="panel auth-panel"><h1>测试版 · 店主登录</h1><form><label>店主邮箱<input name="ownerEmail" type="email" autocomplete="username"></label><label>密码<input name="ownerPassword" type="password" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="testOwnerGuest">免用户名密码登录</button></div><p class="meta">匿名体验仅记录进入时间、脱敏网络地址及大致国家或地区，不保存完整 IP。</p><p class="meta" role="status"></p></form></section>';
 mountLoginIssueLink();
 const form=root.querySelector("form"),note=form.querySelector("[role=status]");
 form.onsubmit=ev=>{ev.preventDefault();if(!testOwnerLoginLock)void enterTestOwner(form.elements.ownerEmail.value.trim(),form.elements.ownerPassword.value,note);};
 form.querySelector("#testOwnerGuest").onclick=async()=>{
  if(testOwnerLoginLock)return;testOwnerLoginLock=true;form.reset();note.textContent="正在打开测试账套…";
  try{startWork("demo",await V3Demo.sync());mountTestOwnerManagementButton();V3Visit.recordDemo("");}catch(err){note.textContent=err.message;}finally{testOwnerLoginLock=false;}
 };
}
async function testIssueRequest(action,body={}){
 const response=await fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_test_issue_"+action,{
  method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:JSON.stringify(body)
 });
 if(!response.ok)throw Error("暂时无法连接，请稍后重试。");
 return response.json();
}
function questionCounterpart(author){
 return author==="开发者"?"店主":author==="店主"?"开发者":"";
}
function issueRoleField(label,preferred=""){
 const roles=["开发者","店主"];
 return '<label>'+label+'<select name="author" required><option value="">请选择</option>'+
  roles.map(role=>'<option'+(role===preferred?' selected':'')+'>'+role+'</option>').join("")+'</select></label>';
}
function issueWaitingText(topic){
 const expected=questionCounterpart(topic.asked_by);
 return expected&&!topic.replies.some(r=>r.answered_by===expected)?"待"+expected+"回答":"";
}
function showTestIssueList(){
 dlg.innerHTML='<div class="row"><h2>问题一览</h2>'+btn("关闭","close")+'</div>'+
 '<p class="meta">提问和答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>'+
 '<details class="panel" id="testNewIssue"><summary>新增问题</summary><form id="testCreateIssue">'+
 issueRoleField("提问人")+
 '<label>问题标题<input name="title" maxlength="120" required></label>'+
 '<label>问题描述<textarea name="body" rows="2" maxlength="800" required></textarea></label>'+
 '<label>建议解决方案（选填）<textarea name="solution" rows="2" maxlength="800"></textarea></label>'+
 '<button type="submit">发布问题</button><p class="meta" role="status"></p></form></details>'+
 '<div id="testIssueBoard" aria-live="polite">正在读取问题…</div>';
 const close=dlg.querySelector('[data-action="close"]');close.onclick=evt=>{evt.stopPropagation();dlg.close();};
 dlg.open||dlg.showModal();dlg.scrollTop=0;
 const board=dlg.querySelector("#testIssueBoard"),form=dlg.querySelector("#testCreateIssue");
 const submitStatus=(r,fallback)=>{if(r.status!=="saved")throw Error(r.status==="rate"?"提交太频繁，请稍后再试。":fallback);};
 const replyList=rows=>rows.length?'<ul>'+rows.map(x=>'<li style="white-space:pre-wrap;overflow-wrap:anywhere">'+'<b>答复人：'+e(x.answered_by||"未署名")+'</b> <small>'+e(dt(x.time))+'</small><br>'+e(x.answer)+'</li>').join("")+'</ul>':"还没有答复。";
 const block=x=>'<section class="panel" data-topic="'+e(x.id)+'"><h3>'+e(x.title)+'</h3>'+
 '<p class="meta">提问人：'+e(x.asked_by||"未署名")+(x.time?' · '+e(dt(x.time)):'')+'</p>'+
 (x.body?'<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>问题描述：</b>'+e(x.body)+'</p>':'')+
 '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>建议解决方案：</b>'+e(x.solution||"待讨论")+'</p>'+
 '<p class="meta" data-issue-waiting>'+e(issueWaitingText(x))+'</p><div class="meta" data-reply-list>'+replyList(x.replies)+'</div><form data-test-issue="'+e(x.id)+'">'+
 issueRoleField("答复人",questionCounterpart(x.asked_by))+'<label>你的答复<textarea name="answer" rows="2" maxlength="800" required></textarea></label>'+
 '<button type="submit">提交答复</button><p class="meta" role="status"></p></form></section>';
 async function refresh(){
  const topics=await testIssueRequest("topics");
  if(!board.isConnected||!Array.isArray(topics))return;
  const existing=new Map([...board.querySelectorAll("[data-topic]")].map(n=>[n.dataset.topic,n]));
  if(!existing.size)board.textContent=topics.length?"":"还没有问题。";
  for(const x of [...topics].reverse()){
   const found=existing.get(x.id);
   if(found){found.querySelector("[data-reply-list]").innerHTML=replyList(x.replies);found.querySelector("[data-issue-waiting]").textContent=issueWaitingText(x);existing.delete(x.id);continue;}
   board.insertAdjacentHTML("afterbegin",block(x));
  }
  for(const n of existing.values())n.remove();
 }
 const sub=async (target,work)=>{
  const button=target.querySelector('button[type="submit"]'),status=target.querySelector("[role=status]");
  button.disabled=true;status.textContent="正在保存…";
  try{status.textContent=await work();target.reset();await refresh().catch(()=>{});}
  catch(err){status.textContent=err.message;}
  finally{button.disabled=false;}
 };
 form.onsubmit=e=>{
  e.preventDefault();
  void sub(form,async()=>{
   submitStatus(await testIssueRequest("create_named",{p_title:form.elements.title.value.trim(),p_body:form.elements.body.value.trim(),p_author:form.elements.author.value.trim(),p_solution:form.elements.solution.value.trim()}),"请填写提问人、问题标题和描述。");
   return "问题已发布。";
  });
 };
 board.onsubmit=e=>{
  e.preventDefault();const f=e.target;
  if(!f.matches("[data-test-issue]"))return;
  void sub(f,async()=>{
   submitStatus(await testIssueRequest("reply_named",{p_issue:f.dataset.testIssue,p_answer:f.elements.answer.value.trim(),p_author:f.elements.author.value.trim()}),"请填写答复人和答复内容。");
   return "答复已保存。";
  });
 };
 void refresh().catch(()=>{if(board.isConnected)board.textContent="暂时无法读取问题，请关闭后重开。";});
}
function mountLoginIssueLink(){
 const panel=root.querySelector(".auth-panel");
 if(!panel||panel.querySelector("#testLoginIssues"))return;
 const p=document.createElement("p"),link=document.createElement("a");
 link.id="testLoginIssues";link.href="#test-issues";link.textContent="问题一览";
 link.onclick=evt=>{evt.preventDefault();showTestIssueList();};p.append(link);panel.append(p);
 const todoRow=document.createElement("p"),todo=document.createElement("a");
 todo.id="testLoginTodo";todo.href="./todo/";todo.textContent="待办清单";
 todoRow.append(todo);panel.append(todoRow);
}
function authGate(){
 exitTestOwner();
 delete document.body.dataset.warehouse;warehouseSnapshot=null;warehouseGuest=true;void warehouseAuth.logout();
 cancelLoginDeadlineTimer();showPasskeySetup(false);V3Cloud.clear();V3Visit.hide();mode="gate";
 resetNavigation();d=null;nav.hidden=true;document.getElementById("account").hidden=true;
 document.getElementById("cloudStatus").textContent="";V3Demo.clear();
 const entry=new URL(location.href).searchParams.get("entry");
 if(entry==="warehouse"){warehouseLogin();return;}
 testOwnerGate();
}
function registerGate(email){root.innerHTML='<section class="panel auth-panel"><h1>注册账号</h1><form id="signupForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="'+e(email)+'"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';const f=document.getElementById("signupForm"),msg=document.getElementById("signupMsg"),back=document.getElementById("backLogin");back.onclick=authGate,f.onsubmit=async ev=>{if(ev.preventDefault(),f.elements.password.value!==f.elements.confirmPassword.value){msg.textContent="两次密码不一致";return}ev.submitter.disabled=!0,back.disabled=!0;try{await V3Cloud.signUp(f.elements.email.value.trim(),f.elements.password.value),msg.textContent="已提交注册，请查收验证邮件。验证后返回 V3 登录。"}catch(e2){msg.textContent=e2.message}finally{ev.submitter.disabled=!1,back.disabled=!1}}}
function passwordFormMarkup(){return '<form class="change-login-form"><label>当前登录密码<input name="oldPassword" type="password" required autocomplete="current-password"></label><label>新登录密码<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"></label><label>再次输入新登录密码<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">更改登录密码</button></form>'}
function bindPasswordForm(form){const status=form.querySelector("[role=status]");form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;const current=form.elements.oldPassword.value,next=form.elements.newPassword.value;
if(next.length<12){status.textContent="新登录密码至少 12 位。";return}
if(next!==form.elements.confirmPassword.value){status.textContent="两次输入的新登录密码不一致。";return}
if(next===current){status.textContent="新旧登录密码不能相同。";return}
const submit=form.querySelector('button[type=submit]');submit.disabled=true;lockUI(true);
try{await V3Cloud.changeLoginPassword(current,next);form.reset();status.textContent="登录密码已更改。"}catch(err){status.textContent=err.message||"修改未确认，请重试。"}finally{submit.disabled=false;lockUI(false)}}}
function newShopGate(){mode="gate";resetNavigation();root.innerHTML='<section class="panel auth-panel"><h1>更改登录密码</h1>'+passwordFormMarkup()+'<div class="actions"><button class="secondary" type="button" id="continueNewShop">进入系统</button><button class="secondary" type="button" id="exitNewShop">退出</button><span id="visitPrivateEntry"></span></div></section>';
bindPasswordForm(root.querySelector(".change-login-form"));document.getElementById("continueNewShop").onclick=()=>{if(!saving)startWork("preview",blankData())};document.getElementById("exitNewShop").onclick=async()=>{if(saving)return;try{await V3Cloud.logout()}catch(err){}authGate()};V3Visit.offer()}
function openPasswordChange(){if(saving||!["preview","cloud"].includes(mode))return;dlg.innerHTML='<div class="row"><h2>更改登录密码</h2>'+btn("关闭","close")+'</div>'+passwordFormMarkup();bindPasswordForm(dlg.querySelector(".change-login-form"));dlg.open||dlg.showModal()}
function openEnableCloud(){if(saving||mode!=="preview")return;dlg.innerHTML='<div class="row"><h2>启用云端保存</h2>'+btn("关闭","close")+'</div><p class="meta">正式账套不会带入这次试用的客户、库存或订单。加密密码请妥善保存，忘记后无法解密账套。</p><form id="enableCloudForm"><label>数据加密密码<input name="key1" type="password" minlength="12" required autocomplete="new-password"></label><label>确认数据加密密码<input name="key2" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">启用云端保存</button></form>';const form=dlg.querySelector("form"),msg=form.querySelector("[role=status]");
form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;if(form.elements.key1.value.length<12||form.elements.key1.value!==form.elements.key2.value){msg.textContent="加密密码至少 12 位，且两次输入须一致。";return}lockUI(true);try{if(await V3Cloud.status()!==false)throw Error("此账号已有云端账套，请退出后重新登录解锁。");const data=await V3Cloud.unlock(form.elements.key1.value,form.elements.key2.value,blankData());form.reset();dlg.close();startWork("cloud",data)}catch(err){msg.textContent=err.message||"尚未启用云端保存。"}finally{lockUI(false)}};
dlg.open||dlg.showModal()}
function unlockGate(exists){if(exists==="legacy"){root.innerHTML='<section class="panel auth-panel"><h1>检测到旧版云端资料</h1><p class="notice">旧版数据加密格式及业务结构不同，暂未迁移。为防止旧数据被误认为丢失，系统不会自动创建空白资料。</p><p><a href="https://syict001.github.io/shoe-inventory/">返回旧版查看资料</a></p><button id="legacyBack" class="secondary">返回登录</button><button class="secondary" id="legacyNew">另建 V3 空白账套</button><span id="visitPrivateEntry"></span></section>';document.getElementById("legacyBack").onclick=()=>{V3Cloud.clear();authGate()};document.getElementById("legacyNew").onclick=()=>{if(appConfirm("确认另建空白 V3 账套？旧版数据不会被删除，也不会自动导入。"))unlockGate(false)};V3Visit.offer();return}root.innerHTML='<section class="panel auth-panel"><h1>解锁云端资料</h1><p class="meta">'+(exists?"请输入之前设置的加密密码。":"首次使用新版，请设置独立数据加密密码，忘记后无法恢复。")+'</p><form id="unlockForm"><label>数据加密密码<input name="pass" type="password" minlength="12" '+(exists?"required":"")+' autocomplete="off"></label>'+(exists?"":'<label>确认数据加密密码<input name="confirmPass" type="password" minlength="12" autocomplete="off"></label>')+'<button type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';const f=document.getElementById("unlockForm"),msg=document.getElementById("unlockMsg");f.onsubmit=async ev=>{var _a,_b;ev.preventDefault();if(!exists&&!f.elements.pass.value&&!f.elements.confirmPass.value){startWork("preview",blankData());return}const b=ev.submitter;b.disabled=!0,document.getElementById("backAuth").disabled=!0,msg.textContent="正在读取并解密…";try{const data=await V3Cloud.unlock(f.elements.pass.value,((_a=f.elements.confirmPass)==null?void 0:_a.value)||"",blankData());startWork("cloud",data)}catch(e2){msg.textContent=e2.message}finally{b.disabled=!1,(_b=document.getElementById("backAuth"))==null||_b.removeAttribute("disabled")}},document.getElementById("backAuth").onclick=()=>{V3Cloud.clear(),authGate()},V3Visit.offer()}
async function syncCloud(quiet=!0){var _a,_b;if(mode==="warehouse")return syncWarehouse();if(mode==="gate"||mode==="preview"||saving||syncing||document.hidden)return;syncing=!0;const activeMode=mode,store=mode==="demo"?V3Demo:V3Cloud;try{syncPending=store.sync(!cloudBlocked);const x=await syncPending;if(mode!==activeMode)return;if(x!==null){if(!validData(x))throw Error("云端格式异常");d=hydrateOrderNumbers(x),pendingRefresh=!0,screen==="sale"&&((_b=(_a=document.getElementById("entry"))==null?void 0:_a.refreshDraftStock)==null||_b.call(_a))}cloudBlocked=!1,document.getElementById("cloudStatus").textContent=mode==="demo"?"共享体验 · 自动更新":"云端 · 自动更新";const editing=dlg.open||["purchase","sale"].includes(screen)||root.contains(document.activeElement)&&["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName);pendingRefresh&&!editing&&(pendingRefresh=!1,refreshView())}catch(err){mode===activeMode&&(cloudBlocked=!0,document.getElementById("cloudStatus").textContent="连接异常 · 自动重试")}finally{syncPending=null,syncing=!1}}
function refreshView(){if(screen==="finance"){financePage();return}const keys=[...root.querySelectorAll("input[id],select[id]")].filter(x=>x.type!=="file").map(x=>[x.id,x.value]),y=window.scrollY;render();for(const[id,value]of keys){const el=document.getElementById(id);el&&(el.value=value,el.dispatchEvent(new Event("change")),el.tagName==="INPUT"&&el.dispatchEvent(new Event("input")))}window.scrollTo(0,y)}
function primaryNavItems(){return mode==="warehouse"?items.filter(([key])=>["home","ship","stock"].includes(key)):[...items,["records","≡","业务记录"]];}
function compactMainTitle(title,actions=""){
 return '<h1 class="main-title-accessible">'+e(title)+'</h1>'+(actions?'<div class="actions main-remaining-actions">'+actions+'</div>':"");
}
function head(t,extra="",className=""){return'<div class="top'+(className?" "+className:"")+'"><div class="page-title">'+(screen!=="home"&&!primaryNavItems().some(([key])=>key===screen)?btn("返回","back","secondary page-back"):"")+"<h1>"+e(t)+"</h1></div>"+extra+"</div>"}
function field(name,label2,type="text",extra=""){return"<label>"+e(label2)+'<input name="'+e(name)+'" type="'+type+'" '+extra+"></label>"}
function card(title,status,sub,actions){return'<article class="record"><div class="row"><h3>'+e(title)+"</h3>"+(status?'<span class="status '+(status.startsWith("待")?"pending":"")+'">'+e(status)+"</span>":"")+'</div><p class="meta">'+e(sub)+'</p><div class="actions">'+actions+"</div></article>"}
function route(s,fromHistory=false,returnFilter="pending"){if(mode==="warehouse"&&!["home","ship","stock"].includes(s))return;if(saving&&!fromHistory){appAlert("正在保存，请稍候再返回。");return}if(!fromHistory&&s!==screen&&offerSupplierWorkDraftBeforeLeave(()=>route(s,false,returnFilter)))return;if(!fromHistory&&s!==screen&&!mayLeaveDraft())return;if(s!==screen)draftTouched=false;s==="return"&&screen!=="return"&&!fromHistory&&(returnView=returnFilter,returnPageNo=1);screen=s;render();window.scrollTo(0,0);syncCloud(!0)}
function renderTopNav(){
 const active=screen==="stockboxes"?"stock":screen,previous=nav.dataset.active??"",scroll=nav.scrollLeft;
 const allowed=primaryNavItems();
 nav.innerHTML=allowed.map(([k,,label])=>'<button type="button" data-go="'+k+'"'+(active===k?' class="active" aria-current="page"':'')+'>'+e(label)+'</button>').join("");
 nav.dataset.active=active;nav.scrollLeft=scroll;
 if(active===previous)return; // Auto-refreshes must not snap the tab strip back while scrolling.
 const selected=nav.querySelector('[aria-current="page"]');
 if(selected)requestAnimationFrame(()=>{
  if(!selected.isConnected||nav.hidden)return;
  const box=nav.getBoundingClientRect(),tab=selected.getBoundingClientRect();
  if(tab.left<box.left)nav.scrollLeft+=tab.left-box.left-5;
  if(tab.right>box.right)nav.scrollLeft+=tab.right-box.right+5;
 });
}
function render(){rememberScreen();renderTopNav();screen==="home"?(home(),(mode==="cloud"||mode==="preview")&&V3Visit.offer()):screen==="purchase"?entry(!0):screen==="sale"?entry(!1):screen==="ship"?shipping():screen==="stock"?stock():screen==="stockboxes"?(mode==="warehouse"?warehouseStockBoxes():stockBoxes()):screen==="return"?returnPage():screen==="finance"?financePage():screen==="customers"||screen==="suppliers"?partiesPage(screen):records()}
function renderWarehouseHome(){
 const available=warehouseSnapshot.stock.reduce((sum,v)=>sum+v.available,0),pending=warehouseSnapshot.orders.filter(o=>o.status==="待发货").length;
 root.innerHTML=compactMainTitle("工作台")+'<div class="notice">测试版 · 库房</div><div class="tiles"><button type="button" class="tile home-stat" data-action="ship-pending"><span>库房发货</span><strong>待发货 '+pending+' 单<i aria-hidden="true">›</i></strong></button><button type="button" class="tile home-stat" data-action="home-stock"><span>库存查询</span><strong>可用 '+available+' 双<i aria-hidden="true">›</i></strong></button></div>';
}
function home(){if(mode==="warehouse"){renderWarehouseHome();return}const all=inventory(d),pending=d.sales.filter(s=>s.status==="待发货").length,rr=d.returns.filter(s=>s.status==="待收货审核").length;root.innerHTML=compactMainTitle("工作台",(mode==="cloud"?btn("加密备份","backup")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':mode==="preview"?btn("启用云端保存","enable-cloud")+btn("更改登录密码","login-password")+'<span id="visitPrivateEntry"></span>':""))+'<div class="notice">'+(mode==="cloud"?"账号加密云存储 · 同一账号跨设备同步":mode==="preview"?"可以试进货、开单和查库存。这里的操作只留在本页，退出或刷新后清空，不会写入云端账套。":"公开共享体验 · 所有访客可见 · 请只录入虚构资料")+'</div>'+(mode==="demo"?"":'<div class="actions" style="margin:0 0 12px">'+btn("客户管理","customers")+btn("供货商管理","suppliers")+"</div>")+'<div class="tiles home-summary-strip">'+[["可用库存",all.reduce((s,v)=>s+v.available,0)+" 双","home-stock"],["待发货",pending+" 单","ship-pending"],["待审核退货",rr+" 单","return-review"]].map(([l,v,a])=>'<button type="button" class="tile home-stat" data-action="'+a+'"><span>'+l+'</span><strong>'+v+'<i aria-hidden="true">›</i></strong></button>').join("")+'</div><div class="row home-pending-head"><h2>待发货订单</h2>'+btn("更多","ship-pending")+"</div>"+homeOrderRows(d.sales.filter(s=>s.status==="待发货").slice(-3).reverse())}
function homeOrderRows(orders){
 if(!orders.length)return '<div class="empty">暂无订单</div>';
 return '<div class="home-order-list">'+orders.map(order=>{
  const customer=get(d,"customers",order.customer_id),number=orderNumber(order);
  const qty=d.sale_lines.filter(line=>line.sale_id===order.id).reduce((sum,line)=>sum+line.qty,0);
  return '<button type="button" class="home-order-row" data-action="detail:sale:'+e(order.id)+'"><span class="home-order-name">'+e(customer.name)+'</span><span class="home-order-number">'+e(number)+'</span><span class="home-order-qty">'+e(qty+" 双")+' ›</span></button>';
 }).join("")+'</div>';
}
function boxOptions(data){var _a;const presets=(_a=data.shops[0])==null?void 0:_a.box_presets;return[{title:"女鞋 · 20 双标准箱",category:"女鞋",sizes:BOX_WOMEN,counts:[3,4,5,5,3]},{title:"女鞋 · 自配",category:"女鞋",sizes:BOX_WOMEN,counts:[]},{title:"男鞋 · 自配",category:"男鞋",sizes:BOX_MEN,counts:[]}].concat(Array.isArray(presets)?presets.filter(p=>p&&typeof p.title=="string"&&p.title.trim()&&p.title.length<=24&&validRun(p.sizes,p.counts)).slice(0,30):[])}
function normalizedCartonSize(raw){
 const input=String(raw??"").normalize("NFKC").trim(); // 支持全角输入，不吞掉非数字内容。
 if(!/^\d{1,2}(?:\.\d{1,2})?$/.test(input))return null; // 最多两位整数与两位小数。
 const size=Number(input); // 41 与 41.0 是同一尺码。
 return size>0?size:null; // 不产生 0 码。
}
function validRun(sizes,counts){
 if(!Array.isArray(sizes)||!Array.isArray(counts)||!sizes.length||sizes.length!==counts.length)return false; // 每个尺码对应一个双数。
 const normalized=sizes.map(normalizedCartonSize); // 校验保存的数据，而不只校验前端。
 return normalized.every(size=>size!==null)&&new Set(normalized).size===sizes.length&&counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=BOX_SIZE_MAX)&&counts.some(n=>n>0); // 防止重复鞋码、负数和空箱。
}
function sizeRun(sizes,counts){if(Array.isArray(counts)&&counts.some(n=>Number.isSafeInteger(n)&&n>BOX_SIZE_MAX))check(false,"每箱每个尺码最多 20 双，请调整配码。");return check(validRun(sizes,counts),"请至少填一个尺码的双数"),sizes.map((size,i)=>({size:String(size),qty:counts[i]})).filter(row=>row.qty)}
function checkedBoxRun(sizes,counts,capacity){
  const run=sizeRun(sizes,counts);
  check(capacity===20||capacity===30,"每箱规格只能选 20 双或 30 双。");
  check(boxQty(counts)===capacity,"配码合计必须等于所选的每箱双数。");
  return run;
}
function purchaseUnitCents(raw){const str=String(raw??"").trim();check(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(str),"请输入非负金额，最多两位小数。");const [whole,fraction=""]=str.split("."),value=Number(whole)*100+Number(fraction.padEnd(2,"0"));check(Number.isSafeInteger(value)&&value<=1e11,"金额超出范围。");return value}
function purchaseDraftLineCents(row){
  const pick=row.boxChoice,quantity=row.hasAttribute("data-box-row")?(pick?pick.boxes*boxQty(pick.counts):0):(Number(row.querySelector("[name=qty]").value)||0);
  return quantity*cents(Number(row.querySelector("[name=cost]").value)||0);
}
function purchaseProjectedLineCents(row){
 const unit=row.querySelector("[name=cost]");
 if(!unit||!unit.value||unit.validity.badInput)return 0;
 try{
  const price=purchaseUnitCents(unit.value);
  if(row.hasAttribute("data-box-row")){
   const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent);
   return (capacity===20||capacity===30)&&Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX?price*capacity*boxes:0;
  }
  const count=Number(row.querySelector("[name=qty]").value);
  return Number.isSafeInteger(count)&&count>0&&count<=1e6?price*count:0;
 }catch(err){return 0;}
}
function paintCartonCost(row){
  const el=row.querySelector("[name=cost]"),out=row.querySelector("[data-carton-amount]");
  const capacity=Number(row.querySelector("[data-carton-capacity]").value),boxes=Number(row.querySelector("[data-carton-boxes]").textContent);
  let next="";
  if(el.value&&!el.validity.badInput)try{
    const centsPerBox=purchaseUnitCents(el.value)*capacity,tr=x=>interfaceLanguage.translate(x);
    next=tr("每箱金额")+" "+fmt(centsPerBox/100)+" · "+tr("本行金额")+" "+fmt(centsPerBox*boxes/100);
  }catch(err){}
  const valid=!!next;
  out.hidden=!valid;
  if(out.textContent!==next)out.textContent=next;
}
function expandPurchaseBoxes(groups){const lines=[],presets=[];let boxNo=0;for(const row of groups){if(!row.box){lines.push(row);continue}const{sizes,counts,boxes,title,presetName,capacity}=row.box;check(Number.isSafeInteger(boxes)&&boxes>=1&&boxes<=BOX_MAX,"每组箱数须为 1–99");const run=checkedBoxRun(sizes,counts,capacity),boxTitle=word(title),unit=purchaseUnitCents(row.cost)/100;presetName&&presets.push({title:word(presetName),sizes,counts,...shoeCategories.includes(row.category)?{category:row.category}:{}});for(let i=0;i<boxes;i++){boxNo++;for(const item of run)lines.push({sku:row.sku,name:row.name,color:row.color,cost:unit,category:row.category,brand:row.brand,size:item.size,qty:item.qty,box_no:boxNo,box_title:boxTitle})}}return check(boxNo<=BOX_MAX,"一张进货单最多登记 99 箱，请分单入库"),{lines,presets}}
function rememberBoxPresets(data,presets){if(!presets.length)return;const shop=data.shops[0],saved=Array.isArray(shop.box_presets)?shop.box_presets.slice():[];for(const p of presets){const prev=saved.find(x=>x.title===p.title);if(prev){check(JSON.stringify([prev.sizes,prev.counts])===JSON.stringify([p.sizes,p.counts]),"箱型名称已存在，请换一个名称");continue}check(saved.length<30,"已保存 30 个箱型，请取消保存新箱型"),saved.push(p)}shop.box_presets=saved}
function boxQty(counts){return counts.reduce((n,c)=>n+(Number(c)||0),0)}
function boxLine(){
 const colorName="carton_color_"+(++cartonColorSerial);
 return '<div class="formline" data-box-row><div class="row"><h3>整箱进货 <span class="carton-range" translate="no"><span data-carton-range="zh"></span><span data-carton-range="en"></span><span data-carton-range="ja"></span></span></h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field(colorName,"颜色","text",'required autocomplete="off" data-carton-color')+brandEditField()+purchasePriceField('min="0" max="1000000000" step=".01" inputmode="decimal" required')+'</div>'
 +'<div class="carton-inline"><input type="hidden" name="category" value=""><div class="carton-genders" role="group" aria-label="鞋类"><button type="button" class="secondary" data-carton-gender="女鞋" aria-pressed="false">女鞋</button><button type="button" class="secondary" data-carton-gender="男鞋" aria-pressed="false">男鞋</button></div>'
 +'<div class="carton-controls"><label>每箱规格<select data-carton-capacity><option value="20">20 双</option><option value="30">30 双</option></select></label><div><span class="carton-box-label">箱数</span><div class="carton-stepper" role="group" aria-label="箱数"><button type="button" class="secondary" data-carton-less aria-label="减少一箱">−</button><output data-carton-boxes aria-live="polite">1</output><button type="button" class="secondary" data-carton-more aria-label="增加一箱">+</button></div></div></div>'
 +'<p class="meta carton-status" data-carton-status role="status"></p><p class="meta carton-amount" data-carton-amount role="status" hidden></p><div data-carton-fields hidden></div></div></div>';
}
function boxSizeQuantityWheel(host,picked,onPick,maximum=BOX_SIZE_MAX,labelFor=String){const style=getComputedStyle(host),step=parseFloat(style.getPropertyValue('--qty-wheel-step'))||33,neighbors=style.getPropertyValue('--qty-wheel-neighbors').trim()==="0"?0:1;const track=document.createElement("div");track.className="box-qty-track",track.style.height=(maximum+1+2*neighbors)*step+"px";const cells=Array.from({length:11},()=>{const el=document.createElement("span");return el.className="box-qty-option",el.setAttribute("aria-hidden","true"),wheelFeedback.face(el),track.appendChild(el),el});host.appendChild(track);const clamp=n=>Math.max(0,Math.min(maximum,n));let index=-1,timer;wheelFeedback.bind(host);function choose(n,snap=!1){const next=clamp(n);if(next!==index&&index>=0)wheelFeedback.tick(host);next!==index&&(index=next,host.setAttribute("aria-valuenow",String(index)),cells.forEach((el,i)=>{const value=index+i-5;el.hidden=value<0||value>maximum,!el.hidden&&(el.dataset.wheelValue=String(value),el.firstElementChild.textContent=labelFor(value),el.style.top=(value+neighbors)*step+"px",el.classList.toggle("selected",value===index))}),onPick(index)),snap&&host.scrollTop!==index*step&&(host.scrollTop=index*step);wheelFeedback.qtyPaint(host,cells,step)}host.addEventListener("scroll",()=>{choose(Math.round(host.scrollTop/step)),clearTimeout(timer),timer=setTimeout(()=>{host.isConnected&&choose(Math.round(host.scrollTop/step),!0)},140)},{passive:!0}),host.addEventListener("click",ev=>{const option=ev.target.closest("[data-wheel-value]");option&&choose(Number(option.dataset.wheelValue),!0)}),host.addEventListener("keydown",ev=>{const steps={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10};Object.prototype.hasOwnProperty.call(steps,ev.key)&&(ev.preventDefault(),choose(index+steps[ev.key],!0)),(ev.key==="Home"||ev.key==="End")&&(ev.preventDefault(),choose(ev.key==="Home"?0:maximum,!0))}),choose(picked,!0)}
function wireCartonRow(row,calc){
 const $=selector=>row.querySelector(selector); // 只修改本组整箱。
 const category=$("[name=category]"),capacity=$("[data-carton-capacity]"),amount=$("[data-carton-boxes]"),fields=$("[data-carton-fields]"),notice=$("[data-carton-status]");
 const drafts=Object.fromEntries([["女鞋",BOX_WOMEN],["男鞋",BOX_MEN]].map(([key,sizes])=>[key,{sizes:[...sizes],counts:sizes.map(()=>0)}])); // 男女鞋各自保留填写结果。
 let boxes=1; // 箱数仍共用现有加减按钮。
 const tr=text=>interfaceLanguage.translate(text); // 复用界面语言的翻译。
 function update(){
  const active=drafts[category.value]; // 没选鞋类前不产生有效配码。
  const target=Number(capacity.value),total=boxQty(active?.counts??[]),diff=target-total; // 每箱合计仍要符合箱规格。
  amount.textContent=String(boxes); // 显示当前箱数。
  $("[data-carton-less]").disabled=boxes<=1;$("[data-carton-more]").disabled=boxes>=BOX_MAX; // 沿用原箱数上下限。
  row.boxChoice=active&&diff===0?{boxes,sizes:[...active.sizes],counts:[...active.counts],title:category.value+" · 自配",capacity:target,presetName:""}:null; // 保存完整尺码与数量，而不是只存滚轮位置。
  const status=!active?tr("先选女鞋或男鞋。"):diff?tr(diff>0?"还差 {n} 双。":"超出 {n} 双，请减少双数。").replace("{n}",String(Math.abs(diff))):tr("配码已配齐。")+" "+total+" × "+boxes+" = "+total*boxes+" "+tr("双"); // 即时报不齐或超出。
  if(notice.textContent!==status)notice.textContent=status; // 数量没变化时不要重复朗读。
  notice.classList.toggle("carton-invalid",!!active&&diff!==0); // 尚未选择不标红。
  calc(); // 更新单据合计。
 }
 function appendWheel(grid,active,index){
  const size=active.sizes[index]; // 鞋码已标准化，可以安全显示。
  const column=document.createElement("div"); // 把新滚轮接在末尾，不重建已选滚轮。
  column.className="box-size-column";
  column.innerHTML='<span aria-hidden="true">'+e(size+"码")+'</span><div class="box-size-dial"><div class="box-qty-wheel" data-box-size="'+index+'" role="spinbutton" tabindex="0" aria-label="'+e(size+"码双数")+'" aria-valuemin="0" aria-valuemax="'+BOX_SIZE_MAX+'"></div></div>';
  grid.append(column); // 滚轮挂到页面后再恢复已选双数。
  if(active.sizes.length>5){grid.style.gridTemplateColumns="repeat("+active.sizes.length+", minmax(50px, 1fr))";grid.style.overflowX="auto";} // 手机窄屏横滑，不把数字挤小。
  boxSizeQuantityWheel(column.querySelector("[data-box-size]"),active.counts[index],number=>{
   const changed=active.counts[index]!==number; // 初始化和真正滚动要分开处理。
   if(changed){active.counts[index]=number;draftTouched=true;} // 用户拨动只改这一列。
   update();
   if(changed)row.dispatchEvent(new Event("carton-quantities",{bubbles:true})); // 保留已有配码监听。
  });
  return column; // 添加后可以把对应滚轮滚入视野。
 }
 function renderWheels(){
  const active=drafts[category.value]; // 只渲染当前鞋类。
  fields.hidden=false;
  fields.innerHTML='<div class="box-size-grid"></div><div class="actions"><button type="button" class="secondary" data-add-carton-size aria-expanded="false">添加鞋码</button></div><div class="fields" data-carton-size-editor hidden style="display:none"><label>鞋码<input type="text" inputmode="decimal" maxlength="6" autocomplete="off" data-custom-carton-size></label><button type="button" class="secondary" data-confirm-carton-size>添加</button><p class="meta" data-custom-carton-error role="status" hidden></p></div>';
  const grid=fields.querySelector(".box-size-grid"),toggle=fields.querySelector("[data-add-carton-size]"),editor=fields.querySelector("[data-carton-size-editor]"),input=editor.querySelector("input"),error=editor.querySelector("[data-custom-carton-error]");
  for(let i=0;i<active.sizes.length;i++)appendWheel(grid,active,i); // 按原顺序恢复滚轮。
  const report=message=>{error.textContent=tr(message);error.hidden=!message;}; // 提示留在鞋码输入旁。
  const show=visible=>{editor.hidden=!visible;editor.style.display=visible?"":"none";toggle.setAttribute("aria-expanded",String(visible));if(visible)input.focus();}; // 添加完收起输入，不影响数量滚轮。
  function addSize(){
   const size=normalizedCartonSize(input.value); // 去掉多余零、兼容全角数字。
   if(size===null){report("请输入有效鞋码，例如 41 或 41.5。");return;}
   if(active.sizes.length>=30){report("每组最多添加到 30 个鞋码。");return;}
   if(active.sizes.includes(size)){report("这个鞋码已经有滚轮。");return;}
   active.sizes.push(size);active.counts.push(0); // 新鞋码从零开始，不自动改变总数。
   draftTouched=true; // 离开时沿用已有未保存提示。
   const column=appendWheel(grid,active,active.sizes.length-1); // 不清空前面的尺码。
   input.value="";input.setCustomValidity("");report("");show(false);
   grid.scrollLeft=grid.scrollWidth; // 手机一眼看到新增在最后的滚轮。
   column.querySelector("[data-box-size]").focus({preventScroll:true});
  }
  toggle.onclick=()=>{const opening=editor.hidden;if(!opening){input.value="";input.setCustomValidity("");}report("");show(opening);}; // 展开或者收起手动录入。
  editor.querySelector("[data-confirm-carton-size]").onclick=addSize;
  input.oninput=()=>{input.setCustomValidity(input.value.trim()?tr("请先点添加鞋码。"):"");report("");}; // 防止输入了新尺码但未添加就保存。
  input.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();addSize();}}; // 回车只添加尺码，不提交进货单。
 }
 function select(key){
  category.value=key; // 选择鞋类后默认滚轮可见。
  for(const peer of row.querySelectorAll("[data-carton-gender]"))peer.setAttribute("aria-pressed",String(peer.dataset.cartonGender===key));
  renderWheels();update();
 }
 for(const chip of row.querySelectorAll("[data-carton-gender]"))chip.onclick=()=>{if(category.value!==chip.dataset.cartonGender){draftTouched=true;select(chip.dataset.cartonGender);}};
 row.readCartonWork=()=>appCloneData({category:category.value,capacity:capacity.value,boxes,drafts}); // 草稿保留未配齐双数及尚未选定鞋类的箱规。
 row.restoreCartonWork=work=>{
  boxes=work.boxes;capacity.value=work.capacity;
  for(const key of Object.keys(drafts))if(work.drafts?.[key])drafts[key]=appCloneData(work.drafts[key]);
  if(Object.hasOwn(drafts,work.category))select(work.category);else update();
 };
 row.restoreCartonDraft=group=>{
  const choice=group.box,key=group.category;
  if(!Object.hasOwn(drafts,key))return; // 不猜旧记录的鞋类。
  drafts[key]={sizes:choice.sizes.map(normalizedCartonSize),counts:[...choice.counts]}; // 原样恢复已存动态尺码及数量。
  boxes=choice.boxes;capacity.value=String(choice.capacity);
  select(key);draftTouched=false;
 };
 const step=dir=>{boxes=Math.max(1,Math.min(BOX_MAX,boxes+dir));draftTouched=true;update();}; // 每组箱数改动不重建滚轮。
 $("[data-carton-less]").onclick=()=>step(-1);$("[data-carton-more]").onclick=()=>step(1);
 capacity.onchange=update;
 update();
}
function boxBalances(data,purchaseId){const byBox=new Map,variants=new Map(data.variants.map(v=>[v.id,v])),movements=new Map,held=new Map,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));for(const m of data.inventory_movements)movements.set(m.lot_id,(movements.get(m.lot_id)||0)+m.qty_delta);for(const l of data.sale_lines)pending.has(l.sale_id)&&held.set(l.lot_id,(held.get(l.lot_id)||0)+l.qty);for(const l of data.purchase_lines){if(!l.box_no||purchaseId&&l.purchase_id!==purchaseId)continue;const key=l.purchase_id+":"+l.box_no,v=variants.get(l.variant_id);if(!v)continue;byBox.has(key)||byBox.set(key,{doc:l.purchase_id,no:l.box_no,title:l.box_title,variant:v,sizes:[],physical:0,available:0});const box=byBox.get(key),physical=movements.get(l.id)||0,available=physical-(held.get(l.id)||0);const old=box.sizes.find(item=>item.size===v.size);old?(old.physical+=physical,old.available+=available):box.sizes.push({size:v.size,physical,available});box.physical+=physical,box.available+=available}return[...byBox.values()]}
function boxCard(box,includeDoc=!1){const v=box.variant,p=get(d,"products",v.product_id);return'<div class="record box-record"><div class="row"><b>'+e(orderNumber(get(d,"purchases",box.doc))+" · 第 "+box.no+" 箱")+"</b><small>实物 "+box.physical+" · 可用 "+box.available+" 双</small></div><p>"+e(p.sku+" · "+p.name+" · "+v.color+" · "+box.title)+'</p><div class="meta">'+e(box.sizes.map(s=>s.size+"码×"+s.physical).join(" · "))+"</div>"+(includeDoc?btn("采购详情","detail:purchase:"+box.doc):"")+"</div>"}
function emptyStockQuery(){return{category:"",supplier:"",color:"",size:"",term:"",boxTerm:""}}
function stockBySupplier(data,supplier=""){if(mode==="warehouse")return data.variants.flatMap((v,i)=>{
const entry=warehouseSnapshot.stock[i],parts=entry.by_supplier||[];
if(!supplier)return [{...v,...entry}];
const match=parts.find(row=>row.id===supplier);
return match?[{...v,...entry,physical:match.physical,reserved:match.reserved,available:match.available,discounted:match.discounted,by_supplier:[match]}]:[];
});const variants=new Map(data.variants.map(v=>[v.id,v])),stock2=new Map,source=supplier?lotSupplierLookup(data):null,pending=new Set(data.sales.filter(s=>s.status==="待发货").map(s=>s.id));function row(id){const v=variants.get(id);return v?(stock2.has(id)||stock2.set(id,{...v,physical:0,reserved:0,available:0,discounted:0}),stock2.get(id)):null}if(!supplier)for(const v of data.variants)row(v.id);for(const m of data.inventory_movements){if(source&&source(m.lot_id)!==supplier)continue;const a=row(m.variant_id);a&&(a.physical+=m.qty_delta,a.available+=m.qty_delta,m.condition==="折价"&&(a.discounted+=m.qty_delta))}for(const l of data.sale_lines){if(!pending.has(l.sale_id)||source&&source(l.lot_id)!==supplier)continue;const a=row(l.variant_id);a&&(a.reserved+=l.qty,a.available-=l.qty,l.condition==="折价"&&(a.discounted-=l.qty))}return[...stock2.values()]}
function stockCategoryMatches(v){const actual=get(d,"products",v.product_id).category;return!stockQuery.category||(stockQuery.category==="unknown"?!shoeCategories.includes(actual):actual===stockQuery.category)}
function stockFilterPanel(box){const name=box?"boxTerm":"term",id=box?"boxSearch":"search",placeholder=box?"单号、型号、鞋名、颜色或箱号":"型号、鞋名、颜色或尺码";return'<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row'+(box?"":" stock-size-tools")+'"><input id="'+id+'" aria-label="库存关键词" placeholder="'+placeholder+'" value="'+e(stockQuery[name])+'"><button type="button" class="secondary" data-stock-clear>清除筛选</button>'+(box?"":btn("按箱看","stock-boxes"))+'</div><div class="stock-option-row"><details class="stock-advanced"'+(stockDetailsOpen?' open':'')+'><summary><span>筛选条件</span> <span data-stock-active translate="no"></span></summary><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label>供货商<select data-stock-query="supplier">'+saleSupplierOptions()+'</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></details><label class="stock-zero-option"><input type="checkbox" data-stock-hide-zero'+(stockQuery.hideZero?' checked':'')+'> <span>隐藏零库存</span></label></div></section>'}
function wireStockFilters(box,draw){const panel=root.querySelector(".stock-filter-panel"),term=box?"boxTerm":"term",search=panel.querySelector("input"),controls=Object.fromEntries([...panel.querySelectorAll("[data-stock-query]")].map(x=>[x.dataset.stockQuery,x]));function paint(){[...controls.supplier.options].some(o=>o.value===stockQuery.supplier)||(stockQuery.supplier="");const variants=stockBySupplier(d,stockQuery.supplier).filter(stockCategoryMatches);for(const key of["color","size"]){const other=key==="color"?"size":"color",chosen=stockQuery[key],peer=stockQuery[other],filtered=variants.filter(v=>!peer||String(v[other])===peer);chosen&&!filtered.some(v=>String(v[key])===chosen)&&filtered.push({[key]:chosen}),controls[key].innerHTML=saleFacetOptions(filtered,key)}for(const[key,el]of Object.entries(controls))el.value=stockQuery[key];search.value=stockQuery[term],panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean)}panel.addEventListener("change",ev=>{const key=ev.target.dataset.stockQuery;key&&(stockQuery[key]=ev.target.value,paint(),draw())}),search.oninput=()=>{stockQuery[term]=search.value,panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean),draw()},panel.querySelector("[data-stock-clear]").onclick=()=>{stockQuery=emptyStockQuery(),paint(),draw()},paint()}
function stockRowVisible(row){
 return !stockQuery.hideZero||!(row.physical===0&&row.reserved===0&&row.available===0&&row.discounted===0);
}
function stockBoxVisible(box){
 return !stockQuery.hideZero||!(box.physical===0&&box.available===0&&box.sizes.every(s=>s.physical===0&&s.available===0));
}
function wireStockViewOptions(box,draw){
 const panel=root.querySelector(".stock-filter-panel"),details=panel.querySelector(".stock-advanced"),checkbox=panel.querySelector("[data-stock-hide-zero]"),count=panel.querySelector("[data-stock-active]");
 function paint(){
  checkbox.checked=!!stockQuery.hideZero;
  const n=["category","supplier","color","size"].filter(k=>stockQuery[k]).length;
  count.textContent=n?"("+n+")":"";
 }
 function refresh(){paint();draw();}
 details.addEventListener("toggle",()=>{stockDetailsOpen=details.open;});
 checkbox.addEventListener("change",()=>{stockQuery.hideZero=checkbox.checked;panel.querySelector("[data-stock-clear]").disabled=!Object.values(stockQuery).some(Boolean);refresh();});
 wireStockFilters(box,refresh);paint();
}
function stockBoxes(){root.innerHTML=head("按箱查库存",btn("按尺码看","stock-sizes"))+stockFilterPanel(!0)+'<div id="boxList"></div>';const list=document.getElementById("boxList");let page=1;function draw(){const k=stockQuery.boxTerm.trim().toLowerCase(),orders=new Map(d.purchases.map(p=>[p.id,p])),rows=boxBalances(d).reverse().filter(b=>{var _a;if(!stockBoxVisible(b)||!stockCategoryMatches(b.variant)||stockQuery.supplier&&((_a=orders.get(b.doc))==null?void 0:_a.supplier_id)!==stockQuery.supplier||stockQuery.color&&b.variant.color!==stockQuery.color||stockQuery.size&&!b.sizes.some(v=>String(v.size)===stockQuery.size))return!1;const p=get(d,"products",b.variant.product_id);return[orderLookupText(get(d,"purchases",b.doc)),b.no+"箱",p.sku,p.name,b.variant.color,b.title].join(" ").toLowerCase().includes(k)}),pages=Math.max(1,Math.ceil(rows.length/20));page=Math.min(page,pages),list.innerHTML='<div class="record-count">共 '+rows.length+" 箱</div>"+(rows.length?businessCardSortBar("stock-boxes",[["model","型号"],["physical","实物"],["available","可用"]])+businessListSorted("stock-boxes",rows,{model:b=>get(d,"products",b.variant.product_id).sku,physical:b=>b.physical,available:b=>b.available}).slice((page-1)*20,page*20).map(b=>boxCard(b,!0)).join(""):'<div class="empty">暂无整箱记录</div>')+'<div class="row record-paging"><button data-box-prev '+(page===1?"disabled":"")+">上一页</button><small>"+page+" / "+pages+"</small><button data-box-next "+(page===pages?"disabled":"")+">下一页</button></div>",wireBusinessListSort(list,"stock-boxes",()=>{page=1;draw()}),list.querySelector("[data-box-prev]").onclick=()=>{page--,draw()},list.querySelector("[data-box-next]").onclick=()=>{page++,draw()}}wireStockViewOptions(!0,()=>{page=1,draw()}),draw()}
function stepPurchasePrice(raw,step){
 if(![-1000,-100,100,1000].includes(step))return null;
 try{
  const unit=raw===""?0:purchaseUnitCents(raw),next=Math.max(0,unit+step);
  return next>1e11?null:String(next/100);
 }catch{return null;}
}
function previousPurchasePrices(data,supplierName){
 const supplier=data.suppliers.find(row=>row.name===String(supplierName??"").trim()&&!row.inactive_at);
 if(!supplier)return new Map();
 const orders=new Map(data.purchases.filter(row=>row.supplier_id===supplier.id&&!row.voided_at&&row.status!=="已取消").map(row=>[row.id,Date.parse(row.created_at)]));
 const variants=new Map(data.variants.map(v=>[v.id,v.product_id])),models=new Map(data.products.map(p=>[p.id,p.sku]));
 const results=new Map();
 for(const line of data.purchase_lines){
  const time=orders.get(line.purchase_id),sku=models.get(variants.get(line.variant_id));
  if(!Number.isFinite(time)||!sku)continue;
  const prior=results.get(sku);
  if(!prior||time>prior.time)results.set(sku,{time,values:new Set(),invalid:false});
  const result=results.get(sku);
  if(time!==result.time)continue;
  try{if(line.unit_cost==null||line.unit_cost==="")throw Error();result.values.add(purchaseUnitCents(line.unit_cost));}catch{result.invalid=true;}
 }
 // Only suggest a single unambiguous cost in the latest matching receipt(s); never guess across models.
 return new Map([...results].filter(([,value])=>!value.invalid&&value.values.size===1).map(([sku,value])=>[sku,[...value.values][0]]));
}
function centeredPairPriceField(name,title,attrs){
 return '<label class="pair-price-field"><span>'+e(title)+'</span><input name="'+e(name)+'" type="number" '+attrs+'></label>';
}
function pairPriceSteps(kind,fieldMarkup){
 const action=(step,label,title)=>'<button type="button" class="secondary" data-pair-price-step="'+step+'" aria-label="'+kind+title+'">'+label+'</button>';
 return action(-1000,"−10","减十元")+action(-100,"−1","减一元")+fieldMarkup+action(100,"＋1","加一元")+action(1000,"＋10","加十元");
}
function purchasePriceField(attrs){
 return '<div class="purchase-pair-price"><div class="purchase-pair-inline">'+pairPriceSteps("进价",centeredPairPriceField("cost","每双进价",attrs))+'</div>'+
  '<div class="purchase-pair-secondary"><button type="button" class="secondary" data-pair-price-clear hidden>清空进价</button>'+
  '<button type="button" class="secondary" data-pair-price-previous hidden><span>沿用上次</span> <span data-pair-price-value translate="no"></span></button></div></div>';
}
function wirePurchasePriceControls(form,lines){
 let lastData,lastSupplier,history=new Map();
 const refreshHistory=()=>{
  const supplier=form.elements.party.value.trim();
  if(lastData!==d||lastSupplier!==supplier){lastData=d;lastSupplier=supplier;history=previousPurchasePrices(d,supplier);}
  return history;
 };
 function paint(){
  const prices=refreshHistory();
  for(const row of lines.children){
   const price=row.querySelector("[name=cost]"),sku=row.querySelector("[name=sku]"),clear=row.querySelector("[data-pair-price-clear]"),prior=row.querySelector("[data-pair-price-previous]");
   if(!price||!sku||!clear||!prior)continue;
   const cents=prices.get(sku.value.trim());
   clear.hidden=!price.value&&!price.validity.badInput;
   prior.hidden=cents===undefined;
   const label=prior.querySelector("[data-pair-price-value]"),next=cents===undefined?"":fmt(cents/100);
   if(label.textContent!==next)label.textContent=next;
  }
 }
 form.addEventListener("click",event=>{
  const button=event.target.closest("[data-pair-price-step],[data-pair-price-clear],[data-pair-price-previous]");
  if(!button||saving||button.hidden)return;
  const row=button.closest(".formline"),price=row?.querySelector("[name=cost]");
  if(!price)return;
  let next;
  if(button.hasAttribute("data-pair-price-clear"))next="";
  else if(button.hasAttribute("data-pair-price-previous")){
   const amount=refreshHistory().get(row.querySelector("[name=sku]").value.trim());
   if(amount===undefined)return;
   next=String(amount/100);
  }else{
   if(price.validity.badInput)return;
   next=stepPurchasePrice(price.value,Number(button.dataset.pairPriceStep));
   if(next===null)return;
  }
  const clear=button.hasAttribute("data-pair-price-clear");
  price.value=next;draftTouched=true;
  price.dispatchEvent(new Event("input",{bubbles:true})); // Same calculation/draft path as typing.
  if(clear)row.querySelector('[data-pair-price-step="1000"]')?.focus({preventScroll:true});
 });
 return paint;
}
function purchaseLine(){return'<div class="formline"><div class="row"><h3>进货明细</h3>'+btn("移除","remove")+'</div><div class="fields">'+field("sku","型号","text","required")+field("name","鞋名","text","required")+field("color","颜色","text","required")+shoeCategoryField("")+brandEditField()+field("size","尺码","text","required")+field("qty","双数","number",'inputmode="numeric" min="1" step="1" required')+purchasePriceField('inputmode="decimal" min="0" step=".01" required')+"</div></div>"}
function shoeCategoryField(value){return'<label>鞋类<select name="category"><option value="">未标记</option>'+shoeCategories.map(c=>'<option value="'+c+'"'+(c===value?" selected":"")+">"+c+"</option>").join("")+"</select></label>"}
function typedBrand(data,raw){const name=String(raw||"").trim();if(!name)return"";check(name.length<=40,"品牌最多 40 字");const same=data.products.find(p=>typeof p.brand=="string"&&p.brand.toLowerCase()===name.toLowerCase());return same?same.brand:name}
function brandsOf(products){const map=new Map;for(const p of products)typeof p.brand=="string"&&p.brand.trim()&&map.set(p.brand.toLowerCase(),p.brand);return[...map.values()].sort((a,b)=>a.localeCompare(b,"zh-CN"))}
function brandOptions(brands){return brands.map(b=>'<option value="brand:'+e(b.toLowerCase())+'">'+e(b)+"</option>").join("")}
function brandEditField(value=""){const brands=brandsOf(d.products);return'<div data-brand-editor><label>品牌<select name="brandPick"><option value="">未标记</option>'+brandOptions(brands)+'<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace('value="brand:'+e(value.toLowerCase())+'"','value="brand:'+e(value.toLowerCase())+'" selected')}
function brandEditorChange(holder){const el=holder.querySelector("[name=brandNew]"),active=holder.querySelector("[name=brandPick]").value==="new:";holder.querySelector("[data-brand-new]").hidden=!active,el.disabled=!active,el.required=active,active&&el.focus()}
function chosenBrand(holder){const select=holder.querySelector("[name=brandPick]");return select.value?select.value==="new:"?typedBrand(d,holder.querySelector("[name=brandNew]").value):select.options[select.selectedIndex].textContent:""}
function saleVariants(category,supplierId,condition=""){const allowed=inventory(d).filter(v=>v.available>0&&(!category||get(d,"products",v.product_id).category===category));if(!supplierId&&!condition)return allowed;const source=supplierId?lotSupplierLookup(d):null,counts=new Map;for(const l of lots(d))l.available>0&&(!condition||l.condition===condition)&&(!supplierId||source(l.lot_id)===supplierId)&&counts.set(l.variant_id,(counts.get(l.variant_id)||0)+l.available);return allowed.filter(v=>counts.has(v.id)).map(v=>({...v,available:counts.get(v.id)}))}
function shortSaleSupplier(name){return String(name||"").replace(/专卖$/,"").trim()||name}
function saleSupplierOptions(compact=false){return'<option value="">全部供货商</option>'+d.suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,"zh-CN")).map(p=>'<option value="'+e(p.id)+'">'+e(compact?shortSaleSupplier(p.name):p.name)+"</option>").join("")}
function saleFacetOptions(variants,dimension,placeholder=""){const all=placeholder||(dimension==="color"?"全部颜色":"全部尺码"),values=[...new Set(variants.map(v=>String(v[dimension]||"").trim()).filter(Boolean))];return values.sort((a,b)=>a.localeCompare(b,"zh-CN",{numeric:dimension==="size"})),'<option value="">'+all+"</option>"+values.map(v=>'<option value="'+e(v)+'">'+e(v)+(dimension==="size"?"码":"")+"</option>").join("")}
function saleChoices(category,supplierId,available=saleVariants(category,supplierId)){return'<option value="">'+(available.length?"选择型号":"暂无符合条件的型号")+"</option>"+available.map(v=>{const p=get(d,"products",v.product_id),c=p.category,base=e((shoeCategories.includes(c)?c+" · ":"")+label(d,v));return'<option value="'+e(v.id)+'" data-stock-label="'+base+'" data-shoe-title="'+e(p.sku+" · "+p.name)+'" data-shoe-sku="'+e(p.sku)+'" data-shoe-color="'+e(v.color)+'" data-shoe-size="'+e(v.size)+'">'+base+"</option>"}).join("")}
function editShoeCategory(variantId){const v=get(d,"variants",variantId),p=get(d,"products",v.product_id);dlg.innerHTML='<div class="row"><h2>标记鞋类和品牌</h2>'+btn("取消","close")+"</div><p>"+e(p.sku+" · "+p.name)+'</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">'+shoeCategoryField(p.category)+brandEditField(typeof p.brand=="string"?p.brand:"")+'<button type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';const f=dlg.querySelector("form"),button=f.querySelector("button"),cancel=dlg.querySelector('[data-action="close"]'),status=f.querySelector("[data-category-status]");f.elements.brandPick.onchange=()=>brandEditorChange(f.querySelector("[data-brand-editor]")),f.onsubmit=async ev=>{if(ev.preventDefault(),button.disabled)return;const c=f.elements.category.value;let brand;try{brand=chosenBrand(f)}catch(err){status.textContent=err.message;return}button.disabled=!0,cancel.disabled=!0,status.textContent="正在保存…";try{if(syncPending)try{await syncPending}catch(e2){}if(!f.isConnected)return;await act(()=>atomic(d,x=>{const row=get(x,"products",v.product_id);check(c===""||shoeCategories.includes(c),"请选择有效鞋类"),c?row.category=c:delete row.category,brand?row.brand=brand:delete row.brand}),m=>{status.textContent=m},()=>{})&&showDetail("variant",variantId)}finally{button.disabled=!1,cancel.disabled=!1}},dlg.open||dlg.showModal()}
function latestPurchaseByModel(data){
 const purchasedAt=new Map(data.purchases.map(order=>[order.id,Date.parse(order.created_at)]));
 const modelForVariant=new Map(data.variants.map(variant=>[variant.id,variant.product_id]));
 const latest=new Map();
 for(const line of data.purchase_lines){
  const model=modelForVariant.get(line.variant_id),time=purchasedAt.get(line.purchase_id);
  if(model&&Number.isFinite(time)&&time>(latest.get(model)??-Infinity))latest.set(model,time);
 }
 return latest;
}
function saleModelOptions(available){
 const products=[...new Set(available.map(v=>v.product_id))].map(id=>get(d,"products",id));
 const latest=latestPurchaseByModel(d);
 products.sort((a,b)=>(latest.get(b.id)??-Infinity)-(latest.get(a.id)??-Infinity)||a.sku.localeCompare(b.sku,"zh-CN",{numeric:true})||a.name.localeCompare(b.name,"zh-CN"));
 return '<option value="">'+(products.length?"选择进货型号":"暂无符合条件的型号")+"</option>"+products.map(p=>'<option value="'+e(p.id)+'" translate="no">'+e(p.sku+" · "+p.name)+"</option>").join("");
}
function updateSkuTrigger(row){
 const model=row.querySelector("[name=sale_model]"),variant=row.querySelector("[name=variant_id]"),button=row.querySelector("[data-sku-picker]"),label2=button.querySelector("[data-sku-trigger-label]"),option=model.options[model.selectedIndex];
 const value=option?.value?option.label:interfaceLanguage.translate(option?.label||"选择进货型号");
 if(label2.textContent!==value)label2.textContent=value;
 label2.setAttribute("translate",option?.value?"no":"yes");
 button.setAttribute("aria-label",interfaceLanguage.translate("进货型号")+"："+value);
 row.querySelector("[data-sale-intake]").disabled=!model.value;
 if(variant.value){button.removeAttribute("aria-invalid");row.querySelector("[data-sku-required]").hidden=true}
}
function openSkuPicker(row){
 if(dlg.open)return;
 const model=row.querySelector("[name=sale_model]"),trigger=row.querySelector("[data-sku-picker]");
 trigger.setAttribute("aria-expanded","true");
 openShoeSelect(model,{title:interfaceLanguage.translate("选择进货型号"),search:true,trigger,valid:o=>!o.dataset.saleUnavailable,onClose:()=>trigger.setAttribute("aria-expanded","false")})
}
function saleChip(name,value,label,active,enabled=true){
 return '<button type="button" data-sale-option="'+e(name)+'" data-sale-value="'+e(value)+'" aria-pressed="'+String(active)+'"'+(enabled?"":" disabled")+">"+e(label)+"</button>";
}
