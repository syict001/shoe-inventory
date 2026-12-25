"use strict";

function stepPurchasePrice(raw, step) {
  if (![-1000, -100, 100, 1000].includes(step)) return null;
  try {
    const unit = raw === "" ? 0 : purchaseUnitCents(raw),
      next = Math.max(0, unit + step);
    return next > 1e11 ? null : String(next / 100);
  } catch {
    return null;
  }
}

function previousPurchasePrices(data, supplierName) {
  const supplier = data.suppliers.find((row) => row.name === String(supplierName ?? "").trim() && !row.inactive_at);
  if (!supplier) return new Map();
  const orders = new Map(
    data.purchases
      .filter((row) => row.supplier_id === supplier.id && !row.voided_at && !row.opening && row.status !== "已取消")
      .map((row) => [row.id, Date.parse(row.created_at)]),
  );
  const variants = new Map(data.variants.map((v) => [v.id, v.product_id])),
    models = new Map(data.products.map((p) => [p.id, p.sku]));
  const results = new Map();
  for (const line of data.purchase_lines) {
    const time = orders.get(line.purchase_id),
      sku = models.get(variants.get(line.variant_id));
    if (!Number.isFinite(time) || !sku) continue;
    const prior = results.get(sku);
    if (!prior || time > prior.time) results.set(sku, { time, values: new Set(), invalid: false });
    const result = results.get(sku);
    if (time !== result.time) continue;
    try {
      if (line.unit_cost == null || line.unit_cost === "") throw Error();
      result.values.add(purchaseUnitCents(line.unit_cost));
    } catch {
      result.invalid = true;
    }
  }
  // Only suggest a single unambiguous cost in the latest matching receipt(s); never guess across models.
  return new Map(
    [...results]
      .filter(([, value]) => !value.invalid && value.values.size === 1)
      .map(([sku, value]) => [sku, [...value.values][0]]),
  );
}

function centeredPairPriceField(name, title, attrs) {
  return (
    '<label class="pair-price-field"><span>' +
    e(title) +
    '</span><input name="' +
    e(name) +
    '" type="number" ' +
    attrs +
    "></label>"
  );
}

function pairPriceSteps(kind, fieldMarkup) {
  const action = (step, label, title) =>
    '<button data-use="purchase.priceStep" type="button" class="secondary" data-pair-price-step="' +
    step +
    '" aria-label="' +
    kind +
    title +
    '">' +
    label +
    "</button>";
  return (
    action(-1000, "−10", "减十元") +
    action(-100, "−1", "减一元") +
    fieldMarkup +
    action(100, "＋1", "加一元") +
    action(1000, "＋10", "加十元")
  );
}

function purchasePriceField(attrs) {
  return (
    '<div class="purchase-pair-price"><div class="purchase-pair-inline purchase-pair-captioned"><span class="purchase-pair-caption" aria-hidden="true">每双进价</span>' +
    pairPriceSteps("进价", centeredPairPriceField("cost", "每双进价", attrs)) +
    "</div>" +
    '<div class="purchase-pair-secondary"><button data-use="purchase.priceClear" type="button" class="secondary" data-pair-price-clear hidden>清空进价</button>' +
    '<button data-use="purchase.pricePrevious" type="button" class="secondary" data-pair-price-previous hidden><span>沿用上次</span> <span data-pair-price-value translate="no"></span></button></div></div>'
  );
}

