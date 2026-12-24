-- 客户商城（测试区）。只存店主选中展示的商品、售价、可订双数和客户订单；不存进价、供货商和账目。
-- 库存以账本为准：店主的设备每次保存后把可订双数发上来。客户下单先占用，24 小时没接单自动释放。
create table shoe_test.mall_items(
 id uuid primary key default gen_random_uuid(),
 product_id text not null, color text not null, brand text not null default '', sku text not null, name text not null default '',
 category text not null default '', price_fen integer not null check(price_fen between 1 and 100000000),
 photo text, photo_version integer not null default 0, listed boolean not null default true, orderable boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(product_id,color)
);
create table shoe_test.mall_stock(
 item_id uuid not null references shoe_test.mall_items on delete cascade, size text not null, variant_id text not null,
 qty integer not null check(qty>=0), primary key(item_id,size)
);
create table shoe_test.mall_orders(
 id uuid primary key default gen_random_uuid(), no text not null unique, write_id uuid not null unique, owner_hash text not null,
 status text not null default 'pending' check(status in('pending','accepting','accepted','rejected','cancelled','expired')),
 customer text not null, phone text not null, recipient text not null, address text not null, note text not null default '',
 total_fen bigint not null, created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '24 hours',
 decided_at timestamptz, reason text not null default '', sale_id text, sale_no text,
 progress jsonb not null default '{}'
);
create index on shoe_test.mall_orders(owner_hash,created_at desc);
create index on shoe_test.mall_orders(status);
create table shoe_test.mall_order_lines(
 order_id uuid not null references shoe_test.mall_orders on delete cascade, item_id uuid not null references shoe_test.mall_items,
 size text not null, variant_id text not null, sku text not null, name text not null, brand text not null, color text not null,
 qty integer not null check(qty between 1 and 999), price_fen integer not null, primary key(order_id,item_id,size)
);
create index on shoe_test.mall_order_lines(item_id,size);
create table shoe_test.mall_state(singleton integer primary key default 1 check(singleton=1), revision integer not null default 0, seq integer not null default 0, day date);
insert into shoe_test.mall_state default values;
alter table shoe_test.mall_items enable row level security;
alter table shoe_test.mall_stock enable row level security;
alter table shoe_test.mall_orders enable row level security;
alter table shoe_test.mall_order_lines enable row level security;
alter table shoe_test.mall_state enable row level security;
revoke all on shoe_test.mall_items,shoe_test.mall_stock,shoe_test.mall_orders,shoe_test.mall_order_lines,shoe_test.mall_state from public,anon,authenticated;

-- 超时的订单释放；测试区的旧订单 7 天后删除
create function shoe_test.mall_tidy() returns void language sql set search_path='pg_catalog','shoe_test' as $$
 update shoe_test.mall_orders set status='expired',decided_at=now() where status='pending' and expires_at<=now();
 delete from shoe_test.mall_orders where created_at<now()-interval '7 days' and status<>'accepting';
$$;
create function shoe_test.mall_free(p_item uuid,p_size text) returns integer language sql stable set search_path='pg_catalog','shoe_test' as $$
 select greatest(0,coalesce((select qty from shoe_test.mall_stock where item_id=p_item and size=p_size),0)
  -coalesce((select sum(l.qty) from shoe_test.mall_order_lines l join shoe_test.mall_orders o on o.id=l.order_id
   where l.item_id=p_item and l.size=p_size and (o.status='accepting' or o.status='pending' and o.expires_at>now())),0))::integer
$$;
create function shoe_test.mall_lines(p_order uuid,p_owner boolean) returns jsonb language sql stable set search_path='pg_catalog','shoe_test' as $$
 select coalesce(jsonb_agg(jsonb_build_object('item',item_id,'sku',sku,'name',name,'brand',brand,'color',color,'size',size,'qty',qty,'price_fen',price_fen)
  ||case when p_owner then jsonb_build_object('variant_id',variant_id) else '{}'::jsonb end order by sku,color,size),'[]') from shoe_test.mall_order_lines where order_id=p_order
$$;
create function shoe_test.mall_hash(p_token text) returns text language plpgsql immutable set search_path='pg_catalog' as $$
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'invalid token' using errcode='22023'; end if;
 return encode(sha256(convert_to(p_token,'UTF8')),'hex');
end $$;

