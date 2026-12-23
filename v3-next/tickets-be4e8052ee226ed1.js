"use strict";
// tickets/customer-statement-image
// 发给客户核对的对账单图片：当天小计和每笔明细（带型号尺码），不含进价和其他客户。
function drawCustomerStatement({ all, one }, day, isToday) {
  const width = 750,
    pad = 40,
    font = (size, bold) => (bold ? "bold " : "") + size + "px -apple-system,'PingFang SC','Microsoft YaHei',sans-serif",
    canvas = document.createElement("canvas"),
    c = canvas.getContext("2d"),
    plain = (html) => html.replace("<wbr>", "");
  if (!c) throw Error("无法生成图片");
  const wrap = (text, limit) => {
    const lines = [""];
    for (const ch of text) {
      if (c.measureText(lines.at(-1) + ch).width > limit) lines.push("");
      lines[lines.length - 1] += ch;
    }
    return lines;
  };
  // 第一遍只量高度，第二遍才画
  const paint = (draw) => {
    let y = pad;
    const write = (text, x, size, { bold, color = "#24352d", align = "left" } = {}) => {
      c.font = font(size, bold);
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = "top";
      if (draw) c.fillText(text, x, y);
    };
    const rule = () => {
      if (draw) {
        c.fillStyle = "#dfe5e1";
        c.fillRect(pad, y, width - pad * 2, 1);
      }
      y += 14;
    };
    write("百玲鞋业", width / 2, 34, { bold: true, align: "center" });
    y += 48;
    write("客户对账单", width / 2, 28, { align: "center" });
    y += 52;
    c.font = font(30, true);
    for (const line of wrap(all.party, width - pad * 2)) {
      write(line, pad, 30, { bold: true });
      y += 40;
    }
    write(statementDayTitle(day), pad, 24, { color: "#65756a" });
    y += 44;
    rule();
    const rows = customerStatementSummary(one, isToday);
    rows.forEach(([label, value], i) => {
      const last = i === rows.length - 1;
      write(label, pad, 26, { bold: last });
      write(plain(value), width - pad, last ? 34 : 26, {
        bold: last,
        align: "right",
        color: last ? "#b3261e" : "#24352d",
      });
      y += last ? 54 : 42;
    });
    rule();
    write("当天交易明细", pad, 26, { bold: true });
    y += 44;
    if (!one.events.length) {
      write("当天无交易", pad, 24, { color: "#65756a" });
      y += 38;
    }
    for (const x of one.events) {
      const qty = x.bought || x.back || x.cancelled;
      write((x.time || "—") + "　" + statementEventName(x), pad, 26);
      write(statementMoney(Math.abs(x.movement)) + (qty ? "/" + qty : ""), width - pad, 26, { align: "right" });
      y += 38;
      for (const g of x.goods) {
        c.font = font(22);
        for (const line of wrap(g.name + "　" + g.sizes, width - pad * 2 - 100)) {
          write(line, pad + 100, 22, { color: "#65756a" });
          y += 32;
        }
      }
      y += 8;
    }
    rule();
    write("金额/双数，金额单位：元。退货以确认收货为准。", pad, 20, { color: "#65756a" });
    return y + 30 + pad;
  };
  const height = paint(false);
  canvas.width = width;
  canvas.height = height;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, width, height);
  paint(true);
  return { data: canvas.toDataURL("image/png"), name: "客户对账单_" + day + ".png" };
}

function shareCustomerStatement(data, day, isToday) {
  if (!data || saving || dlg.open) return;
  let item;
  try {
    item = drawCustomerStatement(data, day, isToday);
  } catch {
    appAlert("无法生成对账单图片，请稍后再试。");
    return;
  }
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>客户对账单</h2>' +
    btn("关闭", "close") +
    '</div><p class="meta">请核对后再发送。微信内可长按图片，发送给客户。</p><div class="actions"><button type="button" data-share-statement>转发到微信</button><a class="picking-download" download>保存图片</a></div><p class="notice" role="status" hidden></p><img class="picking-image" alt="客户对账单图片">';
  dlg.querySelector("img").src = item.data;
  const link = dlg.querySelector("a"),
    status = dlg.querySelector("[role=status]");
  link.href = item.data;
  link.download = item.name;
  const report = () => {
    status.textContent = interfaceLanguage.translate("无法直接转发，请长按图片保存或发送。");
    status.hidden = false;
  };
  dlg.querySelector("[data-share-statement]").onclick = async () => {
    try {
      const files = [pickingImageFile(item)];
      if (!navigator.canShare?.({ files })) return report();
      await navigator.share({ files }); // 发给谁由店主自己选
    } catch (err) {
      if (err.name !== "AbortError") report();
    }
  };
  dlg.showModal();
  dlg.scrollTop = 0;
}

// tickets/picking-share
function pickingImageFile(img) {
  try {
    const prefix = "data:image/jpeg;base64,";
    if (!img.data.startsWith(prefix) || typeof File !== "function") return null;
    const raw = atob(img.data.slice(prefix.length)),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new File([bytes], img.name, { type: "image/jpeg" });
  } catch (err) {
    return null;
  }
}

// tickets/receipts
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
    '<div class="row receipt-controls" data-view-only><div class="actions">' +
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

  openOriginalReceiptDialog(kind, id, receiptMarkup(d, id, mode === "demo", kind));
}

// tickets/sale-ticket-settings
function readSharedSaleTicketSettings() {
  const state = ownerMode() ? d?.shops?.[0]?.test_sale_ticket_settings : null;
  return state && Array.isArray(state.rows) && Array.isArray(state.templates) ? state : { rows: [], templates: [] };
}

function hasSharedSaleTicketSettings() {
  return ownerMode() && readSharedSaleTicketSettings().templates.length > 0;
}

async function launchSharedSaleTicketReview(form, draft, photo, proceed) {
  if (!hasSharedSaleTicketSettings() || saleTicketPreviewBusy.has(form)) return;
  saleTicketPreviewBusy.add(form);
  try {
    const ticket = await import("./ticket-settings.js?v=back1");
    if (ownerMode() && form.isConnected && !dlg.open)
      proceed(form, draft, photo, { ticket, state: appCloneData(readSharedSaleTicketSettings()) });
  } catch (err) {
    if (form.isConnected) appAlert(err.message || "票面暂时无法读取。");
  } finally {
    saleTicketPreviewBusy.delete(form);
  }
}

// tickets/sales-ticket
function salesThermalOrder(kind, id) {
  // 不让库房、登录页或任意非销售单据进入包含价格的小票。
  if (kind !== "sale" || !["cloud", "local", "demo"].includes(mode)) return null;
  // 只查已保存的订单；取消的订单不能生成盖章凭证。
  return d.sales.find((order) => order.id === id && order.status !== "已取消" && !order.opening) || null;
}

function salesThermalReceived(data, id) {
  // 只认与该单绑定、未冲销的实际收款，不从应收或单据状态推断。
  const paid = pendingSaleCash(data, id).filter(
    (payment) => payment.direction === "收入" && !payment.return_id && !payment.cancel_refund,
  );
  // 金额先转整数分，避免多笔小数收款累加出现舍入差。
  return paid.length ? paid.reduce((sum, payment) => sum + cents(payment.amount), 0) : null;
}

function salesThermalMoneyWords(value) {
  // 不对空金额、非整数和超过安全精度的值生成凭证文字。
  if (!Number.isSafeInteger(value)) return "";
  // 分组不做浮点元小数运算，避免票上金额与大写不一致。
  const minor = Math.abs(value) % 100;
  const groups = String(Math.floor(Math.abs(value) / 100)).match(/.{1,4}(?=(.{4})*$)/g);
  // 千以下用仟/佰/拾；万、亿、兆之间的零只写一次。
  const digits = "零壹贰叁肆伍陆柒捌玖",
    places = ["仟", "佰", "拾", ""],
    big = ["", "万", "亿", "兆"];
  let result = "",
    skipped = false;
  // 每组单独读四位，再拼接组位，组内零用一个待写标志表示。
  groups.forEach((part, index) => {
    if (Number(part) === 0) {
      if (result) skipped = true;
      return;
    }
    if (result && (skipped || Number(part) < 1000)) result += "零";
    const padded = part.padStart(4, "0");
    let group = "",
      innerZero = false;
    [...padded].forEach((digit, i) => {
      if (digit === "0") {
        if (group) innerZero = true;
        return;
      }
      if (innerZero) group += "零";
      group += digits[Number(digit)] + places[i];
      innerZero = false;
    });
    result += group + big[groups.length - 1 - index];
    skipped = false;
  });
  // 不足一角而有分时，保留“元零…分”，不把分并成角。
  const jiao = Math.floor(minor / 10),
    fen = minor % 10;
  const fraction = minor ? (jiao ? digits[jiao] + "角" : "零") + (fen ? digits[fen] + "分" : "") : "整";
  return (value < 0 ? "负" : "") + (result || "零") + "元" + fraction;
}

