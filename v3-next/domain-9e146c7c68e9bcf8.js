"use strict";
// domain/cartons
function boxOptions(data) {
  var _a;
  const presets = (_a = data.shops[0]) == null ? void 0 : _a.box_presets;
  return [
    { title: "女鞋 · 20 双标准箱", category: "女鞋", sizes: BOX_WOMEN, counts: [3, 4, 5, 5, 3] },
    { title: "女鞋 · 自配", category: "女鞋", sizes: BOX_WOMEN, counts: [] },
    { title: "男鞋 · 自配", category: "男鞋", sizes: BOX_MEN, counts: [] },
  ].concat(
    Array.isArray(presets)
      ? presets
          .filter(
            (p) =>
              p && typeof p.title == "string" && p.title.trim() && p.title.length <= 24 && validRun(p.sizes, p.counts),
          )
          .slice(0, 30)
      : [],
  );
}

function normalizedCartonSize(raw) {
  const input = String(raw ?? "")
    .normalize("NFKC")
    .trim(); // 支持全角输入，不吞掉非数字内容。
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(input)) return null; // 最多两位整数与两位小数。
  const size = Number(input); // 41 与 41.0 是同一尺码。
  return size > 0 ? size : null; // 不产生 0 码。
}

function validRun(sizes, counts) {
  if (!Array.isArray(sizes) || !Array.isArray(counts) || !sizes.length || sizes.length !== counts.length) return false; // 每个尺码对应一个双数。
  const normalized = sizes.map(normalizedCartonSize); // 校验保存的数据，而不只校验前端。
  return (
    normalized.every((size) => size !== null) &&
    new Set(normalized).size === sizes.length &&
    counts.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= BOX_SIZE_MAX) &&
    counts.some((n) => n > 0)
  ); // 防止重复鞋码、负数和空箱。
}

function sizeRun(sizes, counts) {
  if (Array.isArray(counts) && counts.some((n) => Number.isSafeInteger(n) && n > BOX_SIZE_MAX))
    check(false, "每箱每个尺码最多 20 双，请调整配码。");
  check(validRun(sizes, counts), "请至少填一个尺码的双数");
  return sizes.map((size, i) => ({ size: String(size), qty: counts[i] })).filter((row) => row.qty);
}

function checkedBoxRun(sizes, counts, capacity) {
  const run = sizeRun(sizes, counts);
  check(capacity === 20 || capacity === 30, "每箱规格只能选 20 双或 30 双。");
  check(boxQty(counts) === capacity, "配码合计必须等于所选的每箱双数。");
  return run;
}

function purchaseUnitCents(raw) {
  const str = String(raw ?? "").trim();
  check(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(str), "请输入非负金额，最多两位小数。");
  const [whole, fraction = ""] = str.split("."),
    value = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  check(Number.isSafeInteger(value) && value <= 1e11, "金额超出范围。");
  return value;
}

function purchaseDraftLineCents(row) {
  const pick = row.boxChoice;
  if (row.hasAttribute("data-box-row") && pick && Object.hasOwn(pick, "amount_cents"))
    return cartonPriceParts(pick.amount_cents, pick.capacity).total * pick.boxes;
  const quantity = row.hasAttribute("data-box-row")
    ? pick
      ? pick.boxes * boxQty(pick.counts)
      : 0
    : Number(row.querySelector("[name=qty]").value) || 0;
  return quantity * cents(Number(row.querySelector("[name=cost]").value) || 0);
}

function purchaseProjectedLineCents(row) {
  const unit = row.querySelector("[name=cost]");
  if (!unit || !unit.value || unit.validity.badInput) return 0;
  try {
    const price = purchaseUnitCents(unit.value);
    if (row.hasAttribute("data-box-row")) {
      const capacity = Number(row.querySelector("[data-carton-capacity]").value),
        boxes = Number(row.querySelector("[data-carton-boxes]").textContent);
      return (capacity === 20 || capacity === 30) && Number.isSafeInteger(boxes) && boxes >= 1 && boxes <= BOX_MAX
        ? (cartonPriceCents(row)?.total ?? price * capacity) * boxes
        : 0;
    }
    const count = Number(row.querySelector("[name=qty]").value);
    return Number.isSafeInteger(count) && count > 0 && count <= 1e6 ? price * count : 0;
  } catch (err) {
    return 0;
  }
}

function paintCartonCost(row) {
  const el = row.querySelector("[name=cost]"),
    out = row.querySelector("[data-carton-amount]");
  const capacity = Number(row.querySelector("[data-carton-capacity]").value),
    boxes = Number(row.querySelector("[data-carton-boxes]").textContent),
    tr = (x) => interfaceLanguage.translate(x);
  let next = "";
  if (el.value && !el.validity.badInput)
    try {
      const part = cartonPriceCents(row),
        centsPerBox = part?.total ?? purchaseUnitCents(el.value) * capacity;
      next =
        tr("每箱金额") + " " + fmt(centsPerBox / 100) + " · " + tr("本行金额") + " " + fmt((centsPerBox * boxes) / 100);
      if (part && part.unit !== part.tail) next += " · " + tr("末双进价") + " " + fmt(part.tail / 100);
      else if (row.cartonPriceModeNotice) next += " · " + tr("箱规已更改，按每双进价计算。");
    } catch (err) {}
  const valid = !!next;
  out.hidden = !valid;
  if (out.textContent !== next) out.textContent = next;
}

function expandPurchaseBoxes(groups) {
  const lines = [],
    presets = [];
  let boxNo = 0;
  for (const row of groups) {
    if (!row.box) {
      lines.push(row);
      continue;
    }
    const { sizes, counts, boxes, title, presetName, capacity } = row.box;
    check(Number.isSafeInteger(boxes) && boxes >= 1 && boxes <= BOX_MAX, "每组箱数须为 1–99");
    const run = checkedBoxRun(sizes, counts, capacity),
      boxTitle = word(title),
      unit = purchaseUnitCents(row.cost);
    const part = Object.hasOwn(row.box, "amount_cents") ? cartonPriceParts(row.box.amount_cents, capacity) : null;
    if (part) check(unit === part.unit, "每箱金额与每双进价不一致，请核对草稿。");
    if (presetName)
      presets.push({
        title: word(presetName),
        sizes,
        counts,
        ...(shoeCategories.includes(row.category) ? { category: row.category } : {}),
      });
    for (let i = 0; i < boxes; i++) {
      boxNo++;
      const emit = (item, n, price) => {
        if (n)
          lines.push({
            sku: row.sku,
            name: row.name,
            color: row.color,
            cost: price / 100,
            category: row.category,
            brand: row.brand,
            size: item.size,
            qty: n,
            box_no: boxNo,
            box_title: boxTitle,
          });
      };
      for (const [j, item] of run.entries()) {
        // Same variant and carton, separate positive lots. Last *nonzero* size in input order, exactly one pair.
        if (part && part.tail !== part.unit && j === run.length - 1) {
          emit(item, item.qty - 1, unit);
          emit(item, 1, part.tail);
        } else emit(item, item.qty, unit);
      }
    }
  }
  check(boxNo <= BOX_MAX, "一张进货单最多登记 99 箱，请分单入库");
  return { lines, presets };
}

function rememberBoxPresets(data, presets) {
  if (!presets.length) return;
  const shop = data.shops[0],
    saved = Array.isArray(shop.box_presets) ? shop.box_presets.slice() : [];
  for (const p of presets) {
    const prev = saved.find((x) => x.title === p.title);
    if (prev) {
      check(
        JSON.stringify([prev.sizes, prev.counts]) === JSON.stringify([p.sizes, p.counts]),
        "箱型名称已存在，请换一个名称",
      );
      continue;
    }
    (check(saved.length < 30, "已保存 30 个箱型，请取消保存新箱型"), saved.push(p));
  }
  shop.box_presets = saved;
}

function boxQty(counts) {
  return counts.reduce((n, c) => n + (Number(c) || 0), 0);
}

function boxLine() {
  const colorName = "carton_color_" + ++cartonColorSerial;
  return (
    '<div class="formline" data-box-row><div class="row"><h3>整箱进货 <span class="carton-range" translate="no"><span data-carton-range="zh"></span><span data-carton-range="en"></span><span data-carton-range="ja"></span></span></h3>' +
    btn("移除", "remove") +
    '</div><div class="fields">' +
    field("sku", "型号", "text", "required") +
    field("name", "鞋名", "text", "required") +
    field(colorName, "颜色", "text", 'required autocomplete="off" data-carton-color') +
    brandEditField() +
    "</div>" +
    '<div class="carton-inline"><input type="hidden" name="category" value=""><div class="carton-genders" role="group" aria-label="鞋类"><button type="button" class="secondary" data-carton-gender="女鞋" aria-pressed="false">女鞋</button><button type="button" class="secondary" data-carton-gender="男鞋" aria-pressed="false">男鞋</button></div>' +
    '<div class="carton-controls"><div class="carton-capacity-choice" role="group" aria-label="每箱规格"><span class="carton-box-label">每箱规格</span><div class="carton-capacity-options"><button type="button" class="secondary" data-carton-capacity-value="20" aria-pressed="true">20 双</button><button type="button" class="secondary" data-carton-capacity-value="30" aria-pressed="false">30 双</button></div><select data-carton-capacity hidden aria-hidden="true" tabindex="-1"><option value="20">20 双</option><option value="30">30 双</option></select></div><div><span class="carton-box-label">箱数</span><div class="carton-stepper" role="group" aria-label="箱数"><button type="button" class="secondary" data-carton-less aria-label="减少一箱">−</button><output data-carton-boxes aria-live="polite">1</output><button type="button" class="secondary" data-carton-more aria-label="增加一箱">+</button></div></div></div>' +
    '<p class="meta carton-status" data-carton-status role="status"></p><div data-carton-fields hidden></div></div>' +
    purchasePriceField('min="0" max="1000000000" step=".01" inputmode="decimal" required') +
    '<span class="meta carton-amount" data-carton-amount role="status" hidden></span></div>'
  );
}

