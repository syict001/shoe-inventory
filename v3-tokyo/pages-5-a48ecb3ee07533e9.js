"use strict";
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

// pages/shipping
function confirmShipment(id) {
  if (saving || dlg.open) return;
  const order = get(d, "sales", id);
  if (order.status !== "待发货") return;
  dlg.innerHTML =
    '<div class="row"><h2>确认发货</h2>' +
    btn("ship.confirmClose", "关闭", "close") +
    "</div><p><b>" +
    e(orderNumber(order)) +
    "</b> · " +
    e(get(d, "customers", order.customer_id).name) +
    '</p><p>确认仓库已配货并发出？</p><div class="actions"><button data-use="ship.confirmSubmit" type="button" data-confirm-this-shipment>确认发货</button></div><p class="notice" data-ship-result role="status" tabindex="-1" hidden></p>';
  const go = dlg.querySelector("[data-confirm-this-shipment]"),
    close = dlg.querySelector('[data-action="close"]'),
    status = dlg.querySelector("[data-ship-result]");
  const translate = (key) => interfaceLanguage.translate(key);
  const report = (message, good = false) => {
    status.classList.toggle("ship-done", good);
    showMessage(status, message, good ? "ok" : "");
  };
  go.onclick = async () => {
    if (go.disabled || saving || !dlg.open) return;
    go.disabled = close.disabled = true;
    report(translate("正在保存…"));
    if (syncPending)
      try {
        await syncPending;
      } catch (err) {}
    if (!go.isConnected || !dlg.open) return;
    let shipmentId;
    const ok = await act(
      () => {
        shipmentId = ship(d, id);
      },
      (message) => report(translate(message)),
      () => {},
      false,
    );
    if (!go.isConnected) return;
    close.disabled = false;
    if (!ok) {
      go.disabled = false;
      return;
    }
    const shipment = get(d, "shipments", shipmentId),
      closedLabel = translate("已发货");
    shoeConfirmMark(go, closedLabel);
    for (const button of root.querySelectorAll("button[data-action]")) {
      if (button.dataset.action === "ship:" + id) {
        button.disabled = true;
        button.textContent = closedLabel;
        const badge = button.closest("article,tr")?.querySelector(".status,.record-status");
        if (badge) {
          badge.textContent = closedLabel;
          badge.classList.remove("pending", "record-pending");
        }
      } else if (button.dataset.action === "wechat:" + id) {
        button.disabled = true;
      }
    }
    const count = root.querySelector(".home-stat[data-action='ship-pending'] strong");
    if (count?.firstChild?.nodeType === 3)
      count.firstChild.data = translate(d.sales.filter((s) => s.status === "待发货").length + " 单");
    report(translate("发货成功") + " · " + orderNumber(shipment), true);
    status.focus({ preventScroll: true });
  };
  dlg.showModal();
  dlg.scrollTop = 0;
  close.focus({ preventScroll: true });
}

function shipmentActions(s) {
  return s.status !== "待发货"
    ? ""
    : s.warehouse_notified_at
      ? btn("ship.ship", "确认发货", "ship:" + s.id, "") + btn("ship.wechat", s.wechat_sent_at ? "微信已发 · 再发" : "发送配货单", "wechat:" + s.id)
      : btn("ship.notify", "通知库房", "notify:" + s.id, "");
  return s.status !== "待发货"
    ? ""
    : s.delivery_address
      ? s.warehouse_notified_at
        ? btn("ship.ship", "确认发货", "ship:" + s.id, "") +
          btn("ship.wechat", s.wechat_sent_at ? "微信已发 · 再发" : "发送配货单", "wechat:" + s.id)
        : btn("ship.notify", "通知库房", "notify:" + s.id, "") + btn("ship.address", "修改地址", "address:" + s.id)
      : btn("ship.address", "填写地址", "address:" + s.id);
}

function shipmentMoreActions(order, shipment) {
  if (mode === "warehouse" || mode === "gate") return "";
  const actions =
    (canRegisterLogistics(order) ? btn("ship.logistics", order.logistics ? "修改物流" : "物流登记", "logistics:" + order.id) : "") +
    sellerSaleRowActions(order) +
    relatedDocumentAction(shipment ? "shipment" : "sale", shipment?.id || order.id);
  return actions
    ? '<details class="ship-more-actions"><summary data-use="ship.more">' +
        e(returnActionLabel("更多", "More", "その他")) +
        '</summary><div class="ship-more-items">' +
        actions +
        "</div></details>"
    : "";
}

function pickingGroups(items) {
  const suppliers = new Map();
  let total = 0,
    valid = Array.isArray(items) && items.length > 0;
  for (const item of items || []) {
    const {
      model = "",
      product_name = "",
      color = "",
      category = "",
      supplier_id = "",
      supplier_name = "",
      condition = "",
      brand = "",
    } = item;
    const supplierKey = JSON.stringify([supplier_id || null, supplier_id ? "" : supplier_name]),
      modelKey = JSON.stringify([model, product_name, category, brand]),
      colorKey = JSON.stringify([color, condition]);
    const size = String(item.size ?? "");
    if (!Number.isSafeInteger(item.qty) || item.qty < 1 || !model || !color || !size) {
      valid = false;
      continue;
    }
    if (!suppliers.has(supplierKey)) suppliers.set(supplierKey, { name: supplier_name, total: 0, models: new Map() });
    const supplier = suppliers.get(supplierKey);
    if (!supplier.name && supplier_name) supplier.name = supplier_name;
    if (!supplier.models.has(modelKey))
      supplier.models.set(modelKey, { model, product_name, category, brand, total: 0, colors: new Map() });
    const product = supplier.models.get(modelKey);
    if (!product.colors.has(colorKey)) product.colors.set(colorKey, { color, condition, total: 0, sizes: new Map() });
    const group = product.colors.get(colorKey);
    group.sizes.set(size, (group.sizes.get(size) || 0) + item.qty);
    group.total += item.qty;
    product.total += item.qty;
    supplier.total += item.qty;
    total += item.qty;
  }
  const cmp = (a, b) => String(a).localeCompare(String(b), "zh-CN", { numeric: true });
  const ordered = [...suppliers.values()]
    .sort((a, b) => cmp(a.name, b.name))
    .map((supplier) => ({
      ...supplier,
      models: [...supplier.models.values()]
        .sort((a, b) => cmp(a.model, b.model))
        .map((product) => ({ ...product, colors: [...product.colors.values()].sort((a, b) => cmp(a.color, b.color)) })),
    }));
  return { suppliers: ordered, total, valid };
}

