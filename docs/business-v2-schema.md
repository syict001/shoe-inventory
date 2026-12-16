# 鞋业进销存 V2（设计草案，未迁移）

保留现有 inventory_vault 和 shoe_demo_log，不删除数据，不改变发布地址。正式版与体验版隔离。原加密数据不得自动解密或迁移；需确认共享员工权限与加密方案。

| 表 | 关键字段 |
|---|---|
| shops | id, name, environment |
| shop_members | shop_id, user_id, role |
| products | id, shop_id, sku, name |
| variants | id, shop_id, product_id, color, size |
| suppliers | id, shop_id, name, contact, notes |
| customers | id, shop_id, name, contact, notes |
| purchases | id, shop_id, supplier_id, created_at |
| purchase_lines | id, shop_id, purchase_id, variant_id, qty, unit_cost |
| sales | id, shop_id, customer_id, status, created_at |
| sale_lines | id, shop_id, sale_id, variant_id, qty, unit_price |
| shipments | id, shop_id, sale_id, status, shipped_at |
| shipment_lines | id, shop_id, shipment_id, sale_line_id, qty |
| returns | id, shop_id, sale_id, status, created_at |
| return_lines | id, shop_id, return_id, shipment_line_id, qty, refund_amount |
| inventory_movements | id, shop_id, variant_id, purchase_line_id, shipment_line_id, return_line_id, qty_delta, condition, created_at |
| payments | id, shop_id, sale_id, purchase_id, return_id, amount, direction, created_at |
| attachments | id, shop_id, business_type, business_id, storage_path |
| notification_settings | id, shop_id, enabled, group_name, secret_reference |
| notification_outbox | id, shop_id, sale_id, event_type, idempotency_key, status, attempts, sent_at |

所有业务关联使用同商家复合外键；库存锁定与出库事务原子化，禁止负库存和重复扣减；批次追踪，退货关联原发货并保留原成本，退货再次销售通过库存流水关联退货来源。已确认业务通过冲销更正。对账、历史价格由查询计算，不重复手录。附件选填，私有存储，按商家授权。通知仅支持已配置的企业微信群机器人，密钥服务端保存，失败可重试但不得重复开单。正式数据迁移、RLS、权限、加密、并发及端到端测试未完成，不可视为已上线。
