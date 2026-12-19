/* @shoe-part beijingClock */
function beijingClock(value){return new Date(new Date(value).getTime()+8*60*60*1e3)}
/* @shoe-part beijingDateKey */
function beijingDateKey(value){const t=beijingClock(value);return Number.isFinite(+t)?t.toISOString().slice(0,10):""}
/* @shoe-part orderPrefix */
function orderPrefix(type,when){const day=beijingDateKey(when);return day?type+"-"+day.slice(2).replace(/-/g,"")+"-":""}
/* @shoe-part indexOrderNumbers */
function indexOrderNumbers(rows){const high=new Map;for(const{doc_no}of rows){const match=typeof doc_no=="string"&&doc_no.match(/^((?:JH|XS|FH)-[0-9]{6}-)([0-9]+)$/);match&&Number.isSafeInteger(Number(match[2]))&&high.set(match[1],Math.max(high.get(match[1])||0,Number(match[2])))}return high}
/* @shoe-part takeOrderNumber */
function takeOrderNumber(high,prefix){const next=(high.get(prefix)||0)+1;return check(Number.isSafeInteger(next),"当天单号已达上限"),high.set(prefix,next),prefix+String(next).padStart(3,"0")}
/* @shoe-part fillOrderNumbers */
function fillOrderNumbers(rows,type){const high=indexOrderNumbers(rows),when=row=>type==="FH"&&row.shipped_at||row.created_at,previous=rows.filter(row=>!row.doc_no&&beijingDateKey(when(row))).sort((a,b)=>new Date(when(a))-new Date(when(b))||String(a.id).localeCompare(String(b.id),"en"));for(const row of previous)row.doc_no=takeOrderNumber(high,orderPrefix(type,when(row)));return high}
/* @shoe-part hydrateOrderNumbers */
function hydrateOrderNumbers(data){return fillOrderNumbers(data.purchases,"JH"),fillOrderNumbers(data.sales,"XS"),fillOrderNumbers(data.shipments,"FH"),data}
/* @shoe-part addOrder */
function addOrder(d2,table,type,values,when=stamp()){const high=fillOrderNumbers(d2[table],type);return add(d2,table,{...values,created_at:when,doc_no:takeOrderNumber(high,orderPrefix(type,when))})}
/* @shoe-part orderNumber */
function orderNumber(row){return row.doc_no||short(row.id)}
/* @shoe-part orderLookupText */
function orderLookupText(row){return[row.id,orderNumber(row),short(row.id)].join(" ")}
/* @shoe-end */
