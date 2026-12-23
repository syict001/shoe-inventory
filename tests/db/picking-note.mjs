// 库房能看到配货备注，看不到普通备注
import {execFileSync} from "node:child_process"; import assert from "node:assert/strict"; import {randomUUID as id} from "node:crypto";
const psql=s=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8"}).trim();
const lit=x=>typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const as=(c,fn,...a)=>JSON.parse(psql(`begin;set local role authenticated;select set_config('request.jwt.claims',${lit(c)},true) \\g /dev/null\nselect public.inventory_v3_wh_prod_${fn}(${a.map(lit).join(",")});commit;`));
const o=id(),w=id(),s=id(),O={sub:o,app_metadata:{}},W={sub:w,session_id:s,app_metadata:{inventory_env:"warehouse_prod"}};
psql(`insert into auth.users(id) values('${o}');insert into shoe_prod.head(owner_id,revision,write_id,salt,manifest) values('${o}',1,gen_random_uuid(),'s','m');insert into auth.users values('${w}','warehouse-prod.note1@accounts.invalid','{"inventory_env":"warehouse_prod"}');`);
psql(`set role service_role;select public.inventory_v3_wh_prod_account('${o}','create','note1','${w}',null)`);psql(`insert into auth.sessions values('${s}','${w}',clock_timestamp())`);
const ord=x=>[{id:"a",number:"XS-a",status:"pending",ordered_at:"2026-12-20T04:00:00Z",recipient:"张三",phone:"1",address:"沈阳",notes:"内部备注",items:[{model:"A1",color:"黑",size:"37",qty:1}],...x}],stk=[{model:"A1",color:"黑",size:"37",product_name:"",category:"",physical:5,reserved:1,discounted:0}];
const rev=()=>psql(`select changed_rev from shoe_prod.warehouse_orders where owner_id='${o}'`);
as(O,"publish",2,ord({}),stk);assert.equal(as(W,"read").orders[0].picking_note,"");let r=rev();
as(O,"publish",3,ord({picking_note:"先发红盒"}),stk);let got=as(W,"read");assert.equal(got.orders[0].picking_note,"先发红盒");assert.notEqual(rev(),r);assert.ok(!JSON.stringify(got).includes("内部备注"));
as(O,"publish",4,ord({picking_note:"长".repeat(300)}),stk);assert.equal(as(W,"read").orders[0].picking_note.length,200);
console.log("配货备注：通过");
