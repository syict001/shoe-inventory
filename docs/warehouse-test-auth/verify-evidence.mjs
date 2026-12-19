
import {PGlite} from "@electric-sql/pglite";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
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
 create table public.shipped_fixture(sale text primary key);
 create function public.inventory_v3_guest_warehouse_read() returns jsonb language sql as 'select ''{"stock":[]}''::jsonb';
 create function public.inventory_v3_guest_warehouse_ship(p_sale text,p_revision integer)
 returns jsonb language plpgsql as $$
 begin
  if p_revision<>1 then return '{"status":"conflict"}'; end if;
  insert into public.shipped_fixture values(p_sale) on conflict do nothing;
  if found then return '{"status":"saved"}'; else return '{"status":"already_shipped"}'; end if;
 end
 $$;
`);
await db.exec(await readFile("test-auth.sql","utf8"));
await db.exec(await readFile("shipment-evidence.sql","utf8"));
const q=async (text,args=[]) => (await db.query(text,args)).rows;
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const [owner,worker,outsider,ownerSid,workerSid,outsiderSid]=[1,2,3,4,5,6].map(id);
await q("insert into auth.users(id) select unnest($1::uuid[])",[[owner,worker,outsider]]);
await q("insert into warehouse_test_auth.owners values($1)",[owner]);
await q("insert into warehouse_test_auth.accounts(username,owner_id,actor_id) values('fixture01',$1,$2)",[owner,worker]);
await q("insert into auth.sessions values($1,$2,clock_timestamp()),($3,$4,clock_timestamp()),($5,$6,clock_timestamp())",[ownerSid,owner,workerSid,worker,outsiderSid,outsider]);
async function as(role,actor,sid,call){
 await db.exec("set role "+role);
 await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[actor,JSON.stringify({session_id:sid,app_metadata:{inventory_env:"warehouse_test"}})]);
 try{return await call();}finally{await db.exec("reset role");}
}
const ship=(sale,version,note,photo="")=>q("select public.inventory_v3_warehouse_test_ship_evidence($1,$2,$3,$4) as x",[sale,version,note,photo]).then(r=>r[0].x);
const view=(sale)=>q("select public.inventory_v3_warehouse_test_evidence($1) as x",[sale]).then(r=>r[0].x);
await as("anon","","",()=>assert.rejects(()=>view("one"),{code:"42501"}));
await as("authenticated",outsider,outsiderSid,async()=>{await assert.rejects(()=>view("one"),{code:"42501"});await assert.rejects(()=>ship("one",1,"bad"),{code:"42501"});});
await as("authenticated",worker,workerSid,async()=>{
 assert.deepEqual(await ship("bad",1,"","not-base64!"),{status:"invalid_photo"});
 assert.deepEqual(await ship("bad",1,"","abcde"),{status:"invalid_photo"});
 assert.deepEqual(await ship("too-long",1,"中".repeat(501)),{status:"note_too_long"});
 assert.deepEqual(await ship("one",2,"stale"),{status:"conflict"});
 assert.equal(await view("one"),null);
 assert.deepEqual(await ship("one",1," 分两箱 ","/9j/2Q=="),{status:"saved"});
 assert.deepEqual(await view("one"),{note:"分两箱",photo:"/9j/2Q=="});
 assert.deepEqual(await ship("one",1,"duplicate"),{status:"already_shipped"});
 assert.deepEqual(await ship("two",1,""),{status:"saved"});
 assert.equal(await view("two"),null);
});
await as("authenticated",owner,ownerSid,async()=>assert.deepEqual(await view("one"),{note:"分两箱",photo:"/9j/2Q=="}));
assert.deepEqual(await q("select sale from public.shipped_fixture order by sale"),[{sale:"one"},{sale:"two"}]);
await q("update warehouse_test_auth.accounts set state='disabled' where actor_id=$1",[worker]);
await as("authenticated",worker,workerSid,()=>assert.rejects(()=>view("one"),{code:"42501"}));
await db.close();
console.log("Passed: attachment plus shipment, optional fields, invalid photo, stale/repeat and scoped access.");
