"use strict";
// data/backup-stock-check
function backupStockIntegrity(data, { require, positive, safeSum, linked, nonempty, validId, optionalMovementLinks }) {
  // Old metadata-only backup fixtures may omit costs. Verify every present cost
  // as exact nonnegative cents, and compare two values when both are stored.
  function checkedMoney(raw, label) {
    if (!nonempty(raw)) return null;
    const n = Number(raw),
      fen = Math.round(n * 100);
    require(/^\d+(?:\.\d+)?$/.test(String(raw)) && Number.isSafeInteger(fen) && fen >= 0 && fen / 100 === n, label +
      "金额无效");
    return fen;
  }
  function equalMoney(a, b, label) {
    const left = checkedMoney(a, label),
      right = checkedMoney(b, label);
    require(left === null || right === null || left === right, label + "不一致");
  }
  // Validate only the business records present. Historic header-only export fixtures
  // remain readable, but a recorded shipment or inventory event must agree with its source.
  const shippedByLine = new Map(),
    returnedByLine = new Map();
  for (const row of data.shipments)
    require(linked("sales", row.sale_id).status === "已发货" &&
      (!nonempty(row.status) || row.status === "已发货"), "出库状态与销售单不一致");
  for (const row of data.shipment_lines) {
    const line = linked("sale_lines", row.sale_line_id);
    require(linked("shipments", row.shipment_id).sale_id === line.sale_id, "出库明细对应错误");
    require(positive(row.qty) && row.qty <= line.qty, "出库明细双数错误");
    const total = safeSum(shippedByLine.get(line.id) ?? 0, row.qty);
    require(total <= line.qty, "累计出库双数超过原销售明细");
    shippedByLine.set(line.id, total);
  }
  for (const row of data.sale_lines)
    if (linked("sales", row.sale_id).status === "已发货")
      require(shippedByLine.get(row.id) === row.qty, "已发货销售明细未完整对应出库");
  for (const row of data.return_lines) {
    const shipped = linked("shipment_lines", row.shipment_line_id),
      order = linked("returns", row.return_id);
    require(order.sale_id === linked("shipments", shipped.shipment_id).sale_id, "退货明细对应错误");
    require(positive(row.qty) && row.qty <= shipped.qty, "退货明细双数错误");
    // The current and historical business services release rejected/withdrawn requests
    // (status 已拒绝) back to the available return quantity.
    if (order.status !== "已拒绝") {
      const total = safeSum(returnedByLine.get(shipped.id) ?? 0, row.qty);
      require(total <= shipped.qty, "累计有效退货双数超过原出库明细");
      returnedByLine.set(shipped.id, total);
    }
  }
  const lots = new Map(),
    movementRefs = new Map();
  const seen = (f, id) => movementRefs.get(f + ":" + id) ?? 0;
  for (const row of data.inventory_movements) {
    require(validId(row.lot_id) && Number.isSafeInteger(row.qty_delta) && row.qty_delta !== 0, "库存流水数量不正确");
    const refs = Object.keys(optionalMovementLinks).filter((f) => nonempty(row[f]));
    require(refs.length <= 1, "库存流水关联多个互斥来源");
    require(refs.length === 1 ||
      (row.qty_delta < 0 &&
        typeof row.adjustment_reason === "string" &&
        row.adjustment_reason.trim()), "库存流水缺少可核对来源或盘亏原因");
    if (refs.length) {
      const f = refs[0],
        line = linked(optionalMovementLinks[f], row[f]);
      require(seen(f, line.id) === 0, "库存流水的原单明细重复登记");
      movementRefs.set(f + ":" + line.id, 1);
      if (f === "purchase_line_id") {
        require(positive(line.qty) &&
          row.lot_id === line.id &&
          row.variant_id === line.variant_id &&
          row.qty_delta === line.qty &&
          row.condition === "正品", "库存或待发货锁定量不正确：采购入库来源不一致");
        equalMoney(row.unit_cost, line.unit_cost, "库存成本");
      } else if (f === "shipment_line_id") {
        const saleLine = linked("sale_lines", line.sale_line_id);
        require(row.lot_id === saleLine.lot_id &&
          row.variant_id === saleLine.variant_id &&
          row.qty_delta === -line.qty &&
          row.condition === saleLine.condition, "库存出库流水与原销售批次或数量不一致");
        equalMoney(row.unit_cost, saleLine.unit_cost, "库存成本");
      } else {
        const saleLine = linked("sale_lines", linked("shipment_lines", line.shipment_line_id).sale_line_id);
        require(linked("returns", line.return_id).status === "已收货" &&
          row.lot_id === line.id &&
          row.variant_id === saleLine.variant_id &&
          row.qty_delta === line.qty &&
          row.condition === "折价", "库存退货入库流水与审核状态、批次或数量不一致");
        equalMoney(row.unit_cost, saleLine.unit_cost, "库存成本");
        equalMoney(row.resale_price, line.resale_price, "折价参考价");
      }
    }
    const lot = lots.get(row.lot_id) ?? {
      variant: row.variant_id,
      condition: row.condition,
      onHand: 0,
      held: 0,
      origins: 0,
    };
    require(lot.variant === row.variant_id && lot.condition === row.condition, "库存批次的商品或品相不一致");
    lot.onHand = safeSum(lot.onHand, row.qty_delta);
    if (row.qty_delta > 0) {
      lot.origins++;
      lot.originCost = row.unit_cost;
    }
    lots.set(row.lot_id, lot);
  }
  for (const row of data.inventory_movements) equalMoney(row.unit_cost, lots.get(row.lot_id).originCost, "库存成本");
  for (const row of data.purchase_lines) require(seen("purchase_line_id", row.id) === 1, "库存缺少采购入库流水");
  for (const row of data.shipment_lines) require(seen("shipment_line_id", row.id) === 1, "库存缺少原出库流水");
  for (const row of data.return_lines)
    require(seen("return_line_id", row.id) ===
      (linked("returns", row.return_id).status === "已收货" ? 1 : 0), "库存退货入库流水与审核状态不一致");
  for (const row of data.sale_lines) {
    const lot = lots.get(row.lot_id);
    require(lot &&
      lot.variant === row.variant_id &&
      lot.condition === row.condition &&
      positive(row.qty), "销售明细库存来源不正确");
    equalMoney(row.unit_cost, lot.originCost, "库存成本");
    if (linked("sales", row.sale_id).status === "待发货") lot.held = safeSum(lot.held, row.qty);
  }
  let stock = 0,
    reserved = 0;
  for (const lot of lots.values()) {
    require(lot.origins === 1 && lot.onHand >= lot.held, "库存或待发货锁定量不正确：批次需有唯一正向来源");
    stock = safeSum(stock, lot.onHand);
    reserved = safeSum(reserved, lot.held);
  }
  return { stock, reserved };
}
