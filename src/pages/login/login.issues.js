/* @shoe-part testIssueList */
const testIssueItems=[
 ["freight-reconciliation","发货运费怎么对账？","现在只记在发货单，不自动进对账。待确认：店铺承担的运费是否单列为支出；客户自己承担的运费不扣店铺利润。"],
 ["carton-reconciliation","要不要按箱对账？","已经可以按箱查库存。待确认：是否还需要在采购单按箱核对双数、单价和小计；付款目前仍按整张采购单记。"]
];
async function testIssueRequest(action,body={}){
 const response=await fetch(testOwnerApiUrl+"/rest/v1/rpc/inventory_v3_test_issue_"+action,{
  method:"POST",cache:"no-store",headers:{apikey:testOwnerApiKey,"Content-Type":"application/json"},body:JSON.stringify(body)
 });
 if(!response.ok)throw Error("暂时无法连接，请稍后重试。");
 return response.json();
}
function showTestIssueList(){
 dlg.innerHTML='<div class="row"><h2>问题一览</h2>'+btn("关闭","close")+'</div>'+
 '<p class="meta">答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>'+
 testIssueItems.map(([id,title,body])=>'<section class="panel"><h3>'+e(title)+'</h3><p>'+e(body)+'</p>'+
 '<div class="meta" data-issue-replies="'+id+'">正在读取答复…</div><form data-test-issue="'+id+'">'+
 '<label>你的答复<textarea name="answer" rows="3" maxlength="800" required></textarea></label>'+
 '<button type="submit">提交答复</button><p class="meta" role="status"></p></form></section>').join("");
 const close=dlg.querySelector('[data-action="close"]');close.onclick=evt=>{evt.stopPropagation();dlg.close();};
 dlg.open||dlg.showModal();dlg.scrollTop=0;
 const lists=[...dlg.querySelectorAll("[data-issue-replies]")];
 async function refresh(){
  try{
   const replies=await testIssueRequest("replies");
   for(const list of lists){
    if(!list.isConnected)continue;
    const rows=replies.filter(x=>x.issue===list.dataset.issueReplies);
    list.innerHTML=rows.length?'<ul>'+rows.map(x=>'<li style="white-space:pre-wrap;overflow-wrap:anywhere">'+e(x.answer)+' <small>'+e(dt(x.time))+'</small></li>').join("")+'</ul>':"还没有答复。";
   }
  }catch(err){for(const list of lists)if(list.isConnected)list.textContent="暂时无法读取答复。";}
 }
 for(const form of dlg.querySelectorAll("[data-test-issue]")){
  const answer=form.elements.answer,button=form.querySelector("button"),status=form.querySelector("[role=status]");
  form.onsubmit=async event=>{
   event.preventDefault();const text=answer.value.trim();
   if(!text){status.textContent="请先填写答复。";return;}
   button.disabled=true;status.textContent="正在保存…";
   try{
    const saved=await testIssueRequest("reply",{p_issue:form.dataset.testIssue,p_answer:text});
    if(saved.status!=="saved")throw Error(saved.status==="rate"?"提交太频繁，请稍后再试。":"请填写 1–800 字的答复。");
    answer.value="";status.textContent="答复已保存。";await refresh();
   }catch(err){status.textContent=err.message;}
   finally{button.disabled=false;}
  };
 }
 void refresh();
}
function mountLoginIssueLink(){
 const panel=root.querySelector(".auth-panel");
 if(!panel||panel.querySelector("#testLoginIssues"))return;
 const p=document.createElement("p"),link=document.createElement("a");
 link.id="testLoginIssues";link.href="#test-issues";link.textContent="问题一览";
 link.onclick=evt=>{evt.preventDefault();showTestIssueList();};p.append(link);panel.append(p);
}
/* @shoe-end */