function salesThermalMarkup(data, order, isDemo, { draft = false, warehouse = false } = {}) {
  // 品名、配码、开单日期和金额都读取原单快照（历史单无快照时保留原有提示）。
  const slip = warehouse ? order.ticket : receiptData(data, "sale", order.id);
  // 对合计和实收保持两套展示：前者是开单金额，后者仅来自实际收入流水。
  const quantity = slip.lines.reduce((sum, item) => sum + item.qty, 0);
  // 总价与所有明细小计同口径，先转分后乘数量。
  const gross = warehouse ? 0 : slip.lines.reduce((sum, item) => sum + item.qty * cents(item.price), 0);
  // 原单之外的实时信息，打印时注明为累计实收。
  const received = warehouse ? null : salesThermalReceived(data, order.id);
  // 格式固定为元和两位小数，小票只在表头标记金额单位。
  const moneyText = (value) => (value / 100).toFixed(2);
  // 每个商品属性单独成列；折价保留在型号下，便于同款两种性质区分。
  const rows = slip.lines
    .map(
      (item) =>
        '<tr><th scope="row">' +
        e(item.sku) +
        (item.condition === "折价" ? "<small>折价</small>" : "") +
        "</th><td>" +
        e(item.color) +
        "</td><td>" +
        e(item.size) +
        "</td><td>" +
        e(item.qty) +
        "</td>" +
        (warehouse
          ? ""
          : "<td>" +
            e(moneyText(cents(item.price))) +
            "</td><td>" +
            e(moneyText(item.qty * cents(item.price))) +
            "</td>") +
        "</tr>",
    )
    .join("");
  // 客户来自定稿快照；只有原单确实记录时间才显示北京时间，不补当天时间。
  const originalTime =
    typeof slip.when === "string" && /[T ]\d{2}:\d{2}/.test(slip.when) && beijingDateKey(slip.when) === slip.date
      ? beijingClock(slip.when).toISOString().slice(11, 19)
      : "";
  // 仿纸票：左栏是客户与不同收货人，右栏是电话和同一行的业务日期、时间。
  const contacts =
    '<div class="sales-thermal-meta-pairs"><div><div>客户：' +
    e(slip.party) +
    "</div>" +
    (order.recipient && order.recipient !== slip.party ? "<div>收货人：" + e(order.recipient) + "</div>" : "") +
    "</div><div>" +
    (order.phone ? "<div>电话：" + e(order.phone) + "</div>" : "") +
    (draft ? "" : "<div>日期：" + e(slip.date + (originalTime ? " " + originalTime : "")) + "</div>") +
    "</div></div>" +
    (warehouse && order.delivery_address ? "<div>收货地址：" + e(order.delivery_address) + "</div>" : "");
  // 只有销售记录明确填写发货方式才显示；微信通知途径、地址、运单状态都不是发货方式。
  const delivery =
    typeof order.delivery_method === "string" && order.delivery_method.trim()
      ? '<div class="sales-thermal-delivery">发货方式：' + e(order.delivery_method.trim()) + "</div>"
      : "";
  // 未登记的流水不印大写；合计、累计实收和大写金额不是同一取值来源。
  const receivedWords = received === null ? "" : salesThermalMoneyWords(received);
  // 开单预览额外显示本单未收，保留未收、部分收、全收差异；不写进已保存原单。
  const draftBalance = draft ? "<small>本单未收：" + e(moneyText(gross - (received ?? 0))) + " 元</small>" : "";
  // 原单日期没有记录时，不用打印当日日期造章；正常单据全部复用原有章式。
  const stamp =
    draft || (warehouse && slip.legacy)
      ? ""
      : /^\d{4}-\d{2}-\d{2}$/.test(slip.date)
        ? receiptStamp(RECEIPT_SHOP_NAME, slip.date, slip.stamp)
        : "<small>原单日期未记录，未盖章</small>";
  // 只有发单时存下的版本能改变票面。旧单或损坏版本继续用下方原版。
  if (!slip.legacy && slip.ticket_layout) {
    const dataForPrint = {
      shop: RECEIPT_SHOP_NAME,
      title: "销售单",
      number: draft ? "保存后生成" : slip.number,
      date: draft ? "" : slip.date + (originalTime ? " " + originalTime : ""),
      customer: slip.party,
      recipient: order.recipient !== slip.party ? order.recipient : "",
      phone: order.phone,
      delivery_address: warehouse ? order.delivery_address : (slip.delivery_address ?? order.delivery_address),
      total_pairs: quantity + " 双",
      total_amount: warehouse ? null : moneyText(gross) + " 元",
      received: warehouse ? null : received === null ? (draft ? "0.00 元" : "未登记") : moneyText(received) + " 元",
      paid_words: warehouse ? null : receivedWords,
      note: warehouse ? null : (slip.note ?? order.notes),
      draftBalance: draft ? moneyText(gross - (received ?? 0)) + " 元" : null,
      delivery: typeof order.delivery_method === "string" ? order.delivery_method.trim() : "",
      lines: slip.lines.map((item) => ({
        sku: item.sku + (item.condition === "折价" ? "（折价）" : ""),
        color: item.color,
        size: item.size,
        quantity: item.qty,
        unit_price: warehouse ? null : moneyText(cents(item.price)),
        subtotal: warehouse ? null : moneyText(item.qty * cents(item.price)),
      })),
    };
    const printedSeal =
      slip.ticket_layout.paperLayout === 2 &&
      !warehouse &&
      !draft &&
      /^\d{4}-\d{2}-\d{2}$/.test(slip.date) &&
      typeof slip.ticket_layout.sealText === "string" &&
      slip.ticket_layout.sealText.trim()
        ? receiptStamp(
            RECEIPT_SHOP_NAME,
            slip.date,
            Array.from(slip.ticket_layout.sealText.trim()).slice(0, 12).join(""),
            true,
          )
        : stamp;
    const frozen = frozenTicketMarkup(slip.ticket_layout, dataForPrint, {
      warehouse,
      stamp: printedSeal,
      notice: draft ? "未保存 · 仅供预览" : isDemo ? "测试样单 · 不作收款凭证" : "",
    });
    if (frozen) return frozen;
  }
  // 标题、档口信息、明细、合计和章依次纵排，既能手机预览也能输出热敏纸。
  return (
    '<article id="saleReceipt" class="sale-receipt sales-thermal' +
    (draft ? " sales-thermal-draft" : "") +
    '"><div class="sales-thermal-head"><strong>' +
    e(RECEIPT_SHOP_NAME) +
    "</strong><h2>销售单</h2>" +
    (draft
      ? '<small class="sales-thermal-draft-notice">未保存 · 仅供预览</small>'
      : isDemo
        ? "<small>测试样单 · 不作收款凭证</small>"
        : "") +
    (!draft && slip.legacy ? "<small>历史单据 · 未存原单快照</small>" : "") +
    '</div><div class="sales-thermal-meta"><div>销售单号：' +
    e(draft ? "保存后生成" : slip.number) +
    "</div>" +
    contacts +
    "</div>" +
    '<table><colgroup><col class="sku"><col class="color"><col class="size"><col class="qty">' +
    (warehouse ? "" : '<col class="price"><col class="amount">') +
    "</colgroup>" +
    '<thead><tr><th scope="col">型号</th><th scope="col">颜色</th><th scope="col">尺码</th><th scope="col">双数</th>' +
    (warehouse ? "" : '<th scope="col">单价</th><th scope="col">小计</th>') +
    "</tr></thead><tbody>" +
    rows +
    '</tbody></table><div class="sales-thermal-total"><div><b>合计 ' +
    e(quantity) +
    " 双</b>" +
    (warehouse ? "" : "<b>" + e(moneyText(gross)) + " 元</b>") +
    "</div></div>" +
    (warehouse
      ? ""
      : '<div class="sales-thermal-paid"><div><b>' +
        (draft ? "本次填写实收" : "累计实收") +
        "</b><strong>" +
        e(received === null ? (draft ? "0.00 元" : "未登记") : moneyText(received) + " 元") +
        "</strong></div>" +
        (receivedWords ? '<div class="sales-thermal-paid-words">大写：' + e(receivedWords) + "</div>" : "") +
        (draft ? draftBalance : "<small>退款另计</small>") +
        "</div>") +
    delivery +
    (draft ? "" : '<div class="sales-thermal-stamp">' + stamp + "</div>") +
    "</article>"
  );
}

function salesThermalDraftMarkup(data, id) {
  // 读取同一份试算单，并保留确认前需要核对但不属于正式小票的资料。
  const order = get(data, "sales", id);
  // 只有确实填入的正向流水才有收款方式；未收时不猜默认值。
  const payment = pendingSaleCash(data, id).find(
    (row) => row.direction === "收入" && !row.return_id && !row.cancel_refund,
  );
  // 把收货地址、备注和付款方式置于票面之外，确认页仍能核对原表单的关键项。
  const fields = [
    ["收货地址", order.delivery_address],
    ["备注", order.notes],
    ["配货备注（给库房看）", order.picking_note],
    ["收款方式", payment?.method],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => "<div><dt>" + e(key) + "</dt><dd>" + e(value) + "</dd></div>")
    .join("");
  // 同一小票不展示试算章、日期和单号；旁边校对区域也不能打印。
  return (
    salesThermalMarkup(data, order, false, { draft: true }) +
    (fields ? '<dl class="sale-review-fields">' + fields + "</dl>" : "")
  );
}

function showSalesThermalTicket(id) {
  // 即使直接触发按钮事件也要同时过角色和单据校验。
  const order = salesThermalOrder("sale", id);
  // 无效单据不渲染，也不打印上次打开的内容。
  if (!order) return;
  // 与其他原单共用对话框，热敏票仍由最新渲染器产生。
  openOriginalReceiptDialog("sale", id, salesThermalMarkup(d, order, mode === "demo"));
}

function showTestSaleAfterSave(id) {
  // 不允许草稿、无效单或仅内存试用数据进入“已保存”原单。
  if (screen !== "sale" || !salesThermalOrder("sale", id)) return false;
  // 从此单不再有离开草稿提示；保存失败时不会调用这个接管函数。
  draftTouched = false;
  // 确认弹窗已有自己的历史项，用发货基础页替换它，不等待异步 history.back。
  if (navState?.layer === "detail" && history.state?.shoeNav === navSession) {
    navWrite({ ...navSnapshot("", navState.depth), screen: "ship" }, true);
  }
  // 关闭确认弹窗，再切换到底层发货界面；原单会单独建立新弹窗历史项。
  dlg.close();
  const postSale = "ship";
  route(postSale);
  // 浏览器返回或点关闭都只收起原单，底层仍在既有发货一览。
  if (screen === postSale) {
    showBusinessReceipt("sale", id);
    const controls = dlg.querySelector(".receipt-controls");
    if (controls) {
      const indicator = document.createElement("span");
      indicator.className = "shoe-save-indicator";
      indicator.setAttribute("role", "status");
      const mark = document.createElement("span");
      mark.className = "shoe-action-check";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓";
      indicator.append(mark, document.createTextNode(interfaceLanguage.translate("已保存")));
      controls.prepend(indicator);
    }
  }
  return true;
}

