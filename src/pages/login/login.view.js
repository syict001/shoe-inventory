/* @shoe-part authGate */
function authGate(){cancelLoginDeadlineTimer();showPasskeySetup(false);prefillShopSuppliers=false;V3Visit.hide(),mode="gate",resetNavigation(),d=null,nav.hidden=!0,document.getElementById("account").hidden=!0,document.getElementById("cloudStatus").textContent="",V3Demo.clear(),root.innerHTML='<section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><form id="loginForm"><label>邮箱<input name="email" type="email" required autocomplete="username"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="register">注册账号</button><button type="button" class="secondary" id="passkeyLogin" hidden>通行密钥登录</button></div></form><p class="meta" id="authMsg" role="status"></p></section>';const f=document.getElementById("loginForm"),msg=document.getElementById("authMsg"),busy=async fn=>{f.querySelectorAll("button,input").forEach(x=>x.disabled=!0);msg.textContent="正在连接…";try{await fn()}catch(e2){msg.textContent=e2.message}finally{f.querySelectorAll("button,input").forEach(x=>x.disabled=!1)}};f.onsubmit=ev=>{ev.preventDefault(),busy(async()=>{await completeCloudSignIn(await V3Cloud.signIn(f.elements.email.value.trim(),f.elements.password.value))})},document.getElementById("passkeyLogin").hidden=!V3Cloud.canUsePasskeys(),document.getElementById("passkeyLogin").onclick=()=>busy(async()=>{try{await completeCloudSignIn(await V3Cloud.passkeySignIn())}catch(err){throw Error(passkeyFriendlyError(err))}}),document.getElementById("register").onclick=()=>registerGate(f.elements.email.value)}
/* @shoe-part registerGate */
function registerGate(email){root.innerHTML='<section class="panel auth-panel"><h1>注册账号</h1><form id="signupForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="'+e(email)+'"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';const f=document.getElementById("signupForm"),msg=document.getElementById("signupMsg"),back=document.getElementById("backLogin");back.onclick=authGate,f.onsubmit=async ev=>{if(ev.preventDefault(),f.elements.password.value!==f.elements.confirmPassword.value){msg.textContent="两次密码不一致";return}ev.submitter.disabled=!0,back.disabled=!0;try{await V3Cloud.signUp(f.elements.email.value.trim(),f.elements.password.value),msg.textContent="已提交注册，请查收验证邮件。验证后返回 V3 登录。"}catch(e2){msg.textContent=e2.message}finally{ev.submitter.disabled=!1,back.disabled=!1}}}
/* @shoe-part passwordFormMarkup */
function passwordFormMarkup(){return '<form class="change-login-form"><label>当前登录密码<input name="oldPassword" type="password" required autocomplete="current-password"></label><label>新登录密码<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"></label><label>再次输入新登录密码<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">更改登录密码</button></form>'}

/* @shoe-part bindPasswordForm */
function bindPasswordForm(form){const status=form.querySelector("[role=status]");form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;const current=form.elements.oldPassword.value,next=form.elements.newPassword.value;
if(next.length<12){status.textContent="新登录密码至少 12 位。";return}
if(next!==form.elements.confirmPassword.value){status.textContent="两次输入的新登录密码不一致。";return}
if(next===current){status.textContent="新旧登录密码不能相同。";return}
const submit=form.querySelector('button[type=submit]');submit.disabled=true;lockUI(true);
try{await V3Cloud.changeLoginPassword(current,next);form.reset();status.textContent="登录密码已更改。"}catch(err){status.textContent=err.message||"修改未确认，请重试。"}finally{submit.disabled=false;lockUI(false)}}}

/* @shoe-part newShopGate */
function newShopGate(){mode="gate";resetNavigation();root.innerHTML='<section class="panel auth-panel"><h1>更改登录密码</h1>'+passwordFormMarkup()+'<div class="actions"><button class="secondary" type="button" id="continueNewShop">进入系统</button><button class="secondary" type="button" id="exitNewShop">退出</button><span id="visitPrivateEntry"></span></div></section>';
bindPasswordForm(root.querySelector(".change-login-form"));document.getElementById("continueNewShop").onclick=()=>{if(!saving)startWork("preview",blankData())};document.getElementById("exitNewShop").onclick=async()=>{if(saving)return;try{await V3Cloud.logout()}catch(err){}authGate()};V3Visit.offer()}

/* @shoe-part openPasswordChange */
function openPasswordChange(){if(saving||!["preview","cloud"].includes(mode))return;dlg.innerHTML='<div class="row"><h2>更改登录密码</h2>'+btn("关闭","close")+'</div>'+passwordFormMarkup();bindPasswordForm(dlg.querySelector(".change-login-form"));dlg.open||dlg.showModal()}

/* @shoe-part openEnableCloud */
function openEnableCloud(){if(saving||mode!=="preview")return;dlg.innerHTML='<div class="row"><h2>启用云端保存</h2>'+btn("关闭","close")+'</div><p class="meta">正式账套不会带入这次试用的客户、库存或订单。加密密码请妥善保存，忘记后无法解密账套。</p><form id="enableCloudForm"><label>数据加密密码<input name="key1" type="password" minlength="12" required autocomplete="new-password"></label><label>确认数据加密密码<input name="key2" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">启用云端保存</button></form>';const form=dlg.querySelector("form"),msg=form.querySelector("[role=status]");
form.onsubmit=async ev=>{ev.preventDefault();if(saving)return;if(form.elements.key1.value.length<12||form.elements.key1.value!==form.elements.key2.value){msg.textContent="加密密码至少 12 位，且两次输入须一致。";return}lockUI(true);try{if(await V3Cloud.status()!==false)throw Error("此账号已有云端账套，请退出后重新登录解锁。");const data=await V3Cloud.unlock(form.elements.key1.value,form.elements.key2.value,blankData());form.reset();dlg.close();startWork("cloud",data)}catch(err){msg.textContent=err.message||"尚未启用云端保存。"}finally{lockUI(false)}};
dlg.open||dlg.showModal()}

