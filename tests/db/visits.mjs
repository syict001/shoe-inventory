// 访问一览：只有开发者账号能清空
import {spawnSync} from "node:child_process"; import assert from "node:assert/strict";
const psql=s=>{const r=spawnSync("psql",["-v","ON_ERROR_STOP=1","-qAt"],{input:s,encoding:"utf8"});if(r.status)throw Error(r.stderr);return r.stdout.trim()};
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222";
psql(`create schema inventory_v3_visits_private;grant usage on schema inventory_v3_visits_private to anon,authenticated;
create table inventory_v3_visits_private.owner_binding(id int primary key,owner_id uuid);create table inventory_v3_visits_private.open_events(open_id uuid primary key default gen_random_uuid(),opened_at timestamptz not null);
insert into inventory_v3_visits_private.owner_binding values(1,'${A}');insert into inventory_v3_visits_private.open_events(opened_at) select now()-interval '1 hour'*g from generate_series(1,5) g`);
psql((await import("node:fs")).readFileSync(new URL("../../supabase/010_shoe_visits_clear.sql",import.meta.url),"utf8"));
const as=u=>JSON.parse(psql(`begin;set local role authenticated;select set_config('request.jwt.claims','{"sub":"${u}","app_metadata":{}}',true) \\g /dev/null\nselect public.inventory_v3_visit_clear();commit;`));
const left=()=>psql("select count(*) from inventory_v3_visits_private.open_events");
assert.equal(as(B).status,"locked");assert.equal(left(),"5","别的账号删不了");
assert.throws(()=>psql("set role anon;select public.inventory_v3_visit_clear()"),/permission denied/);
assert.deepEqual(as(A),{status:"ok",deleted:5});assert.equal(left(),"0");assert.deepEqual(as(A),{status:"ok",deleted:0});
console.log("访问记录清空：通过");
