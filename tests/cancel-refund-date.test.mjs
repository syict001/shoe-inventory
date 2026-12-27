// 取消订单、全额退款：退款日期不能早于最后一笔有效收款；不通过时订单和流水都不动
import test from "node:test";
import assert from "node:assert/strict";
import { app, sell, shop, today, token } from "./helpers.mjs";

const shift = (n) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date(Date.now() + n * 864e5));
const receive = (d, id, value, date, n) => app.recordCustomerReceipt(d, id, { value: String(value), date, method: "微信", token: token(n) });
const cancel = (d, id, paid, date) => app.cancelSaleWithConfirmedRefundDate(d, id, "不要了", true, "微信", paid, date);
const refuse = (d, id, paid, date, why = /不能早于最后一笔收款日期/) => {
  const was = JSON.stringify(d);
  assert.throws(() => cancel(d, id, paid, date), why);
  assert.equal(JSON.stringify(d), was, "订单和流水不变");
};
const refunded = (d, id, paid, date) => {
  const count = d.payments.length;
  cancel(d, id, paid, date);
  assert.equal(d.sales.find((s) => s.id === id).status, "已取消");
  assert.equal(d.payments.length, count + 1);
  const last = d.payments.at(-1);
  assert.deepEqual([last.direction, last.amount, last.occurred_on], ["支出", paid, date]);
};

test("跨日多次收款：按最后一笔算，和登记先后无关", () => {
  for (const days of [[-5, -3, -1], [-1, -5, -3]]) {
    const d = shop(), id = sell(d, 3, 100);
    days.forEach((n, i) => receive(d, id, 100, shift(n), i + 1));
    for (const n of [-6, -5, -3, -2]) refuse(d, id, 300, shift(n));
    refunded(d, id, 300, shift(-1));
  }
});

test("同一天多次收款：前一天不行，当天和之后可以", () => {
  for (const n of [-2, 0]) {
    const d = shop(), id = sell(d, 2, 100);
    receive(d, id, 100, shift(-2), 1);
    receive(d, id, 100, shift(-2), 2);
    refuse(d, id, 200, shift(-3));
    refunded(d, id, 200, shift(n));
  }
});

test("撤销的收款不算：撤销最后一笔后，按剩下的最后一笔算", () => {
  const d = shop(), id = sell(d, 3, 100);
  receive(d, id, 100, shift(-5), 1);
  receive(d, id, 100, shift(-3), 2);
  receive(d, id, 100, shift(-1), 3);
  app.voidCustomerReceipt(d, d.payments.at(-1).id, "记错");
  refuse(d, id, 200, shift(-4));
  refuse(d, id, 300, shift(-3), /收款金额已被其他设备修改/); // 撤销前打开的窗口，金额已不对
  refunded(d, id, 200, shift(-3));
});

test("全部撤销后没有钱要退，直接取消，不多记流水", () => {
  const d = shop(), id = sell(d, 1, 100);
  receive(d, id, 100, today, 1);
  app.voidCustomerReceipt(d, d.payments.at(-1).id, "记错");
  const count = d.payments.length;
  cancel(d, id, 0, "");
  assert.deepEqual([d.sales.find((s) => s.id === id).status, d.payments.length], ["已取消", count]);
});

test("日期没填、不存在、晚于今天的也不行；没记实际日期的旧收款按录入那天", () => {
  const d = shop(), id = sell(d, 1, 100);
  receive(d, id, 100, shift(-1), 1);
  for (const [date, why] of [["", /请选择实际收付日期/], ["2026-02-30", /请选择实际收付日期/], [shift(1), /不能晚于今天/]]) refuse(d, id, 100, date, why);
  delete d.payments.at(-1).occurred_on;
  refuse(d, id, 100, shift(-1));
  refunded(d, id, 100, today);
});
