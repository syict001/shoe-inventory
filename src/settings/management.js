"use strict";

// 用启动文件名里的校验码当版本号，任何代码改动都会变
function appVersion() {
  return (
    document
      .querySelector("[data-bailing-loader]")
      ?.getAttribute("src")
      ?.match(/loader-([0-9a-f]{7})/)?.[1] || "未知"
  );
}

function managementIcon(key) {
  const [color, path] = managementSymbols[key] ?? managementSymbols.receipt;
  return (
    '<span class="ios-settings-icon" style="--tile:' +
    color +
    '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' +
    path +
    '"/></svg></span>'
  );
}

function managementLine(use, label, icon, attrs = "", tail = "arrow") {
  const end =
    tail === "switch"
      ? '<span class="ios-switch" aria-hidden="true"></span>'
      : tail === "arrow"
        ? '<span class="ios-settings-tail ios-settings-arrow" aria-hidden="true">›</span>'
        : '<span class="ios-settings-tail">' + e(tail) + "</span>";
  return (
    '<button type="button"' +
    (use ? ' data-use="' + use + '"' : "") +
    ' class="ios-settings-row" ' +
    attrs +
    ">" +
    managementIcon(icon) +
    '<span class="ios-settings-label"' +
    (tail === "switch" ? " data-settings-sound-label" : "") +
    ">" +
    e(label) +
    "</span>" +
    end +
    "</button>"
  );
}

function restoreHelpVisibility(body, getStore = () => localStorage) {
  let value = "on";
  try {
    if (getStore().getItem(helpVisibilityKey) === "off") value = "off";
  } catch {}
  body.dataset.businessHelp = value;
}

// 管理里的二级页：盖住列表，返回后停在原来的位置
function openManagementLayer(view, entry, title, body, onBack) {
  const page = entry.closest(".ios-management");
  if (!page || page.classList.contains("ios-language-layer-open")) return null;
  const layer = document.createElement("section"),
    top = view.scrollTop,
    priorCancel = view.oncancel;
  layer.className = "ios-language-layer";
  layer.innerHTML =
    '<div class="ios-settings-head"><h2>' +
    e(title) +
    '</h2><button data-use="manage.languageBack" type="button" class="secondary" data-language-back>关闭（返回管理）</button></div>' +
    body;
  const back = () => {
    layer.remove();
    page.classList.remove("ios-language-layer-open");
    view.oncancel = priorCancel;
    view.scrollTop = top;
    onBack();
    entry.focus({ preventScroll: true });
  };
  view.oncancel = (event) => {
    if (event.target === view) {
      event.preventDefault();
      back();
    }
  };
  page.append(layer);
  page.classList.add("ios-language-layer-open");
  view.scrollTop = 0;
  const backButton = layer.querySelector("[data-language-back]");
  backButton.onclick = back;
  backButton.focus({ preventScroll: true });
  return { layer, back };
}

function businessPreferenceRows() {
  return (
    '<button data-use="manage.language" type="button" class="ios-settings-row ios-language-picker" data-language-settings>' +
    managementIcon("language") +
    '<span class="ios-settings-label">语言</span><span class="ios-language-status"><span class="ios-settings-tail" data-settings-current-language translate="no"></span><span class="ios-settings-arrow" aria-hidden="true">›</span></span></button>' +
    managementLine("manage.guide", "使用说明", "help", 'id="openUserGuide"') +
    managementLine("manage.showHelp", "显示帮助", "help", 'data-settings-help role="switch" aria-checked="true"', "switch")
  );
}

