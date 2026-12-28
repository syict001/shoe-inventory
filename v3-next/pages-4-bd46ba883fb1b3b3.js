"use strict";
// pages/purchase-corrections
function purchaseCorrectionHistory(p) {
  const history = p.note_corrections ?? [];
  return history.length
    ? '<details class="purchase-detail-more"><summary data-use="purchaseFix.history">备注更正记录 · ' +
        history.length +
        " 条</summary>" +
        history
          .slice()
          .reverse()
          .map(
            (r) =>
              "<p><small>" +
              e(dt(r.created_at)) +
              " · " +
              e(r.reason) +
              "</small><br>原备注：" +
              e(r.previous || "（无）") +
              "<br>新备注：" +
              e(r.next || "（无）") +
              "</p>",
          )
          .join("") +
        "</details>"
    : "";
}

function correctionDialog(title, body, save, kind, id, reasonLabel = "更正原因") {
  dlg.innerHTML =
    '<div class="row"><h2>' +
    e(title) +
    "</h2>" +
    btn("purchaseFix.close", "关闭", "close") +
    "</div><form>" +
    body +
    "<label>" +
    e(reasonLabel) +
    '<input name="reason" maxlength="120" required></label><button data-use="purchaseFix.submit" type="submit">确认保存</button><p class="meta" role="status"></p></form>';
  const form = dlg.querySelector("form"),
    submit = form.querySelector('[type="submit"]'),
    status = form.querySelector('[role="status"]');
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    showMessage(status, "正在保存…");
    try {
      if (
        (await act(
          () => save(form.elements),
          (msg) => {
            showMessage(status, msg);
          },
          () => {},
        )) &&
        form.isConnected &&
        dlg.open
      )
        showDetail(kind, id);
    } finally {
      submit.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function editPurchaseCorrection(id) {
  const p = get(d, "purchases", id);
  correctionDialog(
    "更正采购备注",
    '<p class="meta">只更正备注，不会改原采购单的供应商、件数、单价、付款或库存。</p><label>采购备注<textarea name="note" maxlength="300">' +
      e(p.notes ?? "") +
      "</textarea></label>",
    (f) => correctPurchaseNote(d, id, f.note.value, f.reason.value),
    "purchase",
    id,
  );
}

function openVoidPurchase(id) {
  if (saving) return;
  const p = get(d, "purchases", id),
    blocked = purchaseVoidBlock(d, id);
  if (blocked) {
    appAlert(blocked);
    return;
  }
  const lines = d.purchase_lines.filter((l) => l.purchase_id === id),
    pairs = lines.reduce((n, l) => n + l.qty, 0),
    total = lines.reduce((n, l) => n + l.qty * cents(l.unit_cost), 0);
  correctionDialog(
    "作废进货单",
    "<p>" +
      e(
        orderNumber(p) + " · " + get(d, "suppliers", p.supplier_id).name + " · " + pairs + " 双 · " + fmt(yuan(total)),
      ) +
      '</p><p class="notice">作废后，这批货从库存扣除，应付货款一起冲掉。原单保留，不能恢复。</p>',
    (f) => voidPurchase(d, id, f.reason.value),
    "purchase",
    id,
    "作废原因",
  );
}

function openStockAdjustment(id) {
  const supply = screen === "stock" ? stockQuery.supplier : "",
    source = lotSupplierLookup(d);
  const options = lots(d)
    .filter((m) => m.variant_id === id && (!supply || source(m.lot_id) === supply))
    .map((m) => {
      const purchaseLine = d.purchase_lines.find((l) => l.id === m.purchase_line_id),
        purchase = d.purchases.find((p) => p.id === purchaseLine?.purchase_id);
      const supplier = d.suppliers.find((s) => s.id === source(m.lot_id));
      const name = [
        purchase ? orderNumber(purchase) : "退货回库",
        purchaseLine?.box_no ? "第 " + purchaseLine.box_no + " 箱" : "",
        supplier?.name,
        dt(m.created_at),
        m.condition,
        fmt(m.unit_cost) + "/双",
        "可用 " + m.available + " 双",
        m.lot_id.slice(0, 8),
      ]
        .filter(Boolean)
        .join(" · ");
      return '<option value="' + e(m.lot_id) + '">' + e(name) + "</option>";
    })
    .join("");
  if (!options) {
    appAlert("没有可供调整的原批次，请先办理采购入库或退货入库。");
    return;
  }
  correctionDialog(
    "库存盘亏调整",
    '<p class="meta">登记盘点后发现的短少数量，沿用该批次成本，单独记流水。不修改原采购或销售，也不会扣减待发货锁定库存。</p><label>库存批次<select name="lot" required><option value="">请选择库存批次</option>' +
      options +
      '</select></label><label>调整数量（双）<input name="count" type="number" inputmode="numeric" min="1" max="1000000" step="1" required></label>',
    (f) => adjustStockLot(d, id, f.lot.value, f.count.value, f.reason.value, supply),
    "variant",
    id,
  );
}

// pages/purchase-form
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

// pages/records
function recordRows() {
  const purchaseLines = groupRows(d.purchase_lines, "purchase_id"),
    saleLines = groupRows(d.sale_lines, "sale_id"),
    returnLines = groupRows(d.return_lines, "return_id"),
    shipmentLines = groupRows(d.shipment_lines, "shipment_id");
  const purchaseRow = (p) => {
      const ls = purchaseLines(p.id);
      return {
        kind: "purchase",
        type: p.opening ? "期初" : "进货",
        id: p.id,
        docNo: orderNumber(p),
        date: p.created_at,
        title: get(d, "suppliers", p.supplier_id).name,
        status: p.voided_at ? "已作废" : p.opening ? "期初" : "已入库",
        memo: p.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: p.opening === "debt" ? p.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_cost, 0),
      };
    },
    saleRow = (s) => {
      const ls = saleLines(s.id);
      return {
        kind: "sale",
        type: s.opening ? "期初" : "销售",
        id: s.id,
        docNo: orderNumber(s),
        date: s.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: s.opening && s.status === "已取消" ? "已作废" : saleState(s),
        memo: s.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: s.opening ? s.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_price, 0),
      };
    },
    returnRow = (r) => {
      const ls = returnLines(r.id),
        s = get(d, "sales", r.sale_id);
      return {
        kind: "return",
        type: "退货",
        id: r.id,
        sourceNo: orderLookupText(s),
        date: r.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: returnState(r),
        memo: r.reason,
        lines: ls.map((l) => get(d, "sale_lines", get(d, "shipment_lines", l.shipment_line_id).sale_line_id)),
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: ls.reduce((n, l) => n + l.refund_amount, 0),
      };
    },
    shipmentRow = (sh) => {
      const s = get(d, "sales", sh.sale_id),
        sl = shipmentLines(sh.id),
        ls = sl.map((l) => get(d, "sale_lines", l.sale_line_id));
      return {
        kind: "shipment",
        type: "发货",
        id: sh.id,
        docNo: orderNumber(sh),
        sourceNo: orderLookupText(s),
        date: sh.shipped_at || sh.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: sh.status,
        memo: deliveryPlace(s),
        lines: ls,
        qty: sl.reduce((n, l) => n + l.qty, 0),
        amount: sl.reduce((n, l) => n + l.qty * get(d, "sale_lines", l.sale_line_id).unit_price, 0),
      };
    };
  return [
    ...d.purchases.map(purchaseRow),
    ...d.sales.map(saleRow),
    ...d.shipments.map(shipmentRow),
    ...d.returns.map(returnRow),
  ].map((x) => ({ ...x, products: [...new Set(x.lines.map((l) => label(d, get(d, "variants", l.variant_id))))] }));
}

