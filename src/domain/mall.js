"use strict";

// 客户商城：账本和商城之间的换算。库存、销售单都以账本为准，商城只拿到可订双数。
function mallColors(data) {
  const products = new Map(data.products.map((p) => [p.id, p])),
    free = new Map(),
    rows = new Map();
  for (const l of lots(data))
    if (l.condition === "正品") free.set(l.variant_id, (free.get(l.variant_id) || 0) + Math.max(0, l.available));
  for (const v of data.variants) {
    const p = products.get(v.product_id);
    if (!p) continue;
    const key = p.id + "\n" + v.color;
    if (!rows.has(key))
      rows.set(key, {
        key,
        product_id: p.id,
        color: v.color,
        sku: p.sku,
        name: p.name || "",
        brand: p.brand || "",
        category: p.category || "",
        qty: 0,
        sizes: [],
      });
    const row = rows.get(key),
      qty = free.get(v.id) || 0;
    row.qty += qty;
    row.sizes.push({ size: v.size, variant_id: v.id, qty });
  }
  return [...rows.values()];
}

function mallStockRows(data, items) {
  const colors = new Map(mallColors(data).map((c) => [c.key, c]));
  return items.flatMap((item) =>
    (colors.get(item.product_id + "\n" + item.color)?.sizes || []).map((s) => ({ item: item.id, ...s })),
  );
}

// 店主在「管理」里打开后才有客户商城。整个账套共用，默认关。
function mallOpen(data) {
  return data.shops[0]?.customer_mall === true;
}

function setMallOpen(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].customer_mall = true;
    else delete x.shops[0].customer_mall;
  });
}

function mallSaleOf(data, orderId) {
  return data.sales.find((s) => s.mall_order_id === orderId) || null;
}

// 客户在「我的订单」里看到的发货、付款情况
function mallProgress(data, orders) {
  return orders.flatMap((order) => {
    const sale = order.status === "accepted" && mallSaleOf(data, order.id);
    if (!sale) return [];
    const total = sumFinanceCents(
        data.sale_lines.filter((l) => l.sale_id === sale.id),
        (l) => l.qty * cents(l.unit_price),
      ),
      paid = sumFinanceCents(
        data.payments.filter((p) => p.sale_id === sale.id && !p.voided_at),
        (p) => (p.direction === "收入" ? 1 : -1) * cents(p.amount),
      ),
      progress = {
        stage: sale.status,
        paid: paid >= total ? "已付款" : paid > 0 ? "部分付款" : "未付款",
      };
    for (const key of ["carrier", "tracking_no"]) if (sale.logistics?.[key]) progress[key] = sale.logistics[key];
    return [{ id: order.id, progress }];
  });
}

// 默认登记到哪位客户：姓名和电话都对上才自动选，只对上一样时让店主自己选
function mallCustomerMatch(data, order) {
  const active = data.customers.filter((c) => !c.inactive_at),
    same = active.filter((c) => c.name === order.customer && c.phone === order.phone),
    near = active.filter((c) => c.name === order.customer || c.phone === order.phone);
  return { sure: same.length === 1 ? same[0] : null, near };
}

function acceptMallOrder(data, order, { customerId = "", customerName = "", notify = true } = {}) {
  return atomic(data, (x) => {
    check(!mallSaleOf(x, order.id), "这张客户订单已生成销售单，请勿重复接单");
    const chosen = customerId ? get(x, "customers", customerId) : null,
      name = chosen ? chosen.name : word(customerName);
    check(
      chosen || !x.customers.some((c) => c.name === name),
      "已有同名客户。请选择已有客户，或改一个能区分的客户名称",
    );
    const id = sale(x, {
      customer: name,
      ...(chosen ? { customerId: chosen.id } : { customerNew: true }),
      lines: order.lines.map((l) => ({ variant_id: l.variant_id, qty: l.qty, price: l.price_fen / 100 })),
      memo: "客户商城订单 " + order.no + (order.note ? "；客户备注：" + order.note : ""),
      delivery: {
        recipient: order.recipient,
        phone: order.phone,
        delivery_address: order.address,
      },
    });
    const head = get(x, "sales", id);
    head.mall_order_id = order.id;
    head.mall_order_no = order.no;
    if (notify) notifyWarehouse(x, id);
    return id;
  });
}