function wireBusinessPreferences(
  view,
  body,
  picker,
  getStore = () => localStorage,
  closeHelp = () =>
    document.querySelectorAll(".shoe-page-help[open]:not(.auth-panel *)").forEach((v) => {
      v.open = false;
    }),
) {
  const entry = view.querySelector("[data-language-settings]"),
    help = view.querySelector("[data-settings-help]");
  if (!entry || !help || !picker) return;
  const current = entry.querySelector("[data-settings-current-language]");
  const paintLanguage = () => {
    const [lang, name] = managementLanguages[picker.value] ?? managementLanguages.zh;
    current.textContent = name;
    current.lang = lang;
  };
  paintLanguage();
  entry.onclick = () => {
    if (saving) return;
    const items = Object.entries(managementLanguages)
      .map(
        ([key, [lang, name]]) =>
          '<button data-use="manage.languagePick" type="button" class="ios-settings-row" data-settings-language="' +
          key +
          '" aria-pressed="' +
          String(picker.value === key) +
          '"><span lang="' +
          lang +
          '" translate="no">' +
          name +
          '</span><span class="ios-language-check" aria-hidden="true">✓</span></button>',
      )
      .join("");
    const opened = openManagementLayer(
      view,
      entry,
      "语言",
      '<div class="ios-settings-card ios-language-options" role="group" aria-label="语言">' + items + "</div>",
      paintLanguage,
    );
    if (!opened) return;
    const { layer, back } = opened;
    for (const button of layer.querySelectorAll("[data-settings-language]"))
      button.onclick = () => {
        const choice = button.dataset.settingsLanguage;
        if (!Object.hasOwn(managementLanguages, choice)) return;
        if (picker.value !== choice) {
          picker.value = choice;
          picker.dispatchEvent(new Event("change"));
        }
        back();
      };
  };
  const announce = () => help.setAttribute("aria-checked", String(body.dataset.businessHelp !== "off"));
  announce();
  help.onclick = () => {
    const value = body.dataset.businessHelp === "off" ? "on" : "off";
    body.dataset.businessHelp = value;
    try {
      getStore().setItem(helpVisibilityKey, value);
    } catch {}
    if (value === "off") closeHelp();
    announce();
  };
}

function sessionExitRow() {
  return managementLine("manage.exit", "退出", "user", "data-session-exit", "arrow");
}

function wireSessionExit(view) {
  const button = view.querySelector("[data-session-exit]"),
    account = document.getElementById("account");
  if (!button || !account) return;
  button.onclick = () => {
    if (saving || syncing || account.hidden) return;
    view.close();
    account.click();
  };
}

function openSessionPreferences() {
  if (mode === "gate" || saving || document.getElementById("account").hidden) return;
  dlg.oncancel = null;
  dlg.innerHTML =
    '<div class="ios-management ui-shell-management"><div class="ios-settings-head"><h2>管理</h2>' +
    btn("manage.preferencesClose", "关闭", "close") +
    '</div><section class="ios-settings-group"><h3>偏好设置</h3><div class="ios-settings-card">' +
    businessPreferenceRows() +
    saleAppearanceSettings() +
    '</div></section><section class="ios-settings-group"><div class="ios-settings-card">' +
    sessionExitRow() +
    "</div></section></div>";
  wireBusinessPreferences(dlg, document.body, document.getElementById("interfaceLanguage"));
  wireAppearanceRow(dlg);
  wireSessionExit(dlg);
  dlg.open || dlg.showModal();
  testManagementScroll.lock(dlg);
}

