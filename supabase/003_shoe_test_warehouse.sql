-- 库房账号与发货（shoe_test）。只新增表和函数。库房数据不加密，但不含价格、客户名和供货商。
create table shoe_test.warehouse_accounts(username text primary key check(username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),owner_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid not null unique references auth.users(id) on delete cascade,state text not null default 'active' check(state in('active','resetting','disabled')),
 reset_id uuid,session_after timestamptz not null default now(),created_at timestamptz not null default now(),check(owner_id<>actor_id));
create index warehouse_accounts_owner on shoe_test.warehouse_accounts(owner_id);
create table shoe_test.warehouse_state(owner_id uuid primary key references auth.users(id) on delete cascade,revision integer not null default 1,ledger_rev integer not null default 0);
create table shoe_test.warehouse_orders(owner_id uuid not null references auth.users(id) on delete cascade,sale_id text not null check(length(sale_id) between 1 and 256),number text not null,status text not null check(status in('pending','shipped')),
 ordered_at timestamptz not null,recipient text not null,phone text not null,address text not null,items jsonb not null,changed_rev integer not null,
 shipment text not null default '',shipped_at timestamptz,shipped_by uuid,applied boolean not null default true,
 note text not null default '',carrier text not null default '',tracking_no text not null default '',freight_fen bigint,courier_name text not null default '',courier_phone text not null default '',photo text not null default '',
 primary key(owner_id,sale_id));
create table shoe_test.warehouse_stock(owner_id uuid not null references auth.users(id) on delete cascade,model text not null,color text not null,size text not null,product_name text not null,category text not null,
 physical integer not null,reserved integer not null,discounted integer not null,primary key(owner_id,model,color,size));
do $do$ declare t text; begin
 foreach t in array array['warehouse_accounts','warehouse_state','warehouse_orders','warehouse_stock'] loop
  execute format('alter table shoe_test.%I enable row level security',t); execute format('revoke all on shoe_test.%I from public,anon,authenticated',t);
 end loop;
end $do$;

-- 当前登录的库房账号属于哪个店主；停用、重置密码后旧登录立即失效
create function public.inventory_v3_wh_test_owner() returns uuid language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare o uuid;
begin
 select a.owner_id into o from shoe_test.warehouse_accounts a join auth.sessions s on s.user_id=a.actor_id
  where a.actor_id=auth.uid() and a.state='active' and auth.jwt()->'app_metadata'->>'inventory_env'='warehouse_test2'
  and s.id::text=auth.jwt()->>'session_id' and s.created_at>=a.session_after;
 if o is null then raise exception 'active warehouse login required' using errcode='42501'; end if;
 return o;
end $fn$;
create function public.inventory_v3_wh_test_session() returns boolean language sql stable security definer set search_path=pg_catalog as $fn$ select public.inventory_v3_wh_test_owner() is not null $fn$;

-- 店主：是否启用了库房、已同步到哪一版、有哪些发货还没入账
create function public.inventory_v3_wh_test_poll() returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('enabled',exists(select 1 from shoe_test.warehouse_accounts where owner_id=o and state<>'disabled'),
  'ledger_rev',coalesce((select ledger_rev from shoe_test.warehouse_state where owner_id=o),0),
  'shipped',coalesce((select jsonb_agg(jsonb_build_object('sale_id',sale_id,'number',number,'shipped_at',shipped_at) order by shipped_at) from shoe_test.warehouse_orders where owner_id=o and not applied),'[]'))
 from (select public.inventory_v3_inc_test_allowed() o) q
$fn$;

