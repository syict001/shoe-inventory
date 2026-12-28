"use strict";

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
    '<div class="row"><h2>标记鞋类</h2>' +
    btn("stock.categoryCancel", "取消", "close") +
    "</div><p>" +
    e(p.sku + " · " + p.name) +
    '</p><p class="meta">同一款的全部颜色和尺码一起分类，不改数量或历史订单。</p><form id="shoeCategoryForm">' +
    shoeCategoryField(p.category) +
    brandEditField(typeof p.brand == "string" ? p.brand : "") +
    '<button data-use="stock.categorySave" type="submit">保存</button><p class="meta" data-category-status role="status"></p></form>';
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
        showMessage(status, err.message);
        return;
      }
      ((button.disabled = !0), (cancel.disabled = !0), showMessage(status, "正在保存…"));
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
            showMessage(status, m);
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
    '<button data-use="sale.option" type="button" data-sale-option="' +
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
                '<button data-use="sale.size" type="button" data-sale-option="sale_size" data-sale-value="' +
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
    showMessage(note, message);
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
    '<button data-use="sale.categoryAll" type="button" data-sale-category="" aria-pressed="true"' +
    ' hidden aria-hidden="true" tabindex="-1"' +
    ">全部</button>";
  const category =
    '<div class="sale-chip-line"><span class="sale-sku-label">鞋类</span><div class="sale-chip-row" role="group" aria-label="筛选鞋类">' +
    neutral +
    "" +
    '<button data-use="sale.categoryMen" type="button" data-sale-category="男鞋" aria-pressed="false">男鞋</button><button data-use="sale.categoryWomen" type="button" data-sale-category="女鞋" aria-pressed="false">女鞋</button>' +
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
    '</h3><div class="sale-line-actions"><button data-use="sale.repeat" type="button" class="secondary" data-sale-repeat hidden>' +
    "同款" +
    "</button>" +
    ('<button data-use="sale.clearLine" type="button" class="secondary" data-sale-clear>清除</button>' + btn("sale.removeLine", "移除", "remove")) +
    '</div></div><div class="sale-supplier"><span class="sale-sku-label">供货商</span><select name="supplier_id" hidden aria-hidden="true" tabindex="-1">' +
    saleSupplierOptions(true) +
    '</select><div class="sale-chip-row sale-supplier-buttons" role="group" aria-label="供货商" data-sale-supplier-buttons></div></div><div class="sale-sku-control"><span class="sale-sku-label">进货型号</span><select name="sale_model" data-sale-facet tabindex="-1" aria-hidden="true" hidden>' +
    saleModelOptions(available) +
    '</select><select name="variant_id" required tabindex="-1" aria-hidden="true" hidden><option value=""></option></select><div class="sale-sku-actions"><button data-use="sale.skuPicker" type="button" class="sale-sku-trigger" data-sku-picker aria-haspopup="dialog" aria-expanded="false"><span data-sku-trigger-label>选择进货型号</span><span aria-hidden="true">▾</span></button><button data-use="sale.intake" type="button" class="secondary sale-intake-trigger" data-sale-intake aria-haspopup="dialog" disabled>' +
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
    '</div></div><details class="sale-price-reference" hidden><summary data-use="sale.priceHelp">价格参考</summary><p class="meta" data-sale-cost-hint role="status" hidden></p><p class="meta" data-sale-price-history role="status" hidden></p></details><p class="meta" data-price-warning role="status" hidden></p></div>'
  );
}

