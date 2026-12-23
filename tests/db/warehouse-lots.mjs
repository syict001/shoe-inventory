// 库房看得到入库批次和箱号；供货商要店主允许才有，关掉后服务器上也清掉；进价和客户名传来也不存
import {execFileSync} from "node:child_process"; import assert from "node:assert/strict"; import {randomUUID as id} from "node:crypto";
const psql=s=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8"}).trim();
const lit=x=>x===null?"null":typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const as=(c,fn,...a)=>JSON.parse(psql(`begin;set local role authenticated;select set_config('request.jwt.claims',${lit(c)},true) \\g /dev/null\nselect public.inventory_v3_wh_prod_${fn}(${a.map(lit).join(",")});commit;`));
const o=id(),w=id(),s=id(),O={sub:o,app_metadata:{}},W={sub:w,session_id:s,app_metadata:{inventory_env:"warehouse_prod"}};
psql(`insert into auth.users(id) values('${o}');insert into shoe_prod.head(owner_id,revision,write_id,salt,manifest) values('${o}',1,gen_random_uuid(),'s','m');insert into auth.users values('${w}','warehouse-prod.lots1@accounts.invalid','{"inventory_env":"warehouse_prod"}');`);
psql(`set role service_role;select public.inventory_v3_wh_prod_account('${o}','create','lots1','${w}',null)`);psql(`insert into auth.sessions values('${s}','${w}',clock_timestamp())`);
const sup=on=>on?{supplier_id:"S1",supplier_name:"甲厂"}:{};
const ord=(n,on,x={})=>({id:n,number:"XS-"+n,status:"pending",ordered_at:"2026-12-20T04:00:00Z",recipient:"张三",phone:"1",address:"沈阳",customer:"秘密客户",items:[{model:"A1",color:"黑",size:"37",qty:1,price:9999,...sup(on)},{model:"A1",color:"黑",size:"37",qty:1,...(on?{supplier_id:"S2",supplier_name:"乙厂"}:{})}],...x});
const stk=on=>[{model:"A1",color:"黑",size:"37",product_name:"",category:"",physical:5,reserved:2,discounted:0,cost:8888,lots:[{purchase_no:"JH-1",date:"2026-12-01",box_no:"3",physical:5,reserved:2,available:3,cost:8888,customer:"秘密客户",...sup(on)}],...(on?{by_supplier:[{id:"S1",name:"甲厂",physical:5,reserved:2,available:3,discounted:0,cost:8888}]}:{})}];
const stored=()=>psql(`select coalesce(string_agg(t::text,''),'') from shoe_prod.warehouse_orders t where owner_id='${o}'`)+psql(`select coalesce(string_agg(t::text,''),'') from shoe_prod.warehouse_stock t where owner_id='${o}'`);
const clean=()=>assert.ok(!/8888|9999|秘密客户/.test(stored()),"进价和客户名不能存");
// 旧网页不传批次也能用
as(O,"publish",2,[ord("a",false)],stk(false).map(({lots,...x})=>x));assert.deepEqual(as(W,"read").stock[0].lots,[]);
as(O,"publish",3,[ord("a",false)],stk(false));let got=as(W,"read");
assert.deepEqual(got.stock[0].lots,[{purchase_no:"JH-1",date:"2026-12-01",box_no:"3",physical:5,reserved:2,available:3}]);assert.ok(!/supplier_id|甲厂/.test(JSON.stringify(got)));clean();
as(O,"publish",4,[ord("a",true),ord("b",true,{status:"shipped",shipped_at:new Date().toISOString()})],stk(true));got=as(W,"read");
assert.equal(got.stock[0].by_supplier[0].name,"甲厂");assert.equal(got.stock[0].lots[0].supplier_name,"甲厂");assert.deepEqual(got.orders.find(x=>x.id==="a").items.map(x=>x.supplier_name).sort(),["乙厂","甲厂"].sort());clean();
// 同一规格来自两家供货商，发货仍按总数扣库存
assert.equal(as(W,"ship_logistics","a",as(W,"read").revision,"","",{}).status,"saved");assert.equal(as(W,"read").stock[0].physical,3);
// 关掉：包括这次没有重传的旧单
as(O,"publish",5,[],stk(false));assert.ok(!/甲厂|乙厂|"supplier_/.test(stored()));assert.equal(as(W,"read").orders.length,2);
console.log("库房批次和供货商：通过");