function pickingGroupMarkup(suppliers) {
  return suppliers
    .map(
      (supplier) =>
        '<section class="warehouse-picking-supplier" data-supplier-group>' +
        (mode === "warehouse" && !supplier.name
          ? ""
          : '<div class="warehouse-picking-product"><b>供货商：' +
            e(supplier.name || "未记录") +
            "</b><small>小计 " +
            e(supplier.total) +
            "双</small></div>") +
        supplier.models
          .map(
            (product) =>
              '<div class="warehouse-picking-model" data-model-group><div class="warehouse-picking-model-title"><b>' +
              e(product.model) +
              "</b>" +
              (product.product_name ? "<span>" + e(product.product_name) + "</span>" : "") +
              "</div>" +
              product.colors
                .map(
                  (color) =>
                    '<div class="warehouse-picking-item"><span class="warehouse-picking-color">' +
                    e(color.color + (color.condition ? " · " + color.condition : "")) +
                    '</span><div class="warehouse-picking-sizes">' +
                    [...color.sizes]
                      .sort(([a], [b]) => String(a).localeCompare(String(b), "zh-CN", { numeric: true }))
                      .map(([size, n]) => '<span data-size-qty="' + e(n) + '">' + e(size) + "×" + e(n) + "</span>")
                      .join("") +
                    '</div><small class="warehouse-picking-color-total">小计 ' +
                    e(color.total) +
                    "双</small></div>",
                )
                .join("") +
              "</div>",
          )
          .join("") +
        "</section>",
    )
    .join("");
}

function pickingHasTime(value) {
  return (
    typeof value === "string" && /[T ]\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) && !!beijingDateKey(value)
  );
}

function pickingTime(value, dateOnly = "") {
  if (pickingHasTime(value)) {
    const clock = beijingClock(value).toISOString();
    return clock.slice(0, 10) + " " + clock.slice(11, 16);
  }
  return dateOnly || "时间未记录";
}

function ownerPickingProject(data) {
  const variants = new Map(data.variants.map((v) => [v.id, v])),
    products = new Map(data.products.map((p) => [p.id, p])),
    suppliers = new Map(data.suppliers.map((x) => [x.id, x.name])),
    source = lotSupplierLookup(data);
  return (lines, sale) => {
    const saved = new Map(
      (Array.isArray(sale.receipt_snapshot?.lines) ? sale.receipt_snapshot.lines : []).map((l) => [l.id, l]),
    );
    return lines.map((line) => {
      const v = variants.get(line.variant_id),
        p = v && products.get(v.product_id),
        supplier = source(line.lot_id),
        original = saved.get(line.id);
      const frozen = original && original.variant_id === line.variant_id && original.qty === line.qty ? original : null;
      // Original ticket specifications are frozen where recorded; quantities always
      // come from the original sale line, not a possibly stale display snapshot.
      const model = frozen?.sku || p?.sku,
        color = frozen?.color || v?.color,
        size = frozen?.size || v?.size;
      return {
        model: model || "型号未记录",
        product_name: frozen?.productName || p?.name || "",
        category: p?.category || "",
        brand: p?.brand || "",
        color: color || "颜色未记录",
        size: size || "尺码未记录",
        condition: line.condition,
        qty: line.qty,
        supplier_id: supplier,
        supplier_name: suppliers.get(supplier) || "",
        metadataIncomplete:
          !model || !color || !size || !supplier || !suppliers.has(supplier) || Boolean(original && !frozen),
      };
    });
  };
}

function pickingCards(rows, logisticsFor, warehouse = true, ownerItems) {
  return (
    '<div class="warehouse-picking-list">' +
    rows
      .map(({ s, c, sh, ls, qty }) => {
        const original = warehouse
          ? warehouseSnapshot?.orders?.find((o) => o.id === s.id) || {}
          : { ...s, shipped_at: sh?.shipped_at, shipped_by_name: sh?.shipped_by_name || s.shipped_by_name };
        const projected = warehouse ? ls : ownerItems(ls, s),
          groups = pickingGroups(projected),
          valid = groups.valid && groups.total === qty && !original.supplierAllocationIncomplete;
        const missing = !warehouse && projected.some((x) => x.metadataIncomplete);
        const items =
          pickingGroupMarkup(groups.suppliers) +
          (original.supplierAllocationIncomplete
            ? '<p role="alert" class="notice">供货商配货分配未核实，已保留原单全部尺码及双数。请刷新后再确认发货。</p>'
            : !valid
              ? '<p role="alert" class="notice">配货规格或数量异常，请重新读取订单核对后再发货。</p>'
              : missing
                ? '<small class="meta">部分历史商品来源或规格未记录，请核对原单。</small>'
                : "");
        const shipped = s.status === "已发货",
          note = original.picking_note,
          actor = original.shipped_by_name;
        const actions = warehouse
          ? btn("warehouse.pickDetail", "详情", "wh-pick:" + s.id) +
            (valid && !shipped && s.status === "待发货" ? btn("warehouse.ship", "确认发货", "wh-ship:" + s.id, "") : "")
          : btn("ship.detail", "详情", "detail:" + (sh ? "shipment:" + sh.id : "sale:" + s.id)) + shipmentActions(s);
        return (
          '<article class="warehouse-picking-order" data-picking-order="' +
          e(s.id) +
          '"><div class="warehouse-picking-head"><b>' +
          e(orderNumber(s)) +
          '</b><span class="record-status ' +
          (shipped ? "" : "record-pending") +
          '">' +
          e(saleState(s)) +
          "</span></div><small>开单：" +
          e(pickingTime(original.created_at, original.date ? original.date + "（时间未记录）" : "")) +
          "</small>" +
          (!warehouse ? "<small>客户：" + e(c?.name || "未记录") + "</small>" : "") +
          (s.recipient || s.delivery_address
            ? "<small>收货：" + e([s.recipient, s.delivery_address].filter(Boolean).join(" · ")) + "</small>"
            : !warehouse
              ? "<small>未填写地址</small>"
              : "") +
          items +
          (typeof note === "string" && note.trim()
            ? '<small class="warehouse-picking-note">配货备注：' + e(note) + "</small>"
            : "") +
          (shipped
            ? "<small>发货单：" +
              e(warehouse ? sh?.doc_no || "未记录" : sh ? orderNumber(sh) : "未记录") +
              " · 发货：" +
              e(pickingTime(original.shipped_at)) +
              "</small><small>操作人：" +
              e(typeof actor === "string" && actor.trim() ? actor : "未记录") +
              "</small>"
            : "") +
          (logisticsFor(s.id).tracking_no ? "<small>物流单号：" + e(logisticsFor(s.id).tracking_no) + "</small>" : "") +
          (s.logistics
            ? '<small data-ship-logistics>物流：<span translate="no">' +
              e(
                [
                  s.logistics.carrier,
                  s.logistics.goods_no,
                  s.logistics.tracking_no === logisticsFor(s.id).tracking_no ? "" : s.logistics.tracking_no,
                ]
                  .filter(Boolean)
                  .join(" · ") || "已登记",
              ) +
              "</span></small>"
            : "") +
          '<div class="warehouse-picking-footer"><b data-picking-qty="' +
          e(qty) +
          '">合计 ' +
          e(qty) +
          '双</b><div class="ship-primary-actions">' +
          actions +
          "</div></div>" +
          (!warehouse ? shipmentMoreActions(s, sh) : "") +
          "</article>"
        );
      })
      .join("") +
    "</div>"
  );
}

