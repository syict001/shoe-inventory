'use strict';
function pageRows(host,rows,limit=10){
 if(rows.length<=limit)return;
 const box=document.createElement('div');
 box.style.cssText='display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:10px 0';
 box.innerHTML='<button>上一页</button><small></small><button>下一页</button><select aria-label="每页条数"><option>10</option><option>20</option><option>50</option></select>';
 host.after(box);
 let pos=0;
 const [prev,label,next,select]=box.children;
 function show(){
  const n=Math.ceil(rows.length/limit);
  rows.forEach((row,j)=>row.hidden=Math.floor(j/limit)!==pos);
  label.textContent=(pos+1)+' / '+n+' 页 · '+rows.length+' 条';
  prev.disabled=pos===0;next.disabled=pos===n-1;
 }
 prev.onclick=()=>{pos--;show()};next.onclick=()=>{pos++;show()};select.onchange=()=>{limit=+select.value;pos=0;show()};show()
}
function paginateLists(host){
 host.querySelectorAll('.scroll').forEach(div=>{
  const rows=Array.from(div.querySelectorAll('tbody tr'));
  pageRows(div,rows)
 })
}
function salesRows(orders){return orders.filter(o=>!o.void&&(o.type==='销售'||o.type==='退货'))}
function lockedSale(o){return o.type==='退货'||o.ticket||o.requests?.length}
function returnedCount(o){return d.orders.reduce((n,x)=>x.type==='退货'&&x.source===o.id&&!x.void?n-x.qty:n,0)}
function freeQty(o){return o.qty-returnedCount(o)-(o.requests||[]).reduce((n,q)=>q.state==='待审核'?n+q.qty:n,0)}
function refundFor(o,n){
 const paidBack=d.orders.reduce((v,r)=>r.type==='退货'&&r.source===o.id&&!r.void?v-r.paid:v,0);
 const outstanding=(o.qty-returnedCount(o))*o.price-o.paid+paidBack;
 return Math.max(0,Math.round((n*o.price-outstanding)*100)/100)
}
function replayReturn(o,item){
 const sale=d.orders.find(x=>x.id===o.source&&x.type==='销售'&&!x.void);
 if(!sale||sale.itemId!==o.itemId||o.qty>=0||o.price!==sale.price||returnedCount(sale)>sale.qty||!Number.isFinite(sale.cost))throw Error('退货缺少有效原销售或超出可退数量');
 o.cost=sale.cost;
 item.cost=(item.cost*item.qty-o.cost*o.qty)/(item.qty-o.qty);
 item.qty-=o.qty
}
function returnDialog(title,content){
 const dialog=document.createElement('dialog');
 dialog.style.cssText='border:none;border-radius:14px;width:min(430px,92vw);color:#17334c;padding:18px';
 dialog.innerHTML='<button style="float:right" type="button">关闭</button><h3>'+title+'</h3>'+content;
 view.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();return dialog
}
function ticketURL(o){
 const value=encodeURIComponent(JSON.stringify({ticket:o.ticket,label:o.label,qty:freeQty(o)}));
 return new URL('./return.html',location.href).href+'#'+value
}
function showLink(o){
 const dlg=returnDialog('购买者退货链接','<p>仅发给这笔订单的买家。收到申请码后，请核对原单及买家身份。</p><textarea readonly style="width:100%" rows="5"></textarea><button id="copyLink">复制链接</button>');
 const area=dlg.querySelector('textarea');area.value=ticketURL(o);
 dlg.querySelector('#copyLink').onclick=async e=>{const b=e.currentTarget;area.select();try{await navigator.clipboard.writeText(area.value);b.textContent='已复制'}catch{b.textContent='请长按复制'}}
}
async function issueTicket(o){
 if(o.ticket)return showLink(o);
 const token=crypto.randomUUID();
 o.ticket=token;await save();
 if(typeof queue!=='undefined'){await queue;if(failed)return}
 if(!d)return;const saved=d.orders.find(x=>x.id===o.id&&x.ticket===token);
 if(saved)showLink(saved)
}
function fileRequest(o,n,reason){
 if(!Number.isFinite(o.cost))throw Error('原单缺少销售成本，请先核对');if(!Number.isSafeInteger(n)||n<1||n>freeQty(o))throw Error('超过可退双数或数量不正确');
 if(typeof reason!=='string'||!reason.trim()||reason.length>120)throw Error('请填写退货原因，最多120字');
 (o.requests??=[]).push({id:crypto.randomUUID(),qty:n,reason:reason.trim(),state:'待审核',date:new Date().toISOString()});delete o.ticket
}
function applyReturn(o){
 const n=freeQty(o);
 const dlg=returnDialog('代买家申请退货','<p>'+esc(o.party)+' · '+esc(o.label)+' · 可退 '+n+' 双</p><form><input type="number" min="1" max="'+n+'" required value="1" aria-label="退货双数"><input required maxlength="120" placeholder="退货原因"><button>提交申请</button></form>');
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const [qty,why]=e.target.elements;run(()=>{fileRequest(o,+qty.value,why.value);dlg.close()})}
}
function importRequest(){
 const dlg=returnDialog('导入购买者申请','<form><textarea required rows="5" style="width:100%" maxlength="2000" placeholder="粘贴买家发来的申请码"></textarea><button>核对并导入</button></form>');
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();run(()=>{
  let x;try{x=JSON.parse(decodeURIComponent(e.target.elements[0].value.trim().replace(/^SHOE1:/,'')))}catch{throw Error('申请码不完整')}
  const o=d.orders.find(r=>r.type==='销售'&&!r.void&&r.ticket&&r.ticket===x?.ticket);
  if(!o)throw Error('申请码已使用或没有匹配的销售记录');
  if(!confirm('客户 '+o.party+'，'+o.label+'，申请退回 '+Number(x.qty)+' 双。确认导入？'))throw Error('取消');
  fileRequest(o,x.qty,x.reason);dlg.close()
 })}
}
function decideReturn(o,q,approve){
 if(q.state!=='待审核')throw Error('已处理');
 if(approve){
  if(q.qty>o.qty-returnedCount(o))throw Error('超过可退数量');
  const refund=refundFor(o,q.qty);
  d.orders.push({id:crypto.randomUUID(),type:'退货',source:o.id,requestId:q.id,itemId:o.itemId,party:o.party,label:o.label,date:new Date().toISOString(),qty:-q.qty,paid:-refund,price:o.price,cost:o.cost});
  replay()
 }
 q.state=approve?'已退货':'已拒绝';q.handled=new Date().toISOString()
}
function returnUI(){
 view.innerHTML='<h2>销售退货</h2><section id="returnPanel"><p>分享退货链接给买家，或直接代录。审核时先抵扣原单欠款，剩余金额记为退款。系统不转账。</p><button id="importR">导入申请码</button><p><input type="search" placeholder="客户、型号、颜色或尺码" style="width:100%"></p><select aria-label="退货筛选"><option>可退销售</option><option>待审核</option><option>已退货</option><option>已拒绝</option></select><div id="returnRows"></div></section>';
 const panel=el('returnPanel'),filter=panel.querySelector('input'),state=panel.querySelector('select'),list=el('returnRows');
 el('importR').onclick=importRequest;
 const sales=d.orders.filter(o=>!o.void&&o.type==='销售').reverse();
 const pending=sales.reduce((n,o)=>n+(o.requests||[]).filter(q=>q.state==='待审核').length,0);
 state.options[1].textContent='待审核（'+pending+'）';state.options[1].value='待审核';
 if(pending)state.selectedIndex=1;
 function draw(){
  list.innerHTML='';let cards=[];
  for(const o of sales){
   if(!(o.party+' '+o.label).toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
   const n=freeQty(o),reqs=state.selectedIndex===0?(n>0?[null]:[]):(o.requests||[]).filter(q=>q.state===state.value);
   for(const q of reqs){
    const card=document.createElement('article');card.style.cssText='padding:12px 0;border-bottom:1px solid #ddd;overflow-wrap:anywhere';
    card.innerHTML='<b>'+esc(o.party)+' · '+esc(o.label)+'</b><div>销售 '+esc(String(o.date).slice(0,10))+' · '+o.qty+' 双 · 每双 ¥'+money(o.price)+'</div>';
    if(!q){
     card.innerHTML+='<div>可退 '+n+' 双</div>';
     action(card,o.ticket?'复制买家链接':'生成买家链接',()=>issueTicket(o));action(card,'代录申请',()=>applyReturn(o));if(o.ticket)action(card,'撤销链接',()=>{if(confirm('撤销后原链接生成的申请码无法导入。'))run(()=>{delete o.ticket})})
    }else{
     card.innerHTML+='<p>'+esc(q.state)+' · '+esc(String(q.date).slice(0,10))+' · '+q.qty+' 双 · ¥'+money(q.qty*o.price)+'<br>'+esc(q.reason)+'</p>';
     if(q.state==='待审核'){
      action(card,'收货并确认',()=>{if(confirm('确认收到 '+q.qty+' 双？将回补库存并记录实际退款 ¥'+money(refundFor(o,q.qty))+'，请先核对线下退款。'))run(()=>decideReturn(o,q,true))});
      action(card,'拒绝',()=>{if(confirm('确认拒绝本次申请？'))run(()=>decideReturn(o,q,false))})
     }
    }
    list.append(card);cards.push(card)
   }
  }
  if(!cards.length)list.textContent='暂无匹配记录';
  list.nextElementSibling?.remove();pageRows(list,cards)
 }
 filter.oninput=draw;state.onchange=draw;draw()
}