-- 客户：看鞋。只给「有货 / 仅剩几双 / 无货」，不给准确库存
create function public.inventory_v3_mall_list() returns jsonb language sql stable security definer set search_path='pg_catalog','shoe_test' as $$
 select coalesce(jsonb_agg(x.j order by x.ok desc,x.at desc),'[]') from (
  select i.created_at at,coalesce(s.any_free,false) ok,jsonb_build_object('id',i.id,'brand',i.brand,'sku',i.sku,'name',i.name,'color',i.color,'category',i.category,
   'price_fen',i.price_fen,'orderable',i.orderable,'photo',i.photo_version,'sizes',coalesce(s.sizes,'[]')) j
  from shoe_test.mall_items i left join lateral(
   select bool_or(f.free>0) any_free,jsonb_agg(jsonb_build_object('size',k.size,'level',case when f.free=0 then 'none' when f.free<=3 then 'few' else 'ok' end)
     ||case when f.free between 1 and 3 then jsonb_build_object('left',f.free) else '{}'::jsonb end
     order by case when k.size ~ '^[0-9]{1,4}(\.[0-9])?$' then k.size::numeric else 9999 end,k.size) sizes
   from shoe_test.mall_stock k cross join lateral(select shoe_test.mall_free(i.id,k.size) free) f where k.item_id=i.id) s on true
  where i.listed) x
$$;
create function public.inventory_v3_mall_photo(p_item uuid) returns text language sql stable security definer set search_path='pg_catalog','shoe_test' as $$
 select photo from shoe_test.mall_items where id=p_item and listed
$$;

-- 客户：下单。价格变了、库存不够都整单不收
create function public.inventory_v3_mall_place(p_token text,p_write_id uuid,p_order jsonb) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare h text:=shoe_test.mall_hash(p_token); o shoe_test.mall_orders%rowtype; r record; it shoe_test.mall_items%rowtype; st shoe_test.mall_state%rowtype;
 v_customer text; v_phone text; v_recipient text; v_address text; v_note text; v_total bigint:=0; v_day date:=(now() at time zone 'Asia/Shanghai')::date; v_variant text;
begin
 if p_write_id is null or p_order is null or jsonb_typeof(p_order)<>'object' or octet_length(p_order::text)>30000 or jsonb_typeof(p_order->'lines') is distinct from 'array'
  or jsonb_array_length(p_order->'lines') not between 1 and 100 then raise exception 'invalid order' using errcode='22023'; end if;
 v_customer:=btrim(coalesce(p_order->>'customer','')); v_phone:=btrim(coalesce(p_order->>'phone','')); v_recipient:=btrim(coalesce(p_order->>'recipient',''));
 v_address:=btrim(coalesce(p_order->>'address','')); v_note:=btrim(coalesce(p_order->>'note',''));
 if length(v_customer) not between 1 and 60 or length(v_recipient) not between 1 and 60 or length(v_address) not between 5 and 200 or length(v_note)>200 or v_phone !~ '^1[3-9][0-9]{9}$'
  then return jsonb_build_object('status','info'); end if;
 select * into st from shoe_test.mall_state where singleton=1 for update; -- 所有下单、接单排队，不会超卖
 select * into o from shoe_test.mall_orders where write_id=p_write_id;
 if found then
  if o.owner_hash<>h then raise exception 'invalid order' using errcode='22023'; end if;
  return jsonb_build_object('status','saved','id',o.id,'no',o.no);
 end if;
 perform shoe_test.mall_tidy();
 if (select count(*) from shoe_test.mall_orders where owner_hash=h and status in('pending','accepting'))>=5 then return jsonb_build_object('status','many'); end if;
 if (select count(*) from shoe_test.mall_orders where created_at>now()-interval '1 hour')>=60 then return jsonb_build_object('status','rate'); end if;
 for r in select * from jsonb_to_recordset(p_order->'lines') as l(item uuid,size text,qty integer,price_fen integer) order by item,size loop
  if r.item is null or r.size is null or r.qty is null or r.qty not between 1 and 999 then raise exception 'invalid line' using errcode='22023'; end if;
  select * into it from shoe_test.mall_items where id=r.item and listed and orderable;
  if not found then return jsonb_build_object('status','closed','item',r.item); end if;
  if it.price_fen is distinct from r.price_fen then return jsonb_build_object('status','price','item',r.item); end if;
  if shoe_test.mall_free(r.item,r.size)<r.qty then return jsonb_build_object('status','stock','item',r.item,'size',r.size); end if;
  v_total:=v_total+it.price_fen::bigint*r.qty;
 end loop;
 update shoe_test.mall_state set seq=case when day=v_day then seq+1 else 1 end,day=v_day where singleton=1 returning * into st;
 insert into shoe_test.mall_orders(no,write_id,owner_hash,customer,phone,recipient,address,note,total_fen)
  values('KD'||to_char(v_day,'YYMMDD')||'-'||lpad(st.seq::text,3,'0'),p_write_id,h,v_customer,v_phone,v_recipient,v_address,v_note,v_total) returning * into o;
 for r in select * from jsonb_to_recordset(p_order->'lines') as l(item uuid,size text,qty integer) loop
  select * into it from shoe_test.mall_items where id=r.item;
  select variant_id into v_variant from shoe_test.mall_stock where item_id=r.item and size=r.size;
  insert into shoe_test.mall_order_lines values(o.id,r.item,r.size,v_variant,it.sku,it.name,it.brand,it.color,r.qty,it.price_fen);
 end loop;
 return jsonb_build_object('status','saved','id',o.id,'no',o.no);
