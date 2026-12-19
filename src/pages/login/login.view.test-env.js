/* @shoe-part authGate */
function authGate(){
 exitTestOwner();demoSandboxRole="";demoOwnerRevision=null;demoWarehouseSession=null;
 delete document.body.dataset.warehouse;warehouseSnapshot=null;warehouseGuest=true;void warehouseAuth.logout();
 cancelLoginDeadlineTimer();showPasskeySetup(false);V3Cloud.clear();V3Visit.hide();mode="gate";
 resetNavigation();d=null;nav.hidden=true;document.getElementById("account").hidden=true;
 document.getElementById("cloudStatus").textContent="";V3Demo.clear();
 const entry=new URL(location.href).searchParams.get("entry");
 if(entry==="warehouse"){warehouseLogin();return;}
 if(entry==="owner"){testOwnerGate();return;}
 root.innerHTML='<section class="panel auth-panel"><h1>百玲鞋业进销存 · 测试版</h1><form id="roleDemoLogin" autocomplete="off"><label>用户名<input name="username" type="text" maxlength="40" autocapitalize="none" spellcheck="false" autocomplete="off"></label><label>密码<input name="password" type="password" maxlength="64" autocomplete="new-password"></label><div class="actions"><button type="submit" id="guestEnter" value="owner">店主登录</button><button type="submit" class="secondary" id="warehouseEnter" value="warehouse">库房登录</button></div><p class="meta" id="guestStatus" role="status"></p></form><p class="meta">可以不填用户名和密码。免登录是本机演示，请勿输入正式密码或真实客户资料。</p></section>';
 mountLoginIssueLink();
 const form=document.getElementById("roleDemoLogin"),status=document.getElementById("guestStatus"),buttons=[...form.querySelectorAll("button")];
 async function enterOwner(){
  buttons.forEach(x=>{x.disabled=true;});
  status.textContent=interfaceLanguage.translate("正在打开测试账套…");
  try{await openLocalTestOwner();}
  catch(err){status.textContent=interfaceLanguage.translate(err.message||"测试版暂时打不开，请重试");}
  finally{buttons.forEach(x=>{x.disabled=false;});}
 }
 form.onsubmit=ev=>{
  ev.preventDefault();
  const role=ev.submitter?.value==="warehouse"?"warehouse":"owner";
  const username=form.elements.username.value.trim(),password=form.elements.password.value;
  if(role==="owner"&&(username||password)){form.elements.password.value="";void enterTestOwner(username,password,status);return;}
  form.reset();
  if(role==="warehouse"){const where=new URL(location.href);where.searchParams.set("entry","warehouse");history.replaceState(history.state,"",where.href);warehouseLogin();return;}
  void enterOwner();
 };

}

/* @shoe-end */
