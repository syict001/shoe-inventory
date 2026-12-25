"use strict";

const businessListOrders = new Map();

const ff = (n) => formatFinanceCents(n);

("use strict");

("use strict");

const CASH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const BUSINESS_TIMEZONE = "Asia/Shanghai";

const businessDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const readOnlyFinanceState = { tab: "receivables", when: "today", search: "", flowKind: "all", from: "", to: "" };

const readOnlyFinanceTabs = Object.freeze({
  receivables: "客户欠款",
  payables: "待付货款",
  refunds: "待退款",
  unconfirmed: "退款待核",
  flows: "收付流水",
  profit: "毛利",
});

const root = document.getElementById("app"),
  nav = document.getElementById("nav"),
  dlg = document.getElementById("detail");

let d,
  screen = "home",
  mode = "gate",
  saving = !1,
  cloudBlocked = !1;

// 客户欠款、待付货款、按月对账各自的筛选、排序和展开了哪几家
const debtListState = {
  sale: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
  purchase: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
};

const monthlyStatementUI = {
  month: "",
  side: "customer",
  customer: { page: 1, sort: "closing", direction: -1, open: new Set() },
  supplier: { page: 1, sort: "closing", direction: -1, open: new Set() },
};

let navSession = "",
  navState = null,
  navClosePending = null,
  draftTouched = false;

const screenNames = new Set([
  "home",
  "purchase",
  "sale",
  "ship",
  "stock",
  "stockboxes",
  "return",
  "finance",
  "customers",
  "suppliers",
  "records",
  "mall",
]);

let shipFilterKey = "all";

root.addEventListener("input", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

root.addEventListener("change", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

window.addEventListener("popstate", (ev) => {
  if (mode === "gate" || !navSession) return;
  const previous = navState,
    target = ev.state;
  if (!target || target.shoeNav !== navSession || !screenNames.has(target.screen)) {
    if (previous && screen !== "home") {
      navWrite(previous);
      if (!saving) route("home");
    }
    return;
  }
  const pending = navClosePending;
  navClosePending = null;
  if (!saving && !pending && target.screen !== screen && offerSupplierWorkDraftBeforeLeave(() => history.back())) {
    navWrite(previous || navSnapshot());
    return;
  }
  if (saving || (!pending && target.screen !== screen && !mayLeaveDraft())) {
    navWrite(previous || navSnapshot());
    if (saving) appAlert("正在保存，请稍候再返回。", "note");
    return;
  }
  if (!pending && dlg.open && !["detail", "zoom", "wheel"].includes(target.layer) && !mayLeaveDialog()) {
    navWrite(previous || navSnapshot("detail"));
    return;
  }
  navState = target;
  const wheel = document.getElementById("shoeSelectWheel");
  if (wheel?.open && target.layer !== "wheel") wheel.close();
  const zoom = document.getElementById("textZoom");
  if (zoom?.open && target.layer !== "zoom" && target.layer !== "wheel") zoom.close();
  if (dlg.open && target.layer !== "detail" && target.layer !== "zoom" && target.layer !== "wheel") {
    if (pending === "detail") {
      navWrite(navSnapshot("detail", target.depth + 1));
      return;
    }
    if (returnToManagement()) {
      navWrite(navSnapshot("detail", target.depth + 1)); // 手机返回键也先回到管理
      return;
    }
    dlg.close();
  }
  if (
    (target.layer === "wheel" && !wheel?.open) ||
    (target.layer === "zoom" && !zoom?.open) ||
    (target.layer === "detail" && !dlg.open)
  ) {
    navWrite({ ...target, layer: "" }, true);
  }
  if (pending && target.screen !== screen) {
    navWrite(navSnapshot("", target.depth + 1)); // 刚关弹窗就切了页：留在新页，不带回去
  } else if (target.screen !== screen) {
    filter = target.filter || "all";
    shipFilterKey = target.shipFilter || "all";
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    route(target.screen, true);
  } else if (screen === "records" && target.filter !== filter) {
    // Closing a picker popped the old URL state, not a user request to restore the old selection.
    if (pending === "wheel") navWrite({ ...target, filter }, true);
    else {
      filter = target.filter || "all";
      render();
    }
  } else if (screen === "ship" && (target.shipFilter || "all") !== shipFilterKey) {
    // 滚轮关闭也会走到这里，要留住刚选的状态
    if (pending === "wheel") navWrite({ ...target, shipFilter: shipFilterKey }, true);
    else {
      shipFilterKey = target.shipFilter || "all";
      render();
    }
  } else if (screen === "return" && (target.returnFilter || "pending") !== returnView) {
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    render();
  }
});

navigationDialog(dlg, "detail");

const e = (s) =>
    String(s != null ? s : "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  fmt = (n) => "¥" + money(n).toFixed(2),
  dt = (x) =>
    beijingDateKey(x) ? beijingClock(x).toISOString().slice(0, 19).replace("T", " ") + "（北京时间）" : "日期未记录",
  items = [
    ["home", "⌂", "首页"],
    ["purchase", "↓", "进货"],
    ["sale", "＋", "销售"],
    ["ship", "⇢", "发货"],
    ["stock", "▤", "库存"],
    ["return", "↶", "退货"],
    ["finance", "¥", "对账"],
  ],
  // use 是按钮的固定编号（见 data/usage-buttons.js），改名字、换语言都不要改它
  btn = (use, label2, action, cls = "secondary") =>
    '<button type="button"' +
    (use ? ' data-use="' + use + '"' : "") +
    ' class="' +
    cls +
    '" data-action="' + e(action) + '">' + e(label2) + "</button>";

let loginDeadlineTimer = 0;

const warehouseDesk = { busy: false, enabled: false, version: 0, checkedAt: 0, syncedAt: 0, error: "", problems: [] };

// 客户商城：最近一次读到的展示商品和客户订单
const mallDesk = {
  loaded: false,
  busy: false,
  error: "",
  seen: "",
  readAt: 0,
  revision: 0,
  sentOpen: null, // 上次告诉客户页面的是开还是关
  items: [],
  orders: [],
  tab: "orders",
};

let warehouseSnapshot = null,
  warehouseLoading = false,
  warehouseConfirming = false;
