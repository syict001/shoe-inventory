"use strict";

// 进货单带的原订货资料。只显示当时存下的，没有就写未记录，不拿现在的地址补。
function purchaseOrderFields(p, preview) {
  if (preview || p.opening) return "";
  // whole：独占一行。订货单号一行，收货人和电话一行，地址一行，不和别的混排
  const row = (name, value, whole) =>
    "<div" + (whole ? ' class="purchase-detail-whole"' : "") + "><dt>" + name + "</dt><dd>" + value + "</dd></div>";
  if (p.direct_intake) return row("来源", "直接入库，没有订货单");
  const from = p.supplier_delivery || {};
  return (
    row("订货单号", e(p.pending_doc_no || "未记录"), true) +
    row("收货人", e(from.recipient || "未记录")) +
    row("电话", phoneDialDisplay(from.phone) || "未记录") +
    row("收货地址", e(from.address || "未记录"), true)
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
      ? '<details class="purchase-detail-more"><summary data-use="detail.boxes">整箱明细 · ' +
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
      ? '<details class="purchase-detail-more"><summary data-use="detail.productName">商品名称</summary>' +
        [...productNames.values()].map(([sku, name]) => "<p><b>" + e(sku) + "</b> " + e(name) + "</p>").join("") +
        "</details>"
      : "") +
    (preview
      ? ""
      : purchaseCorrectionHistory(p) +
        (readOnly
          ? ""
          : '<div class="actions">' +
            btn("detail.supplierPayments", "付款记录", "supplier-payments:" + id) +
            btn("detail.purchaseNote", "更正采购备注", "edit-purchase-note:" + id) +
            (p.voided_at ? "" : btn("detail.voidPurchase", "作废进货单", "void-purchase:" + id, "danger")) +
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
      fieldRow("收货地址", deliveryPlace(sale2)) +
      (sale2.notes ? fieldRow("备注", sale2.notes) : "") +
      (sale2.picking_note ? fieldRow("配货备注", sale2.picking_note) : "") +
      "</dl></section>"
    );
  }
  const slip = receiptData(data, "sale", id),
    folded = (title, body) =>
      '<details class="purchase-detail-more"><summary data-use="detail.section">' + e(title) + "</summary>" + body + "</details>",
    delivery =
      fieldRow("收货人", sale2.recipient || "未填写") +
      '<div class="detail-field"><span>电话</span><b>' +
      (phoneDialDisplay(sale2.phone) || "未填写") +
      "</b></div>" +
      fieldRow("交货方式", isPickup(sale2) ? "客户自提" : "发货") +
      (isPickup(sale2) ? "" : fieldRow("地址", sale2.delivery_address || "未填写")) +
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
    '</b><button data-use="detail.copyShipmentNo" type="button" class="secondary" data-action="shipment-no-copy:' +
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
    showMessage(status, message);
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
    ? btn("detail.related", "关联单据", "related-docs:" + kind + ":" + id)
    : "";
}

// 业务详情里的商品：同款同色一组，尺码横排。退货和发货按各自单据的双数，不用原销售单的。
function recordGoods(kind, id) {
  const saleLineOf = (shipmentLineId) =>
      get(d, "sale_lines", get(d, "shipment_lines", shipmentLineId).sale_line_id).variant_id,
    lines =
      kind === "purchase"
        ? d.purchase_lines.filter((l) => l.purchase_id === id)
        : kind === "sale"
          ? d.sale_lines.filter((l) => l.sale_id === id)
          : kind === "shipment"
            ? d.shipment_lines
                .filter((l) => l.shipment_id === id)
                .map((l) => ({ qty: l.qty, variant_id: saleLineOf(l.id) }))
            : d.return_lines
                .filter((l) => l.return_id === id)
                .map((l) => ({ qty: l.qty, variant_id: saleLineOf(l.shipment_line_id) })),
    groups = new Map();
  for (const l of lines) {
    const v = get(d, "variants", l.variant_id),
      p = get(d, "products", v.product_id),
      key = JSON.stringify([p.id, v.color]);
    if (!groups.has(key)) groups.set(key, { sku: p.sku, name: p.name, color: v.color, sizes: new Map() });
    const sizes = groups.get(key).sizes;
    sizes.set(v.size, (sizes.get(v.size) || 0) + l.qty);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    sizes: [...g.sizes].sort((a, b) => String(a[0]).localeCompare(String(b[0]), "zh-CN", { numeric: true })),
  }));
}

