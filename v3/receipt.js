'use strict';
// A storefront sales mark, not a payment confirmation or legal seal.
const RECEIPT_SHOP_NAME='百玲鞋业';
function receiptStamp(name,date,stampTitle='销售专用章'){
 return '<svg class="receipt-stamp" width="126" height="126" viewBox="0 0 120 120" role="img" aria-label="'+e(name+' '+stampTitle+' '+date)+'"><defs><path id="receiptStampArc" d="M19,66 A42,42 0 0,1 101,66"/></defs><circle cx="60" cy="60" r="56" fill="none" stroke="#b72b38" stroke-width="3"/><circle cx="60" cy="60" r="50.5" fill="none" stroke="#b72b38" stroke-width="1"/><text fill="#b72b38" font-size="18" font-weight="700" letter-spacing="1.3"><textPath href="#receiptStampArc" startOffset="50%" text-anchor="middle">'+e(name)+'</textPath></text><text x="60" y="63" fill="#b72b38" font-size="12" font-weight="600" text-anchor="middle" letter-spacing="1">'+e(stampTitle)+'</text><path d="M35 70h50" stroke="#b72b38" stroke-width="1"/><text x="60" y="88" fill="#b72b38" font-size="12" font-weight="650" text-anchor="middle">'+e(date)+'</text></svg>';
}
const SLIP_TYPES={
 purchase:{title:'采购入库单',stamp:'进货专用章',dateLabel:'入库'},
 sale:{title:'销售单',stamp:'销售专用章',dateLabel:'开单'},
 shipment:{title:'出库单',stamp:'出库专用章',dateLabel:'出库'},
 return:{title:'退货单',stamp:'退货专用章',dateLabel:'退货'}
};
function receiptData(data,kind,id){
 const meta=SLIP_TYPES[kind];if(!meta)return null;
 let ref,party,when,lines,hasPrice=true,approved=true,status='';
 if(kind==='purchase'){
  ref=get(data,'purchases',id);party=get(data,'suppliers',ref.supplier_id).name;when=ref.created_at;
  lines=data.purchase_lines.filter(l=>l.purchase_id===id).map(l=>({...l,price:l.unit_cost}));
 }else if(kind==='sale'){
  ref=get(data,'sales',id);party=get(data,'customers',ref.customer_id).name;when=ref.created_at;
  lines=data.sale_lines.filter(l=>l.sale_id===id).map(l=>({...l,price:l.unit_price}));
 }else if(kind==='shipment'){
  ref=get(data,'shipments',id);const sale=get(data,'sales',ref.sale_id);
  party=get(data,'customers',sale.customer_id).name;when=ref.shipped_at||ref.created_at;hasPrice=false;
  lines=data.shipment_lines.filter(l=>l.shipment_id===id).map(l=>{const original=get(data,'sale_lines',l.sale_line_id);return {...l,variant_id:original.variant_id,condition:original.condition}});
 }else{
  ref=get(data,'returns',id);const sale=get(data,'sales',ref.sale_id);
  party=get(data,'customers',sale.customer_id).name;approved=ref.status==='已收货';
  when=approved?(ref.approved_at||ref.created_at):ref.created_at;status=ref.status;
  lines=data.return_lines.filter(l=>l.return_id===id).map(l=>{const shipped=get(data,'shipment_lines',l.shipment_line_id),original=get(data,'sale_lines',shipped.sale_line_id);return {...l,variant_id:original.variant_id,condition:'',sum:l.refund_amount}});
 }
 return {...meta,party,lines,hasPrice,approved,status,date:fdate(when)||'日期未记录'};
}
function detailReceiptStamp(data,kind,id){
 const slip=receiptData(data,kind,id);if(!slip)return '';
 return slip.approved?'<div class="detail-stamp">'+receiptStamp(RECEIPT_SHOP_NAME,slip.date,slip.stamp)+'</div>':'<p class="meta">未确认收货，不加盖退货章。</p>';
}
function receiptMarkup(data,id,isDemo,kind='sale'){
 const {title,stamp,date,dateLabel,party,lines,hasPrice,approved,status}=receiptData(data,kind,id);
 const counts=lines.reduce((n,l)=>n+l.qty,0);
 const rowAmount=l=>kind==='return'?cents(l.sum):l.qty*cents(l.price);
 const total=hasPrice?lines.reduce((n,l)=>n+rowAmount(l),0):0;
 const rows=lines.map(l=>{const v=get(data,'variants',l.variant_id),p=get(data,'products',v.product_id);return '<tr><td><b>'+e(p.sku)+'</b><small>'+e(v.color+' / '+v.size+(l.condition==='折价'?' · 折价':''))+'</small></td><td>'+e(l.qty)+'</td>'+(hasPrice?(kind==='return'?'':'<td>'+e(fmt(l.price))+'</td>')+'<td>'+e(fmt(yuan(rowAmount(l))))+'</td>':'')+'</tr>'}).join('');
 return '<article id="saleReceipt" class="sale-receipt"><header class="receipt-header"><div><strong>'+e(RECEIPT_SHOP_NAME)+'</strong><h2>'+e(title)+'</h2></div>'+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':'')+'</header><div class="receipt-meta"><span>'+(kind==='purchase'?'供应商':'客户')+'：'+e(party)+'</span><span>单号：'+e(short(id))+'</span><span>'+e(kind==='return'&&!approved?'申请':dateLabel)+'：'+e(date)+'</span>'+(status?'<span>状态：'+e(status)+'</span>':'')+'</div><table><thead><tr><th>款号 / 规格</th><th>数量</th>'+(hasPrice?(kind==='return'?'<th>单据退款金额</th>':'<th>单价</th><th>金额</th>'):'')+'</tr></thead><tbody>'+rows+'</tbody></table><div class="receipt-total"><div>合计 <b>'+e(counts)+' 双</b>'+(hasPrice?'<br><strong>'+e(fmt(yuan(total)))+'</strong>':'')+'</div>'+(approved?receiptStamp(RECEIPT_SHOP_NAME,date,stamp):'<span class="meta">未盖章</span>')+'</div></article>';
}
function showBusinessReceipt(kind,id){
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn('返回详情','detail:'+kind+':'+id)+btn('打印 / 存 PDF','receipt-print','')+'</div>'+btn('关闭','close')+'</div>'+receiptMarkup(d,id,mode==='demo',kind);
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
