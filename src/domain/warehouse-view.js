"use strict";

// 店主在「库房账号」里打开后，库房才看得到供货商名称。整个账套共用，默认关。
function warehouseSeesSupplier(data) {
  return data.shops[0]?.warehouse_sees_supplier === true;
}

function setWarehouseSeesSupplier(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].warehouse_sees_supplier = true;
    else delete x.shops[0].warehouse_sees_supplier;
  });
}

// 每个规格还有哪些入库批次、在哪一箱。只给还有货或已锁定的批次，不含进价。
function warehouseLots(data, supplierOf, supplierNames) {
  const purchases = new Map(data.purchases.map((p) => [p.id, p])),
    purchaseLines = new Map(data.purchase_lines.map((l) => [l.id, l])),
    waiting = new Set(data.sales.filter((s) => s.status === "待发货").map((s) => s.id)),
    lots = new Map(),
    row = (id, variant) => {
      if (!lots.has(id)) lots.set(id, { variant, physical: 0, reserved: 0, discounted: 0 });
      return lots.get(id);
    };
  for (const m of data.inventory_movements) {
    const lot = row(m.lot_id, m.variant_id);
    lot.physical += m.qty_delta;
    if (m.condition === "折价") lot.discounted += m.qty_delta;
  }
  for (const l of data.sale_lines)
    if (waiting.has(l.sale_id)) {
      const lot = row(l.lot_id, l.variant_id);
      lot.reserved += l.qty;
      if (l.condition === "折价") lot.discounted -= l.qty;
    }
  const byVariant = new Map();
  for (const [id, lot] of lots) {
    if (!lot.physical && !lot.reserved) continue;
    const line = purchaseLines.get(id),
      purchase = purchases.get(line?.purchase_id),
      supplier = supplierNames ? supplierOf(id) : "",
      day = purchase ? beijingDateKey(purchase.created_at) : "";
    if (!byVariant.has(lot.variant)) byVariant.set(lot.variant, []);
    byVariant.get(lot.variant).push({
      ...(purchase ? { purchase_no: orderNumber(purchase) } : { returned: true }), // 不是进货来的，就是客户退回的
      ...(day ? { date: day } : {}),
      ...(line?.box_no ? { box_no: String(line.box_no) } : {}),
      physical: lot.physical,
      reserved: lot.reserved,
      available: lot.physical - lot.reserved,
      discounted: lot.discounted,
      ...(supplier ? { supplier_id: supplier, supplier_name: supplierNames.get(supplier) || "" } : {}),
    });
  }
  return byVariant;
}

// 给库房看的资料：要发的单、各尺码双数、入库批次和箱号。
// 不含价格、客户名和普通备注；供货商要店主允许才给。
// 已发货的只带最近 500 单，加上还没入账的 waiting；更早的服务器上已经有了，不用重复传。
function buildWarehouseView(data, now = Date.now(), waiting = []) {
  const products = new Map(data.products.map((p) => [p.id, p])),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    shipments = new Map(data.shipments.map((s) => [s.sale_id, s])),
    lines = new Map(),
    since = now - 60 * 86400000,
    supplierNames = warehouseSeesSupplier(data) ? new Map(data.suppliers.map((x) => [x.id, x.name])) : null,
    supplierOf = supplierNames ? lotSupplierLookup(data) : null;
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
          supplier = supplierOf?.(l.lot_id) || "",
          key = JSON.stringify([model, v.color, v.size, supplier]),
          old = items.get(key);
        if (old) old.qty += l.qty;
        else
          items.set(key, {
            model,
            color: String(v.color),
            size: String(v.size),
            qty: l.qty,
            ...(supplier ? { supplier_id: supplier, supplier_name: supplierNames.get(supplier) || "" } : {}),
          });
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
  const lotsOf = warehouseLots(data, supplierOf, supplierNames);
  const stock = inventory(data).map((v) => {
    const p = products.get(v.product_id),
      lots = lotsOf.get(v.id) || [],
      bySupplier = new Map();
    for (const lot of supplierNames ? lots : []) {
      const id = lot.supplier_id || "unknown",
        old = bySupplier.get(id) || {
          id,
          name: lot.supplier_name || "未记录",
          physical: 0,
          reserved: 0,
          available: 0,
          discounted: 0,
        };
      for (const k of ["physical", "reserved", "available", "discounted"]) old[k] += lot[k];
      bySupplier.set(id, old);
    }
    return {
      model: p.sku,
      product_name: p.name || "",
      category: p.category || "",
      color: String(v.color),
      size: String(v.size),
      physical: v.physical,
      reserved: v.reserved,
      discounted: v.discounted,
      lots: lots.map(({ discounted, ...lot }) => lot),
      ...(supplierNames ? { by_supplier: [...bySupplier.values()] } : {}),
    };
  });
  return { orders, stock };
}
