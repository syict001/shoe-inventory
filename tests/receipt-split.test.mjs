// 客户一次付一笔钱，从最早的单开始自动分。
import test from "node:test";
import assert from "node:assert/strict";
import { app, balance, sell, shop } from "./helpers.mjs";

const setup = (prices = [280, 200, 200]) => {
  const d = shop(),
    ids = prices.map((p) => sell(d, 1, p));
  ids.forEach((id, i) => (d.sales.find((s) => s.id === id).created_at = `2026-12-0${i + 1}T03:00:00.000Z`));
  return { d, ids };
};
const pay = (d, ids, value, extra = {}) => {
  const plan = app.planCustomerReceipt(d, ids, Math.round(value * 100)).rows.filter((x) => x.part).map((x) => [x.id, x.part]);
  return { value: String(value), date: "2026-12-05", method: "微信", notes: "", token: "token-token-token-1", plan, ...extra };
};

test("付 400：第一张 280 结清，第二张记 120，第三张不动", () => {
  const { d, ids } = setup();
  app.recordCustomerReceiptAuto(d, [ids[2], ids[0], ids[1]], pay(d, ids, 400));
  assert.deepEqual(ids.map((id) => balance(d, id)), [0, 8000, 20000]);
  assert.deepEqual(d.payments.filter((p) => p.receipt_batch).map((p) => Number(p.amount)), [280, 120]);
});

test("正好付清、只够第一张、带分的金额都分得准", () => {
  for (const [value, left] of [[680, [0, 0, 0]], [100, [18000, 20000, 20000]], [280.01, [0, 19999, 20000]]]) {
    const { d, ids } = setup();
    app.recordCustomerReceiptAuto(d, ids, pay(d, ids, value));
    assert.deepEqual(ids.map((id) => balance(d, id)), left);
  }
});

test("超过共欠、金额不对、日期不对，一笔都不记", () => {
  const { d, ids } = setup(), before = JSON.stringify(d);
  assert.throws(() => app.recordCustomerReceiptAuto(d, ids, pay(d, ids, 680.01)), /不能超过/);
  assert.throws(() => app.recordCustomerReceiptAuto(d, ids, pay(d, ids, 400, { value: "0" })), /大于零/);
  assert.throws(() => app.recordCustomerReceiptAuto(d, ids, pay(d, ids, 400, { date: "2999-01-01" })));
  assert.equal(JSON.stringify(d), before);
});

test("重复提交不会记两遍；别人刚收过款要重新核对", () => {
  const { d, ids } = setup(), input = pay(d, ids, 400);
  app.recordCustomerReceiptAuto(d, ids, input);
  app.recordCustomerReceiptAuto(d, ids, input);
  assert.equal(d.payments.filter((p) => p.receipt_batch).length, 2);
  const other = setup(), old = pay(other.d, other.ids, 400);
  app.recordCustomerReceipt(other.d, other.ids[0], { ...old, value: "50", token: "token-token-token-9" });
  assert.throws(() => app.recordCustomerReceiptAuto(other.d, other.ids, old), /刚刚有变化/);
});

test("不同客户的单不能放在一起分；撤销其中一笔只影响那一张", () => {
  const { d, ids } = setup();
  const [first] = app.recordCustomerReceiptAuto(d, ids, pay(d, ids, 400));
  app.voidCustomerReceipt(d, first, "记错");
  assert.deepEqual(ids.map((id) => balance(d, id)), [28000, 8000, 20000]);
  app.sale(d, { customer: "别人", lines: [{ variant_id: d.variants[0].id, qty: 1, price: 10 }], paid: 0, delivery: { recipient: "收", phone: "13800138000", delivery_address: "地址1号" } });
  const mixed = [...ids, d.sales.at(-1).id];
  assert.throws(() => app.recordCustomerReceiptAuto(d, mixed, pay(d, mixed, 5, { token: "token-token-token-2" })), /未核实/);
});
