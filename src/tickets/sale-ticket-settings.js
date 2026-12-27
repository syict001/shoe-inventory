"use strict";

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
