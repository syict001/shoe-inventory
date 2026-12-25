"use strict";

// 上一页、下一页按钮；没有的那个就跳过
function wirePaging(host, prev, next, go) {
  for (const [selector, step] of [
    [prev, -1],
    [next, 1],
  ]) {
    const button = host.querySelector(selector);
    if (button) button.onclick = () => go(step);
  }
}

function partyPicker(buy) {
  const label2 = buy ? "供货商" : "客户";
  return (
    '<div class="party-picker"><div class="customer-party-label"><label for="partyInput">' +
    label2 +
    '名称</label></div><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择' +
    label2 +
    '" aria-controls="partyOptions" aria-expanded="false"><button data-use="sale.partyToggle" type="button" class="secondary" id="partyToggle" aria-label="展开' +
    label2 +
    '列表">▾</button>' +
    (buy ? "" : '<button data-use="sale.customerHistory" type="button" class="secondary" data-open-customer-history disabled>历史订单</button>') +
    '</div><div class="party-options" id="partyOptions" hidden></div></div>'
  );
}

function customerLookupRows(data) {
  const recent = new Map();
  for (const order of data.sales) {
    if (order.status === "已取消") continue;
    const stamp2 = Date.parse(order.created_at);
    if (Number.isFinite(stamp2)) recent.set(order.customer_id, Math.max(recent.get(order.customer_id) || 0, stamp2));
  }
  return data.customers
    .filter((c) => !c.inactive_at)
    .map((c) => {
      const region = customerRegion(c),
        phone = String(c.phone || "").replace(/\D/g, "");
      return {
        c,
        region,
        phone,
        t: recent.get(c.id) || 0,
        words: [
          c.name,
          c.contact,
          c.recipient,
          c.phone,
          phone,
          c.delivery_address,
          region.province,
          region.city,
          region.district,
        ]
          .map((v) =>
            String(v || "")
              .toLowerCase()
              .normalize("NFKC"),
          )
          .join(" "),
      };
    })
    .sort((a, b) => b.t - a.t || a.c.name.localeCompare(b.c.name, "zh-CN"));
}

