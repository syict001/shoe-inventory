"use strict";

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
    btn("purchase.removeCarton", "移除", "remove") +
    '</div><div class="fields">' +
    field("sku", "型号", "text", "required") +
    field("name", "鞋名", "text", "required") +
    field(colorName, "颜色", "text", 'required autocomplete="off" data-carton-color') +
    brandEditField() +
    '<div class="line-camera"><label class="entry-photo-label" for="entryCamera">拍照</label></div>' +
    "</div>" +
    '<div class="carton-inline"><input type="hidden" name="category" value=""><div class="carton-genders" role="group" aria-label="鞋类"><button data-use="purchase.cartonWomen" type="button" class="secondary" data-carton-gender="女鞋" aria-pressed="false">女鞋</button><button data-use="purchase.cartonMen" type="button" class="secondary" data-carton-gender="男鞋" aria-pressed="false">男鞋</button></div>' +
    '<div class="carton-controls"><div class="carton-capacity-choice" role="group" aria-label="每箱规格"><span class="carton-box-label">每箱规格</span><div class="carton-capacity-options"><button data-use="purchase.carton20" type="button" class="secondary" data-carton-capacity-value="20" aria-pressed="true">20 双</button><button data-use="purchase.carton30" type="button" class="secondary" data-carton-capacity-value="30" aria-pressed="false">30 双</button></div><select data-carton-capacity hidden aria-hidden="true" tabindex="-1"><option value="20">20 双</option><option value="30">30 双</option></select></div><div><span class="carton-box-label">箱数</span><div class="carton-stepper" role="group" aria-label="箱数"><button data-use="purchase.cartonLess" type="button" class="secondary" data-carton-less aria-label="减少一箱">−</button><output data-carton-boxes aria-live="polite">1</output><button data-use="purchase.cartonMore" type="button" class="secondary" data-carton-more aria-label="增加一箱">+</button></div></div></div>' +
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
  button.dataset.use = "purchase.cartonPrice";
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
      '</p><p data-carton-price-error role="alert" class="meta" hidden></p><div class="actions"><button data-use="purchase.cartonPriceCancel" type="button" data-carton-price-cancel class="secondary">' +
      e(tr("取消")) +
      '</button><button data-use="purchase.cartonPriceConfirm" type="submit">' +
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
      '<div class="box-size-grid"><button data-use="purchase.cartonSizeOpen" type="button" class="secondary" data-add-carton-size aria-label="添加鞋码" aria-expanded="false">＋</button></div><div class="fields" data-carton-size-editor hidden style="display:none"><label>鞋码<input type="text" inputmode="decimal" maxlength="6" autocomplete="off" data-custom-carton-size></label><button data-use="purchase.cartonSizeConfirm" type="button" class="secondary" data-confirm-carton-size>添加</button><p class="meta" data-custom-carton-error role="status" hidden></p></div>';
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
        const filled = (drafts[category.value]?.counts || []).reduce((n, c) => n + (Number(c) || 0), 0);
        if (
          filled &&
          !appConfirm(
            interfaceLanguage.translate("换鞋类后，这一箱已填的双数不计入。确定换吗？") +
              "（" +
              interfaceLanguage.translate(category.value) +
              " " +
              filled +
              " 双）",
          )
        )
          return;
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
    e(orderNumber(get(d, "purchases", box.doc)) + " 第" + box.no + "箱") +
    '</b><small class="keep-line">实物' +
    box.physical +
    " 可用" +
    box.available +
    "双</small></div><p>" +
    e(p.sku + " · " + p.name + " · " + v.color + " · " + box.title) +
    '</p><div class="meta">' +
    e(box.sizes.map((s) => s.size + "码×" + s.physical).join(" · ")) +
    "</div>" +
    (includeDoc ? btn("stock.boxPurchase", "采购详情", "detail:purchase:" + box.doc) : "") +
    "</div>"
  );
}
