// 客户商城：占用、超时、取消、接单、只看自己的订单、不超卖、不泄露准确库存和内部资料
import {execFileSync,execFile} from "node:child_process"; import assert from "node:assert/strict"; import {randomUUID as id,randomBytes} from "node:crypto"; import {promisify} from "node:util";
const psql=s=>execFileSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8"}).trim();
const lit=x=>x===null?"null":typeof x==="number"?x:"'"+(typeof x==="string"?x:JSON.stringify(x)).replaceAll("'","''")+"'";
const sql=(fn,a)=>`set role anon;select to_jsonb(public.inventory_v3_mall_${fn}(${a.map(lit).join(",")}))`;
const call=(fn,...a)=>JSON.parse(psql(sql(fn,a))||"null");
const token=()=>randomBytes(32).toString("hex"),A=token(),B=token();
let rev=1;psql(`insert into shoe_test.guest_workspace values(1,1,'{"sales":[]}')`);
const item=(x={})=>call("admin_item",{product_id:"p1",color:"黑",sku:"A1",name:"单鞋",brand:"百玲",category:"女鞋",price_fen:9900,photo:"data:image/jpeg;base64,AAAA",...x});
const it=item().id,stock=(a,b=9)=>[{item:it,size:"37",variant_id:"v37",qty:a},{item:it,size:"38",variant_id:"v38",qty:b}];
assert.equal(call("admin_publish",1,stock(5),[]).status,"saved");
const list=()=>call("list")[0],level=()=>list().sizes[0];
assert.deepEqual(list().sizes,[{size:"37",level:"ok"},{size:"38",level:"ok"}],"多于三双不给具体数");
assert.ok(!/v37|p1|product_id/.test(JSON.stringify(call("list"))),"不给内部编号");assert.equal(call("photo",it),"data:image/jpeg;base64,AAAA");
const order=(qty,x={})=>({customer:"测试客户",phone:"13800000000",recipient:"张三",address:"沈阳市测试路 1 号",note:"",lines:[{item:it,size:"37",qty,price_fen:9900}],...x});
const place=(t,o,w=id())=>call("place",t,w,o);
// 下单占用；同一次提交重发不会变两单
const w=id(),one=place(A,order(3),w);assert.equal(one.status,"saved");assert.match(one.no,/^KD\d{6}-001$/);assert.deepEqual(place(A,order(3),w),one);assert.deepEqual(level(),{size:"37",level:"few",left:2});
assert.equal(place(B,order(3)).status,"stock");assert.equal(place(B,order(1,{lines:[{item:it,size:"37",qty:1,price_fen:1}]})).status,"price");
assert.equal(place(B,order(1,{phone:"123"})).status,"info");assert.equal(place(B,order(1,{address:"短"})).status,"info");
assert.throws(()=>place(B,order(1,{lines:[]})));assert.throws(()=>place(B,order(-1)));assert.throws(()=>place("x",order(1)));assert.throws(()=>place(B,order(3),w),"别人不能拿到这张单");
// 一单里同一双写两行也不能多占
assert.throws(()=>place(B,order(1,{lines:[1,1].map(q=>({item:it,size:"37",qty:q,price_fen:9900}))})));
// 只能看、只能取消自己的
assert.equal(call("mine",A).length,1);assert.equal(call("mine",B).length,0);assert.ok(!/variant_id|sale_id|owner_hash/.test(JSON.stringify(call("mine",A))));
assert.equal(call("cancel",B,one.id).status,"missing");assert.equal(call("cancel",A,one.id).status,"cancelled");assert.equal(level().level,"ok");
// 超过 24 小时自动释放
const two=place(A,order(5));assert.equal(level().level,"none");psql(`update shoe_test.mall_orders set expires_at=now()-interval '1 second' where id='${two.id}'`);
assert.equal(level().level,"ok");assert.equal(call("mine",A)[0].status,"expired");assert.equal(call("admin_claim",two.id).status,"expired");
// 接单：锁定后客户不能取消；没有销售单不能算接单；库存先发布再解除占用
const three=place(A,order(4));assert.equal(call("admin_claim",three.id).status,"accepting");assert.equal(call("cancel",A,three.id).status,"accepting");
assert.equal(call("admin_finish",three.id,"s1","XS1").status,"no_sale");
psql(`update shoe_test.guest_workspace set revision=2,payload='${JSON.stringify({sales:[{id:"s1",mall_order_id:three.id}]})}'`);
assert.equal(call("admin_finish",three.id,"s1","XS1").status,"stale");assert.equal(call("admin_publish",1,stock(99),[]).status,"stale","旧设备不能盖掉新数");
assert.equal(call("admin_reject",three.id,"").status,"has_sale");assert.equal(call("admin_publish",2,stock(1),[]).status,"saved");assert.equal(level().level,"none","发布和完成之间只会少卖");
assert.equal(call("admin_finish",three.id,"s1","XS1").status,"accepted");assert.deepEqual(level(),{size:"37",level:"few",left:1});
call("admin_publish",2,stock(1),[{id:three.id,progress:{stage:"已发货",tracking_no:"SF1"}}]);assert.equal(call("mine",A)[0].progress.tracking_no,"SF1");
// 不接单
const four=place(B,order(1));assert.equal(call("admin_reject",four.id,"断码").status,"rejected");assert.equal(call("mine",B)[0].reason,"断码");assert.equal(level().left,1);
// 二十人同时抢最后一双，只有一人成功
const run=promisify(execFile),race=await Promise.all(Array.from({length:20},()=>run("psql",["-qAt","-c",sql("place",[token(),id(),order(1)]).split(";")[0],"-c",sql("place",[token(),id(),order(1)]).split(";")[1]])));
assert.equal(race.filter(r=>JSON.parse(r.stdout).status==="saved").length,1);
// 停售、下架
item({orderable:false});assert.equal(place(B,order(1)).status,"closed");item({listed:false});assert.equal(call("list").length,0);assert.equal(call("photo",it),null);assert.equal(call("admin_photo",it),"data:image/jpeg;base64,AAAA");
assert.throws(()=>item({photo:"javascript:1"}));assert.throws(()=>item({price_fen:0}));
// 不能直接读表、不能调内部函数
for(const s of ["select * from shoe_test.mall_orders","select shoe_test.mall_free(null,null)","select shoe_test.mall_tidy()"])assert.throws(()=>psql("set role anon;"+s));
// 每人最多五张待接单
item({listed:true,orderable:true});const C=token();psql("update shoe_test.mall_stock set qty=50");for(let i=0;i<5;i++)assert.equal(place(C,order(1)).status,"saved");assert.equal(place(C,order(1)).status,"many");
console.log("客户商城：通过");