function openCustomerFinder(value, choose, trigger) {
  if (dlg.open) return;
  const all = customerLookupRows(d),
    regions = ["province", "city", "district"],
    regionLabels = ["省 / 直辖市", "市", "区 / 县"],
    selected = { province: "", city: "", district: "" };
  dlg.innerHTML =
    '<div class="row"><h2>选择客户</h2>' +
    btn("sale.finderClose", "关闭", "close") +
    '</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary data-use="sale.finderRegionOpen">按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
  const search = dlg.querySelector("[data-customer-key]"),
    chips = dlg.querySelector("[data-customer-chips]"),
    results = dlg.querySelector("[data-customer-results]"),
    summary = dlg.querySelector("[data-customer-summary]"),
    filter = dlg.querySelector("[data-customer-regions]");
  const tr = (x) => interfaceLanguage.translate(x),
    terms = (x) => String(x).trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  const lookup = new Map(all.map((row) => [row.c.id, row.c.name]));
  const sameName = new Map();
  for (const { c } of all) sameName.set(c.name, (sameName.get(c.name) || 0) + 1);
  let pageSize = 25;
  function select(name, id) {
    dlg.close();
    choose(name, id);
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }
  function rowsForRegion(row, upTo = regions.length) {
    return regions.slice(0, upTo).every((k) => !selected[k] || row.region[k] === selected[k]);
  }
  function drawResults() {
    const raw = search.value.trim(),
      tokens = terms(raw),
      filtered = all.filter(
        (row) =>
          rowsForRegion(row) &&
          tokens.every(
            (t) =>
              row.words.includes(t) ||
              (/^[\d()+\-]+$/.test(t) && row.phone.includes(t.replace(/\D/g, "")) && /\d/.test(t)),
          ),
      );
    const scoped = !!tokens.length || regions.some((k) => selected[k]);
    const recent = filtered.filter((row) => row.t);
    const featured = !scoped && recent.length ? recent : filtered;
    const shown = scoped ? featured.slice(0, pageSize) : featured.slice(0, 8);
    summary.textContent = scoped
      ? tr("找到 {n} 位客户").replace("{n}", String(filtered.length))
      : recent.length
        ? tr("最近开单的客户")
        : tr("搜索客户，或从下面选择");
    results.innerHTML =
      shown
        .map(({ c, region, phone }) => {
          const details = [
            region.province,
            region.city,
            region.district,
            c.contact || c.recipient,
            phone ? tr("尾号") + " " + phone.slice(-4) : "",
            sameName.get(c.name) > 1 ? "编号 " + c.id : "",
          ].filter((x, i, a) => x && a.indexOf(x) === i);
          return (
            '<button data-use="sale.finderChoose" type="button" class="secondary customer-finder-choice" data-customer-choice="' +
            e(c.id) +
            '"><strong>' +
            e(c.name) +
            "</strong>" +
            (details.length ? "<small>" + e(details.join(" · ")) + "</small>" : "") +
            "</button>"
          );
        })
        .join("") +
      (scoped && filtered.length > shown.length
        ? '<button data-use="sale.finderMore" type="button" class="secondary" data-customer-more>显示更多</button>'
        : "") +
      (!shown.length ? '<p class="meta">' + e(tr("没有匹配的客户")) + "</p>" : "") +
      (raw &&
      !regions.some((k) => selected[k]) &&
      !all.some((r) => r.c.name === raw) &&
      !d.customers.some((c) => c.inactive_at && c.name === raw)
        ? '<button data-use="sale.finderNew" type="button" class="secondary" data-customer-new>' + e(tr("使用新客户") + "：" + raw) + "</button>"
        : "");
  }
  function drawChips() {
    chips.innerHTML = regions
      .map((key, index) => {
        if (index && !selected[regions[index - 1]]) return "";
        const choices = [
          ...new Set(
            all
              .filter((row) => rowsForRegion(row, index))
              .map((row) => row.region[key])
              .filter(Boolean),
          ),
        ].sort((a, b) => a.localeCompare(b, "zh-CN"));
        if (!choices.length) return "";
        const items = ["", ...choices]
          .map(
            (v) =>
              '<button data-use="sale.finderRegion" type="button" class="secondary" data-region-key="' +
              key +
              '" data-region-value="' +
              e(v) +
              '" aria-pressed="' +
              String(v === selected[key]) +
              '">' +
              e(v || tr("不限")) +
              "</button>",
          )
          .join("");
        return (
          '<p class="meta">' + e(tr(regionLabels[index])) + '</p><div class="customer-finder-chips">' + items + "</div>"
        );
      })
      .join("");
  }
  chips.onclick = (ev) => {
    const chip = ev.target.closest("[data-region-key]");
    if (!chip) return;
    const at = regions.indexOf(chip.dataset.regionKey);
    if (at < 0) return;
    selected[regions[at]] = chip.dataset.regionValue;
    for (let i = at + 1; i < regions.length; i++) selected[regions[i]] = "";
    pageSize = 25;
    drawChips();
    drawResults();
  };
  search.oninput = () => {
    pageSize = 25;
    drawResults();
  };
  results.onclick = (ev) => {
    const button = ev.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-customer-more")) {
      pageSize += 25;
      drawResults();
      return;
    }
    if (button.hasAttribute("data-customer-new")) {
      select(search.value.trim());
      return;
    }
    if (lookup.has(button.dataset.customerChoice))
      select(lookup.get(button.dataset.customerChoice), button.dataset.customerChoice);
  };
  filter.ontoggle = () => {
    if (filter.open) drawChips();
  };
  search.value = value.trim();
  drawResults();
  dlg.showModal();
  dlg.scrollTop = 0;
  // 只打开列表，不自动进搜索框，免得手机键盘弹出来挡住客户；要搜索时自己点
  dlg.querySelector('[data-action="close"]')?.focus({ preventScroll: true });
}