function pickingSummary(orders, today = beijingDateKey(new Date())) {
  const pending = orders.filter((o) => o.status === "待发货"),
    shipped = orders.filter(
      (o) => o.status === "已发货" && pickingHasTime(o.shipped_at) && beijingDateKey(o.shipped_at) === today,
    );
  const pairs = (list) =>
    list.reduce(
      (sum, o) => sum + (o.items || []).reduce((n, l) => n + (Number.isSafeInteger(l.qty) && l.qty > 0 ? l.qty : 0), 0),
      0,
    );
  const unknown = orders.filter((o) => o.status === "已发货" && !pickingHasTime(o.shipped_at)).length;
  return (
    '<div class="warehouse-picking-summary"><div>待发货<b>' +
    pending.length +
    "单</b></div><div>待发双数<b>" +
    pairs(pending) +
    "双</b></div><div>今日已发<b>" +
    shipped.length +
    "单 · " +
    pairs(shipped) +
    "双</b></div></div>" +
    (unknown ? '<small class="meta">另有 ' + unknown + " 单发货时间未记录，不计入今日。</small>" : "")
  );
}

function ownerPickingSummaryRows(data) {
  const lines = new Map(),
    shipments = new Map(data.shipments.map((sh) => [sh.sale_id, sh]));
  for (const l of data.sale_lines) {
    if (!lines.has(l.sale_id)) lines.set(l.sale_id, []);
    lines.get(l.sale_id).push(l);
  }
  return data.sales
    .filter((s) => !s.opening)
    .map((s) => ({
      status: s.status,
      shipped_at: shipments.get(s.id)?.shipped_at,
      items: lines.get(s.id) || [],
    }));
}

