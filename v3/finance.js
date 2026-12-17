'use strict';
// Amounts use integer cents; cash movement is distinct from order value and gross profit.
const cents=n=>Math.round(Number(n)*100);
const yuan=n=>n/100;
const sumC=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const fdate=value=>{const t=new Date(value);return Number.isNaN(+t)?'':new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(t)};
function financeBook(data){
 const returns=data.returns.filter(r=>r.status==='已收货').flatMap(r=>data.return_lines.filter(l=>l.return_id===r.id).map(l=>{
  const sl=get(data,'shipment_lines',l.shipment_line_id),s=get(data,'sale_lines',sl.sale_line_id);
  const movement=data.inventory_movements.find(m=>m.return_line_id===l.id&&m.qty_delta>0);
  return {sale_id:r.sale_id,date:movement?.created_at||r.created_at,credit:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost),variant_id:s.variant_id};
 }));
 const flows=data.payments.map(p=>{
  const r=p.return_id?get(data,'returns',p.return_id):null, saleId=p.sale_id||r?.sale_id;
  const doc=saleId?get(data,'sales',saleId):p.purchase_id?get(data,'purchases',p.purchase_id):null;
  return {...p,saleId,party:doc?get(data,saleId?'customers':'suppliers',saleId?doc.customer_id:doc.supplier_id).name:'未关联',value:cents(p.amount),kind:p.return_id?'退款':p.direction==='收入'?'收款':'付款'};
 });
 const orders=[...data.sales.map(s=>{
  const lines=data.sale_lines.filter(l=>l.sale_id===s.id),gross=sumC(lines,l=>l.qty*cents(l.unit_price)),credit=sumC(returns.filter(r=>r.sale_id===s.id),r=>r.credit),paid=sumC(flows.filter(p=>p.saleId===s.id),p=>p.kind==='退款'?-p.value:p.value);
  return {id:s.id,kind:'sale',party:get(data,'customers',s.customer_id).name,date:s.created_at,gross,credit,paid,balance:gross-credit-paid};
 }),...data.purchases.map(p=>{
  const gross=sumC(data.purchase_lines.filter(l=>l.purchase_id===p.id),l=>l.qty*cents(l.unit_cost)),paid=sumC(flows.filter(x=>x.purchase_id===p.id),x=>x.value);
  return {id:p.id,kind:'purchase',party:get(data,'suppliers',p.supplier_id).name,date:p.created_at,gross,credit:0,paid,balance:gross-paid};
 })];
 const shipped=data.shipments.flatMap(sh=>data.shipment_lines.filter(l=>l.shipment_id===sh.id).map(l=>{
  const s=get(data,'sale_lines',l.sale_line_id);return {sale_id:s.sale_id,variant_id:s.variant_id,date:sh.shipped_at||sh.created_at,revenue:l.qty*cents(s.unit_price),cost:l.qty*cents(s.unit_cost)};
 }));
 return {orders,flows,returns,shipped};
}
function financePeriod(book,from,to){
 const inside=x=>fdate(x.date||x.created_at)>=from&&fdate(x.date||x.created_at)<=to;
 const flows=book.flows.filter(inside),orders=book.orders.filter(inside),ret=book.returns.filter(inside),shipped=book.shipped.filter(inside);
 const received=sumC(flows.filter(p=>p.kind==='收款'),p=>p.value),paid=sumC(flows.filter(p=>p.kind==='付款'),p=>p.value),refund=sumC(flows.filter(p=>p.kind==='退款'),p=>p.value);
 return {received,paid,refund,net:received-paid-refund,sales:sumC(orders.filter(o=>o.kind==='sale'),o=>o.gross),purchases:sumC(orders.filter(o=>o.kind==='purchase'),o=>o.gross),returnCredit:sumC(ret,r=>r.credit),grossProfit:sumC(shipped,x=>x.revenue-x.cost)-sumC(ret,x=>x.credit-x.cost),flows,orders,shipped,ret};
}
function recordFinancePayment(data,kind,id,value,method,notes=''){
 return atomic(data,x=>{
  const o=financeBook(x).orders.find(y=>y.kind===kind&&y.id===id);check(o,'单据不存在');
  const v=cents(amount(value));check(v>0&&v<=o.balance,'金额必须大于零且不能超过未结金额');
  const methodText=word(method);return add(x,'payments',{[kind==='sale'?'sale_id':'purchase_id']:id,amount:yuan(v),direction:kind==='sale'?'收入':'支出',method:methodText,notes:String(notes).slice(0,300)}).id;
 });
}
let financeTab='daily', financeFrom='',financeTo='',financeSearch='';
const ff=n=>fmt(yuan(n)), financeTile=(k,v)=>'<div class="tile"><span>'+e(k)+'</span><strong>'+e(v)+'</strong></div>';
function financeTable(headers,rows){return '<div class="scroll record-list"><table><thead><tr>'+headers.map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'}
function financePage(){
 const today=fdate(new Date());if(!financeFrom)financeFrom=today;if(!financeTo)financeTo=today;
 root.innerHTML=head('财务对账')+'<div class="finance-tabs">'+[['daily','每日对账'],['sale','客户应收'],['purchase','供应商应付'],['flows','收付流水'],['profit','毛利统计']].map(([k,v])=>'<button data-finance-tab="'+k+'" class="'+(financeTab===k?'':'secondary')+'">'+v+'</button>').join('')+'</div><div id="finContent"></div>';
 root.querySelectorAll('[data-finance-tab]').forEach(b=>b.onclick=()=>{financeTab=b.dataset.financeTab;financePage()});financeDraw();
}
function financeDraw(){
 const box=document.getElementById('finContent'),book=financeBook(d),today=fdate(new Date()),dateUI='<div class="panel finance-grid"><label>开始<input id="finFrom" type="date" value="'+e(financeFrom)+'"></label><label>结束<input id="finTo" type="date" value="'+e(financeTo)+'"></label><div class="actions" style="grid-column:1/-1;margin:0"><button data-fin-period="today">今天</button><button class="secondary" data-fin-period="month">本月</button><button class="secondary" data-fin-period="year">本年</button></div></div>';
 const p=financePeriod(book,financeFrom,financeTo),ar=sumC(book.orders.filter(o=>o.kind==='sale'&&o.balance>0),o=>o.balance),ap=sumC(book.orders.filter(o=>o.kind==='purchase'&&o.balance>0),o=>o.balance),tableRow=o=>'<tr><td>'+e(o.party)+'</td><td>'+e(fdate(o.date).slice(5))+'</td><td>'+ff(o.gross-o.credit)+'</td><td>'+ff(o.paid)+'</td><td class="'+(o.balance!==0?'finance-alert':'finance-ok')+'">'+ff(o.balance)+'</td><td>'+btn('详情','detail:'+o.kind+':'+o.id)+(o.balance>0?'<button data-fin-pay="'+o.kind+':'+e(o.id)+'">'+(o.kind==='sale'?'收款':'付款')+'</button>':'')+'</td></tr>';
 if(financeTab==='daily'){
  const checkpoint=d.shops[0].daily_checks?.[financeFrom],one=financeFrom===financeTo;
  const diffIn=checkpoint?cents(checkpoint.income)-p.received:null,diffOut=checkpoint?cents(checkpoint.expense)-p.paid-p.refund:null;
  box.innerHTML=dateUI+'<div class="finance-summary">'+[['销售开单',p.sales],['采购入库',p.purchases],['实际收款',p.received],['实际付供应商',p.paid],['实际退款',p.refund],['现金净流入',p.net],['累计客户未收',ar],['累计供应商未付',ap]].map(([k,v])=>financeTile(k,ff(v))).join('')+'</div><section class="panel"><h2>核对实际资金</h2><p class="meta">汇总微信、支付宝、现金、银行实际收付流水（非账户余额），分别核对收入与支出。中国时间。</p>'+(one?'<form id="finCheck"><div class="finance-grid"><label>实际收款<input name="income" type="number" min="0" step=".01" required value="'+e(checkpoint?.income??'')+'"></label><label>实际支出（含退款）<input name="expense" type="number" min="0" step=".01" required value="'+e(checkpoint?.expense??'')+'"></label><label style="grid-column:1/-1">备注<input name="note" maxlength="150" value="'+e(checkpoint?.notes||'')+'"></label></div><div class="actions"><button>保存对账</button></div></form>'+(checkpoint?'<p class="'+(diffIn===0&&diffOut===0?'finance-ok':'finance-alert')+'">'+(diffIn===0&&diffOut===0?'已核对 · 无差额':'收款差额 '+ff(diffIn)+' / 支出差额 '+ff(diffOut))+' · '+e(checkpoint.checked_at?dt(checkpoint.checked_at):'')+'</p>':'<p class="meta">尚未核对</p>'):'<p class="meta">选择同一天即可保存核对结果。</p>')+'</section><h2>当期开单明细</h2>'+financeTable(['往来单位','日期','净额','累计实收付','欠款','操作'],p.orders.map(tableRow));
  const f=document.getElementById('finCheck');if(f)f.onsubmit=ev=>{ev.preventDefault();const income=f.elements.income.value,expense=f.elements.expense.value,note=f.elements.note.value;act(()=>{const shop=d.shops[0];shop.daily_checks??={};const current=financePeriod(financeBook(d),financeFrom,financeTo);shop.daily_checks[financeFrom]={income:amount(income),expense:amount(expense),notes:String(note).slice(0,150),checked_at:stamp(),systemIncome:yuan(current.received),systemExpense:yuan(current.paid+current.refund)}})};
 }else if(financeTab==='sale'||financeTab==='purchase'){
  const key=financeSearch.trim().toLowerCase(),rows=book.orders.filter(o=>o.kind===financeTab&&o.party.toLowerCase().includes(key)).sort((a,b)=>a.party.localeCompare(b.party,'zh-CN')||a.date.localeCompare(b.date));
  const parties=[...new Set(rows.map(o=>o.party))];
  box.innerHTML='<div class="panel"><input id="finSearch" placeholder="搜索往来单位" value="'+e(financeSearch)+'"></div><div class="finance-summary">'+financeTile('未结金额',ff(sumC(rows.filter(o=>o.balance>0),o=>o.balance)))+financeTile('多收/多付待处理',ff(-sumC(rows.filter(o=>o.balance<0),o=>o.balance)))+'</div><h2>往来单位汇总</h2>'+financeTable(['往来单位','应收/付','实收/付','未结'],parties.map(n=>{const r=rows.filter(o=>o.party===n);return '<tr><td>'+e(n)+'</td><td>'+ff(sumC(r,o=>o.gross-o.credit))+'</td><td>'+ff(sumC(r,o=>o.paid))+'</td><td>'+ff(sumC(r,o=>o.balance))+'</td></tr>'}))+'<h2>单据明细</h2>'+financeTable(['往来单位','日期','净额','实收/付','余额','操作'],rows.map(tableRow));
  const input=document.getElementById('finSearch');input.onchange=()=>{financeSearch=input.value;financeDraw()};
 }else if(financeTab==='flows'){
  box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile('收入',ff(p.received))+financeTile('支出（含退款）',ff(p.paid+p.refund))+'</div>'+financeTable(['日期','类型','单位','金额','方式','原单'],p.flows.slice().reverse().map(f=>'<tr><td>'+e(fdate(f.created_at))+'</td><td>'+e(f.kind)+'</td><td>'+e(f.party)+'</td><td>'+ff(f.value)+'</td><td>'+e(f.method||'未记录')+'</td><td>'+btn('详情','detail:'+(f.saleId?'sale:'+f.saleId:'purchase:'+f.purchase_id))+'</td></tr>'));
 }else{
  const groups=(key,title)=>{const map=new Map();for(const l of [...p.shipped.map(x=>({...x,m:x.revenue-x.cost,net:x.revenue})),...p.ret.map(x=>({...x,m:-x.credit+x.cost,net:-x.credit}))]){const k=key(l),v=map.get(k)||{net:0,m:0};v.net+=l.net;v.m+=l.m;map.set(k,v)}return '<h2>'+title+'</h2>'+financeTable(['名称','净销售额','毛利'],[...map].map(([k,v])=>'<tr><td>'+e(k)+'</td><td>'+ff(v.net)+'</td><td>'+ff(v.m)+'</td></tr>'))};
  box.innerHTML=dateUI+'<div class="finance-summary">'+financeTile('已发货毛利（扣退货）',ff(p.grossProfit))+financeTile('退货冲减销售',ff(p.returnCredit))+'</div><p class="meta">以实际发货确认收入和成本；已收货退货按原售价冲减，按原成本回补。未扣租金、人工及其他费用，并非净利润。</p>'+groups(l=>get(d,'customers',get(d,'sales',l.sale_id).customer_id).name,'按客户')+groups(l=>{const v=get(d,'variants',l.variant_id),p=get(d,'products',v.product_id);return p.sku+' '+p.name},'按鞋款');
 }
 for(const id of ['finFrom','finTo']){const el=document.getElementById(id);if(el)el.onchange=()=>{const a=document.getElementById('finFrom').value,b=document.getElementById('finTo').value;if(!a||!b||a>b){alert('请选择有效日期范围');financeDraw();return}financeFrom=a;financeTo=b;financeDraw()}}
 box.querySelectorAll('[data-fin-period]').forEach(b=>b.onclick=()=>{const k=b.dataset.finPeriod;financeTo=today;financeFrom=k==='today'?today:k==='month'?today.slice(0,7)+'-01':today.slice(0,4)+'-01-01';financeDraw()});
 box.querySelectorAll('[data-fin-pay]').forEach(b=>b.onclick=()=>financePaymentDialog(...b.dataset.finPay.split(':')));
}
function financePaymentDialog(kind,id){
 const o=financeBook(d).orders.find(o=>o.id===id&&o.kind===kind);if(!o||o.balance<=0)return;
 dlg.innerHTML='<div class="row"><h2>'+e(kind==='sale'?'登记收款':'登记付款')+'</h2>'+btn('关闭','close')+'</div><p>'+e(o.party)+' · 未结 '+ff(o.balance)+'</p><form id="finPayment">'+field('value','金额','number','required step=".01" min=".01" max="'+yuan(o.balance)+'" value="'+yuan(o.balance)+'"')+'<label>方式<select name="method"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>'+field('note','备注','text','maxlength="150"')+'<button>保存</button></form>';
 dlg.querySelector('form').onsubmit=ev=>{ev.preventDefault();const v=Object.fromEntries(new FormData(ev.target));act(()=>{recordFinancePayment(d,kind,id,v.value,v.method,v.note);dlg.close()})};if(!dlg.open)dlg.showModal();
}
