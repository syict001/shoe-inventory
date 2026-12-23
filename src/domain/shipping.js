"use strict";

// at：实际发货时间，库房发货时用库房点击的时间
function ship(d2, id, at = stamp()) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id);
    (check(s.status === "待发货", "此单已发货或取消"),
      check(s.warehouse_notified_at && s.delivery_address, "必须先通知库房并确认收货地址"));
    check(Number.isFinite(Date.parse(at)), "发货时间无效");
    const shippedAt = new Date(at).toISOString(),
      sh = addOrder(x, "shipments", "FH", { sale_id: id, status: "已发货", shipped_at: shippedAt }, shippedAt);
    for (const l of x.sale_lines.filter((v) => v.sale_id === id)) {
      check(lotBalance(x, l.lot_id) >= l.qty, "实际库存不足");
      const sl = add(x, "shipment_lines", { shipment_id: sh.id, sale_line_id: l.id, qty: l.qty });
      add(x, "inventory_movements", {
        lot_id: l.lot_id,
        variant_id: l.variant_id,
        shipment_line_id: sl.id,
        qty_delta: -l.qty,
        unit_cost: l.unit_cost,
        condition: l.condition,
      });
    }
    return ((s.status = "已发货"), captureOriginalReceipt(x, "shipment", sh.id), sh.id);
  });
}

function shipmentSupplierMatcher(data) {
  const source = lotSupplierLookup(data);
  return (lines, supplier) => !supplier || lines.some((line) => String(source(line.lot_id)) === supplier);
}