// 业务详情里的金额，每一项加减起来对得上
function recordAmounts(kind, id, x) {
  const money = (label, fen, color = "") => [label, "¥" + statementMoney(fen), color],
    total = cents(x.amount);
  if (kind === "return") {
    const f = returnRefundInfo(d, id);
    return [
      money("计划退款", total),
      ...(f.paid ? [money("已退款", cents(f.paid))] : []),
      ...(f.canRecord ? [money("待退款", cents(f.due), "is-debt")] : []),
    ];
  }
  if (kind === "shipment") return [money("销售金额", total)];
  const sale = kind === "sale",
    order = financeBook(d).orders.find((o) => o.kind === kind && o.id === id);
  if (!order) return [money("进货金额", total)]; // 期初库存没有应付
  return [
    money(sale ? "销售金额" : "进货金额", order.gross),
    ...(order.credit
      ? [money(x.status === "已取消" || x.status === "已作废" ? x.status : "退货冲减", order.credit)]
      : []),
    money(sale ? "已收金额" : "已付金额", order.paid),
    order.balance < 0
      ? money(sale ? "应退客户" : "供货商应退", -order.balance, "is-debt")
      : money(sale ? "未收金额" : "未付金额", order.balance, order.balance ? "is-debt" : ""),
  ];
}

