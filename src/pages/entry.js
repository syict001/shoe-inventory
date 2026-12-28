"use strict";

function requiredTestEntryCash() {
  return ownerMode(); // 仅店主模板包含该模块，库房账号不进入进销表单。
}

function testEntryCashFields(buy) {
  const states = buy
    ? '<div class="sale-collection-label"><span>付款情况（必选）</span><select name="payment_state" hidden aria-hidden="true"><option value="">请选择付款情况</option><option value="none">未付款</option><option value="partial">部分付款</option><option value="full">已付清</option></select><div class="sale-collection-buttons" role="group" aria-label="付款情况"><button data-use="purchase.payNone" type="button" data-purchase-payment="none" aria-pressed="false">未付款</button><button data-use="purchase.payPartial" type="button" data-purchase-payment="partial" aria-pressed="false">部分付款</button><button data-use="purchase.payFull" type="button" data-purchase-payment="full" aria-pressed="false">已付清</button></div></div>'
    : ""; // 销售已有三个状态；进货移除默认付清。
  return (
    states +
    "<label data-entry-cash-date hidden>实际" +
    (buy ? "付款" : "收款") +
    '日期（必填）<input type="date" name="occurred_on" disabled></label>'
  ); // 只有真实收付才显示和保存日期。
}

function paintTestEntryCashDate(form, state) {
  const field = form.elements.occurred_on; // 不同版本中该字段可以不存在。
  if (!field) return; // 非测试版本完全保留旧行为。
  const active = state === "partial" || state === "full"; // 只有正向收付使用实际日期。
  const wasDisabled = field.disabled; // 同一次输入中用户清空日期时不重新填今天。
  field.disabled = !active; // 不收付时浏览器不提交任何日期。
  field.required = active; // 与业务层校验组成两层保护。
  field.closest("[data-entry-cash-date]").hidden = !active;
  field.max = fdate(new Date()); // 业务日使用与财务一致的中国时区。
  if (active && wasDisabled && !field.value) field.value = field.max; // 当场收付默认今天，补录可改。
}

function paintTestPurchasePayment(form, paid, due) {
  const state = form.elements.payment_state.value; // 空值一直保留到用户明确选择。
  const partial = state === "partial",
    full = state === "full"; // 只有部分付款允许手填金额。
  paid.disabled = !state; // 没选状态前不自动填货款。
  paid.readOnly = !partial;
  paid.required = partial || full;
  form.elements.payMethod.disabled = !(partial || full);
  if (full) paid.value = Number.isSafeInteger(due) ? (due / 100).toFixed(2) : "";
  else if (state === "none")
    paid.value = "0.00"; // 未付必须记为零，不产生付款流水。
  else if (!partial) paid.value = ""; // 尚未选择不预设钱已经付了。
  for (const button of form.querySelectorAll("[data-purchase-payment]"))
    button.setAttribute("aria-pressed", String(button.dataset.purchasePayment === state)); // 一眼看出当前选项。
  const message = partial
    ? "实付须大于 0 且小于应付。"
    : full
      ? "实付等于本单应付。"
      : state === "none"
        ? "本单不登记付款。"
        : "先选择付款情况。";
  form.querySelector("#purchasePaidHint").textContent = message;
  paid.setCustomValidity(partial && !(Number(paid.value) > 0 && Number(paid.value) < due / 100) ? message : "");
  paintTestEntryCashDate(form, state); // 金额与日期联动，但不替用户选状态。
}

function testEntryCashDetails(form, buy, paid, total) {
  const state = form.elements[buy ? "payment_state" : "collection_state"].value; // 只接受表单已选择的状态。
  const sign = buy ? "付" : "收"; // 提示与业务动作一致。
  check(["none", "partial", "full"].includes(state), "请选择" + sign + "款情况（必选）");
  const p = cents(paid),
    t = cents(total); // 用整数分校验全额、部分、未付，避免分位误差。
  check(
    state === "none" ? p === 0 : state === "partial" ? p > 0 && p < t : p === t && p > 0,
    "请核对" + sign + "款金额与状态",
  );
  const occurredOn = p > 0 ? confirmedCashDate(form.elements.occurred_on.value).occurred_on : ""; // 无实付或实收不保存日期。
  return { cashState: state, occurredOn }; // 预览与正式确认沿用同一数据，不读取另一个日期。
}

