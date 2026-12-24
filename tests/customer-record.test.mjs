import test from "node:test";
import assert from "node:assert/strict";
import { app, shop as open } from "./helpers.mjs";

function shop() {
  const d = open();
  app.saveParty(d, "customers", "", { name: "老客", contact: "李", phone: "13800000001", recipient: "李收", delivery_address: "老地址" });
  return d;
}
const record = (d, name) => (({ contact, recipient, phone, delivery_address }) => [contact, recipient, phone, delivery_address])(d.customers.find((c) => c.name === name));
const sell = (d, customer, delivery, more = {}) =>
  app.sale(d, { customer, lines: [{ variant_id: d.variants[0].id, qty: 1, price: 60 }], paid: 0, delivery, ...more });

test("给老客户开单，无论收货资料怎么填，客户档案都不变", () => {
  const d = shop(),
    before = JSON.stringify(d.customers);
  const id = sell(d, "老客", { recipient: "别人", phone: "13800000002", delivery_address: "别处", save_default: true });
  sell(d, "老客", { recipient: "", phone: "", delivery_address: "", save_default: true });
  sell(d, "老客", { recipient: "x", phone: "13800000003", delivery_address: "y" }, { customerId: d.customers[0].id, customerPhone: "13800000009" });
  assert.equal(JSON.stringify(d.customers), before);
  const s = d.sales.find((x) => x.id === id);
  assert.deepEqual([s.recipient, s.phone, s.delivery_address], ["别人", "13800000002", "别处"], "订单上是本单填的");
});

test("新客户开单时建档；客户电话没填就用收货电话；第二次开单不再改", () => {
  const d = shop();
  sell(d, "新甲", { recipient: "甲收", phone: "13800000005", delivery_address: "甲地" }, { customerPhone: "13800000004" });
  sell(d, "新乙", { recipient: "乙收", phone: "13800000006", delivery_address: "乙地" });
  assert.deepEqual(record(d, "新甲"), ["", "甲收", "13800000004", "甲地"]);
  assert.equal(record(d, "新乙")[2], "13800000006");
  sell(d, "新甲", { recipient: "换", phone: "13800000007", delivery_address: "换" });
  assert.deepEqual(record(d, "新甲"), ["", "甲收", "13800000004", "甲地"]);
});

test("新客户电话写错，整张单都不保存", () => {
  const d = shop(),
    before = JSON.stringify(d);
  assert.throws(() => sell(d, "新丙", { recipient: "丙", phone: "", delivery_address: "丙" }, { customerPhone: "123" }));
  assert.equal(JSON.stringify(d), before);
});
