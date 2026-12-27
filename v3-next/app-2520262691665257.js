"use strict";
// app/layout
function refreshView() {
  if (screen === "finance") {
    financePage();
    return;
  }
  const keys = [...root.querySelectorAll("input[id],select[id]")]
      .filter((x) => x.type !== "file")
      .map((x) => [x.id, x.value]),
    y = window.scrollY;
  render();
  for (const [id, value] of keys) {
    const el = document.getElementById(id);
    el &&
      ((el.value = value),
      el.dispatchEvent(new Event("change")),
      el.tagName === "INPUT" && el.dispatchEvent(new Event("input")));
  }
  window.scrollTo(0, y);
}

function primaryNavItems() {
  return mode === "warehouse"
    ? items.filter(([key]) => ["home", "ship", "stock"].includes(key))
    : [...items, ["records", "≡", "业务记录"]];
}

function compactMainTitle(title, actions = "") {
  return (
    '<h1 class="main-title-accessible">' +
    e(title) +
    "</h1>" +
    (actions ? '<div class="actions main-remaining-actions">' + actions + "</div>" : "")
  );
}

function head(t, extra = "", className = "") {
  return (
    '<div class="top' +
    (className ? " " + className : "") +
    '"><div class="page-title">' +
    (screen !== "home" && !primaryNavItems().some(([key]) => key === screen)
      ? btn("nav.back", "返回", "back", "secondary page-back")
      : "") +
    "<h1>" +
    e(t) +
    "</h1></div>" +
    extra +
    "</div>"
  );
}

function field(name, label2, type = "text", extra = "") {
  return "<label>" + e(label2) + '<input name="' + e(name) + '" type="' + type + '" ' + extra + "></label>";
}

function card(title, status, sub, actions) {
  return (
    '<article class="record"><div class="row"><h3>' +
    e(title) +
    "</h3>" +
    (status ? '<span class="status ' + (status.startsWith("待") ? "pending" : "") + '">' + e(status) + "</span>" : "") +
    '</div><p class="meta">' +
    (Array.isArray(sub) ? sub.map((x) => '<span class="keep-line">' + e(x) + "</span>").join(" · ") : e(sub)) + // 分段给的，每段不拆行
    '</p><div class="actions">' +
    actions +
    "</div></article>"
  );
}

function route(s, fromHistory = false, returnFilter = "pending") {
  if (mode === "warehouse" && !["home", "ship", "stock", "stockboxes"].includes(s)) return;
  if (saving && !fromHistory) {
    appAlert("正在保存，请稍候再返回。", "note");
    return;
  }
  if (!fromHistory && s !== screen && offerSupplierWorkDraftBeforeLeave(() => route(s, false, returnFilter))) return;
  if (!fromHistory && s !== screen && !mayLeaveDraft()) return;
  if (s !== screen) draftTouched = false;
  s === "return" && screen !== "return" && !fromHistory && ((returnView = returnFilter), (returnPageNo = 1));
  screen = s;
  render();
  window.scrollTo(0, 0);
  syncCloud(!0);
}

function renderTopNav() {
  const active = screen === "stockboxes" ? "stock" : screen,
    previous = nav.dataset.active ?? "",
    scroll = nav.scrollLeft;
  const allowed = primaryNavItems();
  nav.innerHTML = allowed
    .map(
      ([k, , label]) =>
        '<button data-use="nav.' + k + '" type="button" data-go="' +
        k +
        '"' +
        (active === k ? ' class="active" aria-current="page"' : "") +
        ">" +
        e(label) +
        "</button>",
    )
    .join("");
  nav.dataset.active = active;
  nav.scrollLeft = scroll;
  if (active === previous) return; // Auto-refreshes must not snap the tab strip back while scrolling.
  const selected = nav.querySelector('[aria-current="page"]');
  if (selected)
    requestAnimationFrame(() => {
      if (!selected.isConnected || nav.hidden) return;
      const box = nav.getBoundingClientRect(),
        tab = selected.getBoundingClientRect();
      if (tab.left < box.left) nav.scrollLeft += tab.left - box.left - 5;
      if (tab.right > box.right) nav.scrollLeft += tab.right - box.right + 5;
    });
}

