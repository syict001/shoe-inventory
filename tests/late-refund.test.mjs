// 登记退货和收到鞋之间，客户又付了款
import test from "node:test";
import assert from "node:assert/strict";
import { app, shipped, shop, today, token } from "./helpers.mjs";

const cash = (value, n) => ({ value: String(value), date: today, method: "现金", token: token(n) });
const back = (d, refund, line = 0) =>
  app.requestReturn(d, { shipment_line_id: d.shipment_lines[line].id, quantity: 1, reason: "码", refund, resale_price: 60 });
const view = (d) => app.readFinanceBalances(d, app.financeBook(d), app.returnRefundInfo);

test("没付款时登记退货，之后付了全款再收到鞋：能退多付的 100", () => {
  const d = shop(), id = shipped(d, 3, 100), r = back(d, 0);
  app.recordCustomerReceipt(d, id, cash(300, 1));
  app.decide(d, r, true);
  assert.equal(view(d).unconfirmed.length, 0);
  assert.equal(view(d).refunds[0].amount, 10000);
  app.recordConfirmedReturnRefund(d, r, cash(100, 2));
  assert.equal(app.financeBook(d).orders.find((o) => o.id === id).balance, 0);
});

test("中间只付了一部分：没有多付就不退", () => {
  const d = shop(), id = shipped(d, 3, 100), r = back(d, 0);
  app.recordCustomerReceipt(d, id, cash(150, 1));
  app.decide(d, r, true);
  assert.equal(app.returnRefundInfo(d, r).due, 0);
  assert.deepEqual([view(d).receivables[0].amount, view(d).unconfirmed.length], [5000, 0]);
});

test("登记退货前就付清的照旧，两张退货也不会重复退", () => {
  const d = shop(), id = shipped(d, 3, 100);
  app.recordCustomerReceipt(d, id, cash(250, 1));
  const a = back(d, 50), b = back(d, 100);
  app.recordCustomerReceipt(d, id, cash(50, 2));
  app.decide(d, a, true);
  app.decide(d, b, true);
  assert.equal(app.returnRefundInfo(d, a).due + app.returnRefundInfo(d, b).due, 200);
  assert.equal(view(d).unconfirmed.length, 0);
});