function shipping() {
  const wh = mode === "warehouse",
    canTrack = wh || mode === "demo" || (mode === "cloud" && warehouseDesk.enabled);
  let tracking = {};
  const logisticsFor = (id) => (Object.hasOwn(tracking, id) ? tracking[id] : {});
  const logisticsText = (id) => {
    const x = logisticsFor(id),
      fee = Number.isSafeInteger(x.freight_fen) ? x.freight_fen / 100 : null;
    return [
      x.tracking_no,
      x.carrier,
      x.courier_name,
      x.phone_last4,
      x.note,
      fee === null ? "" : String(fee) + " " + fee.toFixed(2),
    ].join(" ");
  };
  root.innerHTML =
    compactMainTitle(wh ? "库房发货管理" : "发货一览") +
    '<div id="warehousePickingSummary"></div>' +
    '<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label>' +
    (wh && !d.suppliers.length
      ? ""
      : '<label>供货商<select id="shipSupplier">' + saleSupplierOptions() + "</select></label>") +
    '<div class="ship-query-tools"><label>查询<input id="shipSearch" placeholder="' +
    (wh ? "收货人、型号、单号或地址" : "客户、型号、单号或地址") +
    (canTrack ? "、物流信息" : "") +
    '"></label>' +
    (wh
      ? btn("warehouse.history", "发货记录", "wh-shipment-history")
      : btn("ship.records", "发货记录", "records-shipment") + btn("ship.logisticsNew", "物流登记", "logistics:")) +
    "</div>" +
    (canTrack
      ? '<small class="meta" style="grid-column:1/-1">也可搜物流单号、公司、快递员、电话后四位、运费或备注。</small><small class="meta" style="grid-column:1/-1" role="status" aria-live="polite" data-logistics-search-status translate="no"></small>'
      : "") +
    '</div><div id="shipList"></div>';
  const state = document.getElementById("shipFilter"),
    search = document.getElementById("shipSearch"),
    supplier = document.getElementById("shipSupplier"),
    matchesSupplier = wh
      ? (lines, id) => !id || lines.some((l) => String(l.supplier_id) === id)
      : shipmentSupplierMatcher(d),
    host = document.getElementById("shipList");
  if (wh) for (const o of [...state.options]) if (["待通知库房", "已取消"].includes(o.value)) o.remove();
  state.value = shipFilterKey;
  let page = 1;
  const limit = 15,
    draw = () => {
      const key = search.value.trim().toLowerCase(),
        saleLines = wh ? null : groupRows(d.sale_lines, "sale_id"),
        shipments = groupRows(d.shipments, "sale_id"),
        rows = businessListSorted(
          "shipping",
          d.sales
            .filter((s) => !s.opening)
            .map((s) => {
              const ls = wh ? s.whItems : saleLines(s.id),
                c = wh ? { name: s.recipient || "" } : get(d, "customers", s.customer_id),
                sh = shipments(s.id)[0],
                names = [
                  ...new Set(ls.map((l) => (wh ? warehouseDesc(l) : label(d, get(d, "variants", l.variant_id))))),
                ];
              return {
                s,
                c,
                sh,
                names,
                ls,
                source: wh ? [...new Set(ls.map((l) => l.supplier_name).filter(Boolean))].join("、") : "",
                qty: ls.reduce((n, l) => n + l.qty, 0),
              };
            })
            .filter(
              (x) =>
                (!supplier || matchesSupplier(x.ls, supplier.value)) &&
                (state.value === "all" ||
                  (state.value === "pending" ? x.s.status === "待发货" : saleState(x.s) === state.value)) &&
                (
                  x.c.name +
                  " " +
                  orderLookupText(x.s) +
                  " " +
                  (x.sh ? orderLookupText(x.sh) + " " : "") +
                  (x.s.delivery_address || "") +
                  " " +
                  (wh ? x.s.phone || "" : "") +
                  " " +
                  logisticsText(x.s.id) +
                  " " +
                  Object.values(x.s.logistics || {}).join(" ") +
                  " " +
                  x.source +
                  " " +
                  x.names.join(" ")
                )
                  .toLowerCase()
                  .includes(key),
            )
            .sort((a, b) => {
              var _a, _b;
              return (
                +(a.s.status === "已发货") - +(b.s.status === "已发货") ||
                (((_a = b.sh) == null ? void 0 : _a.shipped_at) || b.s.created_at).localeCompare(
                  ((_b = a.sh) == null ? void 0 : _b.shipped_at) || a.s.created_at,
                )
              );
            }),
          { date: (x) => x.sh?.shipped_at || x.s.created_at, party: (x) => x.c.name, qty: (x) => x.qty },
        ),
        pages = Math.max(1, Math.ceil(rows.length / limit));
      ((page = Math.min(page, pages)),
        (host.innerHTML =
          '<div class="record-count">共 ' +
          rows.length +
          " 单</div>" +
          (rows.length
            ? (wh
                ? ""
                : businessCardSortBar("shipping", [
                    ["date", "状态/日期"],
                    ["party", "客户/收货地址"],
                    ["qty", "双数"],
                  ])) +
              pickingCards(
                rows.slice((page - 1) * limit, page * limit),
                logisticsFor,
                wh,
                wh ? null : ownerPickingProject(d),
              )
            : '<div class="empty">暂无匹配订单</div>') +
          (pages > 1
            ? '<div class="row record-paging"><button data-use="ship.prev" id="shipPrev" ' +
              (page === 1 ? "disabled" : "") +
              ">上一页</button><small>" +
              page +
              " / " +
              pages +
              '</small><button data-use="ship.next" id="shipNext" ' +
              (page === pages ? "disabled" : "") +
              ">下一页</button></div>"
            : "")));
      const summary = document.getElementById("warehousePickingSummary");
      if (summary)
        summary.innerHTML = pickingSummary(wh ? warehouseSnapshot?.orders || [] : ownerPickingSummaryRows(d));
      if (!wh)
        wireBusinessListSort(host, "shipping", () => {
          page = 1;
          draw();
        });
      const prev = document.getElementById("shipPrev"),
        next = document.getElementById("shipNext");
      (prev &&
        (prev.onclick = () => {
          (page--, draw());
        }),
        next &&
          (next.onclick = () => {
            (page++, draw());
          }));
    };
  ((state.onchange = () => {
    shipFilterKey = state.value;
    rememberScreen();
    page = 1;
    draw();
  }),
    (search.oninput = () => {
      page = 1;
      draw();
    }));
  if (supplier) supplier.onchange = search.oninput;
  draw();
  // A successful confirm updates the order in place while its confirmation
  // dialog is open. When the dialog closes, reapply the active filters, count
  // and pagination with the current ledger; do not leave a shipped row in
  // the pending queue or reset the operator's typed search.
  root._shipmentCloseRefresh?.abort();
  const shipmentCloseRefresh = new AbortController();
  root._shipmentCloseRefresh = shipmentCloseRefresh;
  dlg.addEventListener(
    "close",
    () => {
      if (!host.isConnected) {
        shipmentCloseRefresh.abort();
        return;
      }
      if (dlg.querySelector("[data-ship-result].ship-done")) draw();
    },
    { signal: shipmentCloseRefresh.signal },
  );
  if (canTrack) {
    const logisticsStatus = root.querySelector("[data-logistics-search-status]");
    const currentLogisticsView = () => document.getElementById("shipList") === host && logisticsStatus?.isConnected;
    const failedLogistics = () => {
      if (!currentLogisticsView()) return;
      showMessage(
        logisticsStatus,
        returnActionLabel(
          "物流信息暂时无法读取，按物流单号等查询结果可能不完整。请切换页面后重试。",
          "Logistics information is temporarily unavailable. Tracking search results may be incomplete. Reopen this page to retry.",
          "物流情報を一時的に取得できません。送り状番号等の検索結果が不完全な場合があります。ページを開き直して再試行してください。",
        ),
      );
    };
    if (logisticsStatus)
      showMessage(
        logisticsStatus,
        returnActionLabel("正在读取物流信息…", "Loading logistics information…", "物流情報を取得中…"),
        "busy",
      );
    void (wh ? warehouseRpc("search_logistics", {}) : requestOwnerShipmentLogistics("search_logistics", {}))
      .then((rows) => {
        if (!currentLogisticsView()) return;
        if (!rows || typeof rows !== "object") {
          failedLogistics();
          return;
        }
        tracking = rows;
        logisticsStatus.hidden = true;
        showMessage(logisticsStatus, "");
        draw();
      })
      .catch(failedLogistics);
  }
}

// pages/stock
function emptyStockQuery() {
  return { category: "", supplier: "", color: "", size: "", term: "", boxTerm: "" };
}

function stockBySupplierLedger(data, supplier = "") {
  const variants = new Map(data.variants.map((v) => [v.id, v])),
    stock2 = new Map(),
    source = supplier ? lotSupplierLookup(data) : null,
    pending = new Set(data.sales.filter((s) => s.status === "待发货").map((s) => s.id));
  function row(id) {
    const v = variants.get(id);
    return v
      ? (stock2.has(id) || stock2.set(id, { ...v, physical: 0, reserved: 0, available: 0, discounted: 0 }),
        stock2.get(id))
      : null;
  }
  if (!supplier) for (const v of data.variants) row(v.id);
  for (const m of data.inventory_movements) {
    if (source && source(m.lot_id) !== supplier) continue;
    const a = row(m.variant_id);
    a &&
      ((a.physical += m.qty_delta),
      (a.available += m.qty_delta),
      m.condition === "折价" && (a.discounted += m.qty_delta));
  }
  for (const l of data.sale_lines) {
    if (!pending.has(l.sale_id) || (source && source(l.lot_id) !== supplier)) continue;
    const a = row(l.variant_id);
    a && ((a.reserved += l.qty), (a.available -= l.qty), l.condition === "折价" && (a.discounted -= l.qty));
  }
  return [...stock2.values()];
}

