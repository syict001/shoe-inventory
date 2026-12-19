/* @shoe-part mountWarehouseAccounts */
function mountWarehouseAccounts(root,{call,confirmDisable=globalThis.confirm?.bind(globalThis)}){
 const doc=root.ownerDocument;
 let busy=false, editing=null, rows=[];
 const node=(tag,label)=>{const x=doc.createElement(tag);if(label!==undefined)x.textContent=label;return x;};
 const button=(label)=>{const x=node("button",label);x.type="button";return x;};
 const section=node("section"),title=node("h2","库房账号管理"),status=node("p",""),list=node("ul"),form=node("form");
 status.setAttribute("role","status");
 const username=node("input"),password=node("input");
 username.name="username";username.autocomplete="off";username.maxLength=32;username.required=true;
 password.name="password";password.type="password";password.autocomplete="new-password";password.required=true;
 const nameLabel=node("label","用户名"),passLabel=node("label","密码（至少 12 个字符）");
 nameLabel.append(username);passLabel.append(password);
 const save=button("新建账号");save.type="submit";
 const cancel=button("取消重置");cancel.hidden=true;
 const refresh=button("刷新账号列表");
 form.append(nameLabel,passLabel,save,cancel);
 section.append(title,form,refresh,status,list);root.replaceChildren(section);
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
 async function job(run,done=""){
  if(busy)return;
  lock(true);status.textContent="处理中…";
  try{await run();status.textContent=done;}
  catch(e){status.textContent=e?.message||"操作暂时无法确认。";}
  finally{lock(false);}
 }
 refresh.onclick=()=>void job(load);
 cancel.onclick=()=>edit(null);
 form.onsubmit=e=>{
  e.preventDefault();
  if(busy)return;
  const name=(editing??username.value).trim().toLowerCase(),secret=password.value,operation=editing?"reset":"create";
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)){status.textContent="用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。";return;}
  if(secret.length<12||new TextEncoder().encode(secret).length>72||secret.trim()!==secret){status.textContent="密码至少 12 个字符，且首尾不能有空格。";return;}
  password.value="";
  void job(async()=>{await call(operation,{username:name,password:secret});edit(null);await load();},operation==="create"?"库房账号已创建。":"密码已重置，请用新密码登录。");
 };
 return {ready:job(load)};
}


/* @shoe-part showTestOwnerManagement */
function showTestOwnerManagement(){
 if(!hasTestOwnerTools())return;
 dlg.innerHTML='<div class="row"><h2>管理</h2>'+btn("关闭","close")+'</div><div class="actions">'+btn("客户管理","customers")+btn("供货商管理","suppliers")+'<button type="button" id="testOwnerUserAdmin">用户管理</button><button type="button" id="testOwnerIssueAdmin">问题一览</button></div><div id="testOwnerUserContent"></div>';
 dlg.querySelector("#testOwnerIssueAdmin").onclick=()=>showTestIssueList();
 dlg.querySelector("#testOwnerUserAdmin").onclick=()=>{
  const content=dlg.querySelector("#testOwnerUserContent"),local=demoSandboxRole==="owner";
  mountWarehouseAccounts(content,{call:local?callDemoWarehouseOwner:callTestWarehouseOwner});
  if(local){
   const hint=document.createElement("p");hint.className="meta";
   hint.textContent="仅在本浏览器练习，不会创建真实账号。练习用户名请用 demo- 开头，也不要使用真实密码。";
   content.prepend(hint);
  }
 };
 dlg.open||dlg.showModal();
}

/* @shoe-end */
