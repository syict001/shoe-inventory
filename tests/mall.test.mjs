// 客户商城：接单生成的销售单、发给商城的可订双数和进度
import test from "node:test";
import assert from "node:assert/strict";
import { app, shop, stock } from "./helpers.mjs";

const plain = (x) => JSON.parse(JSON.stringify(x));
const order = (d, qty = 3) => ({ id: "o1", no: "KD261224-001", status: "accepting", customer: "新客", phone: "13800138000", recipient: "收货人", address: "沈阳市测试路 1 号", note: "要礼盒", lines: [{ variant_id: d.variants[0].id, qty, price_fen: 9950 }] });

test("接单：生成销售单、客户资料和待发货任务，只生成一次", () => {
  const d = shop(), o = order(d), id = app.acceptMallOrder(d, o, { customerName: "新客" }), s = d.sales.at(-1);
  assert.equal(s.id, id);
  assert.deepEqual([s.status, s.mall_order_no, s.delivery_address, !!s.warehouse_notified_at], ["待发货", o.no, o.address, true]);
  assert.match(s.notes, /KD261224-001.*要礼盒/);
  assert.deepEqual([d.customers[0].phone, d.customers[0].delivery_address], [o.phone, o.address]);
  assert.equal(d.sale_lines[0].unit_price, 99.5);
  assert.equal(stock(d).available, 7);
  assert.throws(() => app.acceptMallOrder(d, o, { customerName: "另一个" }), /已生成销售单/);
  assert.equal(d.sales.length, 1);
});

test("库存不够、客户重名都不生成任何东西", () => {
  const d = shop();
  assert.throws(() => app.acceptMallOrder(d, order(d, 11), { customerName: "新客" }), /库存不足/);
  assert.deepEqual([d.sales.length, d.customers.length], [0, 0]);
  app.acceptMallOrder(d, order(d), { customerName: "新客", notify: false });
  assert.equal(!!d.sales[0].warehouse_notified_at, false);
  const next = { ...order(d, 1), id: "o2", phone: "13900139000" };
  assert.throws(() => app.acceptMallOrder(d, next, { customerName: "新客" }), /同名客户/);
  const match = app.mallCustomerMatch(d, next);
  assert.deepEqual([match.sure, match.near.length], [null, 1], "电话不同，不自动认成同一位");
  assert.equal(app.mallCustomerMatch(d, order(d)).sure.name, "新客");
  app.acceptMallOrder(d, next, { customerId: d.customers[0].id });
  assert.deepEqual([d.customers.length, d.customers[0].phone], [1, "13800138000"], "选已有客户，不改他的资料");
});

test("发给商城的只有编号、尺码和可订双数；进度跟着账本走", () => {
  const d = shop(), items = [{ id: "i1", product_id: d.products[0].id, color: "黑色" }], o = { ...order(d), status: "accepted" };
  app.acceptMallOrder(d, o, { customerName: "新客" });
  assert.deepEqual(plain(app.mallStockRows(d, items)), [{ item: "i1", size: "37", variant_id: d.variants[0].id, qty: 7 }]);
  assert.deepEqual(plain(app.mallProgress(d, [o])), [{ id: "o1", progress: { stage: "待发货", paid: "未付款" } }]);
  app.ship(d, d.sales[0].id);
  app.saveLogistics(d, d.sales[0].id, { ...app.logisticsDefaults(d, d.sales[0].id), carrier: "顺丰", tracking_no: "SF1", date: app.fdate(new Date()) });
  assert.deepEqual(plain(app.mallProgress(d, [o]))[0].progress, { stage: "已发货", paid: "未付款", carrier: "顺丰", tracking_no: "SF1" });
});
