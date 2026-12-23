// 照片单独存放、按天保留历史
import fs from "node:fs"; import vm from "node:vm"; import assert from "node:assert/strict"; import {execFileSync} from "node:child_process"; import {randomUUID} from "node:crypto";
const c=vm.createContext({crypto,TextEncoder,TextDecoder,atob,btoa,console}); vm.runInContext(fs.readFileSync(new URL("../../src/data/encrypted-ledger.js",import.meta.url),"utf8")+";globalThis.R=RelationalClient",c);
const psql=(sql)=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:sql,encoding:"utf8",stdio:["pipe","pipe","pipe"],maxBuffer:1e9}).trim();
const lit=x=>x===null?"null":typeof x==="number"?x:Array.isArray(x)?`array[${x.map(lit)}]::text[]`:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const rpc=(u,fn,...a)=>{const r=psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${u}","app_metadata":{}}',true) \\g /dev/null\nselect public.inventory_v3_inc_prod_${fn}(${a.map(lit).join(",")});commit;`);return r===""?null:r==="t"?true:JSON.parse(r)};
const user=()=>{const u=randomUUID();psql(`insert into auth.users(id) values('${u}')`);return u};
let sent=0; const dev=u=>c.R(u,{load:async r=>rpc(u,"load",r),save:async(...a)=>{sent=JSON.stringify(a[2]).length;return rpc(u,"save",...a)},loadAt:async r=>rpc(u,"load_at",r),putPhoto:async(i,b)=>rpc(u,"photo_put",i,b),getPhotos:async i=>rpc(u,"photo_get",i)},"prod");
const K="ledger-key-12345", clone=x=>JSON.parse(JSON.stringify(x)), denied=f=>assert.throws(f), jpg=n=>"data:image/jpeg;base64,"+Buffer.alloc(n,7).toString("base64");
const u=user(),A=dev(u),x=user(); let d=clone(await A.unlock(K,K)); await dev(x).unlock(K,K);
d.suppliers.push({id:"g",name:"供"});d.purchases.push({id:"b1",supplier_id:"g"});
for(let i=0;i<5;i++)d.attachments.push({id:"f"+i,business_type:"purchase",business_id:"b1",photo:jpg(60000+i)});
await A.save(d); console.log("带 5 张照片的单，账本只传",sent,"字节"); assert.ok(sent<6000); assert.ok(!JSON.stringify(d).includes("base64")); assert.equal(d.attachments[0].photo_ref,"f0");
const B=dev(u),e=clone(await B.unlock(K,K)); assert.deepEqual(e,clone(d)); assert.equal(await B.photo("f3"),jpg(60003)); assert.equal(rpc(u,"photo_ids").length,5);
assert.ok(!psql(`select string_agg(body,'') from shoe_prod.photos where owner_id='${u}'`).includes(Buffer.alloc(30,7).toString("base64")),"服务器上不能有明文照片");
// 隔离：别的店、没登录的人都拿不到；照片不能互相调包
assert.deepEqual(rpc(x,"photo_get",["f0"]),{}); assert.deepEqual(rpc(x,"photo_ids"),[]); denied(()=>psql("set role anon;select public.inventory_v3_inc_prod_photo_ids()"));
denied(()=>psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${x}"}',true);insert into shoe_prod.photos(owner_id,id,body) values('${u}','z','AAAA.AAAA');commit;`));
denied(()=>rpc(u,"photo_put","f9","不是密文")); denied(()=>rpc(u,"photo_put","f9","AAAA."+"A".repeat(400000)));
psql(`update shoe_prod.photos set body=(select body from shoe_prod.photos where owner_id='${u}' and id='f1') where owner_id='${u}' and id='f2'`); await assert.rejects(()=>dev(u).unlock(K,K).then(()=>B.photo("f2")));
// 历史：最近 100 版都在；更早的每天留最后一版；超过 60 天清掉；留下的每一版都能完整读出
const want=new Map(); let rev=2;
const back=(r,days)=>psql(`update shoe_prod.head_history set saved_at=now()-interval '${days} days' where owner_id='${u}' and revision=${r}`);
for(let i=0;i<130;i++){d.suppliers[0].name="名"+i; if(i%7===0)d.customers.push({id:"k"+i,name:"客"+i}); if(i%11===5)d.customers.shift(); want.set(rev,null); await A.save(d); rev++; want.set(rev,clone(d));
 if(rev-1<=26)back(rev-1, rev-1<=5?90:rev-1<=15?20:rev-1<=25?10:9);}
const h=rpc(u,"history").map(r=>r.revision); const older=h.filter(r=>r<rev-100); console.log("现在第",rev,"版，保留",h.length,"份，更早的有",older.join());
assert.equal(h.filter(r=>r>=rev-100).length,100); assert.ok(older.includes(15)&&older.includes(25)); assert.ok(!older.some(r=>r<=5)); assert.ok(older.length<=5);
for(const r of h)if(want.get(r))assert.deepEqual(clone(await A.readVersion(r)),want.get(r),"第 "+r+" 版内容不对");
const orphan=psql(`select count(*) from shoe_prod.row_history r where owner_id='${u}' and not exists(select 1 from shoe_prod.head_history k where k.owner_id=r.owner_id and k.revision>=r.rev and k.revision<r.replaced_at)`); assert.equal(orphan,"0","没有版本用到的旧内容应清掉");
console.log("照片与历史全部通过");
