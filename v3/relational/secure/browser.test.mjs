import {readFile} from 'node:fs/promises';
import {deriveTestKey} from './derive-test-key.mjs';
import {PGlite} from '@electric-sql/pglite';
import {chromium,devices} from 'playwright-core';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {schemaSQL} from './schema.mjs';
import {secureClient} from './client.mjs';
import {sampleData} from './isolated-fixtures.mjs';
import {buildPage,routes,rpcPrefix} from './page.mjs';

const pw='Browser fixture only 49 squares';
const QA={id:'11111111-1111-4111-8111-111111111111',email:'qa@example.invalid',env:'test'};
const FORMAL={id:'22222222-2222-4222-8222-222222222222',email:'shop@example.invalid',env:'prod'};
const users=[QA,FORMAL];
const db=new PGlite();
await db.exec(`create role authenticated;create role anon; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.jwt() returns jsonb language sql stable as
 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
 create function auth.uid() returns uuid language sql stable as 'select nullif(auth.jwt()->>''sub'','''')::uuid';
 grant usage on schema auth to authenticated,anon;
 insert into auth.users values ('${QA.id}'),('${FORMAL.id}');`);
await db.exec(schemaSQL('prod'));await db.exec(schemaSQL('test'));
await db.query('insert into shoe_test.access(user_id) values($1)',[QA.id]);
const run=(u,item,values)=>db.transaction(async tx=>{
 await tx.exec('set local role authenticated');
 await tx.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:u.id,app_metadata:{inventory_env:u.env}})]);
 return (await tx.query(item,values)).rows[0].data;
});
const sqlLoad=(u,e,v)=>run(u,'select public.'+rpcPrefix(e)+'load($1) data',[v]);
const sqlSave=(u,e,v,i,d)=>run(u,'select public.'+rpcPrefix(e)+'save($1,$2,$3) data',[v,i,d]);
const sample=secureClient(QA.id,{load:r=>sqlLoad(QA,'test',r),save:(r,i,d)=>sqlSave(QA,'test',r,i,d)},'test');
await sample.unlock(pw,pw);await sample.save(await sampleData());
await db.exec(await readFile(new URL('test-auto-open.sql',import.meta.url),'utf8'));
const {payload:{salt}}=await sqlLoad(QA,'test',null);
await db.query('insert into shoe_test.browser_keys(owner_id,salt,browser_key) values($1,$2,$3)',[QA.id,salt,await deriveTestKey(pw,salt)]);
assert.equal(await run(FORMAL,'select public.inventory_v3_secure_test_access_key() data',[]),null);
await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role anon');await tx.query('select public.inventory_v3_secure_test_access_key()');}),/permission denied/);

const pages=Object.fromEntries(await Promise.all(Object.entries(routes).map(async([env,route])=>[route,await buildPage(env,{staging:true})])));
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='GET'&&pages[url.pathname])return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(pages[url.pathname]);
 if(req.method==='GET')return res.writeHead(404).end();
 let raw='';for await(const c of req)raw+=c;
 const body=raw?JSON.parse(raw):{};
 const json=(code,o)=>res.writeHead(code,{'content-type':'application/json; charset=utf-8'}).end(JSON.stringify(o));
 if(url.pathname==='/auth/v1/token'){
   const u=users.find(v=>v.email===body.email);
   return u&&body.password===pw?json(200,{access_token:u.id,refresh_token:u.id,expires_in:3600,user:{id:u.id,email:u.email}}):json(401,{message:'fixture sign-in rejected'});
 }
 const user=users.find(v=>'Bearer '+v.id===req.headers.authorization);
 if(url.pathname.includes('visit'))return json(200,[]);
 const rpc=url.pathname.match(/^\/rest\/v1\/rpc\/inventory_v3_secure_(prod|test)_(load|save|access_key)$/);
 if(!user||!rpc)return json(403,{message:'fixture route denied'});
 try{
   const [,env,action]=rpc;
   const result=action==='load'?await sqlLoad(user,env,body.p_revision):action==='access_key'?
     await run(user,'select public.inventory_v3_secure_test_access_key() data',[]):
     await sqlSave(user,env,body.p_expected,body.p_write_id,body.p_payload);
   if(action==='save'){
     const message=JSON.stringify(body);
     assert.doesNotMatch(message,/虚构|data:image|Browser fixture/);
   }
   return json(200,result);
 }catch(e){return json(403,{message:e.message});}
});
server.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const chrome=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await chrome.newContext({...devices['iPhone 13'],locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
const p=await ctx.newPage();p.setDefaultTimeout(8000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const button=(name,root=p)=>root.getByRole('button',{name,exact:true});
async function signIn(path,user){
 await p.goto(origin+path);
 await p.locator('#loginForm [name=email]').fill(user.email);
 await p.locator('#loginForm [name=password]').fill(pw);
 await button('登录').click();
}
try{
 await signIn(routes.test,QA);
 await button('供货商管理').waitFor();assert.equal(await p.locator('#unlockForm').count(),0);
 await button('供货商管理').click();await p.getByText('【仅测试】样例供货商',{exact:true}).waitFor();
 await p.locator('nav [data-go=stock]').click();assert.ok(await p.locator('#stocklist tbody tr').count()>0);
 await p.locator('nav [data-go=finance]').click();await p.locator('[data-finance-tab=flows]').click();assert.ok(await p.locator('#finContent tbody tr').count()>0);
 await signIn(routes.prod,QA);
 await p.locator('#authMsg').filter({hasText:'account is not allowed'}).waitFor();
 await signIn(routes.test,FORMAL);
 await p.locator('#authMsg').filter({hasText:'此账号未开通测试账套'}).waitFor();
 await signIn(routes.prod,FORMAL);
 await button('进入系统').click();await button('启用云端保存').click();
 const form=p.locator('#enableCloudForm');
 await form.locator('[name=key1]').fill(pw);await form.locator('[name=key2]').fill(pw);
 await button('启用云端保存',form).click();await form.waitFor({state:'hidden'});
 await button('供货商管理').click();
 await p.getByText('共 0 条',{exact:true}).waitFor();
 const data=await sqlLoad(FORMAL,'prod',null);
 assert.equal(data.payload.rows.products.length,0);
 assert.equal(data.payload.rows.purchases.length,0);
 assert.equal(data.payload.rows.sales.length,0);
 assert.equal(data.payload.rows.attachments.length,0);
 await signIn(routes.prod,FORMAL);await p.locator('#unlockForm [name=pass]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('Test opens after sign-in without a data password; unauthorized users cannot fetch a key; formal still requires its own key.');
}catch(e){console.log(await p.locator('body').innerText());throw e;}
finally{await chrome.close();await new Promise(r=>server.close(r));await db.close();}