// tickets/supplier-order-paper
function renderSupplierOrderPaper(order, sealImage = null, preview = false) {
  if (order.paper?.paperLayout === 2 && Object.keys(order.paper.styles ?? {}).length)
    return renderStyledSupplierOrderPaper(order, sealImage, preview);
  const width = 880,
    left = 44,
    right = 836; // 保留纸张单样式，留更多空间给每箱配码。
  const col = [left, 198, 346, 488, 630, right],
    font =
      order.paper?.paperLayout === 2
        ? '"Songti SC","Noto Serif CJK SC",SimSun,serif'
        : 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
  const modern = order.paper?.paperLayout === 2;
  const ink = modern ? "#181818" : "#241f1d",
    edge = modern ? "#888" : "#a68c82",
    soft = modern ? "#292929" : "#725f58",
    red = "#a71921"; // 票据的暖色细线，章仍复用系统原样。
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw Error("当前设备无法生成订货图片。");
  /** 按字体实际宽度折行，尺码很多或供货商名称很长也不会盖住金额。 */
  function wrap(text, style, limit) {
    measure.font = style;
    const result = [];
    let row = "";
    for (const char of String(text)) {
      if (row && measure.measureText(row + char).width > limit) {
        result.push(row);
        row = "";
      }
      row += char;
    }
    if (row) result.push(row);
    return result;
  }
  const normal = "29px " + font,
    detail = "26px " + font,
    bold = "bold 32px " + font;
  const infoRows = [
    [
      ["供货商", order.supplier],
      ["订货单号", order.number, true],
    ],
    [
      ["收货人", order.recipient || "未填写"],
      ["联系电话", order.phone || "未填写"],
    ],
    [["收货地址", order.address || "未填写"]],
    [["订货日期", order.date], ...(order.arrival ? [["希望到货", order.arrival]] : [])],
  ];
  const info = infoRows.map((cells) => {
    const colWidth = (right - left) / cells.length;
    return cells.map(([label, value, emphasis], index) => {
      const style = emphasis ? "bold 22px " + font : normal;
      return { label, x: left + index * colWidth, emphasis, style, lines: wrap(value, style, colWidth - 126) };
    }); // 单号优先完整放在一行。
  });
  const infoHeight = info.reduce((sum, cells) => sum + Math.max(...cells.map((cell) => cell.lines.length)) * 36, 0);
  const rows = order.rows.map((row) => {
    const labels = [
      wrap(row.model, bold, col[1] - col[0] - 20),
      wrap(row.color, detail, col[2] - col[1] - 20),
      [row.boxes ? row.boxes + " 箱" : "散双"],
    ];
    const height = Math.max(row.sizes.length, ...labels.map((x) => x.length), 1) * 42;
    return { row, labels, height };
  });
  const sealSize = 198; // 右下角章与备注分区，不盖内容。
  const notes = order.note
    ? wrap("给供货商的备注：" + order.note, detail, right - left - 14 - (sealImage ? sealSize + 30 : 0))
    : []; // 不输出内部备注。
  const footWidth = right - left - 14 - (sealImage ? sealSize + 30 : 0);
  const foot =
    modern && typeof order.paper.receiptFooter === "string"
      ? order.paper.receiptFooter
          .split("\n")
          .flatMap((line) => (wrap(line, detail, footWidth).length ? wrap(line, detail, footWidth) : [""]))
      : [];
  const tableTop = 196 + infoHeight,
    pages = [];
  let page = [],
    used = 0;
  for (const row of rows) {
    if (page.length && used + row.height > 1000) {
      pages.push(page);
      page = [];
      used = 0;
    } // 按完整商品组换页，不切断配码。
    page.push(row);
    used += row.height;
  }
  pages.push(page);
  if (pages.length > 18) throw Error("订货明细太多，无法一次生成图片。");
  const safeNumber =
    String(order.number)
      .replace(/[^A-Za-z0-9-]/g, "")
      .slice(0, 40) || "preview";
  return pages.map((items, index) => {
    const last = index === pages.length - 1,
      filledHeight = 52 + items.reduce((sum, r) => sum + r.height, 0);
    const footerHeight = last ? Math.max(160 + (notes.length + foot.length) * 33, sealImage ? sealSize + 57 : 0) : 70;
    const paperHeight = Math.round(width * 1.414); // 竖长纸单，短单保留明细空行，长单按内容加高。
    const blankRows = modern ? 0 : Math.max(0, Math.ceil((paperHeight - tableTop - filledHeight - footerHeight) / 42));
    const tableHeight = filledHeight + blankRows * 42;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = tableTop + tableHeight + footerHeight;
    const g = canvas.getContext("2d");
    if (!g) throw Error("当前设备无法生成订货图片。");
    /** 输出单行，不拉伸文字。 */
    function text(value, x, y, style = normal, color = ink, align = "left") {
      g.font = style;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(String(value), x, y);
    }
    g.fillStyle = "#fff";
    g.fillRect(0, 0, width, canvas.height);
    text(order.paper?.shopName || RECEIPT_SHOP_NAME, width / 2, 61, "bold 42px " + font, ink, "center");
    text("订货单", width / 2, 106, (modern ? "500 " : "bold ") + "38px " + font, modern ? ink : "#79252d", "center");
    text(
      preview
        ? "未保存 · 仅供预览"
        : order.paper?.environment === "formal" && mode === "cloud"
          ? "订货资料 · 请按明细配货"
          : "测试样单 · 请勿用于实际订货",
      width / 2,
      145,
      "23px " + font,
      red,
      "center",
    );
    g.fillStyle = edge;
    g.fillRect(left, 163, right - left, 1.3); // 细线分开店铺抬头与收货信息。
    let factsY = 195;
    for (const cells of info) {
      for (const cell of cells) {
        text(cell.label, cell.x + 6, factsY, detail, soft);
        cell.lines.forEach((line, i) =>
          text(line, cell.x + 120, factsY + i * 36, cell.style, cell.emphasis ? red : ink),
        );
      }
      factsY += Math.max(...cells.map((cell) => cell.lines.length)) * 36;
    }
    if (!modern) {
      g.fillStyle = "#f5ebe6";
      g.fillRect(left, tableTop, right - left, 52);
    } // 原销售单同款表头底色。
    ["型号", "颜色", "箱数", "尺码", "配码双数"].forEach((label, i) =>
      text(label, (col[i] + col[i + 1]) / 2, tableTop + 35, "bold " + detail, ink, "center"),
    );
    g.strokeStyle = edge;
    g.lineWidth = 1.15;
    if (!modern)
      for (const x of col) {
        g.beginPath();
        g.moveTo(x, tableTop);
        g.lineTo(x, tableTop + tableHeight);
        g.stroke();
      }
    function rule(y) {
      if (modern) g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(left, y);
      g.lineTo(right, y);
      g.stroke();
      if (modern) g.setLineDash([]);
    }
    rule(tableTop);
    let y = tableTop + 52;
    rule(y);
    for (const item of items) {
      item.labels.forEach((lines, i) =>
        lines.forEach((line, j) =>
          text(line, (col[i] + col[i + 1]) / 2, y + 29 + j * 42, i === 0 ? bold : detail, ink, "center"),
        ),
      );
      item.row.sizes.forEach(({ size, qty }, i) => {
        const lineY = y + i * 42;
        text(size, (col[3] + col[4]) / 2, lineY + 29, normal, ink, "center");
        text(qty + " 双", (col[4] + right) / 2, lineY + 29, normal, ink, "center");
        if (i < item.row.sizes.length - 1) {
          g.beginPath();
          g.moveTo(col[3], lineY + 42);
          g.lineTo(right, lineY + 42);
          g.stroke();
        }
      });
      y += item.height;
      rule(y);
    }
    for (let empty = 0; empty < blankRows; empty++) {
      y += 42;
      rule(y);
    } // 只在纸张里补空格，不制造业务行或数量。
    if (last) {
      text("合计 " + (order.cartons ? order.cartons + " 箱 · " : "") + order.pairs + " 双", left + 10, y + 54, bold); // 补单、分享、下载均不输出任何价格。
      if (!order.paper?.footerDefined) text(SUPPLIER_ORDER_DEFAULT_FOOTER, left + 10, y + 86, "22px " + font, soft);
      notes.forEach((line, i) => text(line, left + 10, y + 121 + i * 33, detail, soft));
      foot.forEach((line, i) => text(line, left + 10, y + 121 + (notes.length + i) * 33, detail, ink));
      if (sealImage === true)
        drawSupplierSealOnCanvas(
          g,
          right - sealSize - 9,
          y + 16,
          sealSize,
          order.date,
          order.paper?.sealText,
          order.paper?.sealIssuer,
        );
      else if (sealImage) g.drawImage(sealImage, right - sealSize - 9, y + 16, sealSize, sealSize); // 多页单仅末页右下角盖章。
    }
    if (pages.length > 1) text(index + 1 + " / " + pages.length, right - 8, canvas.height - 20, detail, soft, "right");
    return {
      name: "supplier-order-" + safeNumber + "-" + (index + 1) + ".jpg",
      data: canvas.toDataURL("image/jpeg", 0.94),
      sealHit:
        last && sealImage
          ? {
              left: (right - sealSize - 9 + 36) / canvas.width,
              top: (y + 16 + 106) / canvas.height,
              width: (sealSize - 72) / canvas.width,
              height: 42 / canvas.height,
            }
          : null,
    };
  });
}

