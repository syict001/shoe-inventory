"use strict";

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
  link.href = item.data;
  link.download = item.name;
  share.onclick = async () => {
    try {
      await navigator.share({ files }); // 发给谁由店主自己选
    } catch (err) {
      if (err.name !== "AbortError") showMessage(status, "分享没有完成，请长按图片保存或发送。");
    }
  };
  dlg.showModal();
  dlg.scrollTop = 0;
}
