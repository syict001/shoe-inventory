// 库房权限、发货、入账和账号规则
import {execFileSync} from "node:child_process"; import assert from "node:assert/strict"; import {randomUUID as id} from "node:crypto";
const psql=s=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const lit=x=>x===null?"null":typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const as=(claims,fn,...a)=>{const r=psql(`begin;set local role ${claims?"authenticated":"anon"};select set_config('request.jwt.claims',${lit(claims||{})},true) \\g /dev/null\nselect public.inventory_v3_wh_prod_${fn}(${a.map(lit).join(",")});commit;`);return r===""?null:r==="t"?true:r==="f"?false:JSON.parse(r)};
const svc=(o,act,u=null,actor=null,reset=null)=>JSON.parse(psql(`set role service_role;select public.inventory_v3_wh_prod_account('${o}',${lit(act)},${lit(u)},${lit(actor)},${lit(reset)})`));
const denied=f=>assert.throws(f,/42501|permission denied|login required|not allowed|not a|not permitted|not available/);
const shop=()=>{const o=id();psql(`insert into auth.users(id) values('${o}');insert into shoe_prod.head(owner_id,revision,write_id,salt,manifest) values('${o}',1,gen_random_uuid(),'s','m')`);return [o,{sub:o,app_metadata:{}}]};
const wh=(o,name)=>{const u=id(),s=id();psql(`insert into auth.users values('${u}','warehouse-prod.${name}@accounts.invalid','{"inventory_env":"warehouse_prod"}');`);svc(o,"create",name,u);psql(`insert into auth.sessions values('${s}','${u}',clock_timestamp())`);return {sub:u,session_id:s,app_metadata:{inventory_env:"warehouse_prod"}}};
const [o1,O1]=shop(),[o2,O2]=shop();
const ord=(sid,q,st="pending",x={})=>({id:sid,number:"XS-"+sid,status:st,ordered_at:"2026-12-20T04:00:00Z",recipient:"张三",phone:"13800138000",address:"沈阳",price:98765,customer:"秘密客户",items:[{model:"A1",color:"黑",size:"37",qty:q,price:98765,supplier:"秘密"}],...x}), stk=(p,r)=>[{model:"A1",color:"黑",size:"37",product_name:"靴",category:"女鞋",physical:p,reserved:r,discounted:0,cost:50}];
// 没有库房账号时不存任何未加密资料
assert.equal(as(O1,"publish",1,[ord("a",2)],stk(10,2)).enabled,false);assert.equal(psql("select count(*) from shoe_prod.warehouse_orders"),"0");
const W1=wh(o1,"ck1"),W2=wh(o2,"ck2");
as(O1,"publish",5,[ord("a",2),ord("b",3)],stk(10,5));
let r=as(W1,"read");assert.equal(r.orders.length,2);assert.equal(r.orders[0].phone,"13800138000");const raw=JSON.stringify(r)+psql("select json_agg(w)::text from shoe_prod.warehouse_orders w");for(const s of["98765","秘密","cost","price","supplier"])assert.ok(!raw.includes(s),"泄露 "+s);
// 隔离
assert.equal(as(W2,"read").orders.length,0);assert.equal(as(W2,"ship_logistics","a",99,"","",{}).status,"unavailable");assert.equal(as(W2,"evidence","a"),null);
denied(()=>as(O1,"read"));denied(()=>as(W1,"publish",9,[],[]));denied(()=>as(W1,"poll"));denied(()=>as(null,"read"));denied(()=>as({...W1,app_metadata:{}},"read"));denied(()=>as({...W1,session_id:id()},"read"));
for(const c of[W1,O2])for(const t of["accounts","orders","stock","state"])denied(()=>psql(`begin;set local role authenticated;select set_config('request.jwt.claims',${lit(c)},true);select * from shoe_prod.warehouse_${t};commit;`));
denied(()=>psql(`begin;set local role authenticated;select set_config('request.jwt.claims',${lit(W1)},true);select public.inventory_v3_inc_prod_load(null);commit;`));
denied(()=>psql(`set role authenticated;select public.inventory_v3_wh_prod_account('${o1}','list')`));denied(()=>svc(o2,"disable","ck1"));denied(()=>svc(W1.sub,"list"));
// 发货：立刻扣库存，不能重复发
assert.equal(as(W1,"ship_logistics","a",r.revision-1-5,"","",{}).status,"conflict");
assert.equal(as(W1,"ship_logistics","a",r.revision,"两箱","",{carrier:"顺丰",tracking_no:"SF1",freight_fen:1200,courier_phone:"13900001234"}).status,"saved");
assert.equal(as(W1,"ship_logistics","a",r.revision,"","",{}).status,"already_shipped");
let s=as(W1,"read").stock[0];assert.deepEqual([s.physical,s.reserved,s.available],[8,3,5]);
let p=as(O1,"poll");assert.deepEqual(p.shipped.map(x=>x.sale_id),["a"]);
// 店主先存了别的单但还没入账：库存不能弹回去；旧设备不能覆盖
as(O1,"publish",6,[ord("a",2),ord("b",3)],stk(10,5));s=as(W1,"read").stock[0];assert.deepEqual([s.physical,s.reserved],[8,3]);
as(O1,"publish",4,[],[]);assert.equal(as(W1,"read").orders.length,2);
// 入账
p=as(O1,"publish",7,[ord("a",2,"shipped",{shipment:"FH-1",shipped_at:p.shipped[0].shipped_at}),ord("b",3)],stk(8,3));assert.deepEqual(p.shipped,[]);r=as(W1,"read");assert.equal(r.stock[0].physical,8);assert.equal(r.orders.find(x=>x.id==="a").shipment,"FH-1");
assert.equal(as(O1,"shop_evidence","a").tracking_no,"SF1");assert.equal(as(O1,"shop_logistics").a.phone_last4,"1234");assert.equal(as(O2,"shop_evidence","a"),null);
// 退回历史版本后账里又变回待发货：要求重新入账
assert.deepEqual(as(O1,"publish",8,[ord("a",2),ord("b",3)],stk(10,5)).shipped.map(x=>x.sale_id),["a"]);as(O1,"publish",9,[ord("a",2,"shipped"),ord("b",3)],stk(8,3));
// 单改过：旧页面发货被拦
r=as(W1,"read");as(O1,"publish",10,[ord("b",4)],stk(8,4));assert.equal(as(W1,"ship_logistics","b",r.revision,"","",{}).status,"conflict");
// 库存不足；取消后不能发
as(O1,"publish",11,[ord("b",4)],stk(3,4));r=as(W1,"read");assert.equal(as(W1,"ship_logistics","b",r.revision,"","",{}).status,"stock_short");assert.equal(as(W1,"read").stock[0].physical,3);
as(O1,"publish",12,[],stk(3,0));assert.equal(as(W1,"ship_logistics","b",99,"","",{}).status,"unavailable");
// 发货后店主那边取消：留着等核对
as(O1,"publish",13,[ord("c",1)],stk(3,1));as(W1,"ship_logistics","c",as(W1,"read").revision,"","",{});assert.deepEqual(as(O1,"publish",14,[],stk(3,0)).shipped.map(x=>x.sale_id),["c"]);assert.equal(as(O2,"resolve","c"),false);assert.equal(as(O1,"resolve","c"),true);assert.deepEqual(as(O1,"poll").shipped,[]);
for(const [n,ph,l,st] of [["x".repeat(501),"",{},"note_too_long"],["","abcd",{},"invalid_photo"],["","",{price:1},"invalid_logistics"],["","",{freight_fen:-1},"invalid_freight"]])assert.equal(as(W1,"ship_logistics","a",99,n,ph,l).status,st);
// 重置密码、停用后旧登录失效；最后一个账号停用后清掉未加密资料
const b=svc(o1,"begin_reset","ck1");denied(()=>as(W1,"read"));denied(()=>svc(o1,"finish_reset","ck1",null,id()));svc(o1,"finish_reset","ck1",null,b.reset);denied(()=>as(W1,"read"));
const s2=id();psql(`insert into auth.sessions values('${s2}','${W1.sub}',clock_timestamp())`);assert.ok(as({...W1,session_id:s2},"read"));assert.equal(svc(o1,"check","ck1").error,"taken");
as(O1,"publish",20,[ord("z",1)],stk(3,1));svc(o1,"disable","ck1");denied(()=>as({...W1,session_id:s2},"read"));assert.equal(psql(`select (select count(*) from shoe_prod.warehouse_orders where owner_id='${o1}' and status='pending')+(select count(*) from shoe_prod.warehouse_stock where owner_id='${o1}')`),"0");assert.equal(as(O1,"poll").enabled,false);
console.log("库房规则全部通过");
