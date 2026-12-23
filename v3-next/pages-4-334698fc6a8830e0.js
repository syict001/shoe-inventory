"use strict";
// pages/sale-edit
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

// pages/sale-form
function saleVariants(category, supplierId, condition = "") {
  const allowed = inventory(d).filter(
    (v) => v.available > 0 && (!category || get(d, "products", v.product_id).category === category),
  );
  if (!supplierId && !condition) return allowed;
  const source = supplierId ? lotSupplierLookup(d) : null,
    counts = new Map();
  for (const l of lots(d))
    l.available > 0 &&
      (!condition || l.condition === condition) &&
      (!supplierId || source(l.lot_id) === supplierId) &&
      counts.set(l.variant_id, (counts.get(l.variant_id) || 0) + l.available);
  return allowed.filter((v) => counts.has(v.id)).map((v) => ({ ...v, available: counts.get(v.id) }));
}

function shortSaleSupplier(name) {
  return (
    String(name || "")
      .replace(/专卖$/, "")
      .trim() || name
  );
}

function saleSupplierOptions(compact = false) {
  return (
    '<option value="">全部供货商</option>' +
    d.suppliers
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"))
      .map((p) => '<option value="' + e(p.id) + '">' + e(compact ? shortSaleSupplier(p.name) : p.name) + "</option>")
      .join("")
  );
}

function saleFacetOptions(variants, dimension, placeholder = "") {
  const all = placeholder || (dimension === "color" ? "全部颜色" : "全部尺码"),
    values = [...new Set(variants.map((v) => String(v[dimension] || "").trim()).filter(Boolean))];
  return (
    values.sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: dimension === "size" })),
    '<option value="">' +
      all +
      "</option>" +
      values
        .map((v) => '<option value="' + e(v) + '">' + e(v) + (dimension === "size" ? "码" : "") + "</option>")
        .join("")
  );
}

function saleChoices(category, supplierId, available = saleVariants(category, supplierId)) {
  return (
    '<option value="">' +
    (available.length ? "选择型号" : "暂无符合条件的型号") +
    "</option>" +
    available
      .map((v) => {
        const p = get(d, "products", v.product_id),
          c = p.category,
          base = e((shoeCategories.includes(c) ? c + " · " : "") + label(d, v));
        return (
          '<option value="' +
          e(v.id) +
          '" data-stock-label="' +
          base +
          '" data-shoe-title="' +
          e(p.sku + " · " + p.name) +
          '" data-shoe-sku="' +
          e(p.sku) +
          '" data-shoe-color="' +
          e(v.color) +
          '" data-shoe-size="' +
          e(v.size) +
          '">' +
          base +
          "</option>"
        );
      })
      .join("")
  );
}

function editShoeCategory(variantId) {
  const v = get(d, "variants", variantId),
    p = get(d, "products", v.product_id);
  dlg.innerHTML =
    '<div class="row"><h2>标记鞋类和品牌</h2>' +
    btn("取消", "close") +
    "</div><p>" +
    e(p.sku + " · " + p.name) +
    '</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">' +
    shoeCategoryField(p.category) +
    brandEditField(typeof p.brand == "string" ? p.brand : "") +
    '<button type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';
  const f = dlg.querySelector("form"),
    button = f.querySelector("button"),
    cancel = dlg.querySelector('[data-action="close"]'),
    status = f.querySelector("[data-category-status]");
  ((f.elements.brandPick.onchange = () => brandEditorChange(f.querySelector("[data-brand-editor]"))),
    (f.onsubmit = async (ev) => {
      if ((ev.preventDefault(), button.disabled)) return;
      const c = f.elements.category.value;
      let brand;
      try {
        brand = chosenBrand(f);
      } catch (err) {
        status.textContent = err.message;
        return;
      }
      ((button.disabled = !0), (cancel.disabled = !0), (status.textContent = "正在保存…"));
      try {
        if (syncPending)
          try {
            await syncPending;
          } catch (e2) {}
        if (!f.isConnected) return;
        (await act(
          () =>
            atomic(d, (x) => {
              const row = get(x, "products", v.product_id);
              (check(c === "" || shoeCategories.includes(c), "请选择有效鞋类"),
                c ? (row.category = c) : delete row.category,
                brand ? (row.brand = brand) : delete row.brand);
            }),
          (m) => {
            status.textContent = m;
          },
          () => {},
        )) && showDetail("variant", variantId);
      } finally {
        ((button.disabled = !1), (cancel.disabled = !1));
      }
    }),
    dlg.open || dlg.showModal());
}

function latestPurchaseByModel(data) {
  const purchasedAt = new Map(
    data.purchases.filter((order) => !order.voided_at).map((order) => [order.id, Date.parse(order.created_at)]),
  );
  const modelForVariant = new Map(data.variants.map((variant) => [variant.id, variant.product_id]));
  const latest = new Map();
  for (const line of data.purchase_lines) {
    const model = modelForVariant.get(line.variant_id),
      time = purchasedAt.get(line.purchase_id);
    if (model && Number.isFinite(time) && time > (latest.get(model) ?? -Infinity)) latest.set(model, time);
  }
  return latest;
}

function saleModelOptions(available) {
  const products = [...new Set(available.map((v) => v.product_id))].map((id) => get(d, "products", id));
  const latest = latestPurchaseByModel(d);
  products.sort(
    (a, b) =>
      (latest.get(b.id) ?? -Infinity) - (latest.get(a.id) ?? -Infinity) ||
      a.sku.localeCompare(b.sku, "zh-CN", { numeric: true }) ||
      a.name.localeCompare(b.name, "zh-CN"),
  );
  return (
    '<option value="">' +
    (products.length ? "选择进货型号" : "暂无符合条件的型号") +
    "</option>" +
    products
      .map((p) => '<option value="' + e(p.id) + '" translate="no">' + e(p.sku + " · " + p.name) + "</option>")
      .join("")
  );
}

function updateSkuTrigger(row) {
  const model = row.querySelector("[name=sale_model]"),
    variant = row.querySelector("[name=variant_id]"),
    button = row.querySelector("[data-sku-picker]"),
    label2 = button.querySelector("[data-sku-trigger-label]"),
    option = model.options[model.selectedIndex];
  const value = option?.value ? option.label : interfaceLanguage.translate(option?.label || "选择进货型号");
  if (label2.textContent !== value) label2.textContent = value;
  label2.setAttribute("translate", option?.value ? "no" : "yes");
  button.setAttribute("aria-label", interfaceLanguage.translate("进货型号") + "：" + value);
  row.querySelector("[data-sale-intake]").disabled = !model.value;
  if (variant.value) {
    button.removeAttribute("aria-invalid");
    row.querySelector("[data-sku-required]").hidden = true;
  }
}

function openSkuPicker(row) {
  if (dlg.open) return;
  const model = row.querySelector("[name=sale_model]"),
    trigger = row.querySelector("[data-sku-picker]");
  trigger.setAttribute("aria-expanded", "true");
  openShoeSelect(model, {
    title: interfaceLanguage.translate("选择进货型号"),
    search: true,
    trigger,
    valid: (o) => !o.dataset.saleUnavailable,
    onClose: () => trigger.setAttribute("aria-expanded", "false"),
  });
}

function saleChip(name, value, label, active, enabled = true) {
  return (
    '<button type="button" data-sale-option="' +
    e(name) +
    '" data-sale-value="' +
    e(value) +
    '" aria-pressed="' +
    String(active) +
    '"' +
    (enabled ? "" : " disabled") +
    ">" +
    e(label) +
    "</button>"
  );
}

function refreshSaleChips(row, modelVariants, tally) {
  const model = row.querySelector("[name=sale_model]").value,
    color = row.querySelector("[name=sale_color]"),
    size = row.querySelector("[name=sale_size]"),
    condition = row.querySelector("[name=condition]").value,
    modelCategory = model ? d.products.find((p) => p.id === model)?.category : "",
    category = row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory || modelCategory;
  const repeat = row.querySelector("[data-sale-repeat]");
  if (row._saleMatrix) {
    repeat.hidden = false;
    repeat.disabled = !model || !color.value;
  } else repeat.hidden = !model || !color.value;
  for (const button of row.querySelectorAll("[data-sale-category]"))
    button.disabled = !!model && !!button.dataset.saleCategory && button.dataset.saleCategory !== modelCategory;
  const totals = new Map((modelVariants.get(model) || []).map((v) => [v.id, tally(v.id)]));
  const stock = modelVariants.get(model) || [];
  const colors = [...color.options].filter((o) => o.value);
  if (row._saleMatrix)
    for (const option of colors)
      option.disabled =
        option.value !== color.value && !stock.some((v) => v.color === option.value && totals.get(v.id) > 0);
  const actual = [...size.options].filter((o) => o.value).map((o) => o.value);
  const range = category === "男鞋" ? BOX_MEN : category === "女鞋" ? BOX_WOMEN : [];
  const sizes = [...new Set([...range.map(String), ...actual])].sort((a, b) =>
    a.localeCompare(b, "zh-CN", { numeric: true }),
  );
  const tr = (key) => e(interfaceLanguage.translate(key));
  const draw = (name, html) => {
    const host = row.querySelector("[data-sale-chip-group=" + name + "]");
    if (host._chips !== html) {
      host._chips = html;
      host.innerHTML = html;
    }
  };
  draw(
    "color",
    colors.length
      ? colors
          .map((o) =>
            saleChip(
              "sale_color",
              o.value,
              o.label,
              o.value === color.value,
              stock.some((v) => v.color === o.value && totals.get(v.id) > 0),
            ),
          )
          .join("")
      : '<span class="meta">' + tr(model ? "这个型号没有可选颜色" : "先选择进货型号") + "</span>",
  );
  if (row._saleMatrix) {
    const enabled = !!model && !!color.value;
    paintSaleMatrixSizes(
      row,
      sizes.map((n) => {
        const v =
          enabled && actual.includes(n) ? stock.find((v) => v.color === color.value && String(v.size) === n) : null;
        return { size: n, id: v?.id || "", left: v ? totals.get(v.id) || 0 : 0 };
      }),
      enabled,
    );
  } else
    draw(
      "size",
      sizes.length
        ? sizes
            .map((n) => {
              const left = actual.includes(n)
                ? stock
                    .filter((v) => (!color.value || v.color === color.value) && String(v.size) === n)
                    .reduce((q, v) => q + (totals.get(v.id) || 0), 0)
                : 0;
              const title = e(n),
                available = tr("余{n}").replace("{n}", String(left));
              return (
                '<button type="button" data-sale-option="sale_size" data-sale-value="' +
                e(n) +
                '" aria-pressed="' +
                String(n === size.value) +
                '"' +
                (left ? "" : " disabled") +
                ">" +
                title +
                "<small>" +
                available +
                "</small></button>"
              );
            })
            .join("")
        : '<span class="meta">' + tr(model ? "这个型号没有可选尺码" : "先选择进货型号") + "</span>",
    );
  draw(
    "condition",
    ["正品", "折价"].map((x) => saleChip("condition", x, interfaceLanguage.translate(x), condition === x)).join(""),
  );
}

