"use strict";

function navWrite(state, replace = false) {
  navState = state;
  try {
    history[replace ? "replaceState" : "pushState"](state, "", location.href);
  } catch (err) {}
}

function navSnapshot(layer = "", depth = 0) {
  return {
    shoeNav: navSession,
    screen,
    filter: typeof filter === "string" ? filter : "all",
    shipFilter: shipFilterKey,
    returnFilter: returnView,
    layer,
    depth,
  };
}

function resetNavigation() {
  navClosePending = null;
  draftTouched = false;
  if (mode === "gate") {
    navSession = "";
    navState = null;
    return;
  }
  navSession = appRandomUUID();
  navWrite(navSnapshot("", 0), true);
}

function rememberScreen() {
  if (mode === "gate" || !navSession) return;
  if (!navState || navState.screen !== screen) {
    draftTouched = false;
    navWrite(navSnapshot("", (navState?.depth || 0) + 1));
    return;
  }
  if (
    !navState.layer &&
    ((screen === "records" && navState.filter !== filter) ||
      (screen === "ship" && navState.shipFilter !== shipFilterKey) ||
      (screen === "return" && navState.returnFilter !== returnView))
  ) {
    navWrite(navSnapshot("", navState.depth), true);
  }
}

function unsavedEntry() {
  return draftTouched && ["purchase", "sale"].includes(screen) && !["gate", "warehouse"].includes(mode);
}

function mayLeaveDraft() {
  return !unsavedEntry() || appConfirm("当前单据尚未保存，返回会丢弃未保存的输入。确定返回吗？");
}

function navigationDialog(view, layer) {
  if (!view || view.dataset.navBound) return;
  view.dataset.navBound = "1";
  const show = view.showModal.bind(view);
  view.showModal = function () {
    const wasOpen = view.open;
    show();
    if (!wasOpen && mode !== "gate" && navSession && navState?.layer !== layer) {
      navWrite(navSnapshot(layer, (navState?.depth || 0) + 1));
    }
  };
  view.addEventListener("close", () => {
    if (
      mode === "gate" ||
      view.open ||
      navClosePending === layer ||
      navState?.layer !== layer ||
      history.state?.shoeNav !== navSession
    )
      return;
    navClosePending = layer;
    try {
      history.back();
    } catch (err) {
      navClosePending = null;
      navWrite(navSnapshot("", Math.max(0, navState.depth - 1)), true);
    }
  });
}

function appBack() {
  const workLeave = document.getElementById("supplierWorkLeave");
  if (workLeave?.open && !saving) {
    workLeave.close();
    return;
  }
  if (saving) {
    appAlert("正在保存，请稍候再返回。", "note");
    return;
  }
  const wheel = document.getElementById("shoeSelectWheel");
  if (wheel?.open) {
    wheel.close();
    return;
  }
  const zoom = document.getElementById("textZoom");
  if (zoom?.open) {
    zoom.close();
    return;
  }
  if (!mayLeaveDialog()) return;
  if (dlg.open) {
    dlg.close();
    return;
  }
  if (mode === "gate") return;
  if (navState?.depth > 0 && history.state?.shoeNav === navSession) {
    history.back();
    return;
  }
  if (screen !== "home") route("home");
}
