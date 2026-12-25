#!/usr/bin/env bash
# 数据库测试。用 PGHOST、PGPORT、PGUSER、PGPASSWORD 指定一个空的 Postgres，不要指向正式库。
set -euo pipefail
cd "$(dirname "$0")/../.."
fresh() {
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists shoe_ci" -c "create database shoe_ci"
  export PGDATABASE=shoe_ci
}
load() { psql -v ON_ERROR_STOP=1 -q -1 -f "$1"; }
psql -q -d postgres -c "do \$\$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists(select 1 from pg_roles where rolname=r) then execute 'create role '||r; end if; end loop; end \$\$"
fresh; load tests/db/stub.sql; load supabase/001_shoe_test_incremental_save.sql; load supabase/003_shoe_test_warehouse.sql; sed 's/shoe_prod/shoe_test/g;s/inc_prod/inc_test/g' supabase/007_shoe_prod_segmented_ledger.sql | psql -v ON_ERROR_STOP=1 -q -1; node tests/db/ledger.mjs
fresh; sed 's/shoe_test/shoe_prod/g' tests/db/stub.sql | psql -v ON_ERROR_STOP=1 -q -1; load supabase/002_shoe_prod_incremental_save.sql; load supabase/004_shoe_prod_warehouse.sql; node tests/db/warehouse.mjs
fresh; sed 's/shoe_test/shoe_prod/g' tests/db/stub.sql | psql -v ON_ERROR_STOP=1 -q -1; for f in 002_shoe_prod_incremental_save 004_shoe_prod_warehouse 005_shoe_prod_photos_and_history 006_shoe_prod_picking_note 007_shoe_prod_segmented_ledger 008_shoe_prod_warehouse_lots; do load supabase/$f.sql; done; node tests/db/warehouse.mjs; node tests/db/photos.mjs; node tests/db/picking-note.mjs; node tests/db/warehouse-lots.mjs; node tests/db/big-ledger.mjs
fresh; load tests/db/stub.sql; psql -v ON_ERROR_STOP=1 -q -c "create table shoe_test.guest_workspace(singleton integer primary key,revision integer not null,payload jsonb not null)"; load supabase/009_shoe_test_mall.sql; node tests/db/mall.mjs
fresh; load tests/db/stub.sql; node tests/db/visits.mjs
fresh; sed 's/shoe_test/shoe_prod/g' tests/db/stub.sql | psql -v ON_ERROR_STOP=1 -q -1; load supabase/002_shoe_prod_incremental_save.sql; load supabase/004_shoe_prod_warehouse.sql; node tests/db/usage.mjs