function renderStyledSupplierOrderPaper(order, sealImage = null, preview = false) {
  const width = 880,
    left = 44,
    right = 836; // 保留纸张单样式，留更多空间给每箱配码。
  const col = [left, 198, 346, 488, 630, right],
    font =
      order.paper?.paperLayout === 2
        ? '"Songti SC","Noto Serif CJK SC",SimSun,serif'
        : 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
  const modern = order.paper?.paperLayout === 2;
  const ink = modern ? "#181818" : "#241f1d",
    edge = modern ? "#888" : "#a68c82",
    soft = modern ? "#292929" : "#725f58",
    red = "#a71921"; // 票据的暖色细线，章仍复用系统原样。
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw Error("当前设备无法生成订货图片。");
  /** 按字体实际宽度折行，尺码很多或供货商名称很长也不会盖住金额。 */
  function wrap(text, style, limit) {
    measure.font = style;
    const result = [];
    let row = "";
    for (const char of String(text)) {
      if (row && measure.measureText(row + char).width > limit) {
        result.push(row);
        row = "";
      }
      row += char;
    }
    if (row) result.push(row);
    return result;
  }
  const normal = "29px " + font,
    detail = "26px " + font,
    bold = "bold 32px " + font;
  const styleConfig = modern ? (order.paper.styles ?? {}) : {};
  const fonts = {
    hei: '"SimHei","Noto Sans CJK SC",sans-serif',
    song: '"Songti SC","Noto Serif CJK SC",SimSun,serif',
    kai: '"Kaiti SC",KaiTi,serif',
    system: "system-ui,sans-serif",
  };
  const inks = { black: "#151515", gray: "#505050", red: "#a5252c" };
  const design = (key, fallback, align = "left", color = ink) => {
    const v = Object.hasOwn(styleConfig, key) ? styleConfig[key] : null;
    const number = parseInt(fallback.match(/\d+px/)?.[0] || "26", 10),
      size = [8, 9, 10, 11, 12, 14, 16, 18, 20].includes(v?.size) ? v.size * 3 : number;
    return {
      custom: !!v,
      size,
      font: v
        ? fallback.replace(/\d+px.*/, size + "px " + (Object.hasOwn(fonts, v.font) ? fonts[v.font] : font))
        : fallback,
      align: ["left", "center", "right"].includes(v?.align) ? v.align : align,
      ink: Object.hasOwn(inks, v?.ink) ? inks[v.ink] : color,
    };
  };
  const xpos = (align, l, r) => (align === "right" ? r : align === "center" ? (l + r) / 2 : l);
  const heads = {
    shop: design("shop", "bold 42px " + font, "center"),
    title: design("title", (modern ? "500 " : "bold ") + "38px " + font, "center", modern ? ink : "#79252d"),
  };
  const shopY = Math.max(61, heads.shop.size + 4),
    titleY = shopY + Math.max(45, heads.title.size + 5),
    shift = titleY - 106;
  const fields = ["model", "color", "boxes", "size", "pairs"];
  const fieldStyles = fields.map((key, i) => design(key, i === 0 ? bold : i < 3 ? detail : normal, "center"));
  const itemStep = Math.max(42, ...fieldStyles.map((c) => c.size + 8)),
    headerStep = Math.max(52, itemStep + 8);
  const infoRows = [
    [
      ["supplier", "供货商", order.supplier],
      ["number", "订货单号", order.number, true],
    ],
    [
      ["recipient", "收货人", order.recipient || "未填写"],
      ["phone", "联系电话", order.phone || "未填写"],
    ],
    [["address", "收货地址", order.address || "未填写"]],
    [["date", "订货日期", order.date], ...(order.arrival ? [["arrival", "希望到货", order.arrival]] : [])],
  ];
  const info = infoRows.map((cells) => {
    const colWidth = (right - left) / cells.length;
    return cells.map(([key, label, value, emphasis], index) => {
      const st = design(key, emphasis ? "bold 22px " + font : normal, "left", emphasis ? red : ink);
      const combined = st.custom,
        x = left + index * colWidth;
      return {
        label,
        x,
        x2: x + colWidth,
        combined,
        st,
        lines: wrap(combined ? label + "：" + value : value, st.font, colWidth - (combined ? 20 : 126)),
        step: Math.max(36, st.size + 7),
      };
    }); // 单号优先完整放在一行。
  });
  const infoHeight = info.reduce(
    (sum, cells) => sum + Math.max(...cells.map((cell) => Math.max(1, cell.lines.length) * cell.step)),
    0,
  );
  const rows = order.rows.map((row) => {
    const labels = [row.model, row.color, row.boxes ? row.boxes + " 箱" : "散双"].map((v, i) =>
      wrap(v, fieldStyles[i].font, col[i + 1] - col[i] - 15),
    );
    const variants = row.sizes.map(({ size, qty }) =>
      [size, qty + " 双"].map((v, i) => wrap(v, fieldStyles[i + 3].font, col[i + 4] - col[i + 3] - 15)),
    );
    const variantHeight = variants.reduce(
      (sum, v) => sum + Math.max(...v.map((lines) => lines.length), 1) * itemStep,
      0,
    );
    const height = Math.max(variantHeight, ...labels.map((x) => x.length * itemStep), itemStep);
    return { labels, variants, height };
  });
  const sealSize = 198; // 右下角章与备注分区，不盖内容。
  const noteDesign = design("supplier_note", detail, "left", soft),
    sumDesign = design("total", bold, "left");
  const noteRight = right - (sealImage ? sealSize + 30 : 0) - 8,
    noteStep = Math.max(33, noteDesign.size + 7);
  const notes = order.note ? wrap("给供货商的备注：" + order.note, noteDesign.font, noteRight - left - 10) : []; // 不输出内部备注。
  const footWidth = right - left - 14 - (sealImage ? sealSize + 30 : 0);
  const foot =
    modern && typeof order.paper.receiptFooter === "string"
      ? order.paper.receiptFooter
          .split("\n")
          .flatMap((line) => (wrap(line, detail, footWidth).length ? wrap(line, detail, footWidth) : [""]))
      : [];
  const tableTop = 196 + shift + infoHeight,
    pages = [];
  let page = [],
    used = 0;
  for (const row of rows) {
    if (page.length && used + row.height > 1000) {
      pages.push(page);
      page = [];
      used = 0;
    } // 按完整商品组换页，不切断配码。
    page.push(row);
    used += row.height;
  }
  pages.push(page);
  if (pages.length > 18) throw Error("订货明细太多，无法一次生成图片。");
  const safeNumber =
    String(order.number)
      .replace(/[^A-Za-z0-9-]/g, "")
      .slice(0, 40) || "preview";
  return pages.map((items, index) => {
    const last = index === pages.length - 1,
      filledHeight = headerStep + items.reduce((sum, r) => sum + r.height, 0);
    const footerHeight = last
      ? Math.max(
          160 + notes.length * noteStep + foot.length * 33 + Math.max(0, sumDesign.size - 32),
          sealImage ? sealSize + 57 : 0,
        )
      : 70;
    const paperHeight = Math.round(width * 1.414); // 竖长纸单，短单保留明细空行，长单按内容加高。
    const blankRows = modern ? 0 : Math.max(0, Math.ceil((paperHeight - tableTop - filledHeight - footerHeight) / 42));
    const tableHeight = filledHeight + blankRows * 42;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = tableTop + tableHeight + footerHeight;
    const g = canvas.getContext("2d");
    if (!g) throw Error("当前设备无法生成订货图片。");
    /** 输出单行，不拉伸文字。 */
    function text(value, x, y, style = normal, color = ink, align = "left") {
      g.font = style;
      g.fillStyle = color;
      g.textAlign = align;
      g.fillText(String(value), x, y);
    }
    g.fillStyle = "#fff";
    g.fillRect(0, 0, width, canvas.height);
    text(
      order.paper?.shopName || RECEIPT_SHOP_NAME,
      xpos(heads.shop.align, left, right),
      shopY,
      heads.shop.font,
      heads.shop.ink,
      heads.shop.align,
    );
    text("订货单", xpos(heads.title.align, left, right), titleY, heads.title.font, heads.title.ink, heads.title.align);
    text(
      preview
        ? "未保存 · 仅供预览"
        : order.paper?.environment === "formal" && mode === "cloud"
          ? "订货资料 · 请按明细配货"
          : "测试样单 · 请勿用于实际订货",
      width / 2,
      145 + shift,
      "23px " + font,
      red,
      "center",
    );
    g.fillStyle = edge;
    g.fillRect(left, 163 + shift, right - left, 1.3); // 细线分开店铺抬头与收货信息。
    let factsY = 195 + shift;
    for (const cells of info) {
      for (const cell of cells) {
        if (!cell.combined) text(cell.label, cell.x + 6, factsY, detail, soft);
        const x = cell.combined ? xpos(cell.st.align, cell.x + 8, cell.x2 - 8) : cell.x + 120;
        cell.lines.forEach((line, i) =>
          text(line, x, factsY + (cell.step - 36) + i * cell.step, cell.st.font, cell.st.ink, cell.st.align),
        );
      }
      factsY += Math.max(...cells.map((cell) => Math.max(1, cell.lines.length) * cell.step));
    }
    if (!modern) {
      g.fillStyle = "#f5ebe6";
      g.fillRect(left, tableTop, right - left, 52);
    } // 原销售单同款表头底色。
    ["型号", "颜色", "箱数", "尺码", "配码双数"].forEach((label, i) => {
      const st = fieldStyles[i];
      text(
        label,
        xpos(st.align, col[i] + 7, col[i + 1] - 7),
        tableTop + headerStep - 17,
        "bold " + detail,
        st.ink,
        st.align,
      );
    });
    g.strokeStyle = edge;
    g.lineWidth = 1.15;
    if (!modern)
      for (const x of col) {
        g.beginPath();
        g.moveTo(x, tableTop);
        g.lineTo(x, tableTop + tableHeight);
        g.stroke();
      }
    function rule(y) {
      if (modern) g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(left, y);
      g.lineTo(right, y);
      g.stroke();
      if (modern) g.setLineDash([]);
    }
    rule(tableTop);
    let y = tableTop + headerStep;
    rule(y);
    for (const item of items) {
      const draw = (lines, i, originY) => {
        const st = fieldStyles[i],
          x = xpos(st.align, col[i] + 7, col[i + 1] - 7);
        lines.forEach((line, j) => text(line, x, originY + itemStep - 13 + j * itemStep, st.font, st.ink, st.align));
      };
      item.labels.forEach((lines, i) => draw(lines, i, y));
      let sizeY = y;
      for (const [idx, v] of item.variants.entries()) {
        v.forEach((lines, i) => draw(lines, i + 3, sizeY));
        sizeY += Math.max(...v.map((lines) => lines.length), 1) * itemStep;
        if (idx < item.variants.length - 1) {
          g.beginPath();
          g.moveTo(col[3], sizeY);
          g.lineTo(right, sizeY);
          g.stroke();
        }
      }
      y += item.height;
      rule(y);
    }
    for (let empty = 0; empty < blankRows; empty++) {
      y += 42;
      rule(y);
    } // 只在纸张里补空格，不制造业务行或数量。
    if (last) {
      const sumShift = Math.max(0, sumDesign.size - 32);
      text(
        "合计 " + (order.cartons ? order.cartons + " 箱 · " : "") + order.pairs + " 双",
        xpos(sumDesign.align, left + 10, noteRight),
        y + 54 + sumShift,
        sumDesign.font,
        sumDesign.ink,
        sumDesign.align,
      ); // 补单、分享、下载均不输出任何价格。
      if (!order.paper?.footerDefined)
        text(SUPPLIER_ORDER_DEFAULT_FOOTER, left + 10, y + 86 + sumShift, "22px " + font, soft);
      notes.forEach((line, i) =>
        text(
          line,
          xpos(noteDesign.align, left + 10, noteRight),
          y + 121 + sumShift + i * noteStep,
          noteDesign.font,
          noteDesign.ink,
          noteDesign.align,
        ),
      );
      foot.forEach((line, i) =>
        text(line, left + 10, y + 121 + sumShift + notes.length * noteStep + i * 33, detail, ink),
      );
      if (sealImage === true)
        drawSupplierSealOnCanvas(
          g,
          right - sealSize - 9,
          y + 16,
          sealSize,
          order.date,
          order.paper?.sealText,
          order.paper?.sealIssuer,
        );
      else if (sealImage) g.drawImage(sealImage, right - sealSize - 9, y + 16, sealSize, sealSize); // 多页单仅末页右下角盖章。
    }
    if (pages.length > 1) text(index + 1 + " / " + pages.length, right - 8, canvas.height - 20, detail, soft, "right");
    return {
      name: "supplier-order-" + safeNumber + "-" + (index + 1) + ".jpg",
      data: canvas.toDataURL("image/jpeg", 0.94),
      sealHit:
        last && sealImage
          ? {
              left: (right - sealSize - 9 + 36) / canvas.width,
              top: (y + 16 + 106) / canvas.height,
              width: (sealSize - 72) / canvas.width,
              height: 42 / canvas.height,
            }
          : null,
    };
  });
}

