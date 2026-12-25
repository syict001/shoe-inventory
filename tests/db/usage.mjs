// 按钮使用次数：分用户、重传不重复、只有开发者能看、清理后旧数据不会冒出来
import {spawnSync,spawn} from "node:child_process"; import assert from "node:assert/strict"; import fs from "node:fs"; import {randomUUID as id} from "node:crypto";
const psql=s=>{const r=spawnSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8"});if(r.status)throw Error(r.stderr);return r.stdout.trim()};
const lit=x=>x===null?"null":typeof x==="boolean"?String(x):"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const sql=(u,fn,...a)=>`begin;set local role ${u?"authenticated":"anon"};select set_config('request.jwt.claims',${lit(u?{sub:u}:{})},true) \\g /dev/null\nselect public.inventory_v3_usage_${fn}(${a.map(lit).join(",")});commit;`;
const as=(...a)=>JSON.parse(psql(sql(...a)));
const DEV=id(),O1=id(),O2=id(),W=id();
psql(`create schema inventory_v3_visits_private;create table inventory_v3_visits_private.owner_binding(id int primary key,owner_id uuid);insert into inventory_v3_visits_private.owner_binding values(1,'${DEV}');
insert into auth.users(id,email) values('${DEV}','dev@x.com'),('${O1}','abcdef@x.com'),('${O2}','zz9@x.com'),('${W}','warehouse-prod.ck9@accounts.invalid');
insert into shoe_prod.head(owner_id,revision,write_id,salt,manifest) values('${O1}',1,gen_random_uuid(),'s','m');insert into shoe_prod.warehouse_accounts(username,owner_id,actor_id,state) values('ck9','${O1}','${W}','active')`);
const before=psql("select md5(json_agg(h)::text) from shoe_prod.head h");
psql(fs.readFileSync(new URL("../../supabase/011_shoe_usage.sql",import.meta.url),"utf8"));
psql("alter table auth.users add column if not exists created_at timestamptz default '2026-12-20T17:00:00Z'");
psql(fs.readFileSync(new URL("../../supabase/012_shoe_usage_names.sql",import.meta.url),"utf8"));
assert.throws(()=>psql("set role authenticated;select * from inventory_v3_usage_private.main_owner"),/permission denied/);
const day=(n=0)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai"}).format(new Date(Date.now()-n*864e5)),now=()=>new Date().toISOString();
const row=(b,c=1,k=0,d=0)=>[day(d),b,c,k,new Date(Date.now()-d*864e5).toISOString()];
const add=(u,rows,o={})=>as(u,"add",o.batch??id(),o.epoch??as(u,"status",o.env??"gate").epoch,o.env??"gate",rows);
const read=(a=null,b=null)=>as(DEV,"read",a,b),of=(r,who,b)=>r.rows.find(x=>x[0]===who&&x[1]===b)?.slice(2,4);
const count=()=>psql("select coalesce(sum(clicks),0) from inventory_v3_usage_private.daily");
// 默认关，关着不收
assert.equal(as(O1,"status","gate").on,false);assert.equal(add(O1,[row("sale.save")]).status,"off");assert.equal(count(),"0");
// 只有开发者能看、能开、能清
for(const u of[O1,W]){assert.equal(as(u,"read",null,null).status,"locked");assert.equal(as(u,"switch",true).status,"locked");assert.equal(as(u,"clear",null).status,"locked")}
for(const f of[["read",null,null],["switch",true],["clear",null]])assert.throws(()=>as(null,...f),/permission denied/);
for(const u of["anon","authenticated"])assert.throws(()=>psql(`set role ${u};select * from inventory_v3_usage_private.daily`),/permission denied/);
assert.equal(as(DEV,"switch",true).on,true);assert.equal(as(O1,"status","gate").on,true);assert.equal(as(DEV,"status","gate").on,false,"开发者自己不算");
assert.equal(add(DEV,[row("sale.save")]).status,"off");
// 同一批传三次只算一次；点击和成功分开
const batch=id();for(let i=0;i<3;i++)assert.equal(add(O1,[row("sale.save",2,1),row("nav.home",3)],{batch}).status,"ok");
assert.deepEqual(of(read(),O1,"sale.save"),[2,1]);assert.deepEqual(of(read(),O1,"nav.home"),[3,0]);
// 店主、库房、体验、未登录各算各的；网页声称的身份不算数
add(O2,[row("sale.save",5)],{env:"demo"});add(W,[row("warehouse.ship",4)]);add(null,[row("home.stock",7)],{env:"demo"});add(null,[row("login.submit",1)],{env:O1});
let r=read();assert.deepEqual([of(r,O2,"sale.save"),of(r,W,"warehouse.ship"),of(r,"demo","home.stock"),of(r,"gate","login.submit")],[[5,0],[4,0],[7,0],[1,0]]);
assert.deepEqual(r.users.map(u=>[u.role,u.name,u.boss]).sort(),[["demo",null,null],["gate",null,null],["owner","ab***",null],["owner","zz***",null],["warehouse","ck9","店主"]].sort());
assert.deepEqual(r.users.filter(u=>u.role==="owner").map(u=>[u.who,u.main,u.since]).sort(),[[O1,true,"2026-12-21"],[O2,false,"2026-12-21"]].sort(),"只有一个是店主");
// 按日期；太旧、将来、乱写的不收，时间不会跑到将来
add(O1,[row("stock.next",6,0,10),row("stock.next",1,0,0),[day(-1),"stock.prev",1,0,new Date(Date.now()+9e7).toISOString()]]);
assert.deepEqual(of(read(day(10),day(10)),O1,"stock.next"),[6,0]);assert.deepEqual(of(read(day(),day()),O1,"stock.next"),[1,0]);assert.deepEqual(of(read(),O1,"stock.next"),[7,0]);
assert.ok(new Date(read().rows.find(x=>x[1]==="stock.prev")[4])<=Date.now()+2000);
const n=count();add(O1,[row("stock.next",1,0,70),row("张三 13800138000",1),["x","a.b",1,0,now()],[day(),"a.b",-1,0,now()],[day(),"a.b",0,0,now()],"x",[day(),"a.b"]]);assert.equal(count(),n);
assert.equal(add(O1,{}).status,"invalid");
add(O1,[row("sale.confirm",1,0)]);add(O1,[row("sale.confirm",0,1)]);assert.deepEqual(of(read(),O1,"sale.confirm"),[1,1],"点击和成功分在两批也对");
// 清理一个用户：别人不受影响，清理前的旧数据补传不收
const old=as(O1,"status","gate").epoch;assert.equal(as(DEV,"clear",O1).status,"ok");
r=read();assert.equal(r.rows.some(x=>x[0]===O1),false);assert.deepEqual(of(r,O2,"sale.save"),[5,0]);
assert.equal(add(O1,[row("sale.save",8)],{epoch:old}).status,"cleared");assert.equal(read().rows.some(x=>x[0]===O1),false);
assert.equal(add(O1,[row("sale.save",1)]).status,"ok");
const oldAll=as(O2,"status","gate").epoch;as(DEV,"clear",null);assert.equal(count(),"0");assert.equal(add(O2,[row("sale.save")],{epoch:oldAll}).status,"cleared");assert.equal(read().switches.length,1,"清理后从现在重新算起");
// 关掉就不再增加，已有的留着
add(O2,[row("sale.save",2)]);as(DEV,"switch",false);assert.equal(add(O2,[row("sale.save",2)]).status,"off");assert.equal(count(),"2");assert.equal(read().switches.at(-1)[1],false);as(DEV,"switch",true);
// 两台设备同时传，一次都不丢
await Promise.all(Array.from({length:12},()=>new Promise((ok,no)=>{const p=spawn("psql",["-v","ON_ERROR_STOP=1","-qAt"]);p.on("close",c=>c?no(Error("并发失败")):ok());p.stdin.end(sql(O1,"add",id(),as(O1,"status","gate").epoch,"gate",[row("nav.sale"),row("nav.home")]))})));
assert.deepEqual([of(read(),O1,"nav.sale"),of(read(),O1,"nav.home")],[[12,0],[12,0]]);
// 没登录的限量
psql("update inventory_v3_usage_private.minute_quota set tally=120;insert into inventory_v3_usage_private.minute_quota select date_trunc('minute',now())+interval '1 minute'*g,120 from generate_series(0,1) g on conflict(minute_at) do update set tally=120");
assert.equal(add(null,[row("home.stock")],{env:"demo"}).status,"busy");assert.equal(add(O1,[row("nav.ship")]).status,"ok","登录用户不受影响");
assert.equal(psql("select md5(json_agg(h)::text) from shoe_prod.head h"),before,"业务账套没有变");
console.log("按钮使用次数：通过");
