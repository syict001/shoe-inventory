"use strict";

// 没有收货地址或要改地址：还没通知库房的单，直接打开编辑
function editSaleAddress(id) {
  const order = get(d, "sales", id);
  if (!canEditPendingSale(d, order)) return appAlert("已经通知库房的单不能改地址。请先让库房别发，再取消订单重新开。");
  pendingSaleEditor(id);
  const form = dlg.querySelector("#pendingSaleEdit");
  if (!form) return;
  if (!order.delivery_address) {
    const note = document.createElement("p");
    note.className = "notice";
    note.dataset.addressNeeded = "";
    note.setAttribute("role", "status");
    form.elements.delivery_address.closest("label").before(note); // 写在地址框上面，打开就看得到
    showMessage(note, "这张单没有收货地址。请填好再通知库房；客户自己来提的，把交货方式改成「自提」。");
  }
  form.elements.delivery_address.scrollIntoView({ block: "center" });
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
    '"><div class="row"><strong>商品明细</strong><button data-use="saleEdit.remove" type="button" class="secondary" data-reopen-remove>移除</button></div><label>商品及供货商<select name="reopenLot" data-reopen-lot required>' +
    lotOptions(line ? pendingSaleReopenChoiceKey(line, source) : "") +
    '</select></label><div class="row"><label>双数<input name="reopenQty" data-reopen-qty type="number" inputmode="numeric" required min="0" max="1000000" step="1" value="' +
    e(line?.qty ?? "") +
    '"></label><label>每双售价（元）<input name="reopenPrice" data-reopen-price type="number" inputmode="decimal" required min="0" max="1000000000" step=".01" value="' +
    e(line?.unit_price ?? "") +
    '"></label></div></fieldset>';
  const attachmentCount = d.attachments.filter((a) => a.business_type === "sale" && a.business_id === id).length;
  dlg.innerHTML =
    '<div class="row"><h2 class="keep-line">编辑 ' +
    e(orderNumber(order)) +
    "</h2>" +
    btn("saleEdit.close", "关闭", "close") +
    '</div><form id="pendingSaleEdit" class="panel" data-sale-reopen><p class="meta">原单日期：' +
    e(dt(order.created_at)) +
    "</p>" +
    customerInput +
    '<label>交货方式<select name="delivery_method">' +
    ["发货", PICKUP]
      .map((x) => "<option" + ((isPickup(order) ? PICKUP : "发货") === x ? " selected" : "") + ">" + x + "</option>")
      .join("") +
    "</select></label>" +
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
    '</div><button data-use="saleEdit.add" type="button" class="secondary" data-reopen-add>＋ 添加商品</button><p data-edit-total aria-live="polite"></p><p class="meta" data-edit-status role="status" hidden></p><button data-use="saleEdit.save" type="submit">保存修改</button></form>';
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
    showMessage(status, m);
  };
  // 换客户时，收货资料换成这位客户的；自己改过的先问一句。换回原客户就恢复原单的
  const buyer = f.elements.customer_id,
    contactKeys = ["recipient", "phone", "delivery_address"],
    readContact = () => contactKeys.map((k) => f.elements[k].value.trim());
  let buyerId = order.customer_id,
    filledContact = readContact();
  if (buyer)
    buyer.onchange = () => {
      const typed = readContact().some((v, i) => v && v !== filledContact[i]);
      if (typed && !appConfirm("本单已填的收货资料会换成这位客户的。确定换吗？")) {
        buyer.value = buyerId;
        return;
      }
      buyerId = buyer.value;
      const from = buyerId === order.customer_id ? order : get(d, "customers", buyerId);
      contactKeys.forEach((k) => (f.elements[k].value = from[k] || ""));
      f.elements.phone.dataset.phoneOriginal = f.elements.phone.value;
      syncPhoneDial(f.elements.phone);
      filledContact = readContact();
    };
  // 自提不用地址；从自提改回发货时，空着的先带出客户档案里的
  const method = f.elements.delivery_method,
    paintMethod = () => {
      f.elements.delivery_address.closest("label").hidden = method.value === PICKUP;
      const note = f.querySelector("[data-address-needed]");
      if (note) note.hidden = method.value === PICKUP;
    };
  method.onchange = () => {
    if (method.value !== PICKUP) {
      const from = get(d, "customers", f.elements.customer_id?.value || order.customer_id);
      for (const k of contactKeys) if (!f.elements[k].value.trim()) f.elements[k].value = from[k] || "";
      f.elements.phone.dataset.phoneOriginal = f.elements.phone.value;
      syncPhoneDial(f.elements.phone);
      filledContact = readContact();
    }
    paintMethod();
  };
  paintMethod();
  f.addEventListener("input", refresh);
  f.addEventListener("change", refresh);
  f.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-reopen-remove],[data-reopen-add]")) f.dataset.changed = "1"; // 增减明细也算改过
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
      deliveryMethod: method.value,
      memo: f.elements.memo.value,
      pickingNote: f.elements.pickingNote.value,
      lines: getLines(),
    };
    if (!confirmZeroPrice(draft.lines, "price", "售价")) return;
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
