// 随机连续做业务，每一步都用另一套算法重算库存、应收、应付和毛利。
import test from "node:test";
import assert from "node:assert/strict";
import { app, today, token, stock } from "./helpers.mjs";

const delivery = { recipient: "收货人", phone: "13800138000", delivery_address: "地址" };
const sum = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0);

function verify(d, label) {
  const by = (t, id) => d[t].find((r) => r.id === id), c = app.cents;
  const bought = sum(d.purchase_lines.filter((l) => !by("purchases", l.purchase_id).voided_at), (l) => l.qty), out = sum(d.shipment_lines, (l) => l.qty);
  const back = d.return_lines.filter((l) => by("returns", l.return_id).status === "已收货");
  const held = sum(d.sale_lines.filter((l) => by("sales", l.sale_id).status === "待发货"), (l) => l.qty), physical = bought - out + sum(back, (l) => l.qty);
  assert.deepEqual(stock(d), { physical, reserved: held, available: physical - held }, "库存 " + label);
  for (const l of app.lots(d)) assert.ok(l.physical >= 0 && l.available >= 0, "负库存 " + label);
  const saleLine = (l) => by("sale_lines", by("shipment_lines", l.shipment_line_id).sale_line_id);
  const paid = (test) => sum(d.payments.filter((p) => !p.voided_at && test(p)), (p) => c(p.amount));
  const book = app.financeBook(d);
  for (const o of book.orders) {
    if (o.kind === "purchase") {
      const p = by("purchases", o.id);
      if (p.opening) { assert.equal(o.balance, (p.voided_at ? 0 : c(p.opening_amount)) - paid((x) => x.purchase_id === o.id), "期初应付 " + label); continue; }
      assert.equal(o.balance, sum(d.purchase_lines.filter((l) => l.purchase_id === o.id && !by("purchases", o.id).voided_at), (l) => l.qty * c(l.unit_cost)) - paid((p) => p.purchase_id === o.id), "应付 " + label);
      continue;
    }
    const cancelled = by("sales", o.id).status === "已取消";
    const gross = cancelled ? 0 : by("sales", o.id).opening ? c(by("sales", o.id).opening_amount) : sum(d.sale_lines.filter((l) => l.sale_id === o.id), (l) => l.qty * c(l.unit_price));
    const credit = sum(back.filter((l) => by("returns", l.return_id).sale_id === o.id), (l) => l.qty * c(saleLine(l).unit_price));
    const income = paid((p) => p.sale_id === o.id && p.direction === "收入");
    const refund = paid((p) => p.direction === "支出" && (p.sale_id === o.id || (p.return_id && by("returns", p.return_id).sale_id === o.id)));
    const kept = sum(d.returns.filter((r) => r.sale_id === o.id && r.status === "已收货").flatMap((r) => (r.differences || []).filter((x) => !x.voided_at)), (x) => c(x.amount));
    assert.equal(o.balance, gross - credit + kept - income + refund, "应收 " + label);
  }
  const margin = (l, qty) => qty * (c(l.unit_price) - c(l.unit_cost));
  const profit = sum(d.shipment_lines, (l) => margin(by("sale_lines", l.sale_line_id), l.qty)) - sum(back, (l) => margin(saleLine(l), l.qty));
  assert.equal(app.financePeriod(book, today, today).grossProfit, profit, "毛利 " + label);
}