function recordDateRange(mode2, day, month, from, to, now = new Date()) {
  const today = recordDateKey(now),
    t = beijingClock(now),
    y = t.getUTCFullYear(),
    m = t.getUTCMonth(),
    key = (year, month2, date) => new Date(Date.UTC(year, month2, date)).toISOString().slice(0, 10);
  if (mode2 === "today") return [today, today];
  if (mode2 === "yesterday") {
    const d2 = key(y, m, t.getUTCDate() - 1);
    return [d2, d2];
  }
  if (mode2 === "week") return [key(y, m, t.getUTCDate() - ((t.getUTCDay() + 6) % 7)), today];
  if (mode2 === "month") return [key(y, m, 1), key(y, m + 1, 0)];
  if (mode2 === "lastmonth") return [key(y, m - 1, 1), key(y, m, 0)];
  if (mode2 === "year") return [y + "-01-01", y + "-12-31"];
  if (mode2 === "day") return [day, day];
  if (mode2 === "pickmonth" && /^\d{4}-\d{2}$/.test(month)) {
    const [yy, mm] = month.split("-").map(Number);
    if (mm >= 1 && mm <= 12) return [month + "-01", key(yy, mm, 0)];
  }
  return mode2 === "custom" ? [from, to] : ["", ""];
}

// 每种业务会出现的状态。发货单在确认发货时才生成，所以只有「已发货」；待通知、待发货、已取消是销售单的状态
const RECORD_STATUSES = {
  purchase: ["已入库", "已作废", "期初"],
  sale: ["待通知库房", "待发货", "已发货", "已取消", "期初", "已作废"],
  shipment: ["已发货"],
  return: ["待收货审核", "已收货", "已拒绝", "已撤回"],
};

function recordStatusOptions(kind, rows) {
  const listed = kind === "all" ? Object.values(RECORD_STATUSES).flat() : RECORD_STATUSES[kind] || [];
  // 旧数据里若有没列出的状态，也要能选到
  return [...new Set([...listed, ...rows.filter((x) => kind === "all" || x.kind === kind).map((x) => x.status)])];
}

