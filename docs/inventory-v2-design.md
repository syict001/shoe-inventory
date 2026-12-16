# 鞋类进销存 V2：页面与数据设计（开发分支草案）

核心流程：采购入库 → 销售出库 → 客户退货 → 审核/验货 → 可售库存恢复；供应商退货另走出库流程。

## 页面
1. 登录/注册：邮箱注册、重复密码、找回密码；体验版与正式版环境分离。
2. 首页：今日入库/销售/退货、库存总数、低库存提醒、待审核退货。
3. 商品：款号、名称、品牌、颜色、尺码、图片；支持搜索、筛选、分页。
4. 采购入库：选择供应商、逐行录入 SKU/数量/成本、批次及备注；提交后增加库存。
5. 销售出库：选择客户、逐行录入 SKU/数量/售价；提交后扣减库存，禁止超卖。
6. 客户退货：按原销售单选择数量和原因、上传图片；审核通过并确认实物可再售后才回库；不合格品隔离。
7. 供应商退货：按采购单退货并扣库存，记录退款/应收状态。
8. 库存查询：按款号/颜色/尺码/仓库筛选；库存流水、盘点调整。
9. 客户/供应商：联系方式、微信备注、备忘录、历史往来；微信一键打开受客户端限制，不能保证直接向群自动发送。
10. 统计：日/月/年销售、毛利、按商品和客户统计，区分退货；不将毛利当净利润。
11. 设置：账号资料、角色权限、数据导出；测试与正式数据独立。

## PostgreSQL / Supabase 表（建议）
- profiles(id uuid PK references auth.users, display_name, role, created_at)
- organizations(id uuid PK, name, created_at)
- memberships(org_id FK, user_id FK, role, PK(org_id,user_id))
- parties(id uuid PK, org_id FK, kind CHECK(customer/supplier), name, phone, wechat_note, memo, created_at)
- products(id uuid PK, org_id FK, style_code, name, brand, memo, unique(org_id,style_code))
- skus(id uuid PK, org_id FK, product_id FK, color, size, barcode, unique(product_id,color,size))
- product_images(id uuid PK, org_id FK, product_id FK, storage_path, sort_order)
- warehouses(id uuid PK, org_id FK, name)
- documents(id uuid PK, org_id FK, doc_no, type CHECK(purchase/sale/customer_return/supplier_return/adjustment), party_id FK NULL, warehouse_id FK, status CHECK(draft/pending/approved/posted/cancelled), source_document_id FK NULL, note, created_by FK, created_at, posted_at, unique(org_id,doc_no))
- document_lines(id uuid PK, org_id FK, document_id FK, sku_id FK, source_line_id FK NULL, qty integer CHECK(qty>0), unit_price numeric(14,2) CHECK(unit_price>=0), unit_cost numeric(14,2) CHECK(unit_cost>=0), condition CHECK(sellable/damaged) NULL)
- inventory_movements(id uuid PK, org_id FK, document_line_id FK, sku_id FK, warehouse_id FK, qty_delta integer NOT NULL CHECK(qty_delta<>0), created_at, unique(document_line_id))
- inventory_balances(org_id FK, warehouse_id FK, sku_id FK, qty integer CHECK(qty>=0), PK(org_id,warehouse_id,sku_id))
- return_reviews(id uuid PK, org_id FK, document_id FK UNIQUE, reviewer_id FK, decision CHECK(approved/rejected), inspected_at, note)
- audit_events(id uuid PK, org_id FK, actor_id FK, entity_type, entity_id, action, created_at, details jsonb)

## Review 结论与强制约束
- 每个业务表都必须有 org_id；启用 RLS，按 memberships 授权，禁止跨租户读写。前端过滤不是安全边界。
- 库存变更只能由数据库事务/受控 RPC 执行：锁定余额、校验非负、插入流水、更新余额、标记 posted，整体原子提交。
- 单据过账幂等：已 posted 的单据不能重复扣/加库存；过账后禁止直接修改或删除，通过冲销单纠错。
- 退货数量不得超过原单已售数量减去此前有效退货数量；并发审核需要行锁或等效约束。
- 退货审核通过不等于可售入库：验货为 damaged 时进入隔离库存，不能直接恢复可售数量。现有 balance 仅表示可售，残次品须扩展独立库存状态或隔离仓。
- 售出时记录成本快照，毛利=净销售额-已售成本，退货同步冲回；税费/运费另行建模。
- 图片放私有 Storage，数据库只存路径；使用受控签名 URL；禁止把密码放自建表。
- 正式/体验版使用独立 Supabase 项目或独立隔离环境，禁止仅靠前端开关隔离。
- 删除测试数据的恢复需求与真实删除冲突：采用软删除/归档并明示恢复策略，不能承诺所有已删数据无条件恢复。
- 需要确认现有 schema 后编写迁移，绝不直接覆盖生产表或清除历史测试数据。

## 开发顺序
A. 盘点现有代码与数据库迁移 → B. 创建向后兼容的 SQL 迁移及 RLS → C. 商品/SKU、客户供应商与库存查询 → D. 采购/销售原子过账 → E. 退货审批与验货 → F. 统计、分页、图片与回归测试 → G. 体验环境发布验证后再考虑正式发布。