-- 店主：把要发货的单和库存双数同步给库房。只取列出的字段，多传的（如价格）一律丢弃
create function public.inventory_v3_wh_test_publish(p_ledger integer,p_orders jsonb,p_stock jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare o uuid:=public.inventory_v3_inc_test_allowed(); st shoe_test.warehouse_state%rowtype; rev integer;
begin
 if p_ledger is null or p_ledger<1 or jsonb_typeof(p_orders) is distinct from 'array' or jsonb_typeof(p_stock) is distinct from 'array'
  or jsonb_array_length(p_orders)>2000 or jsonb_array_length(p_stock)>20000 or octet_length(p_orders::text)+octet_length(p_stock::text)>8000000
  then raise exception 'invalid warehouse data' using errcode='22023'; end if;
 insert into shoe_test.warehouse_state(owner_id) values(o) on conflict do nothing;
 select * into st from shoe_test.warehouse_state where owner_id=o for update;
 if not exists(select 1 from shoe_test.warehouse_accounts where owner_id=o and state<>'disabled') then return public.inventory_v3_wh_test_poll(); end if;
 if p_ledger<st.ledger_rev then return public.inventory_v3_wh_test_poll(); end if; -- 另一台设备已同步过更新的账
 rev:=st.revision+1;
 create temp table wh_in on commit drop as select x->>'id' id,left(x->>'number',80) number,case when x->>'status'='shipped' then 'shipped' else 'pending' end status,(x->>'ordered_at')::timestamptz ordered_at,
  left(coalesce(x->>'recipient',''),200) recipient,left(coalesce(x->>'phone',''),60) phone,left(coalesce(x->>'address',''),1000) address,left(coalesce(x->>'shipment',''),80) shipment,(x->>'shipped_at')::timestamptz shipped_at,
  (select coalesce(jsonb_agg(jsonb_build_object('model',i->>'model','color',i->>'color','size',i->>'size','qty',(i->>'qty')::int) order by i->>'model',i->>'color',i->>'size'),'[]') from jsonb_array_elements(x->'items') i) items
  from jsonb_array_elements(p_orders) x;
 delete from shoe_test.warehouse_orders w where w.owner_id=o and w.status='pending' and not exists(select 1 from wh_in where id=w.sale_id);
 insert into shoe_test.warehouse_orders as w(owner_id,sale_id,number,status,ordered_at,recipient,phone,address,items,changed_rev,shipment,shipped_at)
  select o,id,number,status,ordered_at,recipient,phone,address,items,rev,shipment,shipped_at from wh_in
 on conflict(owner_id,sale_id) do update set number=excluded.number,ordered_at=excluded.ordered_at,recipient=excluded.recipient,phone=excluded.phone,address=excluded.address,items=excluded.items,
  changed_rev=case when (w.number,w.recipient,w.phone,w.address,w.items)is distinct from(excluded.number,excluded.recipient,excluded.phone,excluded.address,excluded.items) then rev else w.changed_rev end,
  shipment=excluded.shipment,
  -- 库房已发货而账里还没发：保持已发货，等店主入账；其余以账为准
  status=case when excluded.status='shipped' or w.shipped_by is not null then 'shipped' else 'pending' end,
  applied=excluded.status='shipped' or w.shipped_by is null,
  shipped_at=case when w.shipped_by is not null then w.shipped_at else excluded.shipped_at end;
 delete from shoe_test.warehouse_stock where owner_id=o;
 insert into shoe_test.warehouse_stock select o,left(x->>'model',120),left(x->>'color',120),left(x->>'size',40),left(coalesce(x->>'product_name',''),200),left(coalesce(x->>'category',''),40),(x->>'physical')::int,(x->>'reserved')::int,(x->>'discounted')::int from jsonb_array_elements(p_stock) x;
 -- 还没入账的发货先从库房看到的库存里扣掉
 update shoe_test.warehouse_stock s set physical=s.physical-q.n,reserved=greatest(0,s.reserved-q.n) from
  (select i->>'model' m,i->>'color' c,i->>'size' z,sum((i->>'qty')::int)::int n from shoe_test.warehouse_orders w,jsonb_array_elements(w.items) i where w.owner_id=o and not w.applied group by 1,2,3) q
  where s.owner_id=o and (s.model,s.color,s.size)=(q.m,q.c,q.z);
 update shoe_test.warehouse_state set revision=rev,ledger_rev=p_ledger where owner_id=o;
 drop table wh_in;
 return public.inventory_v3_wh_test_poll();
end $fn$;

-- 店主：库房已发货但账里已取消的单，核对后标记处理完
create function public.inventory_v3_wh_test_resolve(p_sale text) returns boolean language plpgsql security definer set search_path=pg_catalog as $fn$
declare o uuid:=public.inventory_v3_inc_test_allowed();
begin update shoe_test.warehouse_orders set applied=true where owner_id=o and sale_id=p_sale and not applied; return found; end $fn$;

create function public.inventory_v3_wh_test_read() returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('revision',coalesce((select revision from shoe_test.warehouse_state where owner_id=o),1),
  'stock',coalesce((select jsonb_agg(jsonb_build_object('model',model,'color',color,'size',size,'product_name',product_name,'category',category,'physical',physical,'reserved',reserved,'available',physical-reserved,'discounted',discounted) order by model,color,size) from shoe_test.warehouse_stock where owner_id=o),'[]'),
  'orders',coalesce((select jsonb_agg(jsonb_build_object('id',sale_id,'number',number,'status',case status when 'shipped' then '已发货' else '待发货' end,'date',to_char(ordered_at at time zone 'Asia/Shanghai','YYYY-MM-DD'),'created_at',ordered_at,
   'recipient',recipient,'phone',phone,'delivery_address',address,'items',items,'shipment',case when status='shipped' then coalesce(nullif(shipment,''),number) else '' end,'shipped_at',shipped_at) order by ordered_at desc)
   from shoe_test.warehouse_orders where owner_id=o and (status='pending' or shipped_at>now()-interval '60 days')),'[]'))
 from (select public.inventory_v3_wh_test_owner() o) q
$fn$;

create function public.inventory_v3_wh_test_ship_logistics(p_sale text,p_revision integer,p_note text,p_photo_base64 text,p_logistics jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare o uuid:=public.inventory_v3_wh_test_owner(); w shoe_test.warehouse_orders%rowtype; f jsonb:=coalesce(p_logistics,'{}'); n text:=btrim(coalesce(p_note,'')); k text; v jsonb; photo bytea; i record; short boolean:=false;
begin
 perform 1 from shoe_test.warehouse_accounts where actor_id=auth.uid() and state='active' for share;
 if not found then raise exception 'active warehouse login required' using errcode='42501'; end if;
 if length(n)>500 then return jsonb_build_object('status','note_too_long'); end if;
 if jsonb_typeof(f)<>'object' then return jsonb_build_object('status','invalid_logistics'); end if;
 for k,v in select * from jsonb_each(f) loop
  if k='freight_fen' then if jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,10}$' then return jsonb_build_object('status','invalid_freight'); end if;
  elsif k not in('carrier','tracking_no','courier_name','courier_phone') or jsonb_typeof(v)<>'string' or length(v#>>'{}')>80 then return jsonb_build_object('status','invalid_logistics'); end if;
 end loop;
 if coalesce(p_photo_base64,'')<>'' then
  if length(p_photo_base64)>320000 or p_photo_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then return jsonb_build_object('status','invalid_photo'); end if;
  begin photo:=decode(p_photo_base64,'base64'); exception when others then return jsonb_build_object('status','invalid_photo'); end;
  if octet_length(photo)<4 or substring(photo from 1 for 3)<>decode('ffd8ff','hex') then return jsonb_build_object('status','invalid_photo'); end if;
 end if;
 perform 1 from shoe_test.warehouse_state where owner_id=o for update; -- 与店主同步互斥
 select * into w from shoe_test.warehouse_orders where owner_id=o and sale_id=p_sale for update;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 if w.status='shipped' then return jsonb_build_object('status','already_shipped'); end if;
 if p_revision is null or p_revision<w.changed_rev then return jsonb_build_object('status','conflict'); end if;
 for i in select x->>'model' m,x->>'color' c,x->>'size' z,sum((x->>'qty')::int)::int n from jsonb_array_elements(w.items) x group by 1,2,3 loop
  update shoe_test.warehouse_stock set physical=physical-i.n,reserved=greatest(0,reserved-i.n) where owner_id=o and (model,color,size)=(i.m,i.c,i.z) and physical>=i.n;
  if not found then short:=true; exit; end if;
 end loop;
 if short then raise exception 'stock_short' using errcode='P0001'; end if;
 update shoe_test.warehouse_orders set status='shipped',applied=false,shipped_at=now(),shipped_by=auth.uid(),note=n,photo=coalesce(p_photo_base64,''),carrier=btrim(coalesce(f->>'carrier','')),tracking_no=btrim(coalesce(f->>'tracking_no','')),
  freight_fen=(f->>'freight_fen')::bigint,courier_name=btrim(coalesce(f->>'courier_name','')),courier_phone=btrim(coalesce(f->>'courier_phone','')) where owner_id=o and sale_id=p_sale;
 update shoe_test.warehouse_state set revision=revision+1 where owner_id=o;
 return jsonb_build_object('status','saved');
exception when raise_exception then if sqlerrm='stock_short' then return jsonb_build_object('status','stock_short'); end if; raise;
end $fn$;

-- 物流信息：库房和店主各用自己的身份读
create function shoe_test.warehouse_evidence(o uuid,p_sale text) returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select jsonb_strip_nulls(jsonb_build_object('note',note,'photo',photo,'carrier',nullif(carrier,''),'tracking_no',nullif(tracking_no,''),'freight_fen',freight_fen,'courier_name',nullif(courier_name,''),'courier_phone',nullif(courier_phone,''))) from shoe_test.warehouse_orders where owner_id=o and sale_id=p_sale and shipped_by is not null $fn$;
create function shoe_test.warehouse_logistics(o uuid) returns jsonb language sql stable set search_path=pg_catalog as $fn$
 select coalesce(jsonb_object_agg(sale_id,jsonb_strip_nulls(jsonb_build_object('carrier',nullif(carrier,''),'tracking_no',nullif(tracking_no,''),'freight_fen',freight_fen,'courier_name',nullif(courier_name,''),'phone_last4',nullif(right(regexp_replace(courier_phone,'[^0-9]','','g'),4),''),'note',nullif(note,'')))),'{}') from shoe_test.warehouse_orders where owner_id=o and shipped_by is not null $fn$;
create function public.inventory_v3_wh_test_evidence(p_sale text) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$ select shoe_test.warehouse_evidence(public.inventory_v3_wh_test_owner(),p_sale) $fn$;
create function public.inventory_v3_wh_test_search_logistics() returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$ select shoe_test.warehouse_logistics(public.inventory_v3_wh_test_owner()) $fn$;
create function public.inventory_v3_wh_test_shop_evidence(p_sale text) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$ select shoe_test.warehouse_evidence(public.inventory_v3_inc_test_allowed(),p_sale) $fn$;
create function public.inventory_v3_wh_test_shop_logistics() returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$ select shoe_test.warehouse_logistics(public.inventory_v3_inc_test_allowed()) $fn$;

-- 账号管理：只允许服务端函数调用
create function public.inventory_v3_wh_test_account(p_owner uuid,p_action text,p_username text default null,p_actor uuid default null,p_reset uuid default null) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare a shoe_test.warehouse_accounts%rowtype;
begin
 if not exists(select 1 from shoe_test.head where owner_id=p_owner) or exists(select 1 from shoe_test.warehouse_accounts where actor_id=p_owner) then raise exception 'not a shop owner' using errcode='42501'; end if;
 if p_action='list' then return coalesce((select jsonb_agg(jsonb_build_object('username',username,'state',state) order by username) from shoe_test.warehouse_accounts where owner_id=p_owner),'[]'); end if;
 if p_action='check' then
  if (select count(*) from shoe_test.warehouse_accounts where owner_id=p_owner)>=20 then return jsonb_build_object('error','too_many'); end if;
  if exists(select 1 from shoe_test.warehouse_accounts where username=p_username) then return jsonb_build_object('error','taken'); end if;
  return '{}'; end if;
 if p_action='create' then
  if not exists(select 1 from auth.users u where u.id=p_actor and u.raw_app_meta_data->>'inventory_env'='warehouse_test2' and u.email='warehouse-test2.'||p_username||'@accounts.invalid') then raise exception 'not a warehouse principal' using errcode='42501'; end if;
  insert into shoe_test.warehouse_accounts(username,owner_id,actor_id) values(p_username,p_owner,p_actor);
  update shoe_test.warehouse_state set ledger_rev=0 where owner_id=p_owner; -- 让店主重新同步一次
  return jsonb_build_object('username',p_username,'state','active'); end if;
 select * into a from shoe_test.warehouse_accounts where owner_id=p_owner and username=p_username for update;
 if not found then raise exception 'warehouse account not available' using errcode='42501'; end if;
 if p_action='disable' then
  update shoe_test.warehouse_accounts set state='disabled',reset_id=null,session_after=clock_timestamp() where username=a.username;
  if not exists(select 1 from shoe_test.warehouse_accounts where owner_id=p_owner and state<>'disabled') then -- 没有库房账号就不留未加密的收货资料
   delete from shoe_test.warehouse_stock where owner_id=p_owner; delete from shoe_test.warehouse_orders where owner_id=p_owner and status='pending'; update shoe_test.warehouse_state set ledger_rev=0 where owner_id=p_owner; end if;
  return jsonb_build_object('username',a.username,'state','disabled');
 elsif p_action='begin_reset' and a.state in('active','resetting') then
  update shoe_test.warehouse_accounts set state='resetting',reset_id=gen_random_uuid(),session_after=clock_timestamp() where username=a.username returning * into a;
  return jsonb_build_object('actor',a.actor_id,'reset',a.reset_id);
 elsif p_action='finish_reset' and a.state='resetting' and a.reset_id=p_reset then
  update shoe_test.warehouse_accounts set state='active',reset_id=null,session_after=clock_timestamp() where username=a.username;
  return jsonb_build_object('username',a.username,'state','active'); end if;
 raise exception 'operation not permitted' using errcode='42501';
end $fn$;

revoke all on function shoe_test.warehouse_evidence(uuid,text),shoe_test.warehouse_logistics(uuid) from public,anon,authenticated;
do $do$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'inventory\_v3\_wh\_test\_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
  if f::text not like '%\_owner()' and f::text not like '%\_account(%' then execute format('grant execute on function %s to authenticated',f); end if;
  if f::text like '%\_account(%' then execute format('grant execute on function %s to service_role',f); end if;
 end loop;
end $do$;
