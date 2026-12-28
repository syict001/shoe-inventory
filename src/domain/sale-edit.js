"use strict";

function pendingSaleReopenLots(data, id) {
  const own = new Map();
  for (const row of data.sale_lines) if (row.sale_id === id) own.set(row.lot_id, (own.get(row.lot_id) || 0) + row.qty);
  const result = new Map();
  for (const row of lots(data))
    if (!result.has(row.lot_id))
      result.set(row.lot_id, { ...row, available: row.available + (own.get(row.lot_id) || 0) });
  return result;
}

function pendingSaleReopenChoiceKey(line, source) {
  return JSON.stringify([line.variant_id, line.condition, source(line.lot_id) || ""]);
}

function pendingSaleReopenChoices(data, id, source = lotSupplierLookup(data)) {
  const groups = new Map();
  for (const lot of pendingSaleReopenLots(data, id).values()) {
    if (!["正品", "折价"].includes(lot.condition)) continue;
    const key = pendingSaleReopenChoiceKey(lot, source),
      group = groups.get(key) || {
        id: key,
        variant_id: lot.variant_id,
        condition: lot.condition,
        supplier_id: source(lot.lot_id) || "",
        available: 0,
        lots: [],
      };
    group.available += Math.max(0, lot.available);
    group.lots.push(lot);
    groups.set(key, group);
  }
  return groups;
}

