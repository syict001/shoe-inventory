'use strict';
const shoeQueries=['库存查询','采购查询','销售查询','客户查询','供应商查询','利润查询'];
function queryCenter(root,data,title){
 const stock=title==='库存查询',buy=['采购查询','供应商查询'].includes(title),group=['客户查询','供应商查询'].includes(title);
 const party=buy?'供应商':'客户', paid=buy?'已付':'已收',due=buy?'未付':'未收';
 const field=(k,label,type='text',hint='')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" placeholder="'+hint+'"></label>';
 root.innerHTML=`<style>
 #queryBox{padding:14px;min-width:0}
 #queryBox form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:10px}
 #queryBox label{font-size:13px;color:#40556c;display:grid;gap:4px;min-width:0}
 #queryBox input,#queryBox select{width:100%;min-width:0;background:white;color:#17334c;font-size:16px}
 #queryBox button{padding:9px 11px;font-size:14px}
 #queryBox button:disabled{opacity:.45}
 #queryBox .light{background:#e7f3f1;color:#105952}
 #queryBox .tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;grid-column:1/-1}
 #queryBox .summary{display:flex;flex-wrap:wrap;gap:8px 16px;padding:12px;background:#edf7f5;color:#125952;margin:12px 0;font-size:14px}
 #queryBox td,#queryBox th{padding:9px 8px;font-size:14px}
 #queryBox tr[data-n]{cursor:pointer}
 #queryBox tr[data-n]:hover{background:#f3faf9}
 #queryBox dialog{width:min(90vw,570px);border:0;border-radius:14px;color:#17334c;max-height:82vh}
 #queryBox dialog::backdrop{background:#132d4677}
 #queryBox dt{color:#64748b}#queryBox dd{margin:0 0 8px;overflow-wrap:anywhere}
 @media(max-width:600px){#queryBox{padding:9px}#queryBox form{grid-template-columns:repeat(2,minmax(0,1fr))}#queryBox label:first-child{grid-column:1/-1}#queryBox button{padding:9px 7px}}
 </style><h2>${title}</h2><section id="queryBox"><form>
 ${field('q','型号或鞋名','search','输入关键词')}${field('color','颜色','search','如 黑')}${field('size','尺码','text','如 38')}
 ${stock?'<label>库存状态<select name="state"><option value="">全部库存</option><option value="low">低库存（1–5 双）</option><option value="zero">零库存</option><option value="yes">有库存</option></select></label>':field('party',party,'search','名称关键词')+field('from','开始日期','date')+field('to','结束日期','date')+'<label>结算状态<select name="balance"><option value="">全部</option><option value="open">有'+due+'款</option><option value="done">已结清</option></select></label>'}
 <div class="tools"><button>查询</button><button type="button" class="light" id="clearQ">重置</button><button type="button" class="light" id="exportQ">导出 Excel</button></div></form>
 <div id="qError" role="alert" style="color:#a33626"></div>
 <div id="qSum" class="summary" aria-live="polite"></div>
 <small>${stock?'当前库存含停用规格':'按设备本地日期统计，排除作废记录'} · 金额单位为元</small>
 <div id="qList" class="scroll" style="margin:10px 0"></div><div id="qPaging" class="tools"></div>
 <dialog><button class="light" style="float:right">关闭</button><h3>查询明细</h3><div id="qDetail"></div></dialog></section>`;
 const get=s=>root.querySelector(s),form=get('form'),dlg=get('dialog');
 get('dialog button').onclick=()=>dlg.close();
 const cols=stock?['型号','颜色','尺码','库存双数','鞋名','平均成本','库存成本','批发价','状态']:['日期','类型',party,'型号','颜色','尺码','双数','单价','金额',paid,due,...(buy?[]:['销售成本','毛利']),'鞋名'];
 if(title==='利润查询')cols.unshift(cols.splice(cols.indexOf('毛利'),1)[0]);
 const heads=group?[party,'交易笔数','双数','金额',paid,due,...(buy?[]:['销售成本','毛利'])]:cols;
 const moneyCols=new Set(['平均成本','库存成本','批发价','单价','金额',paid,due,'销售成本','毛利']);
 const fmt=(h,v)=>v==null?'待核':moneyCols.has(h)?Number(v).toFixed(2):String(v);
 const sum=(arr,h)=>arr.some(x=>x[h]==null)?null:Math.round(arr.reduce((n,x)=>n+x[h],0)*100)/100;
 const totals=stock?['库存双数','库存成本']:['双数','金额',paid,due,...(buy?[]:['销售成本','毛利'])];
 const items=new Map(data.items.map(i=>[i.id,i]));
 const day=x=>{const t=new Date(x);return /^\d{4}-\d\d-\d\d$/.test(x)?x:isNaN(+t)?'':dateKey(t)};
 const norm=x=>String(x??'').normalize('NFKC').trim().toLowerCase();
 const match=(x,s)=>norm(x).includes(norm(s));
 const round=n=>Math.round(n*100)/100;
 let rows=[],at=0,sort=title==='利润查询'?'毛利':group?'金额':stock?'型号':'日期',dir=stock?1:-1;
 function query(){
  const f=Object.fromEntries(new FormData(form));
  if(f.from&&f.to&&f.from>f.to){get('#qError').textContent='开始日期不能晚于结束日期';get('#exportQ').disabled=true;get('#qList').innerHTML=get('#qPaging').innerHTML=get('#qSum').innerHTML='';return}
  get('#qError').textContent='';
  rows=[];
  for(const o of stock?data.items:data.orders){
   if(!stock&&(o.void||(buy?o.type!=='采购':!['销售','退货'].includes(o.type))))continue;
   const i=stock?o:items.get(o.itemId)||{}, parts=String(o.label||'').split('/');
   const sku=stock?i.sku:parts[0]||i.sku,color=stock?i.color:parts[1]||i.color,size=stock?i.size:parts[2]||i.size;
   if(!(match(sku,f.q)||match(i.name,f.q))||!match(color,f.color)||(norm(f.size)&&norm(size)!==norm(f.size)))continue;
   const n=Number(o.qty),base={型号:sku,颜色:color,尺码:size,鞋名:i.name||'—'};
   if(stock){
    if(f.state==='zero'&&n!==0||f.state==='low'&&!(n>0&&n<=5)||f.state==='yes'&&n<=0)continue;
    rows.push({...base,库存双数:n,平均成本:+o.cost,库存成本:round(n*o.cost),批发价:+o.price,状态:o.disabled?'停用':'启用'});continue;
   }
   const date=day(o.date),amount=round(n*o.price),balance=round(amount-o.paid);
   if(!match(o.party,f.party)||f.from&&date<f.from||f.to&&(!date||date>f.to)||f.balance==='open'&&balance<=0||f.balance==='done'&&balance!==0)continue;
   const cost=o.cost!=null&&o.cost!==''&&Number.isFinite(+o.cost)?round(n*o.cost):null;
   rows.push({...base,日期:date||'未知',类型:o.type,[party]:o.party||'未填写',双数:n,单价:+o.price,金额:amount,[paid]:+o.paid,[due]:balance,销售成本:cost,毛利:cost===null?null:round(amount-cost),bill:o.type==='退货'?null:o.batchId||o.id||o});
  }
  if(group){
   const map=new Map();
   for(const r of rows){if(!map.has(r[party]))map.set(r[party],[]);map.get(r[party]).push(r)}
   rows=Array.from(map,([name,lines])=>({[party]:name,lines,交易笔数:new Set(lines.map(r=>r.bill).filter(Boolean)).size,...Object.fromEntries(totals.map(h=>[h,sum(lines,h)]))}));
  }
  at=0;draw();
 }
 function draw(){
  rows.sort((a,b)=>a[sort]==null?b[sort]==null?0:1:b[sort]==null?-1:dir*(typeof a[sort]==='number'?a[sort]-b[sort]:String(a[sort]).localeCompare(String(b[sort]),'zh',{numeric:true})));
  get('#exportQ').disabled=!rows.length;
  get('#qSum').innerHTML='<strong>共 '+rows.length+' 条</strong>'+totals.map(h=>'<span>'+h+' '+fmt(h,sum(rows,h))+'</span>').join('');
  const list=get('#qList'),pages=Math.ceil(rows.length/10);
  list.innerHTML=rows.length?'<table><thead><tr><th>操作</th>'+heads.map((h,j)=>'<th><button class="light" data-sort="'+j+'">'+h+(h===sort?dir===1?' ↑':' ↓':'')+'</button></th>').join('')+'</tr></thead><tbody>'+rows.slice(at*10,at*10+10).map((r,j)=>'<tr data-n="'+(at*10+j)+'"><td><button>详情</button></td>'+heads.map(h=>'<td>'+esc(fmt(h,r[h]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'没有符合条件的记录，请调整条件或重置。';
  list.onclick=e=>{
   const b=e.target.closest('[data-sort]'),tr=e.target.closest('[data-n]');
   if(b){const h=heads[b.dataset.sort];dir=h===sort?-dir:1;sort=h;at=0;draw()}
   if(tr){const r=rows[tr.dataset.n];get('#qDetail').innerHTML='<dl>'+heads.map(h=>'<dt>'+h+'</dt><dd>'+esc(fmt(h,r[h]))+'</dd>').join('')+'</dl>'+(group?table(cols,r.lines.map(line=>cols.map(h=>fmt(h,line[h])))):'');if(typeof paginateLists==='function')paginateLists(get("#qDetail"));dlg.showModal();dlg.scrollTop=0}
  };
  const bar=get('#qPaging');bar.innerHTML=pages>1?'<button '+(at?'':'disabled')+'>上一页</button><span>'+(at+1)+' / '+pages+'</span><button '+(at+1<pages?'':'disabled')+'>下一页</button>':'';
  if(pages>1){bar.firstChild.onclick=()=>{at--;draw()};bar.lastChild.onclick=()=>{at++;draw()}}
 }
 form.onsubmit=e=>{e.preventDefault();query()};
 form.oninput=()=>{get('#exportQ').disabled=true;get('#qError').textContent='条件已更改，请点击查询。'};
 get('#clearQ').onclick=()=>{form.reset();query()};
 get('#exportQ').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(queryWorkbook([heads,...rows.map(r=>heads.map(h=>r[h]??'待核'))]));a.download=title+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
 query();
}

function queryWorkbook(rows){
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const links=(type,path)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+path+'"/></Relationships>';
 const xml=v=>String(v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const files={
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':links('officeDocument','xl/workbook.xml'),
 'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets><sheet name="查询结果" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':links('worksheet','worksheets/sheet1.xml'),
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+main+'"><cols><col min="1" max="16" width="17" customWidth="1"/></cols><sheetData>'+rows.map(row=>'<row>'+row.map(v=>Number.isFinite(v)?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'
 };
 // ZIP store, little-endian headers and CRC32, with text stored as literal cells.
 const enc=new TextEncoder(),u=n=>[n&255,n>>>8&255],w=n=>[...u(n),...u(n>>>16)],body=[],dir=[];
 let offset=0;
 for(const [path,content] of Object.entries(files)){
  const name=enc.encode(path),bytes=enc.encode(content);let crc=-1;
  for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const info=[...u(20),...u(0),...u(0),...u(0),...u(33),...w(~crc),...w(bytes.length),...w(bytes.length),...u(name.length),...u(0)];
  const head=new Uint8Array([...w(0x04034b50),...info,...name]);
  body.push(head,bytes);dir.push(...w(0x02014b50),...u(20),...info,...w(0),...u(0),...w(0),...w(offset),...name);offset+=head.length+bytes.length;
 }
 const count=Object.keys(files).length;
 return new Blob([...body,new Uint8Array(dir),new Uint8Array([...w(0x06054b50),...w(0),...u(count),...u(count),...w(dir.length),...w(offset),...u(0)])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
