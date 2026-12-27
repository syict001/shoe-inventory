"use strict";

function validData(x) {
  return !!x && TABLES.every((t) => Array.isArray(x[t]));
}

function blankData() {
  const x = empty();
  x.shops.push({ id: SHOP, name: "我的档口", environment: "production" });
  return x;
}

function purchaseEntryLabel() {
  return "订货入库";
}

function lockUI(on) {
  ((saving = on), (root.inert = on), (nav.inert = on), (document.getElementById("account").disabled = on));
}

function act(fn, feedback, afterSave, renderAfter = true, { allowClosedMonths = false } = {}) {
  const report = feedback || ((message) => appAlert(message));
  if (mode !== "demo" && V3Cloud.loginDeadline() && Date.now() >= V3Cloud.loginDeadline()) {
    checkLoginDeadline();
    return;
  }
  if (saving || !d) {
    feedback && report("另一项保存尚未结束，请稍后再试");
    return;
  }
  if (syncing) {
    report("正在读取数据库，请稍后再点保存");
    return;
  }
  if (cloudBlocked) {
    (report("正在重新连接数据库，请稍后再试"), syncCloud(!0));
    return;
  }
  const wrongClock = clockBlock();
  if (wrongClock) {
    report(wrongClock);
    void checkClock();
    return;
  }
  let old;
  const store = mode === "demo" ? V3Demo : V3Cloud;
  try {
    ((old = appCloneData(d)), fn());
    if (!allowClosedMonths) checkClosedMonths(old, d);
  } catch (err) {
    (old && (d = old), report(err.message));
    return;
  }
  if (mode === "preview") {
    afterSave && afterSave();
    if (renderAfter) render();
    return Promise.resolve(!0);
  }
  const pressed = usage.claim(); // 是哪个保存按钮引起的，存好后记一次成功
  return (
    lockUI(!0),
    showCloudStatus("正在保存…"),
    store
      .save(d)
      .then(
        () => (
          usage.done(pressed),
          showCloudStatus(mode === "demo" ? "公开体验 · 已保存" : "已保存至云端"),
          afterSave && afterSave(),
          renderAfter && render(),
          !0
        ),
        (err) => (
          (d = old),
          (cloudBlocked = !0),
          showCloudStatus("保存未确认，正在自动恢复", true),
          feedback
            ? report(
                "保存未确认：" + String(err.message || "连接异常").replace(/。$/, "") + "。输入已保留，请核对后重试。",
              )
            : appAlert(
                String(err.message).replace(/。$/, "") + "。未确认的操作不会显示为成功，系统会自动重新读取，请核对。",
              ),
          afterSave || render(),
          err.loginLost && mode === "cloud" && lockLogin(true),
          !1
        ),
      )
      .finally(() => {
        (lockUI(!1), cloudBlocked && syncCloud(!0));
      })
  );
}

function startWork(next, data) {
  if (!validData(data)) throw Error("云端资料格式不正确");
  ((mode = next),
    (d = hydrateOrderNumbers(data)),
    (stockQuery = emptyStockQuery()),
    (pendingRefresh = !1),
    (screen = "home"),
    (cloudBlocked = !1),
    resetNavigation(),
    (document.getElementById("account").textContent = next === "preview" ? "退出预览" : "退出"),
    (document.getElementById("account").hidden = !1),
    (nav.hidden = !1),
    showCloudStatus(
      next === "cloud" ? "云端已连接" : next === "preview" ? "临时试用 · 退出不保留" : "公开体验 · 仅限虚构资料",
    ),
    render());
  if (ownerMode()) mountTestOwnerManagementButton();
  void checkFirstSaleTicketOwner();
}

function isEditing() {
  return (
    dlg.open ||
    ["purchase", "sale"].includes(screen) ||
    (root.contains(document.activeElement) && ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName))
  );
}

async function syncCloud(quiet = !0) {
  var _a, _b;
  if (mode === "warehouse") return syncWarehouse();
  if (mode === "gate" || mode === "preview" || saving || syncing || document.hidden || loginLocked()) return;
  syncing = !0;
  const activeMode = mode,
    store = mode === "demo" ? V3Demo : V3Cloud;
  try {
    syncPending = store.sync(mode === "cloud" || !cloudBlocked); // 正式账套断线后也只补变动
    const x = await syncPending;
    if (mode !== activeMode) return;
    if (x !== null) {
      if (!validData(x)) throw Error("云端格式异常");
      ((d = hydrateOrderNumbers(x)),
        (pendingRefresh = !0),
        screen === "sale" &&
          ((_b = (_a = document.getElementById("entry")) == null ? void 0 : _a.refreshDraftStock) == null ||
            _b.call(_a)));
    }
    ((cloudBlocked = !1), showCloudStatus(mode === "demo" ? "共享体验 · 自动更新" : "云端 · 自动更新"));
    pendingRefresh && !isEditing() && ((pendingRefresh = !1), refreshView());
  } catch (err) {
    if (mode === activeMode) {
      cloudBlocked = !0;
      showCloudStatus("连接异常 · 自动重试", true);
      if (err?.loginLost && mode === "cloud") lockLogin(true);
    }
  } finally {
    ((syncPending = null), (syncing = !1));
  }
}

function previewHasRecords() {
  return mode === "preview" && !!d && (d.purchases.length > 0 || d.sales.length > 0 || d.customers.length > 0);
}

function ownerMode() {
  return mode === "cloud" || mode === "preview" || mode === "demo";
}
