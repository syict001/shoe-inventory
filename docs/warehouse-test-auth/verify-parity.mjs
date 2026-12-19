
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
const db=new PGlite();
await db.exec(`
 create role anon; create role authenticated;
 create schema shoe_test;
 create function public.inventory_v3_warehouse_test_session() returns boolean language sql stable as
 'select coalesce(current_setting(''warehouse.test_login'',true),'''')=''yes''';
 create function public.inventory_v3_guest_warehouse_read() returns jsonb language sql stable as
 'select ''{"revision":10,"stock":[{"model":"demo","physical":4}],"orders":[{"id":"s1","number":"123"},{"id":"s2","number":"456"}]}''::jsonb';
 create function shoe_test.guest_read(integer) returns jsonb language sql stable as
 'select ''{"payload":{"shops":[{"environment":"demo"}],"sales":[{"id":"s1","status":"待发货","warehouse_notified_at":"now","recipient":"sample receiver","phone":"fictional-phone","delivery_address":"fictional address","customer_id":"should-not-return","payment_total":2000},{"id":"s2","status":"已取消","recipient":"forbidden"}],"shipments":[]}}''::jsonb';
`);
await db.exec(await readFile("warehouse-parity.sql","utf8"));
const q=async sql=>(await db.query(sql)).rows;
await q("set role anon");await assert.rejects(()=>q("select public.inventory_v3_warehouse_test_read()"),{code:"42501"});
assert.equal((await q("select public.inventory_v3_guest_warehouse_read() as data"))[0].data.orders[0].phone,undefined);
await q("set role authenticated");
await assert.rejects(()=>q("select public.inventory_v3_warehouse_test_read()"),{code:"42501"});
await q("select set_config('warehouse.test_login','yes',false)");
const result=(await q("select public.inventory_v3_warehouse_test_read() as data"))[0].data;
assert.deepEqual(result.stock,[{model:"demo",physical:4}]);assert.equal(result.revision,10);
assert.equal(result.orders.length,1);
assert.deepEqual(Object.keys(result.orders[0]).sort(),["created_at","delivery_address","id","number","phone","recipient","shipped_at"].sort());
assert.equal(result.orders[0].phone,"fictional-phone");assert.equal(result.orders[0].delivery_address,"fictional address");
await db.close();
console.log("Passed: authenticated delivery contact allowlist and no amount/customer access.");
