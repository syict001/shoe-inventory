// 月结锁定。
import test from "node:test";
import assert from "node:assert/strict";
import { app, token, shop, sell } from "./helpers.mjs";

const now = "2026-12-23", at = (day) => day + "T04:00:00.000Z";
// 11 月进货、开单并收款 100 元。
function november() {
  const d = shop(), id = sell(d, 2, 100);
  for (const t of ["purchases", "inventory_movements", "sales"]) for (const r of d[t]) r.created_at = at("2026-11-10");
  app.recordCustomerReceipt(d, id, { value: "100", date: "2026-11-15", method: "微信", token: token(1) });
  return { d, id };
}
const attempt = (d, work) => { const next = structuredClone(d); work(next); app.checkClosedMonths(d, next, now); return next; };
const receipt = (date, n) => ({ value: "10", date, method: "现金", token: token(n) });

test("没锁定时不限制", () => { const { d, id } = november(); attempt(d, (x) => app.recordCustomerReceipt(x, id, receipt("2026-11-20", 2))); });
test("锁定后不能往那个月补收款，也不能撤销那个月的收款", () => {
  const { d, id } = november(); app.closeMonth(d, "2026-11", now);
  assert.throws(() => attempt(d, (x) => app.recordCustomerReceipt(x, id, receipt("2026-11-20", 2))), /2026-11 已月结锁定/);
  assert.throws(() => attempt(d, (x) => app.voidCustomerReceipt(x, x.payments[0].id, "记错")), /已月结锁定/);
});
test("锁定后不能改那个月开的单", () => {
  const { d, id } = november(); app.closeMonth(d, "2026-11", now);
  assert.throws(() => attempt(d, (x) => { x.sale_lines[0].unit_price = 1; }), /已月结锁定/);
  assert.throws(() => attempt(d, (x) => { x.sales.find((s) => s.id === id).created_at = at("2026-12-01"); }), /已月结锁定/);
});
test("更早的月份也锁住", () => {
  const { d, id } = november(); app.closeMonth(d, "2026-11", now);
  assert.throws(() => attempt(d, (x) => app.recordCustomerReceipt(x, id, receipt("2026-09-20", 2))), /2026-09 已月结锁定/);
});
test("锁定后本月业务照常：收上月欠款、发上月的单、取消、改客户名", () => {
  const { d, id } = november(); app.closeMonth(d, "2026-11", now);
  attempt(d, (x) => app.recordCustomerReceipt(x, id, receipt("2026-12-05", 2)));
  attempt(d, (x) => { app.notifyWarehouse(x, id); app.ship(x, id); });
  attempt(d, (x) => app.cancelSale(x, id, "取消", true, "微信", 100));
  attempt(d, (x) => { x.customers[0].name = "新名字"; });
});
test("本月不能锁；重复锁会被拒；解锁要写原因并留记录", () => {
  const { d, id } = november();
  assert.throws(() => app.closeMonth(d, "2026-12", now), /本月还没结束/);
  app.closeMonth(d, "2026-11", now);
  assert.throws(() => app.closeMonth(d, "2026-11", now), /已经锁定/);
  assert.throws(() => app.reopenMonth(d, " "), /解锁原因/);
  const open = attempt(d, (x) => app.reopenMonth(x, "补登记"));
  assert.equal(open.shops[0].closed_through, "2026-10");
  assert.deepEqual(Array.from(open.shops[0].month_lock_log, (x) => x.action), ["lock", "unlock"]);
  attempt(open, (x) => app.recordCustomerReceipt(x, id, receipt("2026-11-20", 2)));
});
test("锁定后仍可作废上月的进货单，记在作废当天，不改上月的账", () => {
  const d = shop();
  for (const t of ["purchases", "inventory_movements"]) for (const r of d[t]) r.created_at = at("2026-11-10");
  app.closeMonth(d, "2026-11", now);
  const next = attempt(d, (x) => app.voidPurchase(x, x.purchases[0].id, "录错"));
  assert.equal(app.financeBook(next).orders[0].balance, 0);
});
