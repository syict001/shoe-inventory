'use strict';
// A storefront sales mark, not a payment confirmation or legal seal.
const RECEIPT_SHOP_NAME='百灵鞋业';
function receiptStamp(name,date){
 return '<svg class="receipt-stamp" width="126" height="126" viewBox="0 0 120 120" role="img" aria-label="'+e(name+' 销售单章 '+date)+'"><defs><path id="receiptStampArc" d="M19,66 A42,42 0 0,1 101,66"/></defs><circle cx="60" cy="60" r="56" fill="none" stroke="#b72b38" stroke-width="3"/><circle cx="60" cy="60" r="50.5" fill="none" stroke="#b72b38" stroke-width="1"/><text fill="#b72b38" font-size="18" font-weight="700" letter-spacing="1.3"><textPath href="#receiptStampArc" startOffset="50%" text-anchor="middle">'+e(name)+'</textPath></text><text x="60" y="63" fill="#b72b38" font-size="12" font-weight="600" text-anchor="middle" letter-spacing="2">销售单</text><path d="M35 70h50" stroke="#b72b38" stroke-width="1"/><text x="60" y="88" fill="#b72b38" font-size="12" font-weight="650" text-anchor="middle">'+e(date)+'</text></svg>';
}
function receiptMarkup(data,id,isDemo){
 const sale=get(data,'sales',id),customer=get(data,'customers',sale.customer_id);
 const date=fdate(sale.created_at)||'日期未记录',lines=data.sale_lines.filter(x=>x.sale_id===id);
 const counts=lines.reduce((n,l)=>n+l.qty,0);
 const total=lines.reduce((n,l)=>n+l.qty*cents(l.unit_price),0);
 const rows=lines.map(l=>{const v=get(data,'variants',l.variant_id),p=get(data,'products',v.product_id);return '<tr><td><b>'+e(p.sku)+'</b><small>'+e(v.color+' / '+v.size+(l.condition==='折价'?' · 折价':''))+'</small></td><td>'+e(l.qty)+'</td><td>'+e(fmt(l.unit_price))+'</td><td>'+e(fmt(yuan(l.qty*cents(l.unit_price))))+'</td></tr>'}).join('');
 return '<article id="saleReceipt" class="sale-receipt"><header class="receipt-header"><div><strong>'+e(RECEIPT_SHOP_NAME)+'</strong><h2>销售单</h2></div>'+(isDemo?'<span class="receipt-demo">体验样单 · 不作收款凭证</span>':'')+'</header><div class="receipt-meta"><span>客户：'+e(customer.name)+'</span><span>单号：'+e(short(id))+'</span><span>开单：'+e(date)+'</span></div><table><thead><tr><th>款号 / 规格</th><th>数量</th><th>单价</th><th>金额</th></tr></thead><tbody>'+rows+'</tbody></table><div class="receipt-total"><div>合计 <b>'+e(counts)+' 双</b><br><strong>'+e(fmt(yuan(total)))+'</strong></div>'+receiptStamp(RECEIPT_SHOP_NAME,date)+'</div></article>';
}
function showSaleReceipt(id){
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn('返回详情','detail:sale:'+id)+btn('打印 / 存 PDF','receipt-print','')+'</div>'+btn('关闭','close')+'</div>'+receiptMarkup(d,id,mode==='demo');
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
