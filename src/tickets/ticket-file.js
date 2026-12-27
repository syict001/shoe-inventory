"use strict";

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
