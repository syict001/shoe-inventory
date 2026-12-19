/* @shoe-part demoWarehouseAccounts */
function makeDemoWarehouseAccountApi({url,key,request=fetch}){
 return async function demoWarehouseAccount(action,{username,password}={}){
  if(!["list","create","reset","disable","login"].includes(action))throw Error("不支持的测试账号操作。");
  const controller=appAbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const r=await request(url+"/rest/v1/rpc/inventory_v3_demo_warehouse_account",{
    method:"POST",cache:"no-store",signal:controller.signal,headers:{apikey:key,"Content-Type":"application/json"},
    body:JSON.stringify({p_action:action,p_username:username??null,p_password:password??null})
   });
   if(!r.ok)throw Error("测试账号服务暂时不可用，请稍后重试。");
   const result=await r.json();
   if(result?.error)throw Error(result.error);
   if(action==="list"&&Array.isArray(result?.accounts))return result.accounts;
   if(action==="login"&&result?.ok===false)throw Error("无法登录，请核对账号和密码。");
   if(result?.ok!==true)throw Error("操作未确认，请稍后重试。");
   return result;
  }finally{clearTimeout(timer);}
 };
}
const callDemoWarehouseAccount=makeDemoWarehouseAccountApi({url:testOwnerApiUrl,key:testOwnerApiKey});
/* @shoe-end */
