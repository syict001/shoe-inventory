// 期初账：老库存、客户旧欠款、欠供货商的旧账。
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, token, shop, sell, stock } from "./helpers.mjs";

const cash = (value, n) => ({ value: String(value), date: today, method: "现金", token: token(n) });
const old = (x = {}) => ({ supplier: "供货商", sku: "旧1", name: "", color: "黑", category: "女鞋", cost: "40", sizes: [{ size: "37", qty: 6 }, { size: "38", qty: "" }], ...x });
const order = (d, id) => app.financeBook(d).orders.find((o) => o.id === id);
const month = (d, side) => app.buildMonthlyStatement(d, app.financeBook(d), today.slice(0, 7), today, { day: app.fdate, isDate: app.isCashDate, add: app.addCents }).sides[side];
const period = (d) => app.financePeriod(app.financeBook(d), today, today);

test("老库存能卖，有成本，但没有应付，也不算本期进货", () => {
  const d = shop(), before = period(d).purchases, id = app.addOpeningStock(d, old({ costEstimated: true }));
  assert.equal(stock(d).physical, 16);
  assert.equal(order(d, id), undefined);
  assert.equal(period(d).purchases, before);
  assert.equal(month(d, "supplier").closing, 50000, "只有正常进货的应付");
  assert.throws(() => app.recordFinancePayment(d, "purchase", id, "1", "现金", "", today, token(1)), /单据不存在/);
  const v = d.variants.at(-1);
  app.sale(d, { customer: "客", lines: [{ variant_id: v.id, qty: 2, price: 100 }], paid: 0, delivery: { recipient: "收", phone: "13800138000", delivery_address: "址" } });
  const s = d.sales.at(-1).id; app.notifyWarehouse(d, s); app.ship(d, s);
  assert.equal(period(d).grossProfit, 12000);
  assert.throws(() => app.voidOpening(d, "purchase", id, "错"), /开过销售单/);
  assert.match(d.purchases.at(-1).doc_no, /^QC-\d{6}-001$/);
});

test("期初单号不占进货单号，不会重复", () => {
  const d = shop();
  app.addOpeningStock(d, old()); app.addOpeningStock(d, old({ color: "白" })); app.addOpeningDebt(d, "supplier", { party: "供货商", amount: "5" });
  app.purchase(d, { supplier: "供货商", lines: [{ sku: "A1", name: "短靴", brand: "", color: "黑色", category: "女鞋", size: "37", qty: 1, cost: 50 }], paid: 0 });
  assert.deepEqual(d.purchases.map((p) => p.doc_no.replace(/-\d{6}-/, "")), ["JH001", "QC001", "QC002", "QC003", "JH002"]);
});

test("客户旧欠款：能收款、能撤销，不算本期销售，也没有毛利", () => {
  const d = shop(), id = app.addOpeningDebt(d, "customer", { party: "老客户", amount: "300.50" });
  assert.equal(order(d, id).balance, 30050);
  const row = month(d, "customer").rows[0];
  assert.deepEqual([row.opening, row.newOrders, row.closing], [30050, 0, 30050]);
  assert.deepEqual([period(d).sales, period(d).grossProfit, period(d).received], [0, 0, 0]);
  const pay = app.recordCustomerReceipt(d, id, cash(100, 1));
  assert.equal(order(d, id).balance, 20050);
  assert.equal(period(d).received, 10000);
  assert.throws(() => app.voidOpening(d, "sale", id, "错"), /收款/);
  assert.throws(() => app.recordCustomerReceipt(d, id, cash(300, 2)), /不能超过/);
  app.voidCustomerReceipt(d, pay, "记错");
  app.voidOpening(d, "sale", id, "录错");
  assert.deepEqual([order(d, id).balance, month(d, "customer").closing, app.openingSummary(d).receivable, period(d).cancelledSales], [0, 0, 0, 0]);
  assert.throws(() => app.recordCustomerReceipt(d, id, cash(1, 3)), /已取消/);
  assert.equal(stock(d).reserved, 0);
});

test("欠供货商的旧账：能付款，不增加库存", () => {
  const d = shop(), id = app.addOpeningDebt(d, "supplier", { party: "老供货商", amount: "800" });
  assert.equal(stock(d).physical, 10);
  app.recordFinancePayment(d, "purchase", id, "300", "现金", "", today, token(1));
  assert.equal(order(d, id).balance, 50000);
  const row = month(d, "supplier").rows.find((r) => r.party === "老供货商");
  assert.deepEqual([row.opening, row.newOrders, row.paid, row.closing], [80000, 0, 30000, 50000]);
  assert.throws(() => app.voidOpening(d, "purchase", id, "错"), /付款记录/);
});

test("不记得供货商的老库存，以后可以从任何一家进同款", () => {
  const buy = (d) => app.purchase(d, { supplier: "新供货商", lines: [{ sku: "旧1", name: "鞋", brand: "", color: "黑", category: "女鞋", size: "37", qty: 3, cost: 45 }], paid: 0 });
  const a = shop(); app.addOpeningStock(a, old({ supplierUnknown: true })); buy(a);
  assert.equal(stock(a).physical, 19);
  const b = shop(); app.addOpeningStock(b, old());
  assert.throws(() => buy(b), /已绑定其他供货商/);
});

test("锁定后不能加也不能作废；解锁要写原因并留记录", () => {
  const d = shop(), id = app.addOpeningStock(d, old()), debt = app.addOpeningDebt(d, "customer", { party: "客", amount: "10" });
  app.lockOpening(d);
  for (const f of [() => app.addOpeningStock(d, old({ color: "红" })), () => app.addOpeningDebt(d, "customer", { party: "客", amount: "1" }), () => app.voidOpening(d, "purchase", id, "错"), () => app.voidPurchase(d, id, "错"), () => app.voidOpening(d, "sale", debt, "错"), () => app.lockOpening(d)]) assert.throws(f, /已经锁定/);
  app.recordCustomerReceipt(d, debt, cash(10, 1)); // 锁定不影响收旧欠款
  assert.throws(() => app.unlockOpening(d, " "), /解锁原因/);
  app.unlockOpening(d, "漏了一款");
  app.voidOpening(d, "purchase", id, "错");
  assert.equal(stock(d).physical, 10);
  assert.deepEqual(d.shops[0].opening_log.map((x) => x.action), ["lock", "unlock"]);
});

test("填错的期初会被拒绝，账不变", () => {
  const d = shop(), before = JSON.stringify(d);
  for (const [x, m] of [[{ sizes: [] }, /至少填一个尺码/], [{ cost: "0" }, /大于零/], [{ cost: "1.234" }, /两位小数/], [{ sizes: [{ size: "37", qty: 1.5 }] }, /正整数/], [{ sizes: [{ size: "37", qty: 1 }, { size: "37", qty: 2 }] }, /只填一次/], [{ supplier: "" }, /名称/]]) assert.throws(() => app.addOpeningStock(d, old(x)), m);
  for (const amount of ["", "0", "-5", "1.234", "abc"]) assert.throws(() => app.addOpeningDebt(d, "customer", { party: "客", amount }), /金额/);
  assert.equal(JSON.stringify(d), before);
});