// 发货或自提；默认发货
function deliveryMethodChoice() {
  return (
    '<fieldset class="sale-delivery-method"><legend>交货方式</legend>' +
    ["发货", PICKUP]
      .map(
        (name, i) =>
          '<label><input type="radio" name="delivery_method" value="' + name + '"' + (i ? "" : " checked") + "><span>" + name + "</span></label>",
      )
      .join("") +
    "</fieldset>"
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
    '</textarea></label><p class="meta" data-delivery-scope>收货资料只用于本单，不会改客户档案。</p></div>'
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
    '<p class="meta" data-sale-customer-phone hidden></p><label class="sale-new-customer-phone" hidden><span>客户电话</span><input name="customer_phone" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="新客户，可不填" disabled></label>' +
    '<p class="meta" data-matrix-history-customer-hint role="status" hidden></p>' +
    deliveryMethodChoice() +
    '<details class="sale-contact-details"><summary data-use="sale.contact"><span>收货资料</span><small data-sale-contact-summary translate="no"></small></summary>' +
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
  summary.dataset.use = "sale.moreInfo";
  const pickingNote = form.elements.pickingNote?.closest("label");
  extra.append(summary, ...(pickingNote ? [pickingNote] : []), memo);
  payment.after(extra);
  const add = form.querySelector(':scope > button[data-action="add"]');
  if (add) {
    const actions = document.createElement("div");
    actions.className = "sale-secondary-actions";
    extra.before(actions);
    actions.append(add, extra);
    actions.after(photo); // 拍照直接看得到，不藏在「更多信息」里
  } else extra.after(photo);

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
  // 填完新客户名直接点「收货资料」：离开输入框时已经自动展开，这一下就不要再收起来
  form.querySelector(".sale-contact-details > summary").addEventListener("click", (ev) => {
    const details = ev.currentTarget.parentElement;
    if (details.open && Date.now() - Number(details.dataset.justOpened || 0) < 800) ev.preventDefault();
    delete details.dataset.justOpened;
  });
  for (const box of form.querySelectorAll("[name=delivery_method]"))
    box.addEventListener("change", () => paintSaleContactDisclosure(form));
  for (const name of ["recipient", "phone", "delivery_address"])
    form.elements[name].addEventListener("input", () => paintSaleContactDisclosure(form));
  mountSaleFacetExperience(form);
  mountSaleLineSummary(form);
  paintSaleKeyboardFooter();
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
  const pickup = form.elements.delivery_method?.value === PICKUP,
    typed = Object.fromEntries(
      ["recipient", "phone", "delivery_address"].map((name) => [name, String(form.elements[name]?.value || "").trim()]),
    ),
    missing = pickup ? [] : missingDelivery(typed),
    filled = !missing.length,
    tr = (text) => interfaceLanguage.translate(text);
  form.elements.delivery_address.closest("label").hidden = pickup; // 自提不用地址；填过的先留着，改回发货还在
  const summary = details.querySelector("[data-sale-contact-summary]"),
    // 有客户了才提醒，刚打开空白单时不吵
    asked = !!String(form.elements.party?.value || "").trim(),
    address = pickup
      ? tr("客户自提，可不填")
      : missing.length && asked
        ? tr("还缺：") + missing.map(tr).join(tr("、"))
        : typed.delivery_address;
  summary.toggleAttribute("data-missing", missing.length > 0 && asked);
  // Keep the node under a pointer stable if customer blur repeats change.
  const label = address || tr("待填写");
  if (summary.textContent !== label) summary.textContent = label;
  if (summary.title !== address) summary.title = address;
  // A native blur may emit a second change when the user first taps the
  // disclosure. Only a genuinely different customer should auto-open/close it.
  const party = String(form.elements.party?.value || "").trim();
  if (form._saleDisclosureParty === undefined) form._saleDisclosureParty = collapse ? "" : party;
  if (collapse && party !== form._saleDisclosureParty) {
    form._saleDisclosureParty = party;
    if (!filled && !details.open) details.dataset.justOpened = Date.now();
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
    '<button data-use="sale.supplierOther" type="button" class="secondary sale-supplier-field" data-sale-other-supplier aria-haspopup="dialog" aria-label="' +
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
      ? '<details class="purchase-detail-more"><summary data-use="sale.intakeReserved">待发货锁定</summary>' +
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
      ? '<details class="purchase-detail-more"><summary data-use="sale.intakeLot">本批库存</summary>' +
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
        ? '<details class="purchase-detail-more"><summary data-use="sale.intakePhoto">附件照片</summary>' +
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
        '"><summary data-use="sale.intakeOrder"><span translate="no">' +
        e([orderNumber(p), beijingDateKey(p.created_at), supplierName].filter(Boolean).join(" · ")) +
        "</span></summary><div></div></details>"
      );
    })
    .join("");
  dlg.innerHTML =
    '<section class="sale-review sale-intake-sheet" aria-label="入库明细"><div class="row sale-review-head"><h2>入库明细</h2>' +
    btn("sale.intakeClose", "关闭", "close") +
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