function paintSaleSupplierButtons(row, select, counts) {
  const host = row.querySelector("[data-sale-supplier-buttons]");
  if (!host) return;
  const names = new Map(d.suppliers.map((s) => [s.id, s.name]));
  // 测试版统一使用同一份库存筛选选项；正式版保留现有样式。

  host.classList.toggle("sale-supplier-with-other", true);
  host.classList.add("supplier-picker-shared");
  {
    const markup = saleOtherSupplierMarkup(select, names);
    if (host._buttons !== markup) {
      host._buttons = markup;
      host.innerHTML = markup;
    }
    return;
  }
  const items = [...select.options].map((option) => {
    const id = option.value,
      name = id ? names.get(id) || option.label : interfaceLanguage.translate("全部");
    const detail = id ? interfaceLanguage.translate("可开 {n} 双").replace("{n}", String(counts.get(id) || 0)) : "";
    return { id, name, detail, selected: select.value === id, disabled: option.disabled };
  });
  const currentName =
    select.value && !items.some((item) => item.id === select.value) ? names.get(select.value) || "" : "";
  const markup = supplierPickerMarkup("sale", items, "", currentName);
  if (host._buttons !== markup) {
    const previous = host.querySelector(".supplier-tab-strip"),
      left = previous?.scrollLeft || 0;
    const changed = host._supplierCurrent !== select.value;
    host._supplierCurrent = select.value;
    host._buttons = markup;
    host.innerHTML = markup;
    host.querySelector(".supplier-tab-strip").scrollLeft = left;
    if (changed) supplierPickerReveal(host);
  }
}

function wireSaleSupplierHold(form) {
  const tip = document.createElement("div");
  tip.className = "sale-supplier-full-tip";
  tip.hidden = true;
  tip.setAttribute("aria-hidden", "true");
  tip.setAttribute("translate", "no");
  form.append(tip);
  let hold = null,
    timer = 0,
    suppressed = null;
  const close = () => {
    clearTimeout(timer);
    hold = null;
    tip.hidden = true;
  };
  form.addEventListener("pointerdown", (ev) => {
    if (ev.isPrimary === false || ev.button !== 0) return;
    const slot = ev.target.closest("[data-sale-supplier-full]");
    close();
    suppressed = null;
    if (!slot) return;
    const state = { slot, id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    hold = state;
    timer = setTimeout(() => {
      if (hold !== state || !slot.isConnected) return;
      suppressed = slot;
      tip.textContent = slot.dataset.saleSupplierFull;
      tip.hidden = false;
      const rect = slot.getBoundingClientRect(),
        width = tip.offsetWidth,
        height = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(innerWidth - width - 8, rect.left + (rect.width - width) / 2)) + "px";
      tip.style.top = (rect.top - height >= 12 ? rect.top - height - 6 : rect.bottom + 6) + "px";
    }, 420);
  });
  form.addEventListener("pointermove", (ev) => {
    if (hold && hold.id === ev.pointerId && (Math.abs(ev.clientX - hold.x) > 9 || Math.abs(ev.clientY - hold.y) > 9))
      close();
  });
  for (const name of ["pointerup", "pointercancel", "pointerleave"])
    form.addEventListener(name, (ev) => {
      if (hold && hold.id === ev.pointerId) close();
    });
  form.addEventListener("contextmenu", (ev) => {
    if (ev.target.closest("[data-sale-supplier-full]")) ev.preventDefault();
  });
  form.addEventListener(
    "click",
    (ev) => {
      if (suppressed && ev.target.closest("[data-sale-supplier-full]") === suppressed) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        suppressed = null;
      }
    },
    true,
  );
}

function refreshEligibleSuppliers(row, allLots, remaining, source, saleableSources) {
  const select = row.querySelector("[name=supplier_id]"),
    current = select.value;
  const counts = new Map();
  for (const lot of allLots) {
    const id = source(lot.lot_id),
      qty = remaining.get(lot.lot_id) || 0;
    if (id && qty > 0) counts.set(id, (counts.get(id) || 0) + qty);
  }
  // Keep an existing row tied to its chosen supplier even if stock runs out.
  const list = orderedSuppliers(d.suppliers).filter(
    (s) => !s.inactive_at || saleableSources.has(s.id) || s.id === current,
  );
  const countText = (qty) => interfaceLanguage.translate("可开 {n} 双").replace("{n}", String(qty));
  const html =
    '<option value="">全部供货商</option>' +
    list
      .map(
        (s) =>
          '<option value="' +
          e(s.id) +
          '"' +
          (counts.has(s.id) ? "" : " disabled") +
          ">" +
          e(shortSaleSupplier(s.name) + " · " + countText(counts.get(s.id) || 0)) +
          "</option>",
      )
      .join("");
  if (select._supplierOptions !== html) {
    select._supplierOptions = html;
    select.innerHTML = html;
    select.value = current;
  }
  paintSaleSupplierButtons(row, select, counts);
}

function showDraftSaleStock(rows, baseLots, source) {
  const modelVariants = new Map(),
    variantById = new Map(d.variants.map((v) => [v.id, v])),
    productById = new Map(d.products.map((p) => [p.id, p]));
  for (const v of d.variants) {
    if (!modelVariants.has(v.product_id)) modelVariants.set(v.product_id, []);
    modelVariants.get(v.product_id).push(v);
  }
  const remaining = new Map(baseLots.map((l) => [l.lot_id, l.available])),
    pools = new Map(),
    saleableSources = new Set();
  for (const l of baseLots) {
    if (!(l.available > 0)) continue;
    const supplierId = source(l.lot_id);
    if (supplierId) saleableSources.add(supplierId);
    const key = l.variant_id + "|" + l.condition;
    (pools.has(key) || pools.set(key, []), pools.get(key).push(l));
  }
  for (const row of rows) {
    const select = row.querySelector("[name=variant_id]"),
      id = select.value,
      condition = row.querySelector("[name=condition]").value,
      supplier = row.querySelector("[name=supplier_id]").value,
      qtyInput = row.querySelector("[name=qty]"),
      hint = row.querySelector("[data-hint]"),
      eligibleFor = (variant2) => {
        const group = pools.get(variant2 + "|" + condition) || [];
        return supplier ? group.filter((l) => source(l.lot_id) === supplier) : group;
      },
      tally = (group) => group.reduce((n, l) => n + (remaining.get(l.lot_id) || 0), 0),
      eligible = eligibleFor(id),
      now = tally(eligible);
    for (const option of select.options) {
      if (!option.value || !option.dataset.stockLabel) continue;
      const count = option.value === id ? now : tally(eligibleFor(option.value)),
        text = condition + "可开 " + count + " 双 · " + option.dataset.stockLabel;
      (option.textContent !== text && (option.textContent = text), (option.dataset.stockCount = String(count)));
    }
    updateSkuTrigger(row);
    const model = row.querySelector("[name=sale_model]").value;
    const color = row.querySelector("[name=sale_color]").value,
      size = row.querySelector("[name=sale_size]").value;
    const category = row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
    const modelLots = id
      ? pools.get(id + "|" + condition) || []
      : model
        ? (modelVariants.get(model) || [])
            .filter((v) => (!color || v.color === color) && (!size || String(v.size) === size))
            .flatMap((v) => pools.get(v.id + "|" + condition) || [])
        : baseLots.filter(
            (l) =>
              l.condition === condition &&
              (!category || productById.get(variantById.get(l.variant_id)?.product_id)?.category === category),
          );
    // 选定型号后，在选择双数前也可参考当前仍可用批次的成本范围。
    if (row._saleMatrix && model) {
      row._saleMatrixCostOptions = modelLots
        .filter((l) => (!supplier || source(l.lot_id) === supplier) && (remaining.get(l.lot_id) || 0) > 0)
        .map((l) => l.unit_cost);
    } else if (row._saleMatrix) row._saleMatrixCostOptions = [];
    refreshEligibleSuppliers(row, modelLots, remaining, source, saleableSources);
    refreshSaleChips(row, modelVariants, (variantId) => tally(eligibleFor(variantId)));
    const entered = Number(qtyInput.value),
      over = !!id && entered > now;
    id ? (qtyInput.max = String(now)) : qtyInput.removeAttribute("max");
    const supplierConflict = row.dataset.supplierConflict === "true",
      conflictText = interfaceLanguage.translate("这家供货商没有所选货品的可用库存，请换供货商或改选货品。"),
      msg = supplierConflict
        ? conflictText
        : over
          ? "第 " + (Array.prototype.indexOf.call(rows, row) + 1) + " 行超过本单可开的数量（最多 " + now + " 双）"
          : "";
    (typeof qtyInput.setCustomValidity == "function" && qtyInput.setCustomValidity(msg),
      qtyInput.setAttribute("aria-invalid", String(over || supplierConflict)),
      (hint.dataset.stockInvalid = String(over || supplierConflict)),
      (hint.textContent = supplierConflict
        ? conflictText
        : id
          ? condition +
            "｜本行可开 " +
            now +
            " 双" +
            (over ? "，已填 " + entered + " 双，超出 " + (entered - now) + " 双" : "")
          : interfaceLanguage.translate(
              row.querySelector("[name=sale_model]").value ? "请选择颜色和尺码" : "先选择进货型号",
            )));
    const priceInput = row.querySelector("[name=price]"),
      price = Number(priceInput.value),
      priced = priceInput.value !== "" && Number.isFinite(price) && price >= 0,
      enteredQty = Number.isSafeInteger(entered) && entered > 0 ? entered : 0;
    const costHint = row.querySelector("[data-sale-cost-hint]"),
      costs = [];
    const allocations = row._saleMatrixOwner ? [] : null;
    let pending = enteredQty || (id ? 1 : 0),
      lowPairs = 0,
      highest = 0;
    for (const l of eligible) {
      if (!pending) break;
      const free = remaining.get(l.lot_id) || 0,
        take = Math.min(pending, free);
      if (take) {
        const cost = Number(l.unit_cost);
        if (allocations && enteredQty) allocations.push({ qty: take, cost: l.unit_cost });
        if (l.unit_cost != null && l.unit_cost !== "" && Number.isFinite(cost)) costs.push(cost);
        (priced &&
          Number.isFinite(cost) &&
          money(price) < money(cost) &&
          ((lowPairs += take), (highest = Math.max(highest, cost))),
          enteredQty && remaining.set(l.lot_id, free - take),
          (pending -= take));
      }
    }
    const tr = (x) => interfaceLanguage.translate(x);
    if (allocations) row._saleMatrixCost = { qty: enteredQty, price: priceInput.value, allocations };
    const low = costs.length ? Math.min(...costs) : 0,
      high = costs.length ? Math.max(...costs) : 0;
    const costText = costs.length
      ? (enteredQty ? tr("本行批次进价") : tr("首批进价")) +
        "：" +
        fmt(low) +
        (high !== low ? "～" + fmt(high) : "") +
        "/" +
        tr("双")
      : "";
    costHint.hidden = !costText;
    if (costHint.textContent !== costText) costHint.textContent = costText;
    const priceWarning = row.querySelector("[data-price-warning]");
    ((priceWarning.hidden = !lowPairs),
      (priceWarning.textContent = lowPairs
        ? (enteredQty
            ? lowPairs + " 双售价低于进货价，涉及批次最高 " + fmt(highest) + "/双"
            : "售价低于首批进货价 " + fmt(highest) + "/双") + "，仍可开单。"
        : ""));
  }
}