end $$;

-- 客户：只能看到自己这台手机下的订单
create function public.inventory_v3_mall_mine(p_token text) returns jsonb language plpgsql volatile security definer set search_path='pg_catalog','shoe_test' as $$
declare h text:=shoe_test.mall_hash(p_token);
begin
 return (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'no',o.no,'status',case when o.status='pending' and o.expires_at<=now() then 'expired' else o.status end,
  'customer',o.customer,'phone',o.phone,'recipient',o.recipient,'address',o.address,'note',o.note,'total_fen',o.total_fen,'created_at',o.created_at,'expires_at',o.expires_at,
  'reason',o.reason,'progress',o.progress,'lines',shoe_test.mall_lines(o.id,false)) order by o.created_at desc),'[]')
  from (select * from shoe_test.mall_orders where owner_hash=h order by created_at desc limit 50) o);
end $$;
create function public.inventory_v3_mall_cancel(p_token text,p_order uuid) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare h text:=shoe_test.mall_hash(p_token); s text;
begin
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 perform shoe_test.mall_tidy();
 update shoe_test.mall_orders set status='cancelled',decided_at=now() where id=p_order and owner_hash=h and status='pending';
 select status into s from shoe_test.mall_orders where id=p_order and owner_hash=h;
 return jsonb_build_object('status',coalesce(s,'missing'));
end $$;

-- 店主
create function public.inventory_v3_mall_admin_read() returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
begin
 perform shoe_test.mall_tidy();
 return jsonb_build_object('revision',(select revision from shoe_test.mall_state),
  'items',(select coalesce(jsonb_agg(to_jsonb(i)-'photo'||jsonb_build_object('stock',(select coalesce(jsonb_object_agg(size,qty),'{}') from shoe_test.mall_stock where item_id=i.id)) order by i.created_at desc),'[]') from shoe_test.mall_items i),
  'orders',(select coalesce(jsonb_agg(to_jsonb(o)-'owner_hash'-'write_id'||jsonb_build_object('lines',shoe_test.mall_lines(o.id,true)) order by o.created_at desc),'[]')
   from (select * from shoe_test.mall_orders order by created_at desc limit 200) o));
end $$;
create function public.inventory_v3_mall_admin_photo(p_item uuid) returns text language sql stable security definer set search_path='pg_catalog','shoe_test' as $$
 select photo from shoe_test.mall_items where id=p_item
