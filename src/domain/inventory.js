"use strict";

function correctPurchaseNote(data, id, next, reason) {
  return atomic(data, (x) => {
    const p = get(x, "purchases", id),
      note = String(next ?? "").trim(),
      why = word(reason),
      previous = p.notes ?? "";
    check(note.length <= 300, "备注最多 300 字");
    check(note !== previous, "备注没有变化");
    p.notes = note;
    p.note_corrections = [...(p.note_corrections ?? []), { previous, next: note, reason: why, created_at: stamp() }];
    return id;
  });
}

function adjustStockLot(data, variantId, lotId, count, reason, supplier = "") {
  return atomic(data, (x) => {
    get(x, "variants", variantId);
    const origin = x.inventory_movements.find(
      (m) => m.qty_delta > 0 && m.lot_id === lotId && m.variant_id === variantId,
    );
    check(origin, "请选择该商品的有效库存批次");
    check(!supplier || lotSupplierLookup(x)(lotId) === supplier, "请选择当前供应商的库存批次");
    const n = qty(count),
      cost = Number(origin.unit_cost);
    const balance = lotBalance(x, lotId),
      held = reservation(x, lotId);
    const delta = -n;
    check(
      origin.unit_cost != null &&
        origin.unit_cost !== "" &&
        Number.isFinite(cost) &&
        cost >= 0 &&
        cost <= 1e9 &&
        money(cost) === cost &&
        ["正品", "折价"].includes(origin.condition),
      "原批次成本或品相无效，不能调整",
    );
    check(
      Number.isSafeInteger(balance) &&
        Number.isSafeInteger(held) &&
        balance >= held &&
        Number.isSafeInteger(balance + delta),
      "原批次库存异常，不能调整",
    );
    check(balance + delta >= held, "盘亏数量不能超过可用库存（" + (balance - held) + " 双），待发货锁定库存不能扣减");
    const movement = add(x, "inventory_movements", {
      lot_id: lotId,
      variant_id: variantId,
      qty_delta: delta,
      condition: origin.condition,
      unit_cost: cost,
      ...(origin.resale_price != null ? { resale_price: origin.resale_price } : {}),
      adjustment_reason: word(reason),
    });
    return movement.id;
  });
}

function purchaseSupplierGuard(data, lines, supplierId, supplierName, excludedPendingId) {
  const pending = (data.shops[0]?.purchase_drafts || []).filter((row) => row.id !== excludedPendingId);
  const key = (id, name) => (id != null ? "id:" + id : "name:" + word(name));
  const unknown = data.suppliers.find((row) => row.name === OPENING_UNKNOWN_SUPPLIER)?.id; // 老库存不记得供货商的，不绑定
  const purchases = new Map(
    data.purchases.map((row) => [
      row.id,
      row.supplier_id == null || row.voided_at || row.supplier_id === unknown ? null : key(row.supplier_id),
    ]), // 作废的单不再绑定供货商
  );
  const idsByName = new Map();
  for (const row of data.suppliers) {
    const ids = idsByName.get(row.name) || [];
    ids.push(row.id);
    idsByName.set(row.name, ids);
  }
  function pendingKey(row) {
    if (row.supplier_id != null) return key(row.supplier_id);
    const name = word(row.supplier),
      ids = idsByName.get(name) || [];
    return ids.length === 1 ? key(ids[0]) : key(null, name);
  }
  const variants = new Map(data.variants.map((row) => [row.id, row.product_id]));
  const models = new Map(data.products.map((row) => [row.id, word(row.sku)]));
  const assigned = new Map();
  function bind(sku, name) {
    if (!sku || !name) return;
    if (!assigned.has(sku)) assigned.set(sku, new Set());
    assigned.get(sku).add(name);
  }
  for (const line of data.purchase_lines)
    bind(models.get(variants.get(line.variant_id)), purchases.get(line.purchase_id));
  for (const row of pending) for (const group of row.groups || []) bind(word(group.sku), pendingKey(row));
  const byKey = new Map(); // 写法不同的同一型号合起来看；以前已经分开录的，仍按原来的写法各看各的
  for (const [sku, names] of assigned) byKey.set(skuKey(sku), new Set([...(byKey.get(skuKey(sku)) || []), ...names]));
  for (const sku of new Set(lines.map((row) => word(row.sku)))) {
    const bound = assigned.get(sku) || byKey.get(skuKey(sku));
    if (!bound) continue;
    check(bound.size === 1, "型号 " + sku + " 的历史采购或待入库单存在供货商冲突，请先核对，原单未改动。");
    check(bound.has(key(supplierId, supplierName)), "型号 " + sku + " 已绑定其他供货商，不能换供货商订货或入库。");
  }
}