function stockBySupplier(data, supplier = "") {
  if (mode === "warehouse")
    return data.variants.flatMap((v, i) => {
      const entry = warehouseSnapshot.stock[i],
        parts = entry.by_supplier || [];
      if (!supplier) return [{ ...v, ...entry }];
      const match = parts.find((row) => row.id === supplier);
      return match
        ? [
            {
              ...v,
              ...entry,
              physical: match.physical,
              reserved: match.reserved,
              available: match.available,
              discounted: match.discounted,
              by_supplier: [match],
            },
          ]
        : [];
    });
  return stockBySupplierLedger(data, supplier);
}

function stockCategoryMatches(v) {
  const actual = get(d, "products", v.product_id).category;
  return (
    !stockQuery.category ||
    (stockQuery.category === "unknown" ? !shoeCategories.includes(actual) : actual === stockQuery.category)
  );
}

function stockFilterPanel(box) {
  const name = box ? "boxTerm" : "term",
    id = box ? "boxSearch" : "search",
    placeholder = box ? "单号、型号、鞋名、颜色或箱号" : "型号、鞋名、颜色或尺码";
  return (
    '<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row' +
    (box ? "" : " stock-size-tools") +
    '"><input id="' +
    id +
    '" aria-label="库存关键词" placeholder="' +
    placeholder +
    '" value="' +
    e(stockQuery[name]) +
    '"><button data-use="stock.clear" type="button" class="secondary" data-stock-clear>清除筛选</button>' +
    (box ? "" : btn("stock.byBox", "按箱看", "stock-boxes")) +
    '</div><div class="stock-option-row"><details class="stock-advanced"' +
    (stockDetailsOpen ? " open" : "") +
    '><summary data-use="stock.filter"><span>筛选条件</span> <span data-stock-active translate="no"></span></summary><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label' +
    (mode === "warehouse" && !d.suppliers.length ? " hidden" : "") +
    '>供货商<select data-stock-query="supplier">' +
    saleSupplierOptions() +
    '</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></details><label class="stock-zero-option"><input data-use="stock.hideZero" type="checkbox" data-stock-hide-zero' +
    (stockQuery.hideZero ? " checked" : "") +
    "> <span>隐藏零库存</span></label></div></section>"
  );
}

function wireStockFilters(box, draw) {
  const panel = root.querySelector(".stock-filter-panel"),
    term = box ? "boxTerm" : "term",
    search = panel.querySelector("input"),
    controls = Object.fromEntries(
      [...panel.querySelectorAll("[data-stock-query]")].map((x) => [x.dataset.stockQuery, x]),
    );
  function paint() {
    [...controls.supplier.options].some((o) => o.value === stockQuery.supplier) || (stockQuery.supplier = "");
    const variants = stockBySupplier(d, stockQuery.supplier).filter(stockCategoryMatches);
    for (const key of ["color", "size"]) {
      const other = key === "color" ? "size" : "color",
        chosen = stockQuery[key],
        peer = stockQuery[other],
        filtered = variants.filter((v) => !peer || String(v[other]) === peer);
      (chosen && !filtered.some((v) => String(v[key]) === chosen) && filtered.push({ [key]: chosen }),
        (controls[key].innerHTML = saleFacetOptions(filtered, key)));
    }
    for (const [key, el] of Object.entries(controls)) el.value = stockQuery[key];
    ((search.value = stockQuery[term]),
      (panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean)));
  }
  (panel.addEventListener("change", (ev) => {
    const key = ev.target.dataset.stockQuery;
    if (!key) return;
    stockQuery[key] = ev.target.value;
    if (key === "category" || key === "supplier") {
      // 换了鞋类或供货商，原来选的颜色、尺码在里面没有，就回到全部
      const rows = stockBySupplier(d, stockQuery.supplier).filter(stockCategoryMatches);
      if (!rows.some((v) => v.color === stockQuery.color)) stockQuery.color = "";
      if (!rows.some((v) => String(v.size) === stockQuery.size && (!stockQuery.color || v.color === stockQuery.color)))
        stockQuery.size = "";
    }
    paint();
    draw();
  }),
    (search.oninput = () => {
      ((stockQuery[term] = search.value),
        (panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean)),
        draw());
    }),
    (panel.querySelector("[data-stock-clear]").onclick = () => {
      ((stockQuery = emptyStockQuery()), paint(), draw());
    }),
    paint());
}

function stockRowVisible(row) {
  return (
    !stockQuery.hideZero || !(row.physical === 0 && row.reserved === 0 && row.available === 0 && row.discounted === 0)
  );
}

function stockBoxVisible(box) {
  return (
    !stockQuery.hideZero ||
    !(box.physical === 0 && box.available === 0 && box.sizes.every((s) => s.physical === 0 && s.available === 0))
  );
}

function wireStockViewOptions(box, draw) {
  const panel = root.querySelector(".stock-filter-panel"),
    details = panel.querySelector(".stock-advanced"),
    checkbox = panel.querySelector("[data-stock-hide-zero]"),
    count = panel.querySelector("[data-stock-active]");
  function paint() {
    checkbox.checked = !!stockQuery.hideZero;
    const n = ["category", "supplier", "color", "size"].filter((k) => stockQuery[k]).length;
    count.textContent = n ? "(" + n + ")" : "";
  }
  function refresh() {
    paint();
    draw();
  }
  details.addEventListener("toggle", () => {
    stockDetailsOpen = details.open;
  });
  checkbox.addEventListener("change", () => {
    stockQuery.hideZero = checkbox.checked;
    panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean);
    refresh();
  });
  wireStockFilters(box, refresh);
  paint();
}

