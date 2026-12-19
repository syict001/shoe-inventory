/* @shoe-part openCustomerFinder */
function openCustomerFinder(value,choose,trigger){
 if(dlg.open)return;
 const all=customerLookupRows(d),regions=["province","city","district"],regionLabels=["省 / 直辖市","市","区 / 县"],selected={province:"",city:"",district:""};
 dlg.innerHTML='<div class="row"><h2>选择客户</h2>'+btn("关闭","close")+'</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary>按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
 const search=dlg.querySelector("[data-customer-key]"),chips=dlg.querySelector("[data-customer-chips]"),results=dlg.querySelector("[data-customer-results]"),summary=dlg.querySelector("[data-customer-summary]"),filter=dlg.querySelector("[data-customer-regions]");
 const tr=x=>interfaceLanguage.translate(x),terms=x=>String(x).trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
 const lookup=new Map(all.map(row=>[row.c.id,row.c.name]));
 let pageSize=25;
 function select(name){dlg.close();choose(name);if(trigger.isConnected)trigger.focus({preventScroll:true});}
 function rowsForRegion(row,upTo=regions.length){return regions.slice(0,upTo).every(k=>!selected[k]||row.region[k]===selected[k])}
 function drawResults(){
  const raw=search.value.trim(),tokens=terms(raw),filtered=all.filter(row=>rowsForRegion(row)&&tokens.every(t=>row.words.includes(t)||(/^[\d()+\-]+$/.test(t)&&row.phone.includes(t.replace(/\D/g,""))&&/\d/.test(t))));
  const scoped=!!tokens.length||regions.some(k=>selected[k]);
  const recent=filtered.filter(row=>row.t);
  const featured=!scoped&&recent.length?recent:filtered;
  const shown=scoped?featured.slice(0,pageSize):featured.slice(0,8);
  summary.textContent=scoped?tr("找到 {n} 位客户").replace("{n}",String(filtered.length)):recent.length?tr("最近开单的客户"):tr("搜索客户，或从下面选择");
  results.innerHTML=shown.map(({c,region,phone})=>{
   const details=[region.province,region.city,region.district,c.contact||c.recipient,phone?tr("尾号")+" "+phone.slice(-4):""].filter((x,i,a)=>x&&a.indexOf(x)===i);
   return '<button type="button" class="secondary customer-finder-choice" data-customer-choice="'+e(c.id)+'"><strong>'+e(c.name)+'</strong>'+(details.length?'<small>'+e(details.join(" · "))+'</small>':"")+'</button>';
  }).join("")+(scoped&&filtered.length>shown.length?'<button type="button" class="secondary" data-customer-more>显示更多</button>':"")
   +(!shown.length?'<p class="meta">'+e(tr("没有匹配的客户"))+'</p>':"")
   +(raw&&!regions.some(k=>selected[k])&&!all.some(r=>r.c.name===raw)&&!d.customers.some(c=>c.inactive_at&&c.name===raw)?'<button type="button" class="secondary" data-customer-new>'+e(tr("使用新客户")+"："+raw)+'</button>':"");
 }
 function drawChips(){
  chips.innerHTML=regions.map((key,index)=>{
   if(index&&!selected[regions[index-1]])return "";
   const choices=[...new Set(all.filter(row=>rowsForRegion(row,index)).map(row=>row.region[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
   if(!choices.length)return "";
   const items=["",...choices].map(v=>'<button type="button" class="secondary" data-region-key="'+key+'" data-region-value="'+e(v)+'" aria-pressed="'+String(v===selected[key])+'">'+e(v||tr("不限"))+'</button>').join("");
   return '<p class="meta">'+e(tr(regionLabels[index]))+'</p><div class="customer-finder-chips">'+items+'</div>';
  }).join("");
 }
 chips.onclick=ev=>{
  const chip=ev.target.closest("[data-region-key]");if(!chip)return;
  const at=regions.indexOf(chip.dataset.regionKey);if(at<0)return;
  selected[regions[at]]=chip.dataset.regionValue;
  for(let i=at+1;i<regions.length;i++)selected[regions[i]]="";
  pageSize=25;drawChips();drawResults();
 };
 search.oninput=()=>{pageSize=25;drawResults()};
 results.onclick=ev=>{
  const button=ev.target.closest("button");if(!button)return;
  if(button.hasAttribute("data-customer-more")){pageSize+=25;drawResults();return}
  if(button.hasAttribute("data-customer-new")){select(search.value.trim());return}
  if(lookup.has(button.dataset.customerChoice))select(lookup.get(button.dataset.customerChoice));
 };
 filter.ontoggle=()=>{if(filter.open)drawChips()};
 search.value=value.trim();
 drawResults();
 dlg.showModal();dlg.scrollTop=0;
 search.focus({preventScroll:true});search.select();
}


/* @shoe-part openCustomerOrderHistory */
function openCustomerOrderHistory(name,options={}){
 if(dlg.open&&!options.restore)return;
 const fromManagement=!!options.customerId;
 const customer=d.customers.find(c=>fromManagement?c.id===options.customerId:c.name===String(name||"").trim());
 if(!customer){appAlert("请先选择已有客户。");return}
 const sales=d.sales.filter(s=>s.customer_id===customer.id).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),saleIds=new Set(sales.map(s=>s.id));
 const productById=new Map(d.products.map(p=>[p.id,p])),variantById=new Map(d.variants.map(v=>[v.id,v])),items=new Map(),returned=new Map();
 for(const line of d.sale_lines){
  if(!saleIds.has(line.sale_id))continue;
  const v=variantById.get(line.variant_id),p=productById.get(v?.product_id);
  if(!p)continue;
  if(!items.has(line.sale_id))items.set(line.sale_id,[]);
  items.get(line.sale_id).push({sku:p.sku,name:p.name,color:v.color,size:v.size,qty:line.qty,price:line.unit_price});
 }
 for(const r of d.returns)if(saleIds.has(r.sale_id))returned.set(r.sale_id,(returned.get(r.sale_id)||0)+1);
 dlg.innerHTML='<div class="row"><h2>'+(fromManagement?"交易记录":"历史订单")+'</h2>'+btn("关闭","close")+'</div><p><strong>'+e(customer.name)+'</strong></p><input type="search" data-sale-history-search aria-label="搜索历史订单" placeholder="输入单号、日期或型号"><p class="meta" data-sale-history-count role="status"></p><div data-sale-history-list></div><button class="secondary" type="button" data-sale-history-more hidden>显示更多</button>';
 const q=dlg.querySelector("[data-sale-history-search]"),count=dlg.querySelector("[data-sale-history-count]"),list=dlg.querySelector("[data-sale-history-list]"),more=dlg.querySelector("[data-sale-history-more]");
 const tr=key=>interfaceLanguage.translate(key);
 let cap=options.cap||20;
 q.value=options.query||"";
 function draw(){
  const keys=q.value.trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  const found=sales.filter(s=>{
   const text=[orderNumber(s),beijingDateKey(s.created_at),s.status,...(items.get(s.id)||[]).flatMap(r=>[r.sku,r.name,r.color,r.size])].join(" ").normalize("NFKC").toLowerCase();
   return keys.every(key=>text.includes(key));
  });
  count.textContent=tr("共 {n} 张历史订单").replace("{n}",String(found.length));
  list.innerHTML=found.slice(0,cap).map(s=>{
   const lines=items.get(s.id)||[],total=lines.reduce((n,l)=>n+cents(l.price)*l.qty,0);
   const hint=[beijingDateKey(s.created_at),tr(s.status),returned.has(s.id)?tr("退货")+' '+returned.get(s.id):""].filter(Boolean).join(" · ");
   return '<div class="record"><div class="row"><b>'+e(orderNumber(s))+'</b><strong>'+e(fmt(yuan(total)))+'</strong></div><p class="meta">'+e(hint)+'</p>'+
    lines.map(l=>'<small class="customer-history-line">'+e([l.sku,l.color,String(l.size)+"码","× "+l.qty+" 双",fmt(l.price)+"/双"].filter(Boolean).join(" · "))+'</small>').join("")+(fromManagement?'<button class="secondary" type="button" data-customer-tx-sale="'+e(s.id)+'">查看订单</button>':btn("查看订单","detail:sale:"+s.id))+'</div>';
  }).join("")||'<p>'+e(tr(fromManagement&&!sales.length?"暂无交易记录":"没有匹配的历史订单"))+'</p>';
  more.hidden=found.length<=cap;
 }
 q.oninput=()=>{cap=20;draw()};more.onclick=()=>{cap+=20;draw()};
 if(fromManagement)list.onclick=ev=>{
  const button=ev.target.closest("[data-customer-tx-sale]");
  if(!button||!saleIds.has(button.dataset.customerTxSale))return;
  const previous={customerId:customer.id,restore:true,query:q.value,cap,scroll:dlg.scrollTop};
  showDetail("sale",button.dataset.customerTxSale);
  const header=dlg.querySelector(".detail-head");
  if(header){
   const back=document.createElement("button");
   back.type="button";back.className="secondary";back.textContent=tr("返回交易记录");
   back.onclick=()=>openCustomerOrderHistory("",previous);
   header.after(back);
  }
 };
 draw();if(!dlg.open)dlg.showModal();dlg.scrollTop=options.scroll||0;
}


/* @shoe-part customerRegionEditor */
function customerRegionEditor(c){
 const r=customerRegion(c);
 return '<div class="customer-region-edit">'+customerRegionKeys.map(k=>field(k,customerRegionLabels[k],"text",'maxlength="40" value="'+e(r[k])+'"')).join("")+'</div>';
}

/* @shoe-part wireCustomerRegionFilters */
function wireCustomerRegionFilters(box,rows,onChange){
 const selected={};
 const draw=()=>{
  box.innerHTML=customerRegionKeys.map((k,i)=>{
   const options=i&&!selected[customerRegionKeys[i-1]]?[]:customerRegionOptions(rows,k,selected);
   return options.length?'<details><summary>'+customerRegionLabels[k]+'：'+e(selected[k]||interfaceLanguage.translate("全部"))+'</summary><div class="customer-region-choices">'+["",...options].map(value=>'<button type="button" class="secondary" data-region-key="'+k+'" data-region-value="'+e(value)+'" aria-pressed="'+String((selected[k]||"")===value)+'">'+e(value||interfaceLanguage.translate("全部"))+'</button>').join("")+'</div></details>':'';
  }).join("");
 };
 box.onclick=ev=>{
  const b=ev.target.closest("button[data-region-key]");if(!b)return;
  const {regionKey:k,regionValue:value}=b.dataset,index=customerRegionKeys.indexOf(k);if(index<0)return;
  if((selected[k]||"")!==value){selected[k]=value;for(const after of customerRegionKeys.slice(index+1))delete selected[after]}
  draw();onChange();box.querySelectorAll("summary")[index]?.focus();
 };
 draw();
 return selected;
}


/* @shoe-part customerWechatFields */
function customerWechatFields(c){
 return '<div class="fields customer-wechat-fields">'+field("wechat_id","微信号","text",'maxlength="64" autocapitalize="none" spellcheck="false" autocomplete="off" value="'+e(c.wechat_id||"")+'"')+field("wechat_nickname","微信昵称","text",'maxlength="64" autocomplete="off" value="'+e(c.wechat_nickname||"")+'"')+'</div>'+(mode==="demo"?'<p class="meta">测试版是公开共享的，请勿填写真实微信号或昵称。</p>':"");
}

/* @shoe-part customerWechatDisplay */
function customerWechatDisplay(c){
 const id=String(c.wechat_id||"").trim(),nickname=String(c.wechat_nickname||"").trim();
 return (nickname?'<small>微信昵称：<span translate="no">'+e(nickname)+'</span></small>':"")+(id?'<div class="customer-wechat-id"><small>微信号：<span translate="no">'+e(id)+'</span></small><button type="button" class="secondary" data-copy-customer-wechat="'+e(c.id)+'">复制微信号</button><span class="meta" data-copy-wechat-status role="status" hidden></span><input readonly data-copy-wechat-fallback aria-label="微信号" value="'+e(id)+'" hidden></div>':"");
}

/* @shoe-part copyCustomerWechat */
async function copyCustomerWechat(button){
 const id=String(d.customers.find(c=>c.id===button.dataset.copyCustomerWechat)?.wechat_id||"").trim();
 const box=button.closest(".customer-wechat-id"),note=box.querySelector("[data-copy-wechat-status]"),fallback=box.querySelector("[data-copy-wechat-fallback]");
 if(!id||button.disabled)return;
 button.disabled=true;
 const report=text=>{note.textContent=interfaceLanguage.translate(text);note.hidden=false;};
 try{
  if(typeof navigator.clipboard?.writeText!=="function")throw Error("clipboard unavailable");
  await navigator.clipboard.writeText(id);
  fallback.hidden=true;report("微信号已复制");
 }catch(err){
  if(!box.isConnected)return;
  fallback.value=id;fallback.hidden=false;fallback.focus({preventScroll:true});fallback.select();
  let copied=false;try{copied=typeof document.execCommand==="function"&&document.execCommand("copy")}catch(_){}
  if(copied){fallback.hidden=true;report("微信号已复制");}
  else report("已选中微信号，请用手机的复制菜单。");
 }finally{button.disabled=false;}
}


/* @shoe-part customerRatingBadge */
function customerRatingBadge(r){
 const tr=key=>interfaceLanguage.translate(key);
 if(!r||!r.stars)return '<small class="customer-rating-empty">'+e(tr("暂无成交"))+'</small>';
 const title=tr("客户星级：{n} / 5").replace("{n}",String(r.stars));
 const meta=tr("成交 {n} 单 · 净额 {amount}").replace("{n}",String(r.count)).replace("{amount}",fmt(yuan(r.total)));
 return '<small class="customer-rating-stars" role="img" aria-label="'+e(title)+'" title="'+e(title)+'"><span aria-hidden="true">'+"★".repeat(r.stars)+'</span><span aria-hidden="true" class="customer-rating-unfilled">'+"☆".repeat(5-r.stars)+'</span></small><small class="customer-rating-meta">'+e(meta)+'</small>';
}

/* @shoe-part customerRatingHelp */
function customerRatingHelp(){
 return '<details class="customer-rating-help"><summary>星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}

/* @shoe-part customerStateDialog */
function customerStateDialog(action,id){
 if(saving||!["delete","disable","restore"].includes(action))return;
 const customer=get(d,"customers",id),label2=action==="delete"?"删除":action==="disable"?"停用":"恢复使用";
 const pending=action==="disable"&&d.sales.some(s=>s.customer_id===id&&s.status==="待发货");
 const warning=action==="delete"?"此客户没有销售单。删除后，这条客户资料不能恢复。":action==="disable"?(pending?"这个客户还有未发货订单，请先发货或取消该订单，再停用客户。":"停用后不能再为这个客户开新单。历史销售、发货、退货和对账仍可查看。"):"恢复后，可以再次为这个客户开单。";
 dlg.innerHTML='<div class="row"><h2>'+label2+'客户</h2>'+btn("关闭","close")+'</div><p><strong>'+e(customer.name)+'</strong></p><p>'+e(warning)+'</p>'+(pending?'':('<button type="button" data-customer-confirm class="'+(action==="delete"?"danger":"")+'">'+label2+'</button>'))+'<p role="status" class="meta" data-customer-status hidden></p>';
 const button=dlg.querySelector("[data-customer-confirm]"),message=dlg.querySelector("[data-customer-status]");
 if(button)button.onclick=async()=>{if(saving||button.disabled)return;const close=dlg.querySelector('[data-action="close"]'),report=m=>{message.hidden=false;message.textContent=m};button.disabled=close.disabled=true;report("正在保存到数据库…");try{if(syncPending)try{await syncPending}catch(err){}if(!button.isConnected||!dlg.open)return;if(await act(()=>customerStateChange(d,id,action),report))dlg.close()}catch(err){report(err.message)}finally{button.disabled=close.disabled=false}};
 dlg.open||dlg.showModal();
}

/* @shoe-end */
