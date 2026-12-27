// Generated from src/pages/sales/ticket-template-*.cjs.
const registry={
"./ticket-template-rules.cjs":(module,require)=>{
"use strict";
/** Sales-ticket template rules. Pure functions; no network, I/O, or account state. */
const fontKeys=Object.freeze(["original","system","hei","song","kai"]);
const sizes=Object.freeze([8,9,10,11,12,14,16,18,20]);
const alignment=Object.freeze(["left","center","right"]);
const zones=Object.freeze({shop:"head",title:"head",number:"head",date:"head",customer:"head",recipient:"head",phone:"head",delivery_address:"head",sku:"columns",color:"columns",size:"columns",quantity:"columns",unit_price:"columns",subtotal:"columns",total_pairs:"foot",total_amount:"foot",received:"foot",paid_words:"foot",note:"foot",stamp:"foot"});
const required=["number","sku","quantity"];
const warehouseFields=new Set(["shop","title","number","date","customer","recipient","phone","delivery_address","sku","color","size","quantity","total_pairs","stamp"]);
const text=(x,max)=>{if(typeof x!=="string"||!x.trim()||x.trim().length>max)throw Error("项目文字长度不正确。");return x.trim();};
const rowId=id=>text(id,80);
function normalizeTicketItem(input){
 const id=rowId(input.id),name=text(input.name,60),{font,size,align,kind,field}=input;
 if(!fontKeys.includes(font)||!sizes.includes(size)||!alignment.includes(align))throw Error("字体、字号或位置不正确。");
 if(!Number.isSafeInteger(input.order)||input.order<1||input.order>100)throw Error("项目排序不正确。");
 const ink=input.ink??"original";if(!["original","black","gray","red"].includes(ink))throw Error("文字颜色不正确。");
 const base={id,name,font,size,align,ink,kind,order:input.order};
 if(kind==="fixed_text"){
  if(!["head","foot"].includes(input.zone))throw Error("固定文字只能放票头或票尾。");
  return {...base,zone:input.zone,literal:text(input.literal,240)};
 }
 if(kind!=="system_field"||!Object.hasOwn(zones,field))throw Error("不能添加未知业务字段。");
 return {...base,zone:zones[field],field};
}
/** Freeze only selected rows into a new version. Never trust a stale editor to replace the active version. */
function nextTicketVersion({templateId,currentVersion,expectedVersion,rows,visibleIds}){
 if(currentVersion!==expectedVersion||!Number.isSafeInteger(currentVersion)||currentVersion<0||currentVersion>=2147483647)throw Error("模板已更新，请重新打开。");
 if(!Array.isArray(rows)||rows.length>100||!Array.isArray(visibleIds))throw Error("模板项目格式不正确。");
 const all=rows.map(normalizeTicketItem),ids=new Set(all.map(x=>x.id)),visible=new Set(visibleIds),fields=all.filter(x=>x.field).map(x=>x.field);
 if(ids.size!==all.length||fields.length!==new Set(fields).size||visible.size!==visibleIds.length||[...visible].some(id=>!ids.has(id)))throw Error("项目重复或已移除。");
 const selected=all.filter(x=>visible.has(x.id)).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 if(required.some(key=>!selected.some(x=>x.field===key)))throw Error("销售单号、型号和双数必须显示。");
 return {templateId:rowId(templateId),version:currentVersion+1,items:selected};
}
/** Freeze the exact version on save; legacy orders do not acquire the current template retrospectively. */
function snapshotTicketVersion(template){
 if(!template)return null;
 return {templateId:template.templateId,version:template.version,items:template.items.map(item=>({...item}))};
}
/** Restrict warehouse output to approved data fields; fixed text is owner-only because it can hold private content. */
function warehouseTicketLayout(snapshot){
 if(!snapshot)return null;
 return {templateId:snapshot.templateId,version:snapshot.version,items:snapshot.items.filter(i=>i.kind==="system_field"&&warehouseFields.has(i.field)).map(i=>({field:i.field,zone:zones[i.field],order:i.order,font:i.font,size:i.size,align:i.align}))};
}
module.exports={normalizeTicketItem,nextTicketVersion,snapshotTicketVersion,warehouseTicketLayout};

},
"./ticket-template-editor.cjs":(module,require)=>{
"use strict";
/** Draft-only editor state; screen edits do not write the business ledger. */
const rules=require("./ticket-template-rules.cjs");
const required=new Set(["number","sku","quantity"]);
const copy=x=>JSON.parse(JSON.stringify(x));
const cleanSealText=x=>{if(typeof x!=="string"||Array.from(x.trim()).length>12||/[\r\n\t]/.test(x))throw Error("印章文字最多12字，只能写一行。");return x.trim();};
const cleanReceiptFooter=x=>{if(typeof x!=="string"||x.length>240)throw Error("票尾说明最多240字。");return x.replace(/\r\n?/g,"\n").trim();};
const cleanShopTitle=x=>{if(typeof x!=="string"||x.trim().length>40||/[\r\n\t]/.test(x))throw Error("票头店名最多40字，只能写一行。");return x.trim();};
const cleanHeadTop=x=>{if(typeof x!=="string"||x.trim().length>40||/[\r\n\t]/.test(x))throw Error("票头第一行最多40字，只能写一行。");return x.trim();};
const cleanHeadNote=x=>{if(typeof x!=="string"||x.length>200)throw Error("电话和联系人最多200字。");return x.replace(/\r\n?/g,"\n").trim();};
const clean=x=>{if(typeof x!=="string"||!x.trim()||x.trim().length>60)throw Error("名称不正确。");return x.trim();};
function createTicketEditor(data,makeId){
 const rows=copy(data.rows), tickets=copy(data.tickets);
 let defaultId=data.defaultId??null;
 const find=(xs,id)=>{const r=xs.find(x=>x.id===id&&!x.archived);if(!r)throw Error("项目或账票不存在。");return r;};
 const visible=(t,id,state)=>{t.visible=t.visible.filter(x=>x!==id);if(state)t.visible.push(id);};
 return {
  getState:()=>copy({rows,tickets,defaultId}),
  addItem(input){
   if(rows.length>=100)throw Error("项目已到上限。");
   const id=makeId();
   const v=rules.normalizeTicketItem({...input,id,order:Math.max(0,...rows.map(r=>r.order))+1});
   if(rows.some(r=>r.id===id||!r.archived&&v.field&&r.field===v.field))throw Error("项目已存在。");
   rows.push(v);return id;
  },
  setStyle(ticketId,itemId,changes){
   const ticket=find(tickets,ticketId),r=find(rows,itemId);
   const current=ticket.overrides?.[itemId]??{};
   const next={font:changes.font??current.font??r.font,size:changes.size??current.size??r.size,align:changes.align??current.align??r.align,display_name:changes.name===undefined?(current.display_name??r.name):clean(changes.name),order:changes.order??current.order??r.order,ink:changes.ink??current.ink??r.ink??"original"};
   rules.normalizeTicketItem({...r,...next,name:next.display_name});
   ticket.overrides={...ticket.overrides,[itemId]:next};
  },
  removeItem(id){
   const r=find(rows,id);
   if(required.has(r.field))throw Error("销售单号、型号和双数不能删除。");
   r.archived=true;
   for(const t of tickets.filter(t=>!t.archived))visible(t,id,false);
  },
  addTicket(rawName,sourceId){
   const name=clean(rawName);
   if(tickets.filter(t=>!t.archived).length>=12)throw Error("账票列已到上限。");
   if(tickets.some(t=>!t.archived&&t.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase()))throw Error("账票名称已存在。");
   const id=makeId();
   if(tickets.some(t=>t.id===id))throw Error("账票编号冲突。");
   const from=sourceId?find(tickets,sourceId):null;
   const selected=from?[...from.visible]:rows.filter(r=>!r.archived&&required.has(r.field)).map(r=>r.id);
   tickets.push({id,name,version:0,visible:selected,overrides:copy(from?.overrides??{}),receiptFooter:from?.receiptFooter??"",sealText:from?.sealText??"",headTop:from?.headTop??"",shopTitle:from?.shopTitle??"",headNote:from?.headNote??"",noSeal:!!from?.noSeal});
   if(!defaultId)defaultId=id;
   return id;
  },
  removeTicket(id,replacementId=null){
   const current=find(tickets,id);
   if(defaultId===id){
    if(replacementId===id)throw Error("请选另一个默认账票。");
    defaultId=replacementId?find(tickets,replacementId).id:tickets.find(t=>!t.archived&&t.id!==id)?.id??null;
   }
   current.archived=true;
  },
  setDefault(id){defaultId=find(tickets,id).id;},
  setVisible(ticketId,itemId,state){
   const t=find(tickets,ticketId),r=find(rows,itemId);
   if(!state&&required.has(r.field))throw Error("销售单号、型号和双数必须显示。");
   visible(t,itemId,Boolean(state));
  },
  setSealText(ticketId,value){find(tickets,ticketId).sealText=cleanSealText(value);},
  setHeadTop(ticketId,value){find(tickets,ticketId).headTop=cleanHeadTop(value);},
  setShopTitle(ticketId,value){find(tickets,ticketId).shopTitle=cleanShopTitle(value);},
  setHeadNote(ticketId,value){find(tickets,ticketId).headNote=cleanHeadNote(value);},
  setNoSeal(ticketId,value){find(tickets,ticketId).noSeal=!!value;},
  setFooter(ticketId,value){find(tickets,ticketId).receiptFooter=cleanReceiptFooter(value);},
  resetStyles(ticketId){
   const t=find(tickets,ticketId);
   t.overrides={}; // Reset this ticket's appearance, not its selected data, siblings or prior issue snapshots.
  },
  moveWithinSection(ticketId,itemId,direction){
   if(direction!==-1&&direction!==1)throw Error("移动方向不正确。");
   const ticket=find(tickets,ticketId),targetRow=find(rows,itemId);
   if(!ticket.visible.includes(itemId))throw Error("只能移动当前票面里的项目。");
   const zone=rules.normalizeTicketItem(targetRow).zone;
   const all=rows.filter(r=>!r.archived&&ticket.visible.includes(r.id))
    .sort((x,y)=>(ticket.overrides?.[x.id]?.order??x.order)-(ticket.overrides?.[y.id]?.order??y.order)||x.id.localeCompare(y.id));
   const members=all.map((r,i)=>rules.normalizeTicketItem(r).zone===zone?i:-1).filter(i=>i>=0);
   const index=all.findIndex(r=>r.id===itemId),neighbor=members[members.indexOf(index)+direction];
   if(neighbor===undefined)return false;
   [all[index],all[neighbor]]=[all[neighbor],all[index]];
   all.forEach((r,i)=>{ticket.overrides={...ticket.overrides,[r.id]:{...(ticket.overrides?.[r.id]??{}),order:i+1}};});
   return true;
  },
  insertBelow(ticketId,anchorId,itemId){
   const ticket=find(tickets,ticketId),anchor=find(rows,anchorId),added=find(rows,itemId);
   const a=rules.normalizeTicketItem(anchor),b=rules.normalizeTicketItem(added);
   if(ticket.visible.includes(itemId)||!ticket.visible.includes(anchorId)||a.zone!==b.zone)throw Error("请选择同一区块里尚未显示的项目。");
   const ordered=rows.filter(r=>!r.archived&&ticket.visible.includes(r.id))
    .sort((x,y)=>(ticket.overrides?.[x.id]?.order??x.order)-(ticket.overrides?.[y.id]?.order??y.order)||x.id.localeCompare(y.id));
   ordered.splice(ordered.findIndex(r=>r.id===anchorId)+1,0,added);visible(ticket,itemId,true);
   ordered.forEach((r,i)=>{ticket.overrides={...ticket.overrides,[r.id]:{...(ticket.overrides?.[r.id]??{}),order:i+1}};});
  },
  preview(id,warehouse=false){
   const t=find(tickets,id);
   const next=rules.nextTicketVersion({templateId:id,currentVersion:t.version,expectedVersion:t.version,rows:rows.filter(x=>!x.archived).map(x=>{const o=t.overrides?.[x.id]??{};return {...x,...o,name:o.display_name??x.name};}),visibleIds:t.visible});
   return warehouse?rules.warehouseTicketLayout(next):next;
  }
 };
}
module.exports={createTicketEditor};

},
"./ticket-template-manager.view.cjs":(module,require)=>{
"use strict";
/** View for managing each sales receipt independently. */
const fonts=[["original","原票黑体"],["system","跟随系统"],["hei","黑体"],["song","宋体"],["kai","楷体"]];
const knownSources=Object.freeze({"shop":"销售单 · 店名","title":"销售单 · 标题","number":"销售单 · 单号","date":"销售单 · 开单日期","customer":"销售单 · 客户名称","recipient":"发货资料 · 收货人","phone":"发货资料 · 电话","delivery_address":"发货资料 · 收货地址","sku":"商品明细 · 型号","color":"商品明细 · 颜色","size":"商品明细 · 尺码","quantity":"商品明细 · 双数","unit_price":"商品明细 · 单价","subtotal":"商品明细 · 小计","total_pairs":"销售单 · 合计双数","total_amount":"销售单 · 销售金额","received":"收款流水 · 累计实收","paid_words":"收款流水 · 实收大写","note":"销售单 · 销售备注","stamp":"销售单 · 专用章"});
const sizes=[8,9,10,11,12,14,16,18,20];
const aligns=[["left","左"],["center","中"],["right","右"]];
const fontStyle={original:'"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif',system:'system-ui,sans-serif',hei:'"SimHei","Noto Sans CJK SC",sans-serif',song:'"Songti SC",SimSun,serif',kai:'"Kaiti SC",KaiTi,serif'};
/** List first, then edit one receipt. No persistence without the approved save adapter. */
function mountTicketManager(host,editor,{save,sample={},renderPreview,openFirst=false,paperLayout=false,onExit,mayExit}={}){
 const doc=host.ownerDocument,root=doc.createElement("section"),listHost=doc.createElement("div"),modal=doc.createElement("dialog"),modalBody=doc.createElement("div"),status=doc.createElement("p");
 modal.setAttribute("aria-label","账票版式设置");modal.className="shoe-ticket-dialog";modal.append(modalBody);
 status.setAttribute("role","status");root.append(listHost,modal,status);host.replaceChildren(root);
 // 改过又没保存就标出来，离开前由外层先问（见 app/dialog-guard.js）；按票面实际样子比较，改回原样不算改过。
 const look=()=>{const s=editor.getState();return JSON.stringify([s.defaultId,s.tickets.map(t=>t.archived?[t.id]:[t.id,t.name,t.receiptFooter??"",t.sealText??"",t.headTop??"",t.shopTitle??"",t.headNote??"",!!t.noSeal,editor.preview(t.id).items])]);};
 let saved=look();
 const markChanged=()=>root.toggleAttribute("data-changed",look()!==saved);
 root.addEventListener("input",markChanged);
 modal.addEventListener("close",()=>{if(target&&root.isConnected&&!modal.open)modal.showModal();}); // 连按 Esc 时浏览器不让拦：没同意离开就再打开
 // 票头、票尾和章，跟着这套账票走；开单时一起存进原单
 const paperOf=()=>{const t=editor.getState().tickets.find(x=>x.id===target)??{};return {...editor.preview(target),paperLayout:2,receiptFooter:t.receiptFooter??"",sealText:t.sealText??"",headTop:t.headTop??"",shopTitle:t.shopTitle??"",headNote:t.headNote??"",noSeal:!!t.noSeal};};
 const repaint=()=>{const paper=modalBody.querySelector("[data-layout-preview]");if(paper&&renderPreview)paper.innerHTML=renderPreview(paperOf())||"";};
 const exit=()=>{if(mayExit&&!mayExit())return;target=null;form="";if(onExit){if(modal.open)modal.close();onExit();}};
 modal.addEventListener("cancel",ev=>{ev.preventDefault();ev.stopPropagation();if(!pending){exit();if(!onExit)draw();}});
 const el=(tag,value)=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;return n;};
 const available=editor.getState().tickets.filter(x=>!x.archived);
 let target=openFirst&&available.length===1?available[0].id:null,pending=false,form="",previewFlash=false,saveConfirmed=false,focusedItem=null;
 const inks=[["original","默认"],["black","黑色"],["gray","深灰"],["red","红色"]];
 const inkStyle={black:"#151515",gray:"#505050",red:"#a5252c"};
 const act=fn=>async()=>{if(pending)return;status.textContent="";try{await fn();}catch(error){status.textContent=error.message;}draw();};
 const uses={"保存设置":"save","关闭（返回账票管理）":"close","关闭":"close","停用账票":"retire","确认停用":"retireConfirm","取消":"retireCancel","恢复默认版式":"reset","新增账票":"new","设为默认":"default","左移":"moveBack","上移":"moveBack","右移":"moveNext","下移":"moveNext"}; // 按钮固定编号
 const btn=(name,fn,disabled=false)=>{const b=el("button",name);b.type="button";b.dataset.use="saleTicket."+(Object.hasOwn(uses,name)?uses[name]:"open");b.disabled=disabled||pending;b.onclick=act(fn);return b;};
 const control=(opts,value,label,cb)=>{const s=el("select");s.setAttribute("aria-label",label);s.disabled=pending;
  for(const x of opts){const [k,v]=Array.isArray(x)?x:[x,x];const o=el("option",v);o.value=k;s.append(o);}s.value=value;
  if(cb)s.onchange=act(()=>cb(s.value));return s;};
 const input=(label,max)=>{const n=el("input");n.type="text";n.maxLength=max;n.setAttribute("aria-label",label);n.placeholder=label;return n;};
 function draw(){
  markChanged();
  const state=editor.getState(),tickets=state.tickets.filter(t=>!t.archived),ticket=tickets.find(t=>t.id===target);
  const body=ticket?modalBody:listHost;
  if(ticket&&!modal.open)modal.showModal();
  if(!ticket&&modal.open)modal.close();
  body.replaceChildren(el("h2",ticket?"账票版式设置":"销售单页面项目管理"));
  body.append(status);
  if(!save)body.append(el("p","样式预览 · 未连接保存"));
  const commit=btn("保存设置",async()=>{const invalid=body.querySelector?.('input[data-ticket-label]:invalid');if(invalid){invalid.reportValidity();return;}pending=true;draw();try{const sent=look();await save(editor.getState());saved=sent;saveConfirmed=true;status.textContent="已保存";}finally{pending=false;}},!save);
  if(saveConfirmed){
   const mark=el("span","✓");mark.className="shoe-action-check";mark.setAttribute("aria-hidden","true");
   commit.className="shoe-action-committed";commit.replaceChildren(mark,doc.createTextNode("已保存"));
   saveConfirmed=false;
  }
  if(!ticket){
   const name=input("账票名称",60),source=control([["","空白账票"],...tickets.map(t=>[t.id,t.name])],"","复制来源");
   body.append(name,source,btn("新增账票",()=>{target=editor.addTicket(name.value,source.value||null);}));
   const list=el("ul");
   for(const item of tickets){
    const li=el("li");
    li.append(btn(item.name,()=>{target=item.id;form="";}),item.id===state.defaultId?el("span","默认") : btn("设为默认",()=>editor.setDefault(item.id)));
    list.append(li);
   }
   if(onExit)body.append(btn("关闭（返回账票管理）",exit));
   body.append(list,commit);return;
  }
  body.append(btn(onExit?"关闭（返回账票管理）":"关闭",exit),el("h3",ticket.name),btn("停用账票",()=>{form="retire";}));
  if(form==="retire"){
   const other=control([["","自动换用其他账票或系统默认"],...tickets.filter(t=>t.id!==target).map(t=>[t.id,t.name])],"","默认替代");
   body.append(el("p","停用只影响新单，旧单仍可原样重打。"),other,btn("确认停用",()=>{editor.removeTicket(target,other.value||null);target=null;form="";}),btn("取消",()=>{form="";}));
  }
  body.append(el("p","项目固定，只调整字体、字号、文字颜色和位置。"),btn("恢复默认版式",()=>{editor.resetStyles(target);status.textContent="已恢复默认预览。点保存设置后才生效。";}));
  if(paperLayout){
   const field=(text,node,value,set)=>{const label=el("label",text);node.setAttribute("aria-label",text.split("（")[0]);node.value=value;label.append(node);node.addEventListener("input",()=>{set(node.value);repaint();});body.append(label);};
   body.append(el("h3","票头固定文字"));
   const topInput=el("input");topInput.type="text";topInput.maxLength=40;topInput.placeholder="例：主营：雪狐狸";
   field("票头第一行（如主营品牌，留空不打印）",topInput,ticket.headTop??"",x=>editor.setHeadTop(target,x));
   const shopInput=el("input");shopInput.type="text";shopInput.maxLength=40;shopInput.placeholder="例：中国鞋城一楼0001档口";
   field("票头店名（留空用百玲鞋业）",shopInput,ticket.shopTitle??"",x=>editor.setShopTitle(target,x));
   const noteInput=el("textarea");noteInput.rows=3;noteInput.maxLength=200;noteInput.placeholder="例：手机/微信：…  联系人：…";
   field("电话和联系人（可换行，留空不打印）",noteInput,ticket.headNote??"",x=>editor.setHeadNote(target,x));
   const sealLabel=el("label"),sealBox=el("input");sealBox.type="checkbox";sealBox.checked=!ticket.noSeal;sealLabel.className="shoe-ticket-check";sealLabel.append(sealBox,el("span","打印印章"));
   sealBox.addEventListener("change",()=>{editor.setNoSeal(target,!sealBox.checked);markChanged();repaint();});body.append(sealLabel);
   const label=el("label","票尾说明（可换行，留空不打印）"),area=el("textarea");area.rows=3;area.maxLength=240;area.setAttribute("aria-label","票尾说明");area.value=ticket.receiptFooter??"";label.append(area);
   area.addEventListener("input",()=>{editor.setFooter(target,area.value);repaint();});body.append(label);
  }
  const scroller=el("div"),table=el("table"),head=el("thead"),heading=el("tr"),data=el("tbody");
  if(paperLayout)table.className="shoe-ticket-style-table";
  for(const c of ["项目名","数据源","字体","字号","颜色","位置","操作"])heading.append(el("th",c));
  head.append(heading);table.append(head,data);scroller.style.overflowX="auto";scroller.append(table);body.append(scroller);
  let version;
  try{version=editor.preview(target);}catch(err){status.textContent=err.message;return;}
  for(const item of version.items){
   const tr=el("tr");
   tr.append(el("th",item.name),el("td",knownSources[item.field]||"系统字段"));
   if(focusedItem===item.id){focusedItem=null;queueMicrotask(()=>{if(tr.isConnected)tr.scrollIntoView?.({block:"center",inline:"nearest",behavior:"auto"});});}
   for(const [values,key,label,fmt] of [[fonts,"font","字体",String],[sizes,"size","字号",Number],[inks,"ink","颜色",String],[aligns,"align","位置",String]]){
    const td=el("td");if(paperLayout)td.dataset.label=label;if(item.field==="stamp"&&key==="ink"){td.append(el("span","固定红章"));tr.append(td);continue;}td.append(control(values,key==="ink"?item.ink??"original":item[key],item.name+" "+label,x=>{editor.setStyle(target,item.id,{[key]:fmt(x)});previewFlash=true;}));tr.append(td);
   }
   const ops=el("td");if(paperLayout)ops.dataset.label="移动";
   const neighbors=version.items.filter(x=>x.zone===item.zone),index=neighbors.findIndex(x=>x.id===item.id);
   const move=n=>{if(editor.moveWithinSection(target,item.id,n)){focusedItem=item.id;previewFlash=true;}};
   ops.append(btn(item.zone==="columns"?"左移":"上移",()=>move(-1),index<=0),
    btn(item.zone==="columns"?"右移":"下移",()=>move(1),index>=neighbors.length-1));
   tr.append(ops);data.append(tr);
  }
  const preview=el("section");if(previewFlash){preview.className="shoe-ticket-preview-flash";previewFlash=false;}preview.setAttribute("aria-label","票面样单预览");preview.append(el("h3","样单预览"));
  if(renderPreview){
   const paper=el("div"),markup=renderPreview(paperLayout?paperOf():version);
   if(paperLayout)paper.dataset.layoutPreview="";
   if(typeof markup==="string"&&markup)paper.innerHTML=markup; // Same escaped print renderer as the actual receipt.
   else paper.textContent="这套试单还没有已保存的原单。先开一张试单，再回来核对真实票面。";
   if(paperLayout){
    const editorLabel=el("label","印章文字（留空用销售专用章）"),field=el("input");editorLabel.hidden=true;field.maxLength=12;field.setAttribute("aria-label","印章文字");field.value=ticket.sealText??"";editorLabel.append(field);
    const editSeal=()=>{editorLabel.hidden=false;field.focus();field.select();};
    const sealButton=el("button","编辑印章文字");sealButton.type="button";sealButton.dataset.use="saleTicket.seal";sealButton.onclick=editSeal;if(markup)preview.append(sealButton);
    paper.addEventListener("dblclick",event=>{if(event.target.closest?.("[data-seal-kind]"))editSeal();});
    paper.addEventListener("click",event=>{if(event.target.closest?.("[data-seal-kind]")&&doc.defaultView?.matchMedia("(pointer:coarse)").matches)editSeal();});
    field.addEventListener("input",()=>{editor.setSealText(target,field.value);repaint();});
    preview.append(editorLabel);
   }
   preview.append(paper);body.append(preview,commit);return;
  }
  const textFor=item=>item.kind==="fixed_text"?item.literal:String(sample[item.field]??item.name);
  const styled=(tag,item,value)=>{const n=el(tag,value);n.style.fontFamily=fontStyle[item.font];n.style.fontSize=item.size+"pt";n.style.textAlign=item.align;if(inkStyle[item.ink])n.style.color=inkStyle[item.ink];return n;};
  for(const item of version.items.filter(i=>i.zone==="head"))preview.append(styled("div",item,textFor(item)));
  const columns=version.items.filter(i=>i.zone==="columns"),paper=el("table"),labels=el("tr"),values=el("tr");
  for(const item of columns){labels.append(styled("th",item,item.name));values.append(styled("td",item,textFor(item)));}
  paper.append(labels,values);preview.append(paper);
  for(const item of version.items.filter(i=>i.zone==="foot"))preview.append(styled("div",item,textFor(item)));
  body.append(preview,commit);
 }
 draw();return root;
}
module.exports={mountTicketManager};

},
"./ticket-template-storage.test-env.cjs":(module,require)=>{
"use strict";
/** Map the owner's test API state into the editor. No real order data enters the template configuration. */
const fields=[
 ["shop","店名",10,"center"],["title","销售单",16,"center"],["number","销售单号",10,"left"],
 ["customer","客户",10,"left"],["recipient","收货人",10,"left"],["phone","电话",10,"right"],["date","开单日期",10,"right"],
 ["delivery_address","地址",10,"left"],["sku","型号",10,"left"],["color","颜色",10,"center"],
 ["size","尺码",10,"center"],["quantity","双数",10,"right"],["unit_price","单价",10,"right"],["subtotal","小计",10,"right"],
 ["total_pairs","合计双数",10,"left"],["total_amount","销售金额",12,"right"],["received","累计实收",16,"right"],
 ["paid_words","实收大写",10,"left"],["note","备注",8,"left"],["stamp","销售专用章",10,"right"]
];
const legacyOptional=new Set(["delivery_address","note"]);
const clone=value=>JSON.parse(JSON.stringify(value));
function saleTicketSettingsFromApi(state,makeId){
 if(!Array.isArray(state?.rows)||!Array.isArray(state?.templates))throw Error("账票设置格式不正确。");
 if(!state.rows.length&&!state.templates.length){
  const rows=fields.map(([field,name,size,align],i)=>({id:makeId(),kind:"system_field",field,name,size,align,font:"original",order:i+1}));
  const id=makeId(),visible=rows.filter(x=>!legacyOptional.has(x.field)).map(x=>x.id);
  return {rows,tickets:[{id,name:"销售单",version:0,visible,overrides:{}}],defaultId:id};
 }
 const rows=state.rows.map(row=>{const x={id:row.id,kind:row.kind,name:row.name,font:row.font,size:row.size,align:row.align,order:row.order,archived:!!row.archived};
  if(row.kind==="fixed_text"){x.literal=row.literal;x.zone=row.zone;}else x.field=row.field;return x;});
 const tickets=state.templates.map(t=>{const visible=t.items.filter(x=>x.visible).map(x=>x.id),overrides=Object.fromEntries(t.items.filter(x=>x.visible).map(x=>[x.id,{font:x.font,size:x.size,align:x.align,display_name:x.name,order:x.order,ink:x.ink??"original"}]));
  return {id:t.id,name:t.name,archived:!!t.archived,version:t.version,visible,overrides,receiptFooter:typeof t.receiptFooter==="string"?t.receiptFooter.slice(0,240):"",sealText:typeof t.sealText==="string"?Array.from(t.sealText).slice(0,12).join(""):"",headTop:typeof t.headTop==="string"?t.headTop.slice(0,40):"",shopTitle:typeof t.shopTitle==="string"?t.shopTitle.slice(0,40):"",headNote:typeof t.headNote==="string"?t.headNote.slice(0,200):"",noSeal:t.noSeal===true};});
 return {rows,tickets,defaultId:state.templates.find(x=>x.default&&!x.archived)?.id??null};
}
/** Maintain the acknowledged cross-device base; only replace it on a successful server response. */
async function openSaleTicketStorage({call,makeId}){
 let base=await call({action:"read"});
 return {draft:saleTicketSettingsFromApi(base,makeId),save:async draft=>{
  const next=await call({action:"save",base:clone(base),draft:clone(draft)});
  saleTicketSettingsFromApi(next,makeId);
  base=next;
 }};
}
module.exports={saleTicketSettingsFromApi,openSaleTicketStorage};

},
"./ticket-template-entry.test-env.cjs":(module,require)=>{
"use strict";
/** Wire authenticated test-owner template storage to the management view, without touching business orders. */
const {openSaleTicketStorage}=require("./ticket-template-storage.test-env.cjs");
const {createTicketEditor}=require("./ticket-template-editor.cjs");
const {mountTicketManager}=require("./ticket-template-manager.view.cjs");
async function showOwnerTicketSettings({host,getToken,makeId,api,publicKey,renderPreview,request=fetch,stillOpen=()=>true}){
 const token=getToken();
 if(!token||!stillOpen())return false;
 const current=()=>stillOpen()&&getToken()===token;
 const ask=async body=>{
  if(!current())throw Error("请重新打开账票设置。");
  const res=await request(api+"/functions/v1/shoe-test-ticket-settings",{
   method:"POST",cache:"no-store",redirect:"error",
   headers:{apikey:publicKey,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)
  });
  if(!current())throw Error("请重新打开账票设置。");
  if(res.status===401||res.status===403)throw Error("请用测试店主账号登录。");
  if(res.status===409)throw Error("其他设备已经修改过设置，请关闭后重新打开。");
  if(!res.ok)throw Error("设置未保存或无法读取，请稍后重试。");
  return res.json();
 };
 const status=host.ownerDocument.createElement("p");
 status.setAttribute("role","status");status.textContent="正在读取账票设置…";host.replaceChildren(status);
 try{
  const storage=await openSaleTicketStorage({call:ask,makeId});
  if(!current())return false;
  const editor=createTicketEditor(storage.draft,makeId);
  mountTicketManager(host,editor,{save:draft=>storage.save(draft),renderPreview});
  return true;
 }catch(err){
  if(current())status.textContent=err?.message||"暂时无法读取账票设置。";
  return false;
 }
}
module.exports={showOwnerTicketSettings};

},
"./ticket-template-order-snapshot.cjs":(module,require)=>{
"use strict";
/** Freeze a validated sales-layout on a newly created order only. */
const {nextTicketVersion,snapshotTicketVersion,warehouseTicketLayout}=require("./ticket-template-rules.cjs");
function freezeSaleTicketLayout(savedState,shown,order,numberOfTimes=0){
 if(!savedState&&!shown)return null; // Old tickets keep the legacy renderer.
 if(!savedState||!shown)throw Error("无法确认预览票面，请重新预览再开单。");
 if(!order?.receipt_snapshot||order.receipt_snapshot.kind!=="sale")throw Error("销售原单尚未生成。");
 if(order.receipt_snapshot.ticket_layout||numberOfTimes>0)throw Error("不能改写已保存原单的模板。");
 const same=savedState.id===shown.templateId&&savedState.version===shown.version;
 if(!same)throw Error("票面设置已修改，请重新预览再开单。");
 // The caller passes the server-confirmed version, not untrusted browser draft fields.
 if(!Array.isArray(savedState.items)||!Number.isSafeInteger(savedState.version)||savedState.version<1)throw Error("票面版本无效。");
 const items=savedState.items.filter(x=>x.visible!==false);
 const active=nextTicketVersion({templateId:savedState.id,currentVersion:savedState.version-1,expectedVersion:savedState.version-1,
  rows:items,visibleIds:items.map(x=>x.id)});
 const frozen=snapshotTicketVersion(active);
 if(savedState.paperLayout===2){frozen.paperLayout=2;frozen.receiptFooter=String(savedState.receiptFooter??"").slice(0,240);frozen.sealText=String(savedState.sealText??"");
  if(savedState.headTop)frozen.headTop=String(savedState.headTop).slice(0,40);if(savedState.shopTitle)frozen.shopTitle=String(savedState.shopTitle).slice(0,40);if(savedState.headNote)frozen.headNote=String(savedState.headNote).slice(0,200);if(savedState.noSeal===true)frozen.noSeal=true;}
 order.receipt_snapshot={...order.receipt_snapshot,ticket_layout:frozen};
 return frozen;
}
/** Only projects display metadata; the data API still must separately redact order data. */
function historicalWarehouseLayout(snapshot){
 return warehouseTicketLayout(snapshot?.ticket_layout??null);
}
module.exports={freezeSaleTicketLayout,historicalWarehouseLayout};

},
"./ticket-template-issue.test-env.cjs":(module,require)=>{
"use strict";
/** Read the confirmed default for a signed-in owner's isolated sales-ticket trial. */
const {freezeSaleTicketLayout}=require("./ticket-template-order-snapshot.cjs");
const {saleTicketSettingsFromApi}=require("./ticket-template-storage.test-env.cjs");
// Values must not be put in the public shared test ledger. It always uses the legacy renderer.
const trialScope="isolated-owner-trial";
function ticketTrialDefault(state){
 if(!state||!Array.isArray(state.templates)||!Array.isArray(state.rows))throw Error("账票设置无法确认。");
 const found=state.templates.filter(x=>x.default&&!x.archived);
 if(found.length>1)throw Error("账票默认模板有冲突，请重新保存。");
 const t=found[0];if(!t)return null;
 // If the owner saved the unmodified default seed, keep the true original renderer.
 let n=0;const baseline=saleTicketSettingsFromApi({rows:[],templates:[]},()=>"baseline-"+(++n));
 const selected=new Set(baseline.tickets[0].visible);
 const builtin=baseline.rows.filter(row=>selected.has(row.id));
 const active=t.items.filter(i=>i.visible!==false);
 const original=t.name==="销售单"&&active.length===builtin.length&&builtin.every(row=>active.some(i=>
  i.kind==="system_field"&&i.field===row.field&&i.name===row.name&&i.order===row.order&&i.font===row.font&&i.size===row.size&&i.align===row.align&&(i.ink??"original")==="original"
 ));
 if(original&&state.paperLayout!==2)return null;
 return {id:t.id,version:t.version,items:active,paperLayout:state.paperLayout,receiptFooter:t.receiptFooter,sealText:t.sealText,headTop:t.headTop,shopTitle:t.shopTitle,headNote:t.headNote,noSeal:t.noSeal};
}
/** Prepare a frozen layout for the draft, with a separate identity to re-check at confirmation. */
function prepareTicketTrial({scope,state,receipt}){
 if(scope!==trialScope)return null;
 const order={receipt_snapshot:receipt},t=ticketTrialDefault(state);
 if(!t)return {reference:null,preview:receipt};
 const reference={templateId:t.id,version:t.version};
 freezeSaleTicketLayout(t,reference,order);
 return {reference,preview:order.receipt_snapshot};
}
/** Finalize only a new isolated sale and re-check the version read before confirming. */
function confirmTicketTrial({scope,state,prepared,receipt}){
 if(scope!==trialScope){if(prepared)throw Error("私人票面不能写入共享体验。");return receipt;}
 if(!prepared)throw Error("请先预览销售单后再确认。");
 const now=ticketTrialDefault(state),order={receipt_snapshot:receipt};
 if(!now&&!prepared.reference)return receipt;
 if(!now||!prepared.reference)throw Error("票面设置已更新，请重新预览。");
 freezeSaleTicketLayout(now,prepared.reference,order);
 return order.receipt_snapshot;
}
module.exports={prepareTicketTrial,confirmTicketTrial,ticketTrialDefault};

},
"./ticket-template-shared-demo.test-env.cjs":(module,require)=>{
"use strict";
/** Shared demo only: converts the already-supported editor state to the test ledger's receipt settings. */
const {createTicketEditor}=require("./ticket-template-editor.cjs");
const {saleTicketSettingsFromApi}=require("./ticket-template-storage.test-env.cjs");
const {mountTicketManager}=require("./ticket-template-manager.view.cjs");
const {prepareTicketTrial,confirmTicketTrial}=require("./ticket-template-issue.test-env.cjs");
const empty=()=>({rows:[],templates:[]});
const typeScope="isolated-owner-trial"; // Internal snapshot compatibility; the gate selects the shared demo.
const copy=x=>JSON.parse(JSON.stringify(x));
const versionShape=items=>items.map(({id,name,kind,field,zone,order,font,size,align,ink,literal})=>({id,name,kind,field,zone,order,font,size,align,ink:ink??"original",literal}));
function buildSharedTicketState(saved,draft,makeId){
 if(!Array.isArray(draft?.rows)||draft.rows.length>100||draft.rows.some(x=>x.kind!=="system_field")||
    !Array.isArray(draft.tickets)||draft.tickets.length>120||draft.tickets.filter(t=>!t.archived).length>12)
  throw Error("测试账票只允许选择已有系统字段。");
 const prior=copy(saved??empty()),e=createTicketEditor(draft,makeId);
 const rows=draft.rows.map(x=>({id:x.id,kind:x.kind,field:x.field,name:x.name,order:x.order,font:x.font,size:x.size,align:x.align,archived:!!x.archived}));
 const templates=draft.tickets.map(t=>{
  const old=prior.templates.find(x=>x.id===t.id);
  if(t.archived)return old?{...old,archived:true,default:false}:null;
  const items=versionShape(e.preview(t.id).items);
  const receiptFooter=String(t.receiptFooter??"").slice(0,240); // Separate from system-provided line items.
  const sealText=String(t.sealText??"").trim();if(Array.from(sealText).length>12||/[\r\n\t]/.test(sealText))throw Error("印章文字最多12字，只能写一行。");
  const headTop=String(t.headTop??"").trim().slice(0,40),shopTitle=String(t.shopTitle??"").trim().slice(0,40),headNote=String(t.headNote??"").trim().slice(0,200),noSeal=!!t.noSeal;
  const same=prior.paperLayout===2&&old&&(old.headTop??"")===headTop&&(old.shopTitle??"")===shopTitle&&(old.headNote??"")===headNote&&!!old.noSeal===noSeal&&(old.sealText??"")===sealText&&(old.receiptFooter??"")===receiptFooter&&JSON.stringify(versionShape(old.items))===JSON.stringify(items);
  const version=same?old.version:(old?.version??0)+1;
  return {id:t.id,name:t.name,default:t.id===draft.defaultId,archived:false,version,receiptFooter,sealText,...(headTop?{headTop}:{}),...(shopTitle?{shopTitle}:{}),...(headNote?{headNote}:{}),...(noSeal?{noSeal}:{}),items:items.map(x=>({...x,visible:true}))};
 }).filter(Boolean);
 return {rows,templates,paperLayout:2};
}
function mountSharedDemoTicketSettings({host,read,write,makeId,renderPreview,onExit,mayExit}){
 const saved=read()??empty();let base=copy(saved);
 const state=saleTicketSettingsFromApi(base,makeId);
 const paperSizes={"shop":11,"title":11,"number":8,"customer":9,"recipient":8,"phone":8,"date":8,"delivery_address":8,"sku":8,"color":8,"size":8,"quantity":8,"unit_price":8,"subtotal":8,"total_pairs":8,"total_amount":8,"received":10,"paid_words":10,"note":8,"stamp":10};
 for(const row of state.rows){const oldSize=row.size,oldAlign=row.align;row.size=paperSizes[row.field]??row.size;if(row.field==="received")row.align="left";
  if(base.paperLayout!==2)for(const t of state.tickets){const o=t.overrides[row.id];if(o?.size===oldSize)o.size=row.size;if(o?.align===oldAlign)o.align=row.align;}}
 const editor=createTicketEditor(state,makeId);
 return mountTicketManager(host,editor,{renderPreview,openFirst:true,paperLayout:true,onExit,mayExit,save:async draft=>{
  const next=buildSharedTicketState(base,draft,makeId);
  await write(base,next);base=copy(next);
 }});
}
function prepareSharedDemoTicket(state,receipt){return prepareTicketTrial({scope:typeScope,state:state??empty(),receipt});}
function confirmSharedDemoTicket(state,prepared,receipt){return confirmTicketTrial({scope:typeScope,state:state??empty(),prepared,receipt});}
module.exports={buildSharedTicketState,mountSharedDemoTicketSettings,prepareSharedDemoTicket,confirmSharedDemoTicket};

}
};
const cache=new Map();
function require(name){if(cache.has(name))return cache.get(name).exports;if(!Object.hasOwn(registry,name))throw Error('Unknown billing module');const module={exports:{}};cache.set(name,module);registry[name](module,require);return module.exports;}
export const {showOwnerTicketSettings}=require('./ticket-template-entry.test-env.cjs');
export const {prepareTicketTrial,confirmTicketTrial}=require('./ticket-template-issue.test-env.cjs');

export const {mountSharedDemoTicketSettings,prepareSharedDemoTicket,confirmSharedDemoTicket}=require('./ticket-template-shared-demo.test-env.cjs');