function entry(buy, pending = null, workDraft = null) {
  const stagedPurchase = buy;
  const requireCash = requiredTestEntryCash();
  const groupedContact = !buy;
  const saleMatrix = !buy;
  const title = buy ? (stagedPurchase ? (pending ? "到货入库" : "订货") : purchaseEntryLabel()) : "销售开单";
  const essential = buy && !stagedPurchase ? btn("purchase.order", "订货", "supplier-order") : "";
  const shortcuts =
    mode === "demo"
      ? ""
      : btn(buy ? "purchase.suppliers" : "sale.customers", buy ? "供货商管理" : "客户管理", buy ? "suppliers" : "customers") +
        btn(buy ? "purchase.history" : "sale.history", "历史记录", buy ? "records-purchase" : "records-sale");
  root.innerHTML =
    (pending || workDraft
      ? head(title, essential + shortcuts, buy ? "purchase-entry-head" : "")
      : compactMainTitle(title, essential + shortcuts)) +
    (buy
      ? pending || workDraft
        ? purchaseEntryBack(pending) // 正在办这一张，列表先收起来，表单直接露在眼前
        : pendingPurchaseList() + (stagedPurchase ? supplierWorkDraftList(d) : "")
      : "") +
    '<form id="entry" class="panel' +
    (buy ? "" : " sale-entry") +
    '">' +
    (groupedContact ? saleEntryContact() : partyPicker(buy)) +
    '<div id="lines">' +
    (buy ? boxLine() : saleLine()) +
    "</div>" +
    (buy
      ? '<div class="actions">' + btn("purchase.addCarton", "＋ 添加整箱", "add-box") + btn("purchase.addPairs", "＋ 添加散双", "add") + "</div>"
      : btn(buy ? "purchase.addLine" : "sale.addLine", "＋ 添加一行", "add") + (groupedContact ? "" : deliveryFields())) +
    (buy
      ? ""
      : '<div class="sale-collection-label"><span class="sale-sku-label">收款情况<small data-collection-ask>请选一个</small></span><select name="collection_state" hidden aria-hidden="true"><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select><div class="sale-collection-buttons" role="group" aria-label="收款情况"><button data-use="sale.collectFull" type="button" data-collection-choice="full" aria-pressed="false">已收齐</button><button data-use="sale.collectPartial" type="button" data-collection-choice="partial" aria-pressed="false">只收一部分</button><button data-use="sale.collectNone" type="button" data-collection-choice="none" aria-pressed="false">还没收</button></div></div>') +
    (requireCash ? testEntryCashFields(buy) : "") +
    '<div class="fields' +
    (buy ? "" : " sale-payment") +
    '" style="margin-top:14px">' +
    (buy
      ? "<div>" +
        field(
          "paid",
          "实付",
          "number",
          'value="0" min="0" step=".01" inputmode="decimal" aria-describedby="purchasePaidHint" required',
        ) +
        '<small class="meta" id="purchasePaidHint"></small></div>'
      : "<div>" +
        field(
          "paid",
          "实收（元）",
          "number",
          'value="" min="0" step=".01" inputmode="decimal" readonly aria-describedby="paidHint"',
        ) +
        '<small class="meta" id="paidHint">先选择收款情况。</small></div>') +
    '<label>收付方式<select name="payMethod"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label><label>备注<input name="memo" maxlength="300"></label>' +
    (buy
      ? ""
      : '<label>配货备注（给库房看，别写价格）<input name="pickingNote" maxlength="200" autocomplete="off"></label>') +
    '</div><div class="entry-photo"><label class="entry-photo-label" for="entryCamera"><span class="entry-photo-button">拍照</span><input data-use="' + (buy ? "purchase.camera" : "sale.camera") + '" class="entry-photo-input" id="entryCamera" type="file" accept="image/*" capture="environment" aria-describedby="entryPhotoStatus"></label><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">相册选择</span><input data-use="' + (buy ? "purchase.album" : "sale.album") + '" class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button data-use="' + (buy ? "purchase.preview" : "sale.preview") + '" data-entry-preview style="width:100%;margin-top:10px">' +
    (buy ? "预览进货" : "预览开单") +
    "</button></form>";
  if (!buy && mode === "demo") root.dataset.saleDemoTheme = testSaleLook(root);
  const f = document.getElementById("entry"),
    lines = document.getElementById("lines");
  const photoInput = f.elements.image,
    photoStatus = f.querySelector("#entryPhotoStatus");
  const camera = f.querySelector("#entryCamera");
  camera.addEventListener("change", () => {
    if (!camera.files?.length) return;
    const taken = new DataTransfer();
    taken.items.add(camera.files[0]);
    photoInput.files = taken.files; // 拍的和选的走同一条路，后一张换掉前一张
    camera.value = "";
    photoInput.dispatchEvent(new Event("change", { bubbles: true }));
  });
  photoInput.addEventListener("change", () => {
    const selected = photoInput.files && photoInput.files[0];
    if (selected) {
      photoStatus.setAttribute("translate", "no");
      photoStatus.textContent = selected.name;
    } else {
      photoStatus.removeAttribute("translate");
      photoStatus.textContent = "未选照片（可不填）";
    }
  });
  let partialPaid = "",
    stockSnapshot = null,
    stockLots = [],
    stockSource = null,
    lastPriceData = null,
    lastPriceName = "",
    lastPrices = new Map();
  const paintPurchasePrices = buy ? wirePurchasePriceControls(f, lines) : null;
  if (buy) f.elements.party.addEventListener("change", () => paintPurchasePrices());
  if (!buy)
    f.addEventListener("click", (ev) => {
      const button = ev.target.closest("[data-sale-clear]");
      if (!button) return;
      const row = button.closest(".formline"),
        qty = row.querySelector("[name=qty]"),
        price = row.querySelector("[name=price]");
      if (
        (qty.value !== "" ||
          price.value !== "" ||
          qty.validity.badInput ||
          price.validity.badInput ||
          row._saleMatrix?.values.size) &&
        !appConfirm("清除本行筛选也会清空本行的双数和售价。继续吗？")
      )
        return;
      for (const name of ["sale_model", "sale_color", "sale_size", "supplier_id"])
        row.querySelector("[name=" + name + "]").value = "";
      for (const chip of row.querySelectorAll("[data-sale-category]"))
        chip.setAttribute("aria-pressed", String(chip.dataset.saleCategory === ""));
      qty.value = price.value = "";
      delete row.dataset.sameLinePrice;
      if (row._saleMatrix) {
        row._saleMatrix.values.clear();
        row._saleMatrix.overrides.clear();
      }
      draftTouched = true;
      filterSaleRow(row, calc, "clear");
      row.querySelector("[data-sku-picker]").focus({ preventScroll: true });
    });
  function draftStock() {
    if (buy) return;
    if (stockSnapshot !== d) {
      stockSnapshot = d;
      stockLots = lots(d);
      stockSource = lotSupplierLookup(d);
    }
    const stockRows = saleMatrix ? saleMatrixRows(lines, true) : lines.children;
    showDraftSaleStock(stockRows, stockLots, stockSource);
    if (saleMatrix) paintSaleMatrixCosts(lines, stockRows);
    const name = f.elements.party.value.trim(),
      id = f.saleCustomerSelection?.name === name ? f.saleCustomerSelection.id : undefined,
      identity = JSON.stringify([name, id]);
    if (lastPriceData !== d || lastPriceName !== identity) {
      lastPriceData = d;
      lastPriceName = identity;
      lastPrices = previousSalePrices(d, name, id);
    }
    paintPreviousSalePrices(lines.children, lastPrices);
  }
  buy || ((f.refreshDraftStock = draftStock), draftStock());
  const paidInput = f.elements.paid,
    collectionInput = buy ? null : f.elements.collection_state,
    paidHint = buy ? null : document.getElementById("paidHint");
  function paintCollection(rawTotal) {
    if (buy) return;
    const kind = collectionInput.value,
      total = money(rawTotal),
      partial = kind === "partial";
    for (const b of f.querySelectorAll("[data-collection-choice]"))
      b.setAttribute("aria-pressed", String(b.dataset.collectionChoice === kind));
    f.querySelector("[data-collection-ask]").hidden = !!kind;
    ((paidInput.readOnly = !partial),
      (paidInput.required = partial),
      (f.elements.payMethod.disabled = !(kind === "full" || partial)),
      kind === "full"
        ? (paidInput.value = total.toFixed(2))
        : kind === "none"
          ? (paidInput.value = "0.00")
          : partial || (paidInput.value = ""));
    const v = Number(paidInput.value),
      invalid = partial && (!paidInput.value || !(v > 0 && v < total)),
      explanation =
        kind === "full"
          ? "按本单合计实收。"
          : kind === "none"
            ? "本单不记收款。"
            : partial
              ? "填写实际收到的金额，须大于 0 且小于应收。"
              : "先选择收款情况。";
    ((paidHint.textContent = explanation), paidInput.setCustomValidity(invalid ? explanation : ""));
    if (requireCash) paintTestEntryCashDate(f, kind);
  }
  function paintPurchasePaid() {
    if (!buy || f.dataset.purchaseStage === "order") return; // 订货步骤不计算或预填实付。
    if (requireCash) {
      paintTestPurchasePayment(
        f,
        paidInput,
        [...lines.children].reduce((sum, row) => sum + purchaseProjectedLineCents(row), 0),
      );
      return;
    }
    const hint = f.querySelector("#purchasePaidHint"),
      auto = f.purchaseAutoPaid !== false;
    if (auto) {
      const due = [...lines.children].reduce((sum, row) => sum + purchaseProjectedLineCents(row), 0);
      paidInput.value = Number.isSafeInteger(due) ? (due / 100).toFixed(2) : "";
    }
    hint.textContent = interfaceLanguage.translate(
      auto ? "已按应付金额自动填好，未付款改为 0。" : "已手动填写实付，不再随金额自动变动。",
    );
  }
  function paintCartonRows(lines) {
    let first = 1,
      index = 0;
    for (const row of lines.children) {
      if (!row.hasAttribute("data-box-row")) continue;
      const count = Number(row.querySelector("[data-carton-boxes]").textContent) || 1,
        last = first + count - 1,
        range = first === last ? String(first) : first + "–" + last;
      row.dataset.cartonTone = String(index++ % 2);
      const labels = { zh: "第" + range + "箱", en: (count === 1 ? "Box " : "Boxes ") + range, ja: range + "箱目" };
      for (const item of row.querySelectorAll("[data-carton-range]")) {
        const next = labels[item.dataset.cartonRange];
        if (item.textContent !== next) item.textContent = next;
      }
      first = last + 1;
    }
  }
  const readSaleRow = (row) =>
    Object.fromEntries(
      ["variant_id", "supplier_id", "condition", "qty", "price"].map((name) => [
        name,
        row.querySelector("[name=" + name + "]")?.value ?? "",
      ]),
    );
  calc.existingSelection = (row, variantId) => {
    if (saleMatrix) return -1;
    const rows = [...lines.children],
      index = rows.indexOf(row),
      items = rows.map(readSaleRow);
    return index < 0 ? -1 : existingSaleSelection(items, index, { ...items[index], variant_id: variantId });
  };
  function calc() {
    if (buy) {
      paintCartonRows(lines);
      paintPurchasePrices();
    }
    let q = 0,
      a = 0,
      b = 0;
    const subtotals = new Map();
    for (const el of saleMatrix ? saleMatrixRows(lines, false) : lines.children) {
      const pick = el.boxChoice;
      let n = el.hasAttribute("data-box-row")
          ? pick
            ? boxQty(pick.counts) * pick.boxes
            : 0
          : Number(el.querySelector("[name=qty]").value) || 0,
        isBox = el.hasAttribute("data-box-row");
      q += n;
      if (buy) {
        a += purchaseDraftLineCents(el);
        if (isBox) {
          if (pick) b += pick.boxes;
          paintCartonCost(el);
        }
      } else {
        const value = n * (Number(el.querySelector("[name=price]").value) || 0),
          owner = el._saleMatrixOwner || el;
        a += value;
        subtotals.set(owner, (subtotals.get(owner) || 0) + value);
      }
    }
    if (!buy)
      for (const [i, row] of [...lines.children].entries()) {
        const number = row.querySelector("[data-sale-line-number]");
        if (number) number.textContent = i + 1;
        const out = row.querySelector("[data-sale-subtotal]");
        if (out) out.textContent = fmt(subtotals.get(row) || 0);
      }
    ((document.getElementById("total").textContent =
      "合计 " + (b ? b + " 箱 · " : "") + q + " 双 · " + fmt(buy ? a / 100 : a)),
      paintCollection(a),
      paintPurchasePaid(),
      draftStock());
  }
  (collectionInput &&
    ((collectionInput.onchange = () => {
      (collectionInput.value === "partial" && (paidInput.value = partialPaid), calc());
    }),
    paintCollection(0)),
    wirePartyPicker(f, buy),
    f.addEventListener("input", (ev) => {
      if (buy && ev.target === paidInput) f.purchaseAutoPaid = false;
      ev.target !== collectionInput &&
        (!buy && ev.target === paidInput && collectionInput.value === "partial" && (partialPaid = paidInput.value),
        calc());
    }),
    f.addEventListener("change", (ev) => {
      if (!buy && ev.target === f.elements.party) {
        calc();
        return;
      }
      if (buy && ev.target.name === "brandPick") {
        brandEditorChange(ev.target.closest("[data-brand-editor]"));
        return;
      }
      if (
        !buy &&
        (["supplier_id", "condition"].includes(ev.target.name) || ev.target.hasAttribute("data-sale-facet"))
      ) {
        if (ev.target.name === "sale_model") draftTouched = true;
        filterSaleRow(ev.target.closest(".formline"), calc, ev.target.name);
        return;
      }
      if (buy && ev.target.name === "category") {
        ev.target.dataset.manual = "1";
        return;
      }
      if (!buy && ["variant_id", "condition"].includes(ev.target.name)) {
        const row = ev.target.closest(".formline"),
          v = row.querySelector("[name=variant_id]").value,
          c = row.querySelector("[name=condition]").value,
          supplier = row.querySelector("[name=supplier_id]").value,
          source = supplier ? lotSupplierLookup(d) : null,
          matches = lots(d).filter(
            (l) =>
              l.variant_id === v &&
              l.condition === c &&
              l.available > 0 &&
              (!supplier || source(l.lot_id) === supplier),
          );
        (c === "折价" &&
          matches.length &&
          !row.dataset.sameLinePrice &&
          (row.querySelector("[name=price]").value = matches[0].resale_price || 0),
          delete row.dataset.sameLinePrice,
          calc());
      }
    }),
    buy ||
      f.addEventListener(
        "invalid",
        (ev) => {
          if (ev.target.name !== "variant_id") return;
          ev.preventDefault();
          const row = ev.target.closest(".formline"),
            trigger = row.querySelector("[data-sku-picker]");
          ((row.querySelector("[data-sku-required]").textContent = interfaceLanguage.translate(
            row.querySelector("[name=sale_model]").value ? "请选择颜色和尺码" : "先选择进货型号",
          )),
            (row.querySelector("[data-sku-required]").hidden = !1),
            trigger.setAttribute("aria-invalid", "true"),
            trigger.focus());
        },
        !0,
      ),
    f.addEventListener("click", (ev) => {
      const purchasePayment = ev.target.closest("[data-purchase-payment]");
      if (buy && requireCash && purchasePayment) {
        const state = purchasePayment.dataset.purchasePayment;
        if (f.elements.payment_state.value === state) return; // 再点一次已选的，不动已填的金额
        draftTouched = true;
        f.elements.payment_state.value = state;
        if (state === "partial") paidInput.value = "";
        calc();
        return;
      }
      const payment = ev.target.closest("[data-collection-choice]");
      if (!buy && payment) {
        draftTouched = true;
        collectionInput.value = payment.dataset.collectionChoice;
        collectionInput.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      const repeat = ev.target.closest("[data-sale-repeat]");
      if (!buy && repeat) {
        addSameSaleLine(repeat.closest(".formline"), calc);
        return;
      }
      const supplierChip = ev.target.closest("[data-sale-supplier-id]");
      if (!buy && supplierChip) {
        const row = supplierChip.closest(".formline"),
          select = row.querySelector("[name=supplier_id]"),
          id = supplierChip.dataset.saleSupplierId;
        if (supplierChip.disabled || select.value === id) return;
        select.value = id;
        if (select.value !== id) return;
        draftTouched = true;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        const next = [...row.querySelectorAll("[data-sale-supplier-id]")].find((x) => x.dataset.saleSupplierId === id);
        next?.focus({ preventScroll: true });
        return;
      }
      const intakeButton = ev.target.closest("[data-sale-intake]");
      if (!buy && intakeButton) {
        openSaleIntake(intakeButton);
        return;
      }
      const skuButton = ev.target.closest("[data-sku-picker]");
      if (!buy && skuButton) {
        (draftStock(), openSkuPicker(skuButton.closest(".formline")));
        return;
      }
      const chip = ev.target.closest("[data-sale-option]");
      if (!buy && chip) {
        const row = chip.closest(".formline"),
          name = chip.dataset.saleOption,
          value = chip.dataset.saleValue,
          input = row.querySelector("select[name=" + name + "]");
        if (chip.disabled || !input || input.value === value) return;
        input.value = value;
        if (input.value !== value) return;
        draftTouched = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        const next = [...row.querySelectorAll("[data-sale-option]")].find(
          (x) => x.dataset.saleOption === name && x.dataset.saleValue === value,
        );
        next?.focus({ preventScroll: true });
        return;
      }
      const tag = ev.target.closest("[data-sale-category]");
      if (!buy && tag) {
        if (tag.disabled) return;
        draftTouched = true;
        const row = tag.closest(".formline");
        (row.querySelectorAll("[data-sale-category]").forEach((b) => {
          (b.setAttribute("aria-pressed", String(b === tag)), b.classList.toggle("secondary", b !== tag));
        }),
          filterSaleRow(row, calc));
        return;
      }
      const a = ev.target.dataset.action;
      if (["add", "add-box", "remove"].includes(a)) draftTouched = true; // 增减明细也算改过
      if (a === "add-box") {
        lines.insertAdjacentHTML("beforeend", boxLine());
        wireCartonRow(lines.lastElementChild, calc);
        return;
      }
      if (a === "add") {
        const first = lines.firstElementChild;
        (buy &&
          lines.children.length === 1 &&
          first.hasAttribute("data-box-row") &&
          !first.boxChoice &&
          [...first.querySelectorAll("input")].every((el) => !el.value) &&
          first.remove(),
          lines.insertAdjacentHTML("beforeend", buy ? purchaseLine() : saleLine()),
          calc());
      }
      a === "remove" && (buy || lines.children.length > 1) && (ev.target.closest(".formline").remove(), calc());
    }),
    (f.onsubmit = async (ev) => {
      ev.preventDefault();
      const submit = ev.submitter;
      if (dlg.open || submit?.disabled) return;
      calc();
      if (saleMatrix && !validateSaleMatrix(lines, f)) return;
      if (!buy) {
        const duplicate = saleDuplicateLines(
          (saleMatrix ? saleMatrixRows(lines, false) : [...lines.children]).map(readSaleRow),
        )[0];
        if (duplicate) {
          const info = document.getElementById("entryStatus");
          info.hidden = false;
          info.textContent = saleDuplicateMessage(duplicate);
          lines.children[duplicate.first]?.querySelector("[name=qty]")?.focus();
          return;
        }
      }
      if (!buy && (!collectionInput.value || !paidInput.checkValidity())) {
        if (collectionInput.value) paidInput.reportValidity();
        else {
          const info = document.getElementById("entryStatus");
          info.hidden = false;
          info.textContent = "请选择收款情况（必选）";
          f.querySelector("[data-collection-choice]").focus();
        }
        return;
      }
      submit && (submit.disabled = !0);
      let linesData,
        groups = [],
        presets = [];
      try {
        linesData = (saleMatrix ? saleMatrixRows(lines, false) : [...lines.children]).map((r) => {
          const values = Object.fromEntries(
            [...r.querySelectorAll("input,select:not([data-sale-facet])")].map((i) => [
              i.hasAttribute("data-carton-color") ? "color" : i.name,
              i.value,
            ]),
          );
          return (
            buy && (values.brand = chosenBrand(r)),
            r.hasAttribute("data-box-row") && (values.box = r.boxChoice || null),
            values
          );
        });
      } catch (err) {
        ((document.getElementById("total").textContent = err.message), submit && (submit.disabled = !1));
        return;
      }
      if (buy)
        try {
          (check(linesData.length > 0, "请添加整箱或散双"),
            check(!linesData.some((l) => l.box === null), "请先选择每一行的箱型和箱数"));
          groups = linesData;
          const packed = expandPurchaseBoxes(linesData);
          ((linesData = packed.lines), (presets = packed.presets));
        } catch (err) {
          ((document.getElementById("total").textContent = err.message), submit && (submit.disabled = !1));
          return;
        }
      const party2 = f.elements.party.value,
        paid = stagedPurchase && f.dataset.purchaseStage === "order" ? "0" : f.elements.paid.value,
        memo = f.elements.memo.value,
        file = f.elements.image.files[0];
      const keyPay = f.elements.payMethod.value;
      let cashDetails = {};
      if (requireCash && !(stagedPurchase && f.dataset.purchaseStage === "order"))
        try {
          const total = linesData.reduce(
            (sum, line) => sum + Number(line.qty) * (buy ? Number(line.cost) : Number(line.price)),
            0,
          );
          cashDetails = testEntryCashDetails(f, buy, Number(paid), total);
        } catch (err) {
          const feedback = document.getElementById("entryStatus");
          feedback.hidden = false;
          feedback.textContent = err.message;
          if (submit?.isConnected) submit.disabled = false;
          return;
        }
      let chosenCustomer;
      if (!buy)
        try {
          chosenCustomer = resolveSaleCustomer(
            d,
            party2,
            f.saleCustomerSelection?.name === party2 ? f.saleCustomerSelection.id : undefined,
          );
        } catch (err) {
          const note = f.querySelector("#entryStatus");
          showMessage(note, err.message);
          if (submit?.isConnected) submit.disabled = false;
          return;
        }
      const draft = buy
        ? null
        : {
            customer: party2,
            customerId: chosenCustomer?.id,
            customerNew: !chosenCustomer,
            customerPhone: chosenCustomer ? "" : f.elements.customer_phone.value,
            paid,
            memo,
            pickingNote: f.elements.pickingNote.value,
            lines: linesData,
            collection: collectionInput.value,
            ...cashDetails,
            method: keyPay,
            delivery: {
              recipient: f.elements.recipient.value,
              phone: f.elements.phone.value,
              delivery_address: f.elements.delivery_address.value,
            },
            deliveryMethod: f.elements.delivery_method.value,
          };
      let photo = f.pendingPhoto || "";
      if (file)
        try {
          photo = await photoData(file);
        } catch (err) {
          (appAlert(err.message), submit && (submit.disabled = !1));
          return;
        }
      if (!f.isConnected) return;
      const info = document.getElementById("entryStatus"),
        report = (message) => {
          ((info.hidden = !1), (info.textContent = message));
        };
      if (syncPending) {
        report(buy ? "正在读取数据库，完成后自动保存…" : "正在读取最新库存，稍后显示预览…");
        try {
          await syncPending;
        } catch (e2) {}
        if (!f.isConnected) return;
      }
      if (!buy) {
        draftStock();
        const bad = [...lines.querySelectorAll("[name=qty]")].find(
          (input) => input.getAttribute("aria-invalid") === "true",
        );
        if (bad) {
          (report(bad.validationMessage || "本单数量超过可用库存，请修改"), submit && (submit.disabled = !1));
          return;
        }
      }
      if (!buy) {
        info.hidden = true;
        try {
          openSaleConfirm(f, draft, photo);
        } catch (err) {
          report(err.message);
        } finally {
          if (submit?.isConnected) submit.disabled = false;
        }
        return;
      }
      try {
        await openPurchaseConfirm(
          f,
          {
            supplier: party2,
            paid,
            autoPaid: f.purchaseAutoPaid !== false,
            memo,
            lines: linesData,
            presets,
            method: keyPay,
            ...cashDetails,
          },
          groups,
          photo,
        );
      } catch (err) {
        report(err.message);
      } finally {
        if (submit?.isConnected) submit.disabled = false;
      }
    }));
  if (buy) {
    if (pending) restorePendingPurchase(f, lines, pending, calc);
    else wireCartonRow(lines.firstElementChild, calc);
  }
  if (requireCash && buy && !pending) calc(); // 新进货先保持未选择，不自动填成已付款。
  if (stagedPurchase) {
    preparePurchaseStages(f, pending, calc);
    if (!pending) {
      if (workDraft) restoreSupplierWorkDraft(f, lines, workDraft, calc);
      const footer = f.querySelector("[data-entry-preview]");
      footer.insertAdjacentHTML(
        "beforebegin",
        '<button data-use="purchase.saveDraft" type="button" class="secondary" data-entry-work-save>保存草稿</button>',
      );
      const save = f.querySelector("[data-entry-work-save]"),
        status = f.querySelector("#entryStatus");
      save.onclick = async () => {
        if (save.disabled) return;
        save.disabled = true;
        const report = (message) => {
          showMessage(status, message);
        };
        try {
          if (await saveSupplierWorkForm(f, report)) report("草稿已保存。可在订货草稿中继续填写。");
        } finally {
          if (save.isConnected) save.disabled = false;
        }
      };
    }
  } // 测试入口明确区分订货和到货，正式版不改流程。
  if (!buy) {
    wireSaleSupplierHold(f);
    // 搜索结果仍更新原供应商控件，复用库存与型号刷新。
    bindSaleOtherSupplier(f);
    const historyButton = f.querySelector("[data-open-customer-history]");
    const historyCustomer = () => {
      const name = f.elements.party.value.trim();
      try {
        return name
          ? resolveSaleCustomer(
              d,
              name,
              f.saleCustomerSelection?.name === name ? f.saleCustomerSelection.id : undefined,
            )
          : null;
      } catch {
        return null;
      }
    };
    const refreshHistory = () => {
      historyButton.disabled = !historyCustomer();
    };
    f.elements.party.addEventListener("input", refreshHistory);
    f.elements.party.addEventListener("change", refreshHistory);
    historyButton.onclick = () => {
      const c = historyCustomer();
      if (c) openCustomerOrderHistory(c.name, { saleCustomerId: c.id });
    };
    filterSaleRow(lines.firstElementChild, calc, "initial");
  }
}

function purchaseWithExtras(data, draft, photo, excludedPendingId = null) {
  // Old historical callers without cashState retain date-unknown compatibility; callers with an explicit state cannot contradict the actual money.
  if (draft.cashState) {
    const paid = purchaseUnitCents(draft.paid),
      total = draft.lines.reduce((sum, line) => {
        const next = sum + qty(line.qty) * purchaseUnitCents(line.cost);
        check(Number.isSafeInteger(next), "金额超出范围。");
        return next;
      }, 0);
    check(paid <= total, "付款不能超过采购金额");
    check(
      ["none", "partial", "full"].includes(draft.cashState) &&
        (draft.cashState === "none"
          ? paid === 0
          : draft.cashState === "partial"
            ? paid > 0 && paid < total
            : paid === total && paid > 0),
      "请核对付款金额与状态",
    );
  }
  const actual = Number(draft.paid) > 0 && draft.cashState ? confirmedCashDate(draft.occurredOn) : null; // 在任何写入前核实实际日期。
  const id = purchase(data, draft, excludedPendingId);
  if (Number(draft.paid) > 0) {
    const cash = data.payments.find((p) => p.purchase_id === id);
    if (cash) {
      cash.method = draft.method || "未记录";
      if (actual) Object.assign(cash, actual);
    }
  }
  if (photo)
    add(data, "attachments", { business_type: "purchase", business_id: id, storage_path: "local-preview", photo });
  return id;
}
