"use strict";

const frozenTicketMarkup = (() => {
  "use strict";
  /** Renderer for an already-issued sales-ticket layout. It never reads current configuration. */
  const publicWarehouseFields = new Set([
    "shop",
    "title",
    "number",
    "date",
    "customer",
    "recipient",
    "phone",
    "delivery_address",
    "sku",
    "color",
    "size",
    "quantity",
    "total_pairs",
    "stamp",
  ]);
  const fieldLabels = Object.freeze({
    shop: "档口",
    title: "标题",
    number: "销售单号",
    date: "日期",
    customer: "客户",
    recipient: "收货人",
    phone: "电话",
    delivery_address: "收货地址",
    sku: "型号",
    color: "颜色",
    size: "尺码",
    quantity: "双数",
    total_pairs: "合计双数",
    stamp: "销售专用章",
    unit_price: "单价",
    subtotal: "小计",
    total_amount: "总金额",
    received: "累计实收",
    paid_words: "大写",
    note: "备注",
  });
  const printFields = new Set([
    ...publicWarehouseFields,
    "unit_price",
    "subtotal",
    "total_amount",
    "received",
    "paid_words",
    "note",
  ]);
  const fonts = new Set(["original", "system", "hei", "song", "kai"]);
  const sizes = new Set([8, 9, 10, 11, 12, 14, 16, 18, 20]);
  const sides = new Set(["left", "center", "right"]);
  const orderZones = new Set(["sku", "color", "size", "quantity", "unit_price", "subtotal"]);
  const tailZones = new Set(["total_pairs", "total_amount", "received", "paid_words", "note", "stamp"]);
  const escape = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function frozenTicketMarkup(version, data, { warehouse = false, stamp = "", notice = "" } = {}) {
    if (
      !version ||
      !Number.isSafeInteger(version.version) ||
      version.version < 1 ||
      !Array.isArray(version.items) ||
      version.items.length > 100 ||
      !Array.isArray(data?.lines)
    )
      return null;
    const seen = new Set();
    const list = [];
    for (const i of version.items) {
      if (
        !i ||
        !fonts.has(i.font) ||
        !sizes.has(i.size) ||
        !sides.has(i.align) ||
        !Number.isInteger(i.order) ||
        i.order < 1 ||
        i.order > 100
      )
        return null;
      const fixed = i.kind === "fixed_text";
      if (warehouse && (fixed || !publicWarehouseFields.has(i.field))) continue;
      if (fixed && (!["head", "foot"].includes(i.zone) || typeof i.literal !== "string" || i.literal.length > 240))
        return null;
      if (!fixed && (i.kind !== "system_field" || !printFields.has(i.field) || seen.has(i.field))) return null;
      if (!fixed) seen.add(i.field);
      const name =
        warehouse || typeof i.name !== "string" || !i.name.trim() || i.name.length > 60 ? fieldLabels[i.field] : i.name;
      list.push({
        ...i,
        name,
        fixed,
        zone: fixed ? i.zone : orderZones.has(i.field) ? "columns" : tailZones.has(i.field) ? "foot" : "head",
      });
    }
    if (!["number", "sku", "quantity"].every((key) => list.some((i) => !i.fixed && i.field === key))) return null;
    list.sort((a, b) => a.order - b.order);
    const inks = new Set(["original", "black", "gray", "red"]);
    const attrs = (i) =>
      ' class="ticket-print-font-' +
      i.font +
      " ticket-print-size-" +
      i.size +
      " ticket-print-align-" +
      i.align +
      " ticket-print-ink-" +
      (!warehouse && inks.has(i.ink) ? i.ink : "original") +
      '"';
    const cell = (tag, i, value, scope = "") => "<" + tag + attrs(i) + scope + ">" + escape(value) + "</" + tag.split(" ")[0] + ">";
    const renderField = (i) => {
      if (i.fixed) return cell("p", i, i.literal);
      if (i.field === "stamp") return stamp; // Only the caller's existing trusted seal renderer supplies markup.
      const value = data[i.field];
      if (value === undefined || value === null || value === "") return "";
      return cell(
        i.field === "title" ? "h2" : i.field === "number" ? 'p data-ticket-number=""' : "p",
        i,
        i.field === "shop" || i.field === "title" ? value : (i.name ?? i.field) + "：" + value,
      );
    };
    const cols = list.filter((i) => i.zone === "columns");
    // Versioned print variant. Older receipts keep the earlier renderer and its styles.
    if (version.paperLayout === 2) {
      const byKey = (key) => list.find((i) => !i.fixed && i.field === key);
      const printKey = (key) => (byKey(key) ? renderField(byKey(key)) : "");
      const headers = list.filter((i) => i.zone === "head");
      const contactKeys = new Set(["customer", "recipient", "phone", "date"]);
      const firstContact = headers.findIndex((i) => contactKeys.has(i.field));
      const contacts =
        '<div class="ticket-paper-meta"><div>' +
        headers
          .filter((i) => ["customer", "recipient"].includes(i.field))
          .map(renderField)
          .join("") +
        "</div><div>" +
        headers
          .filter((i) => ["phone", "date"].includes(i.field))
          .map(renderField)
          .join("") +
        "</div></div>";
      // 电话印在店名和标题下面、单号上面
      const headNote = typeof version.headNote === "string" ? version.headNote.slice(0, 200).trim() : "";
      const ownHead = !warehouse && !!(headNote || version.shopTitle);
      const phones = !warehouse && headNote ? '<p class="ticket-paper-phones">' + escape(headNote) + "</p>" : "";
      const lastTitle = headers.reduce((n, i, at) => (["shop", "title"].includes(i.field) ? at : n), -1);
      const head =
        (lastTitle < 0 ? phones : "") +
        headers
          .map(
            (i, n) =>
              (n === firstContact ? contacts : contactKeys.has(i.field) ? "" : renderField(i)) +
              (n === lastTitle ? phones : ""),
          )
          .join("");
      const footer = typeof version.receiptFooter === "string" ? version.receiptFooter.slice(0, 240).trim() : "";
      const tail = list
        .filter(
          (i) =>
            i.zone === "foot" && !["total_pairs", "total_amount", "received", "paid_words", "stamp"].includes(i.field),
        )
        .map(renderField)
        .join("");
      const draftPaper = notice === "未保存 · 仅供预览";
      const payout = printKey("received") + printKey("paid_words");
      const delivery = data.delivery
        ? '<p class="ticket-paper-delivery">发货方式：' + escape(data.delivery) + "</p>"
        : "";
      const widths = { sku: 23, color: 14, size: 12, quantity: 11, unit_price: 19, subtotal: 21 };
      const sum = cols.reduce((n, i) => n + widths[i.field], 0) || 1;
      return (
        '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen ticket-paper-v2' +
        (draftPaper ? " sales-thermal-draft" : "") +
        (ownHead ? " ticket-paper-own-head" : "") +
        (!warehouse && version.paperSeal ? " ticket-paper-seal" : "") +
        (!warehouse && version.noNumber ? " ticket-paper-no-number" : "") + // 屏幕上仍显示单号，只是不印
        '">' +
        (notice ? '<small class="sales-thermal-draft-notice">' + escape(notice) + "</small>" : "") +
        head +
        "<table><colgroup>" +
        cols.map((i) => '<col style="width:' + ((100 * widths[i.field]) / sum).toFixed(3) + '%">').join("") +
        "</colgroup><thead><tr>" +
        cols.map((i) => cell("th", i, i.name, ' scope="col"')).join("") +
        "</tr></thead><tbody>" +
        data.lines.map((row) => "<tr>" + cols.map((i) => cell("td", i, row[i.field])).join("") + "</tr>").join("") +
        "</tbody></table>" +
        '<div class="ticket-paper-total">' +
        printKey("total_pairs") +
        printKey("total_amount") +
        "</div>" +
        (payout
          ? '<div class="ticket-paper-paid">' +
            payout +
            (draftPaper && data.draftBalance ? "<small>本单未收：" + escape(data.draftBalance) + "</small>" : "") +
            "</div>"
          : "") +
        delivery +
        tail +
        (byKey("stamp") && stamp ? '<div class="sales-thermal-stamp">' + stamp + "</div>" : "") +
        (!warehouse && footer ? '<p class="ticket-paper-footer">' + escape(footer) + "</p>" : "") +
        "</article>"
      );
    }
    return (
      '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen">' +
      (notice ? '<small class="sales-thermal-draft-notice">' + escape(notice) + "</small>" : "") +
      list
        .filter((i) => i.zone === "head")
        .map(renderField)
        .join("") +
      "<table><thead><tr>" +
      cols.map((i) => cell("th", i, i.name ?? i.field, ' scope="col"')).join("") +
      "</tr></thead><tbody>" +
      data.lines.map((row) => "<tr>" + cols.map((i) => cell("td", i, row[i.field])).join("") + "</tr>").join("") +
      "</tbody></table>" +
      list
        .filter((i) => i.zone === "foot")
        .map(renderField)
        .join("") +
      "</article>"
    );
  }
  return frozenTicketMarkup;
})();
