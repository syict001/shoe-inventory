"use strict";

// 能整单作废就返回空串，否则返回原因。只有没卖、没锁定、没付款的进货单可以作废。
function purchaseVoidBlock(data, id) {
  const p = get(data, "purchases", id);
  if (p.voided_at) return "这张进货单已经作废。";
  if (p.opening && openingLocked(data)) return "期初账已经锁定。要改的话，请先到“管理 → 期初账”解锁。";
  if (data.payments.some((x) => x.purchase_id === id && !x.voided_at))
    return "这张进货单有付款记录，不能作废。如果是记错的付款，请先到“付款记录”撤销。";
  const lotIds = new Set(data.purchase_lines.filter((l) => l.purchase_id === id).map((l) => l.id)),
    cancelled = new Set(data.sales.filter((s) => s.status === "已取消").map((s) => s.id));
  if (data.sale_lines.some((l) => lotIds.has(l.lot_id) && !cancelled.has(l.sale_id)))
    return "这批货已经开过销售单，不能整单作废。";
  return "";
}

function voidPurchase(data, id, reason) {
  return atomic(data, (x) => {
    const why = String(reason ?? "").trim(),
      blocked = purchaseVoidBlock(x, id);
    check(!blocked, blocked);
    check(why && why.length <= 120, "请填写作废原因");
    for (const l of x.purchase_lines.filter((row) => row.purchase_id === id)) {
      const left = lotBalance(x, l.id); // 已登记的盘亏不再扣第二次
      check(Number.isSafeInteger(left) && left >= 0, "原批次库存异常，不能作废");
      if (left)
        add(x, "inventory_movements", {
          lot_id: l.id,
          variant_id: l.variant_id,
          qty_delta: -left,
          unit_cost: l.unit_cost,
          condition: "正品",
          adjustment_reason: "进货单作废：" + why,
          purchase_void: true,
        });
    }
    const p = get(x, "purchases", id);
    p.voided_at = stamp();
    p.void_reason = why;
    return id;
  });
}

function purchase(d2, { supplier, supplierId, lines, memo = "", paid = 0, presets = [] }, excludedPendingId = null) {
  return atomic(d2, (x) => {
    check(lines.length > 0, "请添加进货明细");
    const supplierName = word(supplier),
      selected = supplierPurchaseParty(x, supplierName, supplierId);
    purchaseSupplierGuard(x, lines, selected?.id, supplierName, excludedPendingId);
    rememberBoxPresets(x, presets);
    const p = selected || party(x, "suppliers", supplierName),
      head2 = addOrder(x, "purchases", "JH", { supplier_id: p.id, notes: String(memo).slice(0, 300) });
    let total = 0;
    for (const r of lines) {
      const v = variant(x, r),
        q = qty(r.qty),
        cost = amount(r.cost),
        l = add(x, "purchase_lines", {
          purchase_id: head2.id,
          variant_id: v.id,
          qty: q,
          unit_cost: cost,
          ...(r.box_no ? { box_no: r.box_no, box_title: r.box_title } : {}),
        });
      ((total += q * Math.round(cost * 100)),
        check(Number.isSafeInteger(total), "金额超出范围。"),
        add(x, "inventory_movements", {
          lot_id: l.id,
          variant_id: v.id,
          purchase_line_id: l.id,
          qty_delta: q,
          unit_cost: cost,
          condition: "正品",
        }));
    }
    return (
      (paid = amount(paid)),
      check(Number.isSafeInteger(Math.round(paid * 100)) && Math.round(paid * 100) <= total, "付款不能超过采购金额"),
      paid && add(x, "payments", { purchase_id: head2.id, amount: paid, direction: "支出" }),
      captureOriginalReceipt(x, "purchase", head2.id),
      head2.id
    );
  });
}
