"use strict";
// pages/details
// 进货单带的原订货资料。只显示当时存下的，没有就写未记录，不拿现在的地址补。
function purchaseOrderFields(p, preview) {
  if (preview || p.opening) return "";
  const row = (name, value) => "<div><dt>" + name + "</dt><dd>" + value + "</dd></div>";
  if (p.direct_intake) return row("来源", "直接入库，没有订货单");
  const from = p.supplier_delivery || {};
  return (
    row("订货单号", e(p.pending_doc_no || "未记录")) +
    row("收货人", e(from.recipient || "未记录")) +
    row("电话", phoneDialDisplay(from.phone) || "未记录") +
    row("收货地址", e(from.address || "未记录"))
  );
}

function purchaseDetail(id, flow, data = d, preview = false, previewNumber = "", readOnly = false) {
  const p = get(data, "purchases", id),
    supplier = get(data, "suppliers", p.supplier_id),
    items2 = data.purchase_lines.filter((l) => l.purchase_id === id),
    groups = new Map(),
    productNames = new Map();
  let pairs = 0,
    total = 0;
  for (const l of items2) {
    const price = cents(l.unit_cost),
      key = JSON.stringify([l.variant_id, price]);
    (groups.has(key) || groups.set(key, { variant: l.variant_id, price, qty: 0 }),
      (groups.get(key).qty += l.qty),
      (pairs += l.qty),
      (total += l.qty * price));
  }
  const rows = [...groups.values()]
      .map((l) => {
        const v = get(data, "variants", l.variant),
          model = get(data, "products", v.product_id);
        return (
          model.name && productNames.set(model.id, [model.sku, model.name]),
          '<tr><th scope="row"><strong>' +
            e(model.sku) +
            '</strong><span class="purchase-detail-spec"> ' +
            e(v.color + "/" + v.size) +
            "</span></th><td>" +
            e(l.qty) +
            "</td><td>" +
            e(fmt(yuan(l.price))) +
            "</td><td>" +
            e(fmt(yuan(l.qty * l.price))) +
            "</td></tr>"
        );
      })
      .join(""),
    boxed = boxBalances(data, id),
    date = beijingDateKey(p.created_at),
    clock = beijingClock(p.created_at),
    entered = date ? date + " " + clock.toISOString().slice(11, 16) : "日期未记录",
    slip = receiptData(data, "purchase", id);
  return (
    '<section class="purchase-detail"><dl class="purchase-detail-meta"><div><dt>进货单号</dt><dd>' +
    e(preview ? previewNumber || "未生成" : orderNumber(p)) +
    "</dd></div><div><dt>供应商</dt><dd>" +
    e(supplier.name) +
    "</dd></div><div><dt>入库时间（北京时间）</dt><dd>" +
    e(preview ? "确认后入库" : entered) +
    "</dd></div>" +
    (p.voided_at
      ? "<div><dt>状态</dt><dd>已作废 · " +
        e(dt(p.voided_at)) +
        "</dd></div><div><dt>作废原因</dt><dd>" +
        e(p.void_reason) +
        "</dd></div>"
      : "") +
    purchaseOrderFields(p, preview) +
    (p.notes ? "<div><dt>备注</dt><dd>" + e(p.notes) + "</dd></div>" : "") +
    '</dl><div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="入库商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="入库商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>' +
    rows +
    '</tbody></table></div><div class="purchase-detail-total"><div><span>合计 <b>' +
    e(pairs) +
    " 双</b></span><strong>" +
    e(fmt(yuan(total))) +
    "</strong></div>" +
    (preview || p.voided_at ? "" : receiptStamp(RECEIPT_SHOP_NAME, slip.date, slip.stamp)) +
    "</div>" +
    (boxed.length
      ? '<details class="purchase-detail-more"><summary>整箱明细 · ' +
        boxed.length +
        " 箱</summary>" +
        boxed
          .map((b) =>
            preview
              ? '<p class="meta">' +
                e(b.no + " 箱 · " + b.title + " · " + b.sizes.map((s) => s.size + "码×" + s.physical).join(" · ")) +
                "</p>"
              : boxCard(b),
          )
          .join("") +
        "</details>"
      : "") +
    (preview
      ? '<dl class="purchase-detail-meta"><div><dt>本次付款</dt><dd>' +
        e(fmt(data.payments.filter((x) => x.purchase_id === id).reduce((n, x) => n + Number(x.amount), 0))) +
        "</dd></div></dl>"
      : "") +
    (productNames.size
      ? '<details class="purchase-detail-more"><summary>商品名称</summary>' +
        [...productNames.values()].map(([sku, name]) => "<p><b>" + e(sku) + "</b> " + e(name) + "</p>").join("") +
        "</details>"
      : "") +
    (preview
      ? ""
      : purchaseCorrectionHistory(p) +
        (readOnly
          ? ""
          : '<div class="actions">' +
            btn("付款记录", "supplier-payments:" + id) +
            btn("更正采购备注", "edit-purchase-note:" + id) +
            (p.voided_at ? "" : btn("作废进货单", "void-purchase:" + id, "danger")) +
            "</div>")) +
    "</section>"
  );
}

function saleDetail(id, fieldRow, link, data = d, preview = false) {
  const sale2 = get(data, "sales", id),
    customer = get(data, "customers", sale2.customer_id),
    items2 = data.sale_lines.filter((l) => l.sale_id === id),
    groups = new Map(),
    productNames = new Map(),
    source = lotSupplierLookup(data),
    supplierNames = new Map(data.suppliers.map((x) => [x.id, x.name]));
  let pairs = 0,
    total = 0;
  for (const l of items2) {
    const price = cents(l.unit_price),
      supplierId = source(l.lot_id),
      key = JSON.stringify([l.variant_id, price, l.condition, supplierId]);
    (groups.has(key) || groups.set(key, { variant: l.variant_id, price, condition: l.condition, supplierId, qty: 0 }),
      (groups.get(key).qty += l.qty),
      (pairs += l.qty),
      (total += l.qty * price));
  }
  const rows = [...groups.values()]
    .map((l) => {
      const v = get(data, "variants", l.variant),
        model = get(data, "products", v.product_id);
      return (
        model.name && productNames.set(model.id, [model.sku, model.name]),
        '<tr><th scope="row"><strong>' +
          e(model.sku) +
          '</strong><span class="purchase-detail-spec"> ' +
          e(v.color + "/" + v.size + (l.condition === "折价" ? " 折价" : "")) +
          '</span><small class="purchase-detail-spec"> · 供货商：' +
          e(supplierNames.get(l.supplierId) || "未记录") +
          "</small></th><td>" +
          e(l.qty) +
          "</td><td>" +
          e(fmt(yuan(l.price))) +
          "</td><td>" +
          e(fmt(yuan(l.qty * l.price))) +
          "</td></tr>"
      );
    })
    .join("");
  const tableHtml =
    '<div class="purchase-detail-scroll" tabindex="0" role="region" aria-label="销售商品表，较长内容可横向滑动"><table class="purchase-detail-table" aria-label="销售商品"><thead><tr><th scope="col">型号</th><th scope="col">数量</th><th scope="col">单价</th><th scope="col">金额</th></tr></thead><tbody>' +
    rows +
    "</tbody></table></div>";
  if (preview) {
    const paid = sumC(
      data.payments.filter((x) => x.sale_id === id && x.direction === "收入" && !x.voided_at),
      (x) => cents(x.amount),
    );
    const payment = data.payments.find((x) => x.sale_id === id && x.direction === "收入" && !x.voided_at);
    return (
      '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>客户</dt><dd>' +
      e(customer.name) +
      "</dd></div><div><dt>状态</dt><dd>未开单</dd></div></dl>" +
      tableHtml +
      '<div class="purchase-detail-total"><div><span>开单合计 <b>' +
      e(pairs) +
      " 双</b></span><strong>" +
      e(fmt(yuan(total))) +
      '</strong></div></div><dl class="sale-review-fields">' +
      fieldRow("实收", fmt(yuan(paid))) +
      fieldRow("未收", fmt(yuan(total - paid))) +
      (payment ? fieldRow("收款方式", payment.method) : "") +
      fieldRow("收货人", sale2.recipient) +
      "<div><dt>电话</dt><dd>" +
      (phoneDialDisplay(sale2.phone) || "未填写") +
      "</dd></div>" +
      fieldRow("收货地址", sale2.delivery_address) +
      (sale2.notes ? fieldRow("备注", sale2.notes) : "") +
      (sale2.picking_note ? fieldRow("配货备注", sale2.picking_note) : "") +
      "</dl></section>"
    );
  }
  const slip = receiptData(data, "sale", id),
    folded = (title, body) =>
      '<details class="purchase-detail-more"><summary>' + e(title) + "</summary>" + body + "</details>",
    delivery =
      fieldRow("收货人", sale2.recipient || "未填写") +
      '<div class="detail-field"><span>电话</span><b>' +
      (phoneDialDisplay(sale2.phone) || "未填写") +
      "</b></div>" +
      fieldRow("地址", sale2.delivery_address || "未填写") +
      (sale2.notes ? fieldRow("备注", sale2.notes) : "") +
      (sale2.picking_note ? fieldRow("配货备注", sale2.picking_note) : "");
  return (
    '<section class="purchase-detail compact-sale-detail"><dl class="purchase-detail-meta"><div><dt>销售单号</dt><dd>' +
    e(orderNumber(sale2)) +
    "</dd></div><div><dt>客户</dt><dd>" +
    e(customer.name) +
    "</dd></div><div><dt>状态</dt><dd>" +
    e(saleState(sale2)) +
    "</dd></div></dl>" +
    tableHtml +
    '<div class="purchase-detail-total"><div><span>开单合计 <b>' +
    e(pairs) +
    " 双</b></span><strong>" +
    e(fmt(yuan(total))) +
    "</strong></div>" +
    (sale2.status === "已取消"
      ? '<strong class="finance-alert">已取消 · 单据无效</strong>'
      : receiptStamp(RECEIPT_SHOP_NAME, slip.date, slip.stamp)) +
    "</div>" +
    folded("收货资料及备注", delivery) +
    "" +
    "</section>"
  );
}