function boxSizeQuantityWheel(host, picked, onPick, maximum = BOX_SIZE_MAX, labelFor = String) {
  const style = getComputedStyle(host);
  const step = parseFloat(style.getPropertyValue("--qty-wheel-step")) || 33;
  // The viewport and center detent are separately declared. Keep the original
  // formal dimensions as fallback until its presentation is approved.
  const viewport = parseFloat(style.getPropertyValue("--qty-wheel-height")) || step * 3;
  const inset = Math.max(0, (viewport - step) / 2);
  const track = document.createElement("div");
  track.className = "box-qty-track";
  track.style.height = maximum * step + viewport + "px";
  const cells = Array.from({ length: 11 }, () => {
    const el = document.createElement("span");
    el.className = "box-qty-option";
    el.setAttribute("aria-hidden", "true");
    wheelFeedback.face(el);
    track.appendChild(el);
    return el;
  });
  host.appendChild(track);
  const clamp = (n) => Math.max(0, Math.min(maximum, n));
  let index = -1,
    timer,
    touch = null;
  wheelFeedback.bind(host);
  function choose(n, snap = false) {
    const next = clamp(n);
    if (next !== index && index >= 0) wheelFeedback.tick(host);
    if (next !== index) {
      index = next;
      host.setAttribute("aria-valuenow", String(index));
      cells.forEach((el, i) => {
        const value = index + i - 5;
        el.hidden = value < 0 || value > maximum;
        if (!el.hidden) {
          el.dataset.wheelValue = String(value);
          el.firstElementChild.textContent = labelFor(value);
          el.style.top = value * step + inset + "px";
          el.classList.toggle("selected", value === index);
        }
      });
      onPick(index);
    }
    if (snap && host.scrollTop !== index * step) host.scrollTop = index * step;
    wheelFeedback.qtyPaint(host, cells, step);
  }
  host.addEventListener(
    "scroll",
    () => {
      choose(Math.round(host.scrollTop / step));
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (host.isConnected) choose(Math.round(host.scrollTop / step), true);
      }, 140);
    },
    { passive: true },
  );
  host.addEventListener("click", (ev) => {
    const option = ev.target.closest("[data-wheel-value]");
    if (option) choose(Number(option.dataset.wheelValue), true);
  });
  host.addEventListener("keydown", (ev) => {
    const steps = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
    if (Object.prototype.hasOwnProperty.call(steps, ev.key)) {
      ev.preventDefault();
      choose(index + steps[ev.key], true);
    }
    if (ev.key === "Home" || ev.key === "End") {
      ev.preventDefault();
      choose(ev.key === "Home" ? 0 : maximum, true);
    }
  });
  // Older mobile browsers may chain a vertical touch beyond a scroll edge.
  // Prevent only the outward movement at an actual wheel boundary; ordinary
  // in-range touch scrolling/momentum and multi-touch remain native.
  host.addEventListener(
    "touchstart",
    (ev) => {
      const t = ev.touches.length === 1 ? ev.touches[0] : null;
      touch = t ? { id: t.identifier, x: t.clientX, y: t.clientY } : null;
    },
    { passive: true },
  );
  host.addEventListener(
    "touchmove",
    (ev) => {
      const t = ev.touches.length === 1 ? ev.touches[0] : null;
      if (!t || !touch || t.identifier !== touch.id) {
        touch = null;
        return;
      }
      const dx = t.clientX - touch.x,
        dy = t.clientY - touch.y;
      touch = { id: t.identifier, x: t.clientX, y: t.clientY };
      const top = host.scrollTop,
        bottom = host.scrollHeight - host.clientHeight;
      if (ev.cancelable && Math.abs(dy) > Math.abs(dx) && ((dy > 0 && top <= 1) || (dy < 0 && top >= bottom - 1)))
        ev.preventDefault();
    },
    { passive: false },
  );
  for (const type of ["touchend", "touchcancel"])
    host.addEventListener(
      type,
      () => {
        touch = null;
      },
      { passive: true },
    );
  choose(picked, true);
}

function cartonPriceParts(total, capacity) {
  check(Number.isInteger(capacity) && (capacity === 20 || capacity === 30), "请先选择每箱规格。");
  check(Number.isSafeInteger(total) && total >= 0 && total <= capacity * 1e11, "金额超出范围。");
  const unit = Math.floor(total / capacity),
    tail = total - unit * (capacity - 1);
  check(tail <= 1e11, "金额超出范围。");
  return { total, unit, tail };
}

function parseCartonPrice(raw, capacity) {
  // Reuse the unit-amount syntax and limit, preserving compatibility with existing numeric controls.
  return cartonPriceParts(purchaseUnitCents(raw), capacity);
}

function cartonPriceCents(row) {
  return row.cartonPriceCents === undefined
    ? null
    : cartonPriceParts(row.cartonPriceCents, Number(row.querySelector("[data-carton-capacity]").value));
}

function wireCartonPriceInput(row) {
  const price = row.querySelector("[name=cost]"),
    capacity = row.querySelector("[data-carton-capacity]"),
    amount = row.querySelector("[data-carton-amount]");
  if (!price || !capacity || !amount || row.querySelector("[data-carton-price-input]")) return;
  const tr = (message) => interfaceLanguage.translate(message);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  button.dataset.cartonPriceInput = "";
  button.setAttribute("aria-label", "输入每箱金额");
  button.title = "输入每箱金额";
  const placeholder = document.createElement("span");
  placeholder.className = "carton-price-placeholder";
  placeholder.textContent = "输入每箱金额";
  amount.insertAdjacentElement("beforebegin", button);
  button.append(placeholder, amount);
  let converting = false;
  function apply(total, emit = true) {
    const result = cartonPriceParts(total, Number(capacity.value));
    row.cartonPriceCents = total;
    delete row.cartonPriceModeNotice;
    if (row.boxChoice) row.boxChoice.amount_cents = total;
    price.value = (result.unit / 100).toFixed(2);
    if (emit) {
      converting = true;
      draftTouched = true;
      try {
        price.dispatchEvent(new Event("input", { bubbles: true }));
      } finally {
        converting = false;
      }
    }
  }
  // The original unit-price field remains editable. Editing it explicitly exits carton-price mode.
  price.addEventListener("input", () => {
    if (converting) return;
    delete row.cartonPriceCents;
    delete row.cartonPriceModeNotice;
    if (row.boxChoice) delete row.boxChoice.amount_cents;
  });
  const capacityChange = capacity.onchange;
  capacity.onchange = (event) => {
    if (row.cartonPriceCents !== undefined) {
      delete row.cartonPriceCents;
      if (row.boxChoice) delete row.boxChoice.amount_cents;
      row.cartonPriceModeNotice = true;
    }
    draftTouched = true;
    capacityChange?.call(capacity, event);
  };
  const restoreDraft = row.restoreCartonDraft;
  row.restoreCartonDraft = (group) => {
    if (group.box && Object.hasOwn(group.box, "amount_cents")) {
      const result = cartonPriceParts(group.box.amount_cents, Number(group.box.capacity));
      check(purchaseUnitCents(group.cost) === result.unit, "每箱金额与每双进价不一致，请核对草稿。");
      row.cartonPriceCents = result.total;
    }
    restoreDraft(group);
  };
  const readWork = row.readCartonWork;
  row.readCartonWork = () => {
    const work = readWork();
    if (row.cartonPriceCents !== undefined) work.amount_cents = row.cartonPriceCents;
    return work;
  };
  const restoreWork = row.restoreCartonWork;
  row.restoreCartonWork = (work) => {
    if (Object.hasOwn(work, "amount_cents")) {
      const result = cartonPriceParts(work.amount_cents, Number(work.capacity));
      check(purchaseUnitCents(price.value) === result.unit, "每箱金额与每双进价不一致，请核对草稿。");
      row.cartonPriceCents = result.total;
    }
    restoreWork(work);
  };
  button.onclick = () => {
    if (saving || dlg.open || !row.isConnected) return;
    const count = Number(capacity.value);
    if (![20, 30].includes(count)) {
      appAlert("请先选择每箱规格。");
      return;
    }
    const previous = price.value,
      previousCarton = row.cartonPriceCents;
    dlg.innerHTML =
      '<div class="row"><h2>' +
      e(tr("输入每箱金额")) +
      "</h2></div><form data-carton-price-form novalidate><label>" +
      e(tr("每箱金额")) +
      '<input type="text" inputmode="decimal" autocomplete="off"></label><p class="meta">' +
      e(tr("每箱规格")) +
      " " +
      count +
      " " +
      e(tr("双")) +
      '</p><p class="meta">' +
      e(tr("每箱金额按分均摊，最后一双补齐尾差。")) +
      '</p><p data-carton-price-error role="alert" class="meta" hidden></p><div class="actions"><button type="button" data-carton-price-cancel class="secondary">' +
      e(tr("取消")) +
      '</button><button type="submit">' +
      e(tr("确定")) +
      "</button></div></form>";
    const form = dlg.querySelector("[data-carton-price-form]"),
      input = form.querySelector("input"),
      error = form.querySelector("[data-carton-price-error]");
    if (previous && !price.validity.badInput)
      try {
        input.value = ((previousCarton ?? purchaseUnitCents(previous) * count) / 100).toFixed(2);
      } catch {}
    const report = (message) => {
      error.textContent = tr(message);
      error.hidden = false;
    };
    form.querySelector("[data-carton-price-cancel]").onclick = () => dlg.close();
    form.onsubmit = (event) => {
      event.preventDefault();
      if (
        saving ||
        !row.isConnected ||
        Number(capacity.value) !== count ||
        price.value !== previous ||
        row.cartonPriceCents !== previousCarton
      ) {
        report("进货明细已变化，请关闭后重试。");
        return;
      }
      let result;
      try {
        result = parseCartonPrice(input.value, count);
      } catch (err) {
        report(err.message);
        return;
      }
      apply(result.total);
      dlg.close();
      button.focus({ preventScroll: true });
    };
    dlg.showModal();
    dlg.scrollTop = 0;
    input.focus();
  };
}