function stockBoxes() {
  root.innerHTML =
    head("按箱查库存", btn("stock.bySize", "按尺码看", "stock-sizes")) + stockFilterPanel(!0) + '<div id="boxList"></div>';
  const list = document.getElementById("boxList");
  let page = 1;
  function draw() {
    const k = stockQuery.boxTerm.trim().toLowerCase(),
      orders = new Map(d.purchases.map((p) => [p.id, p])),
      rows = boxBalances(d)
        .reverse()
        .filter((b) => {
          var _a;
          if (
            orders.get(b.doc)?.voided_at ||
            !stockBoxVisible(b) ||
            !stockCategoryMatches(b.variant) ||
            (stockQuery.supplier &&
              ((_a = orders.get(b.doc)) == null ? void 0 : _a.supplier_id) !== stockQuery.supplier) ||
            (stockQuery.color && b.variant.color !== stockQuery.color) ||
            (stockQuery.size && !b.sizes.some((v) => String(v.size) === stockQuery.size))
          )
            return !1;
          const p = get(d, "products", b.variant.product_id);
          return [orderLookupText(get(d, "purchases", b.doc)), b.no + "箱", p.sku, p.name, b.variant.color, b.title]
            .join(" ")
            .toLowerCase()
            .includes(k);
        }),
      pages = Math.max(1, Math.ceil(rows.length / 20));
    ((page = Math.min(page, pages)),
      (list.innerHTML =
        '<div class="record-count">共 ' +
        rows.length +
        " 箱</div>" +
        (rows.length
          ? businessCardSortBar("stock-boxes", [
              ["model", "型号"],
              ["physical", "实物"],
              ["available", "可用"],
            ]) +
            businessListSorted("stock-boxes", rows, {
              model: (b) => get(d, "products", b.variant.product_id).sku,
              physical: (b) => b.physical,
              available: (b) => b.available,
            })
              .slice((page - 1) * 20, page * 20)
              .map((b) => boxCard(b, !0))
              .join("")
          : '<div class="empty">暂无整箱记录</div>') +
        '<div class="row record-paging"><button data-use="stock.boxPrev" data-box-prev ' +
        (page === 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        page +
        " / " +
        pages +
        "</small><button data-use=stock.boxNext data-box-next " +
        (page === pages ? "disabled" : "") +
        ">下一页</button></div>"),
      wireBusinessListSort(list, "stock-boxes", () => {
        page = 1;
        draw();
      }),
      (list.querySelector("[data-box-prev]").onclick = () => {
        (page--, draw());
      }),
      (list.querySelector("[data-box-next]").onclick = () => {
        (page++, draw());
      }));
  }
  (wireStockViewOptions(!0, () => {
    ((page = 1), draw());
  }),
    draw());
}

function stockSupplierNames(data, supplier = "") {
  const source = lotSupplierLookup(data),
    names = new Map(data.suppliers.map((s) => [s.id, s.name])),
    byVariant = new Map();
  const balances = new Map();
  for (const m of data.inventory_movements) balances.set(m.lot_id, (balances.get(m.lot_id) || 0) + m.qty_delta);
  for (const lot of data.inventory_movements) {
    if (lot.qty_delta <= 0 || (balances.get(lot.lot_id) || 0) <= 0) continue;
    const id = source(lot.lot_id);
    if (!id || (supplier && id !== supplier) || !names.has(id)) continue;
    if (!byVariant.has(lot.variant_id)) byVariant.set(lot.variant_id, new Set());
    byVariant.get(lot.variant_id).add(names.get(id));
  }
  return byVariant;
}

function stock() {
  const wh = mode === "warehouse",
    name = (v) => (wh ? warehouseStockLabel(v) : label(d, v)),
    fields = [
      ["model", "型号"],
      ["physical", "实物"],
      ["reserved", "锁定"],
      ["available", "可用"],
      ["discounted", "折价"],
    ];
  root.innerHTML = compactMainTitle("库存查询") + stockFilterPanel(false) + '<div id="stocklist"></div>';
  const host = document.getElementById("stocklist");
  let page = 1,
    visibleModels = [];
  const qtyKeys = ["physical", "reserved", "available", "discounted"],
    total = (rows) => qtyKeys.map((k) => rows.reduce((n, r) => n + r[k], 0));
  const cells = (values, locked = false) =>
    values
      .map(
        (n, i) =>
          "<td" +
          (i === 2 ? ' class="stock-available' + (locked ? " stock-fully-locked" : "") + '"' : "") +
          ">" +
          e(n) +
          "</td>",
      )
      .join("");
  function info(v) {
    return wh ? warehouseSnapshot.stock[Number(v.id.slice(2))] : get(d, "products", v.product_id);
  }
  function modelKey(v) {
    return wh ? String(info(v).model) : v.product_id;
  }
  function modelTitle(v) {
    const p = info(v);
    return [wh ? p.model : p.sku, wh ? p.product_name : p.name].filter(Boolean).join(" · ");
  }
  function modelGroups(rows, suppliersByModel) {
    const groups = new Map();
    for (const row of rows) {
      const id = modelKey(row),
        supply = [...(suppliersByModel.get(id) || [])].sort((a, b) => a.localeCompare(b, "zh-CN"));
      const key = JSON.stringify(supply);
      if (!groups.has(key)) groups.set(key, { supply, models: new Map() });
      const supplier = groups.get(key);
      if (!supplier.models.has(id)) {
        const m = { title: modelTitle(row), rows: [], colors: new Map(), supplier };
        supplier.models.set(id, m);
      }
      const m = supplier.models.get(id);
      m.rows.push(row);
      if (!m.colors.has(row.color)) m.colors.set(row.color, []);
      m.colors.get(row.color).push(row);
    }
    const ordered = [...groups.values()].flatMap((g) => [...g.models.values()]);
    const pages = [];
    let current = [],
      count = 0;
    for (const m of ordered) {
      if (current.length && count + m.rows.length > 20) {
        pages.push(current);
        current = [];
        count = 0;
      }
      current.push(m);
      count += m.rows.length;
    }
    if (current.length) pages.push(current);
    return pages;
  }
  function pendingList(key) {
    if (wh) return "";
    const byModel = new Map();
    let unknown = 0;
    for (const doc of purchaseDrafts(d)) {
      if (stockQuery.supplier && doc.supplier_id !== stockQuery.supplier) continue;
      const supply = d.suppliers.find((s) => s.id === doc.supplier_id)?.name || doc.supplier || "未记录";
      for (const group of doc.groups || []) {
        if (stockQuery.color && String(group.color) !== stockQuery.color) continue;
        if (
          stockQuery.category &&
          (stockQuery.category === "unknown"
            ? shoeCategories.includes(group.category)
            : group.category !== stockQuery.category)
        )
          continue;
        let run, boxes;
        try {
          run = group.box
            ? checkedBoxRun(group.box.sizes, group.box.counts, group.box.capacity)
            : [{ size: group.size, qty: Number(group.qty) }];
          boxes = group.box ? Number(group.box.boxes) : 1;
          if (
            !Number.isSafeInteger(boxes) ||
            boxes <= 0 ||
            run.some((r) => !Number.isSafeInteger(r.qty) || r.qty <= 0 || !Number.isSafeInteger(r.qty * boxes))
          )
            throw Error("invalid quantity");
        } catch (_) {
          unknown++;
          continue;
        }
        for (const item of run) {
          if (stockQuery.size && String(item.size) !== stockQuery.size) continue;
          if (
            ![supply, group.sku, group.name, group.brand, group.color, item.size]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(key)
          )
            continue;
          const id = JSON.stringify([doc.supplier_id || supply, group.sku, group.color]),
            row = byModel.get(id) || {
              title: [supply, group.sku, group.color].filter(Boolean).join(" · "),
              qty: 0,
            };
          row.qty += item.qty * boxes;
          byModel.set(id, row);
        }
      }
    }
    const rows = [...byModel.values()],
      sum = rows.reduce((n, r) => n + r.qty, 0);
    return (
      '<details class="stock-transit"><summary data-use="stock.incoming">在途待入库 ' +
      e(sum) +
      " 双（不计入库存）" +
      (unknown ? " · 部分数量待核" : "") +
      "</summary>" +
      rows
        .map((r) => '<div class="stock-transit-row"><span>' + e(r.title) + "</span><b>" + e(r.qty) + " 双</b></div>")
        .join("") +
      "</details>"
    );
  }
  function detail(m) {
    const choices = m.rows.map((v) => ({
      id: v.id,
      key: modelKey(v),
      color: v.color,
      size: String(v.size),
      category: info(v).category,
    }));
    const colorRows = [...m.colors]
      .map(
        ([color, rows]) =>
          "<h3>" +
          e(color) +
          "</h3>" +
          rows
            .map(
              (v) =>
                '<div class="stock-detail-choice"><span>' +
                e(v.size) +
                " · 可用 " +
                e(v.available) +
                ' 双</span><button data-use="stock.sizeDetail" type="button" data-stock-size-detail="' +
                choices.findIndex((c) => c.id === v.id) +
                '">详情</button></div>',
            )
            .join(""),
      )
      .join("");
    dlg.innerHTML =
      '<div class="row" data-view-only><h2>' + e(m.title) + "</h2>" + btn("stock.modelClose", "关闭", "close") + "</div>" + colorRows;
    dlg.querySelectorAll("[data-stock-size-detail]").forEach(
      (b) =>
        (b.onclick = () => {
          const chosen = choices[Number(b.dataset.stockSizeDetail)],
            current = stockBySupplier(d, stockQuery.supplier).filter(
              (v) =>
                modelKey(v) === chosen.key &&
                v.color === chosen.color &&
                String(v.size) === chosen.size &&
                (!wh ? v.id === chosen.id : info(v).category === chosen.category),
            );
          if (current.length !== 1) {
            appAlert("库存规格已变化，请刷新后重新打开。");
            return;
          }
          if (wh) warehouseStockDetail(current[0].id);
          else showDetail("variant", current[0].id);
        }),
    );
    dlg.showModal();
  }
  function card(m, index) {
    const oneColor = m.colors.size === 1;
    return (
      '<article class="stock-model" data-stock-model><div class="stock-model-title"><strong>' +
      e(m.title) +
      '</strong><button data-use="stock.modelDetail" type="button" class="secondary" data-stock-model-detail="' +
      index +
      '"><span>库存详情</span></button></div>' +
      [...m.colors]
        .map(
          ([color, rows], colorIndex) =>
            '<section class="stock-color" data-stock-color><div class="stock-color-title"><strong>' +
            e(color) +
            "</strong><small>" +
            rows.length +
            ' 个尺码</small></div><table class="stock-qty-table"><thead' +
            (colorIndex ? ' class="stock-repeated-head"' : "") +
            '><tr><th scope="col">尺码</th><th scope="col">实物</th><th scope="col">锁定</th><th scope="col">可用</th><th scope="col">折价</th></tr></thead><tbody>' +
            rows
              .map(
                (v) =>
                  '<tr data-stock-size><th scope="row">' +
                  e(v.size) +
                  "</th>" +
                  cells(
                    qtyKeys.map((k) => v[k]),
                    v.physical > 0 && v.reserved === v.physical && v.available === 0,
                  ) +
                  "</tr>",
              )
              .join("") +
            '</tbody><tfoot><tr><th scope="row">' +
            (oneColor ? "合计" : "小计") +
            "</th>" +
            cells(total(rows)) +
            "</tr></tfoot></table></section>",
        )
        .join("") +
      (oneColor
        ? ""
        : '<table class="stock-qty-table stock-model-total" aria-label="型号合计"><tfoot><tr><th scope="row">型号合计</th>' +
          cells(total(m.rows)) +
          "</tr></tfoot></table>") +
      "</article>"
    );
  }
  function draw() {
    const key = stockQuery.term.trim().toLowerCase(),
      supplierNames = wh ? new Map() : stockSupplierNames(d, stockQuery.supplier),
      raw = stockBySupplier(d, stockQuery.supplier);
    const supplierLabel = (v) =>
      wh
        ? (v.by_supplier || []).map((row) => d.suppliers.find((s) => s.id === row.id)?.name).filter(Boolean)
        : [...(supplierNames.get(v.id) || [])];
    const suppliersByModel = new Map();
    for (const v of raw) {
      const id = modelKey(v);
      if (!suppliersByModel.has(id)) suppliersByModel.set(id, new Set());
      for (const n of supplierLabel(v)) suppliersByModel.get(id).add(n);
    }
    const rows = businessListSorted(
      "stock",
      raw.filter(
        (v) =>
          stockRowVisible(v) &&
          stockCategoryMatches(v) &&
          (!stockQuery.color || v.color === stockQuery.color) &&
          (!stockQuery.size || String(v.size) === stockQuery.size) &&
          (name(v) + " " + supplierLabel(v).join("、")).toLowerCase().includes(key),
      ),
      {
        model: name,
        physical: (v) => v.physical,
        reserved: (v) => v.reserved,
        available: (v) => v.available,
        discounted: (v) => v.discounted,
      },
    );
    const pages = modelGroups(rows, suppliersByModel);
    page = Math.min(page, Math.max(1, pages.length));
    visibleModels = pages[page - 1] || [];
    const suppliers = new Map();
    visibleModels.forEach((m, i) => {
      if (!suppliers.has(m.supplier)) suppliers.set(m.supplier, []);
      suppliers.get(m.supplier).push(card(m, i));
    });
    const sums = total(rows);
    host.innerHTML =
      '<div class="record-count stock-total-summary"><span>共 ' +
      rows.length +
      " 个规格</span><span>实物 " +
      e(sums[0]) +
      "</span><span>锁定 " +
      e(sums[1]) +
      '</span><span class="stock-available">可用 ' +
      e(sums[2]) +
      " 双</span></div>" +
      pendingList(key) +
      (rows.length ? businessCardSortBar("stock", fields) : '<p class="empty">没有符合条件的库存</p>') +
      '<div class="stock-group-list">' +
      [...suppliers]
        .map(
          ([g, cards]) =>
            '<section class="stock-supplier" data-stock-supplier><div class="stock-supplier-title">' +
            e(g.supply.join("、") || (wh ? "" : "供货商未记录")) +
            (g.supply.length > 1 ? "<small> · 来源待核</small>" : "") +
            "</div>" +
            cards.join("") +
            "</section>",
        )
        .join("") +
      "</div>" +
      (pages.length > 1
        ? '<div class="row record-paging"><button data-use="stock.prev" id="stockPrev" ' +
          (page === 1 ? "disabled" : "") +
          ">上一页</button><small>" +
          page +
          " / " +
          pages.length +
          '</small><button data-use="stock.next" id="stockNext" ' +
          (page >= pages.length ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    host
      .querySelectorAll("[data-stock-model-detail]")
      .forEach((b) => (b.onclick = () => detail(visibleModels[Number(b.dataset.stockModelDetail)])));
    wireBusinessListSort(host, "stock", () => {
      page = 1;
      draw();
    });
    wirePaging(host, "#stockPrev", "#stockNext", (step) => {
      page += step;
      draw();
    });
  }
  wireStockViewOptions(false, () => {
    page = 1;
    draw();
  });
  draw();
}

function warehouseStockBoxes() {
  root.innerHTML =
    head("按箱查库存", btn("warehouse.bySize", "按尺码看", "stock-sizes")) + stockFilterPanel(true) + '<div id="boxList"></div>';
  const host = document.getElementById("boxList");
  let page = 1;
  function draw() {
    const all = new Map(),
      key = stockQuery.boxTerm.trim().toLowerCase();
    for (const row of warehouseSnapshot.stock) {
      if (
        stockQuery.category &&
        (stockQuery.category === "unknown"
          ? shoeCategories.includes(row.category)
          : row.category !== stockQuery.category)
      )
        continue;
      if (stockQuery.color && stockQuery.color !== row.color) continue;
      for (const lot of row.lots || []) {
        if (!lot.box_no || !lot.purchase_no || (stockQuery.supplier && stockQuery.supplier !== lot.supplier_id))
          continue;
        const id = JSON.stringify([lot.purchase_no, lot.box_no, row.model, row.color, lot.supplier_id]),
          summary = [
            lot.purchase_no,
            "第 " + lot.box_no + " 箱",
            row.model,
            row.product_name,
            row.color,
            lot.supplier_name,
          ]
            .filter(Boolean)
            .join(" · ");
        if (!all.has(id)) all.set(id, { summary, sizes: new Map(), physical: 0, available: 0, allZero: true });
        const group = all.get(id);
        group.physical += lot.physical;
        group.available += lot.available;
        group.allZero &&= lot.physical === 0 && lot.available === 0 && lot.reserved === 0;
        group.sizes.set(row.size, (group.sizes.get(row.size) || 0) + lot.physical);
      }
    }
    // 按尺码或关键词找到的是整箱，双数按整箱算，和店主那边一致
    const rows = [...all.values()].filter((row) => {
        const sizes = [...row.sizes.keys()].map(String);
        return (
          (!stockQuery.hideZero || !row.allZero) &&
          (!stockQuery.size || sizes.includes(stockQuery.size)) &&
          (row.summary.toLowerCase().includes(key) || sizes.some((size) => size.toLowerCase().includes(key)))
        );
      }),
      pages = Math.max(1, Math.ceil(rows.length / 15));
    page = Math.min(pages, page);
    host.innerHTML =
      '<div class="record-count">共 ' +
      rows.length +
      " 箱</div>" +
      (rows.length
        ? businessCardSortBar("warehouse-boxes", [
            ["title", "箱号"],
            ["physical", "实物"],
            ["available", "可用"],
          ]) +
          businessListSorted("warehouse-boxes", rows, {
            title: (r) => r.summary,
            physical: (r) => r.physical,
            available: (r) => r.available,
          })
            .slice((page - 1) * 15, page * 15)
            .map(
              (row) =>
                '<div class="record"><b>' +
                e(row.summary) +
                "</b><p>" +
                e([...row.sizes].map(([size, qty]) => size + " 码×" + qty).join(" · ")) +
                '</p><small class="keep-line">实物' +
                row.physical +
                " 可用" +
                row.available +
                "双</small></div>",
            )
            .join("")
        : '<div class="empty">没有符合条件的箱库存</div>') +
      (pages > 1
        ? '<div class="row record-paging"><button data-use="warehouse.boxPrev" id="whBoxPrev" ' +
          (page === 1 ? "disabled" : "") +
          ">上一页</button><small>" +
          page +
          " / " +
          pages +
          '</small><button data-use="warehouse.boxNext" id="whBoxNext" ' +
          (page === pages ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    wireBusinessListSort(host, "warehouse-boxes", () => {
      page = 1;
      draw();
    });
    wirePaging(host, "#whBoxPrev", "#whBoxNext", (step) => {
      page += step;
      draw();
    });
  }
  wireStockViewOptions(true, () => {
    page = 1;
    draw();
  });
  draw();
}
