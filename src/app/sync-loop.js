"use strict";

const saleTicketPreviewBusy = new WeakSet();
let statementNamesWatch = null; // 客户对账名字按宽度省略，全程只用这一个监听
let firstSaleTicketOwner = false; // 当前账号是不是带初始票头的那一个

let syncing = !1,
  syncPending = null,
  pendingRefresh = !1,
  stockQuery = emptyStockQuery();

(setInterval(() => syncCloud(!0), 5e3),
  setInterval(() => void warehouseDeskTick(), 2e3),
  setInterval(() => void mallTick(), 3e3),
  document.addEventListener("visibilitychange", () => {
    document.hidden || (syncCloud(!0), checkClock());
  }),
  void checkClock(),
  setInterval(() => document.hidden || checkClock(), 30 * 60e3),
  window.addEventListener("online", () => syncCloud(!0)),
  dlg.addEventListener("close", () => syncCloud(!0)),
  (document.getElementById("account").onclick = async () => {
    if (!(saving || syncing)) {
      if (unsavedEntry() && !appConfirm("当前单据尚未保存，退出会丢弃已填的内容。确定退出吗？")) return;
      const leftDraft = unsavedEntry();
      if (mode === "preview") {
        if (previewHasRecords() && !appConfirm("试用时录的单没有保存，退出后就没有了。确定退出？")) return;
        try {
          await V3Cloud.logout();
        } catch (err) {}
        authGate();
        return;
      }
      if (mode === "cloud") {
        if (
          (cloudBlocked || !leftDraft) &&
          !appConfirm(
            cloudBlocked
              ? "此次操作尚未确认保存，退出前建议同步。仍要退出？"
              : remember.on()
                ? "确定退出？"
                : "退出后，要重新输入密码才能进来。确定退出？",
          )
        )
          return;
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
    (saving || previewHasRecords() || unsavedEntry() || (mode !== "gate" && dialogUnsaved())) &&
      (ev.preventDefault(), (ev.returnValue = ""));
  }));

let cartonColorSerial = 0;
