/* @shoe-part mountWarehouseAccounts */
function mountWarehouseAccounts(root,{call,demo=false,confirmDisable=globalThis.confirm?.bind(globalThis)}){
 const doc=root.ownerDocument;
 let busy=false, editing=null, rows=[];
 const node=(tag,label)=>{const x=doc.createElement(tag);if(label!==undefined)x.textContent=label;return x;};
 const button=(label)=>{const x=node("button",label);x.type="button";return x;};
 const section=node("section"),title=node("h2","库房账号管理"),status=node("p",""),list=node("ul"),form=node("form");
 status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 status.style.marginTop="8px";status.style.minHeight="1.4em";form.noValidate=true;
 const username=node("input"),password=node("input");
 username.name="username";username.autocomplete="off";username.maxLength=32;username.autocapitalize="none";username.spellcheck=false;username.required=true;
 password.name="password";password.type="password";password.autocomplete="new-password";password.required=true;
 const nameLabel=node("label","用户名"),passLabel=node("label","密码（至少 12 个字符）");
 nameLabel.append(username);passLabel.append(password);
 const save=button("新建账号");save.type="submit";
 const cancel=button("取消重置");cancel.hidden=true;
 const refresh=button("刷新账号列表");
 const hint=node("p",demo?"测试用户名用 3–27 个字符，保存时加上 demo.；到库房测试页用显示的完整用户名登录。请勿使用正式密码。":"用户名用 3–32 个英文字母、数字、点、下划线或短横线；第一位须是字母或数字。密码至少 12 个字符。");
 hint.className="meta";
 form.append(nameLabel,passLabel,save,cancel,status);
 section.append(title,hint,form,refresh,list);root.replaceChildren(section);
 function lock(flag){busy=flag;for(const b of section.querySelectorAll("button,input"))b.disabled=flag||(b===username&&editing!==null);}
 function edit(name){
  editing=name;username.value=name??"";username.disabled=busy||!!name;password.value="";
  save.textContent=name?"保存新密码":"新建账号";cancel.hidden=!name;
 }
 function show(data){
  if(!Array.isArray(data))throw Error("账号列表暂时无法读取。");
  rows=data.filter(a=>typeof a.username==="string"&&["active","resetting","disabled"].includes(a.state));
  list.replaceChildren();
  if(rows.length===0)list.append(node("li","还没有库房账号。"));
  for(const a of rows){
   const row=node("li"),state={active:"启用",resetting:"重置未完成",disabled:"已停用"}[a.state];
   row.append(node("span",a.username+" · "+state));
   if(a.state==="active"){const reset=button("重置密码");reset.onclick=()=>{edit(a.username);password.focus();};row.append(reset);}
   if(a.state!=="disabled"){
    const disable=button("停用");
    disable.onclick=()=>{if(!busy&&confirmDisable?.("停用后，"+a.username+" 将不能继续使用库房账号。确定停用？"))
     void job(async()=>{await call("disable",{username:a.username});if(editing===a.username)edit(null);await load();},"账号已停用。");};
    row.append(disable);
   }
   list.append(row);
  }
 }
 async function load(){show(await call("list"));}
 async function job(run,done="",working="正在读取账号列表…"){
  if(busy)return;
  lock(true);status.textContent=working;
  try{const result=await run();status.textContent=typeof result==="string"?result:done;}
  catch(e){status.textContent=e?.message||"操作暂时无法确认。";}
  finally{lock(false);}
 }
 refresh.onclick=()=>void job(load);
 cancel.onclick=()=>edit(null);
 form.onsubmit=e=>{
  e.preventDefault();
  if(busy)return;
  const raw=(editing??username.value).trim().toLowerCase(),name=demo&&raw&&!raw.startsWith("demo.")?"demo."+raw:raw,secret=password.value,operation=editing?"reset":"create";
  if(!(demo?/^(?:demo\.)[a-z0-9][a-z0-9._-]{2,26}$/:/^[a-z0-9][a-z0-9._-]{2,31}$/).test(name)){username.focus();status.textContent=demo?"测试用户名须为 3–27 个字符，使用字母、数字、点、下划线或短横线。":"用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。";return;}
  if(secret.length<12||new TextEncoder().encode(secret).length>72||secret.trim()!==secret){password.focus();status.textContent="密码至少 12 个字符，且首尾不能有空格。";return;}
  if(operation==="create"&&rows.some(a=>a.username===name&&(!demo||a.state!=="disabled"))){username.focus();status.textContent="这个用户名已存在，请换一个。";return;}
  const resultText=operation==="create"?"已创建库房账号："+name+"。":"密码已重置，请用新密码登录。";
  void job(async()=>{
   await call(operation,{username:name,password:secret});edit(null);
   try{await load();}catch{return resultText+"账号列表暂未刷新，可以点「刷新账号列表」。";}
  },resultText,operation==="create"?"正在创建库房账号…":"正在重置密码…");
 };
 return {ready:job(load)};
}


/* @shoe-part showTestOwnerManagement */
function showTestOwnerManagement(){
 if(mode!=="demo")return;
 dlg.innerHTML='<div class="row"><h2>管理</h2>'+btn("关闭","close")+'</div><div class="actions">'+btn("客户管理","customers")+btn("供货商管理","suppliers")+'<button type="button" id="testOwnerUserAdmin">用户管理</button></div><div id="testOwnerUserContent"></div>';
 const admin=dlg.querySelector("#testOwnerUserAdmin");
 if(admin)admin.onclick=()=>mountWarehouseAccounts(dlg.querySelector("#testOwnerUserContent"),{call:testOwnerToken?callTestWarehouseOwner:callDemoWarehouseAccount,demo:!testOwnerToken});
 dlg.open||dlg.showModal();
}

/* @shoe-end */