$$;
create function public.inventory_v3_mall_admin_item(p_item jsonb) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare v uuid; ph text:=p_item->>'photo';
begin
 if p_item is null or coalesce(length(p_item->>'product_id'),0) not between 1 and 80 or coalesce(length(p_item->>'color'),0) not between 1 and 120 or coalesce(length(p_item->>'sku'),0) not between 1 and 120
  or length(coalesce(p_item->>'name',''))>120 or length(coalesce(p_item->>'brand',''))>40 or length(coalesce(p_item->>'category',''))>20
  or length(coalesce(ph,''))>200000 or (coalesce(ph,'')<>'' and ph !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
  then raise exception 'invalid item' using errcode='22023'; end if;
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 if (select count(*) from shoe_test.mall_items)>=100 and not exists(select 1 from shoe_test.mall_items where product_id=p_item->>'product_id' and color=p_item->>'color')
  then return jsonb_build_object('status','full'); end if;
 insert into shoe_test.mall_items as m(product_id,color,brand,sku,name,category,price_fen,photo,photo_version,listed,orderable)
  values(p_item->>'product_id',p_item->>'color',coalesce(p_item->>'brand',''),p_item->>'sku',coalesce(p_item->>'name',''),coalesce(p_item->>'category',''),(p_item->>'price_fen')::integer,
   nullif(ph,''),case when coalesce(ph,'')='' then 0 else 1 end,coalesce((p_item->>'listed')::boolean,true),coalesce((p_item->>'orderable')::boolean,true))
 on conflict(product_id,color) do update set brand=excluded.brand,sku=excluded.sku,name=excluded.name,category=excluded.category,price_fen=excluded.price_fen,listed=excluded.listed,orderable=excluded.orderable,updated_at=now(),
  photo=case when p_item ? 'photo' then excluded.photo else m.photo end,
  photo_version=case when not p_item ? 'photo' then m.photo_version when excluded.photo is null then 0 else m.photo_version+1 end
 returning id into v;
 return jsonb_build_object('status','saved','id',v);
end $$;
-- 发布可订双数和已接订单的进度。只认当前最新的账本版本，旧设备不会盖掉新数
create function public.inventory_v3_mall_admin_publish(p_revision integer,p_stock jsonb,p_progress jsonb) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare now_revision integer;
begin
 if p_revision is null or jsonb_typeof(p_stock) is distinct from 'array' or jsonb_array_length(p_stock)>3000 or jsonb_typeof(p_progress) is distinct from 'array' or jsonb_array_length(p_progress)>500
  or octet_length(p_stock::text)+octet_length(p_progress::text)>800000 then raise exception 'invalid stock' using errcode='22023'; end if;
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 select revision into now_revision from shoe_test.guest_workspace where singleton=1;
 if now_revision is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
 delete from shoe_test.mall_stock where item_id is not null; -- 线上接口不接受没有条件的删除
 insert into shoe_test.mall_stock(item_id,size,variant_id,qty) select x.item,x.size,x.variant_id,greatest(0,x.qty)
  from jsonb_to_recordset(p_stock) as x(item uuid,size text,variant_id text,qty integer) join shoe_test.mall_items i on i.id=x.item where length(x.size) between 1 and 120;
 update shoe_test.mall_orders o set progress=x.progress from jsonb_to_recordset(p_progress) as x(id uuid,progress jsonb)
  where o.id=x.id and o.status='accepted' and jsonb_typeof(x.progress)='object' and octet_length(x.progress::text)<=1000 and o.progress is distinct from x.progress;
 update shoe_test.mall_state set revision=p_revision where singleton=1;
 return jsonb_build_object('status','saved');
end $$;
-- 接单分两步：先锁定（客户不能再取消、不会超时），账本存好销售单后再完成
create function public.inventory_v3_mall_admin_claim(p_order uuid) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare s text;
begin
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 perform shoe_test.mall_tidy();
 update shoe_test.mall_orders set status='accepting' where id=p_order and status='pending';
 select status into s from shoe_test.mall_orders where id=p_order;
 return jsonb_build_object('status',coalesce(s,'missing'));
end $$;
create function public.inventory_v3_mall_admin_finish(p_order uuid,p_sale_id text,p_sale_no text) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare s text;
begin
 if coalesce(length(p_sale_id),0) not between 1 and 80 or length(coalesce(p_sale_no,''))>60 then raise exception 'invalid sale' using errcode='22023'; end if;
 -- 账本里真有这张销售单才算接单
 if not exists(select 1 from shoe_test.guest_workspace w,jsonb_array_elements(w.payload->'sales') x where w.singleton=1 and x->>'id'=p_sale_id and x->>'mall_order_id'=p_order::text)
  then return jsonb_build_object('status','no_sale'); end if;
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 -- 新库存先发布再解除占用，中间不会多卖
 if (select revision from shoe_test.mall_state)<>(select revision from shoe_test.guest_workspace where singleton=1) then return jsonb_build_object('status','stale'); end if;
 update shoe_test.mall_orders set status='accepted',decided_at=now(),sale_id=p_sale_id,sale_no=p_sale_no where id=p_order and status='accepting';
 select status into s from shoe_test.mall_orders where id=p_order;
 return jsonb_build_object('status',coalesce(s,'missing'));
end $$;
create function public.inventory_v3_mall_admin_reject(p_order uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='pg_catalog','shoe_test' as $$
declare s text;
begin
 if length(coalesce(p_reason,''))>200 then raise exception 'invalid reason' using errcode='22023'; end if;
 perform 1 from shoe_test.mall_state where singleton=1 for update;
 if exists(select 1 from shoe_test.guest_workspace w,jsonb_array_elements(w.payload->'sales') x where w.singleton=1 and x->>'mall_order_id'=p_order::text)
  then return jsonb_build_object('status','has_sale'); end if;
 update shoe_test.mall_orders set status='rejected',decided_at=now(),reason=btrim(coalesce(p_reason,'')) where id=p_order and status in('pending','accepting');
 select status into s from shoe_test.mall_orders where id=p_order;
 return jsonb_build_object('status',coalesce(s,'missing'));
end $$;

do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='shoe_test' and p.proname like 'mall\_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f); end loop;
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'inventory\_v3\_mall\_%' loop
  execute format('revoke all on function %s from public',f); execute format('grant execute on function %s to anon,authenticated',f); end loop;
end $$;
