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
  const files = [pickingImageFile(item)],
    shareable = canShareImages(files);
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>客户对账单</h2>' +
    btn("statement.imageClose", "关闭", "close") +
    "</div>" +
    imageSendHint(shareable) +
    '<div class="actions"><button data-use="statement.imageShare" type="button" data-share-statement>分享图片</button><a data-use="statement.imageSave" class="picking-download" download>保存图片</a></div><p class="notice" role="status" hidden></p><img class="picking-image" alt="客户对账单图片">';
  dlg.querySelector("img").src = item.data;
  const link = dlg.querySelector("a"),
    share = dlg.querySelector("[data-share-statement]"),
    status = dlg.querySelector("[role=status]");
  if (!shareable) share.remove(); // 点了也没用的按钮不显示
  if (inWeChat()) link.remove(); // 微信里点保存没有反应，用长按
  wireImageSave(link, item, status);
  share.onclick = async () => {
    try {
      await navigator.share({ files }); // 发给谁由店主自己选
    } catch (err) {
      showMessage(status, err.name === "AbortError" ? "没有分享。要发送请再点一次。" : "分享没有完成，请长按图片保存或发送。");
    }
  };
  dlg.showModal();
  dlg.scrollTop = 0;
}

// tickets/picking-share
function pickingImageFile(img) {
  try {
    const [, type, body] = img.data.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/) || []; // 对账单是 PNG，其余单据是 JPEG
    if (!body || typeof File !== "function") return null;
    const raw = atob(body),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new File([bytes], img.name, { type });
  } catch (err) {
    return null;
  }
}

function inWeChat() {
  return /MicroMessenger/i.test(navigator.userAgent);
}

/** 能不能弹出手机的分享菜单。不传文件时用一张空图试，决定要不要显示「分享图片」。微信里一律用长按。 */
function canShareImages(files) {
  try {
    const list = files || [new File([new Uint8Array(1)], "test.jpg", { type: "image/jpeg" })];
    return (
      !inWeChat() &&
      list.length > 0 &&
      list.every(Boolean) &&
      typeof navigator.share === "function" &&
      navigator.canShare({ files: list })
    );
  } catch (err) {
    return false;
  }
}

function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/**
 * 「保存图片」：苹果手机打开系统菜单，由用户选「存储图像」存进相册；安卓和电脑直接下载。
 * 浏览器不告诉我们最后存没存进去，所以只说去哪里核对，不说已保存。
 */
function wireImageSave(link, item, status) {
  link.href = item.data;
  link.download = item.name;
  link.onclick = async (ev) => {
    if (!isAppleMobile()) {
      showMessage(status, "已交给浏览器下载。请到相册或「下载」里核对；没找到就长按图片保存。", "note");
      return;
    }
    ev.preventDefault();
    const files = [pickingImageFile(item)];
    if (!canShareImages(files)) {
      showMessage(status, "这个浏览器不能直接保存，请长按下面的图片，选「存储到照片」。", "note");
      return;
    }
    if (link.dataset.busy) return;
    link.dataset.busy = "1";
    try {
      await navigator.share({ files });
      showMessage(status, "如果刚才选了「存储图像」，请到相册核对；没看到就长按图片保存。", "note");
    } catch (err) {
      showMessage(
        status,
        err.name === "AbortError"
          ? "没有保存。要保存请再点一次，在菜单里选「存储图像」。"
          : "没能打开保存菜单，请长按下面的图片保存。",
      );
    } finally {
      delete link.dataset.busy;
    }
  };
}

/** 图片上方那一句：告诉店主这台手机上怎么发。 */
function imageSendHint(shareable) {
  return (
    '<p class="notice image-send-hint" data-image-send-hint>' +
    (shareable
      ? "核对后点「分享图片」，再选微信好友或群。"
      : inWeChat()
        ? "核对后长按下面的图片，选择发送给朋友。"
        : "核对后先保存图片，再从微信发送。") +
    "</p>"
  );
}

