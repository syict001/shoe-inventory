"use strict";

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