function reopenPendingSale(data, id, { customer_id, delivery, deliveryMethod, memo, pickingNote, lines, expected }) {
  return atomic(data, (x) => {
    const order = get(x, "sales", id),
      oldLines = x.sale_lines.filter((l) => l.sale_id === id);
    check(canEditPendingSale(x, order), "已通知库房、发货、退货或取消，不能直接修改此销售单。");
    check(expected === pendingSaleEditVersion(x, order), "这张单已变化，请返回详情重新打开再修改。");
    const customer = get(x, "customers", customer_id);
    check(customer_id === order.customer_id || !customer.inactive_at, "此客户已停用，请选择其他客户。");
    check(
      customer_id === order.customer_id || !x.payments.some((p) => p.sale_id === id),
      "已有收款或退款记录，不能更换客户。",
    );
    check(Array.isArray(lines) && lines.length > 0, "请保留至少一双；整单不要了请取消订单。");
    const source = lotSupplierLookup(x),
      choices = pendingSaleReopenChoices(x, id, source),
      oldById = new Map(oldLines.map((l) => [l.id, l])),
      seen = new Set(),
      keys = new Map(),
      requested = new Map(),
      drafts = [],
      prepared = [];
    let pairs = 0,
      total = 0,
      totalCost = 0;
    for (const row of lines) {
      const previous = row.id ? oldById.get(row.id) : null;
      check(!row.id || (previous && !seen.has(row.id)), "原开单明细已变化，请重新打开。");
      if (row.id) seen.add(row.id);
      check(String(row.qty ?? "").trim() !== "" && String(row.price ?? "").trim() !== "", "请填写双数和每双售价。");
      const q = Number(row.qty),
        price = amount(row.price);
      check(Number.isSafeInteger(q) && q >= 0 && q <= 1e6, "双数须为非负整数。");
      if (!q) continue;
      const group = choices.get(row.selection),
        unchanged = previous && row.selection === pendingSaleReopenChoiceKey(previous, source);
      check(group, "请选择有效的商品及供货商。");
      // 历史拆批明细可继续保持原来几行；新增或换品时禁止重复选同一规格。
      if (keys.has(row.selection)) check(unchanged && keys.get(row.selection), "这组商品已录入，请修改原行双数。");
      keys.set(row.selection, Boolean(unchanged));
      total += q * Math.round(price * 100);
      pairs += q;
      check(Number.isSafeInteger(total) && Number.isSafeInteger(pairs), "销售金额或双数超出安全范围。");
      drafts.push({ previous, group, unchanged, q, left: q, price, parts: [] });
    }
    const take = (draft, lot, max) => {
      const used = requested.get(lot.lot_id) || 0,
        available = Math.max(0, lot.available - used);
      check(
        Number.isSafeInteger(available) &&
          Number.isFinite(lot.unit_cost) &&
          lot.unit_cost >= 0 &&
          money(lot.unit_cost) === lot.unit_cost,
        "原批次成本或库存无效。",
      );
      const n = Math.min(max, draft.left, available);
      if (!n) return;
      requested.set(lot.lot_id, used + n);
      draft.left -= n;
      totalCost += n * Math.round(lot.unit_cost * 100);
      check(Number.isSafeInteger(totalCost), "销售金额或双数超出安全范围。");
      const prior = draft.parts.find((p) => p.lot_id === lot.lot_id);
      if (prior) prior.qty += n;
      else
        draft.parts.push({
          sale_id: id,
          variant_id: lot.variant_id,
          lot_id: lot.lot_id,
          qty: n,
          unit_price: draft.price,
          unit_cost: lot.unit_cost,
          condition: lot.condition,
        });
    };
    // 已有未修改的规格先保留自己的原批次，再以正常销售的库存批次顺序分配新增双数。
    for (const draft of drafts)
      if (draft.unchanged) {
        const lot = draft.group.lots.find((l) => l.lot_id === draft.previous.lot_id);
        if (lot) take(draft, lot, draft.previous.qty);
      }
    for (const draft of drafts) {
      for (const lot of draft.group.lots) {
        if (!draft.left) break;
        take(draft, lot, draft.left);
      }
      check(!draft.left, "商品库存不足，请减少双数。");
      for (const [index, fields] of draft.parts.entries())
        prepared.push({ previous: index === 0 ? draft.previous : null, fields });
    }
    check(pairs > 0, "请保留至少一双；整单不要了请取消订单。");
    check(total >= pendingSaleNetPaid(x, id), "修改后的金额不能少于实际已收款；不会自动退款。");
    const deliveryFields = deliveryInfo(
      delivery,
      // 沿用原单或客户档案里的旧号码，不按新手机号格式拦
      customer_id !== order.customer_id && String(delivery?.phone || "").trim() === String(customer.phone || "").trim()
        ? customer.phone
        : order.phone,
    );
    const edits = Array.isArray(order.edit_history) ? order.edit_history : [];
    edits.push({
      edited_at: stamp(),
      ...(order.receipt_snapshot ? { previous_receipt: appCloneData(order.receipt_snapshot) } : {}),
      customer_id: order.customer_id,
      delivery: {
        recipient: order.recipient || "",
        phone: order.phone || "",
        delivery_address: order.delivery_address || "",
        ...(isPickup(order) ? { delivery_method: PICKUP } : {}),
      },
      notes: order.notes || "",
      picking_note: order.picking_note || "",
      lines: oldLines.map(({ id, qty, unit_price, unit_cost, variant_id, lot_id, condition }) => ({
        id,
        qty,
        unit_price,
        unit_cost,
        variant_id,
        lot_id,
        condition,
      })),
    });
    order.edit_history = edits;
    Object.assign(order, { customer_id, ...deliveryFields, notes: String(memo ?? order.notes ?? "").slice(0, 300) });
    if (deliveryMethod !== undefined) {
      check(deliveryMethod !== PICKUP || !order.logistics, "这张单已登记物流，不能改成自提");
      delete order.delivery_method;
      Object.assign(order, deliveryMethodField(deliveryMethod));
    }
    if (isPickup(order)) order.delivery_address = "";
    // 已登记物流的，收货人和电话跟着原单改
    if (order.logistics)
      for (const key of ["recipient", "phone"]) {
        if (order[key]) order.logistics[key] = order[key];
        else delete order.logistics[key];
      }
    if (pickingNote !== undefined) {
      delete order.picking_note;
      Object.assign(order, pickingNoteField(pickingNote));
    }
    x.sale_lines = x.sale_lines.filter((l) => l.sale_id !== id);
    for (const row of prepared) {
      if (row.previous) x.sale_lines.push({ ...row.previous, ...row.fields });
      else add(x, "sale_lines", row.fields);
    }
    // 原ID、号码、日期、实际收退款、附件不改；原票及旧明细保留在审计记录。
    captureOriginalReceipt(x, "sale", id, { reissue: true });
    return id;
  });
}
