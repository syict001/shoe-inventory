"use strict";

function sealArcPath(ch, i) {
  const [path, cx, cy] = SEAL_GLYPHS[ch],
    angle = (i - 4.5) * 17.4,
    t = (angle * Math.PI) / 180,
    x = (250 + 136 * Math.sin(t)).toFixed(3),
    y = (269 - 136 * Math.cos(t)).toFixed(3);
  return (
    '<path d="' +
    path +
    '" transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    angle +
    ") scale(.039 -.039) translate(" +
    -cx +
    " " +
    -cy +
    ')"/>'
  );
}

function sealLine(value, y, size) {
  const glyphs = Array.from(value, (ch) => SEAL_GLYPHS[ch]);
  if (glyphs.some((x2) => !x2))
    return (
      '<text x="250" y="' +
      y +
      '" text-anchor="middle" dominant-baseline="middle" font-family="serif" font-size="' +
      size +
      '">' +
      e(value) +
      "</text>"
    );
  const scale = size / 1e3,
    width = glyphs.reduce((n, g) => n + g[3], 0) * scale,
    mid = (Math.min(...glyphs.map((g) => g[4])) + Math.max(...glyphs.map((g) => g[5]))) / 2;
  let x = 250 - width / 2;
  return glyphs
    .map((g) => {
      const p =
        '<path d="' +
        g[0] +
        '" transform="translate(' +
        x.toFixed(3) +
        " " +
        (y + mid * scale).toFixed(3) +
        ") scale(" +
        scale +
        " " +
        -scale +
        ')"/>';
      return ((x += g[3] * scale), p);
    })
    .join("");
}

function receiptStamp(name, date, stampTitle = "销售专用章", compact = false) {
  const red = "#a71921",
    dotDate = date.replace(/-/g, ".");
  return (
    '<svg class="receipt-stamp" width="142" height="142" viewBox="60 79 380 380" role="img" aria-label="' +
    e(SEAL_ISSUER + " " + stampTitle + " " + date) +
    '" xmlns="http://www.w3.org/2000/svg"><circle cx="250" cy="269" r="179" fill="none" stroke="' +
    red +
    '" stroke-width="10.5"/><g fill="' +
    red +
    '"><g data-seal-name="' +
    e(SEAL_ISSUER) +
    '">' +
    Array.from(SEAL_ISSUER, sealArcPath).join("") +
    '</g><polygon points="' +
    SEAL_STAR +
    '"/><g data-seal-kind="' +
    e(stampTitle) +
    '">' +
    sealLine(
      stampTitle,
      312,
      compact ? Math.min(42, Math.floor(238 / Math.max(1, Array.from(stampTitle).length))) : 42,
    ) +
    '</g><path d="M178 344H322" fill="none" stroke="' +
    red +
    '" stroke-width="1.2"/><g data-seal-date="' +
    e(dotDate) +
    '">' +
    sealLine(dotDate, 376, 29) +
    "</g></g></svg>"
  );
}

function receiptData(data, kind, id) {
  const meta = SLIP_TYPES[kind];
  if (!meta) return null;
  const stored = receiptRecord(data, kind, id).receipt_snapshot;
  if (stored && (stored.version !== 1 || stored.kind !== kind || stored.id !== id))
    throw Error("原单版本无法识别，不能替换成当前资料。");
  const slip = stored ? appCloneData(stored) : originalReceipt(data, kind, id);
  return { ...meta, ...slip, date: fdate(slip.when) || "日期未记录", legacy: !stored && slip.approved };
}

function detailWithSeal(data, kind, id, content) {
  const slip = receiptData(data, kind, id);
  return slip
    ? slip.approved
      ? '<div class="detail-with-seal"><div class="detail-seal-content">' +
        content +
        "</div>" +
        receiptStamp(RECEIPT_SHOP_NAME, slip.date, slip.stamp) +
        "</div>"
      : content + '<p class="meta">未确认收货，不加盖退货章。</p>'
    : content;
}