function records() {
  if (mode === "warehouse" || mode === "gate") return;
  root.innerHTML =
    compactMainTitle("业务记录") +
    '<div class="panel record-filters record-filters-compact"><label>业务类型<select id="recordType"><option value="all">全部</option><option value="purchase">采购</option><option value="sale">销售</option><option value="shipment">发货</option><option value="return">退货</option></select></label><label>状态<select id="recordStatus"><option value="all">全部</option></select></label><label title="北京时间">日期范围<select id="recordPeriod"><option value="all">全部日期</option><option value="today">今天</option><option value="yesterday">昨天</option><option value="week">本周</option><option value="month">本月</option><option value="lastmonth">上月</option><option value="year">本年</option><option value="day">指定日期</option><option value="pickmonth">指定月份</option><option value="custom">自定义范围</option></select></label><label style="grid-column:1/-1">搜索<input id="recordSearch" placeholder="型号、客户、供应商或单号"></label><div id="recordSupplierField" style="grid-column:1/-1" hidden><label>供货商<select id="recordSupplier">' +
    saleSupplierOptions() +
    '</select></label></div><div id="recordDates" style="grid-column:1/-1" hidden><div id="pickDay" hidden><label>日期<input type="date" id="recordDay"></label></div><div id="pickMonth" hidden><label>月份<input type="month" id="recordMonth"></label></div><div id="pickRange" class="fields" hidden><label>开始日期<input type="date" id="recordFrom"></label><label>结束日期<input type="date" id="recordTo"></label></div></div></div><div id="records"></div>';
  const f = document.getElementById("recordType"),
    search = document.getElementById("recordSearch"),
    status = document.getElementById("recordStatus"),
    supplier = document.getElementById("recordSupplier"),
    supplierField = document.getElementById("recordSupplierField"),
    matchesSupplier = shipmentSupplierMatcher(d),
    host = document.getElementById("records");
  f.value = filter;
  // 状态跟着业务类型变；原来选的状态在新类型里没有，就回到「全部」
  const fillStatuses = () => {
    const kept = status.value,
      names = recordStatusOptions(f.value, recordRows());
    status.innerHTML =
      '<option value="all">全部</option>' + names.map((s) => "<option>" + e(s) + "</option>").join("");
    status.value = names.includes(kept) ? kept : "all";
  };
  fillStatuses();
  let pageNo = 1;
  const limit = 15,
    period = document.getElementById("recordPeriod"),
    day = document.getElementById("recordDay"),
    month = document.getElementById("recordMonth"),
    from = document.getElementById("recordFrom"),
    to = document.getElementById("recordTo"),
    today = recordDateKey(new Date());
  ((day.value = today),
    (month.value = today.slice(0, 7)),
    (from.value = today.slice(0, 7) + "-01"),
    (to.value = today));
  const draw = () => {
      filter = f.value;
      supplierField.hidden = filter !== "shipment";
      const key = search.value.trim().toLowerCase(),
        [start, end] = recordDateRange(period.value, day.value, month.value, from.value, to.value);
      if (start && end && start > end) {
        host.innerHTML = '<div class="empty">开始日期不能晚于结束日期</div>';
        return;
      }
      const all = recordRows();
      const arr = businessListSorted(
          "records",
          all
            .filter((x) => {
              const k = recordDateKey(x.date);
              return (
                (!start || k >= start) &&
                (!end || k <= end) &&
                (filter === "all" || filter === x.kind) &&
                (status.value === "all" || x.status === status.value) &&
                (filter !== "shipment" || matchesSupplier(x.lines, supplier.value)) &&
                [x.title, x.memo, x.id, x.docNo || short(x.id), x.sourceNo, x.products.join(" "), x.status, x.type]
                  .join(" ")
                  .toLowerCase()
                  .includes(key)
              );
            })
            .sort((a, b) => b.date.localeCompare(a.date)),
          {
            date: (x) => x.date,
            party: (x) => x.title,
            qty: (x) => x.qty,
            amount: (x) => x.amount,
            status: (x) => x.status,
          },
        ),
        pages = Math.max(1, Math.ceil(arr.length / limit));
      pageNo = Math.min(pageNo, pages);
      const rows = arr
        .slice((pageNo - 1) * limit, pageNo * limit)
        .map(renderCompactRecordRow)
        .join("");
      host.innerHTML =
        '<div class="record-count record-count-compact"><span>共 ' +
        arr.length +
        ' 条记录</span><span class="record-date-sort">' +
        businessListHead("records", "date", "日期排序").replace(/^<th[^>]*>|<\/th>$/g, "") +
        "</span></div>" +
        (arr.length
          ? '<div class="record-list records-compact"><table><colgroup><col style="width:18%"><col style="width:29%"><col style="width:11%"><col style="width:20%"><col style="width:22%"></colgroup><thead aria-label="列表排序"><tr>' +
            businessListHead("records", "date", "类型/日期") +
            businessListHead("records", "party", "往来单位") +
            businessListHead("records", "qty", "双数") +
            businessListHead("records", "amount", "金额") +
            businessListHead("records", "status", "状态") +
            "</tr></thead><tbody>" +
            rows +
            "</tbody></table></div>"
          : '<div class="empty">暂无匹配记录</div>') +
        (pages > 1
          ? '<div class="row record-paging"><button data-use="records.prev" type="button" class="secondary" id="prevPage" ' +
            (pageNo === 1 ? "disabled" : "") +
            ">上一页</button><small>" +
            pageNo +
            " / " +
            pages +
            '</small><button data-use="records.next" type="button" class="secondary" id="nextPage" ' +
            (pageNo === pages ? "disabled" : "") +
            ">下一页</button></div>"
          : "");
      wireBusinessListSort(host, "records", () => {
        pageNo = 1;
        draw();
      });
      const prev = document.getElementById("prevPage"),
        next = document.getElementById("nextPage");
      (prev &&
        (prev.onclick = () => {
          (pageNo--, draw());
        }),
        next &&
          (next.onclick = () => {
            (pageNo++, draw());
          }));
    },
    reset = () => {
      ((pageNo = 1), draw());
    };
  ((f.onchange = () => {
    fillStatuses();
    reset();
  }),
    (search.oninput = reset),
    (supplier.onchange = reset),
    (status.onchange = reset),
    (period.onchange = () => {
      const mode2 = period.value;
      ((document.getElementById("recordDates").hidden = !["day", "pickmonth", "custom"].includes(mode2)),
        (document.getElementById("pickDay").hidden = mode2 !== "day"),
        (document.getElementById("pickMonth").hidden = mode2 !== "pickmonth"),
        (document.getElementById("pickRange").hidden = mode2 !== "custom"),
        reset());
    }));
  for (const input of [day, month, from, to]) input.onchange = reset;
  draw();
}