/**
 * 销售开单的客户：选了老客户，名称和电话只读，要改去「客户管理」；新客户才能填。
 * 收货资料可以按本单改；换客户会冲掉已填的收货资料时，先问一句。
 */
function wireSaleCustomer(f, input, toggle) {
  const keys = ["recipient", "phone", "delivery_address"],
    phoneLine = f.querySelector("[data-sale-customer-phone]"),
    newPhone = f.elements.customer_phone,
    read = () => keys.map((k) => f.elements[k].value.trim());
  let last = { name: "", id: undefined, existing: false },
    filled = read();
  const paint = (c, name) => {
    input.readOnly = !!c;
    toggle.textContent = c ? interfaceLanguage.translate("换客户") : "▾";
    phoneLine.hidden = !c;
    phoneLine.textContent = c
      ? interfaceLanguage.translate("客户电话") + "：" + (c.phone || interfaceLanguage.translate("未填写"))
      : "";
    const fresh = !c && !!name && !d.customers.some((x) => x.name === name);
    newPhone.closest("label").hidden = !fresh;
    newPhone.disabled = !fresh;
    if (!fresh) newPhone.value = "";
  };
  const autofill = () => {
    const name = input.value.trim(),
      id = f.saleCustomerSelection?.name === name ? f.saleCustomerSelection.id : undefined;
    if (name === last.name && id === last.id) return true;
    let c = null;
    try {
      if (name) c = resolveSaleCustomer(d, name, id);
    } catch {}
    if (c && c.id === last.id) return true;
    const now = read(),
      typed = now.some((v, i) => v && v !== filled[i]);
    // 新客户没有档案可带，已填的留着；从老客户换过来的，要清掉上一位的资料
    if (c || last.existing) {
      if (typed && !appConfirm("本单已填的收货资料会换成这位客户的。确定换吗？")) {
        input.value = last.name;
        f.saleCustomerSelection = last.id ? { name: last.name, id: last.id } : null;
        return false;
      }
      keys.forEach((k) => (f.elements[k].value = c?.[k] || ""));
      f.elements.phone.dataset.phoneOriginal = f.elements.phone.value;
      syncPhoneDial(f.elements.phone);
      filled = read();
    }
    if (c) f.saleCustomerSelection = { name, id: c.id };
    last = { name, id: c?.id, existing: !!c };
    paint(c, name);
    if (f.querySelector(".sale-contact-details > summary")) {
      paintSaleContactDisclosure(f);
      if (c && read().every(Boolean)) f.querySelector(".sale-contact-details").open = false; // 资料齐了就收起
    }
    return true;
  };
  newPhone.addEventListener("change", () => {
    if (f.elements.phone.value.trim()) return;
    f.elements.phone.value = newPhone.value.trim();
    syncPhoneDial(f.elements.phone);
  });
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.setAttribute("aria-controls", "detail");
  input.removeAttribute("aria-controls");
  input.removeAttribute("aria-expanded");
  toggle.onclick = () =>
    openCustomerFinder(
      last.existing ? "" : input.value,
      (name, id) => {
        input.value = name;
        f.saleCustomerSelection = id ? { name, id } : null;
        if (!autofill()) return;
        draftTouched = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      },
      toggle,
    );
  input.addEventListener("input", () => {
    f.saleCustomerSelection = null;
  });
  input.addEventListener("change", autofill);
  return autofill;
}

