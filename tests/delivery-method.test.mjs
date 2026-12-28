// 交货方式：发货的资料没填全也能开单，但说得出缺什么；自提的可以全空，照样通知库房、发货
import test from "node:test";
import assert from "node:assert/strict";
import { app, shop } from "./helpers.mjs";

const open = (d, deliveryMethod, delivery = {}) =>
  app.sale(d, { customer: "交货客", lines: [{ variant_id: d.variants[0].id, qty: 1, price: 80 }], paid: 0, delivery, deliveryMethod });
const get = (d, id) => d.sales.find((s) => s.id === id);
const full = { recipient: "收", phone: "13800138000", delivery_address: "地址1号" };
const edit = (d, id, deliveryMethod, delivery) => {
  const o = get(d, id), source = app.lotSupplierLookup(d);
  app.reopenPendingSale(d, id, {
    customer_id: o.customer_id, delivery, deliveryMethod, memo: "",
    lines: d.sale_lines.filter((l) => l.sale_id === id).map((l) => ({ id: l.id, selection: app.pendingSaleReopenChoiceKey(l, source), qty: l.qty, price: l.unit_price })),
    expected: app.pendingSaleEditVersion(d, o),
  });
};

test("发货：资料不全能开单，列出缺的；没地址不能通知库房", () => {
  const d = shop();
  for (const method of ["发货", "", undefined]) {
    const id = open(d, method);
    assert.equal(get(d, id).delivery_method, undefined);
    assert.deepEqual(Array.from(app.missingDelivery(get(d, id))), ["收货人", "电话", "收货地址"]);
    assert.throws(() => app.notifyWarehouse(d, id), /请先填写收货地址/);
  }
  const part = open(d, "发货", { ...full, phone: "" });
  assert.deepEqual(Array.from(app.missingDelivery(get(d, part))), ["电话"]);
  app.notifyWarehouse(d, part);
  assert.deepEqual(Array.from(app.missingDelivery(get(d, open(d, "发货", full)))), []);
});

test("自提：三项都空也能开单、通知库房、发货；库房看到客户自提；不用登记物流", () => {
  const d = shop(), id = open(d, "自提"), sale = get(d, id);
  assert.deepEqual([sale.delivery_method, sale.delivery_address, app.missingDelivery(sale).length], ["自提", "", 0]);
  app.notifyWarehouse(d, id);
  assert.equal(app.buildWarehouseView(d).orders.find((o) => o.id === id).address, "客户自提");
  assert.throws(() => app.saveLogistics(d, id, { date: app.fdate(new Date()), carrier: "四海" }), /自提的单不用登记物流/);
  app.ship(d, id);
  assert.equal(get(d, id).status, "已发货");
});

test("自提不留地址；交货方式写错不能开单", () => {
  const d = shop();
  assert.equal(get(d, open(d, "自提", full)).delivery_address, "");
  assert.throws(() => open(d, "快递"), /请选择交货方式/);
});

test("改单：发货和自提能互换；登记过物流的不能改成自提；不传交货方式就不变", () => {
  const d = shop(), id = open(d, "发货", full);
  edit(d, id, "自提", full);
  assert.deepEqual([get(d, id).delivery_method, get(d, id).delivery_address, get(d, id).recipient], ["自提", "", "收"]);
  edit(d, id, undefined, full);
  assert.equal(get(d, id).delivery_method, "自提");
  edit(d, id, "发货", full);
  assert.deepEqual([get(d, id).delivery_method, get(d, id).delivery_address], [undefined, "地址1号"]);
  assert.equal(get(d, id).edit_history.at(-1).delivery.delivery_method, "自提");
  app.saveLogistics(d, id, { ...app.logisticsDefaults(d, id), date: app.fdate(new Date()), carrier: "四海" });
  const was = JSON.stringify(d);
  assert.throws(() => edit(d, id, "自提", full), /已登记物流，不能改成自提/);
  assert.equal(JSON.stringify(d), was);
});
