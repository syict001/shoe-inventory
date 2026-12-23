// 大账套：分页下载、下载中别人又存单、旧网页和旧清单、权限
import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert/strict"; import {spawnSync} from "node:child_process"; import {randomUUID as id} from "node:crypto";
const ctx=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa,console,setTimeout,indexedDB:null});
vm.runInContext(["encrypted-ledger","ledger-cache","ledger-download"].map(f=>fs.readFileSync(new URL(`../../src/data/${f}.js`,import.meta.url),"utf8").replace('"use strict";',"")).join("\n")+";globalThis.X={RelationalClient,makeLedgerDownload}",ctx);
const {RelationalClient,makeLedgerDownload}=ctx.X;
const psql=s=>{const r=spawnSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8",maxBuffer:2e9});if(r.status)throw Error(r.stderr);return r.stdout.trim()};
const lit=x=>x===null?"null":typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const rpc=(u,fn,...a)=>{const r=psql(`begin;set local role authenticated;set local statement_timeout='8s';select set_config('request.jwt.claims','{"sub":"${u}","app_metadata":{}}',true) \\g /dev/null\nselect public.inventory_v3_inc_prod_${fn}(${a.map(lit).join(",")});commit;`);return r?JSON.parse(r):null};
const user=()=>{const u=id();psql(`insert into auth.users(id) values('${u}')`);return u}, K="ledger-key-12345", clone=x=>JSON.parse(JSON.stringify(x));
const dev=(u,o={})=>{let sent=0;const t={load:async r=>{if(r!==null)return rpc(u,"load",r);return makeLedgerDownload({start:async()=>rpc(u,"load_start"),page:async(...a)=>{o.onPage?.(a);return rpc(u,"load_page",...a)},load:async r=>rpc(u,"load",r),progress:()=>{},wait:async()=>{}})()},save:async(...a)=>{sent=JSON.stringify(a[2]).length;return rpc(u,"save",...a)},loadAt:async r=>rpc(u,"load_past",r)};return Object.assign(RelationalClient(u,t,"prod"),{sent:()=>sent})};
const same=(a,b,m)=>assert.ok(JSON.stringify(a)===JSON.stringify(b),m);
const u=user(),A=dev(u); let d=clone(await A.unlock(K,K));
const sale=()=>{const s=id(),h=id();d.sales.push({id:s,customer_id:"c"});d.shipments.push({id:h,sale_id:s});d.payments.push({id:id(),sale_id:s})};
d.customers.push({id:"c",name:"客户"});for(let i=0;i<4000;i++)sale();await A.save(d);const full=A.sent();const V=clone(d);
sale();await A.save(d);console.log("4,000 单：整本",Math.round(full/1024),"KB，再开一张只传",Math.round(A.sent()/1024),"KB");assert.ok(A.sent()<60000);
let pages=0;const B=dev(u,{onPage:()=>pages++});same(await B.unlock(K,K),d,"分页读到的和原来一致");assert.ok(pages>6);
// 下载到一半，别的设备开单、改名、删客户
d.customers.push({id:"x",name:"要删"});await A.save(d);let hit=0;
const C=dev(u,{onPage:()=>{if(++hit===4){sale();d.customers=d.customers.filter(c=>c.id!=="x");d.customers[0].name="改名";psql("select 1");pending=A.save(d)}}});let pending;const got=await C.unlock(K,K);await pending;same(got.sales.length>=4001,true);same(await C.sync()??got,d,"下载中有人存单，最后也一致");
await C.save(Object.assign(clone(d),{customers:[{...d.customers[0],name:"再改"}]}));d=clone(await A.sync());assert.equal(d.customers[0].name,"再改");
// 断一页重试；一直断就报错
let broke=0;const flaky=makeLedgerDownload({start:async()=>rpc(u,"load_start"),page:async(...a)=>{if(broke++===2)throw Error("断线");return rpc(u,"load_page",...a)},load:async r=>rpc(u,"load",r),progress:()=>{},wait:async()=>{}});assert.ok((await flaky()).payload.rows.sales.length>=4001);
await assert.rejects(makeLedgerDownload({start:async()=>rpc(u,"load_start"),page:async()=>{throw Error("断线")},load:async()=>null,progress:()=>{},wait:async()=>{}})(),/断线/);
// 历史版本只传变动
const past=rpc(u,"load_past",2);assert.ok(JSON.stringify(past.payload.rows).length<100000);same(await A.readVersion(2),V,"历史版本一致");
// 删到中间，清单各段跟着重排
d.sales.splice(5,1);d.shipments.splice(5,1);d.payments.splice(5,1);await A.save(d);same(await dev(u).unlock(K,K),d,"中间删一张也一致");
// 没分段的旧清单能读，下次保存自动换新；旧网页对没换新的账套照样能存
const old=fs.readFileSync(new URL("before-parts-ledger.js",import.meta.url),"utf8"),c2=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa});vm.runInContext(old+";globalThis.R=RelationalClient",c2);
const w=user(),O=c2.R(w,{load:async r=>rpc(w,"load",r),save:async(...a)=>rpc(w,"save",...a)},"prod");const od=clone(await O.unlock(K,K));od.customers.push({id:"c",name:"旧"});await O.save(od);od.customers[0].name="旧2";await O.save(od);
const N=dev(w);same(await N.unlock(K,K),od,"旧清单能读");od.customers[0].name="新";await N.save(od);same(await dev(w).unlock(K,K),od,"换成分段清单后一致");assert.equal((await N.readVersion(2)).customers[0].name,"旧");await assert.rejects(()=>O.sync());
// 改坏一段清单、换用别人的，都读不出来
psql(`update shoe_prod.manifest_parts set body=(select body from shoe_prod.manifest_parts where owner_id='${u}' and id='sales.1') where owner_id='${u}' and id='sales.0'`);await assert.rejects(()=>dev(u).unlock(K,K));
// 权限
const z=user();assert.equal(rpc(z,"load_start"),null);assert.deepEqual(rpc(z,"load_page","sales","",10),[]);assert.equal(rpc(z,"load_past",1),null);assert.throws(()=>rpc(u,"load_page","head","",10),/invalid page/);assert.throws(()=>rpc(u,"load_page","sales","",5000),/invalid page/);
assert.throws(()=>psql(`set role anon;select public.inventory_v3_inc_prod_load_start()`),/permission denied/);assert.equal(psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${z}","app_metadata":{}}',true) \\g /dev/null\nselect count(*) from shoe_prod.manifest_parts;commit;`),"0");
console.log("大账套与分页：全部通过");
