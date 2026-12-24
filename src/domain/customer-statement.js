"use strict";

// 客户对账单：某段日期里，每个客户哪天买几双、退几双、收了多少、还欠多少。
// 金额口径和“按月对账”完全相同（同一个 buildStatement），这里只补上双数和逐日余额。
function buildCustomerStatement(data, book, range, onlyId = "") {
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

  const customers = sides.customer.rows
    .filter((row) => !onlyId || row.id === onlyId)
    .map((row) => {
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
      // 当天登记的写时间；补记的只有日期，排在当天最后
      for (const x of merged.values())
        x.time = x.at && beijingDateKey(x.at) === x.date ? beijingClock(x.at).toISOString().slice(11, 16) : "";
      const events = [...merged.values()].sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          (a.time || "99").localeCompare(b.time || "99") ||
          order[a.type] - order[b.type],
      );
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
      // 每天一份小计：结余 = 之前欠款 + 销售 − 退货 − 取消 − 期初作废 − 收款 + 退款
      // 期初欠款是以前欠下的，录入当天就算在「之前欠款」里，不算当天销售；began 记当天录入了多少
      const fresh = (date, before) => ({
          date,
          opening: before,
          began: 0,
          dropped: 0,
          sales: 0,
          bought: 0,
          returned: 0,
          back: 0,
          voided: 0,
          cancelled: 0,
          paid: 0,
          refunds: 0,
          closing: before,
          events: [],
        }),
        days = [],
        entered = events.filter((x) => x.type === "opening").reduce((n, x) => addCents(n, x.movement), 0),
        whole = fresh("", addCents(row.opening, -entered)); // row.opening 已含本期录入的期初，下面会逐笔加回
      const put = (sum, x) => {
        sum.closing = addCents(sum.closing, x.movement);
        if (x.type === "opening") {
          sum.opening = addCents(sum.opening, x.movement);
          sum.began = addCents(sum.began, x.movement);
          return;
        }
        if (x.type === "credit" && saleBy.get(x.id)?.opening) {
          sum.dropped = addCents(sum.dropped, -x.movement);
          return;
        }
        const key =
          x.type === "paid"
            ? "paid"
            : x.type === "refund"
              ? "refunds"
              : x.type === "new"
                ? "sales"
                : x.kind === "return"
                  ? "returned"
                  : "voided";
        sum[key] = addCents(sum[key], key === "sales" || key === "refunds" ? x.movement : -x.movement); // 退货已扣掉商量好不退的差额
        for (const k of ["bought", "back", "cancelled"]) sum[k] += x[k];
      };
      for (const x of events) {
        if (days.at(-1)?.date !== x.date) days.push(fresh(x.date, whole.closing));
        days.at(-1).events.push(x);
        put(days.at(-1), x);
        put(whole, x);
      }
      return { ...whole, id: row.id, party: row.party, active: events.length > 0, days };
    });

  // 点进客户后另外要看的：还没确认收货的退货，和没结清的单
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
      unpaid: book.orders
        .filter((o) => o.kind === "sale" && o.balance > 0 && mine(o.id))
        .map((o) => ({ id: o.id, date: fdate(o.date), left: o.balance })),
    };
  }
  return { customers, more, unknown: unknown.filter((x) => x.side !== "supplier") };
}