function render() {
  document.body.dataset.uiShellPage = screen === "home" ? "home" : "other";
  document.body.dataset.uiBusinessList = [
    "ship",
    "stock",
    "stockboxes",
    "return",
    "finance",
    "customers",
    "suppliers",
    "records",
    "mall",
  ].includes(screen)
    ? "1"
    : "0";
  rememberScreen();
  renderTopNav();
  screen === "home"
    ? (home(), (mode === "cloud" || mode === "preview") && V3Visit.offer())
    : screen === "purchase"
      ? entry(!0)
      : screen === "sale"
        ? entry(!1)
        : screen === "ship"
          ? shipping()
          : screen === "stock"
            ? stock()
            : screen === "stockboxes"
              ? mode === "warehouse"
                ? warehouseStockBoxes()
                : stockBoxes()
              : screen === "return"
                ? returnPage()
                : screen === "finance"
                  ? financePage()
                  : screen === "customers" || screen === "suppliers"
                    ? partiesPage(screen)
                    : screen === "mall"
                      ? mallPage()
                      : records();
}

// app/dialog-guard
// 所有要填写的窗口共用一套保护：填过又没保存，点关闭、按 Esc、按返回键都先问一句。
let dialogTouched = new WeakSet();

function dialogFieldChanged(el) {
  if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
  if (el.type === "file") return el.files.length > 0;
  if (el.tagName === "SELECT") {
    const first = [...el.options].findIndex((o) => o.defaultSelected);
    return el.selectedIndex !== Math.max(0, first);
  }
  return el.value !== el.defaultValue;
}

function dialogUnsaved() {
  if (!dlg.open || dlg.querySelector("[data-view-only]")) return false;
  if (dlg.querySelector("[data-changed]")) return true;
  return [...dlg.querySelectorAll("form :is(input,textarea,select),[data-wh-logistics],#whNote,#whPhoto")].some(
    (el) =>
      dialogTouched.has(el) &&
      !["search", "password", "hidden"].includes(el.type) &&
      !el.matches("[data-show-password]") &&
      !el.closest(".ios-management") && // 设置页各有自己的保存提示
      dialogFieldChanged(el),
  );
}

function mayLeaveDialog() {
  if (saving || !dialogUnsaved()) return true;
  if (!appConfirm("填写的内容还没有保存，关闭后会丢失。确定关闭吗？")) return false;
  dialogTouched = new WeakSet(); // 已经同意丢弃，后面的步骤不再重复问
  dlg.querySelector("[data-changed]")?.removeAttribute("data-changed");
  return true;
}

function watchDialogEdits() {
  const touch = (ev) => dlg.contains(ev.target) && dialogTouched.add(ev.target);
  document.addEventListener("input", touch, true);
  document.addEventListener("change", touch, true);
  const stop = (ev) => {
    ev.preventDefault();
    ev.stopImmediatePropagation();
  };
  document.addEventListener(
    "click",
    (ev) => {
      const close = ev.target.closest?.('[data-action="close"]');
      if (close && dlg.contains(close) && !close.disabled && !mayLeaveDialog()) stop(ev);
    },
    true,
  );
  let keep = false;
  document.addEventListener(
    "cancel",
    (ev) => {
      if (ev.target !== dlg || mayLeaveDialog()) return;
      keep = !ev.cancelable; // 连按 Esc 时浏览器不让拦，关掉后马上再打开，内容还在
      stop(ev);
    },
    true,
  );
  document.addEventListener(
    "close",
    (ev) => {
      if (ev.target !== dlg || !keep) return;
      keep = false;
      ev.stopImmediatePropagation(); // 没有真的关，别的收尾都不做
      if (!dlg.open) dlg.showModal();
    },
    true,
  );
}

// app/navigation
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

// app/session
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

