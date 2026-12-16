'use strict';
// Keep attachments within the existing encrypted inventory payload; no new DB tables.
const PHOTO_LIMIT=48*1024, PHOTO_TOTAL_LIMIT=1024*1024, MEMO_LIMIT=300;
function validProductPhoto(v){
 return typeof v==='string'&&v.length<=PHOTO_LIMIT&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
}
function cleanOrderMemo(v){return typeof v==='string'?v.trim().slice(0,MEMO_LIMIT):''}
async function compressProductPhoto(file){
 if(!file||file.size>12*1024*1024||!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))throw Error('请选择 12MB 以内的照片（推荐 JPG/PNG）');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('无法读取图片，请使用 JPG 或 PNG'));img.src=url});
  if(!img.naturalWidth||!img.naturalHeight)throw Error('无效图片');
  const canvas=document.createElement('canvas');
  for(const max of [640,480,320,240]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.8,.6,.4]){
    const photo=canvas.toDataURL('image/jpeg',quality);
    if(validProductPhoto(photo))return photo;
   }
  }
  throw Error('图片压缩失败，请换一张照片');
 }finally{URL.revokeObjectURL(url)}
}
function imageCell(row,item,isDemo){
 const td=row.insertCell(0);td.style.minWidth='92px';
 if(validProductPhoto(item.photo)){
  const img=document.createElement('img');img.src=item.photo;img.alt=item.name+' 商品照片';img.width=58;img.height=58;img.style.cssText='object-fit:cover;border-radius:6px;display:block;margin-bottom:4px';
  td.append(img);
 }
 const file=document.createElement('input');file.type='file';file.accept='image/*';file.hidden=true;
 const b=document.createElement('button');b.type='button';b.textContent=item.photo?'换图片':'上传图片';b.style.cssText='font-size:12px;padding:7px';b.onclick=()=>{if(isDemo&&!confirm('体验图片会公开共享，请勿上传私人照片。继续？'))return;file.click()};
 file.onchange=async()=>{
  if(!file.files[0])return;
  b.disabled=true;
  const dataset=d;
  try{
   const photo=await compressProductPhoto(file.files[0]);
   if(d!==dataset||!d.items.includes(item)||!td.isConnected)throw Error('页面已变化，请重新选择商品');
   const used=d.items.reduce((n,i)=>n+(i.id!==item.id&&validProductPhoto(i.photo)?i.photo.length:0),0);
   if(used+photo.length>(isDemo?PHOTO_TOTAL_LIMIT/4:PHOTO_TOTAL_LIMIT))throw Error('当前图片容量已满，请先移除部分图片');
   item.photo=photo;save();
  }catch(e){alert(e.message)}finally{b.disabled=false;file.value=''}
 };
 td.append(b,file);
 if(validProductPhoto(item.photo)){
  const remove=document.createElement('button');remove.type='button';remove.textContent='移除';remove.style.cssText='font-size:12px;padding:7px;margin:4px 0';
  remove.onclick=()=>{if(confirm('移除这张商品图片？')){delete item.photo;save()}};td.append(remove)
 }
}
function shipmentText(orders){
 const lines=orders.filter(o=>o.type==='销售'&&!o.void);
 if(!lines.length)return '';
 const first=lines[0], total=lines.reduce((n,o)=>n+o.qty,0);
 const memo=[...new Set(lines.map(o=>cleanOrderMemo(o.memo)).filter(Boolean))];
 return ['【销售出库单】','单号：'+(first.batchId||first.id),'客户：'+first.party,...lines.map(o=>o.label+' × '+o.qty+' 双'),'合计：'+total+' 双',...memo.map(m=>'备注：'+m)].join('\n');
}
function copyShipment(text){
 if(!text)return;
 if(navigator.clipboard?.writeText){
  navigator.clipboard.writeText(text).then(()=>alert('已复制出库单。请打开微信，选择仓库群并粘贴发送。')).catch(()=>prompt('复制出库单后，打开微信仓库群发送：',text));
 }else prompt('复制出库单后，打开微信仓库群发送：',text);
}
function enhanceMobileTools(root,data,current,isDemo){
 if(current==='商品管理'){
  const table=root.querySelector('table');if(!table)return;
  const th=document.createElement('th');th.textContent='图片';table.tHead.rows[0].prepend(th);
  [...table.tBodies[0].rows].forEach((tr,j)=>{if(data.items[j])imageCell(tr,data.items[j],isDemo)});
 }
 if(current==='交易记录'){
  const t=root.querySelector('table');if(!t)return;
  const th=document.createElement('th');th.textContent='备注 / 仓库单';t.tHead.rows[0].append(th);
  [...t.tBodies[0].rows].forEach((tr,j)=>{
   const o=data.orders[data.orders.length-1-j],td=tr.insertCell();if(!o)return;
   const memo=cleanOrderMemo(o.memo);
   if(memo){const span=document.createElement('div');span.textContent=memo;span.style.cssText='white-space:normal;max-width:220px;overflow-wrap:anywhere';td.append(span)}
   if(o.type==='销售'&&!o.void){const b=document.createElement('button');b.type='button';b.textContent='复制仓库单';b.style.padding='7px';b.onclick=()=>copyShipment(shipmentText(data.orders.filter(x=>o.batchId?x.batchId===o.batchId:x.id===o.id)));td.append(b)}
  })
 }
}
if(typeof module!=='undefined')module.exports={validProductPhoto,cleanOrderMemo,shipmentText};
