"use strict";

const appearanceGuestIdKey = "bailing:appearance:v1:test:guest-session";

let appearanceAccountUid = "",
  appearanceAccountKind = "",
  appearanceActiveGuestKey = "";

const appearanceStorage = (kind) => {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

const personalAppearance = appearancePreferences.createAppearanceController({
  accountStorage: appearanceStorage("local"),
  guestStorage: appearanceStorage("session"),
  getAccountUid: () =>
    appearanceAccountKind === "warehouse" ? warehouseAuth.appearanceUid?.() || null : appearanceAccountUid || null,
  matchMedia: typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : undefined,
  onChange: applyAppearance,
});

const appearanceThemes = Object.freeze({
  "gray-white": "灰白",
  green: "绿色",
  blue: "蓝色",
  "minimal-white": "黑白",
  dark: "深色",
});

const managementSymbols = Object.freeze({
  customer: ["#246cce", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
  supplier: ["#a44d13", "M3 9l9-5 9 5-9 5-9-5v7l9 5 9-5V9 M12 14v7"],
  recipient: ["#197a65", "M12 21s6-5 6-10a6 6 0 1 0-12 0c0 5 6 10 6 10z M12 9a2 2 0 1 0 0 4 2 2 0 1 0 0-4"],
  receipt: ["#6960c9", "M6 3h12v18l-3-2-3 2-3-2-3 2V3 M9 8h6 M9 12h6"],
  ticketOrder: ["#6960c9", "M7 5H5v16h14V5h-2 M8 3h8v5H8z M8 12h8 M8 16h5"],
  ticketIntake: ["#197a65", "M4 12h16v8H4z M9 16h6 M12 3v7 M9 7l3 3 3-3"],
  ticketSale: ["#a44d13", "M3 9h10l1 11H2z M5 9V7a3 3 0 0 1 6 0v2 M15 12h7 M19 9l3 3-3 3"],
  ticketPick: ["#246cce", "M6 3h12v18H6z M9 8l1 1 2-2 M14 8h2 M9 13l1 1 2-2 M14 13h2 M9 18h7"],
  ticketShip: [
    "#176785",
    "M2 6h12v11H2z M14 10h4l4 4v3h-8 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M5 3h6",
  ],
  ticketReturn: ["#a63f60", "M9 5 4 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4"],
  money: ["#246cce", "M4 6h16v12H4z M4 10h16 M7 14h4"],
  language: ["#246cce", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-4 4-4 14 0 18 M12 3c4 4 4 14 0 18"],
  help: ["#6960c9", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01"],
  appearance: ["#626d7a", "M4 4h16v12H4z M8 21h8 M12 16v5 M7 8h10 M7 11h7"],
  sound: ["#bc4160", "M4 10h4l5-4v12l-5-4H4z M16 9c2 2 2 4 0 6 M18 7c4 3 4 7 0 10"],
  user: ["#616975", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
});

const helpVisibilityKey = "bailing-v3-test-show-help";

const managementLanguages = Object.freeze({ zh: ["zh-CN", "中文"], en: ["en", "English"], ja: ["ja", "日本語"] });

const testManagementScroll = createTestManagementScrollLock(document.body, window);

restoreHelpVisibility(document.body);

testSaleTextSize(document.body);

document.getElementById("sessionPreferences").onclick = openSessionPreferences;

new MutationObserver((records) => {
  if (
    records.some((r) =>
      r.type === "attributes"
        ? r.target.tagName === "DIALOG"
        : [...r.addedNodes, ...r.removedNodes].some(
            (n) => n.nodeType === 1 && (n.matches("dialog") || n.querySelector("dialog")),
          ),
    )
  )
    testManagementScroll.sync();
}).observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true, childList: true });

dlg.addEventListener("close", () => {
  if (dlg.open) return;
  dlg.oncancel = null;
  if (managementReturn?.reopen) returnToManagement();
  managementReturn = null;
});