function drawSupplierSealOnCanvas(g, x, y, diameter, date, sealText = "订货专用章", sealIssuer = SEAL_ISSUER) {
  g.save();
  g.translate(x + diameter / 2, y + diameter / 2);
  g.scale(diameter / 200, diameter / 200);
  g.strokeStyle = "#a71921";
  g.fillStyle = "#a71921";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(0, 0, 94, 0, Math.PI * 2);
  g.stroke();
  const issuer = Array.from(sealIssuer || SEAL_ISSUER);
  const arcStep = Math.min(0.27, 3.18 / Math.max(1, issuer.length - 1));
  // Keep full-width glyphs apart on longer custom names without changing the original stamp.
  const customIssuer = sealIssuer && sealIssuer !== SEAL_ISSUER,
    issuerRadius = customIssuer ? 74 : 70;
  const issuerSize = customIssuer ? Math.min(17, Math.floor(2 * issuerRadius * Math.sin(arcStep / 2) - 1)) : 17;
  for (const [i, ch] of issuer.entries()) {
    const angle = (i - (issuer.length - 1) / 2) * arcStep;
    g.save();
    g.rotate(angle);
    g.font = "bold " + issuerSize + 'px system-ui,"PingFang SC",serif';
    g.fillText(ch, 0, -issuerRadius);
    g.restore();
  }
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 10 : 24;
    if (i) g.lineTo(r * Math.cos(angle), r * Math.sin(angle));
    else g.moveTo(0, -24);
  }
  g.closePath();
  g.fill();
  g.font = '22px system-ui,"PingFang SC",serif';
  g.fillText(sealText, 0, 32, 122);
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-38, 50);
  g.lineTo(38, 50);
  g.stroke();
  g.font = "15px serif";
  g.fillText(date.replace(/-/g, "."), 0, 65);
  g.restore();
}

async function renderStampedSupplierOrderPaper(pending, preview = false) {
  const order = supplierOrderData(pending);
  if (pending.paper_snapshot?.kind === "supplier_order" && pending.paper_snapshot.paperLayout === 2)
    order.paper = pending.paper_snapshot;
  else if (mode !== "demo") order.paper = formalSupplierOrderPaper();
  check(
    (preview || pending.id) && order.number && /^\d{4}-\d{2}-\d{2}$/.test(order.date),
    "订货单尚未保存或缺少订货日期。",
  );
  if (order.paper?.noSeal === true) return renderSupplierOrderPaper(order, null, preview);
  if (order.paper?.sealIssuer && order.paper.sealIssuer !== SEAL_ISSUER) {
    return renderSupplierOrderPaper(order, true, preview);
  }
  try {
    const svg = receiptStamp(RECEIPT_SHOP_NAME, order.date, order.paper?.sealText || "订货专用章", !!order.paper);
    const seal = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("订货章图片无法加载。"));
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
    return renderSupplierOrderPaper(order, seal, preview);
  } catch (error) {
    return renderSupplierOrderPaper(order, true, preview); // 手机限制 SVG 时仍能生成带章的 JPEG。
  }
}

