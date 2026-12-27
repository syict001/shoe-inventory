"use strict";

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
    touched = row;
    markCurrent();
  };
  // 正在编辑的明细加左侧标记：最后碰过的那条；还没碰过，就是最后一条展开的
  let touched = null;
  const markCurrent = () => {
    const open = [...lines.children].filter((row) => !row.hasAttribute("data-sale-summary-collapsed")),
      now = open.includes(touched) ? touched : open.at(-1);
    for (const row of lines.children) row.toggleAttribute("data-sale-current", row === now);
  };
  for (const name of ["pointerdown", "focusin"])
    lines.addEventListener(name, (ev) => {
      const row = ev.target.closest(".formline");
      if (!row || row === touched) return;
      touched = row;
      markCurrent();
    });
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
      button.dataset.use = "sale.sizeSummary";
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
    markCurrent();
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
  markCurrent();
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
  details.innerHTML = "<summary data-use=sale.sizePrices>个别尺码不同价格</summary><div data-matrix-overrides></div>";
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
      showMessage(state.status, "商品选项已改变，请重新核对尺码和双数。");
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
    dial = cell.querySelector(".sale-inline-qty"),
    key = JSON.stringify([signature, variant, max]);
  // 库存变少时照样显示已录入的双数，由用户自己改；超过可用库存仍然不能提交。
  const top = Math.min(500000, Math.max(max, raw, dial._saleWheelKey === key ? dial._saleWheelTop : 0)),
    picked = Math.max(0, Math.min(top, raw));
  let wheel = dial.firstElementChild;
  if (dial._saleWheelKey !== key || Number(wheel?.getAttribute("aria-valuenow")) !== picked) {
    dial._saleWheelKey = key;
    dial._saleWheelTop = top;
    wheel = document.createElement("div");
    wheel.className = "box-qty-wheel";
    wheel.dataset.saleMatrixQty = size;
    wheel.tabIndex = top ? 0 : -1;
    wheel.setAttribute("role", "spinbutton");
    wheel.setAttribute("aria-valuemin", "0");
    wheel.setAttribute("aria-valuemax", String(top));
    wheel.setAttribute("aria-disabled", String(!top));
    dial.replaceChildren(wheel);
    let ready = false;
    const setQuantity = (n) => {
      if (
        !ready ||
        !top ||
        !wheel.isConnected ||
        input.disabled ||
        saving ||
        screen !== "sale" ||
        row._saleMatrix?.signature !== signature ||
        row._saleMatrix?.picks.get(size)?.id !== variant ||
        !Number.isSafeInteger(n) ||
        n < 0 ||
        n > top
      )
        return;
      const value = n ? String(n) : "";
      if (input.value !== value) {
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    boxSizeQuantityWheel(wheel, picked, setQuantity, top);
    ready = true;
    // 库存变少后，用户往下拨到哪里，上限就收到哪里，最低收到当前可售；停稳、松手以后再收，不打断滑动
    if (top > max) {
      let timer,
        held = false;
      const settle = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (held || !wheel.isConnected || dial.firstElementChild !== wheel) return;
          if (Math.max(max, Number(input.value) || 0) >= top) return;
          const focused = document.activeElement === wheel;
          dial._saleWheelKey = null;
          paintInlineSaleQtyWheel(row, cell, input, state, size, canEdit);
          if (focused) dial.firstElementChild.focus({ preventScroll: true });
        }, 260);
      };
      for (const name of ["scroll", "keyup", "click"]) wheel.addEventListener(name, settle, { passive: true });
      wheel.addEventListener("touchstart", () => (held = true), { passive: true });
      for (const name of ["touchend", "touchcancel"])
        wheel.addEventListener(name, () => ((held = false), settle()), { passive: true });
    }
  }
  wheel.setAttribute("aria-label", size + " " + interfaceLanguage.translate("码双数"));
  wheel.toggleAttribute("aria-invalid", input.hasAttribute("aria-invalid"));
}

function saleMatrixQuantityNotice(size, raw, available) {
  const qty = Number(raw);
  if (!Number.isSafeInteger(qty) || qty < 1) return size + " 码请输入整双数量";
  if (qty <= available) return "";
  return available > 0
    ? size + " 码当前最多可售 " + available + " 双，已填 " + qty + " 双"
    : size + " 码已售完，请移除";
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
  for (const item of sizes) {
    // 售完后仍记着原来选的商品，已录入的双数、小计和合计才对得上。
    const entry = state.values.has(item.size),
      v = !item.id && entry && state.picks.has(item.size) ? { ...item, id: state.picks.get(item.size).id } : item;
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
    const canEdit = enabled && !!v.id && (v.left > 0 || entry);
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
  const warnings = [...state.values]
    .map(([size, raw]) => saleMatrixQuantityNotice(size, raw, state.picks.get(size)?.left || 0))
    .filter(Boolean);
  const notice = warnings.join("；");
  if (state.qtyError.textContent !== notice) state.qtyError.textContent = notice;
  state.qtyError.hidden = !notice;
  if (state.blocked && !notice) {
    // 库存恢复后，收起上次点预览时留下的双数提示。
    const note = row.closest("form")?.querySelector("#entryStatus");
    for (const el of [state.status, note]) if (el?.textContent === state.blocked) el.hidden = true;
    state.blocked = "";
  }
  paintSaleMatrixPrices(state);
}

function paintSaleMatrixPrices(state) {
  const host = state.details.querySelector("[data-matrix-overrides]");
  // 关着也不藏已经填好的不同价格，免得按看不见的价钱开单
  state.details.hidden = !state.values.size || !(sizePricesAllowed(d) || state.overrides.size);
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
        message = left > 0 ? key + " 码请输入 1 到 " + left + " 双内的整数" : key + " 码已售完，请移除";
        focus = state.sizes.get(key)?.querySelector("[data-sale-matrix-qty]");
        state.blocked = "第 " + (i + 1) + " 项：" + message;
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
    showMessage(note, full);
    showMessage(state.status, full);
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
      ? '<details class="sale-matrix-history"><summary data-use="sale.priceHistory"><span>' +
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
