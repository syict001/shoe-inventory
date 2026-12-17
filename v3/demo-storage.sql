-- Apply only to the V3 demo backend. No production tables, auth settings or rows touched.
create schema if not exists inventory_v3_demo_private;
revoke all on schema inventory_v3_demo_private from public, anon, authenticated;

create table if not exists inventory_v3_demo_private.workspace (
  id integer primary key check (id = 1),
  revision bigint not null default 1 check (revision >= 1),
  payload jsonb not null,
  write_id uuid,
  previous_payload jsonb,
  previous_write_id uuid,
  updated_at timestamptz not null default '-infinity'
);
alter table inventory_v3_demo_private.workspace enable row level security;
revoke all on inventory_v3_demo_private.workspace from public, anon, authenticated;

create or replace function inventory_v3_demo_private.read_state(p_revision bigint)
returns jsonb language sql stable security definer set search_path = ''
as $fn$
  select case when revision=p_revision then jsonb_build_object('revision',revision)
      else jsonb_build_object('revision',revision,'payload',payload,'write_id',write_id) end
  from inventory_v3_demo_private.workspace where id=1
$fn$;

create or replace function inventory_v3_demo_private.write_state(p_expected bigint, p_write_id uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $fn$
declare
  allowed text[] := array['shops','shop_members','products','variants','suppliers','customers','purchases','purchase_lines','sales','sale_lines','shipments','shipment_lines','returns','return_lines','inventory_movements','payments','attachments','notification_settings','notification_outbox'];
  current_state inventory_v3_demo_private.workspace%rowtype;
  collection text;
  record_count integer := 0;
begin
  if p_expected is null or p_expected<1 or p_write_id is null
     or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>3200000 then
    return jsonb_build_object('status','invalid');
  end if;
  if (select count(*) from jsonb_object_keys(p_payload))<>array_length(allowed,1) then
    return jsonb_build_object('status','invalid');
  end if;
  foreach collection in array allowed loop
    if jsonb_typeof(p_payload->collection) is distinct from 'array' then
      return jsonb_build_object('status','invalid');
    end if;
    record_count := record_count + jsonb_array_length(p_payload->collection);
    if record_count>5000 or exists(select 1 from jsonb_array_elements(p_payload->collection) row_data where jsonb_typeof(row_data)<>'object') then
      return jsonb_build_object('status','invalid');
    end if;
  end loop;
  if jsonb_array_length(p_payload->'shops')<>1 or (p_payload->'shops'->0->>'id') is distinct from 'demo-shop'
     or (p_payload->'shops'->0->>'environment') is distinct from 'demo' then
    return jsonb_build_object('status','invalid');
  end if;
  select * into current_state from inventory_v3_demo_private.workspace where id=1 for update;
  if not found then return jsonb_build_object('status','invalid'); end if;
  if current_state.revision<>p_expected then return jsonb_build_object('status','conflict'); end if;
  if clock_timestamp()-current_state.updated_at<interval '1 second' then return jsonb_build_object('status','rate'); end if;
  update inventory_v3_demo_private.workspace
  set payload=p_payload, previous_payload=current_state.payload, previous_write_id=current_state.write_id,
      write_id=p_write_id, revision=p_expected+1, updated_at=clock_timestamp()
  where id=1;
  return jsonb_build_object('status','saved','revision',p_expected+1);
end
$fn$;

-- Public read/write access is intentional for synthetic trial data only.
-- These helpers can touch just the single trial row, and are outside the Data API schemas.
revoke all on function inventory_v3_demo_private.read_state(bigint) from public, anon, authenticated;
revoke all on function inventory_v3_demo_private.write_state(bigint,uuid,jsonb) from public, anon, authenticated;
grant usage on schema inventory_v3_demo_private to anon, authenticated;
grant execute on function inventory_v3_demo_private.read_state(bigint) to anon, authenticated;
grant execute on function inventory_v3_demo_private.write_state(bigint,uuid,jsonb) to anon, authenticated;

create or replace function public.inventory_v3_demo_read(p_revision bigint)
returns jsonb language sql stable security invoker set search_path = ''
as $fn$ select inventory_v3_demo_private.read_state(p_revision) $fn$;
create or replace function public.inventory_v3_demo_write(p_expected bigint, p_write_id uuid, p_payload jsonb)
returns jsonb language sql volatile security invoker set search_path = ''
as $fn$ select inventory_v3_demo_private.write_state(p_expected,p_write_id,p_payload) $fn$;
revoke all on function public.inventory_v3_demo_read(bigint) from public, anon, authenticated;
revoke all on function public.inventory_v3_demo_write(bigint,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.inventory_v3_demo_read(bigint) to anon, authenticated;
grant execute on function public.inventory_v3_demo_write(bigint,uuid,jsonb) to anon, authenticated;

insert into inventory_v3_demo_private.workspace(id,payload) values (1,$seed${"shops":[{"id":"demo-shop","name":"演示档口","environment":"demo"}],"shop_members":[],"products":[{"id":"734dbc1a-84cf-45e1-9147-d30fd4ebff36","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.888Z","sku":"BL101","name":"轻便跑鞋"},{"id":"dcd2a194-3d23-4297-b823-1a77729541fd","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","sku":"BL102","name":"休闲板鞋"}],"variants":[{"id":"489ae401-0aee-43bf-9705-d6dbfe331390","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.888Z","product_id":"734dbc1a-84cf-45e1-9147-d30fd4ebff36","color":"黑色","size":"40"},{"id":"38f69441-e77f-4ec9-8758-ca818abbb854","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","product_id":"734dbc1a-84cf-45e1-9147-d30fd4ebff36","color":"黑色","size":"41"},{"id":"6049bd44-85ee-4a8d-864a-cbeaf4aa1723","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","product_id":"dcd2a194-3d23-4297-b823-1a77729541fd","color":"白色","size":"39"}],"suppliers":[{"id":"d5ea3497-2e8f-4731-a4c7-e23e45448c8d","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.885Z","name":"示例供货商","contact":"","notes":""}],"customers":[{"id":"0f2a04dc-0708-4e81-9df5-66c5f1779c2c","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","name":"示例客户","contact":"","notes":""}],"purchases":[{"id":"05bb6755-c139-45be-bf84-e3bc72b35814","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.888Z","supplier_id":"d5ea3497-2e8f-4731-a4c7-e23e45448c8d","notes":""}],"purchase_lines":[{"id":"e5597a62-b3e1-4f76-a98c-ba36d7a7b95e","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.888Z","purchase_id":"05bb6755-c139-45be-bf84-e3bc72b35814","variant_id":"489ae401-0aee-43bf-9705-d6dbfe331390","qty":100,"unit_cost":55},{"id":"606c2a9a-ea87-4e0f-96df-cb7b92d8328e","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","purchase_id":"05bb6755-c139-45be-bf84-e3bc72b35814","variant_id":"38f69441-e77f-4ec9-8758-ca818abbb854","qty":80,"unit_cost":55},{"id":"9933fcc3-a5d7-4fc6-9a94-82b716de6156","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","purchase_id":"05bb6755-c139-45be-bf84-e3bc72b35814","variant_id":"6049bd44-85ee-4a8d-864a-cbeaf4aa1723","qty":60,"unit_cost":48}],"sales":[{"id":"e8d375b2-11b2-40c2-ba27-abef5f2d9b8c","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","customer_id":"0f2a04dc-0708-4e81-9df5-66c5f1779c2c","status":"待发货","notes":"示例配货单","recipient":"","phone":"","delivery_address":""}],"sale_lines":[{"id":"d2ebf15a-8951-4cb1-9c2f-e5efaca1fff0","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.890Z","sale_id":"e8d375b2-11b2-40c2-ba27-abef5f2d9b8c","variant_id":"489ae401-0aee-43bf-9705-d6dbfe331390","lot_id":"e5597a62-b3e1-4f76-a98c-ba36d7a7b95e","qty":12,"unit_price":89,"unit_cost":55,"condition":"正品"}],"shipments":[],"shipment_lines":[],"returns":[],"return_lines":[],"inventory_movements":[{"id":"b5fefeb0-c5db-4cd5-a7dc-fc64aa6390f8","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","lot_id":"e5597a62-b3e1-4f76-a98c-ba36d7a7b95e","variant_id":"489ae401-0aee-43bf-9705-d6dbfe331390","purchase_line_id":"e5597a62-b3e1-4f76-a98c-ba36d7a7b95e","qty_delta":100,"unit_cost":55,"condition":"正品"},{"id":"a0ef298f-4e31-4241-a3bf-d39a6a8cc5c1","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","lot_id":"606c2a9a-ea87-4e0f-96df-cb7b92d8328e","variant_id":"38f69441-e77f-4ec9-8758-ca818abbb854","purchase_line_id":"606c2a9a-ea87-4e0f-96df-cb7b92d8328e","qty_delta":80,"unit_cost":55,"condition":"正品"},{"id":"75ed3cfe-a4a8-487c-bd4f-8061c23ebcfa","shop_id":"demo-shop","created_at":"2026-12-17T04:45:42.889Z","lot_id":"9933fcc3-a5d7-4fc6-9a94-82b716de6156","variant_id":"6049bd44-85ee-4a8d-864a-cbeaf4aa1723","purchase_line_id":"9933fcc3-a5d7-4fc6-9a94-82b716de6156","qty_delta":60,"unit_cost":48,"condition":"正品"}],"payments":[],"attachments":[],"notification_settings":[],"notification_outbox":[]}$seed$::jsonb) on conflict(id) do nothing;
notify pgrst, 'reload schema';
