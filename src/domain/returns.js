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

// 退货差额：鞋退回来了，但商量好有一部分钱不退（或客户仍要付）。记在退货单的 differences 里。
// planned：登记退货时就谈好的，计划退款已经扣掉；否则是收到鞋以后才谈的，从还没退的钱里扣。
function returnDifferences(r) {
  return (r.differences || []).filter((x) => !x.voided_at);
}

function returnDifferenceCents(r, laterOnly = false) {
  return sumFinanceCents(
    returnDifferences(r).filter((x) => !laterOnly || !x.planned),
    (x) => cents(x.amount),
  );
}

function returnValueCents(data, l) {
  const sl = get(data, "shipment_lines", l.shipment_line_id);
  return l.qty * cents(get(data, "sale_lines", sl.sale_line_id).unit_price);
}

function returnMoneyCents(value, name) {
  const text = String(value ?? "").trim();
  check(/^\d{1,10}(?:\.\d{1,2})?$/.test(text), name + "请填有效金额，最多两位小数");
  return cents(Number(text));
}

// 按原单已收的钱算这次应退多少（分）。客户没付过钱就是 0。
function expectedReturnRefund(data, shipmentLineId, quantity, keptFen = 0, excludeId) {
  const sl = get(data, "shipment_lines", shipmentLineId),
    s = get(data, "sale_lines", sl.sale_line_id),
    order = sumFinanceCents(
      data.sale_lines.filter((l) => l.sale_id === s.sale_id),
      (l) => l.qty * cents(l.unit_price),
    ),
    collected = sumFinanceCents(
      data.payments.filter((p) => p.sale_id === s.sale_id && p.direction === "收入" && !p.voided_at),
      (p) => cents(p.amount),
    );
  let owed = financeAddCents(order, keptFen - quantity * cents(s.unit_price)),
    promised = 0;
  for (const r of data.returns) {
    if (r.sale_id !== s.sale_id || r.id === excludeId || r.status === "已拒绝") continue;
    const lines = data.return_lines.filter((l) => l.return_id === r.id);
    owed = financeAddCents(owed, returnDifferenceCents(r) - sumFinanceCents(lines, (l) => returnValueCents(data, l)));
    promised = financeAddCents(
      promised,
      Math.max(0, sumFinanceCents(lines, (l) => cents(l.refund_amount)) - returnDifferenceCents(r, true)),
    );
  }
  return Math.max(0, financeAddCents(financeAddCents(collected, -promised), -owed));
}

function checkedReturnDraft(data, values, excludeId) {
  const { shipment_line_id, quantity, reason, refund, resale_price } = values;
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
  const kept = returnMoneyCents(values.kept || 0, "退货差额"),
    keptReason = String(values.kept_reason ?? "").trim(),
    due = expectedReturnRefund(data, sl.id, q, kept, excludeId);
  check(kept <= q * cents(s.unit_price), "退货差额不能超过这次退货的原售价");
  check(!kept || (keptReason && keptReason.length <= 120), "请填写差额原因");
  check(
    cents(r) >= due,
    "按原单应退 " + formatFinanceCents(due) + "，计划退款少了。商量好少退的部分，请填到“退货差额”并写原因",
  );
  check(!kept || cents(r) === due, "扣掉退货差额后应退 " + formatFinanceCents(due) + "，请核对计划退款");
  return {
    sl,
    s,
    fields: { qty: q, refund_amount: r, resale_price: price },
    note,
    differences: kept ? [{ amount: yuan(kept), reason: keptReason, planned: true }] : [],
  };
}