function wirePartyPicker(f, buy) {
  const input = f.elements.party,
    box = f.querySelector("#partyOptions"),
    toggle = f.querySelector("#partyToggle"),
    type = buy ? "供货商" : "客户",
    table = buy ? "suppliers" : "customers";
  const autofill = buy ? () => {} : wireSaleCustomer(f, input, toggle);
  if (!buy) {
    f.addEventListener("submit", autofill, { capture: true });
    return;
  }
  const picker = document.createElement("select");
  picker.hidden = true;
  picker.setAttribute("aria-hidden", "true");
  picker.setAttribute("aria-label", type);
  box.append(picker);
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.setAttribute("aria-controls", "shoeSelectWheel");
  input.removeAttribute("aria-controls");
  input.removeAttribute("aria-expanded");
  picker.addEventListener("change", () => {
    input.value = picker.value;
    autofill();
    draftTouched = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  toggle.onclick = () => {
    const key = input.value.trim(),
      parties = d[table].filter((c) => !c.inactive_at).sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
      inactive = d[table].some((c) => c.name === key && c.inactive_at);
    picker.replaceChildren();
    for (const c of parties) {
      const o = new Option(c.name + (c.phone ? " · " + c.phone : ""), c.name);
      picker.add(o);
    }
    if (key && !inactive && !parties.some((c) => c.name === key))
      picker.add(new Option("＋ 使用新" + type + "：" + key, key));
    picker.selectedIndex = Array.from(picker.options).findIndex((o) => o.value === key);
    if (!picker.options.length) {
      appAlert(buy && inactive ? "该供货商已停用，请先在供货商管理恢复使用。" : "暂无" + type + "，直接输入新名称即可");
      input.focus();
      return;
    }
    openShoeSelect(picker, {
      title: interfaceLanguage.translate("选择" + type),
      search: true,
      trigger: toggle,
      query: key && !parties.some((c) => c.name === key) ? key : "",
    });
  };
  input.addEventListener("change", autofill);
  f.addEventListener("submit", autofill, { capture: true });
}

function supplierPickerSlot(kind, item) {
  if (kind !== "purchase" && kind !== "sale") throw Error("Unknown supplier picker");
  const id = String(item.id ?? ""),
    name = String(item.name ?? ""),
    detail = String(item.detail ?? "");
  const pressed = !!item.selected,
    selectedClass = pressed && id ? " supplier-tab-selected" + (kind === "sale" ? " sale-selected-supplier" : "") : "";
  const full = id ? ' data-sale-supplier-full="' + e(name) + '" title="' + e(name) + '" translate="no"' : "";
  return (
    '<span class="sale-supplier-slot"' +
    full +
    '><button data-use="' + (kind === "sale" ? "sale" : "purchase") + '.supplierChoice" type="button" class="secondary' +
    selectedClass +
    '" data-' +
    kind +
    '-supplier-id="' +
    e(id) +
    '" aria-pressed="' +
    String(pressed) +
    '"' +
    (item.disabled ? " disabled" : "") +
    ' aria-label="' +
    e(detail ? name + " · " + detail : name) +
    '">' +
    e(name) +
    "</button></span>"
  );
}

function supplierPickerCurrentName(kind, name) {
  if (!name) return "";
  const alias = kind === "sale" ? " sale-selected-supplier" : "";
  return (
    '<span class="supplier-tab-current' +
    alias +
    '" data-supplier-current-name tabindex="0" title="' +
    e(name) +
    '" data-sale-supplier-full="' +
    e(name) +
    '" translate="no">' +
    e(name) +
    "</span>"
  );
}

function supplierPickerMarkup(kind, items, otherMarkup = "", currentName = "") {
  return (
    '<div class="supplier-tab-strip" role="group" aria-label="常用供货商">' +
    supplierPickerCurrentName(kind, currentName) +
    items.map((item) => supplierPickerSlot(kind, item)).join("") +
    "</div>" +
    otherMarkup
  );
}

function supplierPickerReveal(host) {
  const strip = host.querySelector(".supplier-tab-strip"),
    selected = strip?.querySelector("[data-supplier-current-name],[aria-pressed=true]");
  if (!selected || !strip.clientWidth) return;
  // Scroll only the picker. Never shift the page or a nearby wheel.
  const box = strip.getBoundingClientRect(),
    target = selected.getBoundingClientRect();
  if (target.left < box.left - 1 || target.right > box.right + 1) {
    const delta =
      target.width > box.width || target.left < box.left ? target.left - box.left : target.right - box.right;
    strip.scrollLeft += delta;
  }
}

function supplierPickerPaintPurchase(host, currentId, currentName) {
  const strip = host.querySelector(".supplier-tab-strip");
  if (!strip) return;
  let onShortcut = false;
  for (const button of strip.querySelectorAll("[data-purchase-supplier-id]")) {
    const pressed = !!currentId && button.dataset.purchaseSupplierId === String(currentId);
    onShortcut ||= pressed;
    button.setAttribute("aria-pressed", String(pressed));
    button.classList.toggle("supplier-tab-selected", pressed);
  }
  const name = !onShortcut && currentId ? String(currentName ?? "") : "",
    previous = strip.querySelector("[data-supplier-current-name]");
  if (previous?.textContent !== name) {
    previous?.remove();
    if (name) strip.insertAdjacentHTML("afterbegin", supplierPickerCurrentName("purchase", name));
  }
  if (host._supplierCurrent !== currentId) {
    host._supplierCurrent = currentId;
    supplierPickerReveal(host);
  }
}

function purchaseSupplierHistoryRows(data, id) {
  const totals = new Map();
  for (const line of data.purchase_lines) {
    const tally = totals.get(line.purchase_id) || { qty: 0, cost: 0 };
    tally.qty += Number(line.qty) || 0;
    tally.cost += Math.round(Number(line.unit_cost) * 100) * (Number(line.qty) || 0);
    totals.set(line.purchase_id, tally);
  }
  return data.purchases
    .filter((p) => p.supplier_id === id && p.opening !== "debt")
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((p) => ({ p, ...(totals.get(p.id) || { qty: 0, cost: 0 }) }));
}

function showPurchaseSupplierHistory(supplier) {
  const rows = purchaseSupplierHistoryRows(d, supplier.id);
  dlg.innerHTML =
    '<div class="row"><h2>交易记录</h2>' +
    btn("purchase.supplierHistoryClose", "关闭", "close") +
    "</div><p><b>" +
    e(supplier.name) +
    "</b></p><div data-purchase-history></div>";
  const host = dlg.querySelector("[data-purchase-history]"),
    limit = 10;
  let page = 0;
  function draw() {
    const pages = Math.max(1, Math.ceil(rows.length / limit));
    host.innerHTML =
      (rows.length
        ? rows
            .slice(page * limit, (page + 1) * limit)
            .map(
              ({ p, qty, cost }) =>
                '<div class="record"><b>' +
                e(orderNumber(p)) +
                (p.opening ? " · 期初" : "") +
                (p.voided_at ? " · 已作废" : "") +
                '</b><p class="meta">' +
                e(recordDateKey(p.created_at)) +
                " · " +
                e(qty) +
                " 双 · " +
                e(fmt(cost / 100)) +
                "</p>" +
                btn("purchase.supplierHistoryDetail", "进货详情", "detail:purchase:" + p.id) +
                "</div>",
            )
            .join("")
        : '<p class="empty">这家供货商还没有已入库记录。</p>') +
      (pages > 1
        ? '<div class="row record-paging"><button data-use="purchase.supplierHistoryPrev" data-history-prev ' +
          (page === 0 ? "disabled" : "") +
          ">上一页</button><small>" +
          (page + 1) +
          " / " +
          pages +
          "</small><button data-use=purchase.supplierHistoryNext data-history-next " +
          (page === pages - 1 ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    wirePaging(host, "[data-history-prev]", "[data-history-next]", (step) => {
      page += step;
      draw();
    });
  }
  draw();
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}