function wireCartonRow(row, calc) {
  const $ = (selector) => row.querySelector(selector); // 只修改本组整箱。
  const category = $("[name=category]"),
    capacity = $("[data-carton-capacity]"),
    amount = $("[data-carton-boxes]"),
    fields = $("[data-carton-fields]"),
    notice = $("[data-carton-status]");
  const drafts = Object.fromEntries(
    [
      ["女鞋", BOX_WOMEN],
      ["男鞋", BOX_MEN],
    ].map(([key, sizes]) => [key, { sizes: [...sizes], counts: sizes.map(() => 0) }]),
  ); // 男女鞋各自保留填写结果。
  let boxes = 1; // 箱数仍共用现有加减按钮。
  const tr = (text) => interfaceLanguage.translate(text); // 复用界面语言的翻译。
  const capacityButtons = [...row.querySelectorAll("[data-carton-capacity-value]")];
  function update() {
    for (const button of capacityButtons)
      button.setAttribute("aria-pressed", String(button.dataset.cartonCapacityValue === capacity.value));
    const active = drafts[category.value]; // 没选鞋类前不产生有效配码。
    const target = Number(capacity.value),
      total = boxQty(active?.counts ?? []),
      diff = target - total; // 每箱合计仍要符合箱规格。
    amount.textContent = String(boxes); // 显示当前箱数。
    $("[data-carton-less]").disabled = boxes <= 1;
    $("[data-carton-more]").disabled = boxes >= BOX_MAX; // 沿用原箱数上下限。
    row.boxChoice =
      active && diff === 0
        ? {
            boxes,
            sizes: [...active.sizes],
            counts: [...active.counts],
            title: category.value + " · 自配",
            capacity: target,
            presetName: "",
            ...(row.cartonPriceCents !== undefined ? { amount_cents: row.cartonPriceCents } : {}),
          }
        : null; // 保存完整尺码与数量，而不是只存滚轮位置。
    const status = !active
      ? tr("先选女鞋或男鞋。")
      : diff
        ? tr(diff > 0 ? "还差 {n} 双。" : "超出 {n} 双，请减少双数。").replace("{n}", String(Math.abs(diff)))
        : tr("配码已配齐。") + " " + total + " × " + boxes + " = " + total * boxes + " " + tr("双"); // 即时报不齐或超出。
    if (notice.textContent !== status) notice.textContent = status; // 数量没变化时不要重复朗读。
    notice.classList.toggle("carton-invalid", !!active && diff !== 0); // 尚未选择不标红。
    calc(); // 更新单据合计。
  }
  function appendWheel(grid, active, index) {
    const size = active.sizes[index]; // 鞋码已标准化，可以安全显示。
    const column = document.createElement("div"); // 把新滚轮接在末尾，不重建已选滚轮。
    column.className = "box-size-column";
    column.innerHTML =
      '<span aria-hidden="true">' +
      e(size + "码") +
      '</span><div class="box-size-dial"><div class="box-qty-wheel" data-box-size="' +
      index +
      '" role="spinbutton" tabindex="0" aria-label="' +
      e(size + "码双数") +
      '" aria-valuemin="0" aria-valuemax="' +
      BOX_SIZE_MAX +
      '"></div></div>';
    column.dataset.cartonSize = size;
    const after = [...grid.children].find((peer) => Number(peer.dataset.cartonSize) > Number(size));
    grid.insertBefore(column, after ?? grid.querySelector("[data-add-carton-size]")); // 只排序显示，不重排原票和整箱尾差的计算顺序。
    boxSizeQuantityWheel(column.querySelector("[data-box-size]"), active.counts[index], (number) => {
      const changed = active.counts[index] !== number; // 初始化和真正滚动要分开处理。
      if (changed) {
        active.counts[index] = number;
        draftTouched = true;
      } // 用户拨动只改这一列。
      update();
      if (changed) row.dispatchEvent(new Event("carton-quantities", { bubbles: true })); // 保留已有配码监听。
    });
    return column; // 添加后可以把对应滚轮滚入视野。
  }
  function renderWheels() {
    const active = drafts[category.value]; // 只渲染当前鞋类。
    fields.hidden = false;
    fields.innerHTML =
      '<div class="box-size-grid"><button type="button" class="secondary" data-add-carton-size aria-label="添加鞋码" aria-expanded="false">＋</button></div><div class="fields" data-carton-size-editor hidden style="display:none"><label>鞋码<input type="text" inputmode="decimal" maxlength="6" autocomplete="off" data-custom-carton-size></label><button type="button" class="secondary" data-confirm-carton-size>添加</button><p class="meta" data-custom-carton-error role="status" hidden></p></div>';
    const grid = fields.querySelector(".box-size-grid"),
      toggle = fields.querySelector("[data-add-carton-size]"),
      editor = fields.querySelector("[data-carton-size-editor]"),
      input = editor.querySelector("input"),
      error = editor.querySelector("[data-custom-carton-error]");
    for (let i = 0; i < active.sizes.length; i++) appendWheel(grid, active, i); // 按原顺序恢复滚轮。
    const report = (message) => {
      error.textContent = tr(message);
      error.hidden = !message;
    }; // 提示留在鞋码输入旁。
    const show = (visible) => {
      editor.hidden = !visible;
      editor.style.display = visible ? "" : "none";
      toggle.setAttribute("aria-expanded", String(visible));
      if (visible) input.focus();
    }; // 添加完收起输入，不影响数量滚轮。
    function addSize() {
      const size = normalizedCartonSize(input.value); // 去掉多余零、兼容全角数字。
      if (size === null) {
        report("请输入有效鞋码，例如 41 或 41.5。");
        return;
      }
      if (active.sizes.length >= 30) {
        report("每组最多添加到 30 个鞋码。");
        return;
      }
      if (active.sizes.includes(size)) {
        report("这个鞋码已经有滚轮。");
        return;
      }
      active.sizes.push(size);
      active.counts.push(0); // 新鞋码从零开始，不自动改变总数。
      draftTouched = true; // 离开时沿用已有未保存提示。
      const column = appendWheel(grid, active, active.sizes.length - 1); // 不清空前面的尺码。
      input.value = "";
      input.setCustomValidity("");
      report("");
      show(false);
      column.querySelector("[data-box-size]").focus();
    }
    toggle.onclick = () => {
      const opening = editor.hidden;
      if (!opening) {
        input.value = "";
        input.setCustomValidity("");
      }
      report("");
      show(opening);
    }; // 展开或者收起手动录入。
    editor.querySelector("[data-confirm-carton-size]").onclick = addSize;
    input.oninput = () => {
      input.setCustomValidity(input.value.trim() ? tr("请先点添加鞋码。") : "");
      report("");
    }; // 防止输入了新尺码但未添加就保存。
    input.onkeydown = (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        addSize();
      }
    }; // 回车只添加尺码，不提交进货单。
  }
  function select(key) {
    category.value = key; // 选择鞋类后默认滚轮可见。
    for (const peer of row.querySelectorAll("[data-carton-gender]"))
      peer.setAttribute("aria-pressed", String(peer.dataset.cartonGender === key));
    renderWheels();
    update();
  }
  for (const chip of row.querySelectorAll("[data-carton-gender]"))
    chip.onclick = () => {
      if (category.value !== chip.dataset.cartonGender) {
        draftTouched = true;
        select(chip.dataset.cartonGender);
      }
    };
  row.readCartonWork = () => appCloneData({ category: category.value, capacity: capacity.value, boxes, drafts }); // 草稿保留未配齐双数及尚未选定鞋类的箱规。
  row.restoreCartonWork = (work) => {
    boxes = work.boxes;
    capacity.value = work.capacity;
    for (const key of Object.keys(drafts)) if (work.drafts?.[key]) drafts[key] = appCloneData(work.drafts[key]);
    if (Object.hasOwn(drafts, work.category)) select(work.category);
    else update();
  };
  row.restoreCartonDraft = (group) => {
    const choice = group.box,
      key = group.category;
    if (!Object.hasOwn(drafts, key)) return; // 不猜旧记录的鞋类。
    drafts[key] = { sizes: choice.sizes.map(normalizedCartonSize), counts: [...choice.counts] }; // 原样恢复已存动态尺码及数量。
    boxes = choice.boxes;
    capacity.value = String(choice.capacity);
    select(key);
    draftTouched = false;
  };
  const step = (dir) => {
    boxes = Math.max(1, Math.min(BOX_MAX, boxes + dir));
    draftTouched = true;
    update();
  }; // 每组箱数改动不重建滚轮。
  $("[data-carton-less]").onclick = () => step(-1);
  $("[data-carton-more]").onclick = () => step(1);
  capacity.onchange = update;
  for (const button of capacityButtons)
    button.onclick = () => {
      const next = button.dataset.cartonCapacityValue;
      if (next === capacity.value) return;
      capacity.value = next;
      draftTouched = true;
      capacity.dispatchEvent(new Event("change", { bubbles: true }));
    };
  wireCartonPriceInput(row); // Alternate price input; original unit-price field remains canonical.
  update();
}

function boxBalances(data, purchaseId) {
  const byBox = new Map(),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    movements = new Map(),
    held = new Map(),
    pending = new Set(data.sales.filter((s) => s.status === "待发货").map((s) => s.id));
  for (const m of data.inventory_movements) movements.set(m.lot_id, (movements.get(m.lot_id) || 0) + m.qty_delta);
  for (const l of data.sale_lines) pending.has(l.sale_id) && held.set(l.lot_id, (held.get(l.lot_id) || 0) + l.qty);
  for (const l of data.purchase_lines) {
    if (!l.box_no || (purchaseId && l.purchase_id !== purchaseId)) continue;
    const key = l.purchase_id + ":" + l.box_no,
      v = variants.get(l.variant_id);
    if (!v) continue;
    byBox.has(key) ||
      byBox.set(key, {
        doc: l.purchase_id,
        no: l.box_no,
        title: l.box_title,
        variant: v,
        sizes: [],
        physical: 0,
        available: 0,
      });
    const box = byBox.get(key),
      physical = movements.get(l.id) || 0,
      available = physical - (held.get(l.id) || 0);
    const old = box.sizes.find((item) => item.size === v.size);
    old
      ? ((old.physical += physical), (old.available += available))
      : box.sizes.push({ size: v.size, physical, available });
    ((box.physical += physical), (box.available += available));
  }
  return [...byBox.values()];
}

function boxCard(box, includeDoc = !1) {
  const v = box.variant,
    p = get(d, "products", v.product_id);
  return (
    '<div class="record box-record"><div class="row"><b>' +
    e(orderNumber(get(d, "purchases", box.doc)) + " · 第 " + box.no + " 箱") +
    "</b><small>实物 " +
    box.physical +
    " · 可用 " +
    box.available +
    " 双</small></div><p>" +
    e(p.sku + " · " + p.name + " · " + v.color + " · " + box.title) +
    '</p><div class="meta">' +
    e(box.sizes.map((s) => s.size + "码×" + s.physical).join(" · ")) +
    "</div>" +
    (includeDoc ? btn("采购详情", "detail:purchase:" + box.doc) : "") +
    "</div>"
  );
}

// domain/documents
function short(id) {
  return String(id).slice(0, 8).toUpperCase();
}

function orderNumber(row) {
  return row.doc_no || short(row.id);
}

function orderLookupText(row) {
  return [row.id, orderNumber(row), short(row.id)].join(" ");
}

function shipmentText(d2, id) {
  const s = get(d2, "sales", id),
    c = get(d2, "customers", s.customer_id),
    source = lotSupplierLookup(d2),
    names = new Map(d2.suppliers.map((x) => [x.id, x.name])),
    groups = new Map();
  let total = 0;
  for (const l of d2.sale_lines) {
    if (l.sale_id !== id) continue;
    const supplier = source(l.lot_id),
      key = JSON.stringify([l.variant_id, l.condition, supplier, supplier ? "" : l.lot_id]);
    (groups.has(key) || groups.set(key, { variant: l.variant_id, condition: l.condition, supplier, qty: 0 }),
      (groups.get(key).qty += l.qty),
      (total += l.qty));
  }
  const items2 = [...groups.values()].map(
    (l) =>
      "型号：" +
      label(d2, get(d2, "variants", l.variant)) +
      " × " +
      l.qty +
      " 双（" +
      l.condition +
      (names.has(l.supplier) ? " · " + names.get(l.supplier) : "") +
      "）",
  );
  return [
    "【仓库配货单】",
    "单号：" + orderNumber(s),
    "客户：" + c.name,
    "收货人：" + (s.recipient || c.name),
    "电话：" + (s.phone || "未填写"),
    "地址：" + (s.delivery_address || "未填写"),
    ...items2,
    "合计：" + total + " 双",
    s.notes ? "备注：" + s.notes : "",
  ].filter(Boolean).join(`
`);
}

function receiptRecord(data, kind, id) {
  const table = { purchase: "purchases", sale: "sales", shipment: "shipments", return: "returns" }[kind];
  return get(data, table, id);
}

function originalReceipt(data, kind, id) {
  const ref = receiptRecord(data, kind, id);
  const sale = kind === "sale" ? ref : kind === "purchase" ? null : get(data, "sales", ref.sale_id);
  const party =
    kind === "purchase" ? get(data, "suppliers", ref.supplier_id) : get(data, "customers", sale.customer_id);
  let when = ref.created_at,
    rows,
    status = "",
    approved = true;
  if (kind === "purchase")
    rows = data.purchase_lines.filter((x) => x.purchase_id === id).map((x) => [x, x, { price: x.unit_cost }]);
  if (kind === "sale")
    rows = data.sale_lines.filter((x) => x.sale_id === id).map((x) => [x, x, { price: x.unit_price }]);
  if (kind === "shipment") {
    when = ref.shipped_at || when;
    rows = data.shipment_lines
      .filter((x) => x.shipment_id === id)
      .map((x) => [x, get(data, "sale_lines", x.sale_line_id), {}]);
  }
  if (kind === "return") {
    status = ref.status;
    approved = status === "已收货";
    when = (approved && ref.approved_at) || when;
    rows = data.return_lines
      .filter((x) => x.return_id === id)
      .map((x) => {
        const shipment = get(data, "shipment_lines", x.shipment_line_id);
        return [x, get(data, "sale_lines", shipment.sale_line_id), { sum: x.refund_amount }];
      });
  }
  const lines = rows.map(([line, original, values]) => {
    const variant = get(data, "variants", original.variant_id),
      product = get(data, "products", variant.product_id);
    return {
      id: line.id,
      variant_id: variant.id,
      sku: product.sku,
      productName: product.name,
      color: variant.color,
      size: variant.size,
      condition: kind === "return" ? "" : original.condition || "",
      qty: line.qty,
      ...values,
    };
  });
  return {
    kind,
    id,
    partyId: party.id,
    party: party.name,
    number: orderNumber(ref),
    when,
    saleNumber: kind === "shipment" ? orderNumber(sale) : "",
    approved,
    status,
    hasPrice: kind !== "shipment",
    lines,
  };
}

