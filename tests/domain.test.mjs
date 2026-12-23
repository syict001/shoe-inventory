// 业务规则测试，不需要浏览器和网络。运行：node --test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../src/", import.meta.url));
const { functions } = JSON.parse(fs.readFileSync(src + "modules.json", "utf8"));
const names = ["shared/compat", ...functions.filter((m) => m.startsWith("domain/")), "pages/payments", "domain/constants", "domain/money"];
const context = vm.createContext({ console, crypto, Intl, structuredClone, setTimeout });
vm.runInContext("var window=globalThis;", context);
for (const m of names) vm.runInContext(fs.readFileSync(`${src}${m}.js`, "utf8"), context, { filename: m });
vm.runInContext(`
  const ff=n=>String(n/100);
  const CASH_DATE_FORMAT=/^\\d{4}-\\d{2}-\\d{2}$/;
  const BUSINESS_TIMEZONE="Asia/Shanghai";
  const businessDateFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:BUSINESS_TIMEZONE,year:"numeric",month:"2-digit",day:"2-digit"});
`, context);
const app = vm.runInContext("({empty,purchase,sale,notifyWarehouse,ship,cancelSale,requestReturn,decide,inventory,recordCustomerReceipt,recordConfirmedReturnRefund,financeBook,SHOP})", context);

const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
const token = (n) => `test-token-${String(n).padStart(12, "0")}`;
const stock = (d) => app.inventory(d).reduce((n, v) => ({ physical: n.physical + v.physical, reserved: n.reserved + v.reserved, available: n.available + v.available }), { physical: 0, reserved: 0, available: 0 });

function shop() {
  const d = app.empty();
  d.shops.push({ id: app.SHOP, name: "测试档口", environment: "production" });
  app.purchase(d, { supplier: "供货商", lines: [{ sku: "A1", name: "短靴", brand: "", color: "黑色", category: "女鞋", size: "37", qty: 10, cost: 50 }], paid: 0 });
  return d;
}
const sell = (d, qty, price, paid = 0) => {
  app.sale(d, { customer: "客户", lines: [{ variant_id: d.variants[0].id, qty, price }], paid, delivery: { recipient: "收货人", phone: "13800138000", delivery_address: "测试地址1号" } });
  return d.sales.at(-1).id;
};
const shipped = (d, qty, price) => { const id = sell(d, qty, price); app.notifyWarehouse(d, id); app.ship(d, id); return id; };
const balance = (d, id) => app.financeBook(d).orders.find((o) => o.kind === "sale" && o.id === id).balance;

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