test("随机业务：库存、应收、应付、毛利始终一致", (t) => {
  let seed = 20261223, serial = 0;
  const R = (n) => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >> 8 & 0xffff, pick = (rows) => rows[R() % rows.length], upTo = (n) => 1 + (R() % n);
  const cash = (value) => ({ value: String(value), date: today, method: "微信", token: token(++serial) });
  const done = {};
  const steps = {
    buy: (d, n = upTo(2)) => app.purchase(d, { supplier: "供货商" + n, paid: R() % 3 ? 0 : 100, lines: [36, 37, 38].map((size) => ({ sku: "A" + n, name: "鞋", brand: "", color: "黑", category: "女鞋", size: String(size), qty: upTo(9), cost: 40 + upTo(30) + 0.5 })) }),
    sell: (d) => app.sale(d, { customer: "客户" + upTo(3), lines: [{ variant_id: pick(d.variants).id, qty: upTo(5), price: 80 + upTo(40) + 0.25 }], paid: R() % 2 ? 0 : 50, delivery }),
    ship: (d) => { const s = pick(d.sales.filter((s) => s.status === "待发货")); if (!s.warehouse_notified_at) app.notifyWarehouse(d, s.id); app.ship(d, s.id); },
    cancel: (d) => { const s = pick(d.sales); app.cancelSale(d, s.id, "取消", true, "微信", sum(d.payments.filter((p) => p.sale_id === s.id && p.direction === "收入" && !p.voided_at), (p) => app.cents(p.amount)) / 100); },
    edit: (d) => {
      const s = pick(d.sales), source = app.lotSupplierLookup(d);
      app.reopenPendingSale(d, s.id, { customer_id: s.customer_id, delivery, expected: app.pendingSaleEditVersion(d, s), lines: d.sale_lines.filter((l) => l.sale_id === s.id).map((l) => ({ id: l.id, selection: app.pendingSaleReopenChoiceKey(l, source), qty: String(upTo(4)), price: "85" })) });
    },
    receive: (d) => app.recordCustomerReceipt(d, pick(d.sales).id, cash(upTo(300))),
    void: (d) => app.voidCustomerReceipt(d, pick(d.payments.filter((p) => p.receipt_token)).id, "记错"),
    pay: (d) => { const p = pick(d.purchases); app.recordFinancePayment(d, "purchase", p.id, String(upTo(200)), "现金", "", today, token(++serial)); },
    unpay: (d) => app.voidSupplierPayment(d, pick(d.payments.filter((p) => p.purchase_id && !p.voided_at)).id, "记错"),
    voidBuy: (d) => app.voidPurchase(d, pick(d.purchases).id, "录错"),
    openStock: (d) => app.addOpeningStock(d, { supplier: "供货商" + upTo(2), sku: "Q" + upTo(3), name: "", color: "黑", category: "女鞋", cost: "35.5", sizes: [{ size: "37", qty: upTo(4) }] }),
    openDebt: (d) => app.addOpeningDebt(d, R() % 2 ? "customer" : "supplier", { party: (R() % 2 ? "客户" : "供货商") + upTo(3), amount: String(upTo(300)) }),
    voidOpen: (d) => { const kind = R() % 2 ? "sale" : "purchase"; app.voidOpening(d, kind, pick(d[kind + "s"].filter((x) => x.opening)).id, "录错"); },
    askReturn: (d) => {
      const line = pick(d.shipment_lines).id, quantity = upTo(2), kept = R() % 2 ? 0 : upTo(30);
      app.requestReturn(d, { shipment_line_id: line, quantity, reason: "退", refund: app.expectedReturnRefund(d, line, quantity, kept * 100) / 100, kept, kept_reason: "脏", resale_price: 60 });
    },
    keep: (d) => app.addReturnDifference(d, pick(d.returns.filter((r) => r.status === "已收货")).id, String(upTo(20)), "脏"),
    unkeep: (d) => app.voidReturnDifference(d, pick(d.returns.filter((r) => (r.differences || []).some((x) => !x.planned && !x.voided_at))).id, "错"),
    accept: (d) => app.decide(d, pick(d.returns.filter((r) => r.status === "待收货审核")).id, true),
    reject: (d) => app.decide(d, pick(d.returns.filter((r) => r.status === "待收货审核")).id, false),
    withdraw: (d) => app.withdrawPendingReturn(d, pick(d.returns.filter((r) => r.status === "待收货审核")).id),
    refund: (d) => app.recordConfirmedReturnRefund(d, pick(d.returns.filter((r) => r.status === "已收货")).id, cash(upTo(15))),
  };
  const order = ["buy", "sell", "sell", "ship", "ship", "receive", "receive", "askReturn", "askReturn", "accept", "accept", "refund", "refund", "refund", "keep", "unkeep", "unkeep", "reject", "withdraw", "cancel", "edit", "void", "pay", "pay", "unpay", "voidBuy", "openStock", "openDebt", "openDebt", "voidOpen"];
  for (let round = 0; round < 1000; round++) {
    const d = app.empty();
    d.shops.push({ id: app.SHOP, name: "测试", environment: "production" });
    steps.buy(d, 1); steps.buy(d, 2);
    for (let i = 0; i < 50; i++) {
      const name = pick(order), before = JSON.stringify(d);
      try { steps[name](d); } catch (err) {
        if (/reading 'id'|reading 'warehouse_notified_at'/.test(err.message)) continue; // 当前没有可操作的单据
        assert.match(err.message, /[\u4e00-\u9fff]/, name + " 出现非业务错误：" + err.stack);
        if (name !== "ship") assert.equal(JSON.stringify(d), before, name + " 失败后不应改动账套");
        continue;
      }
      done[name] = (done[name] || 0) + 1;
      verify(d, `第 ${round} 轮 ${name}`);
    }
  }
  for (const name of new Set(order)) assert.ok(done[name] >= 50, `${name} 只成功 ${done[name] || 0} 次，覆盖不足`);
  t.diagnostic("成功次数 " + JSON.stringify(done));
});