function captureOriginalReceipt(data, kind, id, { reissue = false } = {}) {
  const record = receiptRecord(data, kind, id);
  if (record.receipt_snapshot && !reissue) return;
  const prior = record.receipt_snapshot;
  const receipt = originalReceipt(data, kind, id);
  // 更正原单时保留已冻结的章名；销售重发仍使用原销售票布局。
  // 一次克隆，避免原票快照或编辑历史与新快照共享引用。
  const layout = kind === "sale" && reissue === true ? prior?.ticket_layout : undefined;
  record.receipt_snapshot = appCloneData({
    version: 1,
    revision: (prior?.revision || 0) + 1,
    ...receipt,
    ...(prior?.stamp ? { stamp: prior.stamp } : {}),
    ...(layout !== undefined ? { ticket_layout: layout } : {}),
  });
}

// domain/finance
function financeBook(data) {
  const index = (rows) => {
    const m = new Map();
    for (const r of rows) if (!m.has(r.id)) m.set(r.id, r);
    return m;
  };
  const group = (rows, key) => {
    const m = new Map();
    for (const r of rows) {
      const k = key(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  };
  const lookup = (m, id) => {
    const v = m.get(id);
    if (!v) throw Error("关联记录不存在");
    return v;
  };
  const arr = (m, id) => m.get(id) || [];
  const saleBy = index(data.sales),
    purchaseBy = index(data.purchases),
    returnBy = index(data.returns),
    customerBy = index(data.customers),
    supplierBy = index(data.suppliers),
    saleLineBy = index(data.sale_lines),
    shipmentLineBy = index(data.shipment_lines);
  const identifiedParty = (by, id) =>
    by.has(id) && typeof id === "string" && id.trim()
      ? { partyId: id, party: by.get(id).name || "往来单位未核实" }
      : { partyId: null, party: "往来单位未核实" };
  const returnLines = group(data.return_lines, (r) => r.return_id),
    saleLines = group(data.sale_lines, (r) => r.sale_id),
    purchaseLines = group(data.purchase_lines, (r) => r.purchase_id),
    shipmentLines = group(data.shipment_lines, (r) => r.shipment_id);
  const movementByReturn = new Map();
  for (const m of data.inventory_movements)
    if (m.qty_delta > 0 && !movementByReturn.has(m.return_line_id)) movementByReturn.set(m.return_line_id, m);
  const returns = data.returns
    .filter((r) => r.status === "已收货")
    .flatMap((r) =>
      arr(returnLines, r.id).map((l) => {
        const sl = lookup(shipmentLineBy, l.shipment_line_id),
          s = lookup(saleLineBy, sl.sale_line_id),
          movement = movementByReturn.get(l.id);
        return {
          sale_id: r.sale_id,
          return_id: r.id,
          shipment_id: sl.shipment_id,
          sale_line_id: s.id,
          qty: l.qty,
          date: movement?.created_at || r.created_at,
          credit: l.qty * cents(s.unit_price),
          cost: l.qty * cents(s.unit_cost),
          variant_id: s.variant_id,
        };
      }),
    );
  const flows = data.payments
    .filter((p) => !p.voided_at)
    .map((p) => {
      const r = p.return_id ? lookup(returnBy, p.return_id) : null,
        saleId = p.sale_id || r?.sale_id,
        doc = saleId ? lookup(saleBy, saleId) : p.purchase_id ? lookup(purchaseBy, p.purchase_id) : null;
      return {
        ...p,
        saleId,
        ...(doc
          ? identifiedParty(saleId ? customerBy : supplierBy, saleId ? doc.customer_id : doc.supplier_id)
          : { partyId: null, party: "未关联" }),
        value: cents(p.amount),
        kind: p.return_id || p.cancel_refund ? "退款" : p.direction === "收入" ? "收款" : "付款",
      };
    });
  const returnsBySale = group(returns, (r) => r.sale_id),
    flowsBySale = group(flows, (r) => r.saleId),
    flowsByPurchase = group(flows, (r) => r.purchase_id);
  const orders = [
    ...data.sales.map((s) => {
      const gross = sumFinanceCents(arr(saleLines, s.id), (l) => l.qty * cents(l.unit_price)),
        credit = s.status === "已取消" ? gross : sumFinanceCents(arr(returnsBySale, s.id), (r) => r.credit),
        paid = sumFinanceCents(arr(flowsBySale, s.id), (p) => (p.kind === "退款" ? -p.value : p.value));
      return {
        id: s.id,
        kind: "sale",
        ...identifiedParty(customerBy, s.customer_id),
        date: s.created_at,
        gross,
        credit,
        paid,
        balance: financeAddCents(financeAddCents(gross, -credit), -paid),
        cancelledAt: s.cancelled_at || null,
      };
    }),
    ...data.purchases.map((p) => {
      const gross = sumFinanceCents(arr(purchaseLines, p.id), (l) => l.qty * cents(l.unit_cost)),
        paid = sumFinanceCents(arr(flowsByPurchase, p.id), (x) => x.value);
      return {
        id: p.id,
        kind: "purchase",
        ...identifiedParty(supplierBy, p.supplier_id),
        date: p.created_at,
        gross,
        credit: 0,
        paid,
        balance: financeAddCents(gross, -paid),
      };
    }),
  ];
  const shipped = data.shipments.flatMap((sh) =>
    arr(shipmentLines, sh.id).map((l) => {
      const s = lookup(saleLineBy, l.sale_line_id);
      return {
        sale_id: s.sale_id,
        shipment_id: sh.id,
        sale_line_id: s.id,
        qty: l.qty,
        variant_id: s.variant_id,
        date: sh.shipped_at || sh.created_at,
        revenue: l.qty * cents(s.unit_price),
        cost: l.qty * cents(s.unit_cost),
      };
    }),
  );
  return { orders, flows, returns, shipped };
}

function financeAddCents(left, right) {
  const total = left + right;
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right) || !Number.isSafeInteger(total))
    throw new RangeError("财务汇总金额超出安全范围，请核对原单。");
  return total;
}

function sumFinanceCents(rows, value) {
  return rows.reduce((total, row) => financeAddCents(total, value(row)), 0);
}

function formatFinanceCents(value) {
  const safe = financeAddCents(0, value),
    digits = String(Math.abs(safe)).padStart(3, "0");
  return "¥" + (safe < 0 ? "-" : "") + digits.slice(0, -2) + "." + digits.slice(-2);
}

function financeCashTotals(flows) {
  let received = 0,
    paid = 0,
    refund = 0;
  for (const row of flows) {
    if (row.kind === "收款") received = financeAddCents(received, row.value);
    else if (row.kind === "付款") paid = financeAddCents(paid, row.value);
    else if (row.kind === "退款") refund = financeAddCents(refund, row.value);
  }
  return { received, paid, refund, net: financeAddCents(financeAddCents(received, -paid), -refund) };
}

function financePeriod(book, from, to, confirmedFlows) {
  const inside = (x) => fdate(x.date || x.created_at) >= from && fdate(x.date || x.created_at) <= to,
    flows = confirmedFlows ?? book.flows.filter(inside),
    orders = book.orders.filter(inside),
    ret = book.returns.filter(inside),
    shipped = book.shipped.filter(inside);
  return {
    ...financeCashTotals(flows),
    sales: sumFinanceCents(
      orders.filter((o) => o.kind === "sale"),
      (o) => o.gross,
    ),
    cancelledSales: sumFinanceCents(
      book.orders.filter((o) => o.cancelledAt && inside({ date: o.cancelledAt })),
      (o) => o.gross,
    ),
    purchases: sumFinanceCents(
      orders.filter((o) => o.kind === "purchase"),
      (o) => o.gross,
    ),
    returnCredit: sumFinanceCents(ret, (r) => r.credit),
    grossProfit: financeAddCents(
      sumFinanceCents(shipped, (x) => financeAddCents(x.revenue, -x.cost)),
      -sumFinanceCents(ret, (x) => financeAddCents(x.credit, -x.cost)),
    ),
    flows,
    orders,
    shipped,
    ret,
  };
}

