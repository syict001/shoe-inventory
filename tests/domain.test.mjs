// 单项业务规则。运行：node --test
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, token, stock, shop, sell, shipped, balance } from "./helpers.mjs";

test("入库后库存增加", () => assert.deepEqual(stock(shop()), { physical: 10, reserved: 0, available: 10 }));

test("开单只锁定库存，发货才真正扣减", () => {
  const d = shop(), id = sell(d, 3, 99);
  assert.deepEqual(stock(d), { physical: 10, reserved: 3, available: 7 });
  app.notifyWarehouse(d, id); app.ship(d, id);
  assert.deepEqual(stock(d), { physical: 7, reserved: 0, available: 7 });
});

test("不能超卖，失败时账套不变", () => {
  const d = shop(); sell(d, 8, 99); const before = JSON.stringify(d);
  assert.throws(() => sell(d, 3, 99));
  assert.equal(JSON.stringify(d), before);
});

test("没通知库房不能发货，也不能重复发货", () => {
  const d = shop(), id = sell(d, 2, 99);
  assert.throws(() => app.ship(d, id), /必须先通知库房/);
  app.notifyWarehouse(d, id); app.ship(d, id);
  assert.throws(() => app.ship(d, id), /已发货/);
  assert.equal(stock(d).physical, 8);
});

test("取消未发货的单会释放库存", () => {
  const d = shop(), id = sell(d, 4, 99);
  app.cancelSale(d, id, "客户不要了");
  assert.deepEqual(stock(d), { physical: 10, reserved: 0, available: 10 });
});

test("收款减少欠款，不能多收，重复提交不会记两笔", () => {
  const d = shop(), id = sell(d, 2, 99.5);
  assert.equal(balance(d, id), 19900);
  const input = { value: "100.10", date: today, method: "微信", token: token(1) };
  app.recordCustomerReceipt(d, id, input); app.recordCustomerReceipt(d, id, input);
  assert.equal(d.payments.length, 1);
  assert.equal(balance(d, id), 9890);
  assert.throws(() => app.recordCustomerReceipt(d, id, { ...input, value: "98.91", token: token(2) }), /不能超过/);
});

test("撤销付给供货商的误记：待付加回、留原因、不能撤第二次", () => {
  const d = shop(), id = d.purchases[0].id;
  const due = () => app.financeBook(d).orders.find((o) => o.id === id).balance;
  const pay = app.recordFinancePayment(d, "purchase", id, "200", "现金", "", today, token(1));
  assert.equal(due(), 30000);
  assert.throws(() => app.voidSupplierPayment(d, pay, "  "), /撤销原因/);
  app.voidSupplierPayment(d, pay, "写错单");
  assert.equal(due(), 50000);
  assert.equal(d.payments[0].void_reason, "写错单");
  assert.throws(() => app.voidSupplierPayment(d, pay, "再撤"), /不能撤销/);
  assert.throws(() => app.recordFinancePayment(d, "purchase", id, "200", "现金", "", today, token(1)), /已处理/);
  assert.equal(stock(d).physical, 10);
});

test("付款撤销不能用在客户收款上", () => {
  const d = shop(), id = sell(d, 1, 100, 100);
  assert.throws(() => app.voidSupplierPayment(d, d.payments.find((p) => p.sale_id === id).id, "错"), /不能撤销/);
});

test("收到退货后库存加回；不能退得比发货多", () => {
  const d = shop(); shipped(d, 3, 99);
  const line = d.shipment_lines[0].id;
  const values = { shipment_line_id: line, quantity: 2, reason: "尺码不合", refund: 0, resale_price: 80 };
  assert.throws(() => app.requestReturn(d, { ...values, quantity: 4 }));
  const id = app.requestReturn(d, values);
  assert.equal(stock(d).physical, 7, "审核前不加库存");
  app.decide(d, id, true);
  assert.equal(stock(d).physical, 9);
  assert.throws(() => app.decide(d, id, true), /已处理/);
});

test("退款不能超过应退金额", () => {
  const d = shop(), sale = shipped(d, 2, 100);
  app.recordCustomerReceipt(d, sale, { value: "200", date: today, method: "现金", token: token(3) });
  const id = app.requestReturn(d, { shipment_line_id: d.shipment_lines[0].id, quantity: 1, reason: "质量问题", refund: 100, resale_price: 60 });
  app.decide(d, id, true);
  const refund = { value: "100", date: today, method: "现金", token: token(4) };
  assert.throws(() => app.recordConfirmedReturnRefund(d, id, { ...refund, value: "100.01" }));
  app.recordConfirmedReturnRefund(d, id, refund);
  assert.throws(() => app.recordConfirmedReturnRefund(d, id, { ...refund, token: token(5) }), /已退完/);
});
