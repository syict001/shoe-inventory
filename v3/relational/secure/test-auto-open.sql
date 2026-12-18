begin;
-- Only for the isolated fictional-data environment. Never add a formal key here.
create table shoe_test.browser_keys (
  owner_id uuid primary key references shoe_test.head(owner_id) on delete cascade,
  salt text not null check (salt ~ '^[A-Za-z0-9+/]{22}==$'),
  browser_key text not null check (browser_key ~ '^[A-Za-z0-9+/]{43}=$')
);
alter table shoe_test.browser_keys enable row level security;
revoke all on shoe_test.browser_keys from public, anon, authenticated;
grant select on shoe_test.browser_keys to authenticated;
create policy allow_owner_only on shoe_test.browser_keys for select to authenticated
using (
  owner_id=(select auth.uid())
  and not coalesce(((select auth.jwt())->>'is_anonymous')='true',false)
  and exists(select 1 from shoe_test.access a where a.user_id=(select auth.uid()))
);

create function public.inventory_v3_secure_test_access_key() returns jsonb
language sql stable security invoker
set search_path=pg_catalog,shoe_test as $rpc$
 select jsonb_build_object('key',b.browser_key,'salt',b.salt)
 from shoe_test.browser_keys b
 join shoe_test.head h on (h.owner_id,h.salt)=(b.owner_id,b.salt)
 where b.owner_id=(select auth.uid())
 $rpc$;
revoke all on function public.inventory_v3_secure_test_access_key() from public,anon,authenticated;
grant execute on function public.inventory_v3_secure_test_access_key() to authenticated;
commit;