function showRecordOverview(kind, id) {
  if (mode === "warehouse" || mode === "gate" || saving) return;
  const x = recordRows().find((r) => r.kind === kind && r.id === id);
  if (!x) return;
  const row = (label, value, color = "") =>
      "<div><dt>" + label + '</dt><dd translate="no" class="' + color + '">' + e(value) + "</dd></div>",
    waiting = /^待/.test(x.status),
    sale = kind === "sale" ? get(d, "sales", id) : null,
    shipment = d.shipments.find((r) => (kind === "sale" ? r.sale_id : kind === "shipment" && r.id) === id),
    shippedSale = shipment && ["cloud", "demo"].includes(mode) ? shipment.sale_id : "",
    registered = sale || (shipment && get(d, "sales", shipment.sale_id)),
    notify = sale && !sale.opening && x.status === "待通知库房" ? btn("detail.notify", "通知库房", "notify:" + id) : "",
    canEdit = sale && !sale.opening && canEditPendingSale(d, sale),
    canCancel = sale && !sale.opening && sale.status === "待发货" && !d.shipments.some((r) => r.sale_id === id);
  dlg.innerHTML =
    '<section class="record-overview" data-record-overview="' +
    e(kind + ":" + id) +
    '" data-doc="' +
    (x.type === "期初" ? "opening" : kind) +
    '"><div class="row" data-view-only><h2>业务详情 <b class="doc-type">' +
    { purchase: "进货单", sale: "销售单", shipment: "发货单", return: "退货单" }[kind] +
    '</b></h2><button data-use="detail.close" type="button" class="secondary record-close" data-action="close" aria-label="关闭">×</button></div>' +
    '<div class="row record-party"><h3 translate="no">' +
    e(x.title) +
    '</h3><b class="' +
    (waiting ? "is-return" : "") +
    '">' +
    e(x.status) +
    "</b></div><dl>" +
    row(
      { purchase: "进货单号", sale: "销售单号", shipment: "发货单号", return: "退货单号" }[kind],
      x.docNo || short(id),
    ) +
    (kind === "shipment" || kind === "return"
      ? row("原销售单号", orderNumber(get(d, "sales", get(d, kind + "s", id).sale_id)))
      : "") +
    row("日期", beijingClock(x.date).toISOString().slice(0, 16).replace("T", " ")) +
    "</dl>" +
    recordGoods(kind, id)
      .map(
        (g) =>
          '<div class="record-goods"><b translate="no">' +
          e([g.sku, g.name].filter(Boolean).join(" · ")) +
          '</b><p>颜色：<span translate="no">' +
          e(g.color || "—") +
          '</span></p><div class="record-sizes" translate="no">' +
          g.sizes.map(([size, qty]) => "<span><b>" + e(size) + "</b><i>×" + qty + "</i></span>").join("") +
          "</div></div>",
      )
      .join("") +
    "<dl data-record-amounts>" +
    (x.qty ? "<div><dt>合计数量</dt><dd><b>" + x.qty + " 双</b></dd></div>" : "") +
    recordAmounts(kind, id, x)
      .map((line) => row(...line))
      .join("") +
    "</dl>" +
    (registered?.logistics
      ? "<dl data-record-logistics><div><dt><b>物流信息</b></dt></div>" +
        logisticsRows(registered.logistics)
          .map((line) => row(...line))
          .join("") +
        "</dl>" +
        attachmentPhotos(d, "logistics", registered.id)
          .map((a) => attachmentPhotoTag(a, "photo"))
          .join("")
      : "") +
    (shippedSale ? "<div data-owner-wh-evidence hidden></div>" : "") +
    '<div class="record-actions">' +
    btn("detail.original", kind === "sale" ? "查看原单" : "查看详情", "detail:" + kind + ":" + id) +
    relatedDocumentAction(kind, id) +
    (canEdit ? btn("detail.editSale", "编辑订单", "edit-sale:" + id) : "") +
    notify +
    (canRegisterLogistics(sale) ? btn("detail.logistics", sale.logistics ? "修改物流" : "物流登记", "logistics:" + id) : "") +
    (canCancel ? btn("detail.cancelSale", "取消订单", "cancel-sale:" + id, "danger") : "") +
    "</div></section>";
  if (!dlg.open) {
    rememberScreen();
    dlg.showModal();
  }
  dlg.scrollTop = 0;
  if (shippedSale) void loadWarehouseEvidence(dlg.querySelector("[data-owner-wh-evidence]"), shippedSale, true);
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
    btn("related.close", "关闭", "close") +
    '</div><div class="record-list">' +
    (rows.length
      ? rows
          .map(
            (r) =>
              '<div class="record">' + btn("related.open", r.label + " · " + r.number, "receipt:" + r.type + ":" + r.id) + "</div>",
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
    (showOriginal && salesThermalOrder("sale", order.id) ? btn("detail.saleOriginal", "查看原单", "receipt:sale:" + order.id) : "") +
    (canEdit ? btn("detail.saleEdit", "编辑订单", "edit-sale:" + order.id) : "") +
    (canCancel ? btn("detail.saleCancel", "取消订单", "cancel-sale:" + order.id, "danger") : "")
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
            fromSale: historyList.dataset.fromSale === "1",
            fromDetail: historyList.dataset.fromDetail === "1",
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
  const tools =
    order || previousHistory
      ? '<div class="row receipt-controls" data-tap-sale-command>' +
        (previousHistory
          ? '<button data-use="detail.historyBack" type="button" class="secondary" data-history-back>‹ ' +
            interfaceLanguage.translate(previousHistory.fromSale ? "返回历史订单" : "返回交易记录") +
            "</button>"
          : "") +
        (order ? btn("detail.print", "打印小票", "receipt-print", "") + btn("detail.pdf", "存 PDF（带章）", "receipt-pdf") : "") +
        "</div>"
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
  const historyBack = dlg.querySelector("[data-history-back]");
  if (historyBack) historyBack.onclick = () => dlg.firstElementChild._returnCustomerHistory();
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
    link = (t, k, i) => btn("detail.linkedDoc", t, "detail:" + k + ":" + i),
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
            (canEditPendingSale(d, get(d, "sales", id)) ? btn("detail.pendingEdit", "编辑订单", "edit-sale:" + id) : "") +
            btn("detail.pendingCancel", "取消订单", "cancel-sale:" + id, "danger") +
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
      fieldRow("收货地址", deliveryPlace(s) || "未填写") +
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
      ownerLogisticsFields(get(d, "shipments", id).sale_id) +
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
      (f.canRecord ? btn("detail.refund", "登记已退款", "refund:" + id, "") : "") +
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
      '<div class="actions">' +
      btn("detail.shoeCategory", "标记鞋类", "shoe-category:" + id) +
      btn("detail.adjustStock", "盘亏调整", "adjust-stock-lot:" + id) +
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
          btn("detail.receipt", 
            kind === "sale" ? "查看原单" : kind === "purchase" ? "单据预览" : SLIP_TYPES[kind].title + "预览",
            "receipt:" + kind + ":" + id,
          ) +
          btn("detail.closeTop", "关闭", "close") +
          "</div>"
        : btn("detail.closeTop", "关闭", "close")) +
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