// app/start
function initShoeInstall() {
  const b = document.getElementById("installShoeApp");
  let deferred = null;
  const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const t = (a, b, c) =>
    document.documentElement.lang.startsWith("ja") ? c : document.documentElement.lang.startsWith("en") ? b : a;
  function refresh() {
    b.hidden = installed();
    b.textContent = t("添加桌面图标", "Add to home screen", "ホーム画面に追加");
  }
  b.setAttribute("translate", "no");
  refresh();
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferred = ev;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    refresh();
  });
  document.getElementById("interfaceLanguage").addEventListener("change", refresh);
  b.addEventListener("click", async () => {
    if (deferred) {
      const prompt = deferred;
      deferred = null;
      try {
        await prompt.prompt();
        await prompt.userChoice;
        refresh();
        return;
      } catch (err) {}
    }
    const ua = navigator.userAgent,
      wx = /MicroMessenger/i.test(ua),
      ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (wx)
      appAlert(
        t(
          "请点微信右上角菜单，选择在浏览器打开，再添加到主屏幕。苹果用 Safari，安卓用 Chrome 或系统浏览器。",
          "Open the WeChat menu and choose Open in Browser, then add to your home screen. Use Safari on iPhone or Chrome on Android.",
          "WeChat の右上メニューからブラウザで開き、ホーム画面へ追加してください。",
        ),
        "note",
      );
    else if (ios)
      appAlert(
        t(
          "在 Safari 点分享按钮 → 添加到主屏幕 → 添加。以后点桌面图标直接打开，没有浏览器的网址栏。第一次从图标打开要重新登录。",
          "In Safari, tap Share → Add to Home Screen → Add. Sign in again the first time you open it from the icon.",
          "Safari の共有 → ホーム画面に追加 → 追加。アイコンから初めて開くときは、もう一度ログインしてください。",
        ),
        "note",
      );
    else
      appAlert(
        t(
          "安卓 Chrome：点右上角 ⋮ → 安装应用 或 添加到主屏幕。电脑 Chrome/Edge：打开浏览器菜单，选择安装应用（如支持）。",
          "Android Chrome: menu ⋮ → Install app or Add to Home screen. Desktop Chrome/Edge: use the browser’s Install option if available.",
          "Android Chrome：メニュー ⋮ → アプリをインストール、またはホーム画面に追加。",
        ),
        "note",
      );
  });
}

async function passwordRecovery() {
  const p = new URLSearchParams(location.hash.slice(1));
  let token = p.get("access_token") || "";
  history.replaceState(null, "", location.pathname);
  root.innerHTML =
    '<section class="panel auth-panel"><h1>重置登录密码</h1><p class="meta" id="recoveryMsg" role="status">正在核对邮件链接…</p><form id="recoveryForm" hidden><p>账号：<b data-recovery-email></b></p><label>新密码<input name="nextPassword" required minlength="12" type="password" autocomplete="new-password"></label><label>再输一次<input name="repeatPassword" required minlength="12" type="password" autocomplete="new-password"></label><button data-use="login.savePassword" type="submit">保存新密码</button></form><a data-use="login.backFromRecovery" href="./">返回登录</a></section>';
  const f = document.getElementById("recoveryForm"),
    msg = document.getElementById("recoveryMsg");
  addPasswordToggle(f);
  if (!token) {
    showMessage(msg, "邮件链接已失效，请重新申请。");
    return;
  }
  let account;
  try {
    const user = await V3Cloud.recoverAccount(token);
    account = user.id;
    f.querySelector("[data-recovery-email]").textContent = user.email;
  } catch (_) {
    showMessage(msg, "无法验证邮件链接，请重新申请。");
    return;
  }
  showMessage(msg, "请设置至少 12 位的新登录密码。", "note");
  f.hidden = false;
  const button = f.querySelector("button");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (button.disabled) return;
    const pwd = f.elements.nextPassword.value;
    if (pwd.length < 12 || pwd !== f.elements.repeatPassword.value) {
      showMessage(msg, "两次密码必须一致，且至少 12 位。");
      return;
    }
    button.disabled = true;
    try {
      await V3Cloud.recoverPassword(token, account, pwd);
      token = "";
      f.reset();
      f.hidden = true;
      showMessage(msg, "登录密码已重置，请返回登录。数据加密密码没有改变。");
    } catch (_) {
      showMessage(msg, "没能保存新密码，请稍后再试；如果链接已失效，请重新申请。");
    } finally {
      button.disabled = false;
    }
  };
}