function saleFacetsForModel(available, model, color = "", size = "") {
  const matches = available.filter((v) => model && v.product_id === model);
  const only = (items, key) => {
    const values = [...new Set(items.map((v) => String(v[key])))];
    return values.length === 1 ? values[0] : "";
  };
  const colors = matches;
  if (!colors.some((v) => v.color === color)) color = "";
  if (!color) color = only(size ? colors.filter((v) => String(v.size) === size) : colors, "color");
  const sizes = matches.filter((v) => !color || v.color === color);
  if (!sizes.some((v) => String(v.size) === size)) size = "";
  if (!size) size = only(sizes, "size");
  if (!color && size)
    color = only(
      sizes.filter((v) => String(v.size) === size),
      "color",
    );
  const variants = matches.filter((v) => (!color || v.color === color) && (!size || String(v.size) === size));
  return { colors, sizes: matches.filter((v) => !color || v.color === color), color, size, variants };
}

function filterSaleRow(row, calc, changed) {
  const category = row.querySelector('[data-sale-category][aria-pressed="true"]').dataset.saleCategory;
  const supplier = row.querySelector("[name=supplier_id]").value,
    condition = row.querySelector("[name=condition]").value,
    model = row.querySelector("[name=sale_model]"),
    variant = row.querySelector("[name=variant_id]"),
    color = row.querySelector("[name=sale_color]"),
    size = row.querySelector("[name=sale_size]"),
    prior = variant.value,
    oldModel = model.value,
    available = saleVariants(category, supplier, condition);
  const keepSelection = changed === "supplier_id" && !!oldModel,
    usedColor = color.value,
    usedSize = size.value,
    hasModel = available.some((v) => v.product_id === oldModel);
  model.innerHTML = saleModelOptions(available);
  if (keepSelection && !hasModel) {
    const p = get(d, "products", oldModel),
      option = new Option(p.sku + " · " + p.name, p.id);
    option.dataset.saleUnavailable = "1";
    option.setAttribute("translate", "no");
    model.add(option);
  }
  model.value = keepSelection || hasModel ? oldModel : "";
  const facets = saleFacetsForModel(
    available,
    model.value,
    changed === "sale_model" ? "" : usedColor,
    changed === "sale_model" ? "" : usedSize,
  );
  if (changed === "same-line") facets.size = "";
  const previous = keepSelection && prior ? d.variants.find((v) => v.id === prior && v.product_id === oldModel) : null;
  const matches = keepSelection
    ? available.filter(
        (v) =>
          v.product_id === oldModel &&
          (!usedColor || v.color === usedColor) &&
          (!usedSize || String(v.size) === usedSize),
      )
    : [];
  if (keepSelection && (previous || usedColor || usedSize) && !matches.length) {
    facets.color = usedColor;
    facets.size = usedSize;
    facets.sizes = facets.colors.filter((v) => !usedColor || v.color === usedColor);
    facets.variants = previous ? [previous] : [];
  }
  const keepOption = (input, value, label) => {
    if (value && ![...input.options].some((o) => o.value === value)) input.add(new Option(label, value));
    input.value = value;
  };
  color.innerHTML = saleFacetOptions(facets.colors, "color", "请选择颜色");
  keepOption(color, facets.color, facets.color);
  color.disabled = !facets.colors.length;
  size.innerHTML = saleFacetOptions(facets.sizes, "size", "请选择尺码");
  keepOption(size, facets.size, facets.size + "码");
  size.disabled = !facets.sizes.length;
  variant.innerHTML = saleChoices(category, supplier, facets.variants);
  const candidate = facets.color && facets.size && facets.variants.length === 1 ? facets.variants[0].id : "";
  const conflict = candidate ? (calc.existingSelection?.(row, candidate) ?? -1) : -1;
  let note = row.querySelector("[data-sale-selection-blocked]");
  if (conflict >= 0) {
    const previous = row._acceptedSaleSelection,
      existing = [...row.parentElement.children][conflict];
    let message = saleDuplicateMessage({ first: conflict }),
      noticeRow = row,
      goToQty = false;
    if (
      previous &&
      prior === previous.variant &&
      (previous.variant !== candidate || previous.supplier !== supplier || previous.condition !== condition) &&
      changed !== "restore-selection"
    ) {
      // Undo a rejected change without touching the existing row's quantity or price.
      row.querySelector("[name=supplier_id]").value = previous.supplier;
      row.querySelector("[name=condition]").value = previous.condition;
      keepOption(model, previous.model, previous.model);
      keepOption(color, previous.color, previous.color);
      keepOption(size, previous.size, previous.size + "码");
      keepOption(variant, prior, prior);
      filterSaleRow(row, calc, "restore-selection");
    } else if (!prior && existing && changed !== "restore-selection") {
      const triedQty = Number(row.querySelector("[name=qty]").value);
      const triedPrice = row.querySelector("[name=price]").value,
        originalPrice = existing.querySelector("[name=price]").value;
      if (Number.isSafeInteger(triedQty) && triedQty > 0) message += " 此行原填 " + triedQty + " 双，数量未自动加入。";
      if (triedPrice !== "" && originalPrice !== "" && Number(triedPrice) !== Number(originalPrice))
        message += " 本次输入的单价和原行不同，请在原行核对。";
      row.remove();
      calc();
      noticeRow = existing;
      goToQty = true;
    } else {
      size.value = "";
      variant.value = "";
      row.dataset.supplierConflict = "false";
      calc();
    }
    note = noticeRow.querySelector("[data-sale-selection-blocked]");
    if (!note) {
      note = document.createElement("p");
      note.className = "notice";
      note.setAttribute("data-sale-selection-blocked", "");
      note.setAttribute("role", "status");
      noticeRow.append(note);
    }
    note.hidden = false;
    note.textContent = message;
    if (goToQty) {
      noticeRow.scrollIntoView({ block: "center" });
      noticeRow.querySelector("[name=qty]").focus({ preventScroll: true });
    }
    return;
  }
  if (note) note.hidden = true;
  variant.value = candidate;
  row._acceptedSaleSelection = candidate
    ? { variant: candidate, supplier, condition, model: model.value, color: color.value, size: size.value }
    : null;
  row.dataset.supplierConflict = String(!!supplier && keepSelection && !matches.length);
  if (prior && prior !== variant.value) {
    row.querySelector("[name=qty]").value = "";
    row.querySelector("[name=price]").value = "";
  }
  if (changed === "condition" && prior && prior === variant.value) row.querySelector("[name=price]").value = "";
  if (changed === "condition" || changed === "sale_model") delete row.dataset.sameLinePrice;
  row.querySelector("[data-sku-required]").hidden = true;
  row.querySelector("[data-sku-picker]").removeAttribute("aria-invalid");
  if (variant.value && (variant.value !== prior || changed === "condition"))
    variant.dispatchEvent(new Event("change", { bubbles: true }));
  else calc();
}

function previousSalePrices(data, customerName, customerId) {
  const name = String(customerName || "").trim(),
    result = new Map();
  if (!name) return result;
  let customer;
  try {
    customer = resolveSaleCustomer(data, name, customerId);
  } catch {
    return result;
  }
  if (!customer) return result;
  const orders = new Map();
  for (const [index, sale] of data.sales.entries())
    if (sale.customer_id === customer.id && sale.status !== "已取消") {
      const date = Date.parse(sale.created_at);
      orders.set(sale.id, { date: Number.isFinite(date) ? date : -Infinity, index });
    }
  if (!orders.size) return result;
  const variants = new Map(data.variants.map((v) => [v.id, v]));
  for (const line of data.sale_lines) {
    const order = orders.get(line.sale_id),
      variant = variants.get(line.variant_id);
    if (!order || !variant || !Number.isFinite(line.unit_price) || line.unit_price < 0) continue;
    const sku = variant.product_id,
      previous = result.get(sku);
    if (
      !previous ||
      order.date > previous.order.date ||
      (order.date === previous.order.date && order.index > previous.order.index)
    )
      result.set(sku, { order, prices: new Map() });
    const match = result.get(sku);
    if (match.order !== order) continue;
    const color = variant.color || "",
      condition = line.condition || "",
      price = money(line.unit_price);
    match.prices.set(JSON.stringify([price, color, condition]), { price, color, condition });
  }
  return result;
}

