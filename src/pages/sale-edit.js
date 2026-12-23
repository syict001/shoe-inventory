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

function reopenPendingSale(data, id, { customer_id, delivery, memo, pickingNote, lines, expected }) {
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
    const deliveryFields = deliveryInfo(delivery, order.phone);
    const edits = Array.isArray(order.edit_history) ? order.edit_history : [];
    edits.push({
      edited_at: stamp(),
      ...(order.receipt_snapshot ? { previous_receipt: appCloneData(order.receipt_snapshot) } : {}),
      customer_id: order.customer_id,
      delivery: {
        recipient: order.recipient || "",
        phone: order.phone || "",
        delivery_address: order.delivery_address || "",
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

function pendingSaleEditor(id) {
  const order = get(d, "sales", id);
  if (!canEditPendingSale(d, order)) {
    appAlert("此订单不能直接修改。");
    return;
  }
  const original = d.sale_lines.filter((l) => l.sale_id === id),
    expected = pendingSaleEditVersion(d, order);
  const paid = pendingSaleNetPaid(d, id),
    source = lotSupplierLookup(d),
    available = pendingSaleReopenChoices(d, id, source);
  const hasCash = d.payments.some((p) => p.sale_id === id);
  const customers = d.customers.filter((c) => c.id === order.customer_id || !c.inactive_at);
  const customerInput = hasCash
    ? "<p>客户：<strong>" + e(get(d, "customers", order.customer_id).name) + "</strong>（已有收退款记录，不能更换）</p>"
    : '<label>客户<select name="customer_id">' +
      customers
        .map(
          (c) =>
            '<option value="' +
            e(c.id) +
            '"' +
            (c.id === order.customer_id ? " selected" : "") +
            ">" +
            e(c.name) +
            "</option>",
        )
        .join("") +
      "</select></label>";
  const choices = [...available.values()]
    .filter((group) => group.available > 0 || original.some((r) => pendingSaleReopenChoiceKey(r, source) === group.id))
    .map((group) => ({
      id: group.id,
      title:
        label(d, get(d, "variants", group.variant_id)) +
        " · " +
        group.condition +
        " · " +
        (d.suppliers.find((c) => c.id === group.supplier_id)?.name || "未记录供货商") +
        " · 可用 " +
        group.available +
        " 双",
    }));
  const lotOptions = (selected) =>
    '<option value="">请选择商品及供货商</option>' +
    choices
      .map(
        (l) =>
          '<option value="' + e(l.id) + '"' + (l.id === selected ? " selected" : "") + ">" + e(l.title) + "</option>",
      )
      .join("") +
    (selected && !choices.some((l) => l.id === selected)
      ? '<option value="' + e(selected) + '" selected>原商品已不可用，请重新选择</option>'
      : "");
  const lineMarkup = (line) =>
    '<fieldset data-reopen-line data-line-id="' +
    e(line?.id || "") +
    '"><div class="row"><strong>商品明细</strong><button type="button" class="secondary" data-reopen-remove>移除</button></div><label>商品及供货商<select name="reopenLot" data-reopen-lot required>' +
    lotOptions(line ? pendingSaleReopenChoiceKey(line, source) : "") +
    '</select></label><div class="row"><label>双数<input name="reopenQty" data-reopen-qty type="number" inputmode="numeric" required min="0" max="1000000" step="1" value="' +
    e(line?.qty ?? "") +
    '"></label><label>每双售价（元）<input name="reopenPrice" data-reopen-price type="number" inputmode="decimal" required min="0" max="1000000000" step=".01" value="' +
    e(line?.unit_price ?? "") +
    '"></label></div></fieldset>';
  const attachmentCount = d.attachments.filter((a) => a.business_type === "sale" && a.business_id === id).length;
  dlg.innerHTML =
    '<div class="row"><h2>编辑销售单 · ' +
    e(orderNumber(order)) +
    "</h2>" +
    btn("关闭", "close") +
    '</div><form id="pendingSaleEdit" class="panel" data-sale-reopen><p class="meta">原单日期：' +
    e(dt(order.created_at)) +
    "</p>" +
    customerInput +
    field("recipient", "收货人", "text", 'maxlength="120" value="' + e(order.recipient || "") + '"') +
    phoneField("电话", order.phone) +
    field("delivery_address", "收货地址", "text", 'maxlength="500" value="' + e(order.delivery_address || "") + '"') +
    field("memo", "备注", "text", 'maxlength="300" value="' + e(order.notes || "") + '"') +
    field(
      "pickingNote",
      "配货备注（给库房看，别写价格）",
      "text",
      'maxlength="200" value="' + e(order.picking_note || "") + '"',
    ) +
    (attachmentCount ? '<p class="meta">原附件 ' + attachmentCount + " 张继续保留。</p>" : "") +
    '<p class="meta">整单重新录入，可增删商品并重新选供货商。原单在保存成功前保持不变，已收退款不重复登记。</p><div data-reopen-lines>' +
    original.map(lineMarkup).join("") +
    '</div><button type="button" class="secondary" data-reopen-add>＋ 添加商品</button><p data-edit-total aria-live="polite"></p><p class="meta" data-edit-status role="status" hidden></p><button type="submit">保存修改</button></form>';
  const f = dlg.querySelector("form"),
    holder = f.querySelector("[data-reopen-lines]"),
    save = f.querySelector('[type="submit"]'),
    status = f.querySelector("[data-edit-status]"),
    back = dlg.querySelector("[data-action]");
  const getLines = () =>
    [...holder.children].map((row) => ({
      id: row.dataset.lineId,
      selection: row.querySelector("[data-reopen-lot]").value,
      qty: row.querySelector("[data-reopen-qty]").value,
      price: row.querySelector("[data-reopen-price]").value,
    }));
  const refresh = () => {
    const total = getLines().reduce((n, l) => n + Number(l.qty) * Math.round(Number(l.price) * 100), 0);
    const show = Number.isSafeInteger(total) ? fmt(total / 100) : "—";
    f.querySelector("[data-edit-total]").textContent =
      "修改后合计：" +
      show +
      " · 已收：" +
      fmt(paid / 100) +
      " · 应收：" +
      (Number.isSafeInteger(total) ? fmt(Math.max(0, total - paid) / 100) : "—") +
      (total < paid ? " · 低于已收款，不能保存。不会自动退款。" : "");
  };
  const report = (m) => {
    status.textContent = m;
    status.hidden = false;
  };
  f.addEventListener("input", refresh);
  f.addEventListener("change", refresh);
  f.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-reopen-add]")) {
      holder.insertAdjacentHTML("beforeend", lineMarkup(null));
      refresh();
    }
    const remove = ev.target.closest("[data-reopen-remove]");
    if (remove) {
      remove.closest("[data-reopen-line]").remove();
      refresh();
    }
  });
  refresh();
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (save.disabled || saving) return;
    const draft = {
      expected,
      customer_id: f.elements.customer_id?.value || order.customer_id,
      delivery: {
        recipient: f.elements.recipient.value,
        phone: f.elements.phone.value,
        delivery_address: f.elements.delivery_address.value,
      },
      memo: f.elements.memo.value,
      pickingNote: f.elements.pickingNote.value,
      lines: getLines(),
    };
    const controls = [...f.querySelectorAll("input,select,textarea,button"), back].map((control) => [
      control,
      control.disabled,
    ]);
    controls.forEach(([control]) => (control.disabled = true));
    status.hidden = true;
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!f.isConnected) return;
      const ok = await act(
        () => reopenPendingSale(d, id, draft),
        report,
        () => {},
      );
      // act 的成功回调先于界面解锁；等保存确认且 finally 解锁后再开已保存原票。
      if (ok && f.isConnected && dlg.open) {
        report("已保存");
        showDetail("sale", id);
      }
    } finally {
      if (save.isConnected) controls.forEach(([control, disabled]) => (control.disabled = disabled));
    }
  });
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}
