
const allowedOrigin = "https://syict001.github.io";
const accountEmail = username => "warehouse-test."+username+"@accounts.invalid";
export function makeHandler({api, serviceKey, fetcher=fetch}) {
 const headers={"Access-Control-Allow-Origin":allowedOrigin,
   "Access-Control-Allow-Methods":"POST, OPTIONS",
   "Access-Control-Allow-Headers":"authorization, content-type, apikey",
   "Content-Type":"application/json","Cache-Control":"no-store"};
 const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
 async function call(path, method, token, body) {
  const response=await fetcher(api+path,{method,headers:{apikey:serviceKey,
   Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok)throw new Error("request_failed");
  return response.json();
 }
 const service = (path, method, body) => call(path,method,serviceKey,body);
 const rpc = (owner,action,args={})=>service("/rest/v1/rpc/inventory_v3_warehouse_test_account","POST",
  {p_owner:owner,p_action:action,...args});
 return async req=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return reply(405,{error:"unsupported_method"});
  if(!api||!serviceKey)return reply(503,{error:"unavailable"});
  const access=req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/)?.[1];
  if(!access||access===serviceKey)return reply(401,{error:"sign_in_required"});
  let actor;
  try{actor=await call("/auth/v1/user","GET",access);}catch{return reply(401,{error:"sign_in_required"});}
  if(!actor?.id||actor.is_anonymous===true)return reply(401,{error:"sign_in_required"});
  let body;
  try{const raw=await req.text();if(raw.length>4096)return reply(413,{error:"invalid_request"});body=JSON.parse(raw);}catch{return reply(400,{error:"invalid_request"});}
  const op=body?.action,name=typeof body?.username==="string"?body.username.trim().toLowerCase():"",password=body?.password;
  if(!["list","create","reset","disable"].includes(op))return reply(400,{error:"invalid_request"});
  if(op!=="list"&&!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name))return reply(400,{error:"invalid_username"});
  if((op==="create"||op==="reset")&&(typeof password!=="string"||password.length<12||
    new TextEncoder().encode(password).length>72||password.trim()!==password))return reply(400,{error:"invalid_password"});
  let listed;
  try{listed=await rpc(actor.id,"list");}catch{return reply(403,{error:"test_owner_required"});}
  const args={p_username:name};
  try {
   if(op==="list")return reply(200,listed);
   if(op==="disable")return reply(200,await rpc(actor.id,"disable",args));
   if(op==="reset"){
    const lock=await rpc(actor.id,"begin_reset",args);
    await service("/auth/v1/admin/users/"+encodeURIComponent(lock.actor),"PUT",{password});
    return reply(200,await rpc(actor.id,"finish_reset",{...args,p_reset:lock.reset}));
   }
   const user=await service("/auth/v1/admin/users","POST",{email:accountEmail(name),password,email_confirm:true,
    app_metadata:{inventory_env:"warehouse_test"}});
   return reply(201,await rpc(actor.id,"create",{...args,p_actor:user.id}));
  } catch {
   // Account creation does not give data access until membership commits.
   // A failed password reset leaves that account blocked, not silently re-enabled.
   return reply(409,{error:"operation_not_completed"});
  }
 };
}

if(typeof Deno!=="undefined"&&import.meta.main){
 Deno.serve(makeHandler({api:Deno.env.get("SUPABASE_URL"),serviceKey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}));
}