function paintPreviousSalePrices(rows, history) {
  for (const row of rows) {
    const model = row.querySelector("[name=sale_model]").value,
      notice = row.querySelector("[data-sale-price-history]");
    const prices = history.get(model)?.prices,
      ref = row.querySelector(".sale-price-reference");
    ref.hidden = !prices?.size && row.querySelector("[data-sale-cost-hint]").hidden;
    if (ref.hidden) ref.open = false;
    notice.hidden = !prices?.size;
    const tr = (v) => interfaceLanguage.translate(v);
    const text2 = prices?.size
      ? tr("上次售价") +
        "：" +
        [...prices.values()]
          .map((x) => {
            const details = [x.color, x.condition ? tr(x.condition) : ""].filter(Boolean).join(" · ");
            return fmt(x.price) + "/" + tr("双") + (details ? "（" + details + "）" : "");
          })
          .join("；")
      : "";
    if (notice.textContent !== text2) notice.textContent = text2;
  }
}

function addSameSaleLine(from, calc) {
  const original = (name) => from.querySelector("[name=" + name + "]");
  const model = original("sale_model").value,
    color = original("sale_color").value,
    price = original("price").value;
  if (!model || !color) return;
  from.insertAdjacentHTML("afterend", saleLine());
  const row = from.nextElementSibling,
    field = (name) => row.querySelector("[name=" + name + "]");
  field("sale_model").value = model;
  if (!field("sale_model").value) (field("sale_model").add(new Option("", model)), (field("sale_model").value = model));
  field("sale_color").add(new Option(color, color));
  field("sale_color").value = color;
  field("supplier_id").value = original("supplier_id").value;
  field("condition").value = original("condition").value;
  filterSaleRow(row, calc, "same-line");
  if (price !== "") {
    field("price").value = price;
    row.dataset.sameLinePrice = "1";
  }
  draftTouched = true;
  calc();
  (row.querySelector('[data-sale-option="sale_size"]:enabled') || row.querySelector("[data-sku-picker]")).focus({
    preventScroll: true,
  });
}

function saleLine() {
  const available = saleVariants("", "", "正品");

  // Keep the neutral state for model lookup, but don't show an “all” category in the test UI.
  const neutral =
    '<button type="button" data-sale-category="" aria-pressed="true"' +
    ' hidden aria-hidden="true" tabindex="-1"' +
    ">全部</button>";
  const category =
    '<div class="sale-chip-line"><span class="sale-sku-label">鞋类</span><div class="sale-chip-row" role="group" aria-label="筛选鞋类">' +
    neutral +
    "" +
    '<button type="button" data-sale-category="男鞋" aria-pressed="false">男鞋</button><button type="button" data-sale-category="女鞋" aria-pressed="false">女鞋</button>' +
    "</div></div>";
  const color =
    '<div class="sale-chip-line sale-color-filter"><span class="sale-sku-label">颜色</span><select name="sale_color" data-sale-facet ' +
    'aria-hidden="true" hidden tabindex="-1" ' +
    'disabled>\'+saleFacetOptions([],"color","请选择颜色")+\'</select><div class="sale-chip-row" role="group" aria-label="颜色" data-sale-chip-group="color"></div></div>';
  const size =
    '<div class="sale-chip-line sale-size-section"><div class="sale-size-header"><span class="sale-sku-label">尺码</span><p class="meta" data-hint>先选择进货型号</p></div><select name="sale_size" data-sale-facet aria-hidden="true" hidden disabled>\'+saleFacetOptions([],"size","请选择尺码")+\'</select><div class="sale-chip-row" role="group" aria-label="尺码" data-sale-chip-group="size"></div></div>';
  const condition =
    '<div class="sale-chip-line sale-grade-filter"><span class="sale-sku-label">商品状态</span><select name="condition" ' +
    'aria-hidden="true" hidden tabindex="-1"' +
    '><option>正品</option><option>折价</option></select><div class="sale-chip-row" role="group" aria-label="商品状态" data-sale-chip-group="condition"></div></div>';
  const filters = '<div class="sale-compact-filters">' + category + color + condition + "</div>" + size;
  return (
    '<div class="formline"><div class="row"><h3>开单明细' +
    " <span data-sale-line-number></span>" +
    '</h3><div class="sale-line-actions"><button type="button" class="secondary" data-sale-repeat hidden>' +
    "同款" +
    "</button>" +
    ('<button type="button" class="secondary" data-sale-clear>清除</button>' + btn("移除", "remove")) +
    '</div></div><div class="sale-supplier"><span class="sale-sku-label">供货商</span><select name="supplier_id" hidden aria-hidden="true" tabindex="-1">' +
    saleSupplierOptions(true) +
    '</select><div class="sale-chip-row sale-supplier-buttons" role="group" aria-label="供货商" data-sale-supplier-buttons></div></div><div class="sale-sku-control"><span class="sale-sku-label">进货型号</span><select name="sale_model" data-sale-facet tabindex="-1" aria-hidden="true" hidden>' +
    saleModelOptions(available) +
    '</select><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden><option value=""></option></select><div class="sale-sku-actions"><button type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择进货型号</span><span aria-hidden="true">▾</span></button><button type="button" class="secondary sale-intake-trigger" data-sale-intake aria-haspopup="dialog" disabled>' +
    "入库明细" +
    '</button></div><p class="meta" data-sku-required role="alert" hidden>请先选择型号</p></div>' +
    filters +
    '<div class="fields">' +
    field("qty", "双数", "number", 'inputmode="numeric" required min="1" step="1"') +
    '<div class="purchase-pair-price purchase-pair-inline sale-pair-captioned" data-sale-pair-price><span class="sale-pair-caption" aria-hidden="true">' +
    "销售单价 ¥" +
    "</span>" +
    pairPriceSteps(
      "售价",
      centeredPairPriceField("price", "每双售价", 'inputmode="decimal" required min="0" step=".01"'),
    ) +
    '<div class="sale-line-subtotal"><span>小计</span><strong data-sale-subtotal>0.00</strong></div>' +
    '</div></div><details class="sale-price-reference" hidden><summary>价格参考</summary><p class="meta" data-sale-cost-hint role="status" hidden></p><p class="meta" data-sale-price-history role="status" hidden></p></details><p class="meta" data-price-warning role="status" hidden></p></div>'
  );
}

function deliveryFields(info = {}, { heading = true } = {}) {
  return (
    '<div class="formline">' +
    (heading ? "<h3>收货资料</h3>" : "") +
    '<div class="fields">' +
    field("recipient", "收货人", "text", 'value="' + e(info.recipient || "") + '" maxlength="120"') +
    phoneField("联系电话", info.phone) +
    '</div><label>收货地址<textarea name="delivery_address" maxlength="500" rows="2">' +
    e(info.delivery_address || "") +
    '</textarea></label><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" style="width:18px;min-height:18px" name="save_default" checked>保存为客户常用地址</label></div>'
  );
}

function saleEntryContact() {
  // The entry builder creates the original fields synchronously after this returns.
  // Rearrange those exact nodes only; no input values, validation or handlers are replaced.
  queueMicrotask(() => mountSaleCompactExtras(document.querySelector("form#entry.sale-entry")));
  // 不复制字段或给字段改名；选择客户仍由既有逻辑回填原有三个收货控件。
  return (
    '<section class="sale-entry-contact" aria-labelledby="saleEntryContactTitle"><h3 id="saleEntryContactTitle">客户及收货信息</h3>' +
    partyPicker(false) +
    '<p class="meta" data-matrix-history-customer-hint role="status" hidden></p><details class="sale-contact-details"><summary><span>收货资料</span><small data-sale-contact-summary translate="no"></small></summary>' +
    deliveryFields({}, { heading: false }) +
    "</details></section>"
  );
}

