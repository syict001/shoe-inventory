'use strict';
// Render only the already-previewed slip on-device. No upload or remote URL.
function renderPickingImages(text,number){
 const width=880,padding=44,bodyFont='36px system-ui,"PingFang SC","Microsoft YaHei",sans-serif',lineHeight=51,maxRows=45;
 const sample=document.createElement('canvas').getContext('2d');
 if(!sample)throw Error('canvas unavailable');
 sample.font=bodyFont;
 const lines=String(text).split('\n'),heading=lines.shift()||'【仓库配货单】';
 const extra=[];
 for(const line of lines){
  let row='';
  for(const ch of line){
   if(row&&sample.measureText(row+ch).width>width-2*padding){extra.push(row);row=ch}
   else row+=ch;
   if(extra.length>maxRows*18)throw Error('slip too long');
  }
  extra.push(row);
  if(extra.length>maxRows*18)throw Error('slip too long');
 }
 const pages=Math.max(1,Math.ceil(extra.length/maxRows));
 const safeNumber=String(number).replace(/[^A-Za-z0-9-]/g,'').slice(0,40)||'order';
 return Array.from({length:pages},(_,i)=>{
  const rows=extra.slice(i*maxRows,(i+1)*maxRows),canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=198+Math.max(rows.length,1)*lineHeight;
  const g=canvas.getContext('2d');
  if(!g)throw Error('canvas unavailable');
  g.fillStyle='#fff';g.fillRect(0,0,width,canvas.height);
  g.fillStyle='#183b2a';g.font='bold 52px system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
  g.fillText(heading,padding,76);
  g.fillStyle='#396b52';g.fillRect(padding,106,width-padding*2,3);
  g.font=bodyFont;g.fillStyle='#14281f';
  rows.forEach((line,idx)=>g.fillText(line,padding,160+idx*lineHeight));
  if(pages>1){g.font='29px system-ui,sans-serif';g.fillText((i+1)+' / '+pages,padding,canvas.height-26);}
  const data=canvas.toDataURL('image/png');
  if(!data.startsWith('data:image/png;base64,'))throw Error('canvas unavailable');
  return {data,name:'配货单-'+safeNumber+(pages>1?'-'+(i+1):'')+'.png'};
 });
}
function pickingImageFile(img){
 if(typeof File!=='function'||typeof navigator.share!=='function'||typeof navigator.canShare!=='function')return null;
 try{
  const raw=atob(img.data.slice('data:image/png;base64,'.length)),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const file=new File([bytes],img.name,{type:'image/png'});
  return navigator.canShare({files:[file]})?file:null;
 }catch{return null}
}
function showPickingImages(text,no,onBack){
 const images=renderPickingImages(text,no);
 dlg.innerHTML='<div class="row"><h2>配货单图片</h2>'+btn('关闭','close')+'</div><p class="meta">可以长按图片保存，再从微信相册发送。图片含收货信息，请只发给负责配货的人或群。</p><div id="pickingImages"></div><div class="actions"><button type="button" class="secondary" id="pickingImageBack">返回配货单</button></div>';
 const host=dlg.querySelector('#pickingImages');
 images.forEach((item,n)=>{
  const card=document.createElement('section');card.className='picking-image-card';
  card.innerHTML='<img class="picking-image" alt="'+e(images.length===1?'配货单图片':'配货单图片 '+(n+1)+' / '+images.length)+'"><div class="actions"><a class="picking-download" download>保存图片</a></div><p class="meta" role="status" aria-live="polite" hidden></p>';
  const img=card.querySelector('img'),anchor=card.querySelector('a'),actions=card.querySelector('.actions'),status=card.querySelector('[role=status]');
  img.src=item.data;anchor.href=item.data;anchor.download=item.name;
  const file=pickingImageFile(item);
  if(file){
   const share=document.createElement('button');share.type='button';share.textContent='分享这张图';
   actions.insertBefore(share,anchor);
   share.onclick=async()=>{
    share.disabled=true;
    try{await navigator.share({files:[file]});status.hidden=false;status.textContent='已交给你选择的应用。本系统不会确认消息是否已发送。';}
    catch{status.hidden=false;status.textContent='图片分享未完成。可以长按保存，再从微信相册发送。';}
    finally{share.disabled=false;}
   };
  }
  host.appendChild(card);
 });
 dlg.querySelector('#pickingImageBack').onclick=onBack;
 dlg.scrollTop=0;
}
