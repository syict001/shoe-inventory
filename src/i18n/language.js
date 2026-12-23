"use strict";

const interfaceLanguage = (() => {
  var _a, _b;
  const key = "bailing-interface-language",
    locales = { zh: "zh-CN", en: "en", ja: "ja" },
    dictionary = Object.create(null);
  for (const line of interfaceTranslations.trim().split(`
`)) {
    const row = line.split("|");
    if (row.length !== 3 || !row[0] || dictionary[row[0]]) throw Error("Invalid interface translation: " + line);
    dictionary[row[0]] = { en: row[1], ja: row[2] };
  }
  const patterns = Object.keys(dictionary).sort((a, b) => b.length - a.length),
    re = new RegExp(patterns.map((x) => x.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&")).join("|"), "g"),
    textStates = new WeakMap(),
    attrStates = new WeakMap(),
    nativeLocale =
      typeof document > "u"
        ? "zh"
        : ((_b = (_a = document.documentElement) == null ? void 0 : _a.lang) == null ? void 0 : _b.slice(0, 2)) || "zh";
  let language = "zh",
    protect = Object.create(null),
    refs = [],
    workSource = () => null;
  try {
    const pref = localStorage.getItem(key);
    ["zh", "en", "ja"].includes(pref) && (language = pref);
  } catch (e2) {}
  const dataKeys = [
      "name",
      "sku",
      "brand",
      "color",
      "size",
      "notes",
      "memo",
      "reason",
      "contact",
      "phone",
      "recipient",
      "delivery_address",
      "address",
      "box_title",
      "payment_method",
    ],
    tables = [
      "shops",
      "products",
      "variants",
      "customers",
      "suppliers",
      "purchases",
      "sales",
      "returns",
      "purchase_lines",
    ];
  function syncProtection() {
    const d2 = workSource(),
      next = tables.map((t) => (d2 == null ? void 0 : d2[t]));
    if (!next.every((t, i) => t === refs[i])) {
      ((refs = next), (protect = Object.create(null)));
      for (const table of next)
        for (const row of table || [])
          for (const field2 of dataKeys) {
            const val = row[field2];
            if (typeof val != "string" || !/[\u3400-\u9fff]/.test(val) || !val.trim()) continue;
            let n = protect;
            for (let i = 0; i < val.length; i++) n = n[val[i]] || (n[val[i]] = Object.create(null));
            n.end = !0;
          }
    }
  }
  function translate(text, userVisible = !1) {
    if (language === "zh" || typeof text != "string" || !/[\u3400-\u9fff]/.test(text)) return text;
    const substitute = (s) =>
      s
        .replace(/(共\s*)?(\d+)\s*单(?![号价])/g, (_m, total, n) =>
          language === "en"
            ? (total ? "Total: " : "") + n + (n === "1" ? " order" : " orders")
            : (total ? "合計 " : "") + n + " 件",
        )
        .replace(/等(\d+)款规格/g, (_m, n) => (language === "en" ? " and " + n + " variants" : " ほか" + n + "規格"))
        .replace(re, (m) => dictionary[m][language]);
    if (!userVisible) return substitute(text);
    let last = 0,
      result = "";
    for (let pos = 0; pos < text.length; pos++) {
      let n = protect,
        stop = -1,
        j = pos;
      for (; j < text.length && (n = n[text[j++]]);) n.end && (stop = j);
      stop < 0 ||
        ((result += substitute(text.slice(last, pos)) + text.slice(pos, stop)), (last = stop), (pos = stop - 1));
    }
    return result + substitute(text.slice(last));
  }
  const noTranslate = 'script,style,noscript,textarea,svg,#saleReceipt,#interfaceLanguage,[translate="no"]',
    attributes = ["placeholder", "aria-label", "title", "alt"];
  function paint(node) {
    if (node.nodeType === 3) {
      const owner = node.parentElement;
      if (!owner || owner.closest(noTranslate)) return;
      const current = node.data;
      let state = textStates.get(node);
      ((!state || state.written !== current) && (state = { original: current, written: current }),
        (state.written = translate(state.original, !0)),
        textStates.set(node, state),
        current !== state.written &&
          (owner.tagName === "OPTION" && !owner.hasAttribute("value") && owner.setAttribute("value", owner.value),
          (node.data = state.written)));
      return;
    }
    if (node.nodeType !== 1 || node.closest(noTranslate) || node.hasAttribute("contenteditable")) return;
    let states = attrStates.get(node);
    for (const attr of attributes) {
      const current = node.getAttribute(attr);
      if (current === null) continue;
      states || ((states = {}), attrStates.set(node, states));
      let state = states[attr];
      ((!state || state.written !== current) && (state = { original: current, written: current }),
        (state.written = translate(state.original, !0)),
        (states[attr] = state),
        current !== state.written && node.setAttribute(attr, state.written));
    }
    for (let sub = node.firstChild; sub; sub = sub.nextSibling) paint(sub);
  }
  function init(source) {
    if (typeof MutationObserver != "function" || typeof document > "u") return;
    const picker = document.getElementById("interfaceLanguage");
    if (!picker) return;
    workSource = source;
    const roots = [
        document.querySelector("body>header"),
        document.getElementById("app"),
        document.getElementById("nav"),
        document.getElementById("detail"),
      ].filter(Boolean),
      title = document.title,
      aria = { zh: "界面语言", en: "Interface language", ja: "表示言語" };
    function syncAll() {
      ((document.documentElement.lang = locales[language] || nativeLocale),
        (document.title = translate(title)),
        (picker.value = language),
        picker.setAttribute("aria-label", aria[language]),
        syncProtection(),
        roots.forEach(paint));
    }
    const observer = new MutationObserver((changes) => {
      if (language === "zh") return;
      syncProtection();
      const targets = new Set();
      for (const change of changes)
        if (change.type === "childList") for (const child of change.addedNodes) targets.add(child);
        else targets.add(change.target);
      targets.forEach((node) => {
        node.isConnected && paint(node);
      });
    });
    for (const root2 of roots)
      observer.observe(root2, {
        subtree: !0,
        childList: !0,
        characterData: !0,
        attributes: !0,
        attributeFilter: attributes,
      });
    (picker.addEventListener("change", () => {
      if (["zh", "en", "ja"].includes(picker.value)) {
        language = picker.value;
        try {
          localStorage.setItem(key, language);
        } catch (e2) {}
        syncAll();
      }
    }),
      syncAll());
  }
  return { init, translate };
})();