function shipmentNumberField(sh) {
  return (
    '<div class="detail-field shipment-number-field"><span>发货单号</span><div class="shipment-number-copy"><b>' +
    e(orderNumber(sh)) +
    '</b><button type="button" class="secondary" data-action="shipment-no-copy:' +
    e(sh.id) +
    '" aria-label="复制发货单号">复制</button></div></div><input class="shipment-copy-fallback" aria-label="发货单号" type="text" readonly hidden><p id="shipmentCopyStatus" class="meta" role="status" aria-live="polite" hidden></p>'
  );
}

async function copyShipmentNumber(id, button) {
  var _a;
  const number = orderNumber(get(d, "shipments", id)),
    status = dlg.querySelector("#shipmentCopyStatus"),
    fallback = dlg.querySelector(".shipment-copy-fallback");
  if (!status || !fallback || button.disabled) return;
  const report = (message) => {
    ((status.hidden = !1), (status.textContent = message));
  };
  button.disabled = !0;
  try {
    if (typeof ((_a = navigator.clipboard) == null ? void 0 : _a.writeText) != "function")
      throw Error("clipboard unavailable");
    (await navigator.clipboard.writeText(number),
      fallback.isConnected && (fallback.hidden = !0),
      report("发货单号已复制"));
  } catch (e2) {
    if (!fallback.isConnected) return;
    ((fallback.value = number), (fallback.hidden = !1), fallback.focus({ preventScroll: !0 }), fallback.select());
    let copied = !1;
    try {
      copied = typeof document.execCommand == "function" && document.execCommand("copy");
    } catch (e3) {}
    copied
      ? ((fallback.hidden = !0), button.focus({ preventScroll: !0 }), report("发货单号已复制"))
      : report("已选中单号，请用手机的复制菜单。");
  } finally {
    button.disabled = !1;
  }
}

function relatedDocumentRows(kind, id) {
  if (mode === "warehouse" || mode === "gate") return [];
  const refs = new Map(),
    add = (type, row, label) => {
      if (row?.id && !(type === kind && row.id === id))
        refs.set(type + ":" + row.id, { type, id: row.id, label, number: orderNumber(row) });
    };
  const find = (table, ref) => d[table].find((row) => row.id === ref);
  const saleId =
    kind === "sale"
      ? id
      : kind === "shipment"
        ? find("shipments", id)?.sale_id
        : kind === "return"
          ? find("returns", id)?.sale_id
          : null;
  const purchases = new Map(d.purchase_lines.map((l) => [l.id, l.purchase_id]));
  const returns = new Map(d.return_lines.map((l) => [l.id, l.return_id]));
  const origins = new Map(d.inventory_movements.filter((m) => m.qty_delta > 0).map((m) => [m.lot_id, m]));
  if (saleId) {
    add("sale", find("sales", saleId), "原销售单");
    for (const row of d.shipments) if (row.sale_id === saleId) add("shipment", row, "发货单");
    for (const row of d.returns) if (row.sale_id === saleId) add("return", row, "退货单");
    for (const l of d.sale_lines)
      if (l.sale_id === saleId) {
        const origin = origins.get(l.lot_id);
        add("purchase", find("purchases", purchases.get(origin?.purchase_line_id)), "原采购单");
        add("return", find("returns", returns.get(origin?.return_line_id)), "退货来源");
      }
  }
  if (kind === "purchase" || kind === "return") {
    const originalId = kind === "return" ? saleId : null;
    const suppliedLots = kind === "purchase" ? purchases : returns;
    for (const saleLine of d.sale_lines) {
      const origin = origins.get(saleLine.lot_id);
      const sourceLine = kind === "purchase" ? origin?.purchase_line_id : origin?.return_line_id;
      if (suppliedLots.get(sourceLine) !== id || saleLine.sale_id === originalId) continue;
      add("sale", find("sales", saleLine.sale_id), kind === "return" ? "再次销售单" : "关联销售单");
      for (const row of d.shipments) if (row.sale_id === saleLine.sale_id) add("shipment", row, "发货单");
      for (const row of d.returns) if (row.sale_id === saleLine.sale_id) add("return", row, "退货单");
    }
  }
  return [...refs.values()];
}

function relatedDocumentAction(kind, id) {
  return mode !== "warehouse" && mode !== "gate" && ["purchase", "sale", "shipment", "return"].includes(kind)
    ? btn("关联单据", "related-docs:" + kind + ":" + id)
    : "";
}

function showRecordOverview(kind, id) {
  if (mode === "warehouse" || mode === "gate" || saving) return;
  const x = recordRows().find((r) => r.kind === kind && r.id === id);
  if (!x) return;
  dlg.innerHTML =
    '<section data-record-overview="' +
    e(kind + ":" + id) +
    '"><div class="row" data-view-only><h2>业务详情</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    e([x.title, x.status, x.docNo || short(id), x.sourceNo, ...x.products].filter(Boolean).join(" · ")) +
    '</p><div class="actions">' +
    btn(kind === "sale" ? "查看原单" : "详情", "detail:" + kind + ":" + id) +
    relatedDocumentAction(kind, id) +
    (kind === "sale" ? sellerSaleRowActions(get(d, "sales", id), { showOriginal: false }) : "") +
    "</div></section>";
  if (!dlg.open) {
    rememberScreen();
    dlg.showModal();
  }
  dlg.scrollTop = 0;
}

