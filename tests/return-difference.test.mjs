// 退货差额：鞋退了，商量好有一部分钱不退。
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, token, shop, shipped, balance } from "./helpers.mjs";

const cash = (value, n) => ({ value: String(value), date: today, method: "现金", token: token(n) });
const ask = (d, x = {}) => app.requestReturn(d, { shipment_line_id: d.shipment_lines[0].id, quantity: 1, reason: "不合脚", refund: 0, resale_price: 60, ...x });
const pending = (d) => { const v = app.readFinanceBalances(d, app.financeBook(d), app.returnRefundInfo); return [v.refunds.length, v.unconfirmed.length]; };
const period = (d) => app.financePeriod(app.financeBook(d), today, today);
const month = (d) => app.buildMonthlyStatement(d, app.financeBook(d), today.slice(0, 7), today, { day: app.fdate, isDate: app.isCashDate, add: app.addCents }).sides.customer;
const paidOrder = (paid, qty = 1) => { const d = shop(), id = shipped(d, qty, 100); if (paid) app.recordCustomerReceipt(d, id, cash(paid, 1)); return [d, id]; };

test("登记退货时就说好退90：少的10要写原因，退完90就结清", () => {
  const [d, sale] = paidOrder(100);
  assert.throws(() => ask(d, { refund: 90 }), /计划退款少了/);
  assert.throws(() => ask(d, { refund: 90, kept: "10" }), /差额原因/);
  assert.throws(() => ask(d, { refund: 95, kept: "10", kept_reason: "鞋底脏" }), /核对计划退款/);
  const id = ask(d, { refund: 90, kept: "10", kept_reason: "鞋底脏" });
  assert.equal(period(d).returnKept, 0, "没收到鞋不算");
  app.decide(d, id, true);
  assert.deepEqual(pending(d), [1, 0]);
  app.recordConfirmedReturnRefund(d, id, cash(90, 2));
  assert.deepEqual([balance(d, sale), ...pending(d)], [0, 0, 0]);
  assert.deepEqual([period(d).returnKept, period(d).grossProfit], [1000, 0], "差额单列，毛利不变");
  assert.deepEqual([month(d).credits, month(d).closing], [9000, 0]);
});

test("收到鞋才谈少退：先退90，剩下的不退了；点错能撤销", () => {
  const [d, sale] = paidOrder(100), id = ask(d, { refund: 100 });
  assert.throws(() => app.addReturnDifference(d, id, "10", "脏"), /先确认收到鞋/);
  app.decide(d, id, true);
  app.recordConfirmedReturnRefund(d, id, cash(90, 2));
  assert.deepEqual(pending(d), [1, 0]);
  for (const [v, r, m] of [["10.01", "脏", /不能超过尚未退/], ["10", " ", /差额原因/], ["0", "脏", /大于零/], ["1.234", "脏", /两位小数/]]) assert.throws(() => app.addReturnDifference(d, id, v, r), m);
  app.addReturnDifference(d, id, "10", "鞋底脏");
  assert.deepEqual([balance(d, sale), ...pending(d), app.returnRefundInfo(d, id).status], [0, 0, 0, "已登记退款"]);
  assert.throws(() => app.recordConfirmedReturnRefund(d, id, cash(10, 3)), /已退完/);
  app.voidReturnDifference(d, id, "点错");
  assert.deepEqual([balance(d, sale), period(d).returnKept, app.returnRefundInfo(d, id).due], [-1000, 0, 10]);
  assert.throws(() => app.voidReturnDifference(d, id, "点错"), /没有可以撤销/);
});

test("客户没付钱，退了鞋仍要付10：欠款从100变10，付清后结清", () => {
  for (const late of [false, true]) {
    const [d, sale] = paidOrder(0), id = ask(d, late ? {} : { kept: "10", kept_reason: "鞋底脏" });
    app.decide(d, id, true);
    if (late) app.addReturnDifference(d, id, "10", "鞋底脏");
    assert.equal(balance(d, sale), 1000);
    assert.deepEqual(pending(d), [0, 0]);
    app.recordCustomerReceipt(d, sale, cash(10, 1));
    assert.equal(balance(d, sale), 0);
    assert.equal(period(d).returnKept, 1000);
  }
});

test("只付一部分、分两次退，应退都算得对", () => {
  const [d, sale] = paidOrder(150, 2), line = d.shipment_lines[0].id;
  assert.equal(app.expectedReturnRefund(d, line, 1), 5000);
  const first = ask(d, { refund: 45, kept: "5", kept_reason: "脏" });
  app.decide(d, first, true); app.recordConfirmedReturnRefund(d, first, cash(45, 2));
  assert.equal(app.expectedReturnRefund(d, line, 1), 10000);
  const second = ask(d, { refund: 100 });
  app.decide(d, second, true); app.recordConfirmedReturnRefund(d, second, cash(100, 3));
  assert.deepEqual([balance(d, sale), ...pending(d)], [0, 0, 0]);
  assert.throws(() => app.addReturnDifference(d, second, "100.01", "脏"), /原售价/);
});

test("待收货时能改差额；拒绝的退货不算差额", () => {
  const [d, sale] = paidOrder(100), id = ask(d, { refund: 90, kept: "10", kept_reason: "脏" });
  const edit = (x) => app.editPendingReturn(d, id, { shipment_line_id: d.shipment_lines[0].id, quantity: 1, reason: "不合脚", resale_price: 60, ...x }, app.returnDraftToken(d.returns[0], d.return_lines[0]));
  edit({ refund: 80, kept: "20", kept_reason: "很脏" });
  assert.equal(app.returnRefundInfo(d, id).kept, 20);
  edit({ refund: 100 });
  assert.equal(app.returnRefundInfo(d, id).kept, 0);
  edit({ refund: 90, kept: "10", kept_reason: "脏" });
  app.decide(d, id, false);
  assert.deepEqual([balance(d, sale), period(d).returnKept], [0, 0]);
});

test("锁定月份里的差额不能撤销", () => {
  const [d] = paidOrder(100), id = ask(d, { refund: 100 });
  app.decide(d, id, true); app.addReturnDifference(d, id, "10", "脏");
  const [y, m] = today.split("-").map(Number), next = m === 12 ? `${y + 1}-01-05` : `${y}-${String(m + 1).padStart(2, "0")}-05`;
  app.closeMonth(d, today.slice(0, 7), next);
  const after = structuredClone(d); app.voidReturnDifference(after, id, "错");
  assert.throws(() => app.checkClosedMonths(d, after, next), /已月结锁定/);
});