function createTestManagementScrollLock(body, win) {
  const doc = body.ownerDocument;
  let saved = null,
    touch = null;
  const opened = () => Array.from(body.querySelectorAll("dialog[open]"));
  function sync() {
    const dialogs = opened();
    if (dialogs.length && !saved) {
      saved = { x: win.scrollX || 0, y: win.scrollY || 0 };
      body.style.setProperty("--test-management-scroll-top", -saved.y + "px");
      body.style.setProperty("--test-modal-scroll-left", -saved.x + "px");
      body.classList.add("test-management-scroll-lock");
      doc.documentElement.classList.add("bailing-modal-locked");
    }
    if (!dialogs.length && saved) {
      const pos = saved;
      saved = null;
      touch = null;
      body.classList.remove("test-management-scroll-lock");
      doc.documentElement.classList.remove("bailing-modal-locked");
      body.style.removeProperty("--test-management-scroll-top");
      body.style.removeProperty("--test-modal-scroll-left");
      win.scrollTo(pos.x, pos.y);
    }
  }
  function scrollable(target, dy, dialog) {
    let node = target;
    while (node && node.nodeType === 1) {
      const style = win.getComputedStyle(node),
        overflow = style.overflowY || style.overflow;
      if (
        /auto|scroll|overlay/.test(overflow) &&
        node.scrollHeight - node.clientHeight > 1 &&
        ((dy > 0 && node.scrollTop < node.scrollHeight - node.clientHeight - 1) || (dy < 0 && node.scrollTop > 1))
      )
        return true;
      if (node === dialog) break;
      node = node.parentElement;
    }
    return false;
  }
  function targetElement(e) {
    return e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
  }
  doc.addEventListener(
    "touchstart",
    (e) => {
      if (saved && e.touches.length === 1) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      else touch = null;
    },
    { capture: true, passive: true },
  );
  doc.addEventListener(
    "touchmove",
    (e) => {
      if (!saved || e.touches.length !== 1 || !touch) return;
      const p = e.touches[0],
        dx = touch.x - p.clientX,
        dy = touch.y - p.clientY;
      touch = { x: p.clientX, y: p.clientY };
      if (!dy || Math.abs(dx) > Math.abs(dy)) return;
      const target = targetElement(e),
        dialog = target?.closest("dialog[open]");
      if ((!dialog || !scrollable(target, dy, dialog)) && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );
  doc.addEventListener(
    "wheel",
    (e) => {
      if (!saved || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const target = targetElement(e),
        dialog = target?.closest("dialog[open]");
      if ((!dialog || !scrollable(target, e.deltaY, dialog)) && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );
  // lock is called synchronously by existing management code. Other dialogs
  // are detected by the shared observer, including dynamically created guard.
  return { lock: sync, sync };
}

// 从管理打开的弹窗（期初账、历史版本等），关掉后回到管理原来的位置
// 离开管理页进到下一层，关掉时能回来
function leaveManagementFor() {
  managementReturn = { top: dlg.scrollTop };
  dlg.oncancel = (event) => {
    if (event.target !== dlg || !managementReturn) return;
    if (!event.cancelable)
      managementReturn.reopen = true; // 浏览器有时不让拦，关掉后再打开
    else if (returnToManagement()) event.preventDefault();
  };
}

const managementChildren =
  '[data-action="supplier-receiving-settings"],#openOpeningBooks,#warehouseAccountsLine,#ledgerHistory,#formalBackupCheck,#dataKeyRecovery';
let managementReturn = null;

function returnToManagement() {
  const from = managementReturn;
  if (!from || saving || !ownerMode()) return false;
  managementReturn = null;
  if (dlg.querySelector(".ios-management")) return false;
  showTestOwnerManagement();
  dlg.scrollTop = from.top;
  return true;
}

function showTestOwnerManagement(view = "main") {
  if (!ownerMode() || saving) return;
  managementReturn = null;
  const ticketsView = view === "tickets";
  dlg.oncancel = ticketsView
    ? (event) => {
        if (event.target !== dlg) return;
        event.preventDefault();
        if (!saving) showTestOwnerManagement();
      }
    : null;
  const group = (label, rows) =>
    '<section class="ios-settings-group"><h3>' +
    e(label) +
    '</h3><div class="ios-settings-card">' +
    rows +
    "</div></section>";
  dlg.innerHTML =
    '<div class="ios-management' +
    (ticketsView ? "" : " ui-shell-management") +
    '">' +
    (ticketsView
      ? '<div class="ios-settings-head"><h2>账票管理</h2><button data-use="tickets.back" type="button" id="ticketSettingsBack">关闭（返回管理）</button></div><div class="ios-settings-card" id="ticketSettingsMenu"></div>'
      : '<div class="ios-settings-head"><h2>管理</h2>' +
        btn("manage.close", "关闭", "close") +
        "</div>" +
        group(
          "基础资料",
          managementLine("manage.customers", "客户管理", "customer", 'data-action="customers"') +
            managementLine("manage.suppliers", "供货商管理", "supplier", 'data-action="suppliers"') +
            (mode === "demo" && mallOpen(d) ? managementLine("", "客户商城", "customer", 'data-action="mall"') : "") +
            managementLine("manage.receiving", "收货人管理", "recipient", 'data-action="supplier-receiving-settings"') +
            managementLine("manage.warehouseAccounts", "库房账号", "user", 'id="warehouseAccountsLine"') +
            managementLine("manage.opening", "期初账", "receipt", 'id="openOpeningBooks"'),
        ) +
        group("单据", managementLine("manage.tickets", "账票管理", "receipt", 'id="openTicketSettings"')) +
        group(
          "偏好设置",
          saleAppearanceSettings() +
            managementLine("manage.wheelSound", "滚轮音效", "sound", 'data-wheel-sound role="switch" aria-checked="false"', "switch") +
            businessPreferenceRows() +
            managementLine("manage.directIntake", 
              "允许直接入库",
              "receipt",
              'id="directIntakeLine" role="switch" aria-checked="' + directIntakeAllowed(d) + '"',
              "switch",
            ) +
            managementLine("manage.sizePrices", 
              "个别尺码不同价格",
              "receipt",
              'id="sizePricesLine" role="switch" aria-checked="' + sizePricesAllowed(d) + '"',
              "switch",
            ) +
            (mode === "demo"
              ? managementLine("", 
                  "启用客户商城",
                  "customer",
                  'id="mallOpenLine" role="switch" aria-checked="' + mallOpen(d) + '"',
                  "switch",
                )
              : ""),
        ) +
        group(
          "账号",
          (mode === "cloud" && V3Cloud.hasBackupPrecheck()
            ? managementLine("manage.versions", "历史版本", "receipt", 'id="ledgerHistory"') +
              managementLine("manage.backupCheck", "核对或恢复备份", "receipt", 'id="formalBackupCheck"') +
              managementLine("manage.recovery", "数据密码恢复码", "help", 'id="dataKeyRecovery"')
            : "") + sessionExitRow(),
        ) +
        '<p class="meta" id="appVersion">版本 ' +
        e(appVersion()) +
        "</p>") +
    '<div id="testOwnerUserContent"></div></div>';
  if (!ticketsView) {
    wheelFeedback.setupSound(dlg); // Only the main management page has the sound preference.
    wireAppearanceRow(dlg);
    wireBusinessPreferences(dlg, document.body, document.getElementById("interfaceLanguage"));
    wireSessionExit(dlg);
    dlg.querySelector("#openUserGuide").onclick = openUserGuide;
    dlg.querySelector("#dataKeyRecovery")?.addEventListener("click", openRecoveryCode);
    const wireShopSwitch = (selector, isOn, set, after = () => {}) => {
      const line = dlg.querySelector(selector);
      line.onclick = async () => {
        if (saving || line.disabled) return;
        line.disabled = true;
        const on = !isOn(d);
        if (
          !(await act(
            () => set(d, on),
            null,
            () => {},
          ))
        )
          appAlert("没有保存，请稍后再试。");
        if (!line.isConnected) return;
        line.setAttribute("aria-checked", String(isOn(d)));
        line.disabled = false;
        after();
      };
    };
    wireShopSwitch("#directIntakeLine", directIntakeAllowed, setDirectIntake);
    wireShopSwitch("#sizePricesLine", sizePricesAllowed, setSizePrices);
    if (mode === "demo")
      wireShopSwitch("#mallOpenLine", mallOpen, setMallOpen, () => {
        void mallTick(); // 马上告诉客户页面
        if (["home", "mall"].includes(screen)) refreshView();
        const top = dlg.scrollTop;
        showTestOwnerManagement();
        dlg.scrollTop = top;
      });
    dlg.querySelector("#openOpeningBooks").onclick = () => openOpeningBooks();
    dlg.querySelector("#openTicketSettings").onclick = () => showTestOwnerManagement("tickets");
  } else {
    dlg.querySelector("#ticketSettingsBack").onclick = () => {
      if (!saving) showTestOwnerManagement();
    };
    const menu = dlg.querySelector("#ticketSettingsMenu");
    const link = (label, icon, callback, disabled = false) => {
      menu.insertAdjacentHTML(
        "beforeend",
        managementLine("tickets." + icon, label, icon, disabled ? "disabled" : "", disabled ? "未开放" : "arrow"),
      );
      const b = menu.lastElementChild;
      b.onclick = callback;
      return b;
    };
    const soon = (label, icon) => link(label, icon, null, true);
    const returnToTickets = () => {
      if (!saving) showTestOwnerManagement("tickets");
    };
    const enterTicket = () => {
      menu.hidden = true;
      menu.style.display = "none";
      const back = dlg.querySelector("#ticketSettingsBack");
      back.textContent = "关闭（返回账票管理）";
      back.onclick = () => mayLeaveDialog() && returnToTickets();
      dlg.oncancel = (event) => {
        if (event.target !== dlg) return;
        event.preventDefault();
        returnToTickets();
      };
    };
    link("订货单", "ticketOrder", () => {
      enterTicket();
      void openTestOrderPaperSettings(dlg.querySelector("#testOwnerUserContent"));
    });
    soon("采购入库单", "ticketIntake");
    const layout = link("销售单", "ticketSale", null),
      content = dlg.querySelector("#testOwnerUserContent");
    link("仓库配货单 · 金额设置", "ticketPick", () => openWarehousePickingAmountSettings(returnToTickets));
    soon("出库单", "ticketShip");
    soon("退货单", "ticketReturn");
    layout.onclick = async () => {
      enterTicket();
      const here = () => ownerMode() && dlg.open && content.isConnected;
      content.textContent = "正在打开账票设置…";
      content.setAttribute("aria-live", "polite");
      layout.disabled = true;
      layout.querySelector(".ios-settings-label").textContent = "正在加载账票设置…";
      try {
        const ticket = await import("./ticket-settings.js?v=head1");
        if (!here()) return;
        const host = document.createElement("section"),
          notice = document.createElement("p");
        notice.className = "notice";
        notice.textContent = "模板只影响之后开的销售单。免登录体验里的模板所有人共用。";
        content.replaceChildren(notice, host);
        ticket.mountSharedDemoTicketSettings({
          host,
          read: readSharedSaleTicketSettings,
          makeId: () => appRandomUUID(),
          onExit: returnToTickets,
          mayExit: mayLeaveDialog,
          write: async (base, next) => {
            if (!here()) throw Error("请重新打开账票设置。");
            let failure = "";
            if (syncPending)
              try {
                await syncPending;
              } catch {}
            if (!here()) throw Error("请重新打开账票设置。");
            const done = await act(
              () => {
                const shop = d.shops[0];
                if (!shop) throw Error("账套未初始化。");
                if (JSON.stringify(readSharedSaleTicketSettings()) !== JSON.stringify(base))
                  throw Error("模板已被更新，请重新打开设置。");
                shop.test_sale_ticket_settings = appCloneData(next);
              },
              (message) => {
                failure = message;
              },
              () => {},
              false,
            );
            if (done !== true) throw Error(failure || "模板未保存，请重新打开后再试。");
          },
          renderPreview: (version) => {
            const order = d?.sales?.find((s) => s.status !== "已取消" && s.receipt_snapshot?.kind === "sale");
            if (!order) return null;
            const view = {
              ...d,
              sales: d.sales.map((s) =>
                s.id === order.id ? { ...s, receipt_snapshot: { ...s.receipt_snapshot, ticket_layout: version } } : s,
              ),
            };
            return salesThermalMarkup(view, get(view, "sales", order.id), true);
          },
        });
      } catch (err) {
        if (here()) content.textContent = err.message || "暂时无法打开账票设置，请重新进入。";
      } finally {
        if (layout.isConnected) {
          layout.disabled = false;
          layout.querySelector(".ios-settings-label").textContent = "销售单";
        }
      }
    };
  }
  const accounts = dlg.querySelector("#warehouseAccountsLine");
  if (accounts)
    accounts.onclick = () => {
      if (mode === "cloud") return openWarehouseAccounts();
      managementReturn = null; // 没有离开管理页
      appAlert("免登录体验里的数据是公开的，不能建库房账号。请先退出，用邮箱登录或注册自己的账号，再到这里新建。");
    };
  const versions = dlg.querySelector("#ledgerHistory");
  if (versions) versions.onclick = openLedgerHistory;
  const check = dlg.querySelector("#formalBackupCheck");
  if (check) check.onclick = openFormalBackupPrecheck;
  for (const line of dlg.querySelectorAll(managementChildren))
    line.addEventListener("click", leaveManagementFor, true);
  if (!ticketsView) void offerUsage(dlg.querySelector("#appVersion"));
  dlg.open || dlg.showModal();
  testManagementScroll.lock(dlg);
}

function mountTestOwnerManagementButton() {
  document.getElementById("testOwnerManage")?.remove();
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.use = "nav.manage";
  button.className = "secondary";
  button.id = "testOwnerManage";
  button.textContent = "管理";
  button.onclick = showTestOwnerManagement;
  document.getElementById("account").before(button);
}
