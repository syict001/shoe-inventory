// 边界情况：型号写法、尺码范围、手机时间。
import test from "node:test";
import assert from "node:assert/strict";
import { app, shop, stock } from "./helpers.mjs";

const line = (x = {}) => ({ sku: "A1", name: "短靴", brand: "", color: "黑色", category: "女鞋", size: "37", qty: 1, cost: 50, ...x });
const buy = (d, x, supplier = "供货商") => app.purchase(d, { supplier, lines: [line(x)], paid: 0 });

test("型号不分大小写和全角半角，库存算在同一款", () => {
  const d = shop(), before = stock(d).physical, name = d.products[0].sku;
  for (const sku of [name.toLowerCase(), "Ａ１", "ａ1"]) buy(d, { sku });
  assert.equal(d.products.length, 1);
  assert.equal(d.products[0].sku, name, "保留第一次的写法");
  assert.equal(d.variants.length, 1);
  assert.equal(stock(d).physical, before + 3);
});

test("换个写法也不能绕过一款一个供货商", () => {
  const d = shop();
  assert.throws(() => app.purchaseSupplierGuard(d, [line({ sku: "ａ1" })], "", "另一家"), /已绑定其他供货商/);
});

test("以前已经分开录的 A1 和 a1 照旧各用各的", () => {
  const d = shop();
  buy(d, { sku: "TMP" }, "另一家");
  d.products.at(-1).sku = "a1";
  const [one, two] = d.suppliers;
  app.purchaseSupplierGuard(d, [line()], one.id, one.name);
  app.purchaseSupplierGuard(d, [line({ sku: "a1" })], two.id, two.name);
  buy(d, { sku: "a1" }, "另一家");
  assert.equal(d.products.length, 2);
});

test("尺码只收 15 到 55，可以有半码", () => {
  for (const size of ["15", "55", "37.5", "３８", "39.0"]) buy(shop(), { size });
  for (const size of ["-37", "0", "abc", "99999", "14.5", "55.5", "37.3", ""])
    assert.throws(() => buy(shop(), { size }), /尺码|请填写|不能为空|必填/, size);
  const d = shop();
  buy(d, { size: "37.0" });
  assert.equal(d.variants.length, 1, "37.0 就是 37");
  d.variants[0].size = "均码";
  buy(d, { size: "均码" });
  assert.equal(d.variants.length, 1, "以前录过的尺码照旧能用");
});