function wirePurchasePriceControls(form, lines) {
  let lastData,
    lastSupplier,
    history = new Map();
  const refreshHistory = () => {
    const supplier = form.elements.party.value.trim();
    if (lastData !== d || lastSupplier !== supplier) {
      lastData = d;
      lastSupplier = supplier;
      history = previousPurchasePrices(d, supplier);
    }
    return history;
  };
  function paint() {
    const prices = refreshHistory();
    for (const row of lines.children) {
      const price = row.querySelector("[name=cost]"),
        sku = row.querySelector("[name=sku]"),
        clear = row.querySelector("[data-pair-price-clear]"),
        prior = row.querySelector("[data-pair-price-previous]");
      if (!price || !sku || !clear || !prior) continue;
      const cents = prices.get(sku.value.trim());
      clear.hidden = !price.value && !price.validity.badInput;
      prior.hidden = cents === undefined;
      const label = prior.querySelector("[data-pair-price-value]"),
        next = cents === undefined ? "" : fmt(cents / 100);
      if (label.textContent !== next) label.textContent = next;
    }
  }
  form.addEventListener("click", (event) => {
    const button = event.target.closest("[data-pair-price-step],[data-pair-price-clear],[data-pair-price-previous]");
    if (!button || saving || button.hidden) return;
    const row = button.closest(".formline"),
      price = row?.querySelector("[name=cost]");
    if (!price) return;
    let next;
    if (button.hasAttribute("data-pair-price-clear")) next = "";
    else if (button.hasAttribute("data-pair-price-previous")) {
      const amount = refreshHistory().get(row.querySelector("[name=sku]").value.trim());
      if (amount === undefined) return;
      next = String(amount / 100);
    } else {
      if (price.validity.badInput) return;
      next = stepPurchasePrice(price.value, Number(button.dataset.pairPriceStep));
      if (next === null) return;
    }
    const clear = button.hasAttribute("data-pair-price-clear");
    price.value = next;
    draftTouched = true;
    price.dispatchEvent(new Event("input", { bubbles: true })); // Same calculation/draft path as typing.
    if (clear) row.querySelector('[data-pair-price-step="1000"]')?.focus({ preventScroll: true });
  });
  return paint;
}

function purchaseLine() {
  return (
    '<div class="formline"><div class="row"><h3>进货明细</h3>' +
    btn("purchase.removeLine", "移除", "remove") +
    '</div><div class="fields">' +
    field("sku", "型号", "text", "required") +
    field("name", "鞋名", "text", "required") +
    field("color", "颜色", "text", "required") +
    shoeCategoryField("") +
    brandEditField() +
    '<div class="line-camera"><label class="entry-photo-label" for="entryCamera">拍照</label></div>' +
    field("size", "尺码", "text", "required") +
    field("qty", "双数", "number", 'inputmode="numeric" min="1" step="1" required') +
    purchasePriceField('inputmode="decimal" min="0" step=".01" required') +
    "</div></div>"
  );
}