function financeTable(headers, rows) {
  return (
    '<div class="scroll record-list"><table><thead><tr>' +
    headers.map((h) => "<th>" + e(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.join("") +
    "</tbody></table></div>"
  );
}

function addCents(left, right) {
  const total = left + right; // 先算合计，再校验相加也没有越界。
  if (![left, right, total].every(Number.isSafeInteger)) throw new Error("金额超出安全范围，需核对原单");
  return total; // 保持整数分，调用方只在显示时转换为元。
}

function addOpenOrder(groups, partyId, order, cents) {
  const partyKey = partyId ? "party:" + partyId : "document:" + order.id; // 缺 ID 时按单分开，绝不按名字合在一起。
  const group = groups.get(partyKey) ?? { partyId, party: order.party, amount: 0, orders: [] }; // 读不到所属组就新建显示项。
  group.amount = addCents(group.amount, cents); // 同一人只有一个累计值。
  group.orders.push({ id: order.id, kind: order.kind, amount: cents }); // 保留原单关联，便于下钻核对。
  groups.set(partyKey, group); // 更新索引，不修改原始账目。
}

function readFinanceBalances(data, book, returnRefundInfo) {
  const sales = new Map(data.sales.map((row) => [row.id, row])); // 通过原销售单查客户编号和状态。
  const suppliers = new Map(data.purchases.map((row) => [row.id, row.supplier_id])); // 通过原进货单找供应商编号。
  const approved = new Map(); // 把接收后的退货按原销售单归集。
  for (const row of data.returns) {
    if (row.status !== "已收货") continue; // 待收货和已拒绝的退货不改变本次审核口径。
    const rows = approved.get(row.sale_id) ?? []; // 找到同一销售单之前的已收货退货。
    rows.push(row.id); // 保留每张退货单编号，回到原单查看。
    approved.set(row.sale_id, rows); // 更新临时索引。
  }
  const receivables = new Map(),
    payables = new Map(),
    refunds = new Map(),
    unconfirmed = []; // 待核与普通欠款分开。
  for (const order of book.orders) {
    const balance = addCents(0, order.balance); // 校验来自账本的整数分。
    if (order.kind === "purchase") {
      if (balance > 0) addOpenOrder(payables, suppliers.get(order.id) ?? null, order, balance); // 已结清的供货单不占待付。
      continue; // 供应商余额不进入客户逻辑。
    }
    if (order.kind !== "sale") continue; // 仅处理新版明确支持的两类原单。
    const returnIds = approved.get(order.id) ?? []; // 找到销售单对应的已收货退货单。
    const calculatedRefund = Math.max(0, -balance); // 负销售余额是财务口径下待退的部分。
    const statedRefund = returnIds.reduce((sum, id) => {
      const due = returnRefundInfo(data, id).due; // 读取退货页当前尚未实退金额，单位为元。
      return addCents(sum, Math.round(due * 100)); // 用整数分比较两种说法。
    }, 0);
    if (returnIds.length && !order.cancelledAt && statedRefund !== calculatedRefund) {
      unconfirmed.push({ saleId: order.id, returnIds, party: order.party, statedRefund, calculatedRefund, balance }); // 保留两种值给核对，不猜哪边正确。
      continue; // 口径冲突的金额不搀进确认欠款、确认待退款。
    }
    const sale = sales.get(order.id),
      partyId = sale?.customer_id ?? null; // 同名客户仍分开。
    if (balance > 0 && !order.cancelledAt && sale?.status !== "已取消")
      addOpenOrder(receivables, partyId, order, balance); // 未收和部分收款都按剩余金额统计，不看是否发货。
    if (calculatedRefund > 0) addOpenOrder(refunds, partyId, order, calculatedRefund); // 待退款单列，不塞到客户欠款。
  }
  return {
    receivables: [...receivables.values()],
    payables: [...payables.values()],
    refunds: [...refunds.values()],
    unconfirmed,
  }; // 返回可直接渲染的分组。
}

function isCashDate(value) {
  if (typeof value !== "string" || !CASH_DATE_FORMAT.test(value) || value.startsWith("0000")) return false; // 拒绝非日历值和无意义的零年。
  const parsed = new Date(value + "T00:00:00Z"); // 只为验证日历，不改变业务日期。
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value; // 不允许 2 月 30 日被自动进位。
}

function confirmedCashDate(value, now = new Date()) {
  if (!isCashDate(value)) throw new Error("请选择实际收付日期"); // 不能用录入时间冒充实际发生日。
  if (value > businessDateFormat.format(now)) throw new Error("实际收付日期不能晚于今天"); // 将来计划中的收付不算已发生。
  return { occurred_on: value }; // 只写发生日，由现有记录机制保留 created_at。
}

function cashDateBuckets(records, from, to) {
  if (!isCashDate(from) || !isCashDate(to) || from > to) throw new Error("请选择正确的对账日期范围"); // 无效范围不能得到看似可信的空报表。
  const inPeriod = []; // 只装发生日确实落在区间内的流水。
  const dateUnconfirmed = []; // 无法判定日期的流水也保持可见，不算进区间金额。
  for (const record of records) {
    const date = record.occurred_on; // 明确不用 created_at 兜底。
    if (!isCashDate(date))
      dateUnconfirmed.push(record); // 缺失或损坏的旧日期留给账目核对。
    else if (date >= from && date <= to) inPeriod.push(record); // 对区间两端均包含。
  }
  return { inPeriod, dateUnconfirmed }; // 不修改传入记录，也不推算期末余额。
}

function financeProfitTrace(data, period) {
  const index = (key) => new Map((data[key] || []).map((row) => [row.id, row])); // 一次建立索引，避免每笔遍历全账套。
  const sales = index("sales"),
    saleLines = index("sale_lines"),
    shipments = index("shipments"),
    returns = index("returns"); // 原销售、发货、退货入口。
  const purchaseLines = index("purchase_lines"),
    purchases = index("purchases"),
    shipmentLines = index("shipment_lines"); // 连接进货批次和退货前发货。
  const returnLines = index("return_lines"),
    variants = index("variants"),
    products = index("products"); // 补充历史关联和货品名称。
  const byLot = new Map(); // 同一批次若有两个来源，不随便挑一条。
  for (const move of data.inventory_movements || []) {
    if (!(move.qty_delta > 0) || !move.lot_id || !(move.purchase_line_id || move.return_line_id)) continue; // 库存调整不是采购来源。
    if (byLot.has(move.lot_id))
      byLot.set(move.lot_id, null); // 避免把异常重复批次错关联。
    else byLot.set(move.lot_id, move); // 保存实际库存来源，不用商品型号猜。
  }
  const cache = new Map(); // 重复使用的批次只查一次。
  /**
   * 从本次销售占用的库存批次反查原进货单。
   * @param {string} start - 销售明细的库存批次编号。
   * @returns {object|null} 唯一进货单；历史链接缺失或循环时返回空。
   */
  function sourcePurchase(start) {
    const scanned = new Set(); // 防止异常退货链循环。
    let lot = start,
      origin = null; // 逐段反查至最初的进货明细。
    while (lot && !scanned.has(lot)) {
      if (cache.has(lot)) {
        origin = cache.get(lot);
        break;
      } // 优先复用已经核过的来源。
      scanned.add(lot); // 标记当前批次。
      const move = byLot.get(lot); // 缺少记录或重复记录就停止追溯。
      if (!move) break; // 不从其他同款商品补填。
      if (move.purchase_line_id) {
        origin = purchases.get(purchaseLines.get(move.purchase_line_id)?.purchase_id) || null;
        break;
      } // 真正的进货单。
      const originalShipLine = shipmentLines.get(returnLines.get(move.return_line_id)?.shipment_line_id); // 退回再销售时接回最初的销售批次。
      lot = saleLines.get(originalShipLine?.sale_line_id)?.lot_id; // 继续查上游。
    }
    for (const id of scanned) cache.set(id, origin); // 缺失和已确认的结果都复用。
    return origin; // 保留原始单据对象，不改字段。
  }
  const salesEvents = (period.shipped || []).map((entry) => ({ entry, returned: false })); // 发货才算收入和销售成本。
  const returnEvents = (period.ret || []).map((entry) => ({ entry, returned: true })); // 只用已进入原毛利规则的退货。
  return [...salesEvents, ...returnEvents]
    .sort((a, b) => String(b.entry.date || "").localeCompare(String(a.entry.date || "")))
    .map(({ entry, returned }) => {
      const line = saleLines.get(entry.sale_line_id),
        variant = variants.get(entry.variant_id); // 采用当时匹配到的销售明细。
      const product = products.get(variant?.product_id); // 型号用于辨认，不参与取价。
      const revenue = returned ? -entry.credit : entry.revenue,
        cost = returned ? -entry.cost : entry.cost; // 退货以负值冲回售价和成本。
      return {
        returned,
        date: entry.date,
        qty: entry.qty,
        sku: product?.sku || "",
        color: variant?.color || "",
        size: variant?.size || "",
        priceEach: line?.unit_price,
        costEach: line?.unit_cost,
        revenue,
        cost,
        margin: revenue - cost,
        sale: sales.get(entry.sale_id),
        shipment: shipments.get(entry.shipment_id),
        returnDoc: returns.get(entry.return_id),
        purchase: sourcePurchase(line?.lot_id),
      }; // 只展示当前分录与真实原单的关系。
    });
}

function monthlyStatementBounds(month, today, isDate) {
  if (!isDate(today) || !/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7))
    throw Error("请选择本月或更早的月份");
  const [y, m] = month.split("-").map(Number),
    from = month + "-01"; // 使用业务日历，不依赖访问者本机时区。
  const isCurrent = month === today.slice(0, 7);
  const to = isCurrent ? today : month + "-" + new Date(Date.UTC(y, m, 0)).getUTCDate(); // 当前月不等月底。
  return { from, to, isCurrent };
}

function buildMonthlyStatement(data, book, month, today, { day, isDate, add }) {
  const range = monthlyStatementBounds(month, today, isDate); // 保证截止日期正确。
  const sales = new Map(data.sales.map((x) => [x.id, x])); // 只保留原销售状态，用于识别缺日期的历史取消。
  const owners = new Map(),
    groups = new Map(),
    unknown = []; // 未知日期单列，绝不塞进任意月份。
  const corrections = new Map(); // 已收货退货按销售单关联。
  for (const r of book.returns || []) {
    if (!corrections.has(r.sale_id)) corrections.set(r.sale_id, []);
    corrections.get(r.sale_id).push(r); // 保留每张退货单与原售单。
  }
  const zero = () => ({ opening: 0, newOrders: 0, credits: 0, paid: 0, refunds: 0, closing: 0 }); // 统一以整数分记住各个分项。
  const freshGroup = (id, side, party) => ({ id, side, party, ...zero(), events: [] }); // 同一客户或供货商一行。
  const eventDay = (value) => (value ? (isDate(value) ? value : day(value)) : ""); // 业务单据时间戳转北京时间；空日期保持为空。
  function addEvent(owner, event) {
    if (isDate(event.date) && event.date > range.to) return; // 有日期的未来记录不属于本期。
    if (!owner || !isDate(event.date) || !Number.isSafeInteger(event.amount) || event.amount < 0) {
      unknown.push({ side: owner?.side || null, party: owner?.party || event.party || "未关联", ...event }); // 存在未知数据时明确提示余额待核。
      return;
    }
    if (!groups.has(owner.id)) groups.set(owner.id, freshGroup(owner.id, owner.side, owner.party));
    const row = groups.get(owner.id),
      movement = event.type === "credit" || event.type === "paid" ? -event.amount : event.amount; // 退货冲减与收付抵扣分列。
    if (event.date < range.from) row.opening = add(row.opening, movement);
    else {
      const key = { new: "newOrders", credit: "credits", paid: "paid", refund: "refunds" }[event.type];
      row[key] = add(row[key], event.amount);
      row.events.push({ ...event, movement }); // 明细可追原单。
    }
  }
  for (const order of book.orders || []) {
    if (!["sale", "purchase"].includes(order.kind)) continue; // 新单入账口径不看发货状态，供应商取已入库采购单。
    const customer = order.kind === "sale",
      side = customer ? "customer" : "supplier";
    const raw = customer ? sales.get(order.id) : null;
    const partyId = typeof order.partyId === "string" && order.partyId.trim() ? order.partyId : null; // 仅使用账本已验证的主资料编号。
    const owner = {
      id: JSON.stringify([side, partyId === null ? "document" : "party", partyId ?? order.id]),
      side,
      party: order.party || "未登记",
    }; // 分开标记两种键空间：自定义编号也不能碰撞。
    owners.set(order.kind + ":" + order.id, owner);
    addEvent(owner, {
      type: "new",
      label: customer ? "销售开单" : "进货入库",
      date: eventDay(order.date),
      amount: order.gross,
      kind: order.kind,
      id: order.id,
    }); // 使用原单金额而非当前余额。
    if (!customer) continue;
    const cancelled = eventDay(order.cancelledAt),
      oldCancelled = raw?.status === "已取消" && !cancelled; // 老作废单缺日期时不猜日期。
    let credits = 0,
      hasUncertainCredit = false;
    for (const r of corrections.get(order.id) || []) {
      const date = eventDay(r.date); // 已收货退货才存在，实际退款另走现金。
      if (cancelled && isDate(date) && date > cancelled) continue; // 作废后出现的退货不重复冲减。
      if (!isDate(date)) hasUncertainCredit = true;
      credits = add(credits, r.credit);
      addEvent(owner, {
        type: "credit",
        label: "退货冲减",
        date,
        amount: r.credit,
        kind: r.return_id ? "return" : "sale",
        id: r.return_id || order.id,
      });
    }
    if (cancelled || oldCancelled)
      addEvent(owner, {
        type: "credit",
        label: "取消销售冲减",
        date: hasUncertainCredit ? "" : cancelled,
        amount: add(order.gross, -credits),
        kind: "sale",
        id: order.id,
      }); // 已有退货只冲剩余原单金额，不扣两次。
  }
  for (const flow of book.flows || []) {
    const refund = flow.kind === "退款",
      out = flow.kind === "付款"; // 只用实际现金事件，撤销误记此前已被账本排除。
    if (!refund && !out && flow.kind !== "收款") continue;
    const saleId = flow.saleId,
      purchaseId = flow.purchase_id;
    const docKind = flow.return_id ? "return" : saleId ? "sale" : "purchase",
      id = flow.return_id || saleId || purchaseId;
    const owner = saleId ? owners.get("sale:" + saleId) : owners.get("purchase:" + purchaseId);
    addEvent(owner, {
      side: owner?.side || (saleId ? "customer" : purchaseId ? "supplier" : null),
      party: flow.party,
      type: refund ? "refund" : "paid",
      label: flow.kind,
      date: isDate(flow.occurred_on) ? flow.occurred_on : "",
      amount: flow.value,
      kind: docKind,
      id,
    }); // 即使有录入日，也不能冒充实际到款日。
  }
  const sides = { customer: { rows: [], ...zero() }, supplier: { rows: [], ...zero() } };
  for (const row of groups.values()) {
    row.closing = add(add(add(row.opening, row.newOrders), -row.credits), add(-row.paid, row.refunds)); // 月初 + 开单 − 冲减 − 实收/实付 + 退款。
    if (!row.opening && !row.events.length) continue; // 没有历史余额且本月无发生才是空。
    row.events.sort((a, b) => a.date.localeCompare(b.date)); // 月内明细从早到晚。
    const side = sides[row.side];
    side.rows.push(row);
    for (const key of Object.keys(zero())) side[key] = add(side[key], row[key]);
  }
  return { range, sides, unknown }; // 只读结果；可按真实记录更新到今天。
}

// domain/inventory
function correctPurchaseNote(data, id, next, reason) {
  return atomic(data, (x) => {
    const p = get(x, "purchases", id),
      note = String(next ?? "").trim(),
      why = word(reason),
      previous = p.notes ?? "";
    check(note.length <= 300, "备注最多 300 字");
    check(note !== previous, "备注没有变化");
    p.notes = note;
    p.note_corrections = [...(p.note_corrections ?? []), { previous, next: note, reason: why, created_at: stamp() }];
    return id;
  });
}

function adjustStockLot(data, variantId, lotId, count, reason, supplier = "") {
  return atomic(data, (x) => {
    get(x, "variants", variantId);
    const origin = x.inventory_movements.find(
      (m) => m.qty_delta > 0 && m.lot_id === lotId && m.variant_id === variantId,
    );
    check(origin, "请选择该商品的有效库存批次");
    check(!supplier || lotSupplierLookup(x)(lotId) === supplier, "请选择当前供应商的库存批次");
    const n = qty(count),
      cost = Number(origin.unit_cost);
    const balance = lotBalance(x, lotId),
      held = reservation(x, lotId);
    const delta = -n;
    check(
      origin.unit_cost != null &&
        origin.unit_cost !== "" &&
        Number.isFinite(cost) &&
        cost >= 0 &&
        cost <= 1e9 &&
        money(cost) === cost &&
        ["正品", "折价"].includes(origin.condition),
      "原批次成本或品相无效，不能调整",
    );
    check(
      Number.isSafeInteger(balance) &&
        Number.isSafeInteger(held) &&
        balance >= held &&
        Number.isSafeInteger(balance + delta),
      "原批次库存异常，不能调整",
    );
    check(balance + delta >= held, "盘亏数量不能超过可用库存（" + (balance - held) + " 双），待发货锁定库存不能扣减");
    const movement = add(x, "inventory_movements", {
      lot_id: lotId,
      variant_id: variantId,
      qty_delta: delta,
      condition: origin.condition,
      unit_cost: cost,
      ...(origin.resale_price != null ? { resale_price: origin.resale_price } : {}),
      adjustment_reason: word(reason),
    });
    return movement.id;
  });
}

function purchaseSupplierGuard(data, lines, supplierId, supplierName, excludedPendingId) {
  const pending = (data.shops[0]?.purchase_drafts || []).filter((row) => row.id !== excludedPendingId);
  const key = (id, name) => (id != null ? "id:" + id : "name:" + word(name));
  const purchases = new Map(
    data.purchases.map((row) => [row.id, row.supplier_id == null ? null : key(row.supplier_id)]),
  );
  const idsByName = new Map();
  for (const row of data.suppliers) {
    const ids = idsByName.get(row.name) || [];
    ids.push(row.id);
    idsByName.set(row.name, ids);
  }
  function pendingKey(row) {
    if (row.supplier_id != null) return key(row.supplier_id);
    const name = word(row.supplier),
      ids = idsByName.get(name) || [];
    return ids.length === 1 ? key(ids[0]) : key(null, name);
  }
  const variants = new Map(data.variants.map((row) => [row.id, row.product_id]));
  const models = new Map(data.products.map((row) => [row.id, word(row.sku)]));
  const assigned = new Map();
  function bind(sku, name) {
    if (!sku || !name) return;
    if (!assigned.has(sku)) assigned.set(sku, new Set());
    assigned.get(sku).add(name);
  }
  for (const line of data.purchase_lines)
    bind(models.get(variants.get(line.variant_id)), purchases.get(line.purchase_id));
  for (const row of pending) for (const group of row.groups || []) bind(word(group.sku), pendingKey(row));
  for (const sku of new Set(lines.map((row) => word(row.sku)))) {
    const bound = assigned.get(sku);
    if (!bound) continue;
    check(bound.size === 1, "型号 " + sku + " 的历史采购或待入库单存在供货商冲突，请先核对，原单未改动。");
    check(bound.has(key(supplierId, supplierName)), "型号 " + sku + " 已绑定其他供货商，不能换供货商订货或入库。");
  }
}

function lotBalance(d2, lot) {
  return d2.inventory_movements.filter((x) => x.lot_id === lot).reduce((s, x) => s + x.qty_delta, 0);
}

function reservation(d2, lot) {
  return d2.sale_lines
    .filter((l) => l.lot_id === lot && get(d2, "sales", l.sale_id).status === "待发货")
    .reduce((s, x) => s + x.qty, 0);
}

function lots(d2) {
  const physical = new Map(),
    reserved = new Map(),
    positive = [];
  for (const m of d2.inventory_movements) {
    physical.set(m.lot_id, (physical.has(m.lot_id) ? physical.get(m.lot_id) : 0) + m.qty_delta);
    if (m.qty_delta > 0) positive.push(m);
  }
  const lotIds = new Set(positive.map((m) => m.lot_id)),
    sales = new Map();
  for (const s of d2.sales) if (!sales.has(s.id)) sales.set(s.id, s);
  for (const l of d2.sale_lines) {
    if (!lotIds.has(l.lot_id)) continue;
    const sale = sales.get(l.sale_id);
    if (!sale) throw Error("关联记录不存在");
    if (sale.status === "待发货") reserved.set(l.lot_id, (reserved.has(l.lot_id) ? reserved.get(l.lot_id) : 0) + l.qty);
  }
  return positive.map((m) => {
    const p = physical.get(m.lot_id),
      r = reserved.has(m.lot_id) ? reserved.get(m.lot_id) : 0;
    return { ...m, physical: p, reserved: r, available: p - r };
  });
}

function inventory(d2) {
  const byVariant = new Map();
  for (const l of lots(d2)) {
    let a = byVariant.get(l.variant_id);
    if (!a) {
      a = { physical: 0, reserved: 0, available: 0, discounted: 0 };
      byVariant.set(l.variant_id, a);
    }
    a.physical += l.physical;
    a.reserved += l.reserved;
    a.available += l.available;
    if (l.condition === "折价") a.discounted += l.available;
  }
  return d2.variants.map((v) => ({
    ...v,
    ...(byVariant.get(v.id) || { physical: 0, reserved: 0, available: 0, discounted: 0 }),
  }));
}

function lotSupplierLookup(data) {
  const index = (items2) => new Map(items2.map((x) => [x.id, x])),
    purchases = index(data.purchases),
    purchaseLines = index(data.purchase_lines),
    returnLines = index(data.return_lines),
    shipmentLines = index(data.shipment_lines),
    saleLines = index(data.sale_lines),
    origins = new Map(data.inventory_movements.filter((x) => x.qty_delta > 0).map((x) => [x.lot_id, x])),
    cache = new Map();
  return (initial) => {
    var _a, _b, _c, _d;
    let current = initial,
      supplier = "";
    const visited = new Set();
    for (; current && !visited.has(current);) {
      if (cache.has(current)) {
        supplier = cache.get(current);
        break;
      }
      visited.add(current);
      const origin = origins.get(current);
      if (!origin) break;
      if (origin.purchase_line_id) {
        supplier =
          ((_b = purchases.get((_a = purchaseLines.get(origin.purchase_line_id)) == null ? void 0 : _a.purchase_id)) ==
          null
            ? void 0
            : _b.supplier_id) || "";
        break;
      }
      const shipment = shipmentLines.get(
        (_c = returnLines.get(origin.return_line_id)) == null ? void 0 : _c.shipment_line_id,
      );
      current = (_d = saleLines.get(shipment == null ? void 0 : shipment.sale_line_id)) == null ? void 0 : _d.lot_id;
    }
    for (const id of visited) cache.set(id, supplier);
    return supplier;
  };
}

// domain/ledger
function check(x, m) {
  if (!x) throw Error(m);
}

function qty(n) {
  return ((n = Number(n)), check(Number.isSafeInteger(n) && n > 0 && n <= 1e6, "数量必须为正整数"), n);
}

function amount(n) {
  return ((n = Number(n)), check(Number.isFinite(n) && n >= 0 && n <= 1e9, "金额不正确"), money(n));
}

function word(v) {
  return ((v = String(v != null ? v : "").trim()), check(v && v.length <= 120, "请填写名称或编号（最多120字）"), v);
}

function add(d2, t, v) {
  const x = { id: uid(), shop_id: SHOP, created_at: stamp(), ...v };
  return (d2[t].push(x), x);
}

function get(d2, t, id) {
  const v = d2[t].find((x) => x.id === id);
  return (check(v, "关联记录不存在"), v);
}

function atomic(d2, work) {
  const copy = appCloneData(d2),
    result = work(copy);
  for (const t of TABLES) d2[t] = copy[t];
  return result;
}

function empty() {
  return Object.fromEntries(TABLES.map((t) => [t, []]));
}

function party(d2, t, name) {
  return ((name = word(name)), d2[t].find((x) => x.name === name) || add(d2, t, { name, contact: "", notes: "" }));
}

function variant(d2, r) {
  let p = d2.products.find((x) => x.sku === word(r.sku));
  if (
    (p || (p = add(d2, "products", { sku: word(r.sku), name: word(r.name) })),
    r.category &&
      (check(shoeCategories.includes(r.category), "请选择女鞋或男鞋"),
      check(!shoeCategories.includes(p.category) || p.category === r.category, "同款已有分类，请到库存详情修改"),
      (p.category = r.category)),
    r.brand)
  ) {
    const brand = word(r.brand);
    (check(brand.length <= 40, "品牌最多 40 字"),
      check(!p.brand || p.brand.toLowerCase() === brand.toLowerCase(), "同款已有品牌，请到库存详情修改"),
      (p.brand = p.brand || brand));
  }
  const color = word(r.color),
    size = word(r.size);
  return (
    d2.variants.find((x) => x.product_id === p.id && x.color === color && x.size === size) ||
    add(d2, "variants", { product_id: p.id, color, size })
  );
}

function label(d2, v) {
  const p = get(d2, "products", v.product_id);
  return p.sku + " · " + p.name + " · " + v.color + " / " + v.size;
}

// domain/order-numbers
function beijingClock(value) {
  return new Date(new Date(value).getTime() + 8 * 60 * 60 * 1e3);
}

function beijingDateKey(value) {
  const t = beijingClock(value);
  return Number.isFinite(+t) ? t.toISOString().slice(0, 10) : "";
}

function orderPrefix(type, when) {
  const day = beijingDateKey(when);
  return day ? type + "-" + day.slice(2).replace(/-/g, "") + "-" : "";
}

function indexOrderNumbers(rows) {
  const high = new Map();
  for (const { doc_no } of rows) {
    const match = typeof doc_no == "string" && doc_no.match(/^((?:JH|XS|FH)-[0-9]{6}-)([0-9]+)$/);
    match &&
      Number.isSafeInteger(Number(match[2])) &&
      high.set(match[1], Math.max(high.get(match[1]) || 0, Number(match[2])));
  }
  return high;
}

function takeOrderNumber(high, prefix) {
  const next = (high.get(prefix) || 0) + 1;
  return (
    check(Number.isSafeInteger(next), "当天单号已达上限"),
    high.set(prefix, next),
    prefix + String(next).padStart(3, "0")
  );
}

function fillOrderNumbers(rows, type) {
  const high = indexOrderNumbers(rows),
    when = (row) => (type === "FH" && row.shipped_at) || row.created_at,
    previous = rows
      .filter((row) => !row.doc_no && beijingDateKey(when(row)))
      .sort((a, b) => new Date(when(a)) - new Date(when(b)) || String(a.id).localeCompare(String(b.id), "en"));
  for (const row of previous) row.doc_no = takeOrderNumber(high, orderPrefix(type, when(row)));
  return high;
}

function hydrateOrderNumbers(data) {
  return (
    fillOrderNumbers(data.purchases, "JH"),
    fillOrderNumbers(data.sales, "XS"),
    fillOrderNumbers(data.shipments, "FH"),
    data
  );
}

function addOrder(d2, table, type, values, when = stamp()) {
  const high = fillOrderNumbers(d2[table], type);
  return add(d2, table, { ...values, created_at: when, doc_no: takeOrderNumber(high, orderPrefix(type, when)) });
}

// domain/parties
function phoneDigits(value) {
  return (String(value || "").match(/[0-9０-９]/g) || []).length;
}

function checkedNewMobilePhone(raw, previous = "") {
  const input = String(raw ?? "").trim();
  if (!input || input === String(previous ?? "").trim()) return input;
  const normalized = input.normalize("NFKC");
  check(/^1[3-9][0-9]{9}$/.test(normalized), MOBILE_PHONE_HINT);
  return normalized;
}

function checkedPhone(value) {
  const input = String(value != null ? value : "")
    .trim()
    .replace(/[０-９]/g, (ch) => String(ch.charCodeAt(0) - 65296))
    .replace(/＋/g, "+")
    .replace(/[－–—]/g, "-")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  if (!input) return "";
  check(phoneDigits(input) <= PHONE_MAX_DIGITS, PHONE_LIMIT_TEXT);
  check(input.length <= 35 && /^\+?[0-9\s()-]+$/.test(input), PHONE_HINT);
  const number = input.replace(/[\s()-]/g, ""),
    mainland = (n) => /^1[3-9]\d{9}$/.test(n) || /^0[1-9]\d{8,10}$/.test(n);
  let valid;
  if (number.startsWith("+86")) {
    const local = number.slice(3);
    valid = mainland(local) || (!/^1[3-9]/.test(local) && /^[1-9]\d{8,10}$/.test(local) && mainland("0" + local));
  } else valid = number.startsWith("+") ? /^\+[1-9]\d{7,14}$/.test(number) : mainland(number);
  return (check(valid, PHONE_HINT), input);
}

function deliveryInfo(v = {}, previousPhone = "") {
  return {
    recipient: String(v.recipient || "")
      .trim()
      .slice(0, 120),
    phone: checkedNewMobilePhone(v.phone, previousPhone),
    delivery_address: String(v.delivery_address || "")
      .trim()
      .slice(0, 500),
  };
}

function customerRegion(c) {
  const addr = String(c.delivery_address || c.address || "").trim();
  const prefix = addr.match(
    /^(北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|(?:河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)省)/,
  );
  const cityLevel = /^(?:北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区)$/;
  const next = prefix ? addr.slice(prefix[0].length).trimStart() : "";
  const city =
    prefix && (cityLevel.test(prefix[0]) ? prefix : next.match(/^[\u4e00-\u9fff]{2,10}?(?:自治州|地区|市|盟)/));
  const tail = city ? (cityLevel.test(city[0]) ? next : next.slice(city[0].length).trimStart()) : "";
  const district = tail.match(/^[\u4e00-\u9fff]{1,8}?(?:自治县|区|县|旗|市)(?!街道|大道|路)/);
  const parsed = { province: prefix?.[0] || "", city: city?.[0] || "", district: district?.[0] || "" };
  const region = Object.fromEntries(
    customerRegionKeys.map((k) => [k, Object.hasOwn(c, k) ? String(c[k] || "").trim() : parsed[k]]),
  );
  if (!region.province) region.city = "";
  if (!region.city) region.district = "";
  return region;
}

function customerRegionMatches(c, selected) {
  const r = customerRegion(c);
  return customerRegionKeys.every((k) => !selected[k] || selected[k] === r[k]);
}

function customerRegionOptions(rows, key, selected) {
  const parents = customerRegionKeys.slice(0, customerRegionKeys.indexOf(key));
  return [
    ...new Set(
      rows
        .map(customerRegion)
        .filter((r) => parents.every((p) => !selected[p] || selected[p] === r[p]))
        .map((r) => r[key])
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function supplierEditToken(row) {
  return JSON.stringify([
    row.id,
    row.name,
    row.contact ?? "",
    row.phone ?? "",
    row.address ?? "",
    row.notes ?? "",
    row.inactive_at ?? "",
  ]);
}

function customerEditToken(row) {
  return JSON.stringify([
    row.id,
    row.name,
    row.contact ?? "",
    row.phone ?? "",
    row.recipient ?? "",
    row.delivery_address ?? "",
    row.address ?? "",
    row.notes ?? "",
    row.inactive_at ?? "",
    ...customerRegionKeys.map((k) => row[k] ?? ""),
    ...customerWechatKeys.map((k) => row[k] ?? ""),
  ]);
}

function partyEditToken(table, row) {
  return table === "customers" ? customerEditToken(row) : supplierEditToken(row);
}

function saveParty(d2, table, id, info, expectedParty = null) {
  return atomic(d2, (x) => {
    check(["customers", "suppliers"].includes(table), "往来单位类型不正确");
    const name = word(info.name);
    check(!x[table].some((p) => p.name === name && p.id !== id), "名称已存在，请选择已有资料");
    const previous = id ? get(x, table, id) : null;
    if (previous && expectedParty !== null)
      check(
        partyEditToken(table, previous) === expectedParty,
        (table === "customers" ? "客户" : "供货商") + "资料已被其他设备修改，请关闭后重新打开；当前输入未保存。",
      );
    if (table === "suppliers" && previous && name !== previous.name)
      check(!supplierOpenDocumentReferences(x, previous.name), "这个供货商有待入库单或订货草稿，请先处理单据再改名。");
    const previousPhone = previous?.phone ?? "";
    const values = {
      name,
      contact: String(info.contact || "")
        .trim()
        .slice(0, 120),
      phone: checkedNewMobilePhone(info.phone, previousPhone),
      notes: String(info.notes || "")
        .trim()
        .slice(0, 300),
    };
    return (
      table === "customers"
        ? Object.assign(
            values,
            deliveryInfo(info, previousPhone),
            Object.fromEntries(
              customerRegionKeys
                .filter((k) => Object.hasOwn(info, k))
                .map((k) => [
                  k,
                  String(info[k] || "")
                    .trim()
                    .slice(0, 40),
                ]),
            ),
            Object.fromEntries(
              customerWechatKeys
                .filter((k) => Object.hasOwn(info, k))
                .map((k) => [
                  k,
                  String(info[k] || "")
                    .trim()
                    .slice(0, 64),
                ]),
            ),
          )
        : (values.address = String(info.address || "")
            .trim()
            .slice(0, 500)),
      id ? (Object.assign(get(x, table, id), values), id) : add(x, table, values).id
    );
  });
}

function supplierPurchaseParty(data, value, id) {
  if (id != null) {
    const row = data.suppliers.find((row) => row.id === id);
    check(row, "原供货商已不存在，请先核对订货单；未入库。");
    check(!row.inactive_at, "该供货商已停用，请先在供货商管理恢复使用。");
    return row;
  }
  const name = word(value),
    matches = data.suppliers.filter((row) => row.name === name);
  check(matches.length <= 1, "有多个同名供货商，请先核对供货商档案；未保存单据。");
  const s = matches[0];
  check(!s?.inactive_at, "该供货商已停用，请先在供货商管理恢复使用。");
  return s || null;
}

function supplierOpenDocumentReferences(data, name) {
  const shop = data.shops[0],
    same = (value) => String(value ?? "").trim() === name;
  return (
    (shop?.purchase_drafts || []).some((row) => !row.supplier_id && same(row.supplier)) ||
    (shop?.supplier_order_work_drafts || []).some((row) => same(row.fields?.party))
  );
}

function supplierReferences(data) {
  return new Set(data.purchases.map((row) => row.supplier_id));
}

function supplierStateChange(data, id, action) {
  return atomic(data, (x) => {
    const supplier = get(x, "suppliers", id);
    if (action === "restore") {
      delete supplier.inactive_at;
      return id;
    }
    if (action === "delete") {
      check(!supplierReferences(x).has(id), "这个供货商有历史采购单，不能删除。");
      check(
        !supplierOpenDocumentReferences(x, supplier.name) &&
          !(x.shops[0]?.purchase_drafts || []).some((row) => row.supplier_id === id),
        "这个供货商有待入库单或订货草稿，不能删除。",
      );
      x.suppliers = x.suppliers.filter((row) => row.id !== id);
      return id;
    }
    check(action === "disable", "未知操作。");
    supplier.inactive_at = supplier.inactive_at || stamp();
    return id;
  });
}

function customerStateChange(data, id, action) {
  return atomic(data, (x) => {
    const customer = get(x, "customers", id);
    if (action === "restore") {
      delete customer.inactive_at;
      return id;
    }
    const previous = x.sales.filter((s) => s.customer_id === id);
    if (action === "delete") {
      check(!previous.length, "这个客户有历史销售单，不能删除。");
      x.customers = x.customers.filter((c) => c.id !== id);
      return id;
    }
    check(action === "disable", "未知操作。");
    check(!previous.some((s) => s.status === "待发货"), "这个客户还有未发货订单，请先发货或取消该订单，再停用客户。");
    customer.inactive_at = customer.inactive_at || stamp();
    return id;
  });
}

function saveCustomer(d2, id, info) {
  return atomic(d2, (x) => {
    const c = get(x, "customers", id);
    return (Object.assign(c, deliveryInfo(info, c.phone)), id);
  });
}

// domain/purchasing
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

// domain/returns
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

// domain/sales
function resolveSaleCustomer(data, customer, customerId) {
  const name = word(customer);
  if (customerId !== undefined && customerId !== null) {
    const matches = data.customers.filter((row) => row.id === customerId);
    check(matches.length === 1 && matches[0].name === name, "已选客户资料已变更，请重新选择。");
    check(!matches[0].inactive_at, "该客户已停用，请在客户管理恢复使用后再开单。");
    return matches[0];
  }
  const same = data.customers.filter((row) => row.name === name),
    active = same.filter((row) => !row.inactive_at);
  check(active.length <= 1, "有同名客户，请从客户列表选择具体客户后再开单。");
  check(active.length || !same.length, "该客户已停用，请在客户管理恢复使用后再开单。");
  return active[0] || null;
}

function sale(
  d2,
  { customer, customerId, customerNew = false, lines, memo = "", paid = 0, delivery, collection = "" },
) {
  return atomic(d2, (x) => {
    check(lines.length > 0, "请添加销售明细");
    const chosen = resolveSaleCustomer(x, customer, customerId);
    check(!customerNew || !chosen, "同名客户资料刚有更新，请返回核对后再开单。");
    const c = chosen || party(x, "customers", customer);
    const head2 = addOrder(x, "sales", "XS", {
      customer_id: c.id,
      status: "待发货",
      notes: String(memo).slice(0, 300),
      ...deliveryInfo(delivery || c, c.phone),
    });
    delivery != null && delivery.save_default && Object.assign(c, deliveryInfo(delivery, c.phone));
    let total = 0,
      totalCost = 0;
    const supplierOf = lines.some((r) => r.supplier_id) ? lotSupplierLookup(x) : null;
    for (const r of lines) {
      const q = qty(r.qty),
        price = amount(r.price),
        condition = r.condition || "正品",
        supplier = r.supplier_id ? get(x, "suppliers", r.supplier_id) : null,
        eligible = lots(x).filter(
          (l) =>
            l.variant_id === r.variant_id &&
            l.available > 0 &&
            l.condition === condition &&
            (!supplier || supplierOf(l.lot_id) === supplier.id),
        );
      (r.lot_id && eligible.splice(0, eligible.length, ...eligible.filter((l) => l.lot_id === r.lot_id)),
        check(
          eligible.reduce((n, l) => n + l.available, 0) >= q,
          supplier ? supplier.name + "的可用库存不足" : "可用库存不足",
        ));
      let left = q;
      for (const l of eligible) {
        const take = Math.min(left, l.available);
        if (
          (take &&
            ((totalCost += take * Math.round(l.unit_cost * 100)),
            check(Number.isSafeInteger(totalCost), "销售成本超出金额范围。"),
            add(x, "sale_lines", {
              sale_id: head2.id,
              variant_id: l.variant_id,
              lot_id: l.lot_id,
              qty: take,
              unit_price: price,
              unit_cost: l.unit_cost,
              condition: l.condition,
            }),
            (left -= take)),
          !left)
        )
          break;
      }
      total += q * Math.round(price * 100);
      check(Number.isSafeInteger(total), "销售合计超出金额范围。");
    }
    return (
      (paid = amount(paid)),
      check(Math.round(paid * 100) <= total, "收款不能超过销售金额"),
      collection &&
        (check(["full", "partial", "none"].includes(collection), "请选择收款情况"),
        check(
          collection === "full"
            ? Math.round(paid * 100) === total
            : collection === "none"
              ? paid === 0
              : paid > 0 && Math.round(paid * 100) < total,
          "实收金额和收款情况不一致",
        )),
      paid && add(x, "payments", { sale_id: head2.id, amount: paid, direction: "收入" }),
      captureOriginalReceipt(x, "sale", head2.id),
      head2.id
    );
  });
}

function setDelivery(d2, id, info) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id),
      customer = get(x, "customers", s.customer_id),
      previous = info.phone === s.phone ? s.phone : customer.phone,
      next = deliveryInfo(info, previous);
    return (
      check(s.status === "待发货" && !s.warehouse_notified_at, "已通知库房，不能直接修改收货地址"),
      Object.assign(s, next),
      info.save_default && Object.assign(customer, next),
      id
    );
  });
}

