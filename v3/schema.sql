-- V3 staging schema. DO NOT execute on production until encryption and roles are approved.
-- New isolated schema only: existing public.inventory_vault and public.shoe_demo_log are untouched.
begin;
create schema inventory_v3;
revoke all on schema inventory_v3 from public, anon, authenticated;
set local search_path = inventory_v3, pg_catalog;
create table shops(id uuid primary key default gen_random_uuid(), name text not null, environment text not null check(environment in ('production','demo')), created_at timestamptz not null default now());
create table shop_members(shop_id uuid not null references shops(id), user_id uuid not null references auth.users(id), role text not null check(role in ('owner','sales','warehouse')), created_at timestamptz not null default now(), primary key(shop_id,user_id));
create table products(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), sku text not null, name text not null, active boolean not null default true, created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,sku));
create table variants(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), product_id uuid not null, color text not null, size text not null, active boolean not null default true, created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,product_id,color,size), foreign key(shop_id,product_id) references products(shop_id,id));
create table suppliers(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), name text not null, contact text, phone text, address text, notes text, created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,name));
create table customers(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), name text not null, contact text, notes text, recipient text, phone text, delivery_address text, created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,name));
create table purchases(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), supplier_id uuid not null, notes text, created_at timestamptz not null default now(), unique(shop_id,id), foreign key(shop_id,supplier_id) references suppliers(shop_id,id));
create table purchase_lines(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), purchase_id uuid not null, variant_id uuid not null, qty integer not null check(qty>0 and qty<=1000000), unit_cost numeric(14,2) not null check(unit_cost>=0), created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,variant_id), foreign key(shop_id,purchase_id) references purchases(shop_id,id), foreign key(shop_id,variant_id) references variants(shop_id,id));
create table sales(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), customer_id uuid not null, status text not null check(status in ('待发货','已发货','已取消')) default '待发货', notes text, recipient text, phone text, delivery_address text, warehouse_notified_at timestamptz, created_at timestamptz not null default now(), unique(shop_id,id), foreign key(shop_id,customer_id) references customers(shop_id,id));
create table sale_lines(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), sale_id uuid not null, variant_id uuid not null, lot_id uuid not null, qty integer not null check(qty>0 and qty<=1000000), unit_price numeric(14,2) not null check(unit_price>=0), unit_cost numeric(14,2) not null check(unit_cost>=0), condition text not null check(condition in ('正品','折价')), created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,sale_id), foreign key(shop_id,sale_id) references sales(shop_id,id), foreign key(shop_id,variant_id) references variants(shop_id,id));
create table shipments(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), sale_id uuid not null, status text not null check(status in ('已发货')), shipped_at timestamptz not null default now(), created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,sale_id), unique(shop_id,sale_id), foreign key(shop_id,sale_id) references sales(shop_id,id));
create table shipment_lines(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), shipment_id uuid not null, sale_id uuid not null, sale_line_id uuid not null, qty integer not null check(qty>0), created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,sale_id), unique(shop_id,sale_line_id), foreign key(shop_id,shipment_id,sale_id) references shipments(shop_id,id,sale_id), foreign key(shop_id,sale_line_id,sale_id) references sale_lines(shop_id,id,sale_id));
create table returns(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), sale_id uuid not null, status text not null check(status in ('待收货审核','已收货','已拒绝')) default '待收货审核', reason text not null, created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,sale_id), foreign key(shop_id,sale_id) references sales(shop_id,id));
create table return_lines(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), return_id uuid not null, sale_id uuid not null, shipment_line_id uuid not null, qty integer not null check(qty>0), refund_amount numeric(14,2) not null check(refund_amount>=0), resale_price numeric(14,2) not null check(resale_price>=0), created_at timestamptz not null default now(), unique(shop_id,id), foreign key(shop_id,return_id,sale_id) references returns(shop_id,id,sale_id), foreign key(shop_id,shipment_line_id,sale_id) references shipment_lines(shop_id,id,sale_id));
create table inventory_movements(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), variant_id uuid not null, lot_id uuid not null, purchase_line_id uuid, shipment_line_id uuid, return_line_id uuid, qty_delta integer not null check(qty_delta<>0), condition text not null check(condition in ('正品','折价')), unit_cost numeric(14,2) not null check(unit_cost>=0), resale_price numeric(14,2) check(resale_price>=0), created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,id,variant_id), unique(shop_id,id,variant_id,condition), unique(shop_id,purchase_line_id), unique(shop_id,shipment_line_id), unique(shop_id,return_line_id), foreign key(shop_id,variant_id) references variants(shop_id,id), foreign key(shop_id,purchase_line_id,variant_id) references purchase_lines(shop_id,id,variant_id), foreign key(shop_id,shipment_line_id) references shipment_lines(shop_id,id), foreign key(shop_id,return_line_id) references return_lines(shop_id,id), foreign key(shop_id,lot_id,variant_id,condition) references inventory_movements(shop_id,id,variant_id,condition),
check(num_nonnulls(purchase_line_id,shipment_line_id,return_line_id)=1), check((qty_delta>0 and lot_id=id and shipment_line_id is null) or (qty_delta<0 and lot_id<>id and shipment_line_id is not null)), check(purchase_line_id is null or condition='正品'), check(return_line_id is null or condition='折价'));
alter table sale_lines add constraint sale_lot_fk foreign key(shop_id,lot_id,variant_id,condition) references inventory_movements(shop_id,id,variant_id,condition);
create table payments(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id), sale_id uuid,purchase_id uuid,return_id uuid,amount numeric(14,2) not null check(amount>0),direction text not null check(direction in ('收入','支出')),created_at timestamptz not null default now(),unique(shop_id,id),check(num_nonnulls(sale_id,purchase_id,return_id)=1),check((sale_id is not null and direction='收入') or (sale_id is null and direction='支出')),foreign key(shop_id,sale_id) references sales(shop_id,id),foreign key(shop_id,purchase_id) references purchases(shop_id,id),foreign key(shop_id,return_id) references returns(shop_id,id));
create table attachments(id uuid primary key default gen_random_uuid(), shop_id uuid not null references shops(id),purchase_id uuid,sale_id uuid,return_id uuid,storage_path text not null,created_at timestamptz not null default now(),unique(shop_id,id),unique(shop_id,storage_path),check(num_nonnulls(purchase_id,sale_id,return_id)=1),foreign key(shop_id,purchase_id) references purchases(shop_id,id),foreign key(shop_id,sale_id) references sales(shop_id,id),foreign key(shop_id,return_id) references returns(shop_id,id));
create table notification_settings(id uuid primary key default gen_random_uuid(),shop_id uuid not null unique references shops(id),enabled boolean not null default false,group_name text,secret_reference text,created_at timestamptz not null default now(),check(not enabled or secret_reference is not null));
create table notification_outbox(id uuid primary key default gen_random_uuid(),shop_id uuid not null references shops(id),sale_id uuid not null,event_type text not null,idempotency_key text not null,status text not null default 'pending' check(status in ('pending','sending','sent','failed')),attempts integer not null default 0 check(attempts>=0),sent_at timestamptz,created_at timestamptz not null default now(),unique(shop_id,idempotency_key),foreign key(shop_id,sale_id) references sales(shop_id,id));
-- Indexes used by membership, document links, stock and pending workflow.
create index member_user_idx on shop_members(user_id,shop_id);
create index purchases_supplier_idx on purchases(shop_id,supplier_id);
create index purchase_lines_purchase_idx on purchase_lines(shop_id,purchase_id);
create index sales_status_idx on sales(shop_id,status,created_at);
create index sales_customer_idx on sales(shop_id,customer_id);
create index sale_lines_sale_idx on sale_lines(shop_id,sale_id);
create index sale_lines_lot_idx on sale_lines(shop_id,lot_id);
create index shipment_lines_shipment_idx on shipment_lines(shop_id,shipment_id);
create index returns_sale_idx on returns(shop_id,sale_id);
create index returns_status_idx on returns(shop_id,status,created_at);
create index return_lines_return_idx on return_lines(shop_id,return_id);
create index return_lines_shipment_idx on return_lines(shop_id,shipment_line_id);
create index movement_lot_idx on inventory_movements(shop_id,lot_id);
create index movement_variant_idx on inventory_movements(shop_id,variant_id,created_at);
create index outbox_status_idx on notification_outbox(shop_id,status,created_at);
-- Defense in depth: no public client grants. All writes must eventually happen through
-- authorized transactional service/RPC functions, not unrestricted browser CRUD.
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='inventory_v3' loop
  execute format('alter table inventory_v3.%I enable row level security',t);
  execute format('revoke all on table inventory_v3.%I from public, anon, authenticated',t);
 end loop;
end $$;
-- Stock projection uses security-invoker and is likewise not exposed.
create view inventory_balance with (security_invoker=true) as
select v.shop_id,v.id variant_id,coalesce(m.physical,0) physical,coalesce(r.reserved,0) reserved,
coalesce(m.physical,0)-coalesce(r.reserved,0) available
from variants v left join (select shop_id,variant_id,sum(qty_delta) physical from inventory_movements group by 1,2) m on (m.shop_id,m.variant_id)=(v.shop_id,v.id)
left join (select l.shop_id,l.variant_id,sum(l.qty) reserved from sale_lines l join sales s on (s.shop_id,s.id)=(l.shop_id,l.sale_id) where s.status='待发货' group by 1,2) r on (r.shop_id,r.variant_id)=(v.shop_id,v.id);
revoke all on inventory_balance from public,anon,authenticated;
commit;
