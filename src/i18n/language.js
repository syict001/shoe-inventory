"use strict";

const interfaceLanguage = (() => {
  var _a, _b;
  const key = "bailing-interface-language",
    locales = { zh: "zh-CN", en: "en", ja: "ja" },
    dictionary = Object.create(null),
    whole = Object.create(null);
  let re, more;
  // 每行：中文|英文|日文。等号开头的，只在整段文字完全相同时才翻译，免得一个字误伤别的句子。
  function learn(lines) {
    for (const line of lines.trim().split("\n")) {
      const row = line.split("|"),
        exact = row[0].startsWith("="),
        name = exact ? row[0].slice(1) : row[0],
        book = exact ? whole : dictionary;
      if (row.length !== 3 || !name || book[name]) throw Error("Invalid interface translation: " + line);
      book[name] = { en: row[1], ja: row[2] };
    }
    const patterns = Object.keys(dictionary).sort((a, b) => b.length - a.length);
    re = new RegExp(patterns.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  }
  learn(interfaceTranslations);
  // 报错和少用页面的译文另存一个文件，用英文或日文时才下载，中文用户不受影响。
  function loadMore() {
    const file = "__MORE_TRANSLATIONS__";
    more ||= fetch("./" + file, { cache: "force-cache", credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) throw Error("HTTP " + response.status);
        return response.text();
      })
      .then(learn)
      .catch(() => {
        more = null; // 没下载到就先显示已有的译文，下次切换语言再试
      });
    return more;
  }
  const textStates = new WeakMap(),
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
    const only = whole[text.trim()];
    if (only) return text.replace(text.trim(), only[language]);
    const en = language === "en";
    const substitute = (s) =>
      s
        .replace(/(共\s*)?(\d+)\s*单(?![号价])/g, (_m, total, n) =>
          language === "en"
            ? (total ? "Total: " : "") + n + (n === "1" ? " order" : " orders")
            : (total ? "合計 " : "") + n + " 件",
        )
        .replace(/等(\d+)款规格/g, (_m, n) => (language === "en" ? " and " + n + " variants" : " ほか" + n + "規格"))
        .replace(/第\s*(\d+)\s*(行|项|版|页)\s*/g, (_m, n, unit) =>
          en
            ? { 行: "line ", 项: "Item ", 版: "version ", 页: "page " }[unit] + n
            : n + { 行: "行目", 项: "件目", 版: "版", 页: "ページ" }[unit],
        )
        .replace(/(^|[^\u3400-\u9fff])有\s*(?=\d)/g, "$1")
        .replace(
          /(买|退|收)(?=\s\d)/g,
          (m) => (en ? { 买: "bought", 退: "returned", 收: "received" } : { 买: "購入", 退: "返品", 收: "入金" })[m],
        )
        .replace(re, (m) => dictionary[m][language])
        // 数字后面剩下的量词
        .replace(/(\d)\s*(笔|页|条|张|倍|位|家|版)(?![\u3400-\u9fff])/g, (_m, n, unit) =>
          en
            ? n + { 笔: " records", 页: " pages", 条: " records", 张: "", 倍: " × cost", 位: "", 家: "", 版: "" }[unit]
            : n + { 笔: "件", 页: "ページ", 条: "件", 张: "枚", 倍: "倍", 位: "名", 家: "社", 版: "版" }[unit],
        );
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
  let watch = () => {}; // 写在固定区域外面的弹窗，建好后用它登记一次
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
        ...document.querySelectorAll("#textZoom .text-zoom-head"),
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
      if (language !== "zh" && !more) void loadMore().then(() => more && syncAll());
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
    const follow = (node) =>
      observer.observe(node, {
        subtree: !0,
        childList: !0,
        characterData: !0,
        attributes: !0,
        attributeFilter: attributes,
      });
    roots.forEach(follow);
    watch = (node) => {
      if (roots.includes(node)) return;
      roots.push(node);
      follow(node);
      if (language !== "zh") paint(node);
    };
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
  return { init, translate, watch: (node) => watch(node) };
})();
