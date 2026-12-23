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
    saleBy = new Map(data.sales.map((s) => [s.id, s])),
    accounts = new Map(book.orders.filter((o) => o.kind === "sale").map((o) => [o.id, o])),
    ownerId = (saleId) => JSON.stringify(["customer", "party", saleBy.get(saleId)?.customer_id]),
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
      } else merged.set(key, { ...x, bought: 0, back: 0, cancelled: 0, goods: [] });
    }
    const events = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date) || order[a.type] - order[b.type]);
    for (const x of events) {
      if (x.type === "new") {
        const lines = saleLines(x.id);
        x.bought = pairs(lines);
        x.goods = goods(lines);
        x.returned = pairs(returnedBySale(x.id)); // 这张单到现在已退几双
        x.left = accounts.get(x.id).balance; // 这张单到现在还没收的钱
        x.void = saleBy.get(x.id).status === "已取消";
      } else if (x.type === "credit" && x.kind === "return") {
        const lines = returned(x.id);
        x.back = pairs(lines);
        x.goods = goods(lines);
      } else if (x.type === "credit" && !saleBy.get(x.id)?.opening)
        x.cancelled = pairs(saleLines(x.id)) - pairs(returnedBySale(x.id)); // 取消整单，扣掉之前已退的
    }
    const days = [];
    let balance = row.opening;
    for (const x of events) {
      if (days.at(-1)?.date !== x.date)
        days.push({
          date: x.date,
          before: balance,
          after: balance,
          events: [],
        });
      const day = days.at(-1);
      balance = addCents(balance, x.movement);
      day.events.push(x);
      day.after = balance;
    }
    const total = (keep) => sumFinanceCents(events.filter(keep), (x) => -x.movement),
      returnedMoney = total((x) => x.kind === "return" && (x.type === "credit" || x.type === "kept")); // 已扣掉商量好不退的差额
    return {
      id: row.id,
      party: row.party,
      opening: row.opening,
      sales: row.newOrders,
      returned: returnedMoney,
      voided: addCents(row.credits, -returnedMoney), // 取消和作废冲减
      paid: row.paid,
      refunds: row.refunds,
      closing: row.closing,
      bought: events.reduce((n, x) => n + x.bought, 0),
      back: events.reduce((n, x) => n + x.back, 0),
      cancelled: events.reduce((n, x) => n + x.cancelled, 0),
      days,
    };
  });

  // 点进客户后另外要看的：还没确认收货的退货，和所选日期之前没结清的单
  function more(id) {
    const mine = (saleId) => ownerId(saleId) === id;
    return {
      waiting: data.returns
        .filter((r) => r.status === "待收货审核" && mine(r.sale_id))
        .map((r) => {
          const rows = data.return_lines
            .filter((l) => l.return_id === r.id)
            .map((l) => {
              const sold = data.shipment_lines.find((x) => x.id === l.shipment_line_id);
              return { qty: l.qty, variant_id: data.sale_lines.find((x) => x.id === sold.sale_line_id).variant_id };
            });
          return { id: r.id, date: fdate(r.created_at), qty: pairs(rows), goods: goods(rows) };
        }),
      earlier: book.orders
        .filter((o) => o.kind === "sale" && o.balance > 0 && mine(o.id) && fdate(o.date) < range.from)
        .map((o) => ({ id: o.id, date: fdate(o.date), left: o.balance })),
    };
  }
  return { customers, more, unknown: unknown.filter((x) => x.side !== "supplier") };
}
