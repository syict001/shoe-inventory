/* @shoe-part customerRegionKeys */
const customerRegionKeys=["province","city","district"],customerRegionLabels={province:"省份",city:"城市",district:"区县"};

/* @shoe-part customerRegion */
function customerRegion(c){
 const addr=String(c.delivery_address||c.address||"").trim();
 const prefix=addr.match(/^(北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|(?:河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)省)/);
 const cityLevel=/^(?:北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区)$/;
 const next=prefix?addr.slice(prefix[0].length).trimStart():"";
 const city=prefix&&(cityLevel.test(prefix[0])?prefix:next.match(/^[\u4e00-\u9fff]{2,10}?(?:自治州|地区|市|盟)/));
 const tail=city?(cityLevel.test(city[0])?next:next.slice(city[0].length).trimStart()):"";
 const district=tail.match(/^[\u4e00-\u9fff]{1,8}?(?:自治县|区|县|旗|市)(?!街道|大道|路)/);
 const parsed={province:prefix?.[0]||"",city:city?.[0]||"",district:district?.[0]||""};
 const region=Object.fromEntries(customerRegionKeys.map(k=>[k,Object.hasOwn(c,k)?String(c[k]||"").trim():parsed[k]]));
 if(!region.province)region.city="";
 if(!region.city)region.district="";
 return region;
}

/* @shoe-part customerRegionMatches */
function customerRegionMatches(c,selected){const r=customerRegion(c);return customerRegionKeys.every(k=>!selected[k]||selected[k]===r[k])}

/* @shoe-part customerRegionOptions */
function customerRegionOptions(rows,key,selected){
 const parents=customerRegionKeys.slice(0,customerRegionKeys.indexOf(key));
 return [...new Set(rows.map(customerRegion).filter(r=>parents.every(p=>!selected[p]||selected[p]===r[p])).map(r=>r[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
}

/* @shoe-part customerWechatKeys */
const customerWechatKeys=["wechat_id","wechat_nickname"];

/* @shoe-part customerStateChange */
function customerStateChange(data,id,action){return atomic(data,x=>{
 const customer=get(x,"customers",id);
 if(action==="restore"){delete customer.inactive_at;return id}
 const previous=x.sales.filter(s=>s.customer_id===id);
 if(action==="delete"){
   check(!previous.length,"这个客户有历史销售单，不能删除。");
   x.customers=x.customers.filter(c=>c.id!==id);return id;
 }
 check(action==="disable","未知操作。");
 check(!previous.some(s=>s.status==="待发货"),"这个客户还有未发货订单，请先发货或取消该订单，再停用客户。");
 customer.inactive_at=customer.inactive_at||stamp();return id;
})}

/* @shoe-part saveCustomer */
function saveCustomer(d2,id,info){return atomic(d2,x=>{const c=get(x,"customers",id);return Object.assign(c,deliveryInfo(info,c.phone)),id})}
/* @shoe-part customerLookupRows */
function customerLookupRows(data){
 const recent=new Map();
 for(const order of data.sales){
  if(order.status==="已取消")continue;
  const stamp2=Date.parse(order.created_at);
  if(Number.isFinite(stamp2))recent.set(order.customer_id,Math.max(recent.get(order.customer_id)||0,stamp2));
 }
 return data.customers.filter(c=>!c.inactive_at).map(c=>{
  const region=customerRegion(c),phone=String(c.phone||"").replace(/\D/g,"");
  return {c,region,phone,t:recent.get(c.id)||0,words:[c.name,c.contact,c.recipient,c.phone,phone,c.delivery_address,region.province,region.city,region.district].map(v=>String(v||"").toLowerCase().normalize("NFKC")).join(" ")};
 }).sort((a,b)=>b.t-a.t||a.c.name.localeCompare(b.c.name,"zh-CN"));
}

/* @shoe-part customerListFilter */
let customerListFilter="all";

/* @shoe-part customerStarOrderSteps */
const customerStarOrderSteps=[3,10,25,50],customerStarAmountSteps=[100000,500000,1500000,5000000];

/* @shoe-part buildCustomerRatings */
function buildCustomerRatings(data){
 const shipped=new Map(data.sales.filter(s=>s.status==="已发货").map(s=>[s.id,{customer:s.customer_id,pairs:0,total:0}]));
 const received=new Set(data.returns.filter(r=>r.status==="已收货").map(r=>r.id));
 const shipmentLines=new Map(data.shipment_lines.map(l=>[l.id,l.sale_line_id])),returnedPairs=new Map();
 for(const line of data.return_lines){
  if(!received.has(line.return_id))continue;
  const saleLine=shipmentLines.get(line.shipment_line_id);
  if(saleLine)returnedPairs.set(saleLine,(returnedPairs.get(saleLine)||0)+Number(line.qty||0));
 }
 for(const line of data.sale_lines){
  const order=shipped.get(line.sale_id);if(!order)continue;
  const pairs=Math.max(0,Number(line.qty)-Math.max(0,returnedPairs.get(line.id)||0));
  order.pairs+=pairs;order.total+=pairs*cents(line.unit_price);
 }
 const ratings=new Map();
 for(const o of shipped.values()){
  if(!(o.pairs>0))continue;
  const r=ratings.get(o.customer)||{count:0,total:0,stars:0};
  r.count++;r.total+=o.total;ratings.set(o.customer,r);
 }
 for(const r of ratings.values()){
  const countScore=customerStarOrderSteps.filter(v=>r.count>=v).length;
  const amountScore=customerStarAmountSteps.filter(v=>r.total>=v).length;
  r.stars=1+Math.floor((countScore+amountScore)/2);
 }
 return ratings;
}

/* @shoe-end */