function mountSaleCompactExtras(form) {
  if (!form?.isConnected || form.querySelector(".sale-compact-footer")) return;
  const memo = form.elements.memo?.closest("label"),
    photo = form.querySelector(".entry-photo"),
    paid = form.elements.paid?.closest("label")?.parentElement,
    method = form.elements.payMethod?.closest("label"),
    total = form.querySelector("#total"),
    preview = form.querySelector("[data-entry-preview]"),
    payment = form.querySelector(".sale-payment");
  if (!memo || !photo || !paid || !method || !total || !preview || !payment) return;
  paid.classList.add("sale-paid-fields");
  method.classList.add("sale-method-field");
  const extra = document.createElement("details");
  extra.className = "sale-entry-extras";
  const summary = document.createElement("summary");
  summary.textContent = "更多信息";
  const pickingNote = form.elements.pickingNote?.closest("label");
  extra.append(summary, ...(pickingNote ? [pickingNote] : []), memo, photo);
  payment.after(extra);
  const add = form.querySelector(':scope > button[data-action="add"]');
  if (add) {
    const actions = document.createElement("div");
    actions.className = "sale-secondary-actions";
    extra.before(actions);
    actions.append(add, extra);
  }

  const footer = document.createElement("div");
  footer.className = "sale-compact-footer";
  preview.before(footer);
  footer.append(total, preview);
  // The scroll region and footer are separate layout rows, never an overlay.
  // All controls stay inside the same original form (including the submitter).
  const content = document.createElement("div");
  content.className = "sale-scroll-content";
  for (const child of [...form.children]) if (child !== footer) content.append(child);
  form.prepend(content);
  form.classList.add("sale-docked");
  paintSaleContactDisclosure(form);
  mountSaleFacetExperience(form);
  mountSaleLineSummary(form);
  paintSaleKeyboardFooter();
  // New experience sale defaults to unpaid, as approved. Reuse the existing
  // collection change handler so amount, visibility and validation stay linked.
  // Only a blank initial field is set; an explicitly chosen state is untouched.
  const collection = form.elements.collection_state;
  if (collection && collection.value === "") {
    collection.value = "none";
    collection.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

function paintSaleKeyboardFooter() {
  const form = document.querySelector("form#entry.sale-entry"),
    vp = window.visualViewport;
  if (!form) return;
  const active = document.activeElement,
    editing = form.contains(active) && active?.matches("input:not([type=file]),textarea");
  // Keyboard resize can transiently blur or replace the active input (Chromium
  // CI observed document.body as focus during the resize). The large unzoomed
  // visual-viewport reduction is the signal; keep the toolbar out until it recovers.
  const narrow = !!(vp && vp.scale < 1.1 && window.innerHeight - vp.height > 120);
  form.classList.toggle("sale-keyboard-open", narrow);
  const height = Math.round(vp && vp.scale < 1.1 ? vp.height : window.innerHeight),
    value = height + "px";
  if (document.body.style.getPropertyValue("--sale-dock-height") !== value)
    document.body.style.setProperty("--sale-dock-height", value);
  if (narrow && editing && active)
    requestAnimationFrame(() => {
      if (form.contains(active) && document.activeElement === active) active.scrollIntoView({ block: "nearest" });
    });
}

function paintSaleContactDisclosure(form, collapse = false) {
  const details = form?.querySelector(".sale-contact-details");
  if (!details) return;
  const filled = ["recipient", "phone", "delivery_address"].every((name) =>
    String(form.elements[name]?.value || "").trim(),
  );
  const lang = document.documentElement.lang?.split("-")[0] || "zh";
  const messages = { zh: "待填写", en: "Not complete", ja: "未入力あり" };
  const summary = details.querySelector("[data-sale-contact-summary]"),
    address = String(form.elements.delivery_address?.value || "").trim();
  // Keep the node under a pointer stable if customer blur repeats change.
  const label = address || messages[lang] || messages.zh;
  if (summary.textContent !== label) summary.textContent = label;
  if (summary.title !== address) summary.title = address;
  // A native blur may emit a second change when the user first taps the
  // disclosure. Only a genuinely different customer should auto-open/close it.
  const party = String(form.elements.party?.value || "").trim();
  if (form._saleDisclosureParty === undefined) form._saleDisclosureParty = collapse ? "" : party;
  if (collapse && party !== form._saleDisclosureParty) {
    form._saleDisclosureParty = party;
    details.open = !filled;
  }
}

function saleSupplierShortcut(id) {
  if (!id) return true;
  // Read existing suppliers from the current ledger. Initial positions are by creation order, never fixed names.
  const eligible = (d?.suppliers || []).filter((p) => p.id);
  const ordered = eligible
    .slice()
    .sort(
      (a, b) =>
        String(a.created_at || "").localeCompare(String(b.created_at || "")) ||
        String(a.id).localeCompare(String(b.id)),
    );
  return ordered.slice(0, 5).some((p) => p.id === id && !p.inactive_at);
}

function saleOtherSupplierMarkup(select, names) {
  const selected = names.get(select.value) || interfaceLanguage.translate("全部");
  return (
    '<button type="button" class="secondary sale-supplier-field" data-sale-other-supplier aria-haspopup="dialog" aria-label="' +
    e(interfaceLanguage.translate("供货商") + "：" + selected) +
    '" title="' +
    e(selected) +
    '"><span class="sale-selected-supplier" data-supplier-current-name translate="no">' +
    e(selected) +
    '</span><span aria-hidden="true">▾</span></button>'
  );
}

function bindSaleOtherSupplier(form) {
  // 事件委托覆盖后续添加的商品行，不增建任何会被开单读取的字段。
  form.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-sale-other-supplier]");
    if (!trigger || dlg.open) return;
    const row = trigger.closest(".formline"),
      select = row?.querySelector("[name=supplier_id]");
    if (!select) return;
    // 复用原滚轮和原选择框，确认时沿用原 change 事件与库存校验。
    const names = new Map(d.suppliers.map((item) => [item.id, item.name]));
    const modal = document.querySelector("#shoeSelectWheel"),
      list = modal?.querySelector("#shoeWheelList");
    const readout = document.createElement("p");
    readout.className = "sale-supplier-full-option";
    const update = () => {
      const text = list?.querySelector('[aria-selected="true"]')?.textContent || "";
      if (readout.textContent !== text) readout.textContent = text;
    };
    const observer = list ? new MutationObserver(update) : null;
    openShoeSelect(select, {
      title: interfaceLanguage.translate("供货商"),
      search: true,
      trigger,
      valid: (option) => !option.value || names.has(option.value),
      label: (option) => (option.value ? names.get(option.value) || option.label : interfaceLanguage.translate("全部")),
      onClose: () => {
        observer?.disconnect();
        readout.remove();
        // 选中后原按钮区可能重绘；恢复至这行的新按钮。
        if (row.isConnected)
          requestAnimationFrame(() => row.querySelector("[data-sale-other-supplier]")?.focus({ preventScroll: true }));
      },
    });
    if (list && modal.open) {
      list.after(readout);
      update();
      observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
    }
  });
}

function saleIntakeOrders(data, model, supplier) {
  const variants = new Set(data.variants.filter((v) => v.product_id === model).map((v) => v.id));
  const ids = new Set(data.purchase_lines.filter((l) => variants.has(l.variant_id)).map((l) => l.purchase_id));
  return data.purchases
    .filter((p) => ids.has(p.id) && !p.voided_at && (!supplier || p.supplier_id === supplier))
    .sort(
      (a, b) =>
        (+new Date(b.created_at) || 0) - (+new Date(a.created_at) || 0) ||
        String(orderNumber(b)).localeCompare(String(orderNumber(a)), "en", { numeric: true }),
    );
}

