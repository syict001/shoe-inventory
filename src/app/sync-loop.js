"use strict";

const saleTicketPreviewBusy = new WeakSet();

let syncing = !1,
  syncPending = null,
  pendingRefresh = !1,
  stockQuery = emptyStockQuery();

(setInterval(() => syncCloud(!0), 5e3),
  setInterval(() => void warehouseDeskTick(), 2e3),
  document.addEventListener("visibilitychange", () => {
    document.hidden || syncCloud(!0);
  }),
  window.addEventListener("online", () => syncCloud(!0)),
  dlg.addEventListener("close", () => syncCloud(!0)),
  (document.getElementById("account").onclick = async () => {
    if (!(saving || syncing)) {
      if (mode === "preview") {
        try {
          await V3Cloud.logout();
        } catch (err) {}
        authGate();
        return;
      }
      if (mode === "cloud") {
        if (cloudBlocked && !appConfirm("此次操作尚未确认保存，退出前建议同步。仍要退出？")) return;
        try {
          await V3Cloud.logout();
        } catch (e2) {
          V3Cloud.clear();
        }
      }
      authGate();
    }
  }),
  window.addEventListener("beforeunload", (ev) => {
    saving && (ev.preventDefault(), (ev.returnValue = ""));
  }));

let cartonColorSerial = 0;
