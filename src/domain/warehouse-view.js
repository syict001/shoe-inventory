"use strict";

// 给库房看的资料：只有要发的单和各尺码双数，不含价格、客户名、供货商和普通备注。
// 已发货的只带最近 500 单，加上还没入账的 waiting；更早的服务器上已经有了，不用重复传。
function buildWarehouseView(data, now = Date.now(), waiting = []) {
  const products = new Map(data.products.map((p) => [p.id, p])),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    shipments = new Map(data.shipments.map((s) => [s.sale_id, s])),
    lines = new Map(),
    since = now - 60 * 86400000;
  for (const l of data.sale_lines) lines.set(l.sale_id, [...(lines.get(l.sale_id) || []), l]);
  const shippedAt = (s) => Date.parse(shipments.get(s.id)?.shipped_at || ""),
    recent = new Set([
      ...waiting,
      ...data.sales
        .filter((s) => s.status === "已发货" && shippedAt(s) > since)
        .sort((a, b) => shippedAt(b) - shippedAt(a))
        .slice(0, 500)
        .map((s) => s.id),
    ]);
  const orders = data.sales
    .filter((s) => (s.status === "待发货" ? s.warehouse_notified_at : s.status === "已发货" && recent.has(s.id)))
    .map((s) => {
      const items = new Map(),
        shipment = shipments.get(s.id);
      for (const l of lines.get(s.id) || []) {
        const v = variants.get(l.variant_id),
          model = products.get(v.product_id).sku,
          key = JSON.stringify([model, v.color, v.size]),
          old = items.get(key);
        if (old) old.qty += l.qty;
        else items.set(key, { model, color: String(v.color), size: String(v.size), qty: l.qty });
      }
      return {
        id: s.id,
        number: orderNumber(s),
        status: s.status === "已发货" ? "shipped" : "pending",
        ordered_at: s.created_at,
        recipient: s.recipient || "",
        phone: s.phone || "",
        address: s.delivery_address || "",
        ...(s.picking_note ? { picking_note: s.picking_note } : {}),
        items: [...items.values()],
        ...(s.status === "已发货" ? { shipment: orderNumber(shipment), shipped_at: shipment.shipped_at } : {}),
      };
    });
  const stock = inventory(data).map((v) => {
    const p = products.get(v.product_id);
    return {
      model: p.sku,
      product_name: p.name || "",
      category: p.category || "",
      color: String(v.color),
      size: String(v.size),
      physical: v.physical,
      reserved: v.reserved,
      discounted: v.discounted,
    };
  });
  return { orders, stock };
}
