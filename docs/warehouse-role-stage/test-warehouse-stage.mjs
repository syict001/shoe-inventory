import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
await db.exec(`
 create schema auth;
 create role anon; create role authenticated; create role service_role;
 create table auth.users(id uuid primary key);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz);
 create function auth.jwt() returns jsonb language sql stable as
 'select jsonb_build_object(''session_id'',current_setting(''request.jwt.claim.session_id'',true))';
 create function auth.uid() returns uuid language sql stable as
 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
`);
await db.exec(await readFile(new URL('./warehouse-role-stage.sql',import.meta.url),'utf8'));
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const q=async(sql,args=[])=> (await db.query(sql,args)).rows;
const runRole=async(role, actor, f)=>{
 await db.exec('set role '+role);
 await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.session_id',$1,false)",[actor||'']);
 try{return await f();}finally{await db.exec('reset role');}
};
const [owner1,owner2,warehouse1,warehouse2,developer,shop1,shop2,stock1,stock2,faultStock,task1,task2,faultTask]=Array.from({length:13},(_,i)=>id(i+1));
await q('insert into auth.users(id) select unnest($1::uuid[])',[[owner1,owner2,warehouse1,warehouse2,developer]]);
await q("insert into auth.sessions select id,id,now() from auth.users");
await q('insert into warehouse_stage.shops(id,owner_id) values($1,$2),($3,$4)',[shop1,owner1,shop2,owner2]);
await q('insert into warehouse_stage.members(shop_id,actor_id) values($1,$2),($3,$4)',[shop1,warehouse1,shop2,warehouse2]);
await q("insert into warehouse_stage.stock values($1,$2,'A1','黑','40',10,3),($3,$4,'B1','蓝','41',20,4),($1,$5,'A2','白','39',3,0)",[shop1,stock1,shop2,stock2,faultStock]);
await q("insert into warehouse_stage.tasks(shop_id,task_id,order_no) values($1,$2,'PK-001'),($3,$4,'PK-002'),($1,$5,'PK-003')",[shop1,task1,shop2,task2,faultTask]);
await q("insert into warehouse_stage.lines values($1,$2,$3,2),($4,$5,$6,4),($1,$7,$3,1),($1,$7,$8,1)",[shop1,task1,stock1,shop2,task2,stock2,faultTask,faultStock]);
const stock=(shop)=>q('select * from public.inventory_warehouse_stage_stock($1)',[shop]);
const pick=(shop)=>q('select * from public.inventory_warehouse_stage_pick($1)',[shop]);
const confirm=(shop,task)=>q('select public.inventory_warehouse_stage_confirm($1,$2) as result',[shop,task]);
await runRole('anon',null,async()=>{await assert.rejects(()=>stock(shop1),{code:'42501'});});
for(const actor of [owner1,developer,warehouse2])await runRole('authenticated',actor,async()=>{
 assert.deepEqual(await stock(shop1),[]);
 assert.deepEqual(await pick(shop1),[]);
 await assert.rejects(()=>confirm(shop1,task1),{code:'42501'});
});
let shipment;
await runRole('authenticated',warehouse1,async()=>{
 assert.deepEqual(await q('select * from public.inventory_warehouse_stage_shops()'),[{shop_id:shop1}]);
 assert.deepEqual((await stock(shop1))[0],{model:'A1',color:'黑',size:'40',available:7});
 const picks=await pick(shop1);
 const ready=picks.find(p=>p.task_id===task1);
 assert.deepEqual(Object.keys(ready).sort(),['items','order_no','shipped_at','state','task_id']);
 assert.deepEqual(ready.items,[{model:'A1',color:'黑',size:'40',qty:2}]);
 await assert.rejects(()=>q('select * from warehouse_stage.stock'),{code:'42501'});
 await assert.rejects(()=>confirm(shop2,task2),{code:'42501'});
 await assert.rejects(()=>confirm(shop1,faultTask),{code:'23514'});
 [shipment]=await confirm(shop1,task1); assert.equal(shipment.result.status,'shipped');
 assert.deepEqual(await confirm(shop1,task1),[shipment]);
});
assert.deepEqual((await q('select on_hand,reserved from warehouse_stage.stock where stock_id=$1',[stock1]))[0],{on_hand:8,reserved:1});
assert.equal((await q('select count(*)::int as n from warehouse_stage.dispatch_events'))[0].n,1);
assert.equal((await q('select state from warehouse_stage.tasks where task_id=$1',[faultTask]))[0].state,'ready');
await q('update warehouse_stage.members set active=false where shop_id=$1 and actor_id=$2',[shop1,warehouse1]);
await runRole('authenticated',warehouse1,async()=>{
 assert.deepEqual(await stock(shop1),[]);
 await assert.rejects(()=>confirm(shop1,task1),{code:'42501'});
});

const created=id(99);
await q('insert into auth.users values($1)',[created]);
await runRole('authenticated',owner1,async()=>{
 await assert.rejects(()=>q("select public.inventory_warehouse_stage_enrol($1,$2,'warehouse99')",[owner1,created]),{code:'42501'});
});
await runRole('service_role',null,async()=>{
 await assert.rejects(()=>q("select public.inventory_warehouse_stage_enrol($1,$2,'warehouse99')",[developer,created]),{code:'42501'});
 await q("select public.inventory_warehouse_stage_enrol($1,$2,'warehouse99')",[owner1,created]);
});
const members=()=>q('select * from public.inventory_warehouse_stage_owner_members()');
const disable=()=>q("select public.inventory_warehouse_stage_owner_disable('warehouse99') as changed");
await runRole('authenticated',owner2,async()=>{assert.deepEqual(await members(),[]);assert.deepEqual(await disable(),[{changed:false}]);});
await q("insert into auth.sessions values ($1,$1,clock_timestamp())",[created]);
await runRole('authenticated',created,async()=>{assert.deepEqual(await members(),[]);assert.deepEqual(await disable(),[{changed:false}]);assert.ok((await stock(shop1)).length);});
await runRole('authenticated',owner1,async()=>{assert.deepEqual(await members(),[{username:'warehouse99',active:true}]);assert.deepEqual(await disable(),[{changed:true}]);});
await runRole('authenticated',created,async()=>{assert.deepEqual(await stock(shop1),[]);await assert.rejects(()=>confirm(shop1,task1),{code:'42501'});});
await db.close();
console.log('Warehouse role: access, scope, fields, transactional rollback, single deduction, and revocation passed.');