// tickets/ticket-file
// 销售单、进货单、发货单、退货单存成文件。不靠浏览器的打印功能：微信里和桌面图标打开时，它可能没有反应。
// 把屏幕上的票面照原位置画到图上，再装进 PDF；票面怎么排只有一份，不会两边不一样。
async function drawReceipt(article, { seal }) {
  const host = document.createElement("div"),
    copy = article.cloneNode(true),
    scale = 3;
  host.className = "ticket-file-host" + (article.classList.contains("sales-thermal") ? "" : " ticket-file-wide");
  copy.classList.add("ticket-file-copy");
  if (copy.classList.contains("ticket-paper-no-number")) copy.querySelector("[data-ticket-number]")?.remove();
  if (!seal && !copy.classList.contains("ticket-paper-seal"))
    copy.querySelectorAll(".sales-thermal-stamp,.receipt-stamp").forEach((x) => x.remove());
  // 有的字是样式补上去的冒号，图上要自己写
  copy.querySelectorAll(".sales-thermal-paid>div:first-child b").forEach((x) => x.append("："));
  host.append(copy);
  dlg.append(host);
  try {
    await document.fonts?.ready;
    const box = copy.getBoundingClientRect(),
      canvas = document.createElement("canvas"),
      c = canvas.getContext("2d");
    if (!c || !box.width || !box.height) throw Error("无法生成文件");
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    c.scale(scale, scale);
    c.fillStyle = "#fff";
    c.fillRect(0, 0, box.width, box.height);
    c.textBaseline = "alphabetic";
    for (const el of copy.querySelectorAll("*")) {
      if (el.closest("svg")) continue;
      const style = getComputedStyle(el),
        r = el.getBoundingClientRect(),
        x1 = r.left - box.left,
        x2 = r.right - box.left,
        y1 = r.top - box.top,
        y2 = r.bottom - box.top;
      if (seal && style.backgroundColor !== "rgba(0, 0, 0, 0)") {
        c.fillStyle = style.backgroundColor;
        c.fillRect(x1, y1, r.width, r.height);
      }
      for (const side of ["Top", "Bottom", "Left", "Right"]) {
        const width = parseFloat(style["border" + side + "Width"]),
          half = width / 2;
        if (!width || ["none", "hidden"].includes(style["border" + side + "Style"])) continue;
        c.strokeStyle = seal ? style["border" + side + "Color"] : "#000";
        c.lineWidth = width;
        c.setLineDash(style["border" + side + "Style"] === "dashed" ? [3, 2] : []);
        c.beginPath();
        if (side === "Top" || side === "Bottom") {
          const y = side === "Top" ? y1 + half : y2 - half;
          c.moveTo(x1, y);
          c.lineTo(x2, y);
        } else {
          const x = side === "Left" ? x1 + half : x2 - half;
          c.moveTo(x, y1);
          c.lineTo(x, y2);
        }
        c.stroke();
      }
    }
    // 逐字按浏览器排好的位置写，换行、对齐都和屏幕上一样
    const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT),
      range = document.createRange();
    while (walk.nextNode()) {
      const node = walk.currentNode,
        el = node.parentElement;
      if (!node.data.trim() || el.closest("svg")) continue;
      const style = getComputedStyle(el);
      c.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      c.fillStyle = seal ? style.color : "#000";
      const size = c.measureText("国"),
        up = size.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * 0.88,
        down = size.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * 0.12;
      let at = 0;
      for (const ch of node.data) {
        range.setStart(node, at);
        range.setEnd(node, (at += ch.length));
        const r = range.getBoundingClientRect();
        if (!ch.trim() || !r.width) continue;
        const spare = Math.max(0, r.width - c.measureText(ch).width) / 2; // 等宽数字：窄的字放在格子中间
        c.fillText(ch, r.left - box.left + spare, r.top - box.top + (r.height * up) / (up + down));
      }
    }
    for (const svg of copy.querySelectorAll("svg.receipt-stamp")) {
      const r = svg.getBoundingClientRect(),
        image = new Image();
      await new Promise((done, fail) => {
        image.onload = done;
        image.onerror = () => fail(Error("印章没有画出来，请重试。"));
        image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      });
      c.filter = seal ? "none" : "grayscale(1)";
      c.drawImage(image, r.left - box.left, r.top - box.top, r.width, r.height);
      c.filter = "none";
    }
    return { data: canvas.toDataURL("image/jpeg", 0.94), width: canvas.width, height: canvas.height };
  } finally {
    host.remove();
  }
}

