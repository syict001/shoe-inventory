// 加密账套：增量保存、历史版本、旧格式升级、隔离
import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert/strict"; import {execFileSync} from "node:child_process"; import {randomUUID} from "node:crypto";
const old=fs.readFileSync(new URL("v1-ledger.js",import.meta.url),"utf8"), cur=fs.readFileSync(new URL("../../src/data/encrypted-ledger.js",import.meta.url),"utf8");
const load=s=>{const c=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa,console});vm.runInContext(s+";globalThis.R=RelationalClient",c);return c.R}; const V1=load(old),V2=load(cur);
const psql=(sql)=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:sql,encoding:"utf8",stdio:["pipe","pipe","pipe"],maxBuffer:1e9}).trim();
const lit=x=>x===null?"null":typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
export const rpc=(u,fn,...a)=>{const r=psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${u}","app_metadata":{}}',true) \\g /dev/null\nselect public.${fn}(${a.map(lit).join(",")});commit;`);return r?JSON.parse(r):null};
const user=()=>{const u=randomUUID();psql(`insert into auth.users values('${u}');insert into shoe_test.access values('${u}');`);return u};
let bytes=0,rows=0; const dev=u=>V2(u,{load:async r=>rpc(u,"inventory_v3_inc_test_load",r),save:async(...a)=>{bytes=JSON.stringify(a[2]).length;rows=Object.values(a[2].upserts).flat().length;return rpc(u,"inventory_v3_inc_test_save",...a)},loadAt:async r=>rpc(u,"inventory_v3_inc_test_load_past",r)},"test");
const same=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m), K="ledger-key-12345", clone=x=>JSON.parse(JSON.stringify(x)), denied=f=>assert.throws(f);
const u=user(),A=dev(u); let d=clone(await A.unlock(K,K));
for(let i=0;i<300;i++){d.products.push({id:"p"+i,name:"款"+i});d.variants.push({id:"v"+i,product_id:"p"+i,size:"37"});} d.customers.push({id:"c1",name:"客户"}); await A.save(d); const full=bytes;
d.sales.push({id:"s1",customer_id:"c1",status:"待发货"});d.sale_lines.push({id:"l1",sale_id:"s1",variant_id:"v3",qty:2});await A.save(d); console.log("整包",full,"字节；开一张单只传",bytes,"字节，",rows,"条"); assert.equal(rows,4);
const B=dev(u); same(await B.unlock(K,K),d,"另一台读到一致");
d.customers[0].name="改名";await A.save(d); const D1=clone(d); same(await B.sync(),d,"差量同步一致"); assert.equal(await B.sync(),null);
await assert.rejects(()=>{const x=clone(d);x.sales=[];return A.save(x)},/缺少关联/); 
d.sale_lines=[];d.sales=[];d.variants.pop();d.products.pop();await A.save(d); same(await B.sync(),d,"删除同步"); same(await dev(u).unlock(K,K),d,"重登一致");
// conflict
const b2=clone(d);b2.customers[0].notes="B";await B.save(b2);await assert.rejects(()=>A.save(d),/其他设备/);same(await A.sync(),b2,"冲突后读回");
// history
const hist=rpc(u,"inventory_v3_inc_test_history");console.log("历史版本",hist.map(x=>x.revision).join());same(await A.readVersion(4),D1,"历史第4版一致");same((await A.readVersion(1)).products,[],"第1版为空");
// restore: old version saved as new
await A.save(D1);same(await dev(u).unlock(K,K),D1,"恢复后重登一致");
// wrong password / tampering
await assert.rejects(()=>dev(u).unlock("wrong-key-99999",""));psql(`update shoe_test.variants set body=(select body from shoe_test.variants where owner_id='${u}' and id='v2') where owner_id='${u}' and id='v1'`);await assert.rejects(()=>dev(u).unlock(K,K));
// v1 ledger upgrade
const w=user(),O=V1(w,{load:async()=>null,save:async(e,i,p)=>{const T=Object.keys(p.rows);psql(`begin;insert into shoe_test.head(owner_id,revision,write_id,salt,manifest) values('${w}',${e+1},'${i}','${p.salt}','${p.manifest}') on conflict(owner_id) do update set revision=excluded.revision,write_id=excluded.write_id,manifest=excluded.manifest;`+[...T].reverse().map(t=>`delete from shoe_test.${t} where owner_id='${w}';`).join("")+T.map(t=>p.rows[t].map(r=>{const k=Object.keys(r.links);return `insert into shoe_test.${t}(owner_id,id,body${k.map(x=>","+x).join("")}) values('${w}',${lit(r.id)},'${r.body}'${k.map(x=>","+lit(r.links[x])).join("")});`}).join("")).join("")+"commit;");return{status:"saved",revision:e+1}}},"test");
const od=clone(await O.unlock(K,K));od.customers.push({id:"c1",name:"旧账客户"});od.sales.push({id:"s1",customer_id:"c1"});await O.save(od);await O.save(od);
const N=dev(w);same(await N.unlock(K,K),od,"旧格式能读");od.customers[0].name="新";await N.save(od);assert.ok(rows<=4,String(rows));same(await dev(w).unlock(K,K),od,"旧账增量升级后一致");same((await N.readVersion(3)).customers[0].name,"旧账客户","升级前版本可读");
// isolation
const x=user();assert.equal(rpc(x,"inventory_v3_inc_test_load",null),null);assert.deepEqual(rpc(x,"inventory_v3_inc_test_history"),[]);assert.equal(rpc(x,"inventory_v3_inc_test_load_past",2),null);
for(const t of["head","customers","products","head_history","row_history"])assert.equal(psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${x}"}',true) \\g /dev/null\nselect count(*) from shoe_test.${t};commit;`),"0",t);
denied(()=>psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${x}"}',true);insert into shoe_test.customers(owner_id,id,body) values('${w}','z','AAAAAAAAAAAAAAAA.AAAA');commit;`));denied(()=>psql("set role anon;select public.inventory_v3_inc_test_load(null)"));
// pruning
for(let i=0;i<110;i++){od.customers[0].name="n"+i;await N.save(od)}const h=rpc(w,"inventory_v3_inc_test_history");console.log("保留",h.length,"个版本");assert.equal(h.length,100);const last=h.at(-1).revision;assert.match((await N.readVersion(last)).customers[0].name,/^n/);same(await dev(w).unlock(K,K),od);
console.log("全部通过");