function renderCompactRecordRow(x) {
  const date = recordDateKey(x.date),
    t = beijingClock(x.date),
    time = Number.isFinite(+t) ? t.toISOString().slice(11, 16) : "",
    first = x.lines[0] ? get(d, "variants", x.lines[0].variant_id) : null,
    p = first ? get(d, "products", first.product_id) : null,
    spec = p ? [p.sku, first.color, first.size].filter(Boolean).join(" · ") : "",
    refundDue = x.kind === "return" && x.status === "已收货" && returnRefundInfo(d, x.id).canRecord; // 鞋收到了，钱还没退完
  return (
    '<tr data-doc="' +
    (x.type === "期初" ? "opening" : x.kind) +
    '"><td class="record-meta"><small title="' +
    e(date + " " + time + " 北京时间") +
    '">' +
    '<span class="record-doc-meta">' +
    '<b class="doc-type">' +
    e(x.type) +
    "</b> · " +
    e([date, time].filter(Boolean).join(" · ")) +
    '</span> <span class="record-doc-number">' +
    e(x.docNo || short(x.id)) +
    "</span>" +
    '</small></td><td class="record-party"><b>' +
    e(x.title) +
    '</b><small title="' +
    e(x.products.join("；")) +
    '">' +
    e(spec) +
    (x.products.length > 1 ? " · 共" + x.products.length + "个规格" : "") +
    '</small></td><td class="numeric record-qty">' +
    x.qty +
    ' 双</td><td class="numeric record-amount">' +
    (x.kind === "return" ? "<small>退款</small>" : "") +
    e(fmt(x.amount)) +
    '</td><td class="record-actions"><small class="record-status ' +
    (x.status.startsWith("待") || refundDue ? "record-pending" : "") +
    '">' +
    e(x.status) +
    (refundDue ? " · 待退款" : "") +
    "</small>" +
    btn("records.detail", "详情", "detail:" + x.kind + ":" + x.id).replace(
      ">详情</button>",
      '><span class="record-detail-chip">详情</span></button>',
    ) +
    "</td></tr>"
  );
}

// pages/returns
function pendingReturnActions(data, r) {
  if (r.status !== "待收货审核") return "";
  let draft;
  try {
    draft = pendingReturnDraft(data, r.id);
  } catch {
    return "";
  }
  return (
    (draft.lines.length === 1 ? btn("return.edit", "编辑", "return-edit:" + r.id) : "") +
    btn("return.withdraw", "撤回", "return-withdraw:" + r.id, "danger")
  );
}

function returnActionLabel(zh, en, ja) {
  return document.documentElement.lang.startsWith("en") ? en : document.documentElement.lang.startsWith("ja") ? ja : zh;
}

function returnDifferenceRows(r, fieldRow) {
  return returnDifferences(r)
    .map((x) => fieldRow("退货差额（不退的钱）", fmt(x.amount) + " · " + x.reason))
    .join("");
}