/* @shoe-part unlockGate */
function unlockGate(exists){if(exists==="legacy"){root.innerHTML='<section class="panel auth-panel"><h1>检测到旧版云端资料</h1><p class="notice">旧版数据加密格式及业务结构不同，暂未迁移。为防止旧数据被误认为丢失，系统不会自动创建空白资料。</p><p><a href="https://syict001.github.io/shoe-inventory/">返回旧版查看资料</a></p><button id="legacyBack" class="secondary">返回登录</button><button class="secondary" id="legacyNew">另建 V3 空白账套</button><span id="visitPrivateEntry"></span></section>';document.getElementById("legacyBack").onclick=()=>{V3Cloud.clear();authGate()};document.getElementById("legacyNew").onclick=()=>{if(appConfirm("确认另建空白 V3 账套？旧版数据不会被删除，也不会自动导入。"))unlockGate(false)};V3Visit.offer();return}root.innerHTML='<section class="panel auth-panel"><h1>解锁云端资料</h1><p class="meta">'+(exists?"请输入之前设置的加密密码。":"首次使用新版，请设置独立数据加密密码，忘记后无法恢复。")+'</p><form id="unlockForm"><label>数据加密密码<input name="pass" type="password" minlength="12" '+(exists?"required":"")+' autocomplete="off"></label>'+(exists?"":'<label>确认数据加密密码<input name="confirmPass" type="password" minlength="12" autocomplete="off"></label>')+'<button type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';const f=document.getElementById("unlockForm"),msg=document.getElementById("unlockMsg");f.onsubmit=async ev=>{var _a,_b;ev.preventDefault();if(!exists&&!f.elements.pass.value&&!f.elements.confirmPass.value){startWork("preview",blankData());return}const b=ev.submitter;b.disabled=!0,document.getElementById("backAuth").disabled=!0,msg.textContent="正在读取并解密…";try{const data=await V3Cloud.unlock(f.elements.pass.value,((_a=f.elements.confirmPass)==null?void 0:_a.value)||"",blankData());startWork("cloud",data)}catch(e2){msg.textContent=e2.message}finally{b.disabled=!1,(_b=document.getElementById("backAuth"))==null||_b.removeAttribute("disabled")}},document.getElementById("backAuth").onclick=()=>{V3Cloud.clear(),authGate()},V3Visit.offer()}
/* @shoe-part warehouseLogin */
function warehouseLogin(){
 root.innerHTML='<section class="panel auth-panel"><h1>库房登录</h1><form id="warehouseLogin"><label>用户名<input name="username" maxlength="32" autocomplete="username" autocapitalize="none"></label><label>密码<input name="password" type="password" maxlength="72" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="warehouseGuestLogin">免用户名密码登录</button></div><p class="meta" role="status"></p></form></section>';
 mountLoginIssueLink();
 const f=root.querySelector("form"),note=f.querySelector("[role=status]"),buttons=[...f.querySelectorAll("button")];
 async function open(guest){
  if(buttons.some(x=>x.disabled))return;
  buttons.forEach(x=>x.disabled=true);note.textContent="正在登录…";
  try{
   const username=f.elements.username.value.trim().toLowerCase(),password=f.elements.password.value;
   demoSandboxRole="";demoWarehouseSession=null;
   if(guest){await warehouseAuth.logout();demoSandboxRole="warehouse";}
   else if(username.startsWith("demo-")&&readDemoAccounts().some(a=>a.username===username)){
    await loginDemoWarehouse(username,password);demoSandboxRole="warehouse";
   }else await warehouseAuth.login(username,password);
   warehouseGuest=false;f.reset();
   await startWarehouse(note);
  }catch(err){note.textContent=err.message;}
  finally{buttons.forEach(x=>x.disabled=false);}
 }
 f.onsubmit=ev=>{ev.preventDefault();void open(false);};
 f.querySelector("#warehouseGuestLogin").onclick=()=>void open(true);
}


/* @shoe-part testOwnerGate */
function testOwnerGate(){
 root.innerHTML='<section class="panel auth-panel"><h1>测试版 · 店主登录</h1><form><label>店主邮箱<input name="ownerEmail" type="email" autocomplete="username"></label><label>密码<input name="ownerPassword" type="password" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="testOwnerGuest">免用户名密码登录</button></div><p class="meta" role="status"></p></form></section>';
 mountLoginIssueLink();
 const form=root.querySelector("form"),note=form.querySelector("[role=status]");
 form.onsubmit=ev=>{ev.preventDefault();if(!testOwnerLoginLock)void enterTestOwner(form.elements.ownerEmail.value.trim(),form.elements.ownerPassword.value,note);};
 form.querySelector("#testOwnerGuest").onclick=async()=>{
  if(testOwnerLoginLock)return;testOwnerLoginLock=true;form.reset();note.textContent="正在打开测试账套…";
  try{await openLocalTestOwner();}catch(err){demoSandboxRole="";note.textContent=err.message;}finally{testOwnerLoginLock=false;}
 };
}

/* @shoe-end */