// 一页的 PDF，里面就是上面那张图；小票宽 80 毫米，其他单据宽 148 毫米
function ticketPdf(image, wide) {
  const raw = atob(image.data.split(",")[1]),
    high = ((wide * image.height) / image.width).toFixed(2),
    draw = "q " + wide + " 0 0 " + high + " 0 0 cm /I Do Q",
    parts = [
      "<</Type/Catalog/Pages 2 0 R>>",
      "<</Type/Pages/Kids[3 0 R]/Count 1>>",
      "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + wide + " " + high + "]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>",
      "<</Type/XObject/Subtype/Image/Width " +
        image.width +
        "/Height " +
        image.height +
        "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " +
        raw.length +
        ">>stream\n" +
        raw +
        "\nendstream",
      "<</Length " + draw.length + ">>stream\n" + draw + "\nendstream",
    ];
  let text = "%PDF-1.4\n";
  const starts = parts.map((part, i) => {
    const start = text.length;
    text += i + 1 + " 0 obj\n" + part + "\nendobj\n";
    return start;
  });
  const table = text.length;
  text +=
    "xref\n0 6\n0000000000 65535 f \n" +
    starts.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("") +
    "trailer<</Size 6/Root 1 0 R>>\nstartxref\n" +
    table +
    "\n%%EOF";
  return Uint8Array.from(text, (x) => x.charCodeAt(0));
}

async function openReceiptFile(seal) {
  const article = dlg.querySelector("#saleReceipt");
  if (!article || saving) return;
  let image;
  try {
    image = await drawReceipt(article, { seal });
  } catch (err) {
    appAlert(err.message || "没有生成，请重试。");
    return;
  }
  if (!article.isConnected || !dlg.open) return;
  const thermal = article.classList.contains("sales-thermal"),
    title = thermal && !seal ? "小票" : article.querySelector("h2")?.textContent.trim() || "单据",
    name = title + "_" + beijingDateKey(new Date().toISOString()) + "_" + Date.now().toString(36),
    pdf = new File([ticketPdf(image, thermal ? 226.77 : 419.53)], name + ".pdf", { type: "application/pdf" }),
    shareable = canShareImages([pdf]),
    // 苹果手机从桌面图标打开时，下载链接可能没反应，或打开后回不来；能用系统菜单就只给系统菜单
    menuOnly = shareable && isAppleMobile(),
    before = [...dlg.childNodes],
    link = URL.createObjectURL(pdf);
  const view = document.createElement("div");
  view.dataset.ticketFile = "";
  view.innerHTML =
    '<div class="row"><h2>' +
    e(title) +
    ' PDF</h2><button data-use="ticketFile.back" type="button" class="secondary" data-ticket-back>返回</button></div><p class="notice">' +
    (inWeChat()
      ? "微信里不能存 PDF 或打印。长按下面的图片，可以保存或发给朋友；要 PDF，请用手机浏览器打开系统。"
      : menuOnly
        ? "点「保存或分享 PDF」，在菜单里选「存储到“文件”」，也可以发微信或打印。"
        : shareable
        ? "点「分享 PDF」，可以发微信、存到文件，也可以选打印。"
        : "点「保存 PDF」，文件在下载里。") +
    '</p><div class="actions">' +
    (shareable ? '<button data-use="ticketFile.share" type="button" data-ticket-share>' + (menuOnly ? "保存或分享 PDF" : "分享 PDF") + "</button>" : "") +
    (inWeChat() || menuOnly ? "" : '<a data-use="ticketFile.save" class="picking-download" data-ticket-save download>保存 PDF</a>') +
    '</div><img alt="' +
    e(title) +
    '" class="ticket-file-image"><p class="meta" role="status"></p>';
  view.querySelector("img").src = image.data;
  const save = view.querySelector("[data-ticket-save]");
  if (save) {
    save.href = link;
    save.download = pdf.name;
  }
  view.querySelector("[data-ticket-back]").onclick = () => dlg.replaceChildren(...before);
  if (save)
    save.onclick = () =>
      showMessage(view.querySelector("[role=status]"), "已交给浏览器下载，请到「下载」里核对。", "note");
  const share = view.querySelector("[data-ticket-share]");
  if (share)
    share.onclick = async () => {
      const status = view.querySelector("[role=status]");
      if (share.disabled) return;
      share.disabled = true;
      try {
        await navigator.share({ files: [pdf] });
        showMessage(status, "如果刚才选了保存，请到「文件」里核对。", "note");
      } catch (err) {
        showMessage(
          status,
          err.name === "AbortError"
            ? "没有保存或发送。需要的话再点一次。"
            : menuOnly
              ? "没能打开菜单，请长按下面的图片保存或发送。"
              : "分享没有完成，请点「保存 PDF」。",
        );
      } finally {
        share.disabled = false;
      }
    };
  dlg.replaceChildren(view);
  dlg.scrollTop = 0;
}