// tickets/supplier-order-settings
async function openTestOrderPaperSettings(host) {
  if (!ownerMode() || !host?.isConnected) return;
  const current = () => ownerMode() && dlg.open && host?.isConnected;
  try {
    const paper = await import("./fixed-paper-settings.js?v=order3");
    if (!current()) return;
    let base = paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order");
    const el = (tag, text) => {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const title = el("h3", "订货单票面设置"),
      notice = el("p", "保存后只用于新订货单；没有设置过时用默认样式。"),
      footerLabel = el("label", "票尾说明（可换行）"),
      footer = el("textarea"),
      issuerLabel = el("label", "印章外圈店名"),
      issuer = el("input"),
      sealLabel = el("label", "印章中间文字"),
      seal = el("input"),
      sample = el("div"),
      save = el("button", "保存订货单模板"),
      status = el("p");
    const legacyFooter = [SUPPLIER_ORDER_DEFAULT_FOOTER, base.receiptFooter].filter(Boolean).join("\n");
    footer.rows = 3;
    footer.maxLength = paper.paperFooterLimit("supplier_order");
    footer.value = base.footerDefined ? base.receiptFooter : legacyFooter;
    footerLabel.append(footer);
    issuer.maxLength = 18;
    issuer.value = base.sealIssuer || SEAL_ISSUER;
    issuerLabel.append(issuer);
    seal.maxLength = 12;
    seal.value = base.sealText || "订货专用章";
    sealLabel.append(seal);
    status.setAttribute("role", "status");
    title.id = "supplierOrderLayoutTitle";
    const stylesBox = el("section"),
      restore = el("button", "恢复默认样式");
    restore.type = "button";
    restore.className = "secondary";
    const rows = [];
    const orderGroups = [
      ["票头与单号", ["shop", "title", "supplier", "number", "date", "arrival"]],
      ["收货信息", ["recipient", "phone", "address"]],
      ["商品与合计", ["model", "color", "boxes", "size", "pairs", "total", "supplier_note"]],
    ];
    function selector(label, options, value) {
      const input = el("select");
      input.setAttribute("aria-label", label);
      for (const [key, text] of options) {
        const o = el("option", String(text));
        o.value = String(key);
        input.append(o);
      }
      input.value = String(value);
      return input;
    }
    function field(label, input) {
      const w = el("label");
      w.className = "order-style-label";
      w.append(el("span", label), input);
      return w;
    }
    for (const [label, fields] of orderGroups) {
      const section = el("section"),
        heading = el("h3", label),
        card = el("div");
      section.className = "ios-settings-group";
      card.className = "ios-settings-card";
      section.append(heading, card);
      for (const key of fields) {
        const name = paper.supplierStyleFields[key],
          conf = base.styles[key] ?? {};
        const font = selector(name + " 字体", Object.entries(paper.paperFonts), conf.font ?? "original");
        const size = selector(
          name + " 字号",
          paper.paperSizes.map((n) => [n, n || "默认"]),
          conf.size ?? 0,
        );
        const align = selector(name + " 对齐", Object.entries(paper.paperAligns), conf.align ?? "original");
        const ink = selector(name + " 颜色", Object.entries(paper.paperInks), conf.ink ?? "original");
        const row = el("details"),
          summary = el("summary"),
          main = el("span", name),
          state = el("span"),
          arrow = el("span", "›"),
          controls = el("div");
        summary.className = "ios-settings-row";
        main.className = "ios-settings-label";
        state.className = "ios-settings-tail";
        arrow.className = "ios-settings-arrow";
        arrow.setAttribute("aria-hidden", "true");
        controls.className = "order-style-fields";
        const showState = () => {
          const value =
            font.value === "original" && size.value === "0" && align.value === "original" && ink.value === "original"
              ? "默认"
              : "已调整";
          if (state.dataset.settingState !== value) {
            state.dataset.settingState = value;
            state.textContent = value;
          }
        };
        showState();
        controls.addEventListener("change", showState);
        controls.append(field("字体", font), field("字号", size), field("颜色", ink), field("对齐", align));
        summary.append(main, state, arrow);
        row.append(summary, controls);
        card.append(row);
        row.addEventListener("toggle", () => {
          if (row.open) for (const other of rows) if (other.row !== row) other.row.open = false;
        });
        rows.push({ key, font, size, align, ink, row, showState });
      }
      stylesBox.append(section);
    }
    const values = () => ({
      receiptFooter: footer.value,
      sealIssuer: issuer.value,
      sealText: seal.value,
      styles: Object.fromEntries(
        rows.map(({ key, font, size, align, ink }) => [
          key,
          { font: font.value, size: Number(size.value), align: align.value, ink: ink.value },
        ]),
      ),
    });
    const editor = el("section"),
      wordGroup = el("section"),
      wordCard = el("div"),
      actions = el("div"),
      previewGroup = el("section");
    editor.className = "ios-order-editor";
    editor.setAttribute("aria-labelledby", title.id);
    wordGroup.className = "ios-settings-group";
    wordCard.className = "ios-settings-card";
    issuerLabel.className = sealLabel.className = "order-style-label";
    footerLabel.className = "order-style-note";
    wordCard.append(issuerLabel, sealLabel, footerLabel);
    wordGroup.append(el("h3", "章字与票尾"), wordCard);
    notice.className = "meta";
    actions.className = "order-style-actions";
    status.className = "order-style-status";
    save.type = "button";
    actions.append(save, restore);
    previewGroup.className = "ios-settings-group";
    sample.className = "ios-settings-card order-style-preview";
    previewGroup.append(el("h3", "样单预览"), sample);
    editor.append(title, notice, wordGroup, actions, status, stylesBox, previewGroup);
    host.replaceChildren(editor);
    let draw = 0;
    const refresh = async () => {
      const revision = ++draw,
        order = purchaseDrafts(d)[0];
      if (!order) {
        sample.textContent = "暂无订货单可预览，可先在订货页看开单预览。";
        return;
      }
      try {
        const chosen = paper.updatePaperTemplate(
          d.shops[0]?.test_paper_settings,
          "supplier_order",
          base.version,
          values(),
        );
        const version = paper.paperTemplate(chosen, "supplier_order").version;
        const pages = await renderStampedSupplierOrderPaper(
          { ...order, paper_snapshot: paper.freezePaperAppearance(chosen, "supplier_order", version) },
          true,
        );
        if (!current() || revision !== draw) return;
        sample.replaceChildren(
          ...pages.map((page, i) => {
            const img = el("img"),
              wrap = el("div");
            img.className = "picking-image";
            img.src = page.data;
            img.alt = "订货单样式预览 第" + (i + 1) + "页";
            wrap.style.position = "relative";
            img.style.display = "block";
            img.style.width = "100%";
            wrap.append(img);
            if (page.sealHit) {
              const hit = el("button");
              hit.type = "button";
              hit.setAttribute("aria-label", "编辑预览章字");
              hit.style.cssText =
                "position:absolute;min-height:0;padding:0;background:transparent;left:" +
                page.sealHit.left * 100 +
                "%;top:" +
                page.sealHit.top * 100 +
                "%;width:" +
                page.sealHit.width * 100 +
                "%;height:" +
                page.sealHit.height * 100 +
                "%;";
              hit.onclick = () => {
                seal.focus();
                seal.select();
              };
              hit.ondblclick = hit.onclick;
              wrap.append(hit);
            }
            return wrap;
          }),
        );
      } catch (error) {
        if (current() && revision === draw) status.textContent = error.message;
      }
    };
    footer.onchange = issuer.onchange = seal.onchange = stylesBox.onchange = () => void refresh();
    restore.onclick = () => {
      for (const r of rows) {
        r.font.value = r.align.value = r.ink.value = "original";
        r.size.value = "0";
        r.showState();
      }
      status.textContent = "已恢复默认预览，点保存才生效。";
      void refresh();
    };
    save.onclick = async () => {
      if (save.disabled || !current()) return;
      save.disabled = true;
      try {
        if (syncPending)
          try {
            await syncPending;
          } catch {}
        if (!current()) return;
        const fixed = values();
        let failure = "";
        const ok = await act(
          () => {
            const shop = d.shops[0];
            check(shop, "账套未初始化。");
            shop.test_paper_settings = paper.updatePaperTemplate(
              shop.test_paper_settings,
              "supplier_order",
              base.version,
              fixed,
            );
          },
          (message) => {
            failure = message;
          },
          () => {},
          false,
        );
        if (!ok) throw Error(failure || "订货单模板未保存。");
        base = paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order");
        status.textContent = "已保存；已签发的订货单不变。";
        void refresh();
      } catch (error) {
        if (current()) status.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    };
    void refresh();
  } catch (error) {
    if (current()) host.textContent = error.message || "订货单设置暂时无法打开。";
  }
}

// tickets/warehouse-picking
function confirmWarehouseSent(data, id) {
  return atomic(data, (x) => {
    const sale = get(x, "sales", id);
    check(sale.status === "待发货" && sale.warehouse_notified_at, "订单已发货、取消或未加入队列");
    if (sale.wechat_sent_at) return id;
    const recordedAt = stamp(),
      events = x.notification_outbox.filter((n) => n.sale_id === id && n.event_type === "warehouse_request");
    for (const n of events) {
      if (n.status === "pending") {
        n.status = "sent_manual";
        n.sent_at = recordedAt;
        n.delivery_method = "manual_wechat_confirmation";
      }
    }
    sale.wechat_sent_at = recordedAt;
    return id;
  });
}

function warehousePickingAmountEnabled(data) {
  const shop = data?.shops?.[0]; // 与已存在的店铺设置选取方式一致。
  if (
    !ownerMode() ||
    !shop ||
    (mode !== "demo" && !Object.prototype.hasOwnProperty.call(shop, "warehouse_picking_amounts"))
  )
    return false; // 正式账套默认不向库房显示金额。
  // 库房、未登录和临时预览一律不读金额，正式入口不变。
  if (!Object.prototype.hasOwnProperty.call(shop, "warehouse_picking_amounts")) return true; // 现有店铺未配置时按店主确认的默认值。
  return shop.warehouse_picking_amounts === true; // 显式关闭或异常值保持脱敏。
}

function warehousePickingMoneyRows(data, id, enabled) {
  if (!enabled || !warehousePickingAmountEnabled(data))
    return [
      ["销售金额", "***"],
      ["累计实收", "***"],
      ["大写", "***"],
    ]; // 分享数据本身不含真实金额。
  let total = "待核对",
    actual = "未登记",
    words = "—"; // 缺数据时不把未登记误印为零元。
  try {
    const slip = receiptData(data, "sale", id); // 与销售热敏单使用同一份原单。
    const lines = slip?.lines; // 明细异常时不生成错误的销售合计。
    if (
      lines?.length &&
      lines.every(
        (item) =>
          Number.isSafeInteger(item.qty) &&
          item.qty > 0 &&
          item.price != null &&
          String(item.price).trim() !== "" &&
          Number.isFinite(Number(item.price)),
      )
    ) {
      const gross = lines.reduce((sum, item) => sum + item.qty * cents(item.price), 0); // 先用整数分计算。
      if (Number.isSafeInteger(gross)) total = (gross / 100).toFixed(2) + " 元"; // 合计值精确到分。
    }
    const paid = salesThermalReceived(data, id); // 沿用已入账、未冲销、非退款的累计实收。
    if (Number.isSafeInteger(paid)) {
      actual = (paid / 100).toFixed(2) + " 元"; // 实收与销售合计是独立的数据。
      words = salesThermalMoneyWords(paid) || "—"; // 大写只从实际收款生成。
    } else if (paid !== null) actual = "待核对"; // 异常流水不印凭证金额。
  } catch (err) {
    actual = "待核对";
  } // 历史原单异常仍能输出配货内容。
  return [
    ["销售金额", total],
    ["累计实收", actual],
    ["大写", words],
  ]; // 不输出单价、成本或毛利。
}

function openWarehousePickingAmountSettings(goBack) {
  if (!ownerMode() || saving || !d?.shops?.[0]) return; // 库房即使直接调用也进不了设置。
  dlg.oncancel = (event) => {
    if (event.target !== dlg) return;
    if (typeof goBack === "function") {
      event.preventDefault();
      if (!saving) goBack();
    }
  };
  const shop = d.shops[0],
    baseline = shop.warehouse_picking_amounts; // 检查保存前是否收到新的设置。
  dlg.innerHTML =
    '<div class="ios-management"><div class="ios-settings-head"><h2>微信配货单设置</h2>' +
    (typeof goBack === "function"
      ? '<button id="closePickingSettings" type="button" class="secondary">关闭（返回账票管理）</button>'
      : btn("关闭", "close")) +
    '</div><div class="ios-settings-card"><label class="ios-settings-row">' +
    managementIcon("money") +
    '<span class="ios-settings-label">显示实际金额</span><input type="checkbox" role="switch" class="ios-money-toggle" id="warehousePickingAmountsEnabled"' +
    (warehousePickingAmountEnabled(d) ? " checked" : "") +
    '></label></div><p class="notice">开启后，新生成的微信配货图片和复制文字会显示销售金额、累计实收及大写，收到转发的人都能看到。关闭后，这三项均显示 ***。库房账号的系统权限不变。</p><div class="actions"><button type="button" id="saveWarehousePickingAmounts">保存设置</button></div><p id="warehousePickingAmountsStatus" role="status" hidden></p></div>'; // 把信息披露范围在保存前说清。
  const close = dlg.querySelector("#closePickingSettings");
  if (close)
    close.onclick = () => {
      if (!saving) goBack();
    };
  const toggle = dlg.querySelector("#warehousePickingAmountsEnabled"),
    save = dlg.querySelector("#saveWarehousePickingAmounts"),
    status = dlg.querySelector("#warehousePickingAmountsStatus"); // 保存时只读取此弹窗的显式值。
  /** @param {string} message 设置保存进度；@returns {void} 仅更新当前窗。 */
  const report = (message) => {
    if (status.isConnected) {
      status.hidden = false;
      status.textContent = message;
    }
  }; // 已关闭时不重开弹窗。
  save.onclick = async () => {
    if (!ownerMode() || saving || save.disabled) return; // 与现有测试店主设置权限及双击保护一致。
    const next = toggle.checked; // 用布尔值保存，显式关闭不会恢复默认开。
    save.disabled = toggle.disabled = true; // 直到云端确认，不给重复提交。
    try {
      const ok = await act(
        () =>
          atomic(d, (data) => {
            const current = data.shops[0]; // 只改当前店铺一项配置，不改订单与库房角色数据。
            check(
              current?.id === shop.id && current.warehouse_picking_amounts === baseline,
              "配货单设置已被更新，请重新打开。",
            ); // 避免覆盖其他设备的更新。
            current.warehouse_picking_amounts = next; // 使用现有账套保存；不加表列。
          }),
        report,
        () => {},
        false,
      );
      if (ok && save.isConnected) {
        save.onclick = null; // 此窗持有旧设置，成功后重开以取得新版本。
        report(next ? "已开启。新生成的配货单会显示金额。" : "已关闭。新生成的配货单金额显示 ***。");
      }
    } finally {
      if (save.isConnected && save.onclick) {
        save.disabled = toggle.disabled = false;
      }
    } // 失败可保留当前值并重试。
  };
  if (!dlg.open) dlg.showModal(); // 从管理弹窗内打开时不重复调用 showModal。
  dlg.scrollTop = 0; // 从隐私提示处开始。
}

function warehousePickingPaperData(data, id) {
  const sale = get(data, "sales", id),
    customer = get(data, "customers", sale.customer_id); // 用订单实际收货资料及客户名称。
  const supplierForLot = lotSupplierLookup(data),
    suppliers = new Map(data.suppliers.map((s) => [s.id, s.name])); // 供货来源与原配货单保持一致。
  const groups = new Map(); // 同一规格但不同货品状态或供货来源不混发。
  for (const line of data.sale_lines) {
    if (line.sale_id !== id) continue; // 不把其他订单明细带到这张单。
    const supplier = supplierForLot(line.lot_id),
      key = JSON.stringify([line.variant_id, line.condition, supplier, supplier ? "" : line.lot_id]); // 供应商未知时保留批次边界。
    if (!groups.has(key)) {
      const variant = get(data, "variants", line.variant_id),
        product = get(data, "products", variant.product_id); // 型号、颜色、尺码独立取值。
      groups.set(key, {
        model: product.sku,
        name: product.name,
        color: variant.color,
        size: variant.size,
        condition: line.condition,
        supplier: suppliers.get(supplier),
        qty: 0,
      }); // 不向分享层传入金额、用户或账套凭证。
    }
    groups.get(key).qty += line.qty; // 同组汇总双数。
  }
  const items = [...groups.values()]; // 保持销售明细原有排列顺序。
  const date = sale.created_at ? fdate(sale.created_at) : "",
    number = orderNumber(sale); // 出库尚未发生，章内日期使用单据原开单日期。
  const time = date
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date(sale.created_at))
    : ""; // 与开单日期使用同一业务时区。
  const fields = [
    ["单号", number],
    ["开单时间", time || "未记录"],
    ["开单日期", date || "未记录"],
    ["状态", "待发货（非出库凭证）"],
    ["客户", customer.name],
    ["收货人", sale.recipient || customer.name],
    ["电话", sale.phone || "未填写"],
    ["地址", sale.delivery_address || "未填写"],
    ...(sale.picking_note ? [["配货备注", sale.picking_note]] : []),
  ]; // 收货电话保留卖家分享所需的既有信息。
  const amountsVisible = warehousePickingAmountEnabled(data); // 复制和图片共享同一份受控数据。
  const moneyRows = warehousePickingMoneyRows(data, id, amountsVisible); // 未获准时只生成星号。
  return {
    number,
    date,
    fields,
    items,
    amountsVisible,
    moneyRows,
    total: items.reduce((sum, item) => sum + item.qty, 0),
  }; // 页脚显示整单合计而不是页内数量。
}

function warehousePickingPaperText(paper) {
  const header = paper.fields.map(([label, value]) => label + "：" + value); // 与图片使用同一组业务字段。
  const rows = paper.items.map((item) =>
    [item.model, item.color, item.size + "码", item.qty + "双", item.condition, item.supplier]
      .filter(Boolean)
      .join(" / "),
  ); // 用分隔符，不依赖微信等宽字体。
  const moneyRows = paper.moneyRows.map(([label, value]) => label + "：" + value); // 复制的数据在构建 DTO 时已脱敏或授权。
  return ["【仓库配货单】", ...header, ...rows, "合计：" + paper.total + " 双", ...moneyRows].join("\n"); // 明确剪贴板是纯文字。
}

function warehousePickingWrap(g, value, width) {
  const lines = []; // 单元格值不通过截断解决窄纸问题。
  let row = ""; // 当前测量行。
  for (const ch of Array.from(String(value ?? "—"))) {
    if (row && g.measureText(row + ch).width > width) {
      lines.push(row); // 满行后开启下一行。
      row = ""; // 新行从当前字符起。
    }
    row += ch; // 不拆 UTF-16 代理对。
  }
  lines.push(row); // 允许缺省字段占一行。
  return lines;
}

async function renderWarehousePickingPaper(paper) {
  const canvasWidth = 720,
    left = 40,
    right = 680,
    lineHeight = 34,
    bodyFont = "25px " + WAREHOUSE_PICKING_FONT; // 按窄幅票据约束列宽。
  const measure = document.createElement("canvas").getContext("2d"); // 同一套字体测量行高。
  if (!measure) throw Error("无法生成配货单图片。"); // 保留复制文字入口。
  measure.font = bodyFont; // 按实际绘制字号换行。
  const fieldMap = new Map(paper.fields); // 纯文字与 JPEG 仍共享同一份数据。
  const fieldWidth = right - left,
    fieldGap = 16,
    rightColumnWidth = 300,
    leftColumnWidth = fieldWidth - rightColumnWidth - fieldGap; // 元信息分成两个独立栏。
  const fieldX = [left, left + leftColumnWidth + fieldGap]; // 地址可使用整张票据宽度。
  const fieldRows = [
    ["单号", "状态"],
    ["客户", "开单日期"],
    ["电话", "开单时间"],
  ]; // 参考纸质票据并排显示客户和日期、电话和时间。
  if (fieldMap.get("收货人") !== fieldMap.get("客户")) fieldRows.push(["收货人"]); // 与客户同名时不重复印。
  if (fieldMap.has("配货备注")) fieldRows.push(["配货备注"]);
  fieldRows.push(["地址"]); // 长地址单独成组并完整显示。
  const fieldHeight = 31; // 头部信息比商品明细略紧凑。
  const fields = fieldRows.map((keys) =>
    keys.map((key, index) => {
      const width = keys.length === 1 ? fieldWidth : index === 0 ? leftColumnWidth : rightColumnWidth; // 两列分别测宽，长文本不会挤进相邻列。
      const value = fieldMap.get(key) ?? "—"; // 历史缺值不回填当日信息。
      return warehousePickingWrap(measure, key === "状态" ? value : key + "：" + value, width); // 状态无需重复印标签。
    }),
  );
  const fieldsHeight = fields.reduce(
    (height, row) => height + Math.max(...row.map((cell) => cell.length)) * fieldHeight,
    0,
  ); // 根据每组最高列算高度。
  const widths = [231, 128, 116, 149],
    columns = [left + 2, left + 233, left + 361, right - 4]; // 型号、颜色、尺码、数量清晰分列。
  const items = paper.items.map((item) => {
    const cells = [item.model, item.color, item.size, item.qty].map((value, index) =>
      warehousePickingWrap(measure, value, widths[index] - 10),
    ); // 数据按各列宽折行。
    const extra = [item.name, item.condition, item.supplier].filter(Boolean).join(" · "); // 保留仓库核货需要的货品和来源。
    const sub = extra ? warehousePickingWrap(measure, extra, right - left - 12) : []; // 辅助信息放在所属行下方，不跟型号、颜色混写。
    const primaryLines = Math.max(...cells.map((cell) => cell.length)); // 行高由折行最多的主列决定。
    return { cells, sub, primaryLines, height: primaryLines * lineHeight + sub.length * lineHeight + 17 }; // 页内始终保持整行。
  });
  const chunks = [[]]; // 多页都保留单号、状态与四列标题。
  let used = 0; // 跟踪当前页明细高度。
  for (const row of items) {
    if (used && used + row.height > 1120) {
      chunks.push([]); // 约束单页高度便于手机分享与保存。
      used = 0; // 从新页重新累计。
    }
    chunks[chunks.length - 1].push(row); // 一组配货明细不拆成两页。
    used += row.height; // 按实际绘制行高计算。
  }
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paper.date ?? ""); // 历史缺开单日期不能冒用今日日期。
  const stamp = validDate
    ? await new Promise((resolve, reject) => {
        const img = new Image(); // 使用现有系统原单章，不另造图样。
        img.onload = () => resolve(img); // 完成后才允许图片分享。
        img.onerror = () => reject(Error("配货章无法加载。")); // 不悄悄分享一张没盖章的图片。
        img.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(receiptStamp(RECEIPT_SHOP_NAME, paper.date, WAREHOUSE_PICKING_STAMP)); // 含日期、星、店名和现有分隔线。
      })
    : null; // 无原日期时在落款处明确未盖章。
  const settlement = paper.moneyRows.flatMap(([label, value]) =>
    warehousePickingWrap(measure, label + "：" + value, right - left - 170),
  ); // 不借用章位，超长大写金额单独折行。
  const safeNumber =
    String(paper.number ?? "")
      .replace(/[^A-Za-z0-9-]/g, "")
      .slice(0, 40) || "order"; // 文件名不包含地址、电话或自由文本。
  return chunks.map((page, index) => {
    const last = index === chunks.length - 1,
      stampSize = 142,
      fieldsTop = 104,
      footerHeight = last
        ? Math.max(stamp ? stampSize + 26 : 0, 41 + lineHeight * (settlement.length + 1 + (stamp ? 0 : 1))) +
          (chunks.length > 1 ? 23 : 0)
        : 66; // 章放末页页脚，不覆盖总数和明细。
    const canvas = document.createElement("canvas"); // 每页独立生成 JPEG。
    canvas.width = canvasWidth; // 微信展示与下载使用相同宽度。
    canvas.height = fieldsTop + fieldsHeight + 55 + page.reduce((sum, row) => sum + row.height, 0) + footerHeight; // 不强设最小高度，合计与章贴着明细。
    const g = canvas.getContext("2d"); // 由同一个画布产生预览与分享源。
    if (!g) throw Error("无法生成配货单图片。"); // 空画布不对外分享。
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height); // 热敏票据的干净白底。
    g.fillStyle = "#242424";
    g.textBaseline = "top";
    g.textAlign = "center"; // 同一页抬头居中。
    g.font = "bold 34px " + WAREHOUSE_PICKING_FONT;
    g.fillText(RECEIPT_SHOP_NAME, canvas.width / 2, 18); // 真实店铺名称而非照片中的商户。
    g.font = "bold 37px " + WAREHOUSE_PICKING_FONT;
    g.fillText("仓库配货单", canvas.width / 2, 58); // 配货用途明确，不冒充销售小票。
    g.font = bodyFont;
    g.textAlign = "left"; // 顶部基本信息和正文统一字号。
    let y = fieldsTop; // 先排列单号、客户与物流字段。
    for (const row of fields) {
      row.forEach((cell, column) =>
        cell.forEach((text, line) => g.fillText(text, fieldX[column], y + line * fieldHeight)),
      ); // 对齐同组字段的首行。
      y += Math.max(...row.map((cell) => cell.length)) * fieldHeight; // 两列均写完后再开始下一组。
    }
    const rule = (top) => {
      g.strokeStyle = "#555";
      g.lineWidth = 1;
      g.setLineDash([6, 4]); // 轻量虚线区分票据信息和商品。
      g.beginPath();
      g.moveTo(left, top);
      g.lineTo(right, top);
      g.stroke();
      g.setLineDash([]); // 不给外框加粗。
    };
    rule(y + 1);
    y += 13; // 浅线下显示对齐表头。
    g.font = "bold " + bodyFont; // 表头与明细略作层次区分。
    ["型号", "颜色", "尺码", "双数"].forEach((value, column) => {
      g.textAlign = column === 3 ? "right" : "left"; // 数字右对齐，便于扫看。
      g.fillText(value, columns[column], y); // 表头与相同下方列对齐。
    });
    y += 42;
    g.font = bodyFont; // 预留表头与首行之间的阅读间距。
    for (const row of page) {
      row.cells.forEach((cell, column) => {
        g.textAlign = column === 3 ? "right" : "left"; // 数量与表头同一个右边界。
        cell.forEach((part, line) => g.fillText(part, columns[column], y + line * lineHeight)); // 长字段也留在自己的列内。
      });
      g.textAlign = "left";
      g.fillStyle = "#555"; // 货品来源附属信息降低视觉重量。
      row.sub.forEach((part, line) => g.fillText(part, left + 2, y + (row.primaryLines + line) * lineHeight)); // 与上一主行归为同一商品。
      g.fillStyle = "#242424";
      y += row.height; // 不让下一行覆盖上一行的补充信息。
    }
    rule(y);
    y += 15; // 数量合计与明细分隔。
    g.textAlign = "left"; // 总数放左下，章放右下。
    g.font = "bold 30px " + WAREHOUSE_PICKING_FONT;
    g.fillText(last ? "合计：" + paper.total + " 双" : "未完 · 见下页", left, y); // 仅末页给整单总数。
    if (last) {
      g.font = bodyFont; // 金额独立分区，无论开关状态都保留相同标签。
      settlement.forEach((part, index) => g.fillText(part, left, y + lineHeight * (index + 1))); // 在图像像素层只输出受控金额 DTO。
    }
    if (last && stamp) g.drawImage(stamp, right - stampSize, y, stampSize, stampSize); // 合计同区右侧放原章，留开文字且不加空白带。
    if (last && !stamp) g.fillText("缺开单日期，未盖章", left, y + lineHeight * (settlement.length + 1)); // 旧单缺日期不给虚假日期的章。
    if (chunks.length > 1) {
      g.font = bodyFont;
      const x = last ? right - 75 : left;
      g.fillText(index + 1 + " / " + chunks.length, x, canvas.height - 29); // 群里收到多张图也能按页码核对。
    }
    const data = canvas.toDataURL("image/jpeg", 0.94); // 缩放后保留文字的清晰度。
    if (!data.startsWith("data:image/jpeg;base64,")) throw Error("无法生成配货单图片。"); // 避免发送空白图。
    return { data, name: "picking-" + safeNumber + (chunks.length > 1 ? "-" + (index + 1) : "") + ".jpg" }; // 文件名与旧入口兼容。
  });
}

