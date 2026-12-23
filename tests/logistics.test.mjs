// 物流登记：记在销售单上，不影响欠款、毛利和库存
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, shop, shipped, balance, stock } from "./helpers.mjs";

const full = { date: today, carrier: " 四海物流 ", goods_no: "复州城1223-902-2", recipient: "收货人", phone: "13800138000", from: "南塔", to: "复州城", goods: "鞋", pieces: "2", prepaid: "0", collect: "17.5" };
const save = (d, id, input = {}, more) => app.saveLogistics(d, id, { ...full, ...input }, more);
const jpeg = "data:image/jpeg;base64,/9j/2Q==";

test("登记后能读回，钱和库存都不变", () => {
  const d = shop(), id = shipped(d, 2, 100), profit = () => app.financePeriod(app.financeBook(d), today, today).grossProfit;
  const before = [balance(d, id), profit(), JSON.stringify(stock(d)), d.payments.length];
  save(d, id, {}, { photos: [jpeg] });
  const row = d.sales.find((s) => s.id === id).logistics;
  assert.deepEqual([row.carrier, row.pieces, row.prepaid_fen, row.collect_fen], ["四海物流", 2, 0, 1750]);
  assert.deepEqual([balance(d, id), profit(), JSON.stringify(stock(d)), d.payments.length], before);
  assert.deepEqual(d.attachments.map((a) => [a.business_type, a.business_id]).join(), "logistics," + id);
});

test("填错的不让存，账套不变", () => {
  const d = shop(), id = shipped(d, 1, 100), was = JSON.stringify(d);
  for (const [input, why, more] of [
    [{ pieces: "1.5" }, /件数/], [{ pieces: "0" }, /件数/], [{ collect: "-1" }, /到付/], [{ prepaid: "1.234" }, /寄付/],
    [{ date: "2099-01-01" }, /登记日期/], [{ goods_no: "x".repeat(81) }, /货号最多/],
    [{ carrier: "", goods_no: "", tracking_no: "" }, /至少填写/], [{}, /最多 3 张/, { photos: [jpeg, jpeg, jpeg, jpeg] }],
  ]) assert.throws(() => save(d, id, input, more), why);
  assert.throws(() => save(d, ""), /关联销售单/);
  assert.equal(JSON.stringify(d), was);
});

test("修改时发现别的设备已改过，不覆盖", () => {
  const d = shop(), id = shipped(d, 1, 100);
  save(d, id);
  assert.throws(() => save(d, id, { carrier: "别家" }), /另一台设备/);
  save(d, id, { carrier: "别家" }, { expected: JSON.parse(JSON.stringify(d.sales.find((s) => s.id === id).logistics)) });
  assert.equal(d.sales.find((s) => s.id === id).logistics.carrier, "别家");
});

test("下一张单自动带出收货人、上次的公司和到站", () => {
  const d = shop(), first = shipped(d, 1, 100);
  save(d, first);
  const next = app.logisticsDefaults(d, shipped(d, 1, 100));
  assert.deepEqual([next.recipient, next.phone, next.carrier, next.from, next.to, next.goods], ["收货人", "13800138000", "四海物流", "南塔", "复州城", "鞋"]);
});