function notifyWarehouse(d2, id) {
  return atomic(d2, (x) => {
    var _a;
    const s = get(x, "sales", id);
    return (
      check(s.status === "待发货" && !s.warehouse_notified_at, "此单已通知或已发货"),
      check((_a = s.delivery_address) == null ? void 0 : _a.trim(), "请先填写收货地址"),
      (s.warehouse_notified_at = stamp()),
      add(x, "notification_outbox", {
        sale_id: id,
        event_type: "warehouse_request",
        idempotency_key: "warehouse:" + id,
        status: "pending",
        attempts: 0,
      }),
      id
    );
  });
}

function cancelSale(data, id, reason, refundConfirmed = false, method = "", expectedPaid = 0) {
  return atomic(data, (x) => {
    const s = get(x, "sales", id);
    check(s.status === "待发货" && !x.shipments.some((sh) => sh.sale_id === id), "已发货或已取消的单据不能取消");
    const paidFen = sumFinanceCents(
        x.payments.filter((p) => p.sale_id === id && p.direction === "收入" && !p.voided_at),
        (p) => cents(p.amount),
      ),
      paid = yuan(paidFen);
    check(cents(paid) === paidFen, "收款合计无法精确表示，请核对原单。");
    check(paid === expectedPaid, "收款金额已被其他设备修改，请重新核对");
    check(!paid || refundConfirmed, "已收款订单必须先实际全额退款");
    if (paid) {
      check(["微信", "支付宝", "现金", "银行转账", "其他"].includes(method), "请选择退款方式");
      add(x, "payments", {
        sale_id: id,
        amount: paid,
        direction: "支出",
        method,
        notes: "取消订单全额退款",
        cancel_refund: true,
      });
    }
    s.status = "已取消";
    s.cancelled_at = stamp();
    s.cancel_reason = word(reason);
    for (const n of x.notification_outbox.filter((n) => n.sale_id === id && n.status === "pending"))
      n.status = "cancelled";
    return id;
  });
}

