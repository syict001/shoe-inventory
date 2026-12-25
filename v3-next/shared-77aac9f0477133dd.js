"use strict";
// shared/brand-fields
function shoeCategoryField(value) {
  return (
    '<label>鞋类<select name="category"><option value="">未标记</option>' +
    shoeCategories
      .map((c) => '<option value="' + c + '"' + (c === value ? " selected" : "") + ">" + c + "</option>")
      .join("") +
    "</select></label>"
  );
}

function typedBrand(data, raw) {
  const name = String(raw || "").trim();
  if (!name) return "";
  check(name.length <= 40, "品牌最多 40 字");
  const same = data.products.find((p) => typeof p.brand == "string" && p.brand.toLowerCase() === name.toLowerCase());
  return same ? same.brand : name;
}

function brandsOf(products) {
  const map = new Map();
  for (const p of products) typeof p.brand == "string" && p.brand.trim() && map.set(p.brand.toLowerCase(), p.brand);
  return [...map.values()].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function brandOptions(brands) {
  return brands.map((b) => '<option value="brand:' + e(b.toLowerCase()) + '">' + e(b) + "</option>").join("");
}

// 店里不分品牌，页面上不显示；以前录过的品牌留在资料里，编辑旧单时不丢
function brandEditField(value = "") {
  const brands = brandsOf(d.products);
  return (
    '<div data-brand-editor hidden style="display:none"><label>品牌<select name="brandPick"><option value="">未标记</option>' +
    brandOptions(brands) +
    '<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace(
      'value="brand:' + e(value.toLowerCase()) + '"',
      'value="brand:' + e(value.toLowerCase()) + '" selected',
    )
  );
}

function brandEditorChange(holder) {
  const el = holder.querySelector("[name=brandNew]"),
    active = holder.querySelector("[name=brandPick]").value === "new:";
  ((holder.querySelector("[data-brand-new]").hidden = !active),
    (el.disabled = !active),
    (el.required = active),
    active && el.focus());
}

function chosenBrand(holder) {
  const select = holder.querySelector("[name=brandPick]");
  return select.value
    ? select.value === "new:"
      ? typedBrand(d, holder.querySelector("[name=brandNew]").value)
      : select.options[select.selectedIndex].textContent
    : "";
}