function showRelatedDocumentRows(kind, id) {
  if (
    mode === "warehouse" ||
    mode === "gate" ||
    !["purchase", "sale", "shipment", "return"].includes(kind) ||
    saving ||
    (dlg.open && dlg.firstElementChild?.dataset.recordOverview !== kind + ":" + id)
  )
    return; // 不向库房入口返回关联资料。
  const rows = relatedDocumentRows(kind, id);
  const lotIds = new Set(
    kind === "purchase"
      ? d.purchase_lines.filter((l) => l.purchase_id === id).map((l) => l.id)
      : kind === "return"
        ? d.return_lines.filter((l) => l.return_id === id).map((l) => l.id)
        : [],
  );
  const moves = d.inventory_movements
    .filter((m) => lotIds.has(m.lot_id))
    .slice()
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const timeline = moves.length
    ? "<h3>库存流水</h3>" +
      moves
        .map((m) => {
          const v = d.variants.find((row) => row.id === m.variant_id),
            lot = kind === "purchase" ? d.purchase_lines.find((l) => l.id === m.lot_id) : null;
          return (
            '<div class="record"><p>' +
            e(
              [
                m.qty_delta > 0 ? "入库" : "出库",
                Math.abs(m.qty_delta) + " 双",
                m.condition,
                v ? label(d, v) : "",
                lot?.box_no ? "第 " + lot.box_no + " 箱" : "",
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</p><small>" +
            e(dt(m.created_at)) +
            "</small></div>"
          );
        })
        .join("")
    : "";
  const photos = attachmentPhotos(d, kind, id);
  const attachments = photos.length
    ? "<h3>附件照片</h3>" + photos.map((a) => attachmentPhotoTag(a, "photo")).join("")
    : "";
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>关联单据</h2>' +
    btn("关闭", "close") +
    '</div><div class="record-list">' +
    (rows.length
      ? rows
          .map(
            (r) =>
              '<div class="record">' + btn(r.label + " · " + r.number, "receipt:" + r.type + ":" + r.id) + "</div>",
          )
          .join("")
      : '<p class="meta">暂无关联单据</p>') +
    timeline +
    attachments +
    "</div>";
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function sellerSaleRowActions(order, { showOriginal = true } = {}) {
  if (!["cloud", "local", "demo", "preview"].includes(mode)) return "";
  const canEdit = canEditPendingSale(d, order);
  const canCancel = order.status === "待发货" && !d.shipments.some((row) => row.sale_id === order.id);
  return (
    (showOriginal && salesThermalOrder("sale", order.id) ? btn("查看原单", "receipt:sale:" + order.id) : "") +
    (canEdit ? btn("编辑订单", "edit-sale:" + order.id) : "") +
    (canCancel ? btn("取消订单", "cancel-sale:" + order.id, "danger") : "")
  );
}

function showTapSaleTicket(id) {
  if (!["cloud", "local", "demo", "preview"].includes(mode) || saving) return;
  const order = salesThermalOrder("sale", id),
    row = d.sales.find((s) => s.id === id);
  if (!row) return;
  const historyList = dlg.querySelector("[data-sale-history-list]"),
    historySearch = dlg.querySelector("[data-sale-history-search]"),
    historyButtons = historyList ? [...historyList.querySelectorAll("[data-customer-tx-sale]")] : [],
    previousHistory =
      dlg.open && historySearch && historyButtons.some((b) => b.dataset.customerTxSale === id)
        ? {
            customerId: row.customer_id,
            restore: true,
            query: historySearch.value,
            cap: historyButtons.length,
            scroll: dlg.scrollTop,
          }
        : null;
  const paper = order
    ? salesThermalMarkup(d, order, mode === "demo")
    : '<p class="meta">' +
      e(orderNumber(row) + " · " + (row.status === "已取消" ? "已取消，单据无效" : "此单暂无可查看的小票")) +
      "</p>";
  const tools = order
    ? '<div class="row receipt-controls" data-tap-sale-command>' + btn("打印 / 存 PDF", "receipt-print", "") + "</div>"
    : "";
  dlg.innerHTML =
    '<div data-tap-sale-ticket tabindex="0" role="document" aria-label="销售单；轻点关闭，亦可按 Escape">' +
    tools +
    paper +
    "</div>";
  if (previousHistory)
    dlg.firstElementChild._returnCustomerHistory = () => {
      openCustomerOrderHistory("", previousHistory);
      [...dlg.querySelectorAll("[data-customer-tx-sale]")]
        .find((b) => b.dataset.customerTxSale === id)
        ?.focus({ preventScroll: true });
    };
  if (!dlg.dataset.tapSaleBound) {
    dlg.dataset.tapSaleBound = "1";
    let start = null,
      moved = false;
    const active = () => dlg.firstElementChild?.hasAttribute("data-tap-sale-ticket");
    const dismiss = () => {
      const back = dlg.firstElementChild?._returnCustomerHistory;
      if (back) back();
      else dlg.close();
    };
    dlg.addEventListener("cancel", (ev) => {
      if (!saving && active() && dlg.firstElementChild?._returnCustomerHistory) {
        ev.preventDefault();
        dismiss();
      }
    });
    const begin = (x, y) => {
      if (active()) {
        start = [x, y, dlg.scrollTop];
        moved = false;
      }
    };
    const move = (x, y) => {
      if (
        active() &&
        start &&
        (Math.abs(start[0] - x) > 10 || Math.abs(start[1] - y) > 10 || Math.abs(start[2] - dlg.scrollTop) > 3)
      )
        moved = true;
    };
    dlg.addEventListener("pointerdown", (ev) => begin(ev.clientX, ev.clientY));
    dlg.addEventListener("pointermove", (ev) => move(ev.clientX, ev.clientY));
    dlg.addEventListener("pointercancel", () => {
      if (active()) moved = true;
    });
    dlg.addEventListener(
      "wheel",
      () => {
        if (active()) moved = true;
      },
      { passive: true },
    );
    dlg.addEventListener(
      "click",
      (ev) => {
        if (!active() || ev.target.closest?.("[data-tap-sale-command]")) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (!moved && (!start || Math.abs(start[2] - dlg.scrollTop) <= 3)) dismiss();
      },
      true,
    );
    dlg.addEventListener("keydown", (ev) => {
      if (active() && !ev.target.closest?.("[data-tap-sale-command]") && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        dismiss();
      }
    });
  }
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.firstElementChild.focus({ preventScroll: true });
}

function showDetail(kind, id) {
  if (openingRecord(d, kind, id)) {
    showOpeningDetail(kind, id);
    return;
  }
  const ownerEvidence = mode === "demo" || mode === "cloud";
  if (kind === "sale") {
    showTapSaleTicket(id);
    return;
  }
  let h = "";
  const stampBeside = (content) => detailWithSeal(d, kind, id, content),
    titles2 = {
      purchase: "采购入库详情",
      sale: "销售订单详情",
      shipment: "库房发货详情",
      return: "退货业务详情",
      variant: "库存商品详情",
    },
    fieldRow = (k, v) =>
      '<div class="detail-field"><span>' + e(k) + "</span><b>" + e(v != null ? v : "—") + "</b></div>",
    product = (v) => {
      const p = get(d, "products", v.product_id);
      return (
        fieldRow("型号", p.sku) + fieldRow("商品名称", p.name) + fieldRow("颜色", v.color) + fieldRow("尺码", v.size)
      );
    },
    lines = (title, arr, render2) =>
      "<h2>" + title + "</h2>" + (arr.length ? arr.map(render2).join("") : '<p class="meta">暂无记录</p>'),
    link = (t, k, i) => btn(t, "detail:" + k + ":" + i),
    flow = (l) =>
      '<div class="record"><p>' +
      e(
        l.purchase_void
          ? "进货作废"
          : l.adjustment_reason
            ? l.qty_delta > 0
              ? "盘盈"
              : "盘亏"
            : l.qty_delta > 0
              ? "入库"
              : "出库",
      ) +
      " · " +
      Math.abs(l.qty_delta) +
      " 双 · " +
      e(l.condition) +
      '</p><div class="meta">' +
      dt(l.created_at) +
      "</div>" +
      (l.adjustment_reason
        ? '<p class="meta">' + (l.purchase_void ? "" : "盘点原因：") + e(l.adjustment_reason) + "</p>"
        : "") +
      '<div class="actions">' +
      (l.purchase_line_id && kind !== "purchase"
        ? link("查看采购", "purchase", get(d, "purchase_lines", l.purchase_line_id).purchase_id)
        : "") +
      (l.shipment_line_id
        ? link(
            "查看销售",
            "sale",
            get(d, "shipments", get(d, "shipment_lines", l.shipment_line_id).shipment_id).sale_id,
          )
        : "") +
      (l.return_line_id ? link("查看退货", "return", get(d, "return_lines", l.return_line_id).return_id) : "") +
      "</div></div>";
  if (
    (kind === "purchase" && (h = purchaseDetail(id, flow)),
    kind === "sale" &&
      (h =
        saleDetail(id, fieldRow, link) +
        (get(d, "sales", id).status === "待发货"
          ? '<div class="actions">' +
            (canEditPendingSale(d, get(d, "sales", id)) ? btn("编辑订单", "edit-sale:" + id) : "") +
            btn("取消订单", "cancel-sale:" + id, "danger") +
            "</div>"
          : get(d, "sales", id).status === "已取消"
            ? fieldRow("取消原因", get(d, "sales", id).cancel_reason) +
              fieldRow("取消时间", dt(get(d, "sales", id).cancelled_at))
            : "")),
    kind === "shipment")
  ) {
    const sh = get(d, "shipments", id),
      s = get(d, "sales", sh.sale_id),
      c = get(d, "customers", s.customer_id),
      source = lotSupplierLookup(d),
      supplierNames = new Map(d.suppliers.map((p) => [p.id, p.name]));
    h =
      shipmentNumberField(sh) +
      fieldRow("销售单号", orderNumber(s)) +
      fieldRow("客户", c.name) +
      fieldRow("状态", sh.status) +
      fieldRow(
        "发货时间（北京时间）",
        beijingDateKey(sh.shipped_at || sh.created_at)
          ? beijingClock(sh.shipped_at || sh.created_at)
              .toISOString()
              .slice(0, 19)
              .replace("T", " ")
          : "日期未记录",
      ) +
      fieldRow("收货人", s.recipient || "未填写") +
      '<div class="detail-field"><span>电话</span><b>' +
      (phoneDialDisplay(s.phone) || "未填写") +
      "</b></div>" +
      fieldRow("收货地址", s.delivery_address || "未填写") +
      stampBeside(
        lines(
          "发货商品",
          d.shipment_lines.filter((l) => l.shipment_id === id),
          (l) => {
            const sl = get(d, "sale_lines", l.sale_line_id);
            return (
              "<p>" +
              e(label(d, get(d, "variants", sl.variant_id))) +
              " · " +
              l.qty +
              " 双<small>供货商：" +
              e(supplierNames.get(source(sl.lot_id)) || "未记录") +
              "</small></p>"
            );
          },
        ),
      ) +
      (ownerEvidence ? "<div data-owner-wh-evidence>正在读取物流信息…</div>" : "");
  }
  if (kind === "return") {
    let r = get(d, "returns", id),
      l = d.return_lines.find((x) => x.return_id === id);
    const f = returnRefundInfo(d, id);
    h =
      fieldRow("退货单号", short(id)) +
      fieldRow("状态", returnState(r)) +
      fieldRow("退货原因", r.reason) +
      fieldRow("退货数量", l.qty + " 双") +
      fieldRow("计划退款", fmt(f.request)) +
      fieldRow("实际已退", fmt(f.paid)) +
      fieldRow("退款状态", f.status) +
      returnDifferenceRows(r, fieldRow) +
      (f.canRecord ? btn("登记已退款", "refund:" + id, "") : "") +
      returnDifferenceActions(r, f) +
      fieldRow("折价单价", fmt(l.resale_price)) +
      "" +
      pendingReturnActions(d, r) +
      stampBeside("");
  }
  if (kind === "variant") {
    let v = get(d, "variants", id);
    const supply = screen === "stock" ? stockQuery.supplier : "",
      source = supply ? lotSupplierLookup(d) : null,
      belongs = (l) => !source || source(l.lot_id) === supply,
      inv = stockBySupplier(d, supply).find((x) => x.id === id) || { physical: 0, available: 0, discounted: 0 },
      p = get(d, "products", v.product_id);
    h =
      product(v) +
      (supply
        ? fieldRow("供货商（当前筛选）", get(d, "suppliers", supply).name)
        : fieldRow("供货商", [...(stockSupplierNames(d).get(id) || [])].join("、") || "未记录")) +
      fieldRow("鞋类", shoeCategories.includes(p.category) ? p.category : "未标记") +
      fieldRow("品牌", p.brand || "未标记") +
      '<div class="actions">' +
      btn("标记鞋类／品牌", "shoe-category:" + id) +
      btn("盘亏调整", "adjust-stock-lot:" + id) +
      "</div>" +
      fieldRow("实物库存", inv.physical + " 双") +
      fieldRow("可用库存", inv.available + " 双") +
      fieldRow("折价库存", inv.discounted + " 双") +
      lines(
        "待发货锁定",
        d.sale_lines.filter((l) => l.variant_id === id && belongs(l) && get(d, "sales", l.sale_id).status === "待发货"),
        (l) => "<p>" + l.qty + " 双 · " + link("查看销售", "sale", l.sale_id) + "</p>",
      ) +
      lines(
        "库存流水",
        d.inventory_movements.filter((x) => x.variant_id === id && belongs(x)),
        flow,
      );
  }
  const photos = attachmentPhotos(d, kind, id);
  (photos.length && (h += "<h2>附件照片</h2>" + photos.map((a) => attachmentPhotoTag(a, "photo")).join("")),
    (dlg.innerHTML =
      '<style>#detail .detail-field{display:grid;grid-template-columns:minmax(76px,32%) 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee;font-size:14px}#detail .detail-field span{color:#65756a}#detail .detail-field b{text-align:right;overflow-wrap:anywhere;font-weight:600}#detail h2{font-size:16px;margin:16px 0 6px}#detail .record{border:0;box-shadow:none;border-radius:0;padding:8px 0;margin:0;border-bottom:1px solid #e4e9e6}#detail .record .record{padding-left:8px}#detail .detail-head{position:sticky;top:0;background:white;z-index:1;padding:4px 0 10px;border-bottom:1px solid #e4e9e6;margin-bottom:8px}#detail .detail-head strong{font-size:19px}#detail .photo{max-width:96px;max-height:96px;object-fit:cover;cursor:zoom-in}</style><div class="row detail-head' +
      (kind === "purchase" || kind === "sale" ? " purchase-detail-head" : "") +
      '" data-view-only><strong>' +
      e(titles2[kind] || "业务详情") +
      "</strong>" +
      (SLIP_TYPES[kind] &&
      !(kind === "sale" && get(d, "sales", id).status === "已取消") &&
      !(kind === "purchase" && get(d, "purchases", id).voided_at)
        ? '<div class="actions" style="margin:0">' +
          btn(
            kind === "sale" ? "查看原单" : kind === "purchase" ? "单据预览" : SLIP_TYPES[kind].title + "预览",
            "receipt:" + kind + ":" + id,
          ) +
          btn("关闭", "close") +
          "</div>"
        : btn("关闭", "close")) +
      "</div>" +
      h),
    dlg.querySelectorAll(".photo").forEach(
      (img) =>
        (img.onclick = () => {
          const full = img.style.maxWidth === "100%";
          ((img.style.maxWidth = full ? "96px" : "100%"),
            (img.style.maxHeight = full ? "96px" : "none"),
            (img.style.objectFit = full ? "cover" : "contain"));
        }),
    ),
    dlg.open || dlg.showModal(),
    (dlg.scrollTop = 0));
  if (kind === "shipment" && ownerEvidence)
    void loadWarehouseEvidence(dlg.querySelector("[data-owner-wh-evidence]"), get(d, "shipments", id).sale_id, true);
}

// pages/entry
function requiredTestEntryCash() {
  return ownerMode(); // 仅店主模板包含该模块，库房账号不进入进销表单。
}

function testEntryCashFields(buy) {
  const states = buy
    ? '<div class="sale-collection-label"><span>付款情况（必选）</span><select name="payment_state" hidden aria-hidden="true"><option value="">请选择付款情况</option><option value="none">未付款</option><option value="partial">部分付款</option><option value="full">已付清</option></select><div class="sale-collection-buttons" role="group" aria-label="付款情况"><button type="button" data-purchase-payment="none" aria-pressed="false">未付款</button><button type="button" data-purchase-payment="partial" aria-pressed="false">部分付款</button><button type="button" data-purchase-payment="full" aria-pressed="false">已付清</button></div></div>'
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
  const essential = buy && !stagedPurchase ? btn("订货", "supplier-order") : "";
  const shortcuts =
    mode === "demo"
      ? ""
      : btn(buy ? "供货商管理" : "客户管理", buy ? "suppliers" : "customers") +
        btn("历史记录", buy ? "records-purchase" : "records-sale");
  root.innerHTML =
    (pending || workDraft
      ? head(title, essential + shortcuts, buy ? "purchase-entry-head" : "")
      : compactMainTitle(title, essential + shortcuts)) +
    (buy ? pendingPurchaseList() + (stagedPurchase ? supplierWorkDraftList(d) : "") : "") +
    '<form id="entry" class="panel' +
    (buy ? "" : " sale-entry") +
    '">' +
    (groupedContact ? saleEntryContact() : partyPicker(buy)) +
    '<div id="lines">' +
    (buy ? boxLine() : saleLine()) +
    "</div>" +
    (buy
      ? '<div class="actions">' + btn("＋ 添加整箱", "add-box") + btn("＋ 添加散双", "add") + "</div>"
      : btn("＋ 添加一行", "add") + (groupedContact ? "" : deliveryFields())) +
    (buy
      ? ""
      : '<div class="sale-collection-label"><span class="sale-sku-label">收款情况</span><select name="collection_state" hidden aria-hidden="true"><option value="">请选择收款情况</option><option value="full">已收齐</option><option value="partial">只收一部分</option><option value="none">还没收</option></select><div class="sale-collection-buttons" role="group" aria-label="收款情况"><button type="button" data-collection-choice="full" aria-pressed="false">已收齐</button><button type="button" data-collection-choice="partial" aria-pressed="false">只收一部分</button><button type="button" data-collection-choice="none" aria-pressed="false">还没收</button></div></div>') +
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
    '</div><div class="entry-photo"><label class="entry-photo-label" for="entryPhoto"><span class="entry-photo-button">添加照片</span><input class="entry-photo-input" id="entryPhoto" type="file" name="image" accept="image/*" aria-describedby="entryPhotoStatus"></label><span id="entryPhotoStatus" class="meta" role="status">未选照片（可不填）</span></div><p class="meta" id="total">合计 0 双 · ¥0.00</p><p class="meta" id="entryStatus" role="status" hidden></p><button data-entry-preview style="width:100%;margin-top:10px">' +
    (buy ? "预览进货" : "预览开单") +
    "</button></form>";
  if (!buy && mode === "demo") root.dataset.saleDemoTheme = testSaleLook(root);
  const f = document.getElementById("entry"),
    lines = document.getElementById("lines");
  const photoInput = f.elements.image,
    photoStatus = f.querySelector("#entryPhotoStatus");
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
          note.hidden = false;
          note.textContent = err.message;
          if (submit?.isConnected) submit.disabled = false;
          return;
        }
      const draft = buy
        ? null
        : {
            customer: party2,
            customerId: chosenCustomer?.id,
            customerNew: !chosenCustomer,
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
              save_default: f.elements.save_default.checked,
            },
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
        '<button type="button" class="secondary" data-entry-work-save>保存草稿</button>',
      );
      const save = f.querySelector("[data-entry-work-save]"),
        status = f.querySelector("#entryStatus");
      save.onclick = async () => {
        if (save.disabled) return;
        save.disabled = true;
        const report = (message) => {
          status.hidden = false;
          status.textContent = interfaceLanguage.translate(message);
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

// pages/finance
function financeAdaptiveRow(fields, values, numeric, receipt = false) {
  return (
    '<tr role="row">' +
    values
      .map((value, i) => {
        const field = fields[i],
          key = field?.[0] || "action";
        return (
          '<td role="cell" data-finance-col="' +
          e(key) +
          '"' +
          (receipt ? ' data-receipt-col="' + e(key) + '"' : "") +
          (numeric(i) ? ' class="profit-number"' : "") +
          ">" +
          (field ? '<span class="finance-adaptive-label">' + e(field[1]) + "</span>" : "") +
          '<div class="finance-adaptive-value">' +
          value +
          "</div></td>"
        );
      })
      .join("") +
    "</tr>"
  );
}

function mountFinanceAdaptiveSort(host) {
  for (const list of host.querySelectorAll(".finance-adaptive-list")) {
    if (list.querySelector(":scope>.finance-adaptive-sort")) continue;
    const headers = [...list.querySelectorAll("thead button[data-list-sort-key],thead button[data-profit-sort]")];
    if (!headers.length) continue;
    const name = (header) =>
      [...header.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join("")
        .trim() || header.textContent.trim();
    const key = (header) => header.dataset.listSortKey || header.dataset.profitSort;
    const active = headers.find((h) => h.closest("th")?.hasAttribute("aria-sort"));
    const bar = document.createElement("div");
    bar.className = "finance-adaptive-sort";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "列表排序");
    const label = document.createElement("label"),
      caption = document.createElement("span");
    caption.textContent = "排序";
    caption.className = "finance-sort-caption";
    label.append(caption);
    const select = document.createElement("select");
    select.setAttribute("aria-label", "排序字段");
    const defaultOption = new Option("默认顺序", "");
    defaultOption.disabled = true;
    select.add(defaultOption);
    headers.forEach((h) => select.add(new Option(name(h), key(h))));
    select.value = active ? key(active) : "";
    label.append(select);
    const direction = document.createElement("button");
    direction.type = "button";
    direction.className = "secondary";
    direction.setAttribute("aria-label", "切换升降序");
    direction.disabled = !active;
    direction.textContent = active?.closest("th")?.getAttribute("aria-sort") === "descending" ? "降序 ↓" : "升序 ↑";
    select.onchange = () => headers.find((h) => key(h) === select.value)?.click();
    direction.onclick = () => headers.find((h) => key(h) === select.value)?.click();
    bar.append(label, direction);
    list.prepend(bar);
  }
}

function readOnlyFinanceAmount(value, attention = false) {
  const amount = e(ff(value).replace(/[¥￥]/g, "").trim()); // 沿用现有金额格式，只去掉货币符号。
  return attention && value !== 0 ? '<span class="finance-attention-amount">' + amount + "</span>" : amount; // 零不标红。
}

function readOnlyFinanceTile(label, value, attention = false) {
  return (
    '<div class="tile"><span>' +
    e(label) +
    "</span><strong>" +
    readOnlyFinanceAmount(value, attention) +
    "</strong></div>"
  ); // 保留原卡片样式和金额层级。
}

function readOnlyOriginalButton(kind, id, label) {
  if (!id || !["sale", "purchase", "shipment", "return"].includes(kind)) return ""; // 来历不明的旧记录不误导用户打开错单。
  const name = label || { sale: "销售单", purchase: "进货单", shipment: "发货单", return: "退货单" }[kind]; // 用实际单据类型替代内部缩写。
  return (
    '<button type="button" class="secondary" data-ro-doc="' +
    e(kind) +
    '" data-ro-id="' +
    e(id) +
    '">' +
    e(name) +
    "</button>"
  ); // 一律转义数据值。
}

function readOnlyPartyRows(groups, query = "") {
  const needle = query.trim().toLowerCase(); // 保留原型用名字或单号查找的方式。
  const matched = groups
    .map((group) => ({
      ...group,
      orders: group.orders.filter((row) => {
        const docs = row.kind === "purchase" ? d.purchases : d.sales; // 在已有业务单据里取用户熟悉的显示单号。
        const doc = docs.find((item) => item.id === row.id); // 查不到时保留原 ID 作匹配，不补造单号。
        return (String(group.party) + " " + (doc ? orderNumber(doc) : row.id)).toLowerCase().includes(needle); // 姓名和原单号都可以搜索。
      }),
    }))
    .filter((group) => group.orders.length); // 搜索只影响显示，不改上方金额。
  if (!matched.length)
    return '<p class="finance-preview-empty">' + (needle ? "没有符合条件的未结单。" : "目前没有待结记录。") + "</p>";
  return matched
    .map(
      (group) =>
        '<details class="finance-preview-party"><summary><div class="finance-preview-line"><div><b>' +
        e(group.party) +
        "</b><br><small>" +
        group.orders.length +
        " 张未结单 · 点击展开</small></div><strong>" +
        readOnlyFinanceAmount(
          group.orders.reduce((n, row) => addCents(n, row.amount), 0),
          true,
        ) +
        "</strong></div></summary><div>" +
        group.orders
          .map((row) => {
            const purchase = row.kind === "purchase" ? d.purchases.find((p) => p.id === row.id) : null;
            const payable =
              purchase &&
              row.amount > 0 &&
              canWriteReceiptAudit() &&
              !!group.partyId &&
              purchase.supplier_id === group.partyId &&
              d.suppliers.some((s) => s.id === group.partyId);
            return (
              '<div class="finance-preview-line finance-preview-record"><span>' +
              readOnlyFinanceAmount(row.amount, true) +
              '</span><div class="actions">' +
              readOnlyOriginalButton(row.kind, row.id, purchase ? "进货单 " + orderNumber(purchase) : undefined) +
              (payable ? '<button type="button" data-record-payable="' + e(row.id) + '">登记付款</button>' : "") +
              (purchase && d.payments.some((p) => p.purchase_id === row.id)
                ? '<button type="button" class="secondary" data-payable-history="' + e(row.id) + '">付款记录</button>'
                : "") +
              "</div></div>"
            );
          })
          .join("") +
        "</div></details>",
    )
    .join(""); // 付款只允许明确供应商、原单和已确认待付金额。
}

function readOnlyCashRows(rows, group = "cash-confirmed") {
  if (!rows.length) return '<p class="meta">没有符合条件的已知日期记录。</p>'; // 空结果不代表旧账日期已全部核清。
  const fields = [
      ["date", "日期"],
      ["party", "类型与对象"],
      ["value", "金额"],
    ],
    header = fields.map(([key, label]) => businessListHead(group, key, label)).join("") + '<th scope="col">原单</th>'; // 操作列不排序。
  const ordered = businessListSorted(group, rows, {
    date: (row) => row.occurred_on,
    party: (row) => row.kind + " " + row.party,
    value: (row) => row.value,
  }); // 金额按原始分值排序。
  return (
    '<div class="finance-preview-flow-table"><div class="scroll record-list finance-adaptive-list finance-flow-adaptive"><table role="table"><thead role="rowgroup"><tr role="row">' +
    header +
    '</tr></thead><tbody role="rowgroup">' +
    ordered
      .map((row) => {
        const doc = row.return_id
          ? ["return", row.return_id]
          : row.purchase_id
            ? ["purchase", row.purchase_id]
            : ["sale", row.saleId]; // 退款优先链接对应退货单。
        return financeAdaptiveRow(
          fields,
          [
            e(isCashDate(row.occurred_on) ? row.occurred_on : "日期待核"),
            e(row.kind) + " · " + e(row.party),
            readOnlyFinanceAmount(row.value, row.kind === "退款"),
            readOnlyOriginalButton(...doc),
          ],
          (i) => i === 2,
        ); // 不用录入日期补造实际日期。
      })
      .join("") +
    "</tbody></table></div></div>"
  ); // 单笔保持一行，只有表格区域允许横向滚动。
}

function readOnlyFinanceContent(view, book, state, today) {
  if (["receivables", "payables", "refunds"].includes(state.tab)) {
    return (
      '<div class="finance-preview-title"><h2>' +
      e(readOnlyFinanceTabs[state.tab]) +
      "</h2><small>" +
      (state.tab === "receivables" ? "按未收金额统计，不区分是否发货" : "只看尚未结清的单") +
      '</small></div><input class="finance-preview-search" id="financePreviewSearch" type="search" placeholder="搜姓名或单号" value="' +
      e(state.search ?? "") +
      '"><div id="financePreviewResults">' +
      (state.tab === "receivables"
        ? customerReceiptList(view, book, state.search ?? "")
        : readOnlyPartyRows(view[state.tab], state.search ?? "")) +
      "</div>"
    ); // 恢复原型的明细标题和搜索。
  }
  if (state.tab === "monthly") return renderMonthlyStatement(book, today, view.unconfirmed); // 当前月对到今天，不等待月底。
  if (state.tab === "unconfirmed") {
    if (!view.unconfirmed.length) return '<p class="meta">目前没有发现两边口径不一致的退款。</p>'; // 无冲突时说明理由，不显示零值重复占位。
    return (
      '<p class="meta">下列退款两边金额不一致，不计入已确认余额。</p>' +
      view.unconfirmed
        .map(
          (row) =>
            '<div class="panel"><p>' +
            e(row.party) +
            "</p><p>退货页待退 " +
            readOnlyFinanceAmount(row.statedRefund, true) +
            " · 财务计算待退 " +
            readOnlyFinanceAmount(row.calculatedRefund, true) +
            "</p>" +
            readOnlyOriginalButton("sale", row.saleId) +
            row.returnIds.map((id) => readOnlyOriginalButton("return", id)).join("") +
            "</div>",
        )
        .join("")
    ); // 展示两个口径，不猜应按哪个结清。
  }
  if (state.tab === "customers") return renderCustomerStatement(book, today);
  const { from, to, html: dates } = financeDateControls(state, today);
  if (state.tab === "profit") {
    const period = financePeriod(book, from, to); // 毛利继续按发货与退货发生口径，不拿现金净流入代替。
    return (
      dates +
      '<p class="meta">只算已发货及已收货退货，不含房租、人工等费用。</p>' +
      readOnlyProfitTotals(period) +
      estimatedCostNote(d, period) +
      readOnlyProfitRows(d, period)
    ); // 合计在前，不用翻完明细才看到。
  }
  const cash = cashDateBuckets(book.flows, from, to); // 只用已确认实际发生日分期。
  const { received, paid, refund: refunded, net } = financeCashTotals(cash.inPeriod); // 两版共用整数分汇总。
  const totals =
    '<div class="finance-grid">' +
    readOnlyFinanceTile("实际收款", received) +
    readOnlyFinanceTile("实际付款", paid) +
    readOnlyFinanceTile("实际退款", refunded, true) +
    readOnlyFinanceTile("现金净流入", net, net < 0) +
    "</div>"; // 金额卡片只反映已知日期记录。
  const legacy = cash.dateUnconfirmed.length
    ? '<details class="panel" data-cash-unconfirmed><summary>日期待核 ' +
      cash.dateUnconfirmed.length +
      " 笔（不计入上述金额）</summary>" +
      readOnlyCashRows(cash.dateUnconfirmed, "cash-unconfirmed") +
      "</details>"
    : ""; // 未核日期完整保留，不能“消失”。
  const scopeNote = cash.dateUnconfirmed.length
    ? '<p class="meta" role="note">这里仅汇总实际收付日期已确认的流水。还有 ' +
      cash.dateUnconfirmed.length +
      " 笔日期待核；显示 0 不代表这段时间没有收付款。</p>"
    : ""; // 待核日期可能影响本期，不把确认小计误当完整金额。
  const filters =
    '<div class="actions">' +
    [
      ["all", "全部"],
      ["收款", "收款"],
      ["付款", "付款"],
      ["退款", "退款"],
    ]
      .map(
        ([key, label]) =>
          '<button type="button" data-ro-filter="' +
          e(key) +
          '" aria-pressed="' +
          ((state.flowKind ?? "all") === key) +
          '">' +
          e(label) +
          "</button>",
      )
      .join("") +
    "</div>"; // 恢复原型的流水类型筛选。
  const visible = cash.inPeriod.filter(
    (row) => !state.flowKind || state.flowKind === "all" || row.kind === state.flowKind,
  ); // 筛选只影响流水列表，不重写三项合计。
  return (
    '<div class="finance-preview-title"><h2>收付流水</h2><small>只看实际发生的款项</small></div>' +
    dates +
    scopeNote +
    totals +
    filters +
    readOnlyCashRows(visible) +
    legacy
  ); // 先说明统计口径，再分别列已确认和待核流水。
}

function readOnlyProfitLink(kind, doc, label) {
  if (!doc?.id) return ""; // 缺少关联时不提供指向其他单据的链接。
  const target = "#receipt-" + kind + "-" + encodeURIComponent(doc.id); // 提供可聚焦的链接，点击时交给现有原单预览。
  return (
    '<a href="' + e(target) + '" data-ro-doc="' + e(kind) + '" data-ro-id="' + e(doc.id) + '">' + e(label) + "</a>"
  ); // 数据只进入已转义属性和文本。
}

function compareReadOnlyProfitValues(a, b, direction) {
  if (a == null || a === "") return b == null || b === "" ? 0 : 1; // 无记录的成本不当成零。
  if (b == null || b === "") return -1; // 升降序都把未知排到最后。
  const comparison =
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "zh-CN", { numeric: true }); // 金额直接用数值比较。
  return direction === "descending" ? -comparison : comparison; // 只反转实际存在的值。
}

// 日期选择：今天、昨天等快捷日期，前一天、后一天，自选起止。返回选中的日期和画面。
function financeDateControls(state, today) {
  const ranges = financeQuickRanges(today),
    preset = ranges.find((x) => x.key === state.when) || ranges[0]; // 快捷日期每次按当天重算，过了零点不会停在昨天。
  const from = isCashDate(state.from) ? state.from : preset.from; // 手选的日期优先。
  const to = isCashDate(state.to) ? state.to : preset.to;
  const custom = isCashDate(state.from) || isCashDate(state.to);
  const inputs =
    '<div class="finance-preview-dates"><label>开始日期<input type="date" id="financePreviewFrom" max="' +
    e(today) +
    '" value="' +
    e(from) +
    '"></label><label>结束日期<input type="date" id="financePreviewTo" max="' +
    e(today) +
    '" value="' +
    e(to) +
    '"></label></div>';
  const quick =
    '<div class="actions">' +
    ranges
      .map(
        (x) =>
          '<button type="button" data-ro-when="' +
          x.key +
          '" aria-pressed="' +
          (custom ? x === ranges.find((y) => y.from === from && y.to === to) : x === preset) +
          '">' +
          x.label +
          "</button>",
      )
      .join("") +
    "</div>" +
    // 一天一天翻；选的是一段日期时，从结束那天往前、往后翻。
    '<div class="row" style="align-items:center;gap:8px;margin:8px 0"><button type="button" class="secondary" data-ro-day="' +
    financeShiftDay(to, -1) +
    '">‹ 前一天</button><b data-ro-range translate="no" style="text-align:center">' +
    e(from === to ? to : from + " ~ " + to) +
    '</b><button type="button" class="secondary" data-ro-day="' +
    financeShiftDay(to, 1) +
    '"' +
    (to >= today ? " disabled" : "") +
    ">后一天 ›</button></div>";
  return { from, to, html: quick + inputs };
}

function financeShiftDay(day, days) {
  return new Date(Date.parse(day + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
}

// 收付流水和毛利共用的快捷日期，都按北京时间的日期算。
function financeQuickRanges(today) {
  const at = (days) => financeShiftDay(today, days),
    monthStart = today.slice(0, 7) + "-01",
    lastMonthEnd = at(-Number(today.slice(8)));
  return [
    { key: "today", label: "今天", from: today, to: today },
    { key: "yesterday", label: "昨天", from: at(-1), to: at(-1) },
    { key: "before", label: "前天", from: at(-2), to: at(-2) },
    { key: "month", label: "本月", from: monthStart, to: today },
    { key: "lastMonth", label: "上月", from: lastMonthEnd.slice(0, 7) + "-01", to: lastMonthEnd },
  ];
}

function readOnlyProfitTotals(period) {
  // 销售额和成本都已扣掉退货，两者相减正好是毛利。
  const revenue = addCents(
      sumFinanceCents(period.shipped, (x) => x.revenue),
      -sumFinanceCents(period.ret, (x) => x.credit),
    ),
    cost = addCents(
      sumFinanceCents(period.shipped, (x) => x.cost),
      -sumFinanceCents(period.ret, (x) => x.cost),
    );
  return (
    '<div class="finance-grid" data-profit-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    readOnlyFinanceTile("毛利合计", period.grossProfit, period.grossProfit < 0) +
    readOnlyFinanceTile("销售额", revenue, revenue < 0) +
    readOnlyFinanceTile("总成本", cost) +
    "</div>" +
    (period.returnKept
      ? readOnlyFinanceTile("退货差额", period.returnKept) +
        '<p class="meta">客户退了鞋、但商量好没退的钱。算店里收入，不算进毛利。</p>'
      : "")
  );
}

function readOnlyProfitRows(data, period) {
  const number = (doc) => doc?.doc_no || doc?.id || ""; // 沿用原单编号。
  const item = (row) => [row.sku, row.color, row.size].filter(Boolean).join(" / "); // 合并规格，金额不合并。
  const moneyCell = (value, attention = false) => (value == null ? "未记录" : readOnlyFinanceAmount(value, attention)); // 金额以分传入。
  const columns = [
    ["date", "日期", false, (r) => r.date, (r) => e(fdate(r.date))],
    [
      "doc",
      "单据",
      false,
      (r) => number(r.returned ? r.returnDoc : r.sale),
      (r) =>
        e(r.returned ? "退货 " : "发货 ") +
        (readOnlyProfitLink(
          r.returned ? "return" : "sale",
          r.returned ? r.returnDoc : r.sale,
          number(r.returned ? r.returnDoc : r.sale),
        ) || "原单待核"),
    ],
    ["sku", "型号 / 颜色 / 尺码", false, item, (r) => e(item(r) || "—")],
    ["qty", "双数", true, (r) => r.qty, (r) => e(r.qty ?? "—")],
    [
      "price",
      "每双售价",
      true,
      (r) => (r.priceEach == null ? null : cents(r.priceEach)),
      (r) => moneyCell(r.priceEach == null ? null : cents(r.priceEach)),
    ],
    [
      "unitCost",
      "每双成本",
      true,
      (r) => (r.costEach == null ? null : cents(r.costEach)),
      (r) => moneyCell(r.costEach == null ? null : cents(r.costEach)),
    ],
    ["revenue", "销售额", true, (r) => r.revenue, (r) => moneyCell(r.revenue)],
    ["cost", "总成本", true, (r) => r.cost, (r) => moneyCell(r.cost)],
    ["margin", "毛利", true, (r) => r.margin, (r) => "<strong>" + moneyCell(r.margin, r.margin < 0) + "</strong>"],
    [
      "original",
      "关联原单",
      false,
      null,
      (r) =>
        [
          readOnlyProfitLink("purchase", r.purchase, "进货") || "进货待核",
          readOnlyProfitLink("shipment", r.shipment, "发货"),
          r.returned ? readOnlyProfitLink("sale", r.sale, "原销售") : "",
        ]
          .filter(Boolean)
          .join("　"),
    ],
  ]; // 同一列定义生成标题和数据，避免上下列错位；链接列不是金额或维度。
  const sortColumn = columns.find(([key]) => key === readOnlyProfitSort.key) || columns[0]; // 遇到无效列回退日期。
  const sorted = financeProfitTrace(data, period).sort((a, b) =>
    compareReadOnlyProfitValues(sortColumn[3](a), sortColumn[3](b), readOnlyProfitSort.direction),
  ); // 只排序当前日期筛选后的明细。
  const head = columns
    .map(([key, label, numeric, value]) => {
      const active = key === readOnlyProfitSort.key,
        direction = readOnlyProfitSort.direction; // 仅当前排序列显示上下箭头。
      return (
        '<th scope="col"' +
        (active ? ' aria-sort="' + e(direction) + '"' : "") +
        (numeric ? ' class="profit-number"' : "") +
        ">" +
        (value
          ? '<button type="button" data-profit-sort="' +
            key +
            '">' +
            e(label) +
            (active ? '<span aria-hidden="true">' + (direction === "ascending" ? " ↑" : " ↓") + "</span>" : "") +
            "</button>"
          : e(label)) +
        "</th>"
      ); // 点击表头本身，无须另开排序菜单。
    })
    .join(""); // 所有表头与各行逐列对齐。
  const rows = sorted
    .map((row) =>
      financeAdaptiveRow(
        columns,
        columns.map(([, , , , render]) => render(row)),
        (i) => columns[i][2],
      ),
    )
    .join(""); // 与表头复用同一个列序。
  const list = rows
    ? '<p class="meta finance-sort-desktop-hint">点列标题排序</p><div class="finance-profit-scroll finance-adaptive-list finance-profit-adaptive" role="region" aria-label="毛利明细" tabindex="0"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">' +
      head +
      '</tr></thead><tbody role="rowgroup">' +
      rows +
      "</tbody></table></div>"
    : '<p class="finance-preview-empty">这段时间没有已发货或已收货退货的记录。</p>'; // 一个表格、一个滚动区，标题和数据一起移动。
  return "<h2>毛利明细</h2>" + list;
}

function renderTestFinanceReadOnly() {
  const book = financeBook(d); // 在当前测试账套上实时读，不构造第二份假余额。
  const view = readFinanceBalances(d, book, returnRefundInfo); // 两种退款口径不一致则单列。
  const today = fdate(new Date()); // 与现有报表使用同一业务时区。
  const cards = [
    ["receivables", "位客户"],
    ["payables", "家供货商"],
    ["refunds", "笔退款"],
  ]
    .map(([key, unit]) => {
      const groups = view[key]; // 三张卡同用已确认余额，不写固定样例金额。
      const total = groups.reduce((sum, item) => addCents(sum, item.amount), 0); // 合计仍用整数分。
      const count = key === "refunds" ? groups.reduce((sum, item) => sum + item.orders.length, 0) : groups.length; // 退款显示笔数，另外两张显示单位数。
      return (
        '<button type="button" class="finance-preview-tile" data-ro-tab="' +
        key +
        '" aria-pressed="' +
        (readOnlyFinanceState.tab === key) +
        '">' +
        e(readOnlyFinanceTabs[key]) +
        "<strong>" +
        readOnlyFinanceAmount(total, true) +
        "</strong><span>" +
        count +
        " " +
        e(unit) +
        "</span></button>"
      ); // 选中卡片只展开对应明细。
    })
    .join("");
  const tabs = [
    ["flows", "收付流水"],
    ["profit", "毛利"],
    ["customers", "客户对账"],
    ["monthly", "按月对账"],
  ]
    .map(
      ([key, label]) =>
        '<button type="button" data-ro-tab="' +
        key +
        '" aria-pressed="' +
        (readOnlyFinanceState.tab === key) +
        '">' +
        e(label) +
        "</button>",
    )
    .join(""); // 和已确认原型一致，不必横向滑。
  const pending = view.unconfirmed.length
    ? '<div class="finance-preview-note"><button type="button" class="secondary" data-ro-tab="unconfirmed">退款待核（' +
      view.unconfirmed.length +
      "）</button></div>"
    : ""; // 仅有分歧时提醒，不挤掉主入口。
  root.innerHTML =
    compactMainTitle("财务对账") +
    '<section class="finance-reference"><p class="finance-preview-note">金额单位：元。登记收款只记实际到账。</p><div class="finance-preview-tiles">' +
    cards +
    '</div><div role="navigation" class="finance-preview-tabs" style="grid-template-columns:repeat(4,minmax(0,1fr))" aria-label="对账功能">' +
    tabs +
    "</div>" +
    pending +
    readOnlyFinanceContent(view, book, readOnlyFinanceState, today) +
    "</section>"; // 页面采用已确认的三卡片结构。
  root.querySelectorAll("[data-ro-tab]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.tab = button.dataset.roTab;
        readOnlyFinanceState.search = "";
        customerStatementUI.id = "";
        renderTestFinanceReadOnly();
      }),
  ); // 切换栏目时重置旧搜索。
  const dates = readOnlyFinanceState.tab === "customers" ? customerStatementUI : readOnlyFinanceState; // 客户对账的日期单独记，默认看本月。
  root.querySelectorAll("[data-ro-when]").forEach(
    (button) =>
      (button.onclick = () => {
        dates.when = button.dataset.roWhen;
        dates.from = "";
        dates.to = "";
        renderTestFinanceReadOnly();
      }),
  ); // 当天及本月快捷重置范围。
  root.querySelectorAll("[data-ro-day]").forEach(
    (button) =>
      (button.onclick = () => {
        dates.from = dates.to = button.dataset.roDay;
        renderTestFinanceReadOnly();
      }),
  );
  root.querySelectorAll("[data-ro-filter]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.flowKind = button.dataset.roFilter;
        renderTestFinanceReadOnly();
      }),
  ); // 类型筛选只重绘。
  for (const [id, key] of [
    ["financePreviewFrom", "from"],
    ["financePreviewTo", "to"],
  ]) {
    const input = document.getElementById(id); // 只在流水栏目挂载日期监听。
    if (input)
      input.onchange = () => {
        if (!isCashDate(input.value)) return;
        dates[key] = input.value;
        const other = key === "from" ? "to" : "from";
        const shown = document.getElementById(other === "from" ? "financePreviewFrom" : "financePreviewTo")?.value;
        if (shown && (key === "from" ? input.value > shown : input.value < shown)) dates[other] = input.value;
        renderTestFinanceReadOnly();
      }; // 录入反向区间时把另一端调到同一天。
  }
  const search = document.getElementById("financePreviewSearch"); // 交易对象只读搜索。
  if (search && readOnlyFinanceState.tab !== "receivables")
    search.oninput = () => {
      readOnlyFinanceState.search = search.value;
      document.getElementById("financePreviewResults").innerHTML = readOnlyPartyRows(
        view[readOnlyFinanceState.tab],
        search.value,
      );
      wireReadOnlyOriginals();
    }; // 其它往来明细仍按既有规则搜索。
  wireCustomerReceiptList(view, book); // 客户一览自己处理排序、筛选和收款入口。
  root.querySelectorAll("[data-profit-sort]").forEach(
    (control) =>
      (control.onclick = () => {
        const key = control.dataset.profitSort,
          scroller = root.querySelector(".finance-profit-scroll"); // 记录当前看的列和横向位置。
        const left = scroller?.scrollLeft || 0; // 不因重绘丢掉右侧的排序列。
        readOnlyProfitSort.direction =
          readOnlyProfitSort.key === key && readOnlyProfitSort.direction === "ascending" ? "descending" : "ascending"; // 同一列每点击一次切换方向。
        readOnlyProfitSort.key = key; // 只调整明细显示顺序。
        renderTestFinanceReadOnly(); // 用当前数据和日期重绘。
        const next = root.querySelector(".finance-profit-scroll"); // 原节点随重绘替换。
        if (next) next.scrollLeft = left; // 还原横向滚动，不把用户拉回第一列。
      }),
  ); // 原单仍走既有处理，不加入排序。
  wireBusinessListSort(root, "cash-confirmed", renderTestFinanceReadOnly); // 正常流水排序不影响待核表。
  wireBusinessListSort(root, "cash-unconfirmed", () => {
    renderTestFinanceReadOnly();
    const list = root.querySelector("[data-cash-unconfirmed]");
    if (list) list.open = true;
  }); // 保持待核明细展开。
  wireMonthlyStatement(book, today);
  wireCustomerStatement(book, today);
  mountFinanceAdaptiveSort(root); // 月份、往来类别及明细入口。
  wireReadOnlyOriginals(); // 初次生成后同样连接已有原单。
}

function wireReadOnlyOriginals() {
  root.querySelectorAll("[data-ro-doc]").forEach(
    (control) =>
      (control.onclick = (event) => {
        event?.preventDefault();
        try {
          showBusinessReceipt(control.dataset.roDoc, control.dataset.roId);
        } catch {
          appAlert("这张原单无法打开，请到业务记录核对。");
        }
      }),
  ); // 用已存在的盖章原单处理程序。
  root
    .querySelectorAll("[data-record-payable]")
    .forEach((control) => (control.onclick = () => openSupplierPayment(control.dataset.recordPayable)));
  root
    .querySelectorAll("[data-payable-history]")
    .forEach((control) => (control.onclick = () => showSupplierPaymentHistory(control.dataset.payableHistory)));
}

function financePage() {
  if (!["demo", "cloud", "preview"].includes(mode) || !d) return; // 只有已进入账套的店主查看；库房和登录页不显示财务。
  renderTestFinanceReadOnly(); // 旧链接的查询参数不再决定显示哪个版本。
}

// pages/finance-customers
// 对账 → 客户对账。先列出所有客户，点进去看每天买、退、收、欠。
const customerStatementUI = { id: "", when: "month", from: "", to: "", search: "" };

function customerDebtLabel(amount) {
  return amount < 0 ? "应退客户" : "客户欠款";
}

function renderCustomerStatement(book, today) {
  const { from, to, html } = financeDateControls(customerStatementUI, today),
    { customers, unknown } = buildCustomerStatement(d, book, { from, to }),
    one = customers.find((x) => x.id === customerStatementUI.id);
  if (customerStatementUI.id) return customerStatementDetail(one, unknown, html);
  const sum = (key) => customers.reduce((n, x) => addCents(n, x[key]), 0),
    count = (key) => customers.reduce((n, x) => n + x[key], 0);
  return (
    '<div class="finance-preview-title"><h2>客户对账</h2></div>' +
    html +
    '<div class="finance-grid" data-customer-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    customerPairsTile("销售", count("bought")) +
    customerPairsTile("退货", count("back")) +
    readOnlyFinanceTile("收款", sum("paid")) +
    "</div>" +
    '<input class="finance-preview-search" id="customerStatementSearch" type="search" placeholder="搜客户名" value="' +
    e(customerStatementUI.search) +
    '"><div id="customerStatementList">' +
    customerStatementRows(customers) +
    "</div>" +
    customerStatementNote(unknown)
  );
}

function customerPairsTile(label, qty) {
  return '<div class="tile"><span>' + label + "</span><strong>" + qty + " 双</strong></div>";
}

function customerStatementNote(unknown) {
  return (
    '<p class="meta">按开单日期统计，含未发货订单。退货以确认收货为准。</p>' +
    (unknown.length
      ? '<p class="notice" role="note">有 ' + unknown.length + " 笔未登记日期，未计入。可在「按月对账」底部查看。</p>"
      : "")
  );
}

function customerStatementRows(customers) {
  const key = customerStatementUI.search.trim().toLowerCase(),
    rows = customers
      .filter((x) => x.party.toLowerCase().includes(key))
      .sort((a, b) => b.closing - a.closing || a.party.localeCompare(b.party, "zh-CN"));
  if (!rows.length) return '<p class="finance-preview-empty">所选日期内无客户往来。</p>';
  return rows
    .map(
      (x) =>
        '<button type="button" class="finance-preview-party" data-customer-statement="' +
        e(x.id) +
        '" style="display:block;width:100%;text-align:left;font-weight:400;color:inherit"><span class="finance-preview-line"><span><b translate="no">' +
        e(x.party) +
        "</b><br><small>销售 " +
        x.bought +
        " 双 · 退货 " +
        x.back +
        " 双 · 收款 " +
        fmt(x.paid / 100) +
        '</small></span><span style="text-align:right"><small>' +
        customerDebtLabel(x.closing) +
        "</small><br><strong>" +
        readOnlyFinanceAmount(Math.abs(x.closing), x.closing > 0) +
        "</strong></span></span></button>",
    )
    .join("");
}

function customerStatementDetail(x, unknown, dates) {
  const back = '<button type="button" class="secondary" data-customer-statement="">‹ 全部客户</button>';
  if (!x) return back + dates + '<p class="finance-preview-empty">所选日期内无往来，也无欠款。</p>';
  const mine = unknown.filter((u) => u.party === x.party);
  return (
    '<div class="row"><h2 translate="no">' +
    e(x.party) +
    "</h2>" +
    back +
    "</div>" +
    dates +
    '<div class="finance-grid" data-customer-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    [
      readOnlyFinanceTile("上期欠款", x.opening),
      customerPairsTile("销售", x.bought),
      customerPairsTile("退货", x.back),
      readOnlyFinanceTile("收款", x.paid),
      readOnlyFinanceTile("退款", x.refunds),
      readOnlyFinanceTile(customerDebtLabel(x.closing), Math.abs(x.closing), x.closing > 0),
    ].join("") +
    "</div>" +
    (x.days.length
      ? [...x.days].reverse().map(customerStatementDay).join("") // 最近的一天在最上面
      : '<p class="finance-preview-empty">所选日期内无销售和收款，欠款为上期结转。</p>') +
    customerStatementNote(mine)
  );
}

