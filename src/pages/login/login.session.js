/* @shoe-part prefillShopSuppliers */
let prefillShopSuppliers=false;

/* @shoe-part matchInitialShop */
async function matchInitialShop(id){try{if(!id||!crypto.subtle)return false;const h=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(id))));return Array.from(h,x=>x.toString(16).padStart(2,"0")).join("")==="c3f71692819cee0053b647ffd8d54b7224b3bc6d254203d5663cd4bee51859ad"}catch(err){return false}}

/* @shoe-part blankData */
function blankData(){const x=empty();x.shops.push({id:SHOP,name:"我的档口",environment:"production"});if(prefillShopSuppliers)for(const name of initialShopSuppliers)party(x,"suppliers",name);return x}
/* @shoe-part passkeyFriendlyError */
function passkeyFriendlyError(err){if(err?.name==="NotAllowedError"||err?.name==="AbortError")return "通行密钥验证取消或未完成。也可以用密码登录。";if(err?.name==="InvalidStateError")return "这台设备可能已开通过通行密钥，请试试用它登录。";return err?.message||"暂时无法使用通行密钥。"}

/* @shoe-part showPasskeySetup */
function showPasskeySetup(visible){const b=document.getElementById("passkeySetup");if(!b)return;b.hidden=!(visible&&V3Cloud.canUsePasskeys());b.onclick=openPasskeySetup}

/* @shoe-part openPasskeySetup */
function openPasskeySetup(){if(saving||!V3Cloud.canUsePasskeys())return;dlg.innerHTML='<div class="row"><h2>开通通行密钥</h2>'+btn("关闭","close")+'</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。</p><button id="createPasskey" type="button">开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';const b=dlg.querySelector("#createPasskey"),status=dlg.querySelector("#passkeySetupStatus");b.onclick=async()=>{b.disabled=true;status.textContent="请在手机上确认…";try{await V3Cloud.enrollPasskey();if(!status.isConnected)return;status.textContent="已开通。下次可以用通行密钥登录。";b.hidden=true}catch(err){if(status.isConnected)status.textContent=passkeyFriendlyError(err)}finally{b.disabled=false}};dlg.open||dlg.showModal()}

/* @shoe-part loginDeadlineTimer */
let loginDeadlineTimer=0;

/* @shoe-part cancelLoginDeadlineTimer */
function cancelLoginDeadlineTimer(){clearTimeout(loginDeadlineTimer);const note=document.getElementById("loginDeadlineNote");if(note)note.hidden=true}

/* @shoe-part checkLoginDeadline */
function checkLoginDeadline(){cancelLoginDeadlineTimer();const deadline=V3Cloud.loginDeadline();if(!deadline)return;const remaining=deadline-Date.now();const note=document.getElementById("loginDeadlineNote");if(remaining<=0){if(saving||syncing){loginDeadlineTimer=setTimeout(checkLoginDeadline,250);return}V3Cloud.expireLogin();if(dlg.open)dlg.close();const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open)wheel.close();authGate();const status=document.getElementById("authMsg");if(status)status.textContent="本次登录已满 1 小时，请重新登录。";return}if(remaining<=120000&&note){note.hidden=false;note.textContent="登录即将到期，请先保存正在填写的单据。"}loginDeadlineTimer=setTimeout(checkLoginDeadline,Math.max(1,remaining>120000?remaining-120000:remaining))}

/* @shoe-part completeCloudSignIn */
async function completeCloudSignIn(user){checkLoginDeadline();prefillShopSuppliers=await matchInitialShop(user.id);const exists=await V3Cloud.status();if(exists===false)newShopGate();else unlockGate(exists);showPasskeySetup(true)}

/* @shoe-part developerRecovery */
async function developerRecovery(){
  const p=new URLSearchParams(location.hash.slice(1));
  let token=p.get("access_token")||"";
  history.replaceState(null,"",location.pathname);
  root.innerHTML='<section class="panel auth-panel"><h1>重置开发者登录密码</h1><p class="meta" id="recoveryMsg" role="status">正在核对邮件链接…</p><form id="recoveryForm" hidden><label>新密码<input name="nextPassword" required minlength="12" type="password" autocomplete="new-password"></label><label>再输一次<input name="repeatPassword" required minlength="12" type="password" autocomplete="new-password"></label><button type="submit">保存新密码</button></form><a href="./">返回登录</a></section>';
  const f=document.getElementById("recoveryForm"),msg=document.getElementById("recoveryMsg");
  if(!token){msg.textContent="邮件链接已失效，请重新申请。";return}
  let account;
  try{account=await V3Cloud.recoverAccount(token)}catch(_){msg.textContent="无法验证邮件链接，请重新申请。";return}
  msg.textContent="请设置至少 12 位的新登录密码。";
  f.hidden=false;
  const button=f.querySelector("button");
  f.onsubmit=async ev=>{ev.preventDefault();if(button.disabled)return;const pwd=f.elements.nextPassword.value;if(pwd.length<12||pwd!==f.elements.repeatPassword.value){msg.textContent="两次密码必须一致，且至少 12 位。";return}
  button.disabled=true;try{await V3Cloud.recoverPassword(token,account,pwd);token="";f.reset();f.hidden=true;msg.textContent="登录密码已重置。请返回登录。"}catch(_){msg.textContent="没能保存新密码，请稍后再试；如果链接已失效，请重新申请。"}finally{button.disabled=false}};
}

/* @shoe-part testOwnerToken */
let testOwnerToken="",testOwnerLoginLock=false;


/* @shoe-part exitTestOwner */
function exitTestOwner(){
 const token=testOwnerToken;testOwnerToken="";document.getElementById("testOwnerManage")?.remove();
 if(token)void fetch(testOwnerApiUrl+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:testOwnerApiKey,Authorization:"Bearer "+token}}).catch(()=>{});
}

/* @shoe-part enterTestOwner */
function mountTestOwnerManagementButton(){
 document.getElementById("testOwnerManage")?.remove();
 const button=document.createElement("button");
 button.type="button";button.className="secondary";button.id="testOwnerManage";button.textContent="管理";
 button.onclick=showTestOwnerManagement;document.getElementById("account").before(button);
}

async function enterTestOwner(email,password,note){
 if(testOwnerLoginLock)return;
 if(!email||!password){note.textContent="请输入店主邮箱和密码，或点免用户名密码登录。";return;}
 testOwnerLoginLock=true;note.textContent="正在验证店主账号…";
 try{
  const r=await fetch(testOwnerApiUrl+"/auth/v1/token?grant_type=password",{method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
  if(!r.ok)throw Error("店主账号或密码不正确。");
  const result=await r.json();if(!result.access_token)throw Error("未收到登录凭证。");
  testOwnerToken=result.access_token;
  await callTestWarehouseOwner("list");
  startWork("demo",await V3Demo.sync());
  mountTestOwnerManagementButton();
 }catch(err){if(!note.isConnected)return;exitTestOwner();note.textContent=err.message;}
 finally{testOwnerLoginLock=false;}
}

/* @shoe-end */