// shared/compat
function appCloneData(value) {
  return typeof window.structuredClone == "function"
    ? window.structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function appRandomUUID() {
  if (typeof crypto.randomUUID == "function") return crypto.randomUUID();
  var b = crypto.getRandomValues(new Uint8Array(16));
  ((b[6] = (b[6] & 15) | 64), (b[8] = (b[8] & 63) | 128));
  var h = Array.from(b, function (x) {
    return ("0" + x.toString(16)).slice(-2);
  }).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

function appAbortController() {
  return typeof window.AbortController == "function"
    ? new window.AbortController()
    : { signal: void 0, abort: function () {} };
}

function appDialogCompat(id) {
  var d2 = document.getElementById(id || "detail");
  !d2 ||
    typeof d2.showModal == "function" ||
    (d2.classList.add("webview-dialog"),
    "open" in d2 ||
      Object.defineProperty(d2, "open", {
        get: function () {
          return d2.hasAttribute("open");
        },
      }),
    (d2.showModal = function () {
      d2.setAttribute("open", "");
    }),
    (d2.close = function () {
      (d2.removeAttribute("open"), d2.dispatchEvent(new Event("close")));
    }));
}

// 提示分四类：error 报错（默认）、busy 处理中、ok 完成、note 需要注意。颜色在 20-messages.css。
function messageTone(message) {
  if (/(…|\.\.\.)$/.test(message)) return "busy";
  return /^(已保存|已开通|已提交注册|已恢复|已创建|已开启|已关闭|已刷新|草稿已保存|登录密码已|密码已重置|发货已保存|发货成功|系统已通知库房|[^，。]{0,10}已复制)/.test(
    message,
  )
    ? "ok"
    : /^已选中|^请在微信群确认|请使用手机菜单复制|请用手机的复制菜单/.test(message)
      ? "note"
      : "error";
}

function showMessage(el, message, tone = "") {
  const text = String(message ?? "");
  el.hidden = !text;
  el.textContent = text && interfaceLanguage.translate(text);
  if (text) el.dataset.tone = tone || messageTone(text);
  else delete el.dataset.tone;
}

// 页面最上面的小字
function showCloudStatus(text, bad = false) {
  const el = document.getElementById("cloudStatus");
  el.textContent = text;
  if (bad) el.dataset.tone = "error";
  else delete el.dataset.tone;
}

// 页面里的提示窗，代替浏览器自带的（自带的改不了颜色）
function appAlert(message, tone = "error") {
  const text = interfaceLanguage.translate(String(message ?? ""), !0);
  let box = document.getElementById("appMessage");
  if (!box) {
    box = document.createElement("dialog");
    box.id = "appMessage";
    box.setAttribute("aria-label", interfaceLanguage.translate("提示"));
    document.body.append(box);
  }
  if (typeof box.showModal != "function") return alert(text);
  const line = document.createElement("p");
  line.dataset.tone = tone;
  line.setAttribute("role", "alert");
  line.textContent = text;
  if (box.open) box.querySelector("p:last-of-type").after(line);
  else {
    const ok = document.createElement("button");
    ok.type = "button";
    ok.dataset.use = "common.messageOk";
    ok.autofocus = true;
    ok.textContent = interfaceLanguage.translate("知道了");
    ok.onclick = () => box.close();
    box.replaceChildren(line, ok);
    box.showModal();
  }
  document.dispatchEvent(new CustomEvent("bailing-message", { detail: text }));
}

function appConfirm(message) {
  return confirm(interfaceLanguage.translate(message, !0));
}

// shared/list-sort
function businessListSorted(group, rows, keys) {
  const selected = businessListOrders.get(group),
    getValue = selected && Object.hasOwn(keys, selected.key) && keys[selected.key]; // 只接受明确配置的列。
  if (!getValue) return rows; // 不改变未操作时的默认顺序。
  const missing = (value) => value == null || value === "" || (typeof value === "number" && !Number.isFinite(value)); // 缺数据始终放后面。
  const compare = (a, b) =>
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "zh-CN", { numeric: true }); // 金额和双数用数值，单号按自然顺序。
  return rows
    .map((row, i) => ({ row, value: getValue(row), i }))
    .sort((a, b) => {
      if (missing(a.value) || missing(b.value)) return Number(missing(a.value)) - Number(missing(b.value)) || a.i - b.i; // 空值不伪装成零，遇同值保持默认顺序。
      return compare(a.value, b.value) * selected.direction || a.i - b.i; // 升降序和稳定排序。
    })
    .map((x) => x.row); // 返回显示用数组。
}

function businessListHead(group, key, label) {
  const selected = businessListOrders.get(group),
    active = selected?.key === key; // 只有当前排序列显示方向。
  return (
    '<th scope="col"' +
    (active ? ' aria-sort="' + (selected.direction === 1 ? "ascending" : "descending") + '"' : "") +
    '><button data-use="common.sortHead" type="button" class="business-sort-head" data-list-sort-group="' +
    e(group) +
    '" data-list-sort-key="' +
    e(key) +
    '">' +
    e(label) +
    (active ? '<span aria-hidden="true">' + (selected.direction === 1 ? " ↑" : " ↓") + "</span>" : "") +
    "</button></th>"
  ); // 方向对辅助工具可读。
}

function wireBusinessListSort(host, group, redraw) {
  host.querySelectorAll("[data-list-sort-group]").forEach((button) => {
    if (button.dataset.listSortGroup !== group) return; // 其他表格保留自己的排序。
    button.onclick = () => {
      const key = button.dataset.listSortKey,
        old = businessListOrders.get(group),
        scroller = button.closest(".record-list");
      const left = scroller?.scrollLeft || 0; // 横滑后点击右侧列不改变查看位置。
      businessListOrders.set(group, { key, direction: old?.key === key ? -old.direction : 1 }); // 再点同列反向。
      redraw(); // 分页列表回到排序后的第一页。
      const next = [...host.querySelectorAll("[data-list-sort-group]")].find(
        (item) => item.dataset.listSortGroup === group && item.dataset.listSortKey === key,
      ); // 找到替换后的标题。
      const nextScroll = next?.closest(".record-list"); // 同一表的滚动区。
      if (nextScroll) nextScroll.scrollLeft = left; // 保持原滚动位置。
    };
  }); // 不接管现有业务操作。
}

function businessCardSortBar(group, fields) {
  const selected = businessListOrders.get(group); // 同组卡片使用相同排序状态。
  return (
    '<div class="actions business-card-sort" role="group" aria-label="列表排序">' +
    fields
      .map(
        ([key, label]) =>
          '<button data-use="common.sort" type="button" class="secondary" data-list-sort-group="' +
          e(group) +
          '" data-list-sort-key="' +
          e(key) +
          '" aria-pressed="' +
          (selected?.key === key) +
          '">' +
          e(label) +
          (selected?.key === key ? (selected.direction === 1 ? " ↑" : " ↓") : "") +
          "</button>",
      )
      .join("") +
    "</div>"
  ); // 不将卡片强行改成宽表。
}

// shared/phone-and-photo
async function photoData(f, side = 600, quality = 0.55, limit = 18e4) {
  check(f.size <= 12 * 1024 * 1024 && f.type.startsWith("image/"), "请选择12MB以内的图片");
  let url = URL.createObjectURL(f);
  try {
    const open = (src) =>
      new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => no(Error("不能读取图片，请用JPG或PNG"));
        im.src = src;
      });
    // 个别浏览器打不开临时地址，就把整张图读进来再试一次
    const im = await open(url).catch(
      () =>
        new Promise((ok, no) => {
          const reader = new FileReader();
          reader.onload = () => open(reader.result).then(ok, no);
          reader.onerror = () => no(Error("不能读取图片，请用JPG或PNG"));
          reader.readAsDataURL(f);
        }),
    );
    const draw = (longest, q) => {
      const c = document.createElement("canvas"),
        scale = Math.min(1, longest / Math.max(im.width, im.height));
      ((c.width = Math.max(1, Math.round(im.width * scale))), (c.height = Math.max(1, Math.round(im.height * scale))));
      const ctx = c.getContext("2d");
      ((ctx.fillStyle = "#fff"), ctx.fillRect(0, 0, c.width, c.height), ctx.drawImage(im, 0, 0, c.width, c.height));
      return c.toDataURL("image/jpeg", q);
    };
    let result = draw(side, quality);
    // 苹果和安卓压出来的大小不一样；太大就先降质量、再缩尺寸，直到存得下
    for (const [size, q] of [
      [1, 0.6],
      [0.8, 0.6],
      [0.65, 0.5],
      [0.5, 0.5],
    ]) {
      if (result.length < limit) break;
      result = draw(side * size, quality * q);
    }
    return (check(result.length < limit, "照片太大，请另选照片"), result);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function attachmentPhotos(data, kind, id) {
  return data.attachments.filter(
    (a) =>
      a.business_type === kind &&
      a.business_id === id &&
      (a.photo_ref || (typeof a.photo === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.photo))),
  );
}