function openSaleIntake(trigger) {
  if (dlg.open) return;
  const row = trigger.closest(".formline"),
    model = row.querySelector("[name=sale_model]").value,
    supplier = row.querySelector("[name=supplier_id]").value;
  if (!model) return;
  const orders = saleIntakeOrders(d, model, supplier),
    byId = new Map(orders.map((p) => [String(p.id), p]));
  function body(id) {
    const purchaseLots = new Map(d.purchase_lines.filter((l) => l.purchase_id === id).map((l) => [l.id, l]));
    const saleById = new Map(d.sales.map((s) => [s.id, s])),
      variantById = new Map(d.variants.map((v) => [v.id, v]));
    const shipmentById = new Map(d.shipments.map((s) => [s.id, s])),
      shipmentLineById = new Map(d.shipment_lines.map((l) => [l.id, l]));
    const shipmentFor = (movement) => shipmentById.get(shipmentLineById.get(movement.shipment_line_id)?.shipment_id);
    const flow = (m) => {
      const shipment = shipmentFor(m),
        sale = saleById.get(shipment?.sale_id);
      const kind = m.purchase_void
        ? "进货作废"
        : m.adjustment_reason
          ? m.qty_delta > 0
            ? "盘盈"
            : "盘亏"
          : m.qty_delta > 0
            ? "入库"
            : sale
              ? "已发货"
              : "出库";
      return (
        '<div class="meta">' +
        e(
          kind +
            " · " +
            Math.abs(m.qty_delta) +
            " 双 · " +
            (m.condition || "") +
            " · " +
            dt(m.created_at) +
            (sale ? " · " + orderNumber(sale) : "") +
            (shipment ? " · " + orderNumber(shipment) : ""),
        ) +
        "</div>" +
        (m.adjustment_reason ? '<div class="meta">' + e(m.adjustment_reason) + "</div>" : "")
      );
    };
    const reserved = d.sale_lines.filter(
      (l) => purchaseLots.has(l.lot_id) && saleById.get(l.sale_id)?.status === "待发货",
    );
    const reservedHtml = reserved.length
      ? '<details class="purchase-detail-more"><summary>待发货锁定</summary>' +
        reserved
          .map((l) => {
            const v = variantById.get(l.variant_id);
            return (
              '<p class="meta">' +
              e(
                [orderNumber(saleById.get(l.sale_id)), v ? label(d, v) : "", l.qty + " 双"].filter(Boolean).join(" · "),
              ) +
              "</p>"
            );
          })
          .join("") +
        "</details>"
      : "";
    const batch = d.inventory_movements.filter((m) => purchaseLots.has(m.lot_id)),
      sums = new Map();
    for (const [lotId, line] of purchaseLots) {
      const v = variantById.get(line.variant_id);
      if (!v) continue;
      if (!sums.has(v.id)) sums.set(v.id, { v, physical: 0, reserved: 0 });
      sums.get(v.id).physical += batch.filter((m) => m.lot_id === lotId).reduce((n, m) => n + Number(m.qty_delta), 0);
      sums.get(v.id).reserved += reserved.filter((l) => l.lot_id === lotId).reduce((n, l) => n + Number(l.qty), 0);
    }
    const stockHtml = sums.size
      ? '<details class="purchase-detail-more"><summary>本批库存</summary>' +
        [...sums.values()]
          .map(
            (x) =>
              '<p class="meta">' +
              e(label(d, x.v) + " · 实物 " + x.physical + " 双 · 可用 " + (x.physical - x.reserved) + " 双") +
              "</p>",
          )
          .join("") +
        "</details>"
      : "";
    const photos = attachmentPhotos(d, "purchase", id);
    return (
      purchaseDetail(id, flow, d, false, "", true) +
      stockHtml +
      reservedHtml +
      (photos.length
        ? '<details class="purchase-detail-more"><summary>附件照片</summary>' +
          photos.map((a) => attachmentPhotoTag(a, "sale-intake-photo")).join("") +
          "</details>"
        : "")
    );
  }
  const listed = orders
    .map((p) => {
      const supplierName = d.suppliers.find((s) => s.id === p.supplier_id)?.name;
      return (
        '<details class="purchase-detail-more sale-intake-order" data-intake-id="' +
        e(p.id) +
        '"><summary><span translate="no">' +
        e([orderNumber(p), beijingDateKey(p.created_at), supplierName].filter(Boolean).join(" · ")) +
        "</span></summary><div></div></details>"
      );
    })
    .join("");
  dlg.innerHTML =
    '<section class="sale-review sale-intake-sheet" aria-label="入库明细"><div class="row sale-review-head"><h2>入库明细</h2>' +
    btn("关闭", "close") +
    "</div>" +
    (orders.length === 1
      ? body(orders[0].id)
      : orders.length > 1
        ? '<label>查进货单号<input type="search" data-intake-search autocomplete="off" placeholder="查进货单号"></label><p class="meta" data-intake-empty hidden>未找到这个单号</p>' +
          listed
        : '<p class="meta">该型号没有入库单</p>') +
    "</section>";
  const search = dlg.querySelector("[data-intake-search]");
  if (search)
    search.addEventListener("input", () => {
      const term = search.value.trim().toLowerCase();
      let count = 0;
      for (const item of dlg.querySelectorAll("[data-intake-id]")) {
        const order = byId.get(item.dataset.intakeId);
        item.hidden = !orderLookupText(order).toLowerCase().includes(term);
        if (!item.hidden) count++;
      }
      dlg.querySelector("[data-intake-empty]").hidden = !!count;
    });
  for (const item of dlg.querySelectorAll("[data-intake-id]"))
    item.addEventListener("toggle", () => {
      if (!item.open || item.dataset.loaded) return;
      const purchase = byId.get(item.dataset.intakeId);
      if (purchase) {
        item.lastElementChild.innerHTML = body(purchase.id);
        item.dataset.loaded = "true";
      }
    });
  dlg.addEventListener(
    "close",
    () => {
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  dlg.showModal();
  dlg.scrollTop = 0;
}

// pages/sale-sizes
function saleMatrixFacetEvidence(data, model) {
  if (matrixFacetLedger !== data) {
    matrixFacetLedger = data;
    matrixFacetIndex = new Map();
    const models = new Map(data.variants.map((v) => [v.id, v.product_id])),
      source = lotSupplierLookup(data);
    for (const lot of lots(data)) {
      const id = models.get(lot.variant_id);
      if (!id) continue;
      let item = matrixFacetIndex.get(id);
      if (!item) {
        item = { sources: new Set(), stock: new Map() };
        matrixFacetIndex.set(id, item);
      }
      const supplier = source(lot.lot_id);
      item.sources.add(supplier);
      if (lot.available > 0) {
        for (const key of ["all", supplier]) {
          let grades = item.stock.get(key);
          if (!grades) {
            grades = new Set();
            item.stock.set(key, grades);
          }
          grades.add(lot.condition);
        }
      }
    }
  }
  return matrixFacetIndex.get(model);
}

function paintSaleMatrixGradeChoices(row) {
  const model = matrixField(row, "sale_model").value,
    supplier = matrixField(row, "supplier_id").value,
    grade = matrixField(row, "condition").value;
  const grades = model ? saleMatrixFacetEvidence(d, model)?.stock.get(supplier || "all") : null;
  const category = d.products.find((p) => p.id === model)?.category,
    known = shoeCategories.includes(category) ? category : "";
  for (const button of row.querySelectorAll("[data-sale-category]")) {
    const value = button.dataset.saleCategory;
    if (!value) continue;
    // The product attribute is not an explicit search filter. Mark the current
    // model's real category without changing which models the picker may show.
    button.hidden = !!known && value !== known;
    button.toggleAttribute("data-model-derived", !!known && value === known);
    if (known && value === known) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  const unique = grades?.size === 1 && grades.has(grade);
  for (const button of row.querySelectorAll('[data-sale-option="condition"]')) {
    // A model with a single available quality needs no redundant other choice.
    // Never switch the user's current quality or hide a valid alternative.
    button.hidden = !!unique && button.dataset.saleValue !== grade;
  }
}

function mountSaleFacetExperience(form) {
  if (form.dataset.saleFacetWired) return;
  form.dataset.saleFacetWired = "1";
  const lines = form.querySelector("#lines");
  if (!lines) return;
  // Model selection may bring out a source only if its real stock history is
  // unambiguous. Never overwrite the operator's explicit supplier filter.
  form.addEventListener(
    "change",
    (ev) => {
      if (ev.target.name !== "sale_model") return;
      const row = ev.target.closest(".sale-size-matrix-row");
      if (!row) return;
      const model = matrixField(row, "sale_model").value,
        supplier = matrixField(row, "supplier_id");
      if (!model || supplier.value) return;
      const evidence = saleMatrixFacetEvidence(d, model),
        sources = evidence?.sources;
      // Unknown origins and old multiple-supplier models must remain manual.
      if (!sources || sources.size !== 1 || sources.has("")) return;
      const id = [...sources][0],
        available = evidence.stock.get(id)?.has(matrixField(row, "condition").value);
      const option = [...supplier.options].find((o) => o.value === id && !o.disabled);
      if (available && option) supplier.value = id;
    },
    true,
  );
  const paint = () => {
    if (!form.isConnected) return;
    for (const row of lines.children) {
      if (!row._saleMatrix) continue;
      paintSaleMatrixGradeChoices(row);
      // The matrix uses several per-size quantities, not the legacy single
      // variant input. Report the same currently available size caps here.
      if (
        matrixField(row, "sale_model").value &&
        matrixField(row, "sale_color").value &&
        row._saleMatrix &&
        row.dataset.supplierConflict !== "true"
      ) {
        const available = [...row._saleMatrix.picks.values()].reduce(
            (sum, v) => sum + Math.max(0, Number(v.left) || 0),
            0,
          ),
          hint = row.querySelector("[data-hint]");
        const text =
          interfaceLanguage.translate("本行可开") + " " + available + " " + interfaceLanguage.translate("双");
        if (hint.textContent !== text) hint.textContent = text;
      }
    }
  };
  // The stock painter changes the existing hint and option nodes when data or
  // a selection changes. Observe only its child nodes, not our own attributes.
  const observer = new MutationObserver(paint);
  observer.observe(lines, { subtree: true, childList: true });
  paint();
}

function mountSaleLineSummary(form) {
  const lines = form.querySelector("#lines");
  if (!lines || form.dataset.saleSummaryWired) return;
  form.dataset.saleSummaryWired = "1";
  const eligible = (row) => {
    const state = row?._saleMatrix,
      price = row?.querySelector('[name="price"]');
    if (
      !state ||
      !matrixField(row, "sale_model").value ||
      !matrixField(row, "sale_color").value ||
      !price ||
      price.value === "" ||
      !price.validity.valid ||
      !state.values.size ||
      !state.qtyError.hidden
    )
      return false;
    for (const [size, raw] of state.values) {
      const n = Number(raw),
        cap = state.picks.get(size)?.left || 0;
      const field = state.details.querySelector('[data-sale-matrix-price="' + CSS.escape(size) + '"] input');
      if (!Number.isSafeInteger(n) || n < 1 || n > cap || (field && !field.validity.valid)) return false;
    }
    return row.dataset.supplierConflict !== "true";
  };
  const expand = (row) => {
    if (!row?.hasAttribute("data-sale-summary-collapsed")) return;
    row.removeAttribute("data-sale-summary-collapsed");
    const summary = row.querySelector("[data-sale-edit-summary]");
    if (summary) {
      summary.hidden = true;
      summary.setAttribute("aria-expanded", "true");
    }
  };
  const paint = (row) => {
    if (!row?.hasAttribute("data-sale-summary-collapsed")) return;
    if (!eligible(row)) {
      expand(row);
      return;
    }
    const button = row.querySelector("[data-sale-edit-summary]"),
      state = row._saleMatrix,
      quantity = [...state.values.values()].reduce((sum, value) => sum + Number(value), 0),
      name = row.querySelector("[data-sku-trigger-label]").textContent,
      grade = matrixField(row, "condition").value,
      color = matrixField(row, "sale_color").value,
      amount = row.querySelector("[data-sale-subtotal]").textContent;
    const parts = [
      name,
      color,
      interfaceLanguage.translate(grade),
      quantity + " " + interfaceLanguage.translate("双"),
      amount,
    ];
    const label = parts.filter(Boolean).join(" · ");
    const text = button.querySelector("[data-sale-summary-text]");
    if (text.textContent !== label) text.textContent = label;
  };
  const collapse = (row) => {
    if (!eligible(row)) return;
    let button = row.querySelector("[data-sale-edit-summary]");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "sale-detail-summary";
      button.dataset.saleEditSummary = "";
      button.innerHTML = '<span data-sale-summary-text translate="no"></span><span>展开编辑</span>';
      row.append(button);
    }
    row.setAttribute("data-sale-summary-collapsed", "1");
    button.hidden = false;
    button.setAttribute("aria-expanded", "false");
    paint(row);
  };
  const pendingAdd = new WeakMap();
  form.addEventListener(
    "click",
    (ev) => {
      const summary = ev.target.closest("[data-sale-edit-summary]");
      if (summary) {
        expand(summary.closest(".formline"));
        return;
      }
      const add = ev.target.closest('[data-action="add"], [data-sale-repeat]');
      if (!add) return;
      const previous = add.hasAttribute("data-sale-repeat") ? add.closest(".formline") : lines.lastElementChild;
      pendingAdd.set(ev, { previous, count: lines.children.length });
    },
    true,
  );
  // This bubble listener is registered after the original form handler; its
  // existing add/repeat operation has finished before we collapse a row.
  form.addEventListener("click", (ev) => {
    const add = pendingAdd.get(ev);
    if (add && form.isConnected && lines.children.length > add.count && add.previous?.isConnected)
      collapse(add.previous);
  });
  // A concurrent stock change, invalid field or failed draft must expose the
  // original editing controls, not leave a validation error in a hidden row.
  const refresh = () => {
    // If removing a later detail leaves one item, expose its normal editor.
    if (lines.children.length === 1) {
      expand(lines.firstElementChild);
      return;
    }
    for (const row of lines.querySelectorAll(":scope > [data-sale-summary-collapsed]")) paint(row);
  };
  const observer = new MutationObserver(refresh);
  observer.observe(lines, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "aria-valuemax", "aria-valuenow"],
  });
  form.addEventListener("invalid", (ev) => expand(ev.target.closest(".formline")), true);
  form.addEventListener(
    "submit",
    () => {
      for (const row of lines.querySelectorAll(":scope > [data-sale-summary-collapsed]"))
        if (!eligible(row)) expand(row);
    },
    true,
  );
}

