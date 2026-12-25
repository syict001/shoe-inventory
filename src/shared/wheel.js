"use strict";

function initShoeWheel() {
  const modal = document.getElementById("shoeSelectWheel"),
    list = document.getElementById("shoeWheelList"),
    title = document.getElementById("shoeWheelTitle"),
    cancel = document.getElementById("shoeWheelCancel"),
    ok = document.getElementById("shoeWheelConfirm"),
    help = document.getElementById("shoeWheelHelp"),
    search = document.getElementById("shoeWheelSearch");
  appDialogCompat("shoeSelectWheel");
  navigationDialog(modal, "wheel");
  wheelFeedback.bind(list);
  wheelFeedback.setupSound(modal);
  const nativeToButton = new Map(),
    rowH = 48;
  let current = null,
    rows = [],
    index = -1,
    scrollTimer = 0,
    queued = false,
    layoutFrame = 0,
    config = {};
  const locale = () =>
    document.documentElement.lang.startsWith("ja") ? 2 : document.documentElement.lang.startsWith("en") ? 1 : 0;
  const t = (a, b, c) => [a, b, c][locale()];
  function labelOf(s) {
    const label = s.getAttribute("aria-label");
    if (label) return label;
    const l = s.labels && s.labels[0];
    if (l) {
      const copy = l.cloneNode(true);
      copy.querySelectorAll("select,button,input,textarea").forEach((n) => n.remove());
      const value = copy.textContent.trim();
      if (value) return value;
    }
    return t("滚动选择", "Scroll to select", "スクロールして選択");
  }
  function eligible(s) {
    return (
      !s.hidden && !s.multiple && s.size <= 1 && s.getAttribute("aria-hidden") !== "true" && !s.closest("[hidden]")
    );
  }
  function sync() {
    queued = false;
    for (const [s, b] of nativeToButton) {
      if (!s.isConnected || !eligible(s)) {
        b.remove();
        s.classList.remove("wheel-native");
        if (b._tab === null) s.removeAttribute("tabindex");
        else s.setAttribute("tabindex", b._tab);
        nativeToButton.delete(s);
      }
    }
    document.querySelectorAll("select").forEach((s) => {
      if (!eligible(s)) return;
      let b = nativeToButton.get(s);
      if (!b) {
        b = document.createElement("button");
        b.type = "button"; // 等于下拉框，不计入按钮统计
        b.className = "wheel-trigger";
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("translate", "no");
        b.setAttribute("data-no-zoom", "");
        b._tab = s.getAttribute("tabindex");
        const text = document.createElement("span"),
          arrow = document.createElement("span");
        arrow.textContent = "⌄";
        arrow.setAttribute("aria-hidden", "true");
        b.append(text, arrow);
        b.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          open(s);
        });
        s.after(b);
        s.classList.add("wheel-native");
        s.tabIndex = -1;
        nativeToButton.set(s, b);
      }
      const selected = s.options[s.selectedIndex],
        value = selected ? selected.label : t("请选择", "Select", "選択");
      if (b.firstChild.textContent !== value) b.firstChild.textContent = value;
      const aria = labelOf(s) + ": " + value;
      if (b.getAttribute("aria-label") !== aria) b.setAttribute("aria-label", aria);
      const disabled = s.matches(":disabled") || !s.options.length;
      if (b.disabled !== disabled) b.disabled = disabled;
      if (b.hidden !== (getComputedStyle(s).display === "none")) b.hidden = getComputedStyle(s).display === "none";
    });
    if (current && !current.isConnected && modal.open) modal.close();
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(sync);
    }
  }
  function nearest(i, direction = 0) {
    if (!rows.length) return -1;
    i = Math.max(0, Math.min(rows.length - 1, i));
    if (!rows[i].disabled) return i;
    for (let d = 1; d < rows.length; d++) {
      const a = i + d * (direction < 0 ? -1 : 1),
        b = i - d * (direction < 0 ? -1 : 1);
      if (rows[a] && !rows[a].disabled) return a;
      if (rows[b] && !rows[b].disabled) return b;
    }
    return -1;
  }
  function choose(i, snap = false, direction = 0) {
    const n = nearest(i, direction);
    if (index !== n) {
      if (rows[index]) {
        rows[index].el.setAttribute("aria-selected", "false");
        wheelFeedback.tick(list);
      }
      index = n;
      if (rows[n]) {
        rows[n].el.setAttribute("aria-selected", "true");
        list.setAttribute("aria-activedescendant", rows[n].el.id);
      } else list.removeAttribute("aria-activedescendant");
      ok.disabled = n < 0;
    }
    if (snap && n >= 0 && list.scrollTop !== n * rowH) list.scrollTop = n * rowH;
    wheelFeedback.paint(list, (i) => rows[i]?.el, rows.length, rowH);
  }

  function draw(keep) {
    if (!current) return;
    clearTimeout(scrollTimer);
    wheelFeedback.clear(list);
    index = -1;
    rows = [];
    ok.disabled = true;
    list.replaceChildren();
    const needle = search.hidden ? "" : search.value.trim().toLowerCase();
    Array.from(current.options).forEach((o, i) => {
      if (o.hidden || o.closest("optgroup")?.hidden || (config.valid && !config.valid(o))) return;
      const label = config.label ? config.label(o) : o.label;
      if (needle && !label.toLowerCase().includes(needle)) return;
      const el = document.createElement("div");
      el.className = "wheel-row";
      el.id = "shoeWheelOption" + i;
      el.setAttribute("role", "option");
      el.setAttribute("aria-selected", "false");
      const disabled = o.disabled || !!o.closest("optgroup[disabled]");
      el.setAttribute("aria-disabled", String(disabled));
      wheelFeedback.face(el).textContent = label;
      el.dataset.wheelIndex = String(rows.length);
      rows.push({ option: o, el, disabled });
      list.append(el);
    });
    const selected = rows.findIndex((r) => r.option === keep);
    choose(selected < 0 ? 0 : selected, true);
    if (!rows.length) help.textContent = t("暂无符合条件的选项", "No matching options", "該当する項目がありません");
    else
      help.textContent = t(
        "上下滑动，选择中间一项",
        "Scroll to center an option",
        "上下にスクロールして中央の項目を選択",
      );
  }
  function open(s, settings = {}) {
    if (modal.open || !s.isConnected || s.matches(":disabled")) return;
    wheelFeedback.openAudio();
    wheelFeedback.setupSound(modal);
    current = s;
    config = settings;
    title.textContent = settings.title || labelOf(s);
    cancel.textContent = t("取消", "Cancel", "キャンセル");
    ok.textContent = t("确定", "Confirm", "確定");
    search.hidden = !(settings.search || s.options.length > 12);
    search.value = settings.query || "";
    search.placeholder = t("搜索选项", "Search options", "項目を検索");
    search.setAttribute("aria-label", search.placeholder);
    modal.showModal();
    draw(s.options[s.selectedIndex]);
    list.focus({ preventScroll: true });
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => {
      if (modal.open && current === s) choose(index < 0 ? 0 : index, true);
    });
  }
  search.addEventListener("input", () => {
    if (config.onSearch) config.onSearch(search.value);
    draw(rows[index]?.option || current?.options[current.selectedIndex]);
  });
  openShoeSelect = open;
  list.addEventListener(
    "scroll",
    () => {
      if (!modal.open) return;
      choose(Math.round(list.scrollTop / rowH));
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        if (modal.open) choose(Math.round(list.scrollTop / rowH), true);
      }, 140);
    },
    { passive: true },
  );
  list.addEventListener("click", (ev) => {
    const row = ev.target.closest("[data-wheel-index]");
    if (row) {
      const i = Number(row.dataset.wheelIndex);
      if (!rows[i]?.disabled) choose(i, true);
    }
  });
  list.addEventListener("keydown", (ev) => {
    if (["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(ev.key)) {
      ev.preventDefault();
      const n = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[ev.key];
      choose(ev.key === "Home" ? 0 : ev.key === "End" ? rows.length - 1 : index + n, true, n || 0);
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      ok.click();
    }
  });
  cancel.addEventListener("click", () => modal.close());
  ok.addEventListener("click", () => {
    const s = current,
      i = nearest(Math.round(list.scrollTop / rowH));
    const option = rows[i]?.option;
    if (
      !s ||
      !s.isConnected ||
      s.matches(":disabled") ||
      !option ||
      option.disabled ||
      option.closest("optgroup[disabled]") ||
      !Array.from(s.options).includes(option) ||
      (config.valid && !config.valid(option))
    ) {
      modal.close();
      return;
    }
    const changed = s.selectedIndex !== option.index;
    modal.close();
    if (changed) {
      s.selectedIndex = option.index;
      if (root.contains(s) && ["purchase", "sale"].includes(screen)) draftTouched = true;
      s.dispatchEvent(new Event("input", { bubbles: true }));
      s.dispatchEvent(new Event("change", { bubbles: true }));
    }
    schedule();
  });
  modal.addEventListener("close", () => {
    clearTimeout(scrollTimer);
    cancelAnimationFrame(layoutFrame);
    const b = config.trigger || nativeToButton.get(current);
    if (config.onClose) config.onClose();
    current = null;
    config = {};
    rows = [];
    index = -1;
    if (b?.isConnected) b.focus({ preventScroll: true });
    schedule();
  });
  document.addEventListener(
    "invalid",
    (ev) => {
      const b = nativeToButton.get(ev.target);
      if (b) {
        ev.preventDefault();
        b.focus();
        open(ev.target);
      }
    },
    true,
  );
  document.addEventListener("input", schedule, true);
  document.addEventListener("change", schedule, true);
  new MutationObserver((changes) => {
    if (
      changes.some(
        (m) => !(m.type === "attributes" && m.attributeName === "style" && m.target.classList.contains("wheel-face")),
      )
    )
      schedule();
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "hidden",
      "selected",
      "aria-hidden",
      "aria-label",
      "label",
      "value",
      "style",
      "class",
    ],
    characterData: true,
  });
  setInterval(() => {
    if (!document.hidden) schedule();
  }, 500);
  sync();
}
