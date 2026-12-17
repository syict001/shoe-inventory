create table public.inventory_v3_vault (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload ?& array['version','salt','iv','cipher'] and octet_length(payload::text)<=8388608),
 revision bigint not null check (revision>0),
 write_id uuid not null,
 updated_at timestamptz not null default now()
);
alter table public.inventory_v3_vault enable row level security;
revoke all on public.inventory_v3_vault from public, anon, authenticated;
grant select,insert,update on public.inventory_v3_vault to authenticated;
create policy v3_owner_read on public.inventory_v3_vault for select to authenticated using ((select auth.uid())=user_id);
create policy v3_owner_insert on public.inventory_v3_vault for insert to authenticated with check ((select auth.uid())=user_id);
create policy v3_owner_update on public.inventory_v3_vault for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
