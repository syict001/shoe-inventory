"use strict";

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