function savePickingNotice(data, id, confirmedWechat) {
  return atomic(data, (draft) => {
    const order = get(draft, "sales", id); // 以保存时的订单状态判断。
    check(order.status === "待发货" && order.delivery_address?.trim(), "订单已发货、取消或缺少收货地址"); // 不替作废或无地址订单入队。
    if (!order.warehouse_notified_at) notifyWarehouse(draft, id); // 已入队时避免重复创建通知。
    if (confirmedWechat) confirmWarehouseSent(draft, id); // 只有人工确认才写微信已发送。
    return id; // 两个标记在同一次账套保存中更新。
  });
}

function warehouseReminder(id) {
  const order = get(d, "sales", id); // 显示当前订单的配货单。
  if (order.status !== "待发货" || !order.delivery_address) return; // 保持原有权限和地址约束。
  // 正式入口保持原有布局与流程。
  let ticket = null,
    text = "",
    copyAvailable = true; // 即使票据不可用，也保留明确的系统通知操作。

  try {
    ticket = warehousePickingPaperData(d, id);
    text = warehousePickingPaperText(ticket);
  } catch (err) {
    ticket = null;
    copyAvailable = false;
  } // 生成数据失败时不回退到另一种未经金额设置处理的票据。
  // 正式入口继续用原有文本。
  let images = [],
    files = [],
    preparingTicket = !!ticket; // 图片失败时继续保留纯文字复制。
  const tr = (key) => interfaceLanguage.translate(key); // 保持界面语言入口一致。
  const confirmed = !!(order.warehouse_notified_at && order.wechat_sent_at); // 只有库房已入队且登记了微信，才能显示已完成。
  const state = confirmed
    ? "已通知库房 · 已登记微信群发送"
    : order.wechat_sent_at
      ? "已确认发到微信群"
      : order.warehouse_notified_at
        ? "已加入库房队列，未确认发微信"
        : "请选择通知方式"; // 重新打开时使用账套实际状态。
  const confirmationLabel = "确认已分享并通知库房"; // 说明点击后会做什么。
  const confirmMarkup =
    '<div id="pickingWeChatConfirm"' +
    (confirmed ? " hidden" : "") +
    '><p class="meta">确认配货单已在微信群发出后，再点下方按钮。重新打开这里也能确认。</p><button type="button" id="pickingSent" style="width:100%">' +
    e(tr(confirmationLabel)) +
    "</button></div>"; // 测试入口在票据预览上方操作，关闭再开也不丢。
  const moneyHint = ticket
    ? '<p class="notice" id="pickingMoneyState">' +
      e(
        tr(
          ticket.amountsVisible
            ? "本次分享图片和复制文字将包含销售金额和累计实收。"
            : "本次分享图片和复制文字的金额显示为 ***。",
        ),
      ) +
      "</p>"
    : ""; // 外发前让操作者确认本次图文的披露范围。
  dlg.innerHTML =
    '<div class="row"><h2>通知库房</h2>' +
    btn("关闭", "close") +
    '</div><div class="notice" id="pickingSentState">' +
    e(tr(state)) +
    "</div>" +
    moneyHint +
    '<div class="actions picking-primary"><button type="button" id="pickingShareImage">分享到微信群</button><button type="button" class="secondary" id="pickingCopy">复制到剪贴板</button><button type="button" class="secondary" id="pickingDirect">仅通知库房</button></div><p class="meta">仅通知库房：加入系统待发货队列，不发微信。</p><p id="pickingSentFeedback" role="status" aria-live="polite" class="notice" hidden></p>' +
    confirmMarkup +
    '<div id="pickingImages"></div><details class="purchase-detail-more"><summary>配货单文字</summary><textarea class="picking-preview" id="pickingPreview" readonly rows="9" spellcheck="false"></textarea></details>' +
    ""; // 测试入口把确认按钮放到预览前；正式入口仍由原操作显示。
  const preview = dlg.querySelector("#pickingPreview"),
    copy = dlg.querySelector("#pickingCopy"),
    share = dlg.querySelector("#pickingShareImage"),
    direct = dlg.querySelector("#pickingDirect"); // 保留原有分享、复制和系统通知入口。
  const status = dlg.querySelector("#pickingSentFeedback"),
    host = dlg.querySelector("#pickingImages"),
    confirmRow = dlg.querySelector("#pickingWeChatConfirm"),
    sentButton = dlg.querySelector("#pickingSent"),
    close = dlg.querySelector('[data-action="close"]'); // 确认操作与系统直接入队分别处理。
  preview.value = text; // 保留无法调用剪贴板时手动复制的途径。
  const report = (message) => {
    if (status.isConnected) {
      status.hidden = false;
      status.textContent = tr(message);
    }
  }; // 记录完成前不显示成功。
  if (!copyAvailable) {
    copy.disabled = share.disabled = true;
    report("暂时无法生成配货单，仍可仅通知库房。");
  } // 禁止分享或复制空白数据，不锁住正式通知动作。
  /** 以同一组 JPEG 生成预览与文件。@param {object[]} pages 已生成的图片。@returns {void} 只更新当前对话框。 */
  const loadPages = (pages) => {
    if (!host.isConnected) return; // 开着另一张单时不再写入之前的框。
    images = pages; // 预览使用完整的 JPEG。
    files = images.map(pickingImageFile); // 系统分享使用同样的 JPEG。
    if (files.some((file) => !file)) files = []; // 不分享缺页或转换失败的文件。
    images.forEach((item, n) => {
      const img = document.createElement("img"); // 微信不支持分享时可长按这个预览保存。
      img.className = "picking-image";
      img.alt = "配货单 " + (n + 1) + " / " + images.length;
      img.src = item.data; // 每页沿用源 JPEG。
      if (ticket) {
        img.classList.add("warehouse-ticket-paper");
        host.append(img);
      } // 窄票据显示本体，不复用采购卡片边框。
      else {
        const card = document.createElement("section");
        card.className = "picking-image-card";
        card.append(img);
        host.append(card);
      } // 正式入口保持原样。
    });
  };
  if (ticket) {
    renderWarehousePickingPaper(ticket)
      .then(loadPages)
      .catch(() => report("无法生成配货图片，可复制配货单文字。"))
      .finally(() => {
        preparingTicket = false;
      }); // 章加载完成后才提供可分享图。
  } else;
  copy.onclick = async () => {
    if (copy.disabled) return; // 防双点引起重复提示。
    copy.disabled = true;
    confirmRow.hidden = confirmed; // 复制只为手动发微信，不改通知状态。
    const copySuccess = !confirmed
      ? "配货单已复制。请到微信群粘贴发送，返回后点「确认已分享并通知库房」。"
      : "配货单已复制。需要发微信时，可到群里粘贴。"; // 手动复制时也明确下一步。
    try {
      if (typeof navigator.clipboard?.writeText === "function") {
        try {
          await navigator.clipboard.writeText(text);
          report(copySuccess);
          return;
        } catch (err) {}
      }
      preview.closest("details").open = true;
      preview.focus();
      preview.select(); // 旧浏览器中选中文字备用。
      let copied = false;
      try {
        copied = typeof document.execCommand === "function" && document.execCommand("copy");
      } catch (err) {}
      report(copied ? copySuccess : "已选中配货单文字，请使用手机菜单复制。");
    } finally {
      if (copy.isConnected) copy.disabled = false;
    } // 复制不入队、不写微信发送标记。
  };
  share.onclick = async () => {
    if (share.disabled) return; // 同时只打开一次系统分享。
    if (preparingTicket) {
      report("正在生成带章配货单，请稍候。");
      return;
    } // 不排队替用户打开分享，留住手机手势上下文。
    let canShare = false;
    try {
      canShare =
        files.length > 0 &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files });
    } catch (err) {}
    if (!canShare) {
      confirmRow.hidden = confirmed; // 手动从相册发送后也能确认。
      report(
        images.length
          ? "当前浏览器不能直接分享这些图片。可长按图片保存，或复制配货单到群里发送。"
          : "暂时无法生成图片，请复制配货单到群里发送。",
      );
      return; // 不因为浏览器不支持而自动改发文字或记录已发送。
    }
    share.disabled = true; // 从用户点击直接唤起分享菜单，不自动指定微信群。
    try {
      await navigator.share({ files }); // 若手机版支持，多张图从同一个按钮分享。
      confirmRow.hidden = confirmed; // 返回手机分享菜单本身不是微信送达凭据。
      report(
        confirmed
          ? "系统已通知库房，本次分享无需再次通知。"
          : "请在微信群确认已发出，再点「" + confirmationLabel + "」。",
      ); // 只提示，绝不自动入队。
      if (!confirmed && sentButton.isConnected && dlg.open) {
        dlg.scrollTop = 0;
        sentButton.focus({ preventScroll: true }); // 回到主要操作区，按钮不会被长预览挤到最下方。
      }
    } catch (err) {
      report(
        err?.name === "AbortError" ? "未完成分享，可重试或仅通知库房。" : "没有完成分享。可长按保存图片或复制配货单。",
      );
    } finally {
      if (share.isConnected) share.disabled = false;
    }
  };
  /**
   * 保存选择并收起对话框。
   * @param {boolean} withWechat - 是否已经由用户确认微信已发送。
   * @returns {Promise<void>} 失败时保留对话框。
   */
  async function submit(withWechat) {
    if (direct.disabled || !dlg.open) return; // 避免同时提交系统通知和微信确认。
    direct.disabled = sentButton.disabled = share.disabled = copy.disabled = true;
    if (close) close.disabled = true;
    report("正在保存…");
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!direct.isConnected || !dlg.open) return; // 等待期间关闭的页面不再保存。
      const current = get(d, "sales", id); // 重新读取同步之后的状态。
      check(current.status === "待发货" && current.delivery_address?.trim(), "订单已发货、取消或缺少收货地址"); // 已入队订单也需重新校验。
      const already = !!current.warehouse_notified_at && (!withWechat || !!current.wechat_sent_at);
      const saved =
        already ||
        (await act(
          () => savePickingNotice(d, id, withWechat),
          report,
          () => {},
          true,
        )) === true;
      if (!saved) {
        if (status.textContent === tr("正在保存…")) report("保存未确认，请稍后重试。");
        return;
      }
      if (dlg.open) dlg.close(); // “仅通知库房”不再要求经过分享确认。
      const cloud = document.getElementById("cloudStatus");
      if (cloud) cloud.textContent = tr(withWechat ? "已通知库房并登记微信发送" : "已加入库房待发货队列"); // 正确区分两条成功路径。
    } catch (err) {
      report(err?.message || "保存未确认，请稍后重试。");
    } finally {
      if (direct.isConnected) {
        direct.disabled = sentButton.disabled = false; // 失败时先恢复通知操作。
        share.disabled = copy.disabled = !copyAvailable; // 不启用缺票据的分享和复制。
      }
      if (close?.isConnected) close.disabled = false;
    }
  }
  direct.onclick = () => submit(false); // 只走系统待发货队列。
  sentButton.onclick = () => submit(true); // 从人工确认入口才记录微信已发送。
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0; // 进入此页本身没有副作用。
}