function returnDifferenceActions(r, f) {
  if (r.status !== "已收货") return "";
  return (
    btn("return.keep", f.canRecord ? "剩下的不退了" : "登记退货差额", "return-keep:" + r.id) +
    (returnDifferences(r).some((x) => !x.planned) ? btn("return.unkeep", "撤销退货差额", "return-unkeep:" + r.id, "danger") : "")
  );
}

function returnDifferenceDialog(id) {
  const f = returnRefundInfo(d, id);
  dlg.innerHTML =
    '<div class="row"><h2>退货差额</h2>' +
    btn("return.keepClose", "关闭", "close") +
    "</div><p>" +
    (f.canRecord
      ? "还有 " + fmt(f.due) + " 没退。商量好不退的部分记在这里，就不再显示待退。"
      : "鞋已经退回，但商量好客户仍要付一部分钱，记在这里，会算进客户欠款。") +
    '</p><p class="meta">这笔钱算店里收入，不算进毛利。</p><form id="returnDifference">' +
    field(
      "value",
      f.canRecord ? "不退多少（元）" : "客户仍要付多少（元）",
      "number",
      'inputmode="decimal" required step=".01" min=".01"' + (f.canRecord ? ' value="' + f.due + '"' : ""),
    ) +
    field("reason", "差额原因", "text", 'required maxlength="120"') +
    '<button data-use="return.keepSubmit" type="submit">保存</button><p class="notice" role="status" hidden></p></form>';
  const form = dlg.querySelector("form"),
    send = form.querySelector("button"),
    status = form.querySelector("[role=status]");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (send.disabled || saving) return;
    send.disabled = true;
    try {
      const ok = await act(
        () => addReturnDifference(d, id, form.elements.value.value, form.elements.reason.value),
        (m) => {
          showMessage(status, m);
        },
        () => {},
      );
      if (ok) showDetail("return", id);
    } finally {
      if (send.isConnected) send.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function returnPage() {
  if (mode === "warehouse" || mode === "gate") return;
  const records2 = d.returns
      .slice()
      .reverse()
      .map((r) => {
        const sale2 = get(d, "sales", r.sale_id),
          client = get(d, "customers", sale2.customer_id),
          f = returnRefundInfo(d, r.id),
          qty2 = d.return_lines.filter((l) => l.return_id === r.id).reduce((n, l) => n + l.qty, 0);
        return { r, sale: sale2, client, f, qty: qty2, pending: r.status === "待收货审核" || f.canRecord };
      }),
    awaiting = records2.filter((x) => x.pending),
    done = records2.filter((x) => !x.pending),
    filters = [
      ["pending", "待处理", awaiting],
      ["review", "待审核", records2.filter((x) => x.r.status === "待收货审核")],
      ["all", "全部", records2],
      ["done", "已结束", done],
    ],
    by = filters.find((x) => x[0] === returnView) || filters[0],
    size = 15,
    pages = Math.max(1, Math.ceil(by[2].length / size));
  returnPageNo = Math.min(returnPageNo, pages);
  const rows = businessListSorted("return-cards", by[2], {
    date: (x) => x.r.created_at,
    customer: (x) => x.client.name,
    qty: (x) => x.qty,
    due: (x) => x.f.due,
  })
    .slice((returnPageNo - 1) * size, returnPageNo * size)
    .map(({ r, sale: sale2, client, f, qty: qty2 }) => {
      const needsReceipt = r.status === "待收货审核",
        badge = needsReceipt ? "待收货审核" : f.canRecord ? f.status : returnState(r),
        detail = btn("return.detail", "详情", "detail:return:" + r.id),
        action = needsReceipt
          ? btn("return.approve", "确认收到鞋", "approve:" + r.id, "") +
            btn("return.reject", "拒绝", "reject:" + r.id, "danger") +
            pendingReturnActions(d, r)
          : f.canRecord
            ? btn("return.refund", "登记已退款", "refund:" + r.id, "") + btn("return.keepRest", "剩下的不退了", "return-keep:" + r.id)
            : "",
        desc = [
          "退货 " + short(r.id),
          "销售 " + orderNumber(sale2),
          qty2 + " 双",
          "登记 " + beijingDateKey(r.created_at),
          f.canRecord ? "尚未退 " + fmt(f.due) : !needsReceipt && r.status !== "已拒绝" ? f.status : "",
        ].filter(Boolean);
      return card(client.name, badge, desc, detail + action);
    })
    .join("");

  ((root.innerHTML =
    compactMainTitle("退货管理") +
    '<div class="return-list-tools">' +
    '<div class="actions return-tabs" role="group" aria-label="筛选退货">' +
    filters
      .map(
        ([key, label2, rows2]) =>
          '<button data-use="return.filter-' + key + '" type="button" data-return-filter="' +
          key +
          '" aria-pressed="' +
          (key === returnView) +
          '" class="' +
          (key === returnView ? "" : "secondary") +
          '">' +
          label2 +
          " · " +
          rows2.length +
          "</button>",
      )
      .join("") +
    "</div>" +
    (btn("return.new", "新增退货", "return-new", "return-create") + "</div>") +
    businessCardSortBar("return-cards", [
      ["date", "日期"],
      ["customer", "客户"],
      ["qty", "双数"],
      ["due", "待退款"],
    ]) +
    '<div id="returnList">' +
    (rows || '<div class="empty">' + (returnView === "pending" ? "没有待处理退货" : "暂无退货记录") + "</div>") +
    "</div>" +
    (pages > 1
      ? '<div class="row record-paging"><button data-use="return.prev" type="button" class="secondary" id="returnPrev" ' +
        (returnPageNo <= 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        returnPageNo +
        " / " +
        pages +
        '</small><button data-use="return.next" type="button" class="secondary" id="returnNext" ' +
        (returnPageNo >= pages ? "disabled" : "") +
        ">下一页</button></div>"
      : "")),
    root.querySelectorAll("[data-return-filter]").forEach(
      (b) =>
        (b.onclick = () => {
          var _a;
          ((returnView = b.dataset.returnFilter),
            (returnPageNo = 1),
            rememberScreen(),
            returnPage(),
            (_a = root.querySelector('[data-return-filter="' + returnView + '"]')) == null || _a.focus());
        }),
    ));
  wireBusinessListSort(root, "return-cards", () => {
    returnPageNo = 1;
    returnPage();
  });
  const prev = document.getElementById("returnPrev"),
    next = document.getElementById("returnNext");
  (prev &&
    (prev.onclick = () => {
      (returnPageNo--, returnPage());
    }),
    next &&
      (next.onclick = () => {
        (returnPageNo++, returnPage());
      }));
}

function newReturnDialog(editId) {
  let draft, line, expected;
  if (editId) {
    try {
      draft = pendingReturnDraft(d, editId);
      check(draft.lines.length === 1, "这张退货单包含多条明细，不能在此修改");
      line = draft.lines[0];
      expected = returnDraftToken(draft.r, line);
    } catch (err) {
      appAlert(err.message);
      return;
    }
  }
  const available = d.shipment_lines
      .filter((sl) => !line || sl.id === line.shipment_line_id)
      .map((sl) => ({ sl, remaining: sl.qty - returned(d, sl.id, editId) }))
      .filter((x) => x.remaining > 0),
    title =
      '<div class="row"><h2>' +
      (editId ? returnActionLabel("编辑退货", "Edit return", "返品を編集") : "新增退货") +
      "</h2>" +
      btn("return.formClose", "关闭", "close") +
      "</div>";
  if (!available.length) {
    ((dlg.innerHTML = title + '<p class="meta">没有可退的已发货商品。请先确认原销售单已发货。</p>'),
      dlg.open || dlg.showModal(),
      (dlg.scrollTop = 0));
    return;
  }
  const options = available
    .map(({ sl, remaining }) => {
      const l = get(d, "sale_lines", sl.sale_line_id),
        s = get(d, "sales", l.sale_id),
        c = get(d, "customers", s.customer_id);
      return (
        '<option value="' +
        e(sl.id) +
        '" data-return-max="' +
        remaining +
        '">' +
        e(orderNumber(s) + " · " + c.name + " · " + label(d, get(d, "variants", l.variant_id))) +
        " · 可退 " +
        remaining +
        " 双</option>"
      );
    })
    .join("");
  dlg.innerHTML =
    title +
    '<form id="returnForm"><label>原发货明细<select name="shipment_line_id" required><option value="">选原销售型号</option>' +
    options +
    '</select></label><div class="fields">' +
    field("quantity", "退货双数", "number", 'inputmode="numeric" min="1" step="1" required') +
    field("refund", "计划退款（元）", "number", 'inputmode="decimal" min="0" step=".01" value="0" required') +
    field("kept", "退货差额（商量好不退的钱，可不填）", "number", 'inputmode="decimal" min="0" step=".01"') +
    "<div data-kept-reason hidden>" +
    field("kept_reason", "差额原因", "text", 'maxlength="120"') +
    "</div>" +
    field("resale_price", "折价再售单价", "number", 'inputmode="decimal" min="0" step=".01" required') +
    field("reason", "退货原因", "text", 'required maxlength="120"') +
    '</div><div class="actions"><button data-use="return.save" type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';
  const f = dlg.querySelector("form"),
    save = f.querySelector('[type="submit"]'),
    close = dlg.querySelector('[data-action="close"]'),
    notice = f.querySelector("[data-return-save-status]"),
    item = f.elements.shipment_line_id,
    amount2 = f.elements.quantity;
  if (line) {
    item.value = line.shipment_line_id;
    item.disabled = true;
    amount2.value = line.qty;
    f.elements.refund.value = line.refund_amount;
    f.elements.resale_price.value = line.resale_price;
    f.elements.reason.value = draft.r.reason;
    const kept = returnDifferences(draft.r)[0];
    if (kept) {
      f.elements.kept.value = kept.amount;
      f.elements.kept_reason.value = kept.reason;
    }
  }
  // 应退多少按原单已收的钱自动算；改差额或改退款，另一个跟着变
  const expected0 = (fen) => {
      const n = Number(amount2.value);
      return item.value && Number.isInteger(n) && n > 0 ? expectedReturnRefund(d, item.value, n, fen, editId) : 0;
    },
    fenOf = (el) => (Number(el.value) > 0 ? Math.round(Number(el.value) * 100) : 0),
    showKeptReason = () => {
      f.querySelector("[data-kept-reason]").hidden = !fenOf(f.elements.kept);
      f.elements.kept_reason.required = fenOf(f.elements.kept) > 0;
    },
    fillRefund = () => {
      f.elements.refund.value = yuan(expected0(fenOf(f.elements.kept)));
      showKeptReason();
    };
  amount2.addEventListener("input", fillRefund);
  f.elements.kept.addEventListener("input", fillRefund);
  f.elements.refund.addEventListener("input", () => {
    const due = expected0(0);
    if (due > 0) f.elements.kept.value = due > fenOf(f.elements.refund) ? yuan(due - fenOf(f.elements.refund)) : "";
    showKeptReason();
  });
  showKeptReason();
  let chosenItem = item.value;
  item.onchange = () => {
    var _a;
    // 换了原发货明细，上一条填的双数、差额、折价和原因都不留；先填双数再选明细的不清
    if (chosenItem && chosenItem !== item.value)
      for (const k of ["quantity", "kept", "kept_reason", "resale_price", "reason"]) f.elements[k].value = "";
    chosenItem = item.value;
    const max = (_a = item.options[item.selectedIndex]) == null ? void 0 : _a.dataset.returnMax;
    max ? (amount2.max = max) : amount2.removeAttribute("max");
  };
  item.onchange();
  item.addEventListener("change", fillRefund);
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), save.disabled)) return;
    const values = {};
    for (const k of ["shipment_line_id", "quantity", "refund", "kept", "kept_reason", "resale_price", "reason"])
      values[k] = f.elements[k].value;
    const report = (message) => {
      showMessage(notice, message);
    };
    ((save.disabled = !0), (close.disabled = !0), report("正在保存到数据库…"));
    try {
      await act(
        () => (editId ? editPendingReturn(d, editId, values, expected) : requestReturn(d, values)),
        report,
        () => {
          if (!editId) {
            returnView = "pending";
            returnPageNo = 1;
          }
          dlg.close();
        },
      );
    } finally {
      ((save.disabled = !1), (close.disabled = !1));
    }
  }),
    dlg.open || dlg.showModal(),
    (dlg.scrollTop = 0));
}