function canEditPendingSale(data, order) {
  return (
    order.status === "待发货" &&
    !order.warehouse_notified_at &&
    !order.wechat_sent_at &&
    !data.shipments.some((s) => s.sale_id === order.id) &&
    !data.returns.some((r) => r.sale_id === order.id) &&
    !data.notification_outbox.some((n) => n.sale_id === order.id && n.event_type === "warehouse_request")
  );
}

function pendingSaleCash(data, id) {
  return data.payments.filter((p) => p.sale_id === id && !p.voided_at);
}

function pendingSaleNetPaid(data, id) {
  // Reject an unrepresentable historical cash total before editing the original receipt.
  return sumFinanceCents(pendingSaleCash(data, id), (p) => (p.direction === "收入" ? 1 : -1) * cents(p.amount));
}

function editPendingSale(data, id, { customer_id, delivery, lines, expected }) {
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
    ); // 撤销现金不计余额，但保留原客户审计归属。
    check(Array.isArray(lines) && lines.length === oldLines.length, "开单明细已变化，请重新打开。");
    const oldById = new Map(oldLines.map((l) => [l.id, l])),
      newById = new Map(),
      byLot = new Map();
    let total = 0,
      totalCost = 0,
      pairs = 0;
    for (const line of lines) {
      const old = oldById.get(line.id);
      check(old && !newById.has(line.id), "原开单明细已变化，请重新打开。");
      check(String(line.qty).trim() !== "" && String(line.price).trim() !== "", "请填写双数和每双售价。");
      const q = Number(line.qty),
        p = amount(line.price);
      check(Number.isSafeInteger(q) && q >= 0 && q <= 1e6, "双数须为非负整数。");
      newById.set(line.id, { qty: q, unit_price: p });
      byLot.set(old.lot_id, (byLot.get(old.lot_id) || 0) + q);
      total += q * Math.round(p * 100);
      pairs += q;
      if (q) totalCost += q * Math.round(old.unit_cost * 100);
      check(Number.isSafeInteger(total), "销售合计超出金额范围。");
      check(Number.isSafeInteger(totalCost), "销售成本超出金额范围。");
    }
    check(pairs > 0, "请保留至少一双；整单不要了请取消订单。");
    check(total >= pendingSaleNetPaid(x, id), "修改后的金额不能少于实际已收款。");
    for (const [lotId, requested] of byLot) {
      const other = x.sale_lines
        .filter((l) => l.lot_id === lotId && l.sale_id !== id && get(x, "sales", l.sale_id).status === "待发货")
        .reduce((n, l) => n + l.qty, 0);
      check(requested <= lotBalance(x, lotId) - other, "原供货批次库存不足，请减少双数。");
    }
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
      lines: oldLines.map(({ id, qty, unit_price, variant_id, lot_id, condition }) => ({
        id,
        qty,
        unit_price,
        variant_id,
        lot_id,
        condition,
      })),
    });
    order.edit_history = edits;
    Object.assign(order, { customer_id, ...deliveryFields });
    x.sale_lines = x.sale_lines
      .filter((l) => l.sale_id !== id || newById.get(l.id).qty > 0)
      .map((l) => (l.sale_id === id ? { ...l, ...newById.get(l.id) } : l));
    captureOriginalReceipt(x, "sale", id, { reissue: true });
    return id;
  });
}

