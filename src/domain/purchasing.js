"use strict";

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