function attachmentPhotoTag(a, className) {
  return (
    '<img class="' +
    className +
    '" alt="' +
    (a.photo_ref ? "正在读取照片…" : "订单照片") +
    '" ' +
    (a.photo_ref ? 'data-photo-ref="' + e(a.photo_ref) + '"' : 'src="' + e(a.photo) + '"') +
    ">"
  );
}

// 弹窗里出现存在云端的照片时，再去下载
function watchCloudPhotos() {
  new MutationObserver(() => {
    for (const img of dlg.querySelectorAll("img[data-photo-ref]")) {
      const id = img.dataset.photoRef;
      delete img.dataset.photoRef;
      V3Cloud.photo(id).then(
        (src) => {
          img.src = src;
          img.alt = interfaceLanguage.translate("订单照片");
        },
        () => (img.alt = interfaceLanguage.translate("照片暂时打不开，请稍后重试")),
      );
    }
  }).observe(dlg, { childList: true, subtree: true });
}

function phoneDialHref(raw) {
  try {
    const number = checkedPhone(raw).replace(/[\s()-]/g, "");
    return number ? "tel:" + number : "";
  } catch (err) {
    return "";
  }
}

function phoneDialAnchor(href) {
  return (
    '<a data-use="common.dial" class="phone-dial-button" data-phone-dial' +
    (href ? ' href="' + e(href) + '"' : ' aria-disabled="true"') +
    ">拨号</a>"
  );
}

function phoneDialDisplay(raw) {
  const href = phoneDialHref(raw),
    value = String(raw || "");
  return value
    ? '<span class="phone-dial-display"><span>' + e(value) + "</span>" + (href ? phoneDialAnchor(href) : "") + "</span>"
    : "";
}

function phoneField(label2, value) {
  return (
    '<div class="phone-dial-field"><div class="phone-dial-input">' +
    field(
      "phone",
      label2,
      "tel",
      'data-phone-limit data-phone-original="' +
        e(value || "") +
        '" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="11 位手机号，不带 +86" value="' +
        e(value || "") +
        '"',
    ) +
    phoneDialAnchor(phoneDialHref(value)) +
    '</div><small class="phone-limit-note" role="status" data-phone-limit-note hidden>' +
    MOBILE_PHONE_HINT +
    "</small></div>"
  );
}

function syncPhoneDial(input) {
  const button = input.closest(".phone-dial-field")?.querySelector("[data-phone-dial]");
  if (!button) return;
  const href = phoneDialHref(input.value);
  if (href) {
    button.setAttribute("href", href);
    button.removeAttribute("aria-disabled");
  } else {
    button.removeAttribute("href");
    button.setAttribute("aria-disabled", "true");
  }
}

function rejectOverlongPhone(ev, input, inserted) {
  if (typeof inserted !== "string" || !ev.cancelable) return;
  const first = input.selectionStart ?? input.value.length,
    last = input.selectionEnd ?? first;
  const next = input.value.slice(0, first) + inserted + input.value.slice(last);
  if (phoneDigits(next) <= MOBILE_PHONE_MAX) return;
  ev.preventDefault();
  const note = input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]");
  note.hidden = false;
}

// shared/wheel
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
