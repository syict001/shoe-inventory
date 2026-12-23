"use strict";

// 客户对账单：某段日期里，每个客户哪天买几双、退几双、收了多少、还欠多少。
// 金额口径和“按月对账”完全相同（同一个 buildStatement），这里只补上双数和逐日余额。
function buildCustomerStatement(data, book, range) {
  const { sides, unknown } = buildStatement(data, book, range, { day: fdate, isDate: isCashDate, add: addCents }),
    products = new Map(data.products.map((p) => [p.id, p])),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    saleLines = groupRows(data.sale_lines, "sale_id"),
    returned = groupRows(book.returns, "return_id"),
    returnedBySale = groupRows(book.returns, "sale_id"),
    pairs = (rows) => rows.reduce((n, r) => n + r.qty, 0),
    order = { opening: 0, new: 1, credit: 2, kept: 3, paid: 4, refund: 5 };

  // 同款同色的尺码合成一行：M1 · 黑　37×5、38×5
  function goods(rows) {
    const groups = new Map();
    for (const r of rows) {
      const v = variants.get(r.variant_id) || {},
        name = [products.get(v.product_id)?.sku, v.color].filter(Boolean).join(" · ");
      if (!groups.has(name)) groups.set(name, new Map());
      const sizes = groups.get(name);
      sizes.set(v.size, (sizes.get(v.size) || 0) + r.qty);
    }
    return [...groups].map(([name, sizes]) => ({
      name,
      sizes: [...sizes]
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]), "zh-CN", { numeric: true }))
        .map(([size, qty]) => size + "×" + qty)
        .join("、"),
    }));
  }

  const customers = sides.customer.rows.map((row) => {
    const merged = new Map(); // 一张退货单有几个尺码时合成一笔
    for (const x of row.events) {
      const key =
          x.type === "paid" || x.type === "refund" ? merged.size : JSON.stringify([x.type, x.label, x.date, x.id]),
        old = merged.get(key);
      if (old) {
        old.amount = addCents(old.amount, x.amount);
        old.movement = addCents(old.movement, x.movement);
      } else merged.set(key, { ...x, bought: 0, back: 0, goods: [] });
    }
    const events = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date) || order[a.type] - order[b.type]);
    for (const x of events) {
      if (x.type === "new") {
        const lines = saleLines(x.id);
        x.bought = pairs(lines);
        x.goods = goods(lines);
      } else if (x.type === "credit" && x.kind === "return") {
        const lines = returned(x.id);
        x.back = pairs(lines);
        x.goods = goods(lines);
      } else if (x.type === "credit" && !data.sales.find((s) => s.id === x.id)?.opening)
        x.back = pairs(saleLines(x.id)) - pairs(returnedBySale(x.id)); // 取消整单，扣掉之前已退的
    }
    const days = [];
    let balance = row.opening;
    for (const x of events) {
      if (days.at(-1)?.date !== x.date)
        days.push({
          date: x.date,
          before: balance,
          bought: 0,
          back: 0,
          paid: 0,
          refunds: 0,
          after: balance,
          events: [],
        });
      const day = days.at(-1);
      balance = addCents(balance, x.movement);
      day.events.push(x);
      day.bought += x.bought;
      day.back += x.back;
      if (x.type === "paid") day.paid = addCents(day.paid, x.amount);
      if (x.type === "refund") day.refunds = addCents(day.refunds, x.amount);
      day.after = balance;
    }
    return {
      id: row.id,
      party: row.party,
      opening: row.opening,
      sales: row.newOrders,
      credits: row.credits,
      paid: row.paid,
      refunds: row.refunds,
      closing: row.closing,
      bought: pairs(days.map((x) => ({ qty: x.bought }))),
      back: pairs(days.map((x) => ({ qty: x.back }))),
      days,
    };
  });
  return { customers, unknown: unknown.filter((x) => x.side !== "supplier") };
}