// pages/sale-confirm
function sameSaleSelection(a, b) {
  return (
    !!a?.variant_id &&
    a.variant_id === b.variant_id &&
    (a.supplier_id || "") === (b.supplier_id || "") &&
    (a.condition || "正品") === (b.condition || "正品")
  );
}

function existingSaleSelection(lines, index, candidate) {
  return lines.findIndex((line, i) => i !== index && sameSaleSelection(candidate, line));
}

function saleDuplicateLines(lines) {
  return lines.flatMap((line, index) => {
    const first = lines.findIndex((earlier, i) => i < index && sameSaleSelection(line, earlier));
    return first < 0 ? [] : [{ first, index }];
  });
}

function saleDuplicateMessage({ first }) {
  return "这款鞋已在第 " + (first + 1) + " 行，同款同码只开一行。请回第 " + (first + 1) + " 行增加双数。";
}

function saleWithExtras(data, draft, photo) {
  const duplicate = saleDuplicateLines(draft.lines)[0];
  if (duplicate) throw Error(saleDuplicateMessage(duplicate));
  const actual = Number(draft.paid) > 0 && draft.cashState ? confirmedCashDate(draft.occurredOn) : null; // 在任何写入前核实实际日期。
  const id = sale(data, draft);
  if (Number(draft.paid) > 0) {
    const cash = data.payments.find((p) => p.sale_id === id);
    if (cash) {
      cash.method = draft.method || "未记录";
      if (actual) Object.assign(cash, actual);
    }
  }
  if (photo) add(data, "attachments", { business_type: "sale", business_id: id, storage_path: "local-preview", photo });
  return id;
}