// 先用浏览器打印；一秒内没有动静，说明这里打印不了，改成给出小票文件
function printReceipt() {
  if (!dlg.querySelector("#saleReceipt")) {
    window.print();
    return;
  }
  if (inWeChat()) {
    void openReceiptFile(false);
    return;
  }
  let started = false;
  const mark = () => (started = true);
  window.addEventListener("beforeprint", mark, { once: true });
  try {
    window.print();
  } catch {}
  setTimeout(() => {
    window.removeEventListener("beforeprint", mark);
    if (!started && !document.hidden) void openReceiptFile(false);
  }, 1000);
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
    btn("receipt.detail", "返回详情", "detail:" + kind + ":" + id) +
    btn("receipt.print", markup.includes("sales-thermal") ? "打印小票" : "打印", "receipt-print", "") +
    btn("receipt.pdf", markup.includes("receipt-stamp") ? "存 PDF（带章）" : "存 PDF", "receipt-pdf") +
    "</div>" +
    btn("receipt.close", "关闭", "close") +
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
  if (state && Array.isArray(state.rows) && Array.isArray(state.templates)) return state;
  return mode === "cloud" && firstSaleTicketOwner ? firstSaleTicketSettings() : { rows: [], templates: [] };
}

async function checkFirstSaleTicketOwner() {
  firstSaleTicketOwner = false;
  if (mode !== "cloud" || !SALE_TICKET_FIRST_ACCOUNT) return;
  const mark = await V3Cloud.accountMark().catch(() => "");
  firstSaleTicketOwner = mode === "cloud" && mark === SALE_TICKET_FIRST_ACCOUNT;
}

// 初始设置：和「账票管理 → 销售单」的默认版式一样，加上票头电话，不印印章和单号。编号固定，每次读到的都相同
function firstSaleTicketSettings() {
  const rows = [
    ["shop", "店名", 11, "center"],
    ["title", "销售单", 11, "center"],
    ["number", "销售单号", 8, "left"],
    ["customer", "客户", 9, "left"],
    ["recipient", "收货人", 8, "left"],
    ["phone", "电话", 8, "right"],
    ["date", "开单日期", 8, "right"],
    ["delivery_address", "地址", 8, "left"],
    ["sku", "型号", 8, "left"],
    ["color", "颜色", 8, "center"],
    ["size", "尺码", 8, "center"],
    ["quantity", "双数", 8, "right"],
    ["unit_price", "单价", 8, "right"],
    ["subtotal", "小计", 8, "right"],
    ["total_pairs", "合计双数", 8, "left"],
    ["total_amount", "销售金额", 8, "right"],
    ["received", "累计实收", 10, "left"],
    ["paid_words", "实收大写", 10, "left"],
    ["note", "备注", 8, "left"],
    ["stamp", "销售专用章", 10, "right"],
  ].map(([field, name, size, align], i) => ({
    id: "first-" + field,
    kind: "system_field",
    field,
    name,
    order: i + 1,
    font: "original",
    size,
    align,
    archived: false,
  }));
  const items = rows
    .filter((row) => !["delivery_address", "note"].includes(row.field))
    .map(({ archived, ...row }) => ({ ...row, ink: "original", visible: true }));
  return {
    rows,
    templates: [
      {
        id: "first-sale-ticket",
        name: "销售单",
        default: true,
        archived: false,
        version: 1,
        receiptFooter: "",
        sealText: "",
        shopTitle: SALE_TICKET_FIRST_SHOP,
        headNote: SALE_TICKET_FIRST_PHONES,
        noNumber: true,
        items,
      },
    ],
    paperLayout: 2,
  };
}

function hasSharedSaleTicketSettings() {
  return ownerMode() && readSharedSaleTicketSettings().templates.length > 0;
}

