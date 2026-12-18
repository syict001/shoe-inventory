import {PGlite} from '@electric-sql/pglite';
import {chromium,devices} from 'playwright-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {buildGuestPage} from './guest-page.mjs';
import {sampleData} from './isolated-fixtures.mjs';
import {publicFixture} from './guest-fixture.mjs';

const db=new PGlite();
await db.exec('create role anon;create role authenticated;create schema shoe_test;create schema shoe_prod;create table shoe_prod.sentinel(value text);');
await db.exec(await readFile(new URL('guest.sql',import.meta.url),'utf8'));
const source=await sampleData();source.shops[0].environment='demo';
const d=publicFixture(source,'data:image/jpeg;base64,VEVTVA==');
await db.query('insert into shoe_test.guest_workspace values(1,1,null,$1)',[d]);
await db.query('insert into shoe_test.guest_baseline values(1,$1)',[d]);
const before=(await db.query('select count(*) count from shoe_prod.sentinel')).rows[0].count;

async function asGuest(sql,params=[]){
 return db.transaction(async t=>{await t.exec('set local role anon');return (await t.query(sql,params)).rows[0]?.data;});
}
await assert.rejects(asGuest('select payload as data from shoe_test.guest_workspace'));
await assert.rejects(asGuest('select value as data from shoe_prod.sentinel'));
await assert.rejects(asGuest('select public.inventory_v3_guest_write($1,$2,$3) data',[1,crypto.randomUUID(),{...source,shops:[{...source.shops[0],environment:'production'}]}]));
assert.deepEqual(await asGuest('select public.inventory_v3_guest_write($1,$2,$3) data',[99,crypto.randomUUID(),d]),{status:'conflict'});

const page=await buildGuestPage({local:true});
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='GET'&&url.pathname==='/v3-test/')return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(page);
 if(req.method!=='POST')return res.writeHead(404).end();
 const cmd=url.pathname.match(/^\/rest\/v1\/rpc\/inventory_v3_guest_(read|write)$/)?.[1];
 if(!cmd)return res.writeHead(404).end();
 let raw='';for await(const c of req)raw+=c;
 const b=JSON.parse(raw);
 try{
   const result=cmd==='read'?await asGuest('select public.inventory_v3_guest_read($1) data',[b.p_revision]):
     await asGuest('select public.inventory_v3_guest_write($1,$2,$3) data',[b.p_expected,b.p_write_id,b.p_payload]);
   res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(result));
 }catch(e){res.writeHead(403,{'content-type':'application/json'}).end(JSON.stringify({message:e.message}));}
});
server.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const sessions=[];
 for(const device of ['iPhone 13','Pixel 7']){
   const ctx=await browser.newContext({...devices[device],locale:'zh-CN',serviceWorkers:'block'});
   const paths=[];
   await ctx.route('**/*',r=>{
     paths.push(r.request().url());return r.request().url().startsWith(origin+'/')?r.continue():r.abort();
   });
   const p=await ctx.newPage();
   await p.goto(origin+'/v3-test/');
   assert.equal(await p.locator('input[type=password],input[type=email]').count(),0);
   await p.getByRole('button',{name:'登录',exact:true}).click();
   await p.getByRole('button',{name:'客户管理',exact:true}).click();
   await p.getByText('测试鞋店 1',{exact:true}).waitFor();
   assert.ok(!paths.some(x=>x.includes('/auth/v1/')));
   sessions.push({p,paths});
 }
 const a=sessions[0].p;
 await a.getByRole('button',{name:'新增客户',exact:true}).click();
 await a.locator('#partyForm [name=name]').fill('双手机测试店');
 await a.locator('#partyForm button[type=submit]').click();
 await a.getByText('双手机测试店',{exact:true}).waitFor();
 const b=sessions[1].p;
 await b.goto(origin+'/v3-test/');
 await b.getByRole('button',{name:'登录',exact:true}).click();
 await b.getByRole('button',{name:'客户管理',exact:true}).click();
 await b.getByText('双手机测试店',{exact:true}).waitFor();
 assert.ok(sessions.every(x=>!x.paths.some(y=>y.includes('/auth/v1/'))));
 assert.equal((await db.query('select count(*) as count from shoe_prod.sentinel')).rows[0].count,before);
 const remote=await asGuest('select public.inventory_v3_guest_read(null) data');
 assert.equal(remote.revision,2);
 assert.ok(remote.payload.customers.some(c=>c.name==='双手机测试店'));
 console.log('One click in iPhone and Android presets; no account fields or Auth call; shared data and saves; private tables not visible.');
}finally{await browser.close();await new Promise(r=>server.close(r));await db.close();}