function customerStatementDay(day) {
  const line = (x) => {
    const name = { new: "销售 " + x.bought + " 双", paid: "收款", refund: "退款", kept: "退货差额" }[x.type],
      title =
        name || (x.kind === "return" ? "退货 " + x.back + " 双" : x.back ? "取消订单 " + x.back + " 双" : x.label);
    return (
      '<div class="finance-preview-line" data-statement-line style="border-top:1px solid #edf0ee;padding:8px 0;align-items:start"><span><b>' +
      e(x.type === "opening" ? x.label : title) +
      "</b>" +
      x.goods.map((g) => '<br><small translate="no">' + e(g.name + "　" + g.sizes) + "</small>").join("") +
      "<br>" +
      readOnlyProfitLink(x.kind, { id: x.id }, "查看原单") +
      '</span><span style="text-align:right;white-space:nowrap"><strong>' +
      e(fmt(Math.abs(x.movement) / 100)) +
      "</strong><br><small>" +
      (x.movement < 0 ? "欠款减少" : "欠款增加") +
      "</small></span></div>"
    );
  };
  return (
    '<section class="panel" data-statement-day="' +
    day.date +
    '"><div class="row"><b>' +
    day.date +
    "</b><span>截至当日" +
    customerDebtLabel(day.after) +
    " <strong>" +
    readOnlyFinanceAmount(Math.abs(day.after), day.after > 0) +
    '</strong></span></div><p class="meta">' +
    [
      day.bought ? "销售 " + day.bought + " 双" : "",
      day.back ? "退货 " + day.back + " 双" : "",
      day.bought && day.back ? "净销售 " + (day.bought - day.back) + " 双" : "",
      "收款 " + fmt(day.paid / 100),
      day.refunds ? "退款 " + fmt(day.refunds / 100) : "",
    ]
      .filter(Boolean)
      .join(" · ") +
    "</p>" +
    day.events.map(line).join("") +
    "</section>"
  );
}

function wireCustomerStatement(book, today) {
  if (readOnlyFinanceState.tab !== "customers") return;
  const open = () =>
    root.querySelectorAll("[data-customer-statement]").forEach(
      (button) =>
        (button.onclick = () => {
          customerStatementUI.id = button.dataset.customerStatement;
          renderTestFinanceReadOnly();
        }),
    );
  open();
  const search = document.getElementById("customerStatementSearch");
  if (search)
    search.oninput = () => {
      customerStatementUI.search = search.value;
      const { from, to } = financeDateControls(customerStatementUI, today);
      document.getElementById("customerStatementList").innerHTML = customerStatementRows(
        buildCustomerStatement(d, book, { from, to }).customers,
      );
      open();
    };
}