function prepareSaleSizeMatrix(row) {
  if (row._saleMatrix) return row._saleMatrix;
  row.classList.add("sale-size-matrix-row");
  const qty = matrixField(row, "qty");
  qty.required = false;
  qty.disabled = true;
  qty.closest("label").hidden = true;
  matrixField(row, "variant_id").required = false;
  const price = matrixField(row, "price");
  row.querySelector("[data-sale-pair-price]").addEventListener("click", (event) => {
    const button = event.target.closest("[data-pair-price-step]");
    if (!button || saving || price.disabled || price.validity.badInput) return;
    const next = stepPurchasePrice(price.value, Number(button.dataset.pairPriceStep));
    if (next === null || next === price.value) return;
    price.value = next;
    draftTouched = true;
    price.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const details = document.createElement("details");
  details.className = "sale-matrix-prices";
  details.innerHTML = "<summary>个别尺码不同价格</summary><div data-matrix-overrides></div>";
  const cost = document.createElement("section");
  cost.className = "sale-matrix-cost";
  cost.setAttribute("aria-label", "预计进货成本和毛利");
  cost.innerHTML =
    '<p data-matrix-cost-amount></p><p data-matrix-profit></p><p data-matrix-loss role="status" hidden></p>';
  // 成本和警示在售价下方可见，不藏到入库明细或历史价格里。
  const prices = document.createElement("section");
  prices.dataset.matrixPriceHistory = "";
  prices.hidden = true;
  row.querySelector(".fields").after(cost, prices, details);
  const status = document.createElement("p");
  status.className = "sale-matrix-error";
  status.setAttribute("role", "alert");
  status.hidden = true;
  row.querySelector(".fields").before(status);
  const qtyError = document.createElement("p");
  qtyError.className = "sale-matrix-error";
  qtyError.dataset.saleMatrixQtyError = "";
  qtyError.setAttribute("role", "status");
  qtyError.hidden = true;
  row.querySelector('[data-sale-chip-group="size"]').closest(".sale-chip-line").after(qtyError);
  const state = {
    signature: null,
    values: new Map(),
    overrides: new Map(),
    picks: new Map(),
    projections: new Map(),
    sizes: new Map(),
    status,
    details,
    qtyError,
  };
  row._saleMatrix = state;
  return state;
}

function syncSaleMatrixScope(row) {
  const state = prepareSaleSizeMatrix(row),
    signature = JSON.stringify(matrixScope(row));
  if (state.signature !== signature) {
    if (state.signature !== null && state.values.size) {
      state.details.open = false;
      state.status.hidden = false;
      state.status.textContent = "商品选项已改变，请重新核对尺码和双数。";
    }
    state.signature = signature;
    state.values.clear();
    state.overrides.clear();
    state.picks.clear();
    state.projections.clear();
  }
  return state;
}

function paintInlineSaleQtyWheel(row, cell, input, state, size, canEdit) {
  const limit = canEdit ? Number(input.max) : 0,
    signature = state.signature,
    variant = state.picks.get(size)?.id;
  const max = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 500000) : 0;
  const raw = Number(input.value) || 0,
    picked = Math.max(0, Math.min(max, raw));
  const dial = cell.querySelector(".sale-inline-qty");
  const key = JSON.stringify([signature, variant, max]);
  let wheel = dial.firstElementChild;
  if (dial._saleWheelKey !== key || Number(wheel?.getAttribute("aria-valuenow")) !== picked) {
    dial._saleWheelKey = key;
    wheel = document.createElement("div");
    wheel.className = "box-qty-wheel";
    wheel.dataset.saleMatrixQty = size;
    wheel.tabIndex = max ? 0 : -1;
    wheel.setAttribute("role", "spinbutton");
    wheel.setAttribute("aria-valuemin", "0");
    wheel.setAttribute("aria-valuemax", String(max));
    wheel.setAttribute("aria-disabled", String(!max));
    dial.replaceChildren(wheel);
    let ready = false;
    const setQuantity = (n) => {
      if (
        !ready ||
        !max ||
        !wheel.isConnected ||
        input.disabled ||
        saving ||
        screen !== "sale" ||
        row._saleMatrix?.signature !== signature ||
        row._saleMatrix?.picks.get(size)?.id !== variant ||
        !Number.isSafeInteger(n) ||
        n < 0 ||
        n > Number(input.max)
      )
        return;
      const value = n ? String(n) : "";
      if (input.value !== value) {
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    boxSizeQuantityWheel(wheel, picked, setQuantity, max);
    ready = true;
    // If stock shrinks, explicitly tapping the highlighted cap can correct the old quantity.
    wheel.addEventListener("click", (ev) => {
      if (Number(input.value) <= Number(input.max)) return;
      const option = ev.target.closest("[data-wheel-value]");
      if (option) setQuantity(Number(option.dataset.wheelValue));
    });
  }
  wheel.setAttribute("aria-label", size + " " + interfaceLanguage.translate("码双数"));
  wheel.toggleAttribute("aria-invalid", input.hasAttribute("aria-invalid"));
}

function saleMatrixQuantityNotice(size, raw, available) {
  const qty = Number(raw);
  if (!Number.isSafeInteger(qty) || qty < 1) return size + " 码请输入整双数量";
  return qty > available ? size + " 码最多 " + available + " 双，已填 " + qty + " 双" : "";
}

function paintSaleMatrixSizes(row, sizes, enabled) {
  const state = syncSaleMatrixScope(row),
    host = row.querySelector('[data-sale-chip-group="size"]');
  if (!host.classList.contains("sale-matrix-size-grid")) {
    host.classList.add("sale-matrix-size-grid");
    host.replaceChildren();
  }
  host
    .closest(".sale-chip-line")
    .classList.toggle("sale-matrix-all-out", enabled && sizes.length > 0 && sizes.every((v) => v.left === 0));
  const used = new Set();
  for (const v of sizes) {
    used.add(v.size);
    let cell = state.sizes.get(v.size);
    if (!cell) {
      cell = document.createElement("div");
      cell.className = "sale-matrix-cell";
      cell.innerHTML =
        '<span class="sale-matrix-label"></span><small data-matrix-left></small><div class="box-size-dial sale-inline-qty"></div>';
      cell.querySelector(".sale-matrix-label").textContent = v.size;
      state.sizes.set(v.size, cell);
      host.append(cell);
    }
    const canEdit = enabled && v.left > 0 && !!v.id;
    cell.classList.toggle("sale-matrix-no-stock", !canEdit);
    cell.querySelector("[data-matrix-left]").textContent = "余 " + v.left;
    if (v.id) state.picks.set(v.size, v);
    else state.picks.delete(v.size);
    // Keep the field in the same position for every size; zero stock cannot be entered.
    let input = cell.querySelector("input");
    if (!input) {
      input = document.createElement("input");
      input.type = "number";
      input.inputMode = "none";
      input.readOnly = true;
      input.min = "1";
      input.step = "1";
      input.hidden = true;
      cell.append(input);
      input.addEventListener("input", () => {
        if (input.disabled) return;
        if (input.value === "" || input.value === "0") {
          state.values.delete(v.size);
          state.overrides.delete(v.size);
        } else state.values.set(v.size, input.value);
        input.toggleAttribute("aria-invalid", !!input.value && input.value !== "0" && !input.validity.valid);
        state.status.hidden = true;
        draftTouched = true;
      });
    }
    input.disabled = !canEdit;
    input.max = String(v.left);
    const entered = canEdit ? state.values.get(v.size) || "" : "";
    if ((input.disabled || document.activeElement !== input) && input.value !== entered) input.value = entered;
    input.toggleAttribute(
      "aria-invalid",
      !input.disabled && !!input.value && input.value !== "0" && !input.validity.valid,
    );
    paintInlineSaleQtyWheel(row, cell, input, state, v.size, canEdit);
  }
  for (const [key, cell] of state.sizes)
    if (!used.has(key)) {
      cell.remove();
      state.sizes.delete(key);
      state.picks.delete(key);
    }
  const soldOut = [...state.values.keys()].filter((key) => !(state.picks.get(key)?.left > 0));
  if (soldOut.length) {
    state.status.hidden = false;
    state.status.textContent = soldOut.join("、") + " 码已无余量，请清除本行筛选后重新录入。";
  }
  const warnings = [...state.values]
    .map(([size, raw]) => saleMatrixQuantityNotice(size, raw, state.picks.get(size)?.left || 0))
    .filter(Boolean);
  const notice = warnings.join("；");
  if (state.qtyError.textContent !== notice) state.qtyError.textContent = notice;
  state.qtyError.hidden = !notice;
  paintSaleMatrixPrices(state);
}

function paintSaleMatrixPrices(state) {
  const host = state.details.querySelector("[data-matrix-overrides]");
  state.details.hidden = !state.values.size;
  for (const child of [...host.children]) if (!state.values.has(child.dataset.saleMatrixPrice)) child.remove();
  for (const key of state.values.keys()) {
    if ([...host.children].some((c) => c.dataset.saleMatrixPrice === key)) continue;
    const label = document.createElement("label");
    label.dataset.saleMatrixPrice = key;
    label.textContent = key + " 码单价";
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "decimal";
    input.min = "0";
    input.step = ".01";
    input.placeholder = "留空用共用单价";
    input.value = state.overrides.get(key) || "";
    input.addEventListener("input", () => {
      if (input.value) state.overrides.set(key, input.value);
      else state.overrides.delete(key);
      state.status.hidden = true;
      draftTouched = true;
    });
    label.append(input);
    host.append(label);
  }
}

function saleMatrixRows(host, includeControls) {
  const result = [];
  for (const row of host.children) {
    const state = syncSaleMatrixScope(row);
    if (includeControls) result.push(row);
    const [model, supplier, color, grade] = matrixScope(row),
      base = matrixField(row, "price").value;
    if (!model || !color) continue;
    for (const [key, value] of state.values) {
      const v = state.picks.get(key),
        n = Number(value);
      if (!v?.id || !Number.isSafeInteger(n) || n < 1) continue;
      let item = state.projections.get(key);
      if (!item) {
        const holder = document.createElement("div");
        holder.innerHTML = saleLine();
        item = holder.firstElementChild;
        item._saleMatrixOwner = row;
        state.projections.set(key, item);
      }
      matrixOption(matrixField(item, "sale_model"), model);
      matrixOption(matrixField(item, "supplier_id"), supplier);
      matrixOption(matrixField(item, "sale_color"), color);
      matrixOption(matrixField(item, "sale_size"), key);
      matrixOption(matrixField(item, "variant_id"), v.id);
      matrixOption(matrixField(item, "condition"), grade);
      matrixField(item, "qty").value = value;
      matrixField(item, "price").value = state.overrides.get(key) ?? base;
      result.push(item);
    }
  }
  return result;
}

function validateSaleMatrix(host, form) {
  for (const [i, row] of [...host.children].entries()) {
    const state = syncSaleMatrixScope(row),
      scope = matrixScope(row);
    let message = "",
      focus = null;
    if (!scope[0]) {
      message = "先选择进货型号";
      focus = row.querySelector("[data-sku-picker]");
    } else if (!scope[2]) {
      message = "先选择颜色";
      focus = row.querySelector('[data-sale-option="sale_color"]:enabled');
    } else if (!state.values.size) {
      message = "至少填写一个有货尺码的双数";
      focus = row.querySelector(".sale-matrix-cell:not(.sale-matrix-no-stock) [data-sale-matrix-qty]");
    }
    for (const [key, raw] of state.values) {
      if (message) break;
      const n = Number(raw),
        left = state.picks.get(key)?.left || 0;
      if (!Number.isSafeInteger(n) || n <= 0 || n > left) {
        message = key + " 码请输入 1 到 " + left + " 双内的整数";
        focus = state.sizes.get(key)?.querySelector("[data-sale-matrix-qty]");
      }
      const override = state.details.querySelector('[data-sale-matrix-price="' + CSS.escape(key) + '"] input');
      if (!message && override && !override.validity.valid) {
        message = key + " 码单价不正确";
        state.details.open = true;
        focus = override;
      }
    }
    if (!message) continue;
    const note = form.querySelector("#entryStatus"),
      full = "第 " + (i + 1) + " 项：" + message;
    note.hidden = false;
    note.textContent = full;
    state.status.hidden = false;
    state.status.textContent = full;
    (focus || state.status).scrollIntoView({ block: "nearest" });
    return false;
  }
  return true;
}

function saleMatrixCostCents(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n * 100)) ? Math.round(n * 100) : null;
}

function summarizeSaleMatrixCost(rows) {
  let qty = 0,
    allocated = 0,
    known = 0,
    below = 0,
    cost = 0,
    revenue = 0,
    allPriced = true,
    min = Infinity,
    max = -Infinity;
  for (const row of rows) {
    qty += row.qty;
    const salePrice = saleMatrixCostCents(row.price);
    if (salePrice === null) allPriced = false;
    else revenue += salePrice * row.qty;
    for (const lot of row.allocations) {
      allocated += lot.qty;
      const unit = saleMatrixCostCents(lot.cost);
      if (unit === null) continue;
      known += lot.qty;
      cost += unit * lot.qty;
      min = Math.min(min, unit);
      max = Math.max(max, unit);
      if (salePrice !== null && salePrice < unit) below += lot.qty;
    }
  }
  return { qty, allocated, known, below, cost, revenue, allPriced, min, max };
}

function saleMatrixYuan(amount) {
  return (amount / 100).toFixed(2).replace(/\.?0+$/, "");
}

function saleMatrixMultipleLabel(revenue, cost) {
  if (cost === 0) return "成本为 0，不计算售价倍数";
  const ratio = revenue / cost;
  if (ratio > 0 && ratio < 0.01) return "售价不到成本的 0.01 倍";
  const rounded = Number(ratio.toFixed(2));
  return "售价" + (rounded === ratio ? "为" : "约为") + "成本的 " + rounded + " 倍";
}

function matrixCustomerPriceOrders(data, name) {
  const customer = data.customers.find((c) => c.name === name && !c.inactive_at);
  const results = new Map();
  if (!customer) return results;
  const sales = new Map(
    data.sales
      .map((order, index) => [order.id, { order, index }])
      .filter(([, x]) => x.order.customer_id === customer.id && x.order.status !== "已取消"),
  );
  const variants = new Map(data.variants.map((v) => [v.id, v]));
  for (const line of data.sale_lines) {
    const entry = sales.get(line.sale_id),
      variant = variants.get(line.variant_id),
      price = saleMatrixCostCents(line.unit_price);
    if (!entry || !variant || price === null) continue;
    if (!results.has(variant.product_id)) results.set(variant.product_id, new Map());
    const orders = results.get(variant.product_id);
    if (!orders.has(line.sale_id)) orders.set(line.sale_id, { ...entry, prices: new Map() });
    const color = variant.color || "",
      condition = line.condition || "",
      key = JSON.stringify([price, color, condition]);
    orders.get(line.sale_id).prices.set(key, { price, color, condition });
  }
  const time = (order) => {
    const value = Date.parse(order.created_at);
    return Number.isFinite(value) ? value : -Infinity;
  };
  for (const [id, orders] of results)
    results.set(
      id,
      [...orders.values()].sort((a, b) => time(b.order) - time(a.order) || b.index - a.index),
    );
  return results;
}

function paintMatrixCustomerPrices(lines) {
  const name = String(lines.closest("form")?.elements.party?.value || "").trim();
  let cache = lines._matrixPriceHistory;
  if (!cache || cache.data !== d || cache.name !== name)
    lines._matrixPriceHistory = cache = { data: d, name, index: matrixCustomerPriceOrders(d, name) };
  for (const row of lines.children) {
    const host = row.querySelector("[data-matrix-price-history]");
    if (!host) continue;
    const model = matrixField(row, "sale_model").value,
      entries = cache.index.get(model);
    if (host._pricedCache === cache && host._pricedModel === model) continue;
    host._pricedCache = cache;
    host._pricedModel = model;
    host.hidden = !entries?.length;
    const title = interfaceLanguage.translate("已售单价记录");
    const latest = entries?.[0]
      ? [...entries[0].prices.values()]
          .map((x) => fmt(x.price / 100) + "/" + interfaceLanguage.translate("双"))
          .join(" · ")
      : "";
    host.innerHTML = entries?.length
      ? '<details class="sale-matrix-history"><summary><span>' +
        e(title) +
        "</span><small>" +
        e(latest) +
        "</small></summary><ul>" +
        entries
          .map(({ order, prices }) => {
            const when = Number.isFinite(Date.parse(order.created_at)) ? beijingDateKey(order.created_at) : "";
            const detail = [...prices.values()].map((x) => {
              const tags = [x.color, x.condition ? interfaceLanguage.translate(x.condition) : ""].filter(Boolean);
              return (
                fmt(x.price / 100) +
                "/" +
                interfaceLanguage.translate("双") +
                (tags.length ? "（" + tags.join(" · ") + "）" : "")
              );
            });
            return (
              "<li><span>" +
              e([when, orderNumber(order)].filter(Boolean).join(" · ")) +
              "</span>：" +
              e(detail.join("；")) +
              "</li>"
            );
          })
          .join("") +
        "</ul></details>"
      : "";
  }
}

function paintSaleMatrixCosts(lines, stockRows) {
  paintMatrixCustomerPrices(lines);
  const byRow = new Map();
  for (const item of stockRows) {
    if (!item._saleMatrixOwner || !item._saleMatrixCost) continue;
    const list = byRow.get(item._saleMatrixOwner) || [];
    list.push(item._saleMatrixCost);
    byRow.set(item._saleMatrixOwner, list);
  }
  const range = (low, high) => saleMatrixYuan(low) + (high === low ? "" : "～" + saleMatrixYuan(high)) + " 元/双";
  for (const row of lines.children) {
    const block = row.querySelector(".sale-matrix-cost");
    if (!block) continue;
    const amount = block.querySelector("[data-matrix-cost-amount]"),
      profit = block.querySelector("[data-matrix-profit]"),
      warn = block.querySelector("[data-matrix-loss]");
    const projected = summarizeSaleMatrixCost(byRow.get(row) || []);
    const shown = !!matrixField(row, "sale_model").value;
    block.hidden = !shown;
    let costText = "",
      profitText = "",
      warning = "";
    if (shown && !projected.qty) {
      const options = (row._saleMatrixCostOptions || []).map(saleMatrixCostCents),
        actual = options.filter((x) => x !== null);
      if (actual.length)
        costText =
          "在库批次进货价：" +
          range(Math.min(...actual), Math.max(...actual)) +
          (actual.length !== options.length ? "（部分成本待核）" : "");
      else if (options.length) costText = "在库批次成本待核";
      profitText = "填双数和销售单价后显示预计毛利";
    } else if (shown) {
      const { qty, allocated, known, below, min, max, cost, revenue, allPriced } = projected;
      if (allocated < qty) costText = "库存不足，预计成本未算全";
      else if (known < qty) costText = "有 " + (qty - known) + " 双的进货成本待核";
      else {
        costText = "批次进货价：" + range(min, max) + " · 本项成本 " + saleMatrixYuan(cost) + " 元";
        if (allPriced) {
          const margin = revenue - cost;
          profitText =
            margin === 0
              ? "预计持平"
              : margin < 0
                ? "预计赔 " + saleMatrixYuan(-margin) + " 元"
                : "预计赚 " + saleMatrixYuan(margin) + " 元";
          profitText += " · " + saleMatrixMultipleLabel(revenue, cost);
        } else profitText = "填销售单价后显示预计毛利";
      }
      if (below) warning = "售价低于进货价：涉及 " + below + " 双";
    }
    for (const [el, value] of [
      [amount, costText],
      [profit, profitText],
      [warn, warning],
    ]) {
      if (el.textContent !== value) el.textContent = value;
      el.hidden = !value;
    }
    block.toggleAttribute(
      "data-loss",
      projected.allocated === projected.qty &&
        projected.known === projected.qty &&
        projected.allPriced &&
        projected.revenue < projected.cost,
    );
  }
}
