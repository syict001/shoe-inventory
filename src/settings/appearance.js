"use strict";

function applyAppearance(snapshot) {
  const { effective: p } = snapshot,
    html = document.documentElement;
  Object.assign(html.dataset, { uiShell: "1", uiTheme: p.effectiveTheme, uiDensity: p.density, uiFont: p.font });
  document.body.dataset.interfaceTextSize = p.font === "small" ? "compact" : p.font;
  // Legacy sales skin is a temporary compatibility bridge, until the common
  // form layout is migrated. Old global localStorage keys are never used.
  const app = document.getElementById("app");
  if (app) app.dataset.saleDemoTheme = p.effectiveTheme === "blue" ? "windows" : "mac";
}

function startPersonalAppearance(uid, kind = "owner") {
  // A verified ID is only used to segregate local preferences; it is never a role or permission.
  appearanceAccountUid =
    typeof uid === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid) ? uid : "";
  appearanceAccountKind = kind;
  if (appearanceAccountUid) {
    appearanceActiveGuestKey = "";
    personalAppearance.enter({ env: "prod", kind: "account", uid: appearanceAccountUid });
    return;
  }
  const key = appearanceGuestIdKey + ":" + kind,
    store = appearanceStorage("session");
  let id;
  try {
    id = store?.getItem(key);
  } catch {}
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) id = appRandomUUID();
  try {
    store?.setItem(key, id);
  } catch {}
  appearanceActiveGuestKey = key;
  personalAppearance.enter({ env: "prod", kind: "guest", sessionId: id });
}

function leavePersonalAppearance() {
  // Initial page load may resume the same tab's guest profile. Explicit
  // logout of an entered session clears it; a fresh guest is separate.
  personalAppearance.leave();
  if (appearanceActiveGuestKey)
    try {
      appearanceStorage("session")?.removeItem(appearanceActiveGuestKey);
    } catch {}
  appearanceAccountUid = "";
  appearanceAccountKind = "";
  appearanceActiveGuestKey = "";
  applyAppearance(personalAppearance.snapshot());
}

function testSaleLook(host) {
  return personalAppearance.snapshot().effective.effectiveTheme === "blue" ? "windows" : "mac";
}

function testSaleTextSize(host) {
  applyAppearance(personalAppearance.snapshot());
  return host.dataset.interfaceTextSize || "standard";
}

function saleAppearanceSettings() {
  const themes = Object.entries(appearanceThemes)
    .map(
      ([id, title]) =>
        '<button type="button" class="ios-settings-row ui-appearance-theme" data-ui-preference-theme="' +
        e(id) +
        '" aria-pressed="false"><span class="ui-theme-swatch" data-ui-swatch="' +
        e(id) +
        '" aria-hidden="true"></span><span class="ios-settings-label">' +
        e(title) +
        '</span><span aria-hidden="true" class="ui-theme-check">✓</span></button>',
    )
    .join("");
  const group = (field, labels) =>
    '<div class="ui-appearance-segments" role="group" aria-label="' +
    (field === "density" ? "页面密度" : "字体大小") +
    '">' +
    Object.entries(labels)
      .map(
        ([key, label]) =>
          '<button type="button" data-ui-preference-' +
          field +
          '="' +
          e(key) +
          '" aria-pressed="false">' +
          e(label) +
          "</button>",
      )
      .join("") +
    "</div>";
  return (
    '<details class="ios-appearance-picker"><summary class="ios-settings-row">' +
    managementIcon("appearance") +
    '<span class="ios-settings-label">外观设置</span><span class="ios-settings-tail" data-ui-current-theme></span></summary><div class="ui-appearance-options">' +
    themes +
    '<button type="button" class="ios-settings-row" data-ui-follow-system role="switch" aria-checked="false"><span class="ios-settings-label">跟随手机深浅模式</span><span class="ios-switch" aria-hidden="true"></span></button>' +
    '<div class="ui-appearance-row"><span>页面密度</span>' +
    group("density", { compact: "紧凑", standard: "标准", comfortable: "舒适" }) +
    "</div>" +
    '<div class="ios-text-size-demo" data-text-sample="standard"><div class="ios-text-size-sample"><b>销售开单</b><span>预览文字</span></div><div class="ios-text-size-scale"><span aria-hidden="true">字</span><div class="ios-text-size-track"><input type="range" data-sale-text-size min="0" max="2" step="1" value="1" aria-label="界面字号"></div><span aria-hidden="true">字</span></div><output data-sale-text-current hidden></output></div>' +
    '<p class="meta">外观预览及时生效；目前分批适配页面，账票和打印保持原样。体验设置仅本会话或本人本机。</p><button type="button" class="secondary ui-appearance-reset" data-ui-reset>恢复默认设置</button></div></details>'
  );
}

function wireSaleAppearance(node) {
  if (!node) return;
  const levels = ["small", "standard", "large"],
    labels = ["紧凑字号", "标准字号", "较大字号"];
  const current = node.querySelector("[data-ui-current-theme]"),
    follow = node.querySelector("[data-ui-follow-system]"),
    range = node.querySelector("[data-sale-text-size]"),
    sample = node.querySelector(".ios-text-size-demo"),
    output = node.querySelector("[data-sale-text-current]");
  const paint = () => {
    const s = personalAppearance.snapshot(),
      p = s.preferences;
    for (const field of ["theme", "density", "font"])
      for (const b of node.querySelectorAll("[data-ui-preference-" + field + "]"))
        b.setAttribute("aria-pressed", String(b.getAttribute("data-ui-preference-" + field) === p[field]));
    if (current) current.textContent = interfaceLanguage.translate(appearanceThemes[p.theme]);
    if (follow) follow.setAttribute("aria-checked", String(p.followSystem));
    if (range) {
      const index = levels.indexOf(p.font);
      range.value = String(index);
      range.setAttribute("aria-valuetext", interfaceLanguage.translate(labels[index]));
    }
    if (sample) sample.dataset.textSample = p.font === "small" ? "compact" : p.font;
    if (output) output.textContent = interfaceLanguage.translate(labels[levels.indexOf(p.font)]);
  };
  const act = (patch) => {
    const epoch = personalAppearance.snapshot().epoch;
    personalAppearance.change(patch, { expectedEpoch: epoch });
    paint();
  };
  for (const field of ["theme", "density", "font"])
    for (const b of node.querySelectorAll("[data-ui-preference-" + field + "]"))
      b.onclick = () => {
        const v = b.getAttribute("data-ui-preference-" + field);
        if (field === "theme")
          personalAppearance.selectTheme(v, { expectedEpoch: personalAppearance.snapshot().epoch });
        else act({ [field]: v });
        paint();
      };
  if (follow) follow.onclick = () => act({ followSystem: !personalAppearance.snapshot().preferences.followSystem });
  if (range) range.oninput = () => act({ font: levels[Number(range.value)] || "standard" });
  const reset = node.querySelector("[data-ui-reset]");
  if (reset)
    reset.onclick = () => {
      personalAppearance.reset({ expectedEpoch: personalAppearance.snapshot().epoch });
      paint();
    };
  paint();
}

function wireInterfaceTextSize(node) {
  wireSaleAppearance(node.querySelector(".ios-appearance-picker") || node);
}
