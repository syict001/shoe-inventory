-- Test fixture copied from live schema metadata. Not a migration. No rows, policies, triggers or RPC functions copied.

create schema auth;

create table auth.users(id uuid primary key);

create table public.customers (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "name" text not null,
  "phone" text,
  "wechat" text,
  "address" text,
  "remark" text,
  "active" boolean default true not null,
  CHECK ((btrim(name) <> ''::text)),
  PRIMARY KEY (user_id, id)
);

create table public.financial_transactions (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "transaction_no" text not null,
  "kind" text not null,
  "customer_id" uuid,
  "supplier_id" uuid,
  "amount" numeric(16,2) not null,
  "payment_method" text,
  "transaction_date" date not null,
  "notes" text,
  CHECK (((amount > (0)::numeric) AND (amount < '100000000000000'::numeric))),
  CHECK ((num_nonnulls(customer_id, supplier_id) <= 1)),
  CHECK ((kind = ANY (ARRAY['receipt'::text, 'payment'::text, 'refund'::text, 'expense'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, transaction_no)
);

create table public.inventory (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "sku_id" uuid not null,
  "purchase_item_id" uuid,
  "return_item_id" uuid,
  "unit_cost" numeric(16,2) not null,
  "resale_price" numeric(16,2),
  "condition" text not null,
  "quantity" integer not null,
  "reserved_qty" integer default 0 not null,
  "available_qty" integer generated always as ((quantity - reserved_qty)) stored,
  CHECK ((num_nonnulls(purchase_item_id, return_item_id) = 1)),
  CHECK (((reserved_qty >= 0) AND (reserved_qty <= quantity))),
  CHECK ((condition = ANY (ARRAY['normal'::text, 'discount'::text]))),
  CHECK ((quantity >= 0)),
  CHECK (((resale_price >= (0)::numeric) AND (resale_price < '100000000000000'::numeric))),
  CHECK (((unit_cost >= (0)::numeric) AND (unit_cost < '100000000000000'::numeric))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, sku_id, unit_cost),
  UNIQUE (user_id, purchase_item_id),
  UNIQUE (user_id, return_item_id)
);

create table public.inventory_logs (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "lot_id" uuid not null,
  "shipment_item_id" uuid,
  "sales_item_id" uuid,
  "kind" text not null,
  "quantity_change" integer not null,
  "reserved_change" integer default 0 not null,
  "request_id" uuid not null,
  "notes" text,
  CHECK (((quantity_change <> 0) OR (reserved_change <> 0))),
  CHECK (((kind = 'ship'::text) = (shipment_item_id IS NOT NULL))),
  CHECK (((kind <> 'ship'::text) OR (quantity_change < 0))),
  CHECK (((kind <> ALL (ARRAY['receipt'::text, 'return'::text])) OR (quantity_change > 0))),
  CHECK ((kind = ANY (ARRAY['receipt'::text, 'reserve'::text, 'release'::text, 'ship'::text, 'return'::text, 'adjust'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, request_id),
  UNIQUE (user_id, shipment_item_id)
);

create table public.operation_logs (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "operator_id" uuid,
  "action" text not null,
  "table_name" text not null,
  "record_id" uuid not null,
  "before_data" jsonb,
  "after_data" jsonb,
  PRIMARY KEY (user_id, id)
);

create table public.payment_allocations (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "transaction_id" uuid not null,
  "sales_id" uuid,
  "purchase_id" uuid,
  "return_id" uuid,
  "amount" numeric(16,2) not null,
  CHECK (((amount > (0)::numeric) AND (amount < '100000000000000'::numeric))),
  CHECK ((num_nonnulls(sales_id, purchase_id, return_id) = 1)),
  PRIMARY KEY (user_id, id),
  UNIQUE NULLS NOT DISTINCT (user_id, transaction_id, sales_id, purchase_id, return_id)
);

create table public.product_skus (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "product_id" uuid not null,
  "color" text not null,
  "size" text not null,
  "sku_code" text,
  "sale_price" numeric(16,2),
  CHECK ((btrim(color) <> ''::text)),
  CHECK (((sale_price >= (0)::numeric) AND (sale_price <= 99999999999999.99))),
  CHECK ((btrim(size) <> ''::text)),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, product_id, color, size),
  UNIQUE (user_id, sku_code)
);

create table public.products (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "product_code" text not null,
  "name" text not null,
  "category" text,
  "image_url" text,
  "active" boolean default true not null,
  CHECK ((btrim(product_code) <> ''::text)),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, product_code)
);

create table public.profiles (
  "user_id" uuid not null,
  "created_at" timestamp with time zone default now() not null,
  "display_name" text,
  "shop_name" text,
  "active" boolean default true not null,
  PRIMARY KEY (user_id)
);

create table public.purchase_items (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "purchase_id" uuid not null,
  "sku_id" uuid not null,
  "quantity" integer not null,
  "unit_cost" numeric(16,2) not null,
  "box_no" text,
  "box_title" text,
  CHECK ((quantity > 0)),
  CHECK (((unit_cost >= (0)::numeric) AND (unit_cost < '100000000000000'::numeric))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, sku_id, unit_cost)
);

create table public.purchase_orders (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "order_no" text not null,
  "business_date" date not null,
  "notes" text,
  "supplier_id" uuid not null,
  "status" text not null,
  CHECK ((btrim(order_no) <> ''::text)),
  CHECK ((status = ANY (ARRAY['draft'::text, 'received'::text, 'cancelled'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, order_no)
);

create table public.return_items (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "sales_id" uuid not null,
  "return_id" uuid not null,
  "shipment_item_id" uuid not null,
  "sku_id" uuid not null,
  "unit_cost" numeric(16,2) not null,
  "quantity" integer not null,
  "restock_qty" integer not null,
  "refund_amount" numeric(16,2) not null,
  "resale_price" numeric(16,2),
  CHECK (((restock_qty >= 0) AND (restock_qty <= quantity))),
  CHECK ((quantity > 0)),
  CHECK (((refund_amount >= (0)::numeric) AND (refund_amount < '100000000000000'::numeric))),
  CHECK (((resale_price >= (0)::numeric) AND (resale_price < '100000000000000'::numeric))),
  CHECK (((unit_cost >= (0)::numeric) AND (unit_cost < '100000000000000'::numeric))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, sku_id, unit_cost),
  UNIQUE (user_id, return_id, shipment_item_id)
);

create table public.return_orders (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "order_no" text not null,
  "business_date" date not null,
  "notes" text,
  "sales_id" uuid not null,
  "customer_id" uuid not null,
  "reason" text,
  "approved_at" timestamp with time zone,
  "status" text not null,
  CHECK ((btrim(order_no) <> ''::text)),
  CHECK ((status = ANY (ARRAY['pending'::text, 'received'::text, 'rejected'::text, 'cancelled'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, order_no),
  UNIQUE (user_id, sales_id, id)
);

create table public.sales_items (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "sales_id" uuid not null,
  "lot_id" uuid not null,
  "sku_id" uuid not null,
  "quantity" integer not null,
  "unit_price" numeric(16,2) not null,
  "unit_cost" numeric(16,2) not null,
  CHECK ((quantity > 0)),
  CHECK (((unit_cost >= (0)::numeric) AND (unit_cost < '100000000000000'::numeric))),
  CHECK (((unit_price >= (0)::numeric) AND (unit_price < '100000000000000'::numeric))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, lot_id),
  UNIQUE (user_id, sales_id, id, sku_id, unit_cost, lot_id)
);

create table public.sales_orders (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "order_no" text not null,
  "business_date" date not null,
  "notes" text,
  "customer_id" uuid not null,
  "shipping_address" text,
  "recipient" text,
  "phone" text,
  "warehouse_notified_at" timestamp with time zone,
  "collection_method" text,
  "cancel_reason" text,
  "status" text not null,
  CHECK ((btrim(order_no) <> ''::text)),
  CHECK ((status = ANY (ARRAY['draft'::text, 'reserved'::text, 'partial'::text, 'shipped'::text, 'cancelled'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, customer_id),
  UNIQUE (user_id, order_no)
);

create table public.settings (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "setting_key" text not null,
  "setting_value" jsonb not null,
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, setting_key)
);

create table public.shipment_items (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "sales_id" uuid not null,
  "shipment_id" uuid not null,
  "sales_item_id" uuid not null,
  "sku_id" uuid not null,
  "lot_id" uuid not null,
  "unit_cost" numeric(16,2) not null,
  "quantity" integer not null,
  CHECK ((quantity > 0)),
  CHECK (((unit_cost >= (0)::numeric) AND (unit_cost < '100000000000000'::numeric))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, id, lot_id),
  UNIQUE (user_id, sales_id, id, sku_id, unit_cost),
  UNIQUE (user_id, shipment_id, sales_item_id)
);

create table public.shipments (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "order_no" text not null,
  "business_date" date not null,
  "notes" text,
  "sales_id" uuid not null,
  "address" text not null,
  "tracking_no" text,
  "carrier" text,
  "shipped_at" timestamp with time zone,
  "status" text not null,
  CHECK ((btrim(order_no) <> ''::text)),
  CHECK ((status = ANY (ARRAY['pending'::text, 'shipped'::text, 'cancelled'::text]))),
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, order_no),
  UNIQUE (user_id, sales_id, id)
);

create table public.suppliers (
  "user_id" uuid not null,
  "id" uuid default gen_random_uuid() not null,
  "created_at" timestamp with time zone default now() not null,
  "name" text not null,
  "phone" text,
  "wechat" text,
  "address" text,
  "remark" text,
  "active" boolean default true not null,
  CHECK ((btrim(name) <> ''::text)),
  PRIMARY KEY (user_id, id)
);

alter table public.customers add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.financial_transactions add FOREIGN KEY (user_id, customer_id) REFERENCES customers(user_id, id);

alter table public.financial_transactions add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.financial_transactions add FOREIGN KEY (user_id, supplier_id) REFERENCES suppliers(user_id, id);

alter table public.inventory add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.inventory add FOREIGN KEY (user_id, purchase_item_id, sku_id, unit_cost) REFERENCES purchase_items(user_id, id, sku_id, unit_cost);

alter table public.inventory add FOREIGN KEY (user_id, return_item_id, sku_id, unit_cost) REFERENCES return_items(user_id, id, sku_id, unit_cost);

alter table public.inventory add FOREIGN KEY (user_id, sku_id) REFERENCES product_skus(user_id, id);

alter table public.inventory_logs add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.inventory_logs add FOREIGN KEY (user_id, lot_id) REFERENCES inventory(user_id, id);

alter table public.inventory_logs add FOREIGN KEY (user_id, sales_item_id) REFERENCES sales_items(user_id, id);

alter table public.inventory_logs add FOREIGN KEY (user_id, sales_item_id, lot_id) REFERENCES sales_items(user_id, id, lot_id);

alter table public.inventory_logs add FOREIGN KEY (user_id, shipment_item_id, lot_id) REFERENCES shipment_items(user_id, id, lot_id);

alter table public.operation_logs add FOREIGN KEY (operator_id) REFERENCES auth.users(id);

alter table public.operation_logs add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.payment_allocations add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.payment_allocations add FOREIGN KEY (user_id, purchase_id) REFERENCES purchase_orders(user_id, id);

alter table public.payment_allocations add FOREIGN KEY (user_id, return_id) REFERENCES return_orders(user_id, id);

alter table public.payment_allocations add FOREIGN KEY (user_id, sales_id) REFERENCES sales_orders(user_id, id);

alter table public.payment_allocations add FOREIGN KEY (user_id, transaction_id) REFERENCES financial_transactions(user_id, id);

alter table public.product_skus add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.product_skus add FOREIGN KEY (user_id, product_id) REFERENCES products(user_id, id);

alter table public.products add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.profiles add FOREIGN KEY (user_id) REFERENCES auth.users(id);

alter table public.purchase_items add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.purchase_items add FOREIGN KEY (user_id, purchase_id) REFERENCES purchase_orders(user_id, id);

alter table public.purchase_items add FOREIGN KEY (user_id, sku_id) REFERENCES product_skus(user_id, id);

alter table public.purchase_orders add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.purchase_orders add FOREIGN KEY (user_id, supplier_id) REFERENCES suppliers(user_id, id);

alter table public.return_items add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.return_items add FOREIGN KEY (user_id, sales_id, return_id) REFERENCES return_orders(user_id, sales_id, id);

alter table public.return_items add FOREIGN KEY (user_id, sales_id, shipment_item_id, sku_id, unit_cost) REFERENCES shipment_items(user_id, sales_id, id, sku_id, unit_cost);

alter table public.return_orders add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.return_orders add FOREIGN KEY (user_id, sales_id, customer_id) REFERENCES sales_orders(user_id, id, customer_id);

alter table public.sales_items add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.sales_items add FOREIGN KEY (user_id, lot_id, sku_id, unit_cost) REFERENCES inventory(user_id, id, sku_id, unit_cost);

alter table public.sales_items add FOREIGN KEY (user_id, sales_id) REFERENCES sales_orders(user_id, id);

alter table public.sales_orders add FOREIGN KEY (user_id, customer_id) REFERENCES customers(user_id, id);

alter table public.sales_orders add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.settings add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.shipment_items add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.shipment_items add FOREIGN KEY (user_id, sales_id, sales_item_id, sku_id, unit_cost, lot_id) REFERENCES sales_items(user_id, sales_id, id, sku_id, unit_cost, lot_id);

alter table public.shipment_items add FOREIGN KEY (user_id, sales_id, shipment_id) REFERENCES shipments(user_id, sales_id, id);

alter table public.shipments add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

alter table public.shipments add FOREIGN KEY (user_id, sales_id) REFERENCES sales_orders(user_id, id);

alter table public.suppliers add FOREIGN KEY (user_id) REFERENCES profiles(user_id);

CREATE UNIQUE INDEX inventory_lot_origin ON public.inventory_logs USING btree (user_id, lot_id) WHERE (kind = ANY (ARRAY['receipt'::text, 'return'::text]));
