"use strict";

// 销售单存成文件。不靠浏览器的打印功能：微信里和桌面图标打开时，它可能没有反应。
// 把屏幕上的票面照原位置画到图上，再装进 PDF；票面怎么排只有一份，不会两边不一样。
async function drawSaleTicket(article, { seal }) {
  const host = document.createElement("div"),
    copy = article.cloneNode(true),
    scale = 3;
  host.className = "ticket-file-host";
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
        r = el.getBoundingClientRect();
      for (const [side, y] of [
        ["Top", r.top],
        ["Bottom", r.bottom],
      ]) {
        const width = parseFloat(style["border" + side + "Width"]);
        if (!width || ["none", "hidden"].includes(style["border" + side + "Style"])) continue;
        c.strokeStyle = seal ? style["border" + side + "Color"] : "#000";
        c.lineWidth = width;
        c.setLineDash(style["border" + side + "Style"] === "dashed" ? [3, 2] : []);
        c.beginPath();
        c.moveTo(r.left - box.left, y - box.top + (side === "Top" ? width : -width) / 2);
        c.lineTo(r.right - box.left, y - box.top + (side === "Top" ? width : -width) / 2);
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
        if (ch.trim() && r.width) c.fillText(ch, r.left - box.left, r.top - box.top + (r.height * up) / (up + down));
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

// 一页、宽 80 毫米的 PDF，里面就是上面那张图
function ticketPdf(image) {
  const raw = atob(image.data.split(",")[1]),
    wide = 226.77,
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

async function openSaleTicketFile(seal) {
  const article = dlg.querySelector("#saleReceipt.sales-thermal");
  if (!article || saving) return;
  let image;
  try {
    image = await drawSaleTicket(article, { seal });
  } catch (err) {
    appAlert(err.message || "没有生成，请重试。");
    return;
  }
  if (!article.isConnected || !dlg.open) return;
  const name = (seal ? "销售单" : "小票") + "_" + beijingDateKey(new Date().toISOString()) + "_" + Date.now().toString(36),
    pdf = new File([ticketPdf(image)], name + ".pdf", { type: "application/pdf" }),
    shareable = canShareImages([pdf]),
    before = [...dlg.childNodes],
    link = URL.createObjectURL(pdf);
  const view = document.createElement("div");
  view.dataset.ticketFile = "";
  view.innerHTML =
    '<div class="row"><h2>' +
    (seal ? "销售单 PDF" : "小票") +
    '</h2><button data-use="ticketFile.back" type="button" class="secondary" data-ticket-back>返回</button></div><p class="notice">' +
    (inWeChat()
      ? "微信里不能存 PDF 或打印。长按下面的图片，可以保存或发给朋友；要 PDF，请用手机浏览器打开系统。"
      : shareable
        ? "点「分享 PDF」，可以发微信、存到文件，也可以选打印。"
        : "点「保存 PDF」，文件在下载里。") +
    '</p><div class="actions">' +
    (shareable ? '<button data-use="ticketFile.share" type="button" data-ticket-share>分享 PDF</button>' : "") +
    (inWeChat() ? "" : '<a data-use="ticketFile.save" class="picking-download" data-ticket-save download>保存 PDF</a>') +
    '</div><img alt="' +
    (seal ? "带章的销售单" : "小票") +
    '" class="ticket-file-image"><p class="meta" role="status"></p>';
  view.querySelector("img").src = image.data;
  const save = view.querySelector("[data-ticket-save]");
  if (save) {
    save.href = link;
    save.download = pdf.name;
  }
  view.querySelector("[data-ticket-back]").onclick = () => dlg.replaceChildren(...before);
  const share = view.querySelector("[data-ticket-share]");
  if (share)
    share.onclick = async () => {
      try {
        await navigator.share({ files: [pdf] });
      } catch (err) {
        if (err.name !== "AbortError") showMessage(view.querySelector("[role=status]"), "分享没有完成，请点「保存 PDF」。");
      }
    };
  dlg.replaceChildren(view);
  dlg.scrollTop = 0;
}

// 先用浏览器打印；一秒内没有动静，说明这里打印不了，改成给出小票文件
function printSaleTicket() {
  if (!dlg.querySelector("#saleReceipt.sales-thermal")) {
    window.print();
    return;
  }
  if (inWeChat()) {
    void openSaleTicketFile(false);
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
    if (!started && !document.hidden) void openSaleTicketFile(false);
  }, 1000);
}
