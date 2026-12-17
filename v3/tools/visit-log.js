'use strict';
const V3Visit=(()=>{
 const deviceKey='bailing-visit-view-device',endpoint='https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_visit_record';
 const publicKey='sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S';
 const setupFragment='#private-visit-setup';
 let currentPage=null, recorded=null;
 function publicPage(){
  return typeof location!=='undefined'&&location.origin==='https://syict001.github.io'&&/^\/shoe-inventory\/v3\/(?:index\.html)?$/.test(location.pathname);
 }
 function setupMode(){return publicPage()&&location.hash===setupFragment}
 function sendPublic(action,body){
  try{
   return fetch(endpoint.replace(/record$/,action),{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},body:JSON.stringify(body),
      credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true}).then(response=>response.ok,()=>false);
  }catch{return Promise.resolve(false)}
 }
 function start(){
  if(!publicPage())return;
  const record=()=>{currentPage=appRandomUUID();recorded=sendPublic('record',{p_open:currentPage})};
  let waiting=document.hidden;
  if(!waiting)record();
  document.addEventListener('visibilitychange',()=>{if(waiting&&!document.hidden){waiting=false;record()}});
  window.addEventListener('pageshow',ev=>{if(ev.persisted){if(document.hidden)waiting=true;else{waiting=false;record()}}});
 }
 function safeNickname(raw){
  const nickname=String(raw||'').trim();
  return nickname&&Array.from(nickname).length<=24&&!/[@\x00-\x1f\x7f]|[0-9]{7,}/.test(nickname)?nickname:'';
 }
 function noteDemoNickname(nickname){
  const open=currentPage;
  if(!open||!safeNickname(nickname))return;
  recorded?.then(ok=>{if(ok)sendPublic('nickname',{p_open:open,p_nickname:nickname})});
 }
 function enterDemo(onEnter){
  if(!publicPage())return onEnter();
  dlg.innerHTML='<div class="row"><h2>开始体验</h2>'+btn('关闭','close')+'</div><form id="demoNicknameForm"><label>体验昵称（选填）<input id="demoNickname" name="nickname" maxlength="24" autocomplete="off" type="text" aria-describedby="demoNicknameNote"></label><p class="meta" id="demoNicknameNote">昵称和此次打开时间仅供店主查看。不填为匿名，请勿填真实姓名、手机号或邮箱。</p><div class="actions"><button type="submit">用昵称进入</button><button type="button" class="secondary" id="demoAnonymous">匿名进入</button></div><p class="meta" id="demoNicknameStatus" role="status" aria-live="polite" hidden></p></form>';
  const form=dlg.querySelector('#demoNicknameForm'),skip=dlg.querySelector('#demoAnonymous'),status=dlg.querySelector('#demoNicknameStatus');
  form.onsubmit=ev=>{
   ev.preventDefault();const nickname=safeNickname(form.elements.nickname.value);
   if(!nickname){status.hidden=false;status.textContent='请填昵称（不要填手机号或邮箱），或点匿名进入。';return}
   noteDemoNickname(nickname);dlg.close();return onEnter();
  };
  skip.onclick=()=>{dlg.close();return onEnter()};
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
 }
 async function offer(){
  const host=document.getElementById('visitPrivateEntry');if(!host)return;
  if(setupMode()){host.innerHTML=btn('绑定访问记录','visit-private');return}
  const saved=token();if(!/^[0-9a-f]{64}$/.test(saved))return;
  try{const permission=await V3Cloud.visitList(saved,0);
   if(host.isConnected&&permission?.status==='ok')host.innerHTML=btn('访问记录','visit-private');
  }catch{}
 }
 function token(){try{return localStorage.getItem(deviceKey)||''}catch{return ''}}
 function newDevice(){
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 }
 function framework(){
  return '<div class="row"><h2>访问记录</h2>'+btn('关闭','close')+'</div><div id="visitPrivateBody"><p class="meta">正在读取访问记录…</p></div>';
 }
 function open(){
  dlg.innerHTML=framework();if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
  const area=dlg.querySelector('#visitPrivateBody');
  show(area);
 }
 function hide(){
  const area=dlg.querySelector?.('#visitPrivateBody');
  if(area){area.textContent='';if(dlg.open)dlg.close();}
 }
 async function show(area){
  const saved=token();
  if(!/^[0-9a-f]{64}$/.test(saved)){if(setupMode())pairing(area);else area.textContent=interfaceLanguage.translate('此浏览器未绑定。');return}
  try{
   const response=await V3Cloud.visitList(saved);
   if(!area.isConnected||!dlg.open)return;
   if(response?.status!=='ok'||!Array.isArray(response.times)){if(setupMode())pairing(area);else area.textContent=interfaceLanguage.translate('此浏览器未绑定。');return}
   const times=response.times.filter(row=>typeof row?.opened_at==='string'&&beijingDateKey(row.opened_at)).map(row=>({time:beijingClock(row.opened_at).toISOString().slice(0,19).replace('T',' '),nickname:typeof row.nickname==='string'?row.nickname:''}));
   area.innerHTML='<p class="meta">仅此已绑定浏览器可见。显示近 30 天最近 200 条打开时间（北京时间）。</p>'+
    '<div class="actions"><button type="button" class="secondary" data-visit-refresh>刷新记录</button></div>'+
    (times.length?'<ol class="visit-times">'+times.map(row=>'<li><time>'+e(row.time)+'</time> <span'+(row.nickname?' translate="no"':'')+'>'+e(row.nickname||'匿名')+'</span></li>').join('')+'</ol>':'<p class="empty">暂无访问记录</p>');
   area.querySelector('[data-visit-refresh]').onclick=()=>{
    area.querySelector('[data-visit-refresh]').disabled=true;show(area);
   };
  }catch{
   if(!area.isConnected||!dlg.open)return;
   area.innerHTML='<p class="meta">暂时读不到访问记录，请关闭后重试。</p>';
  }
 }
 function pairing(area){
  area.innerHTML='<p class="meta">这台浏览器尚未绑定。请输入一次性绑定码，只在自己的手机上操作。</p>'+
   '<form id="visitBindForm"><label>一次性绑定码<input name="visitCode" type="password" minlength="24" maxlength="24" autocomplete="off" required></label>'+
   '<div class="actions"><button type="submit">绑定此浏览器</button></div><p class="meta" data-visit-bind-status role="status" aria-live="polite" hidden></p></form>';
  const form=area.querySelector('form'),submit=form.querySelector('button'),notice=form.querySelector('[data-visit-bind-status]');
  const report=message=>{notice.hidden=false;notice.textContent=message};
  form.onsubmit=async ev=>{
   ev.preventDefault();if(submit.disabled)return;
   const code=form.elements.visitCode.value.trim().toLowerCase();
   if(!/^[0-9a-f]{24}$/.test(code)){report('请输入完整的绑定码。');return}
   let device;
   try{
    device=token();
    if(!/^[0-9a-f]{64}$/.test(device))device=newDevice();
    localStorage.setItem(deviceKey,device);
    if(token()!==device)throw Error('storage unavailable');
   }catch{report('当前浏览器不能保存绑定信息，请用 Safari 或 Chrome 打开。');return}
   submit.disabled=true;
   try{
    const result=await V3Cloud.visitBind(code,device);
    if(!area.isConnected||!dlg.open)return;
    if(result?.status==='ok'){form.elements.visitCode.value='';try{history.replaceState(null,'',location.pathname+location.search)}catch{};offer();await show(area)}
    else report('绑定码无效、已使用或已过期。');
   }catch{if(area.isConnected&&dlg.open)report('暂时无法确认绑定。关闭后重新打开访问记录核对。')}
   finally{submit.disabled=false}
  };
 }
 return {start,open,hide,enterDemo,offer};
})();