function pendingSaleEditVersion(data, order) {
  return JSON.stringify([
    order,
    data.sale_lines.filter((l) => l.sale_id === order.id),
    data.payments.filter((p) => p.sale_id === order.id),
  ]); // 已撤销的流水也参与变更检测。
}

function saleState(s) {
  return s.status === "待发货" && !s.warehouse_notified_at ? "待通知库房" : s.status;
}

// domain/shipping
function ship(d2, id) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id);
    (check(s.status === "待发货", "此单已发货或取消"),
      check(s.warehouse_notified_at && s.delivery_address, "必须先通知库房并确认收货地址"));
    const shippedAt = stamp(),
      sh = addOrder(x, "shipments", "FH", { sale_id: id, status: "已发货", shipped_at: shippedAt }, shippedAt);
    for (const l of x.sale_lines.filter((v) => v.sale_id === id)) {
      check(lotBalance(x, l.lot_id) >= l.qty, "实际库存不足");
      const sl = add(x, "shipment_lines", { shipment_id: sh.id, sale_line_id: l.id, qty: l.qty });
      add(x, "inventory_movements", {
        lot_id: l.lot_id,
        variant_id: l.variant_id,
        shipment_line_id: sl.id,
        qty_delta: -l.qty,
        unit_cost: l.unit_cost,
        condition: l.condition,
      });
    }
    return ((s.status = "已发货"), captureOriginalReceipt(x, "shipment", sh.id), sh.id);
  });
}

function shipmentSupplierMatcher(data) {
  const source = lotSupplierLookup(data);
  return (lines, supplier) => !supplier || lines.some((line) => String(source(line.lot_id)) === supplier);
}
