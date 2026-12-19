
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
import {makeHandler} from "./admin-edge.mjs";
import {makeWarehouseAuth} from "./auth-client.mjs";

const svc="fixture-server-key",authid="10000000-0000-4000-8000-000000000002",
 owner1="10000000-0000-4000-8000-000000000001",
 owner2="10000000-0000-4000-8000-000000000003",
 sid="10000000-0000-4000-8000-000000000004";
let calls=[];
const res=(x,status=200)=>Response.json(x,{status});
const handler=makeHandler({api:"https://fixture.invalid",serviceKey:svc,fetcher:async(u,o)=>{
 const path=new URL(u).pathname, token=o.headers.Authorization;
 const args=o.body?JSON.parse(o.body):null;calls.push({path,method:o.method,token,args});
 if(path==="/auth/v1/user")return token==="Bearer shop"?res({id:owner1,is_anonymous:false}):token==="Bearer outsider"?res({id:owner2}):res({},401);
 if(path.endsWith("_account"))return args.p_owner!==owner1?res({},403):
  res(args.p_action==="list"?[]:{username:"fixture01",state:"active"});
 if(path==="/auth/v1/admin/users")return res({id:authid},201);
 throw Error("unexpected route");
}});
const call=(token,body)=>handler(new Request("https://fixture.invalid",{method:"POST",headers:{Authorization:"Bearer "+token},body:JSON.stringify(body)}));
const request={action:"create",username:"fixture01",password:"fixture-pass-123",owner:owner1};
assert.equal((await call("unknown",request)).status,401);
assert.equal((await call("outsider",request)).status,403);
assert.equal(calls.filter(c=>c.path.includes("/admin/")).length,0);
assert.equal((await call("shop",request)).status,201);
const adminCall=calls.find(c=>c.path.includes("/admin/"));
assert.equal(adminCall.token,"Bearer "+svc);
assert.equal(adminCall.args.app_metadata.inventory_env,"warehouse_test");
assert.equal(calls.at(-1).args.p_actor,authid);

calls=[];
let accepted=true;
const client=makeWarehouseAuth({url:"https://fixture.invalid",key:"fixture-public",request:async(u,o)=>{
 const p=new URL(u).pathname;calls.push({p,h:o.headers});
 if(p==="/auth/v1/token"){const data=JSON.parse(o.body);return data.password==="fixture-pass-123"?res({access_token:"access"}):res({},400);}
 if(p.endsWith("_session"))return res(accepted);
 if(p.endsWith("_read"))return res({stock:[]});
 if(p==="/auth/v1/logout")return new Response(null,{status:204});
 throw Error("unexpected path");
}});
await assert.rejects(()=>client.login("",""),/请输入/);
assert.equal(calls.length,0);
await assert.rejects(()=>client.login("fixture01","bad"),/无法登录/);
await assert.rejects(()=>client.rpc("read",{}),/重新登录/);
await client.rpc("read",{},true);
assert.equal(calls.at(-1).p.endsWith("guest_warehouse_read"),true);
await client.login("fixture01","fixture-pass-123");
await client.rpc("read",{});
assert.equal(calls.at(-1).p.endsWith("warehouse_test_read"),true);
assert.equal(calls.at(-1).h.Authorization,"Bearer access");
await client.logout();
accepted=false;
await assert.rejects(()=>client.login("fixture01","fixture-pass-123"),/无法登录/);

const db=new PGlite();
await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth;
 create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 create function auth.uid() returns uuid language sql stable as
 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
 create function auth.jwt() returns jsonb language sql stable as
 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
 create function public.inventory_v3_guest_warehouse_read() returns jsonb language sql as 'select ''{"stock":[]}''::jsonb';
 create function public.inventory_v3_guest_warehouse_ship(text,integer) returns jsonb language sql as 'select ''{"done":true}''::jsonb';
`);
await db.exec(await readFile(new URL("./test-auth.sql",import.meta.url),"utf8"));
const q=async(s,a=[]) => (await db.query(s,a)).rows;
await q("insert into auth.users values($1,null,null),($2,'warehouse-test.fixture01@accounts.invalid',$3),($4,null,null)",
 [owner1,authid,JSON.stringify({inventory_env:"warehouse_test"}),owner2]);
await q("insert into warehouse_test_auth.owners values($1),($2)",[owner1,owner2]);
const as=async(role,user,session,f)=>{
 await db.exec("set role "+role);
 await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
 [user||"",JSON.stringify({session_id:session,app_metadata:{inventory_env:"warehouse_test"}})]);
 try{return await f();}finally{await db.exec("reset role");}
};
const manage=(owner,op,extra=[])=>q("select public.inventory_v3_warehouse_test_account($1,$2,$3,$4,$5) as data",
 [owner,op,"fixture01",extra[0]||null,extra[1]||null]);
const read=()=>q("select public.inventory_v3_warehouse_test_read() as data");
const ship=()=>q("select public.inventory_v3_warehouse_test_ship('a',0) as data");
await as("anon",null,null,()=>assert.rejects(read,{code:"42501"}));
await as("authenticated",owner1,null,()=>assert.rejects(()=>manage(owner1,"create",[authid]),{code:"42501"}));
await as("service_role",null,null,()=>manage(owner1,"create",[authid]));
await as("service_role",null,null,()=>assert.rejects(()=>manage(owner2,"disable"),{code:"42501"}));
await q("insert into auth.sessions values($1,$2,clock_timestamp())",[sid,authid]);
await as("authenticated",authid,sid,async()=>{assert.deepEqual(await read(),[{data:{stock:[]}}]);assert.deepEqual(await ship(),[{data:{done:true}}]);});
const lock=(await as("service_role",null,null,()=>manage(owner1,"begin_reset")))[0].data;
await as("authenticated",authid,sid,()=>assert.rejects(read,{code:"42501"}));
await as("service_role",null,null,()=>manage(owner1,"finish_reset",[null,lock.reset]));
await as("authenticated",authid,sid,()=>assert.rejects(read,{code:"42501"}));
const sid2="10000000-0000-4000-8000-000000000005";
await q("insert into auth.sessions values($1,$2,clock_timestamp())",[sid2,authid]);
await as("authenticated",authid,sid2,read);
await as("service_role",null,null,()=>manage(owner1,"disable"));
await as("authenticated",authid,sid2,async()=>{await assert.rejects(read,{code:"42501"});await assert.rejects(ship,{code:"42501"});});
await db.close();
console.log("Passed: Auth routing, isolated test read/ship, owner scope, denial and session cutoff.");
