-- Public test identities only. These are not Auth users and never receive Auth tokens.
create table warehouse_test_auth.demo_warehouse_accounts (
 username text primary key check (username ~ '^demo\.[a-z0-9][a-z0-9._-]{2,26}$'),
 password_hash text not null,
 disabled boolean not null default false
);
alter table warehouse_test_auth.demo_warehouse_accounts enable row level security;
revoke all on warehouse_test_auth.demo_warehouse_accounts from public,anon,authenticated;

create table warehouse_test_auth.demo_warehouse_limits (
 minute timestamptz primary key,
 hits integer not null
);
alter table warehouse_test_auth.demo_warehouse_limits enable row level security;
revoke all on warehouse_test_auth.demo_warehouse_limits from public,anon,authenticated;

create function public.inventory_v3_demo_warehouse_account(p_action text,p_username text default null,p_password text default null)
returns jsonb language plpgsql security definer
set search_path = pg_catalog
as $$
declare
 u text := lower(btrim(p_username));
 target warehouse_test_auth.demo_warehouse_accounts%rowtype;
 t timestamptz := date_trunc('minute',clock_timestamp());
 hits_now integer;
begin
 if p_action='list' then
  return jsonb_build_object('accounts',coalesce(
   (select jsonb_agg(jsonb_build_object('username',a.username,'state',case when a.disabled then 'disabled' else 'active' end) order by a.username)
    from warehouse_test_auth.demo_warehouse_accounts a),'[]'::jsonb));
 end if;

 if p_action not in ('login','create','reset','disable') or p_action is null or
    u is null or u !~ '^demo\.[a-z0-9][a-z0-9._-]{2,26}$' then
  return jsonb_build_object('error','请输入有效的测试账号。');
 end if;
 if p_action <> 'disable' and (p_password is null or length(p_password)<12 or octet_length(p_password)>72 or p_password<>btrim(p_password)) then
  return jsonb_build_object('error','密码至少 12 个字符，不超过 72 字节，首尾不要有空格。');
 end if;

 delete from warehouse_test_auth.demo_warehouse_limits where minute<t-interval '5 minutes';
 insert into warehouse_test_auth.demo_warehouse_limits as limits(minute,hits) values(t,1)
 on conflict(minute) do update set hits=limits.hits+1
 where limits.hits<60 returning limits.hits into hits_now;
 if hits_now is null then return jsonb_build_object('error','测试操作太频繁，请稍等一分钟。'); end if;

 if p_action='login' then
  select * into target from warehouse_test_auth.demo_warehouse_accounts a where a.username=u;
  if not found or target.disabled then return jsonb_build_object('ok',false); end if;
  return jsonb_build_object('ok',extensions.crypt(p_password,target.password_hash)=target.password_hash);
 end if;

 perform pg_advisory_xact_lock(7348396,1);
 if p_action='create' then
  if exists(select 1 from warehouse_test_auth.demo_warehouse_accounts a where a.username=u and not a.disabled) then
   return jsonb_build_object('error','这个用户名已存在，请换一个。');
  end if;
  if (select count(*) from warehouse_test_auth.demo_warehouse_accounts a where not a.disabled)>=30 then
   return jsonb_build_object('error','已满 30 个测试账号，停用不需要的账号后再试。');
  end if;
  delete from warehouse_test_auth.demo_warehouse_accounts a where a.disabled and a.username<>u and
   (select count(*) from warehouse_test_auth.demo_warehouse_accounts)>=100;
  insert into warehouse_test_auth.demo_warehouse_accounts(username,password_hash) values(u,extensions.crypt(p_password,extensions.gen_salt('bf',10)))
  on conflict(username) do update set password_hash=excluded.password_hash,disabled=false;
 elsif p_action='reset' then
  update warehouse_test_auth.demo_warehouse_accounts a
  set password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',10))
  where a.username=u and not a.disabled;
  if not found then return jsonb_build_object('error','测试账号不存在或已停用。'); end if;
 else
  update warehouse_test_auth.demo_warehouse_accounts a set disabled=true,password_hash='!' where a.username=u;
  if not found then return jsonb_build_object('error','测试账号不存在。'); end if;
 end if;
 return jsonb_build_object('ok',true);
end
$$;
revoke all on function public.inventory_v3_demo_warehouse_account(text,text,text) from public,anon,authenticated;
grant execute on function public.inventory_v3_demo_warehouse_account(text,text,text) to anon,authenticated;