function initTestInterface() {
  const link = new URLSearchParams(location.hash.slice(1));
  if (link.get("type") === "recovery") {
    passwordRecovery();
    return;
  }
  if (link.get("error_code") || link.get("error")) {
    // 过期或用过的邮件链接会带着错误回到登录页
    history.replaceState(null, "", location.pathname);
    const msg = document.getElementById("authMsg");
    if (msg) showMessage(msg, "邮件链接已失效，请重新申请。");
  }
  (interfaceLanguage.init(() => d), initShoeWheel(), initShoeInstall());
  watchCloudPhotos();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkLoginDeadline();
  });
  window.addEventListener("pageshow", checkLoginDeadline);
}

// app/warehouse-desk
// 店主端：把要发的单同步给库房，并把库房已发货的单记入正式账。
async function warehouseDeskTick() {
  if (mode !== "cloud" || saving || syncing || cloudBlocked || warehouseDesk.busy || document.hidden || loginLocked())
    return;
  const version = V3Cloud.ledgerVersion();
  if (version === warehouseDesk.version && Date.now() - warehouseDesk.checkedAt < 15000) return;
  warehouseDesk.busy = true;
  try {
    let state = await V3Cloud.warehouse("poll", {});
    if (mode !== "cloud") return;
    warehouseDesk.enabled = state.enabled;
    // 只有开了库房账号才会同步；同步的内容不加密
    if (state.enabled && state.ledger_rev < version && !saving && V3Cloud.ledgerVersion() === version) {
      const view = buildWarehouseView(
        d,
        Date.now(),
        state.shipped.map((x) => x.sale_id),
      );
      state = await V3Cloud.warehouse("publish", { p_ledger: version, p_orders: view.orders, p_stock: view.stock });
      if (mode !== "cloud") return;
    }
    warehouseDesk.version = version;
    warehouseDesk.checkedAt = Date.now();
    if (state.enabled && state.ledger_rev >= version) warehouseDesk.syncedAt = Date.now();
    setWarehouseError("");
    await bookWarehouseShipments(state.shipped);
  } catch (err) {
    warehouseDesk.checkedAt = Date.now(); // 下次自动重试，不打断店主操作
    if (mode === "cloud" && warehouseDesk.enabled) setWarehouseError(err?.message || "连接异常");
  } finally {
    warehouseDesk.busy = false;
  }
}

function setWarehouseError(message) {
  warehouseDesk.error = message;
  paintWarehouseSync();
}

// 首页和发货页上的一行状态：库房有没有收到最新的单
function warehouseSyncLine() {
  return mode === "cloud" ? '<p class="meta" id="warehouseSync" role="status" hidden></p>' : "";
}

function paintWarehouseSync() {
  const line = document.getElementById("warehouseSync");
  if (!line) return;
  line.hidden = !warehouseDesk.enabled;
  const time = warehouseDesk.syncedAt ? beijingClock(warehouseDesk.syncedAt).toISOString().slice(11, 16) : "",
    text = warehouseDesk.error
      ? interfaceLanguage.translate("库房还没收到最新的单，正在自动重试。") +
        " " +
        interfaceLanguage.translate(warehouseDesk.error)
      : time
        ? interfaceLanguage.translate("库房已收到最新的单") + " · " + time
        : interfaceLanguage.translate("正在同步给库房…");
  if (line.textContent !== text) line.textContent = text;
  line.classList.toggle("notice", !!warehouseDesk.error);
}