function saleSupplierSignature(data, saleId) {
  const source = lotSupplierLookup(data),
    allocated = new Map();
  for (const l of data.sale_lines)
    if (l.sale_id === saleId) {
      const k = JSON.stringify([l.variant_id, l.condition || "正品", cents(l.unit_price), source(l.lot_id)]);
      allocated.set(k, (allocated.get(k) || 0) + l.qty);
    }
  return JSON.stringify([...allocated].sort(([a], [b]) => a.localeCompare(b)));
}

function openSaleConfirm(form, draft, photo, trial = null) {
  if (dlg.open || saving || !form.isConnected) return;
  if (!trial && hasSharedSaleTicketSettings()) {
    void launchSharedSaleTicketReview(form, draft, photo, openSaleConfirm);
    return;
  }
  const copy = appCloneData(d),
    sampleId = saleWithExtras(copy, draft, photo),
    supplierSignature = saleSupplierSignature(copy, sampleId);
  let trialPreview = null;
  if (trial) {
    const sample = get(copy, "sales", sampleId);
    trialPreview = trial.ticket.prepareSharedDemoTicket(trial.state, sample.receipt_snapshot);
    if (trialPreview) sample.receipt_snapshot = trialPreview.preview;
  }

  // 测试版按同一套纸单模板预览；确认、金额校验和附件通用，正式版保留原预览。
  const review = salesThermalDraftMarkup(copy, sampleId);
  const paidDateLabel = "填写的收款日期：";
  const missing = missingDelivery(get(copy, "sales", sampleId));
  dlg.innerHTML =
    '<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>' +
    btn("sale.confirmBack", "返回修改", "close") +
    '</div><p class="meta">请核对，确认后才会生成销售单。</p>' +
    (missing.length
      ? '<p class="sale-delivery-missing" role="status" data-delivery-missing><b>收货资料不完整</b><span>' +
        e(interfaceLanguage.translate("还缺：") + missing.map((x) => interfaceLanguage.translate(x)).join(interfaceLanguage.translate("、"))) +
        "</span><span>可以先开单，发货前请补齐。没有收货地址不能通知库房。</span></p>"
      : "") +
    (draft.occurredOn ? '<p class="meta">' + paidDateLabel + e(draft.occurredOn) + "</p>" : "") +
    review +
    (photo ? '<img class="sale-review-photo" alt="附件照片" src="' + e(photo) + '">' : "") +
    '<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button data-use="sale.confirm" type="button" data-sale-confirm-submit>确认开单</button></div></section>';
  const confirm = dlg.querySelector("[data-sale-confirm-submit]"),
    back = dlg.querySelector('[data-action="close"]'),
    note = dlg.querySelector("[data-sale-confirm-status]");
  const report = (msg) => {
    showMessage(note, msg);
  };
  let attemptedId;
  function closeAfterSave() {
    draftTouched = false;
    const waitBack = navState?.layer === "detail" && history.state?.shoeNav === navSession;
    if (waitBack) {
      let done = false;
      const proceed = () => {
        if (done) return;
        done = true;
        window.removeEventListener("popstate", proceed);
        if (screen === "sale" && form.isConnected) route("ship");
      };
      window.addEventListener("popstate", proceed, { once: true });
      setTimeout(proceed, 450);
      dlg.close();
    } else {
      dlg.close();
      route("ship");
    }
  }
  confirm.onclick = async () => {
    if (saving || confirm.disabled || !dlg.open || !form.isConnected) return;
    if (!attemptedId && !confirmZeroPrice(draft.lines, "price", "售价")) return;
    if (!attemptedId && Number(draft.paid) > 0 && !confirmEarlyCash(draft.occurredOn, fdate(new Date()))) return;
    confirm.disabled = back.disabled = true;
    report("正在保存到数据库…");
    if (syncPending)
      try {
        await syncPending;
      } catch (err) {}
    if (!confirm.isConnected || !dlg.open || !form.isConnected) return;
    try {
      const checked = trial ? appCloneData(readSharedSaleTicketSettings()) : null;
      if (!confirm.isConnected || !dlg.open || !form.isConnected || (trial && !ownerMode())) return;
      const ok =
        (attemptedId && d.sales.some((s) => s.id === attemptedId)) ||
        (await act(
          () => {
            const savedId = saleWithExtras(d, draft, photo);
            check(saleSupplierSignature(d, savedId) === supplierSignature, "供货来源已变化，请返回修改，再预览确认。");
            if (trial) {
              const order = get(d, "sales", savedId);
              order.receipt_snapshot = trial.ticket.confirmSharedDemoTicket(
                checked,
                trialPreview,
                order.receipt_snapshot,
              );
            }
            attemptedId = savedId;
          },
          report,
          () => {},
          false,
        ));
      if (ok && confirm.isConnected && dlg.open) {
        // 测试版可以在同一次保存确认后打开原单；正式版未配置时走原来的发货跳转。
        if (!showTestSaleAfterSave(attemptedId)) closeAfterSave();
      } else if (confirm.isConnected) {
        confirm.disabled = back.disabled = false;
      }
    } catch (err) {
      if (confirm.isConnected) {
        report(err.message);
        confirm.disabled = back.disabled = false;
      }
    }
  };
  dlg.showModal();
  dlg.scrollTop = 0;
}

// pages/sale-edit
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
