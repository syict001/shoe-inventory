// 客户对账单：每天买、退、收、欠，和客户欠款、按月对账对得上
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, token, shop, shipped, balance } from "./helpers.mjs";

const cash = (value, n) => ({ value: String(value), date: today, method: "现金", token: token(n) });
const back = (d, line, quantity, refund = 0) => app.requestReturn(d, { shipment_line_id: line, quantity, reason: "不合脚", refund, resale_price: 60 });
const statement = (d, from = today, to = today) => app.buildCustomerStatement(d, app.financeBook(d), { from, to });
const plain = (x) => JSON.parse(JSON.stringify(x));

test("买十双退两双，先付500：实际8双，还欠300", () => {
  const d = shop(), id = shipped(d, 10, 100);
  app.recordCustomerReceipt(d, id, cash(500, 1));
  const r = back(d, d.shipment_lines[0].id, 2);
  assert.equal(statement(d).customers[0].back, 0, "没收到鞋不算退");
  const waiting = () => statement(d).more(statement(d).customers[0].id).waiting;
  assert.deepEqual(plain(waiting().map((x) => [x.id, x.qty])), [[r, 2]], "列为待确认收货");
  app.decide(d, r, true);
  const [c] = statement(d).customers, [day] = c.days;
  assert.deepEqual([c.opening, c.bought, c.back, c.sales, c.returned, c.paid, c.closing], [0, 10, 2, 100000, 20000, 50000, 30000]);
  assert.deepEqual(plain(day.events.map((x) => [x.type, x.bought, x.back, x.movement])), [["new", 10, 0, 100000], ["credit", 0, 2, -20000], ["paid", 0, 0, -50000]]);
  assert.equal(waiting().length, 0);
  assert.deepEqual([day.events[0].returned, day.events[0].left], [2, 30000], "原单标明已退几双、还没收多少");
  assert.match(day.events[1].goods[0].sizes, /×2$/);
  assert.deepEqual([day.closing, balance(d, id)], [30000, 30000], "和客户欠款一致");
});

test("隔天接着算：昨天的欠款变成今天的“之前欠”", () => {
  const d = shop(), id = shipped(d, 10, 100), before = (n) => new Date(Date.parse(today + "T04:00:00Z") - n * 86400000).toISOString();
  d.sales.find((s) => s.id === id).created_at = before(1);
  app.recordCustomerReceipt(d, id, cash(400, 1));
  const yesterday = before(1).slice(0, 10);
  const [now] = statement(d).customers;
  assert.deepEqual([now.opening, now.bought, now.paid, now.closing], [100000, 0, 40000, 60000]);
  assert.deepEqual(plain(statement(d).more(now.id).unpaid), [{ id, date: yesterday, left: 60000 }], "之前没结清的单也找得到");
  const [both] = statement(d, yesterday).customers;
  assert.deepEqual(plain(both.days.map((x) => [x.date, x.opening, x.closing])), [[yesterday, 0, 100000], [today, 100000, 60000]]);
});

test("付清后退货：先显示多收，退了钱就归零", () => {
  const d = shop(), id = shipped(d, 10, 100);
  app.recordCustomerReceipt(d, id, cash(1000, 1));
  const r = back(d, d.shipment_lines[0].id, 2, 200);
  app.decide(d, r, true);
  assert.equal(statement(d).customers[0].closing, -20000);
  app.recordConfirmedReturnRefund(d, r, cash(200, 2));
  const [c] = statement(d).customers;
  assert.deepEqual([c.refunds, c.closing], [20000, 0]);
});

test("取消整单：双数和钱都冲掉", () => {
  const d = shop(), v = d.variants[0].id;
  const id = app.sale(d, { customer: "取消客", lines: [{ variant_id: v, qty: 3, price: 100 }], paid: 0, delivery: { recipient: "收", phone: "13800138000", delivery_address: "沈阳" } });
  app.cancelSale(d, id, "不要了");
  const c = statement(d).customers.find((x) => x.party === "取消客");
  assert.deepEqual([c.bought, c.back, c.cancelled, c.voided, c.closing], [3, 0, 3, 30000, 0], "取消不算退货");
});

test("每一项加减起来正好是客户欠款：销售、退货差额、退款、取消都有", () => {
  const d = shop(), id = shipped(d, 5, 100);
  app.recordCustomerReceipt(d, id, cash(500, 1));
  const r = app.requestReturn(d, { shipment_line_id: d.shipment_lines[0].id, quantity: 2, reason: "旧", refund: 180, kept: "20", kept_reason: "鞋底脏", resale_price: 60 });
  app.decide(d, r, true);
  app.recordConfirmedReturnRefund(d, r, cash(100, 2));
  const [c] = statement(d).customers;
  assert.deepEqual([c.returned, c.refunds, c.closing], [18000, 10000, -8000]);
  assert.equal(c.opening + c.sales - c.returned - c.voided - c.paid + c.refunds, c.closing);
});

const debt = (d, value, party = "客户") => app.addOpeningDebt(d, "customer", { party, amount: String(value) });

test("当天录入期初欠款 100，再销售 240：共欠 340，不能把期初算两遍", () => {
  const d = shop();
  shipped(d, 2, 120);
  debt(d, 100);
  const [c] = statement(d).customers, [day] = c.days, [long] = statement(d, "2000-01-01").customers;
  for (const x of [c, day, long]) assert.deepEqual([x.opening, x.sales, x.closing], [10000, 24000, 34000], "期初不算当天销售");
  assert.equal(app.buildMonthlyStatement(d, app.financeBook(d), today.slice(0, 7), today, { day: app.fdate, isDate: app.isCashDate, add: app.addCents }).sides.customer.closing, 34000, "和按月对账一致");
});

test("期初欠款收了一部分、作废，结余都对，也不影响净销售", () => {
  const d = shop();
  debt(d, 100);
  const id = d.sales.at(-1).id;
  app.recordCustomerReceipt(d, id, cash(30, 1));
  assert.deepEqual([statement(d).customers[0].paid, statement(d).customers[0].closing], [3000, 7000]);
  const e = shop();
  debt(e, 100);
  app.voidOpening(e, "sale", e.sales.at(-1).id, "录错");
  const [c] = statement(e).customers;
  assert.deepEqual([c.opening, c.dropped, c.sales, c.voided, c.closing], [10000, 10000, 0, 0, 0]);
});