function lotBalance(d2, lot) {
  return d2.inventory_movements.filter((x) => x.lot_id === lot).reduce((s, x) => s + x.qty_delta, 0);
}

function reservation(d2, lot) {
  return d2.sale_lines
    .filter((l) => l.lot_id === lot && get(d2, "sales", l.sale_id).status === "待发货")
    .reduce((s, x) => s + x.qty, 0);
}

function lots(d2) {
  const physical = new Map(),
    reserved = new Map(),
    positive = [];
  for (const m of d2.inventory_movements) {
    physical.set(m.lot_id, (physical.has(m.lot_id) ? physical.get(m.lot_id) : 0) + m.qty_delta);
    if (m.qty_delta > 0) positive.push(m);
  }
  const lotIds = new Set(positive.map((m) => m.lot_id)),
    sales = new Map();
  for (const s of d2.sales) if (!sales.has(s.id)) sales.set(s.id, s);
  for (const l of d2.sale_lines) {
    if (!lotIds.has(l.lot_id)) continue;
    const sale = sales.get(l.sale_id);
    if (!sale) throw Error("关联记录不存在");
    if (sale.status === "待发货") reserved.set(l.lot_id, (reserved.has(l.lot_id) ? reserved.get(l.lot_id) : 0) + l.qty);
  }
  return positive.map((m) => {
    const p = physical.get(m.lot_id),
      r = reserved.has(m.lot_id) ? reserved.get(m.lot_id) : 0;
    return { ...m, physical: p, reserved: r, available: p - r };
  });
}

function inventory(d2) {
  const byVariant = new Map();
  for (const l of lots(d2)) {
    let a = byVariant.get(l.variant_id);
    if (!a) {
      a = { physical: 0, reserved: 0, available: 0, discounted: 0 };
      byVariant.set(l.variant_id, a);
    }
    a.physical += l.physical;
    a.reserved += l.reserved;
    a.available += l.available;
    if (l.condition === "折价") a.discounted += l.available;
  }
  return d2.variants.map((v) => ({
    ...v,
    ...(byVariant.get(v.id) || { physical: 0, reserved: 0, available: 0, discounted: 0 }),
  }));
}

function lotSupplierLookup(data) {
  const index = (items2) => new Map(items2.map((x) => [x.id, x])),
    purchases = index(data.purchases),
    purchaseLines = index(data.purchase_lines),
    returnLines = index(data.return_lines),
    shipmentLines = index(data.shipment_lines),
    saleLines = index(data.sale_lines),
    origins = new Map(data.inventory_movements.filter((x) => x.qty_delta > 0).map((x) => [x.lot_id, x])),
    cache = new Map();
  return (initial) => {
    var _a, _b, _c, _d;
    let current = initial,
      supplier = "";
    const visited = new Set();
    for (; current && !visited.has(current);) {
      if (cache.has(current)) {
        supplier = cache.get(current);
        break;
      }
      visited.add(current);
      const origin = origins.get(current);
      if (!origin) break;
      if (origin.purchase_line_id) {
        supplier =
          ((_b = purchases.get((_a = purchaseLines.get(origin.purchase_line_id)) == null ? void 0 : _a.purchase_id)) ==
          null
            ? void 0
            : _b.supplier_id) || "";
        break;
      }
      const shipment = shipmentLines.get(
        (_c = returnLines.get(origin.return_line_id)) == null ? void 0 : _c.shipment_line_id,
      );
      current = (_d = saleLines.get(shipment == null ? void 0 : shipment.sale_line_id)) == null ? void 0 : _d.lot_id;
    }
    for (const id of visited) cache.set(id, supplier);
    return supplier;
  };
}
