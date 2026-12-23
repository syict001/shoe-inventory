// 整箱进货与按箱库存。
import test from "node:test";
import assert from "node:assert/strict";
import { app, stock } from "./helpers.mjs";

const carton = (boxes, cost = 50) => ({ sku: "B1", name: "靴", brand: "", color: "黑色", category: "女鞋", cost, box: { sizes: ["36", "37", "38", "39", "40"], counts: [2, 5, 6, 5, 2], boxes, title: "标准箱", capacity: 20 } });
function boxed() {
  const d = app.empty();
  d.shops.push({ id: app.SHOP, name: "测试", environment: "production" });
  app.purchase(d, { supplier: "供货商", ...app.expandPurchaseBoxes([carton(3)]), paid: 0 });
  return d;
}
const total = (d) => app.boxBalances(d).reduce((n, b) => ({ boxes: n.boxes + 1, physical: n.physical + b.physical, available: n.available + b.available }), { boxes: 0, physical: 0, available: 0 });
const sell = (d, size, qty) => {
  app.sale(d, { customer: "客户", lines: [{ variant_id: d.variants.find((v) => String(v.size) === size).id, qty, price: 90 }], paid: 0, delivery: { recipient: "收货人", phone: "13800138000", delivery_address: "地址" } });
  return d.sales.at(-1).id;
};

test("三箱入库", () => { const d = boxed(); assert.deepEqual(total(d), { boxes: 3, physical: 60, available: 60 }); assert.equal(stock(d).available, 60); });
test("开单锁定，取消后恢复", () => {
  const d = boxed(), id = sell(d, "37", 7);
  assert.equal(total(d).available, 53); assert.equal(stock(d).available, 53);
  app.cancelSale(d, id, "取消"); assert.equal(total(d).available, 60);
});
test("发货后每箱每码都不为负，合计等于总库存", () => {
  const d = boxed(), id = sell(d, "38", 10);
  app.notifyWarehouse(d, id); app.ship(d, id);
  assert.equal(total(d).physical, 50); assert.equal(stock(d).physical, 50);
  for (const b of app.boxBalances(d)) for (const s of b.sizes) assert.ok(s.physical >= 0 && s.available >= 0);
});
test("退货进总库存，不放回原箱", () => {
  const d = boxed(), id = sell(d, "37", 4);
  app.notifyWarehouse(d, id); app.ship(d, id);
  app.decide(d, app.requestReturn(d, { shipment_line_id: d.shipment_lines[0].id, quantity: 1, reason: "退", refund: 0, resale_price: 60 }), true);
  assert.equal(stock(d).physical, 57); assert.equal(total(d).physical, 56);
});
test("盘亏同时减少箱库存和总库存", () => {
  const d = boxed(), lot = d.purchase_lines[0];
  app.adjustStockLot(d, lot.variant_id, lot.id, 1, "盘亏");
  assert.equal(total(d).physical, 59); assert.equal(stock(d).physical, 59);
});
