import {PGlite} from '@electric-sql/pglite';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {schemaSQL} from './schema.mjs';
import {secureClient} from './client.mjs';
import {blankFormal,accountKey,decryptRecords} from './format.mjs';
import {sampleData} from './isolated-fixtures.mjs';
import {buildPage,rpcPrefix,routes} from './page.mjs';

const testOwner='11111111-1111-4111-8111-111111111111', shop='22222222-2222-4222-8222-222222222222';
const passer='33333333-3333-4333-8333-333333333333';
const pw='isolated test only: fresh ledger 428';

async function setAuth(tx,owner,scope,options={}){
 await tx.exec('set local role '+(options.role==='anon'?'anon':'authenticated'));
 await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner,app_metadata:scope?{inventory_env:scope}:{},user_metadata:{inventory_env:'test'},is_anonymous:!!options.anonymous})]);
}
function transport(db,api,uid,scope,options){
 const run=(statement,args)=>db.transaction(async tx=>{
  await setAuth(tx,uid,scope,options);
  return (await tx.query(statement,args)).rows[0].data;
 });
 const target=rpcPrefix(api);
 return {load:r=>run('select public.'+target+'load($1) data',[r]),save:(r,id,p)=>run('select public.'+target+'save($1,$2,$3) data',[r,id,p])};
}

test('two URLs use separate endpoint builds and boot scripts parse',async()=>{
 assert.equal(routes.prod,'/v3/');assert.equal(routes.test,'/v3-test/');
 for(const env of ['prod','test']){
   const page=await buildPage(env);
   const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
   assert.equal(scripts.length,2);
   for(const m of scripts)new vm.Script(m[1]);
   assert.ok(page.includes(rpcPrefix(env)));
   assert.ok(!page.includes(rpcPrefix(env==='test'?'prod':'test')));
   assert.ok(!page.includes('/rest/v1/inventory_v3_vault'));
 }
});

test('seed only test; empty formal account; wrong login/environment/password rejected; relation and concurrency verified',async()=>{
 const db=new PGlite();
 try {
  await db.exec(`create role authenticated; create role anon;
   create schema auth; create table auth.users(id uuid primary key);
   create function auth.jwt() returns jsonb language sql stable
    as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
   create function auth.uid() returns uuid language sql stable
    as 'select nullif(auth.jwt()->>''sub'','''')::uuid';
   grant usage on schema auth to authenticated,anon;
   insert into auth.users values ('${testOwner}'),('${shop}'),('${passer}');`);
  await db.exec(schemaSQL('prod'));await db.exec(schemaSQL('test'));
  await db.query('insert into shoe_test.access(user_id) values($1),($2)',[testOwner,passer]);
  const qatest=transport(db,'test',testOwner,'test'), qaprod=transport(db,'prod',shop);
  assert.equal(await qatest.load(null),null);assert.equal(await qaprod.load(null),null);
  const tester=secureClient(testOwner,qatest,'test'), store=secureClient(shop,qaprod,'prod');
  await tester.unlock(pw,pw);
  const seed=await sampleData();await tester.save(seed);
  const reply=await qatest.load(null);
  assert.ok(!JSON.stringify(reply).includes('虚构'));assert.ok(!JSON.stringify(reply).includes('data:image'));
  const reopened=secureClient(testOwner,qatest,'test');
  assert.deepEqual(await reopened.unlock(pw),seed);
  // The schema itself, not only the client route, separates the cohorts.
  const blocked=[
   transport(db,'prod',testOwner,'test'),transport(db,'test',shop),
   transport(db,'test',passer,'test',{role:'anon'}),
   transport(db,'test',passer,'test',{anonymous:true}),
  ];
  for(const a of blocked){
    await assert.rejects(a.load(null),/account is not allowed|permission denied/);
    await assert.rejects(a.save(0,crypto.randomUUID(),reply.payload),/account is not allowed|permission denied/);
  }
  assert.equal(await transport(db,'test',passer,'test').load(null),null);
  await assert.rejects(secureClient(testOwner,qatest,'test').unlock('wrong but long enough'));
  const key=await accountKey(pw,reply.payload.salt);
  await assert.rejects(decryptRecords('prod:'+testOwner,reply.revision,reply.payload,key));
  // Database rejects a broken opaque relationship and rolls back save entirely.
  const invalid=structuredClone(reply.payload);
  invalid.rows.purchases[0].links.supplier_id='no-supplier';
  await assert.rejects(qatest.save(reply.revision,crypto.randomUUID(),invalid),/foreign key/);
  assert.equal((await qatest.load(null)).revision,reply.revision);
  const updated=structuredClone(seed);updated.suppliers[0].notes='【仅测试】修改';
  await tester.save(updated);
  await assert.rejects(reopened.save(seed),/其他设备已更新/);
  assert.deepEqual(await reopened.sync(),updated);
  assert.deepEqual(await store.unlock(pw,pw),blankFormal());
  assert.equal((await qaprod.load(null)).payload.rows.suppliers.length,0);
  const {rows:[counts]}=await db.query(`select (select count(*)::int from shoe_test.suppliers) test_supplier,
    (select count(*)::int from shoe_test.purchases) test_purchase,
    (select count(*)::int from shoe_test.sales) test_sale,
    (select count(*)::int from shoe_test.returns) test_return,
    (select count(*)::int from shoe_test.attachments) test_photo,
    (select count(*)::int from shoe_prod.suppliers) prod_supplier,
    (select count(*)::int from shoe_prod.purchases) prod_purchase,
    (select count(*)::int from shoe_prod.sales) prod_sale,
    (select count(*)::int from shoe_prod.attachments) prod_photo`);
  assert.deepEqual(counts,{test_supplier:1,test_purchase:1,test_sale:2,test_return:1,test_photo:1,prod_supplier:0,prod_purchase:0,prod_sale:0,prod_photo:0});
  console.log(JSON.stringify(counts));
 }finally{await db.close();}
});