async function launchSharedSaleTicketReview(form, draft, photo, proceed) {
  if (!hasSharedSaleTicketSettings() || saleTicketPreviewBusy.has(form)) return;
  saleTicketPreviewBusy.add(form);
  try {
    const ticket = await import("./ticket-settings.js?v=seal1");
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
    (warehouse && deliveryPlace(order) ? "<div>收货地址：" + e(deliveryPlace(order)) + "</div>" : "");
  // 只有销售记录写明自提才显示；微信通知途径、地址、运单状态都不是交货方式。
  const delivery =
    typeof order.delivery_method === "string" && order.delivery_method.trim()
      ? '<div class="sales-thermal-delivery">交货方式：' + e(order.delivery_method.trim()) + "</div>"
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
      shop: (!warehouse && slip.ticket_layout.shopTitle) || RECEIPT_SHOP_NAME,
      title: "销售单",
      number: draft ? "保存后生成" : slip.number,
      date: draft ? "" : slip.date + (originalTime ? " " + originalTime : ""),
      customer: slip.party,
      recipient: order.recipient !== slip.party ? order.recipient : "",
      phone: order.phone,
      delivery_address: warehouse ? deliveryPlace(order) : (slip.delivery_address ?? order.delivery_address),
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
    const ownSeal =
      slip.ticket_layout.paperLayout === 2 &&
      !warehouse &&
      !draft &&
      /^\d{4}-\d{2}-\d{2}$/.test(slip.date) &&
      typeof slip.ticket_layout.sealText === "string" &&
      slip.ticket_layout.sealText.trim();
    const printedSeal = ownSeal
      ? receiptStamp(RECEIPT_SHOP_NAME, slip.date, Array.from(ownSeal).slice(0, 12).join(""), true)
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
    ["交货方式", isPickup(order) ? "客户自提" : "发货"],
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
  const styleConfig = modern ? (order.paper.styles ?? {}) : {},
    styled = Object.keys(styleConfig).length > 0; // 店主改过字体字号的，每格留白略有不同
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
      wrap(v, fieldStyles[i].font, col[i + 1] - col[i] - (styled ? 15 : 20)),
    );
    const variants = row.sizes.map(({ size, qty }) =>
      [size, qty + " 双"].map((v, i) => wrap(v, fieldStyles[i + 3].font, col[i + 4] - col[i + 3] - 15)),
    );
    const variantHeight = variants.reduce(
      (sum, v) => sum + Math.max(...v.map((lines) => lines.length), 1) * itemStep,
      0,
    );
    const body = Math.max(variantHeight, ...labels.map((x) => x.length * itemStep), itemStep);
    const price = row.cost ? "每双进价 " + fmt(row.cost / 100) + " · 小计 " + fmt(row.amount / 100) : "";
    return { labels, variants, body, price, height: body + (price ? itemStep : 0) };
  });
  const sealSize = 198; // 右下角章与备注分区，不盖内容。
  const noteDesign = design("supplier_note", detail, "left", soft),
    sumDesign = design("total", bold, "left");
  const noteRight = right - (sealImage ? sealSize + 30 : 0) - 8,
    noteStep = Math.max(33, noteDesign.size + 7);
  const footWidth = right - left - 14 - (sealImage ? sealSize + 30 : 0);
  const notes = order.note
    ? wrap("给供货商的备注：" + order.note, noteDesign.font, styled ? noteRight - left - 10 : footWidth)
    : []; // 不输出内部备注。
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
      if (item.price) {
        rule(y + item.body);
        g.fillStyle = "#fff"; // 金额占一整行，盖掉这一行里的竖线
        g.fillRect(left + 2, y + item.body + 2, right - left - 4, itemStep - 4);
        text(item.price, right - 12, y + item.body + itemStep - 13, detail, ink, "right");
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
        "合计 " +
          (order.cartons ? order.cartons + " 箱 · " : "") +
          order.pairs +
          " 双" +
          (order.fen ? " · " + fmt(order.fen / 100) : ""),
        xpos(sumDesign.align, left + 10, noteRight),
        y + 54 + sumShift,
        sumDesign.font,
        sumDesign.ink,
        sumDesign.align,
      );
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
    save.dataset.use = "orderTicket.save";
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
    restore.dataset.use = "orderTicket.reset";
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
        summary.dataset.use = "orderTicket.item";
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
    let saved = JSON.stringify(values());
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
    // 改过又没保存就标出来，关闭、Esc、返回键和刷新网页都会先问（见 app/dialog-guard.js）
    const markChanged = () => editor.toggleAttribute("data-changed", JSON.stringify(values()) !== saved);
    editor.addEventListener("input", markChanged);
    editor.addEventListener("change", markChanged);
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
              hit.dataset.use = "orderTicket.seal";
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
        if (current() && revision === draw) showMessage(status, error.message);
      }
    };
    footer.onchange = issuer.onchange = seal.onchange = stylesBox.onchange = () => void refresh();
    restore.onclick = () => {
      for (const r of rows) {
        r.font.value = r.align.value = r.ink.value = "original";
        r.size.value = "0";
        r.showState();
      }
      markChanged();
      showMessage(status, "已恢复默认预览，点保存才生效。");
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
        saved = JSON.stringify(fixed);
        markChanged(); // 保存途中又改的，仍算没保存
        base = paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order");
        showMessage(status, "已保存；已签发的订货单不变。");
        void refresh();
      } catch (error) {
        if (current()) showMessage(status, error.message);
      } finally {
        save.disabled = false;
      }
    };
    void refresh();
  } catch (error) {
    if (current()) host.textContent = error.message || "订货单设置暂时无法打开。";
  }
}