function receiptMarkup(data, id, isDemo, kind = "sale") {
  const {
    title,
    stamp: stamp2,
    date,
    dateLabel,
    party: party2,
    lines,
    hasPrice,
    approved,
    status,
    number,
    saleNumber,
    legacy,
  } = receiptData(data, kind, id);
  if (kind === "sale")
    return paperSaleReceipt(data, isDemo, { stamp: stamp2, date, party: party2, lines, number, legacy });
  const counts = lines.reduce((n, l) => n + l.qty, 0),
    rowAmount = (l) => (kind === "return" ? cents(l.sum) : l.qty * cents(l.price)),
    total = hasPrice ? lines.reduce((n, l) => n + rowAmount(l), 0) : 0,
    rows = lines
      .map((l) => {
        return (
          "<tr><td><b>" +
          e(l.sku) +
          "</b><small>" +
          e(l.color + " / " + l.size + (l.condition === "折价" ? " · 折价" : "")) +
          "</small></td><td>" +
          e(l.qty) +
          "</td>" +
          (hasPrice
            ? (kind === "return" ? "" : "<td>" + e(fmt(l.price)) + "</td>") +
              "<td>" +
              e(fmt(yuan(rowAmount(l)))) +
              "</td>"
            : "") +
          "</tr>"
        );
      })
      .join("");
  return (
    '<article id="saleReceipt" class="sale-receipt"><header class="receipt-header"><div><strong>' +
    e(RECEIPT_SHOP_NAME) +
    "</strong><h2>" +
    e(title) +
    "</h2></div>" +
    (isDemo ? '<span class="receipt-demo">体验样单 · 不作收款凭证</span>' : "") +
    (legacy ? '<span class="receipt-demo">历史单据 · 未存原单快照</span>' : "") +
    '</header><div class="receipt-meta"><span>' +
    (kind === "purchase" ? "供应商" : "客户") +
    "：" +
    e(party2) +
    "</span><span>" +
    (kind === "purchase" ? "进货单号" : kind === "shipment" ? "发货单号" : "单号") +
    "：" +
    e(number) +
    "</span>" +
    (saleNumber ? "<span>销售单号：" + e(saleNumber) + "</span>" : "") +
    (status ? "<span>状态：" + e(status) + "</span>" : "") +
    "</div><table><thead><tr><th>型号</th><th>数量</th>" +
    (hasPrice ? (kind === "return" ? "<th>计划退款金额</th>" : "<th>单价</th><th>金额</th>") : "") +
    "</tr></thead><tbody>" +
    rows +
    '</tbody></table><div class="receipt-total"><div class="receipt-summary"><div>合计 <b>' +
    e(counts) +
    " 双</b></div>" +
    (hasPrice ? "<strong>" + e(fmt(yuan(total))) + "</strong>" : "") +
    '<div class="receipt-summary-date">' +
    e(kind === "return" && !approved ? "申请" : dateLabel) +
    "：" +
    e(date) +
    "</div></div>" +
    (approved ? receiptStamp(RECEIPT_SHOP_NAME, date, stamp2) : '<span class="meta">未盖章</span>') +
    "</div></article>"
  );
}

function paperSaleReceipt(data, isDemo, { stamp: stamp2, date, party: party2, lines, number, legacy }) {
  const count = lines.reduce((n, l) => n + l.qty, 0),
    amountSum = lines.reduce((n, l) => n + l.qty * cents(l.price), 0),
    rows = lines
      .map((l) => {
        return (
          "<tr><td><b>" +
          e(l.sku) +
          "</b><small>" +
          e(l.color + " / " + l.size + (l.condition === "折价" ? " · 折价" : "")) +
          "</small></td><td>" +
          e(l.qty) +
          "</td><td>" +
          e(fmt(l.price)) +
          "</td><td>" +
          e(fmt(yuan(l.qty * cents(l.price)))) +
          "</td></tr>"
        );
      })
      .join("");
  return (
    '<article id="saleReceipt" class="sale-receipt paper-sale"><header class="receipt-header paper-heading"><div><strong>' +
    e(RECEIPT_SHOP_NAME) +
    "</strong><h2>销售单</h2></div>" +
    (isDemo ? '<span class="receipt-demo">体验样单 · 不作收款凭证</span>' : "") +
    (legacy ? '<span class="receipt-demo">历史单据 · 未存原单快照</span>' : "") +
    '</header><div class="paper-number"><span>日期：' +
    e(date) +
    "</span><b>销售单号：" +
    e(number) +
    "</b></div><table><thead><tr><th>型号</th><th>数量</th><th>单价</th><th>金额</th></tr></thead><tbody>" +
    rows +
    '</tbody></table><div class="paper-sale-footer"><div class="paper-sale-buyer"><span>客户</span><b>' +
    e(party2) +
    '</b></div><div class="paper-sale-total"><span>总金额 · ' +
    e(count) +
    " 双</span><strong>" +
    e(fmt(yuan(amountSum))) +
    "</strong></div>" +
    receiptStamp(RECEIPT_SHOP_NAME, date, stamp2) +
    "</div></article>"
  );
}

function openOriginalReceiptDialog(kind, id, markup) {
  dlg.innerHTML =
    '<div class="row receipt-controls"><div class="actions">' +
    btn("返回详情", "detail:" + kind + ":" + id) +
    btn("打印 / 存 PDF", "receipt-print", "") +
    "</div>" +
    btn("关闭", "close") +
    "</div>" +
    markup;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function showBusinessReceipt(kind, id) {
  if (openingRecord(d, kind, id)) {
    showOpeningDetail(kind, id);
    return;
  }
  if (kind === "purchase" && get(d, "purchases", id).voided_at) {
    showDetail(kind, id); // 作废的单不出盖章单据，直接看详情
    return;
  }
  if (typeof salesThermalOrder === "function" && typeof showSalesThermalTicket === "function") {
    // Experience uses the latest saved sales ticket; preview retains the existing fall-through.
    if (kind === "sale" && salesThermalOrder(kind, id)) {
      showSalesThermalTicket(id);
      return;
    }
    if (
      kind === "sale" &&
      ["cloud", "local", "demo", "preview"].includes(mode) &&
      d.sales.some((order) => order.id === id && order.status === "已取消")
    ) {
      appAlert("已取消订单不能生成有效单据");
      return;
    }
    if (kind === "sale" && mode !== "preview") return;
  } else if (kind === "sale" && get(d, "sales", id).status === "已取消") {
    // Formal entry remains on its existing renderer until separately approved.
    appAlert("已取消订单不能生成有效单据");
    return;
  }
  openOriginalReceiptDialog(kind, id, receiptMarkup(d, id, mode === "demo", kind));
}
