"use strict";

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