async function bookWarehouseShipments(shipped) {
  const problems = [];
  let booked = 0;
  for (const row of shipped) {
    const sale = d.sales.find((s) => s.id === row.sale_id);
    if (sale?.status === "已发货") continue;
    if (!sale || sale.status !== "待发货") {
      problems.push({ id: row.sale_id, number: row.number, reason: "账里已取消，但库房已经发货" });
      continue;
    }
    if (isEditing() || saving || syncing || mode !== "cloud") {
      warehouseDesk.version = 0; // 店主正在填单，稍后再入账
      break;
    }
    let reason = "";
    usage.forget(); // 自动入账，不算在哪个按钮头上
    const done = await act(
      () => ship(d, row.sale_id, row.shipped_at),
      (message) => (reason = message),
      () => {},
      false,
    );
    if (done) booked++;
    else if (done === undefined && reason) problems.push({ id: row.sale_id, number: row.number, reason, keep: true });
    else break;
  }
  if (mode !== "cloud") return;
  const changed = JSON.stringify(problems) !== JSON.stringify(warehouseDesk.problems);
  warehouseDesk.problems = problems;
  if (booked) {
    warehouseDesk.version = 0;
    showCloudStatus("库房已发货 " + booked + " 单，已入账");
  }
  if ((booked || changed) && !isEditing()) refreshView();
}

function warehouseProblemNotice() {
  if (mode !== "cloud" || !warehouseDesk.problems.length) return "";
  return (
    '<div class="notice" id="warehouseProblems" role="alert"><b>库房发货需要核对</b>' +
    warehouseDesk.problems
      .map(
        (p) =>
          "<p>" +
          e(p.number + "：" + p.reason) +
          (p.keep ? "" : " " + btn("home.warehouseResolved", "已核对", "wh-resolve:" + p.id, "secondary")) +
          "</p>",
      )
      .join("") +
    "</div>"
  );
}

async function resolveWarehouseProblem(id) {
  if (!appConfirm("请先联系库房确认货物已追回或另行处理。确定已经核对？")) return;
  try {
    await V3Cloud.warehouse("resolve", { p_sale: id });
    usage.done(usage.claim());
    warehouseDesk.problems = warehouseDesk.problems.filter((p) => p.id !== id);
    refreshView();
  } catch (err) {
    appAlert(err.message || "暂时无法保存，请重试。");
  }
}

function openWarehouseAccounts() {
  if (mode !== "cloud" || saving) return;
  dlg.innerHTML =
    '<div class="row"><h2>库房账号</h2>' +
    btn("warehouseAccounts.close", "关闭", "close") +
    '</div><p class="notice">开通后，待发货单的收货人、电话、地址，还有库存双数、入库批次和箱号会<b>不加密</b>保存在服务器，供库房查看。价格、客户名不会给库房。停用全部库房账号后，待发货资料会从服务器删除。</p><label style="display:flex;align-items:center;gap:8px;min-height:44px"><input data-use="warehouseAccounts.supplierSwitch" type="checkbox" id="warehouseSupplierSwitch" style="width:20px;min-height:20px;flex:none;margin:0"' +
    (warehouseSeesSupplier(d) ? " checked" : "") +
    '>库房能看到供货商</label><p class="meta" id="warehouseSupplierNote">打开后，库房可以按供货商配货、筛选和查库存，供货商名称会不加密保存。关掉后，已经给出去的也会清掉。</p><div id="warehouseAccounts"></div>';
  const supplierSwitch = dlg.querySelector("#warehouseSupplierSwitch");
  supplierSwitch.onchange = async () => {
    supplierSwitch.disabled = true;
    const saved = await act(
      () => setWarehouseSeesSupplier(d, supplierSwitch.checked),
      null,
      () => {},
    );
    if (saved) warehouseDesk.version = 0;
    else appAlert("没有保存，请稍后再试。");
    if (!supplierSwitch.isConnected) return;
    supplierSwitch.checked = warehouseSeesSupplier(d);
    supplierSwitch.disabled = false;
  };
  mountWarehouseAccounts(dlg.querySelector("#warehouseAccounts"), {
    call: async (action, fields) => {
      const result = await V3Cloud.warehouseAccounts(action, fields);
      if (action !== "list") warehouseDesk.version = 0;
      return result;
    },
  });
  dlg.open || dlg.showModal();
}
