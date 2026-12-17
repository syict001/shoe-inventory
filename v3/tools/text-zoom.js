'use strict';
// Hold a read-only value to inspect it without changing table layout or form state.
function initTextZoom(){
 if(typeof document.querySelector!=='function')return;
 const view=document.getElementById('textZoom'),scrim=document.getElementById('textZoomScrim');
 if(!view||!scrim)return;
 appDialogCompat('textZoom');
 const heading=document.getElementById('textZoomTitle'),content=document.getElementById('textZoomValue'),close=document.getElementById('textZoomClose');
 const targets='td,th,.detail-field span,.detail-field b,.purchase-detail-meta dd,.purchase-detail-total strong,.purchase-detail-total b,small,.meta,.status,[data-zoom-value]';
 const controls='button,a,input,select,textarea,summary,label,[contenteditable],[role="button"],[role="option"],[role="alert"],[role="status"],[data-no-zoom]';
 const areas=[document.getElementById('app'),document.getElementById('detail')].filter(Boolean);
 let pending=null,field=null,openedAt=0,suppressRelease=false;
 function read(el){return String(el.innerText||el.textContent||'').trim()}
 function eligible(el){
  return el&&typeof el.closest==='function'&&el.closest('#app,#detail')&&!el.closest(controls)&&!el.querySelector(controls)&&!!read(el);
 }
 function annotate(root){
  if(root.nodeType!==1)return;
  const visit=el=>{if(!eligible(el)||el.hasAttribute('data-zoom-text'))return;
   // Keep table semantics while providing a keyboard equivalent.
   el.setAttribute('data-zoom-text','');if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','0');
  };
  // Keyboard users need only one stop per table cell; inside it, pointer users can still hold a smaller value.
  root.querySelectorAll(targets).forEach(el=>{if(!el.closest('td,th')||el.matches('td,th'))visit(el)});
  if(root.matches(targets)&&(!root.closest('td,th')||root.matches('td,th')))visit(root);
 }
 function source(node){const el=node&&node.closest&&node.closest(targets);return eligible(el)?el:null}
 function reset(){if(pending)clearTimeout(pending.timer);pending=null}
 function open(el,fromHold=false){
  if(view.open||!el.isConnected||!eligible(el))return;
  const value=read(el);if(!value)return;
  field=el;openedAt=Date.now();suppressRelease=fromHold;
  heading.textContent=interfaceLanguage.translate('放大查看');
  close.textContent=interfaceLanguage.translate('关闭');
  content.textContent=value; // Never parse selected text as HTML.
  if(view.classList.contains('webview-dialog'))scrim.hidden=false;
  view.showModal();
  close.focus();
 }
 function shut(){if(view.open)view.close()}
 view.addEventListener('close',()=>{
  scrim.hidden=true;content.textContent='';
  if(field?.isConnected)field.focus({preventScroll:true});field=null;
 });
 view.addEventListener('cancel',ev=>{ev.preventDefault();shut()});
 view.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();shut()}});
 close.addEventListener('click',shut);
 scrim.addEventListener('click',()=>{if(Date.now()-openedAt>300)shut()});
 view.addEventListener('click',ev=>{
  if(ev.target!==view||Date.now()-openedAt<300)return;
  const r=view.getBoundingClientRect();
  if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)shut();
 });
 function start(el,x,y,token){
  reset();if(view.open){suppressRelease=false;return}if(!el)return;
  pending={el,x,y,token,timer:setTimeout(()=>{
   const target=pending?.el;reset();if(target)open(target,true);
  },460)};
 }
 function move(x,y,token){if(pending&&pending.token===token&&(Math.abs(x-pending.x)>9||Math.abs(y-pending.y)>9))reset()}
 if(typeof window.PointerEvent==='function'){
  document.addEventListener('pointerdown',ev=>{
   if(!ev.isPrimary||ev.button!==0){reset();return}
   start(source(ev.target),ev.clientX,ev.clientY,ev.pointerId);
  },{passive:true});
  document.addEventListener('pointermove',ev=>move(ev.clientX,ev.clientY,ev.pointerId),{passive:true});
  document.addEventListener('pointerup',reset,{passive:true});
  document.addEventListener('pointercancel',reset,{passive:true});
 }else{
  document.addEventListener('touchstart',ev=>{
   if(ev.touches.length!==1){reset();return}
   const t=ev.touches[0];start(source(ev.target),t.clientX,t.clientY,t.identifier);
  },{passive:true});
  document.addEventListener('touchmove',ev=>{
   if(ev.touches.length!==1){reset();return}
   const t=ev.touches[0];move(t.clientX,t.clientY,t.identifier);
  },{passive:true});
  document.addEventListener('touchend',reset,{passive:true});
  document.addEventListener('touchcancel',reset,{passive:true});
 }
 // Older touch engines may synthesize a click at the held coordinates after release.
 document.addEventListener('click',ev=>{
  if(view.open&&suppressRelease&&ev.detail>0&&Date.now()-openedAt<500){
   suppressRelease=false;ev.preventDefault();ev.stopImmediatePropagation();
  }
 },true);
 document.addEventListener('scroll',reset,{passive:true,capture:true});
 document.addEventListener('contextmenu',ev=>{if((pending||view.open)&&source(ev.target))ev.preventDefault()});
 document.addEventListener('keydown',ev=>{
  if((ev.key==='Enter'||ev.key===' ')&&ev.target.hasAttribute?.('data-zoom-text')&&!view.open){
   ev.preventDefault();open(ev.target);
  }
 });
 areas.forEach(annotate);
 if(typeof MutationObserver==='function'){
  const observer=new MutationObserver(changes=>{for(const m of changes)for(const n of m.addedNodes)annotate(n)});
  for(const area of areas)observer.observe(area,{subtree:true,childList:true});
 }
}