function requestReturn(data, values) {
  return atomic(data, (x) => {
    const { sl, s, fields, note, differences } = checkedReturnDraft(x, values),
      head = add(x, "returns", {
        sale_id: s.sale_id,
        status: "待收货审核",
        reason: note,
        ...(differences.length ? { differences } : {}),
      });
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
  return JSON.stringify([
    r.reason,
    l.id,
    l.shipment_line_id,
    l.qty,
    l.refund_amount,
    l.resale_price,
    returnDifferences(r),
  ]);
}

function editPendingReturn(data, id, values, expected) {
  return atomic(data, (x) => {
    const { r, lines } = pendingReturnDraft(x, id);
    check(lines.length === 1, "这张退货单包含多条明细，不能在此修改");
    const l = lines[0];
    check(expected === returnDraftToken(r, l), "退货单已变更，请关闭后重新打开");
    check(values.shipment_line_id === l.shipment_line_id, "修改退货不能更换原发货明细");
    const { s, fields, note, differences } = checkedReturnDraft(x, values, id);
    check(s.sale_id === r.sale_id, "原发货与销售单不一致");
    Object.assign(l, fields);
    r.reason = note;
    if (differences.length) r.differences = differences;
    else delete r.differences;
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

// 登记退货以后、收到鞋以前客户又付了款：当时算的应退会偏少，收到鞋时按多付的补上。
// 只补这段时间新收的钱；店主自己填少的，不去改。
function addLateRefund(data, r) {
  const later = sumFinanceCents(
      data.payments.filter(
        (p) => p.sale_id === r.sale_id && p.direction === "收入" && !p.voided_at && p.created_at >= r.created_at,
      ),
      (p) => cents(p.amount),
    ),
    order = later && financeBook(data).orders.find((o) => o.kind === "sale" && o.id === r.sale_id),
    due = data.returns
      .filter((x) => x.sale_id === r.sale_id && x.status === "已收货")
      .reduce((n, x) => financeAddCents(n, returnRefundCents(data, x.id).due), 0),
    short = later ? Math.min(later, -order.balance - due) : 0;
  if (short <= 0) return;
  const line = data.return_lines.filter((l) => l.return_id === r.id).at(-1);
  line.refund_amount = yuan(financeAddCents(cents(line.refund_amount), short));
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
    for (const x of returnDifferences(r)) x.at = stamp(); // 收到鞋那天起才算数
    r.status = "已收货";
    r.approved_at = stamp();
    addLateRefund(x, r);
    captureOriginalReceipt(x, "return", id);
    return id;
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
  const later = returnDifferenceCents(get(data, "returns", id), true); // 收货后才谈好不退的
  return { request, paid, due: Math.max(0, financeAddCents(financeAddCents(request, -paid), -later)) };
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
              ? paid > 0
                ? "已登记退款"
                : "无需退款"
              : paid > 0
                ? "已退一部分"
                : "待退款";
  return {
    request: yuan(request),
    paid: yuan(paid),
    due: yuan(due),
    kept: yuan(returnDifferenceCents(r)),
    status,
    canRecord: r.status === "已收货" && due > 0,
  };
}

function unconfirmedRefund(data, saleId) {
  return readFinanceBalances(data, financeBook(data), returnRefundInfo).unconfirmed.some((x) => x.saleId === saleId);
}

// 已经收到鞋，才商量好有一部分不退。客户没付钱的，就是他还要付这么多。
function addReturnDifference(data, id, value, reason) {
  return atomic(data, (x) => {
    const r = get(x, "returns", id),
      fen = returnMoneyCents(value, "退货差额"),
      note = String(reason ?? "").trim(),
      { due } = returnRefundCents(x, id),
      full = sumFinanceCents(
        x.return_lines.filter((l) => l.return_id === id),
        (l) => returnValueCents(x, l),
      );
    check(r.status === "已收货", "请先确认收到鞋，再登记退货差额");
    check(fen > 0, "退货差额必须大于零");
    check(note && note.length <= 120, "请填写差额原因");
    check(!due || fen <= due, "退货差额不能超过尚未退的 " + formatFinanceCents(due));
    check(fen <= full - returnDifferenceCents(r), "退货差额不能超过这次退货的原售价");
    const doubtful = unconfirmedRefund(x, r.sale_id);
    r.differences = [...(r.differences || []), { amount: yuan(fen), reason: note, at: stamp() }];
    check(doubtful || !unconfirmedRefund(x, r.sale_id), "同一张销售单还有退款没处理完，请先处理那笔退款");
    return id;
  });
}

function voidReturnDifference(data, id, reason) {
  return atomic(data, (x) => {
    const last = returnDifferences(get(x, "returns", id))
        .filter((v) => !v.planned)
        .at(-1),
      note = String(reason ?? "").trim();
    check(last, "没有可以撤销的退货差额");
    check(note && note.length <= 120, "请填写撤销原因");
    last.voided_at = stamp();
    last.void_reason = note;
    return id;
  });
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
