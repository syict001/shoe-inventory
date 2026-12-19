
export function makeWarehouseAuth({url,key,request=fetch}){
 let token="";
 async function post(path,body,bearer=""){
  const response=await request(url+path,{method:"POST",headers:{apikey:key,
   "Content-Type":"application/json",...(bearer?{Authorization:"Bearer "+bearer}:{})},body:JSON.stringify(body),cache:"no-store"});
  if(!response.ok)throw Object.assign(new Error("库房请求未通过"),{status:response.status});
  return response.status===204?null:response.json();
 }
 async function login(username,password){
  const name=username.trim().toLowerCase();
  if(!name||!password)throw Error("请输入用户名和密码。");
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name))throw Error("用户名或密码不正确。");
  token="";
  let bearer="";
  try{
   const session=await post("/auth/v1/token?grant_type=password",{email:"warehouse-test."+name+"@accounts.invalid",password});
   bearer=session?.access_token;
   if(!bearer||await post("/rest/v1/rpc/inventory_v3_warehouse_test_session",{},bearer)!==true)throw Error("denied");
  }catch(e){
   if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
   throw Error(e.status===429?"尝试次数太多，请稍后重试。":"无法登录，请核对账号和密码。");
  }
  token=bearer;
 }
 async function logout(){
  const bearer=token;token="";
  if(bearer)await post("/auth/v1/logout?scope=local",{},bearer).catch(()=>{});
 }
 async function rpc(name,args,guest=false){
  if(!["read","ship"].includes(name))throw Error("不支持的库房操作。");
  if(guest)return post("/rest/v1/rpc/inventory_v3_guest_warehouse_"+name,args);
  if(!token)throw Error("请重新登录。");
  try{return await post("/rest/v1/rpc/inventory_v3_warehouse_test_"+name,args,token);}
  catch(error){if([401,403].includes(error.status)){await logout();throw Error("库房账号已退出，请重新登录。");}throw error;}
 }
 return {login,logout,rpc};
}
