"use strict";

function returnState(r) {
  return r.status === "已拒绝" && r.withdrawn_at ? "已撤回" : r.status;
}

function returned(data, shipmentLineId, excludeId) {
  return data.return_lines
    .filter(
      (l) =>
        l.shipment_line_id === shipmentLineId &&
        l.return_id !== excludeId &&
        get(data, "returns", l.return_id).status !== "已拒绝",
    )
    .reduce((n, l) => n + l.qty, 0);
}

function checkedReturnDraft(data, { shipment_line_id, quantity, reason, refund, resale_price }, excludeId) {
  const sl = get(data, "shipment_lines", shipment_line_id),
    s = get(data, "sale_lines", sl.sale_line_id),
    q = qty(quantity),
    r = amount(refund),
    price = amount(resale_price),
    note = word(reason);
  check(returned(data, sl.id, excludeId) + q <= sl.qty, "超过可退数量");
  check(cents(r) <= financeAddCents(0, q * cents(s.unit_price)), "退款不能超过原销售金额");
  const collected = sumFinanceCents(
      data.payments.filter((p) => p.sale_id === s.sale_id && p.direction === "收入" && !p.voided_at),
      (p) => cents(p.amount),
    ),
    pendingRefund = sumFinanceCents(
      data.return_lines.filter((l) => {
        const h = get(data, "returns", l.return_id);
        return h.id !== excludeId && h.sale_id === s.sale_id && h.status !== "已拒绝";
      }),
      (l) => cents(l.refund_amount),
    );
  check(
    cents(r) <= Math.max(0, financeAddCents(collected, -pendingRefund)),
    "退款不能超过原单实际已收减已申请退款金额",
  );
  return { sl, s, fields: { qty: q, refund_amount: r, resale_price: price }, note };
}

function requestReturn(data, values) {
  return atomic(data, (x) => {
    const { sl, s, fields, note } = checkedReturnDraft(x, values),
      head = add(x, "returns", { sale_id: s.sale_id, status: "待收货审核", reason: note });
    add(x, "return_lines", { return_id: head.id, shipment_line_id: sl.id, ...fields });
    return head.id;
  });
}

function pendingReturnDraft(data, id) {
  const r = get(data, "returns", id),
    lines = data.return_lines.filter((l) => l.return_id === id),
    lineIds = new Set(lines.map((l) => l.id));
  check(
    r.status === "待收货审核" &&
      !r.approved_at &&
      !r.withdrawn_at &&
      !data.payments.some((p) => p.return_id === id) &&
      !data.inventory_movements.some((m) => lineIds.has(m.return_line_id) || lineIds.has(m.lot_id)),
    "已收货、退款或结束的退货不能修改",
  );
  return { r, lines };
}

function returnDraftToken(r, l) {
  return JSON.stringify([r.reason, l.id, l.shipment_line_id, l.qty, l.refund_amount, l.resale_price]);
}

function editPendingReturn(data, id, values, expected) {
  return atomic(data, (x) => {
    const { r, lines } = pendingReturnDraft(x, id);
    check(lines.length === 1, "这张退货单包含多条明细，不能在此修改");
    const l = lines[0];
    check(expected === returnDraftToken(r, l), "退货单已变更，请关闭后重新打开");
    check(values.shipment_line_id === l.shipment_line_id, "修改退货不能更换原发货明细");
    const { s, fields, note } = checkedReturnDraft(x, values, id);
    check(s.sale_id === r.sale_id, "原发货与销售单不一致");
    Object.assign(l, fields);
    r.reason = note;
    return id;
  });
}

function withdrawPendingReturn(data, id) {
  return atomic(data, (x) => {
    const { r } = pendingReturnDraft(x, id);
    // The legacy inactive code keeps all older readers from reserving rejected/withdrawn lines.
    r.status = "已拒绝";
    r.withdrawn_at = stamp();
    return id;
  });
}

function decide(d2, id, approve) {
  return atomic(d2, (x) => {
    const r = get(x, "returns", id);
    if ((check(r.status === "待收货审核", "此退货已处理"), !approve)) return ((r.status = "已拒绝"), id);
    for (const l of x.return_lines.filter((l2) => l2.return_id === id)) {
      const sl = get(x, "shipment_lines", l.shipment_line_id),
        s = get(x, "sale_lines", sl.sale_line_id);
      add(x, "inventory_movements", {
        lot_id: l.id,
        variant_id: s.variant_id,
        return_line_id: l.id,
        qty_delta: l.qty,
        condition: "折价",
        unit_cost: s.unit_cost,
        resale_price: l.resale_price,
      });
    }
    return ((r.status = "已收货"), (r.approved_at = stamp()), captureOriginalReceipt(x, "return", id), id);
  });
}

function returnRefundCents(data, id) {
  const request = sumFinanceCents(
    data.return_lines.filter((l) => l.return_id === id),
    (l) => cents(l.refund_amount || 0),
  );
  const paid = sumFinanceCents(
    data.payments.filter((p) => p.return_id === id && p.direction === "支出" && !p.voided_at),
    (p) => cents(p.amount || 0),
  );
  return { request, paid, due: Math.max(0, financeAddCents(request, -paid)) };
}

function returnRefundInfo(data, id) {
  const r = get(data, "returns", id),
    { request, paid, due } = returnRefundCents(data, id),
    status =
      r.status === "已拒绝"
        ? returnState(r)
        : request === 0
          ? "无需退款"
          : r.status !== "已收货"
            ? "收货后再退款"
            : due === 0
              ? "已登记退款"
              : paid > 0
                ? "已退一部分"
                : "待退款";
  return {
    request: yuan(request),
    paid: yuan(paid),
    due: yuan(due),
    status,
    canRecord: r.status === "已收货" && due > 0,
  };
}

function recordReturnRefund(data, id, value, method, notes = "") {
  return atomic(data, (x) => {
    const r = get(x, "returns", id),
      refund = returnRefundCents(x, id),
      refundAmount = amount(value),
      refundFen = cents(refundAmount);
    (check(r.status === "已收货" && refund.due > 0, "此退货未收货、无需退款或已退完"),
      check(refundFen > 0 && refundFen <= refund.due, "退款必须大于零且不能超过尚未退的金额"));
    const returnedIds = new Set(x.returns.filter((y) => y.sale_id === r.sale_id).map((y) => y.id)),
      net = sumFinanceCents(
        x.payments.filter((p) => !p.voided_at),
        (p) =>
          p.sale_id === r.sale_id && p.direction === "收入"
            ? cents(p.amount)
            : returnedIds.has(p.return_id) && p.direction === "支出"
              ? -cents(p.amount)
              : 0,
      );
    return (
      check(refundFen <= net, "实退不能超过这张销售单尚未退回的实收金额"),
      add(x, "payments", {
        return_id: id,
        amount: refundAmount,
        direction: "支出",
        method: word(method),
        notes: String(notes).slice(0, 150),
      }).id
    );
  });
}