async function openPurchaseConfirm(form, draft, groups, photo) {
  if (!["cloud", "demo", "preview", "local"].includes(mode) || dlg.open || saving || !form.isConnected) return;
  draft = {
    ...draft,
    arrival: form.elements.supplierArrival?.value,
    supplierNote: form.elements.supplierNote?.value,
    delivery:
      form.dataset.purchaseStage === "order"
        ? newSupplierOrderDelivery(d, form.elements.supplierReceivingChoice?.value)
        : undefined,
    workDraft: form.supplierWorkDraft,
  }; // 新订货抄一份店铺默认，到货时保留原收货资料。
  const base = form.pendingPurchase,
    id = base?.id || appRandomUUID(),
    copy = appCloneData(d),
    sampleId = purchaseWithExtras(
      copy,
      pendingPurchaseSupplier(
        copy,
        purchaseDrafts(copy).find((p) => p.id === id),
        draft,
        false,
      ),
      photo,
      id,
    );
  const ordering = form.dataset.purchaseStage === "order"; // 预览必须符合当前环节，不能借用入库收据样式。
  const direct = form.dataset.purchaseStage === "direct";
  check(
    ordering || base || (direct && directIntakeAllowed(d)),
    direct ? "店主已关闭直接入库，请先订货，再从待入库列表办理。" : "请从待入库列表选择已到货的订货单。",
  );
  const paper =
    ordering && (mode === "demo" || (ownerMode() && d.shops[0]?.test_paper_settings)) && !base
      ? await import("./fixed-paper-settings.js?v=order3")
      : null;
  const version = paper ? paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order").version : 0;
  const layout = paper ? { paper, version } : ordering ? { environment: "formal" } : null;
  const paper_snapshot = base?.paper_snapshot ?? supplierOrderPaperSnapshot(d, layout);
  const preview = ordering
    ? (
        await renderStampedSupplierOrderPaper(
          {
            supplier: draft.supplier,
            doc_no: "保存后生成",
            created_at: stamp(),
            arrival: draft.arrival,
            supplier_note: draft.supplierNote,
            delivery: draft.delivery,
            groups,
            paper_snapshot,
          },
          true,
        )
      )
        .map(
          (page, index) =>
            '<img data-order-paper-preview style="display:block;width:100%;height:auto;margin:6px 0" src="' +
            e(page.data) +
            '" alt="订货单第 ' +
            (index + 1) +
            ' 页">',
        )
        .join("")
    : purchaseDetail(sampleId, () => "", copy, true, purchaseDrafts(d).find((p) => p.id === id)?.doc_no); // 到货才展示进货收据与付款。
  if (!form.isConnected || dlg.open || saving) return; // 异步生成预览后仍是原来这张表单才显示。
  dlg.innerHTML =
    '<section class="sale-review"><div class="row sale-review-head"><h2>' +
    e(ordering ? "订货预览" : direct ? "直接入库预览" : "到货入库预览") +
    "</h2>" +
    btn("purchase.previewClose", "返回修改", "close") +
    '</div><p class="meta">' +
    e(
      ordering
        ? "生成订货单后转发给供货商。货到后再从待入库列表办理入库。"
        : "请核对实际到货和付款。确认后才记入库存和流水。",
    ) +
    "</p>" +
    (!ordering && draft.occurredOn ? '<p class="meta">实际付款日期：' + e(draft.occurredOn) + "</p>" : "") +
    preview +
    (!ordering && photo ? '<img class="sale-review-photo" alt="附件照片" src="' + e(photo) + '">' : "") +
    '<div class="sale-review-foot"><p class="meta" data-purchase-confirm-status role="status" aria-live="polite" hidden></p><div class="actions">' +
    (direct
      ? ""
      : '<button data-use="purchase.savePending" type="button" class="secondary" data-purchase-draft-submit>' +
        e(ordering ? "保存并生成订货单" : base ? "保存修改" : "保存待入库单") +
        "</button>") +
    (ordering ? "" : '<button data-use="purchase.confirm" type="button" data-purchase-confirm-submit>确认入库</button>') +
    "</div></div></section>";
  const buttons = [
      ...dlg.querySelectorAll("[data-purchase-draft-submit],[data-purchase-confirm-submit],[data-action=close]"),
    ],
    note = dlg.querySelector("[data-purchase-confirm-status]");
  const report = (msg) => {
    showMessage(note, msg);
  };
  function finish(intake) {
    draftTouched = false;
    filter = "purchase";
    const destination = intake ? "records" : "purchase";
    const showOrder = !intake && ordering; // 只有主动订货才自动弹出，不改变普通保存草稿和入库。
    const proceedAfterSave = () => {
      route(destination);
      if (showOrder) openSavedSupplierOrder(id);
    }; // 从已保存记录生成图片，不重复写账。
    const waitBack = navState?.layer === "detail" && history.state?.shoeNav === navSession;
    if (waitBack) {
      let done = false;
      const proceed = () => {
        if (done) return;
        done = true;
        window.removeEventListener("popstate", proceed);
        if (screen === "purchase" && form.isConnected) proceedAfterSave();
      };
      window.addEventListener("popstate", proceed, { once: true });
      setTimeout(proceed, 450);
      dlg.close();
    } else {
      dlg.close();
      proceedAfterSave();
    }
  }
  for (const button of buttons.filter(
    (x) => x.hasAttribute("data-purchase-draft-submit") || x.hasAttribute("data-purchase-confirm-submit"),
  ))
    button.onclick = async () => {
      if (saving || button.disabled || !dlg.open || !form.isConnected) return;
      const intake = button.hasAttribute("data-purchase-confirm-submit");
      if (!confirmZeroPrice(draft.lines, "cost", "进价")) return;
      if (intake && Number(draft.paid) > 0 && !confirmEarlyCash(draft.occurredOn, fdate(new Date()))) return;
      buttons.forEach((x) => (x.disabled = true));
      report("正在保存到数据库…");
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!button.isConnected || !dlg.open || !form.isConnected) return;
      try {
        const completed = intake
          ? d.purchases.some((p) => p.pending_purchase_id === id)
          : !base && purchaseDrafts(d).some((p) => p.id === id);
        const ok =
          completed ||
          (await act(
            () => savePendingPurchase(d, base, id, draft, groups, photo, intake, layout),
            report,
            () => {},
            false,
          ));
        if (ok && button.isConnected && dlg.open) finish(intake);
      } catch (err) {
        if (button.isConnected) report(err.message);
      } finally {
        if (button.isConnected) buttons.forEach((x) => (x.disabled = false));
      }
    };
  dlg.showModal();
  dlg.scrollTop = 0;
}
