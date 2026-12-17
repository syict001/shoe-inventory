'use strict';
// Display-only localization. Business values, input contents and printed slips are untouched.
const interfaceLanguage=(()=>{
 const key='bailing-interface-language', locales={zh:'zh-CN',en:'en',ja:'ja'};
 const dictionary=Object.create(null);
 for(const line of interfaceTranslations.trim().split('\n')){
  const row=line.split('|');if(row.length!==3||!row[0]||dictionary[row[0]])throw Error('Invalid interface translation: '+line);
  dictionary[row[0]]={en:row[1],ja:row[2]};
 }
 const patterns=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
 const re=new RegExp(patterns.map(x=>x.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|'),'g');
 const textStates=new WeakMap(), attrStates=new WeakMap();
 const nativeLocale=typeof document==='undefined'?'zh':document.documentElement?.lang?.slice(0,2)||'zh';
 let language='zh',protect=Object.create(null),refs=[],workSource=()=>null;
 try{const pref=localStorage.getItem(key);if(['zh','en','ja'].includes(pref))language=pref}catch{}
 const dataKeys=['name','sku','brand','color','size','notes','memo','reason','contact','phone','recipient','delivery_address','address','box_title','payment_method'];
 const tables=['shops','products','variants','customers','suppliers','purchases','sales','returns','purchase_lines'];
 function syncProtection(){
  const d=workSource(),next=tables.map(t=>d?.[t]);
  if(next.every((t,i)=>t===refs[i]))return;
  refs=next;protect=Object.create(null);
  for(const table of next)for(const row of table||[])for(const field of dataKeys){
   const val=row[field];
   if(typeof val!=='string'||!/[\u3400-\u9fff]/.test(val)||!val.trim())continue;
   let n=protect;
   for(let i=0;i<val.length;i++)n=n[val[i]]||(n[val[i]]=Object.create(null));
   n.end=true;
  }
 }
 function translate(text,userVisible=false){
  if(language==='zh'||typeof text!=='string'||!/[\u3400-\u9fff]/.test(text))return text;
  const substitute=s=>s
   .replace(/(共\s*)?(\d+)\s*单(?![号价])/g,(_m,total,n)=>language==='en'?(total?'Total: ':'')+n+(n==='1'?' order':' orders'):(total?'合計 ':'')+n+' 件')
   .replace(/等(\d+)款规格/g,(_m,n)=>language==='en'?' and '+n+' variants':' ほか'+n+'規格')
   .replace(re,m=>dictionary[m][language]);
  if(!userVisible)return substitute(text);
  let last=0,result='';
  for(let pos=0;pos<text.length;pos++){
   let n=protect,stop=-1,j=pos;
   while(j<text.length&&(n=n[text[j++]])){if(n.end)stop=j}
   if(stop<0)continue;
   result+=substitute(text.slice(last,pos))+text.slice(pos,stop);last=stop;pos=stop-1;
  }
  return result+substitute(text.slice(last));
 }
 const noTranslate='script,style,noscript,textarea,svg,#saleReceipt,#interfaceLanguage,[translate="no"]';
 const attributes=['placeholder','aria-label','title','alt'];
 function paint(node){
  if(node.nodeType===3){
   const owner=node.parentElement;
   if(!owner||owner.closest(noTranslate))return;
   const current=node.data;
   let state=textStates.get(node);
   if(!state||state.written!==current)state={original:current,written:current};
   state.written=translate(state.original,true);
   textStates.set(node,state);
   if(current!==state.written){
    // Default option values must not become translated business enums.
    if(owner.tagName==='OPTION'&&!owner.hasAttribute('value'))owner.setAttribute('value',owner.value);
    node.data=state.written;
   }
   return;
  }
  if(node.nodeType!==1||node.closest(noTranslate))return;
  if(node.hasAttribute('contenteditable'))return;
  let states=attrStates.get(node);
  for(const attr of attributes){
   const current=node.getAttribute(attr);if(current===null)continue;
   if(!states){states={};attrStates.set(node,states)}
   let state=states[attr];if(!state||state.written!==current)state={original:current,written:current};
   state.written=translate(state.original,true);states[attr]=state;
   if(current!==state.written)node.setAttribute(attr,state.written);
  }
  for(let sub=node.firstChild;sub;sub=sub.nextSibling)paint(sub);
 }
 function init(source){
  if(typeof MutationObserver!=='function'||typeof document==='undefined')return;
  const picker=document.getElementById('interfaceLanguage');
  if(!picker)return;
  workSource=source;
  const roots=[document.querySelector('body>header'),document.getElementById('app'),document.getElementById('nav'),document.getElementById('detail')].filter(Boolean);
  const title=document.title,aria={zh:'界面语言',en:'Interface language',ja:'表示言語'};
  function syncAll(){
   document.documentElement.lang=locales[language]||nativeLocale;
   document.title=translate(title);
   picker.value=language;picker.setAttribute('aria-label',aria[language]);
   syncProtection();roots.forEach(paint);
  }
  const observer=new MutationObserver(changes=>{
   if(language==='zh')return;
   syncProtection();
   const targets=new Set();
   for(const change of changes){
    if(change.type==='childList'){for(const child of change.addedNodes)targets.add(child);}
    else targets.add(change.target);
   }
   targets.forEach(node=>{if(node.isConnected)paint(node)});
  });
  for(const root of roots)observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
  picker.addEventListener('change',()=>{
   if(!['zh','en','ja'].includes(picker.value))return;
   language=picker.value;try{localStorage.setItem(key,language)}catch{}
   syncAll();
  });
  syncAll();
 }
 return {init,translate};
})();
function appAlert(message){return alert(interfaceLanguage.translate(message,true))}
function appConfirm(message){return confirm(interfaceLanguage.translate(message,true))}
function appPrompt(message,value){return prompt(interfaceLanguage.translate(message,true),value)}
