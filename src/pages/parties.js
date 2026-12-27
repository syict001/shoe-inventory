"use strict";

function customerRegionEditor(c) {
  const r = customerRegion(c);
  return (
    '<div class="customer-region-edit">' +
    customerRegionKeys
      .map((k) => field(k, customerRegionLabels[k], "text", 'maxlength="40" value="' + e(r[k]) + '"'))
      .join("") +
    "</div>"
  );
}

function wireCustomerRegionFilters(box, rows, onChange) {
  const selected = {};
  const draw = () => {
    box.innerHTML = customerRegionKeys
      .map((k, i) => {
        const options = i && !selected[customerRegionKeys[i - 1]] ? [] : customerRegionOptions(rows, k, selected);
        return options.length
          ? "<details><summary data-use=parties.regionOpen>" +
              customerRegionLabels[k] +
              "：" +
              e(selected[k] || interfaceLanguage.translate("全部")) +
              '</summary><div class="customer-region-choices">' +
              ["", ...options]
                .map(
                  (value) =>
                    '<button data-use="parties.region" type="button" class="secondary" data-region-key="' +
                    k +
                    '" data-region-value="' +
                    e(value) +
                    '" aria-pressed="' +
                    String((selected[k] || "") === value) +
                    '">' +
                    e(value || interfaceLanguage.translate("全部")) +
                    "</button>",
                )
                .join("") +
              "</div></details>"
          : "";
      })
      .join("");
  };
  box.onclick = (ev) => {
    const b = ev.target.closest("button[data-region-key]");
    if (!b) return;
    const { regionKey: k, regionValue: value } = b.dataset,
      index = customerRegionKeys.indexOf(k);
    if (index < 0) return;
    if ((selected[k] || "") !== value) {
      selected[k] = value;
      for (const after of customerRegionKeys.slice(index + 1)) delete selected[after];
    }
    draw();
    onChange();
    box.querySelectorAll("summary")[index]?.focus();
  };
  draw();
  return selected;
}

function customerWechatFields(c) {
  return (
    '<div class="fields customer-wechat-fields">' +
    field(
      "wechat_id",
      "微信号",
      "text",
      'maxlength="64" autocapitalize="none" spellcheck="false" autocomplete="off" value="' + e(c.wechat_id || "") + '"',
    ) +
    field(
      "wechat_nickname",
      "微信昵称",
      "text",
      'maxlength="64" autocomplete="off" value="' + e(c.wechat_nickname || "") + '"',
    ) +
    "</div>" +
    (mode === "demo" ? '<p class="meta">测试版是公开共享的，请勿填写真实微信号或昵称。</p>' : "")
  );
}

function customerWechatDisplay(c) {
  const id = String(c.wechat_id || "").trim(),
    nickname = String(c.wechat_nickname || "").trim();
  return (
    (nickname ? '<small>微信昵称：<span translate="no">' + e(nickname) + "</span></small>" : "") +
    (id
      ? '<div class="customer-wechat-id"><small>微信号：<span translate="no">' +
        e(id) +
        '</span></small><button data-use="parties.copyWechat" type="button" class="secondary" data-copy-customer-wechat="' +
        e(c.id) +
        '">复制微信号</button><span class="meta" data-copy-wechat-status role="status" hidden></span><input readonly data-copy-wechat-fallback aria-label="微信号" value="' +
        e(id) +
        '" hidden></div>'
      : "")
  );
}

async function copyCustomerWechat(button) {
  const id = String(d.customers.find((c) => c.id === button.dataset.copyCustomerWechat)?.wechat_id || "").trim();
  const box = button.closest(".customer-wechat-id"),
    note = box.querySelector("[data-copy-wechat-status]"),
    fallback = box.querySelector("[data-copy-wechat-fallback]");
  if (!id || button.disabled) return;
  button.disabled = true;
  const report = (text) => {
    showMessage(note, text);
  };
  try {
    if (typeof navigator.clipboard?.writeText !== "function") throw Error("clipboard unavailable");
    await navigator.clipboard.writeText(id);
    fallback.hidden = true;
    report("微信号已复制");
  } catch (err) {
    if (!box.isConnected) return;
    fallback.value = id;
    fallback.hidden = false;
    fallback.focus({ preventScroll: true });
    fallback.select();
    let copied = false;
    try {
      copied = typeof document.execCommand === "function" && document.execCommand("copy");
    } catch (_) {}
    if (copied) {
      fallback.hidden = true;
      report("微信号已复制");
    } else report("已选中微信号，请用手机的复制菜单。");
  } finally {
    button.disabled = false;
  }
}

function buildCustomerRatings(data) {
  const shipped = new Map(
    data.sales.filter((s) => s.status === "已发货").map((s) => [s.id, { customer: s.customer_id, pairs: 0, total: 0 }]),
  );
  const received = new Set(data.returns.filter((r) => r.status === "已收货").map((r) => r.id));
  const shipmentLines = new Map(data.shipment_lines.map((l) => [l.id, l.sale_line_id])),
    returnedPairs = new Map();
  for (const line of data.return_lines) {
    if (!received.has(line.return_id)) continue;
    const saleLine = shipmentLines.get(line.shipment_line_id);
    if (saleLine) returnedPairs.set(saleLine, (returnedPairs.get(saleLine) || 0) + Number(line.qty || 0));
  }
  for (const line of data.sale_lines) {
    const order = shipped.get(line.sale_id);
    if (!order) continue;
    const pairs = Math.max(0, Number(line.qty) - Math.max(0, returnedPairs.get(line.id) || 0));
    order.pairs += pairs;
    order.total += pairs * cents(line.unit_price);
  }
  const ratings = new Map();
  for (const o of shipped.values()) {
    if (!(o.pairs > 0)) continue;
    const r = ratings.get(o.customer) || { count: 0, total: 0, stars: 0 };
    r.count++;
    r.total += o.total;
    ratings.set(o.customer, r);
  }
  for (const r of ratings.values()) {
    const countScore = customerStarOrderSteps.filter((v) => r.count >= v).length;
    const amountScore = customerStarAmountSteps.filter((v) => r.total >= v).length;
    r.stars = 1 + Math.floor((countScore + amountScore) / 2);
  }
  return ratings;
}

function customerRatingBadge(r) {
  const tr = (key) => interfaceLanguage.translate(key);
  if (!r || !r.stars) return '<small class="customer-rating-empty">' + e(tr("暂无成交")) + "</small>";
  const title = tr("客户星级：{n} / 5").replace("{n}", String(r.stars));
  const meta = tr("成交 {n} 单 · 净额 {amount}")
    .replace("{n}", String(r.count))
    .replace("{amount}", fmt(yuan(r.total)));
  return (
    '<small class="customer-rating-stars" role="img" aria-label="' +
    e(title) +
    '" title="' +
    e(title) +
    '"><span aria-hidden="true">' +
    "★".repeat(r.stars) +
    '</span><span aria-hidden="true" class="customer-rating-unfilled">' +
    "☆".repeat(5 - r.stars) +
    '</span></small><small class="customer-rating-meta">' +
    e(meta) +
    "</small>"
  );
}

function customerRatingHelp() {
  return '<details class="customer-rating-help"><summary data-use="parties.rating">星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}

function supplierRowActions(supplier, used) {
  const action = supplier.inactive_at ? "restore" : used ? "disable" : "";
  return (
    (action ? btn("parties.supplierState", action === "restore" ? "恢复使用" : "停用", "supplier-state:" + action + ":" + supplier.id) : "") +
    btn("parties.supplierDelete", "删除", "supplier-state:delete:" + supplier.id, used ? "secondary" : "danger")
  );
}

function orderedSuppliers(rows) {
  const rank = (s) =>
    Number.isSafeInteger(s.display_order) && s.display_order >= 0 ? s.display_order : Number.MAX_SAFE_INTEGER;
  return rows.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "zh-CN"));
}

function saveSupplierOrder(data, ids) {
  const rows = new Map(data.suppliers.map((s) => [String(s.id), s]));
  if (ids.length !== rows.size || new Set(ids).size !== rows.size || ids.some((id) => !rows.has(id)))
    throw Error("供货商名单已更新，请关闭后重新排序。");
  ids.forEach((id, i) => {
    rows.get(id).display_order = i;
  });
}

function showSupplierOrder() {
  const rows = orderedSuppliers(d.suppliers),
    ids = rows.map((s) => String(s.id));
  if (ids.length < 2) {
    appAlert("至少需要两家供货商才能排序。");
    return;
  }
  dlg.innerHTML =
    '<div class="row"><h2>供货商排序</h2>' +
    btn("parties.sortClose", "关闭", "close") +
    '</div><p>拖动左侧把手，或点上下箭头。保存后，进货和销售会同步更新。</p><div class="supplier-order-list" data-supplier-order-list></div><p class="meta" data-supplier-order-status role="status"></p><button data-use="parties.sortSave" type="button" data-supplier-order-save>保存顺序</button>';
  const list = dlg.querySelector("[data-supplier-order-list]"),
    status = dlg.querySelector("[data-supplier-order-status]"),
    save = dlg.querySelector("[data-supplier-order-save]"),
    close = dlg.querySelector('[data-action="close"]');
  list.innerHTML = rows
    .map(
      (s) =>
        '<div class="supplier-order-row" data-sort-id="' +
        e(s.id) +
        '"><span class="supplier-sort-grip" data-sort-grip aria-hidden="true">⠿</span><span>' +
        e(s.name) +
        (s.inactive_at ? "（已停用）" : "") +
        '</span><button data-use="parties.sortUp" type="button" class="secondary" data-sort-step="-1" aria-label="上移">↑</button><button data-use="parties.sortDown" type="button" class="secondary" data-sort-step="1" aria-label="下移">↓</button></div>',
    )
    .join("");
  function boundaries() {
    [...list.children].forEach((row, i) => {
      row.querySelector('[data-sort-step="-1"]').disabled = i === 0;
      row.querySelector('[data-sort-step="1"]').disabled = i === ids.length - 1;
    });
  }
  let drag = null;
  list.onclick = (ev) => {
    const button = ev.target.closest("[data-sort-step]");
    if (!button || save.disabled) return;
    const row = button.closest("[data-sort-id]"),
      adjacent = Number(button.dataset.sortStep) < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!adjacent) return;
    if (adjacent === row.previousElementSibling) list.insertBefore(row, adjacent);
    else list.insertBefore(adjacent, row);
    boundaries();
    (button.disabled ? row.querySelector("button:not([disabled])") : button)?.focus();
  };
  list.onpointerdown = (ev) => {
    if (save.disabled || drag || ev.button !== 0 || !ev.target.closest("[data-sort-grip]")) return;
    ev.preventDefault();
    drag = { row: ev.target.closest("[data-sort-id]"), id: ev.pointerId, y: ev.clientY };
    list.setPointerCapture(ev.pointerId);
    drag.row.classList.add("sorting");
  };
  list.onpointermove = (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    drag.y = ev.clientY;
    const hover = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-sort-id]");
    if (!hover || hover === drag.row || hover.parentNode !== list) return;
    const rect = hover.getBoundingClientRect();
    list.insertBefore(drag.row, ev.clientY < rect.top + rect.height / 2 ? hover : hover.nextElementSibling);
  };
  const timer = setInterval(() => {
    if (!dlg.open || !list.isConnected) {
      clearInterval(timer);
      return;
    }
    if (!drag) return;
    const rect = list.getBoundingClientRect();
    if (drag.y < rect.top + 22) list.scrollTop -= 10;
    else if (drag.y > rect.bottom - 22) list.scrollTop += 10;
  }, 35);
  list.onpointerup =
    list.onpointercancel =
    list.onlostpointercapture =
      (ev) => {
        if (!drag || drag.id !== ev.pointerId) return;
        drag.row.classList.remove("sorting");
        drag = null;
        boundaries();
      };
  save.onclick = async () => {
    if (drag || save.disabled) return;
    const next = [...list.children].map((row) => row.dataset.sortId);
    if (next.every((id, i) => id === ids[i])) {
      dlg.close();
      return;
    }
    save.disabled = close.disabled = true;
    try {
      showMessage(status, "正在保存…");
      if (
        await act(
          () => saveSupplierOrder(d, next),
          (m) => {
            showMessage(status, m);
          },
          null,
          false,
        )
      ) {
        dlg.close();
        render();
      }
    } catch (err) {
      showMessage(status, err.message);
    } finally {
      save.disabled = close.disabled = false;
    }
  };
  boundaries();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function partiesPage(table) {
  const customer = table === "customers",
    label2 = customer ? "客户" : "供货商",
    ratings = customer ? buildCustomerRatings(d) : null;
  root.innerHTML =
    head(
      label2 + "管理",
      (customer ? "" : '<button data-use="parties.sortOpen" type="button" class="secondary" data-open-supplier-order>排序</button>') +
        btn("parties.new", "新增" + label2, "partynew:" + table, ""),
    ) +
    '<div class="actions" style="margin:0 0 12px">' +
    btn("parties.customers", "客户管理", "customers", customer ? "" : "secondary") +
    btn("parties.suppliers", "供货商管理", "suppliers", customer ? "secondary" : "") +
    '</div><div class="panel record-filters"><label>搜索' +
    label2 +
    '<input id="partySearch" placeholder="' +
    (customer ? "名称、联系人、电话、地址或微信" : "名称、联系人、电话或地址") +
    '"></label>' +
    '<label>状态<select id="' +
    (customer ? "customerListFilter" : "supplierListFilter") +
    '"><option value="all">全部</option><option value="active">正常</option><option value="inactive">已停用</option></select></label>' +
    (customer ? '<div id="customerRegionFilters" class="customer-region-filters"></div>' : "") +
    '</div><div id="partyList"></div>';
  if (!customer) root.querySelector("[data-open-supplier-order]").onclick = showSupplierOrder;
  if (customer) root.querySelector(".record-filters").insertAdjacentHTML("beforeend", customerRatingHelp());
  const search = document.getElementById("partySearch"),
    state = document.getElementById(customer ? "customerListFilter" : "supplierListFilter"),
    list = document.getElementById("partyList");
  if (state) state.value = customer ? customerListFilter : supplierListFilter;
  let page = partyPageState[table] || 0;
  const pageSize = 50;
  const regionSelection = customer
    ? wireCustomerRegionFilters(document.getElementById("customerRegionFilters"), d.customers, () => {
        page = 0;
        draw();
      })
    : {};
  const draw = () => {
    const key = search.value.trim().toLowerCase(),
      phoneKey = key.replace(/[\s()+\-]/g, ""),
      byPhone = /^[0-9]{2,}$/.test(phoneKey),
      linked = customer ? new Set(d.sales.map((o) => o.customer_id)) : supplierReferences(d),
      listFilter = customer ? customerListFilter : supplierListFilter;
    const rows = (customer ? d[table] : orderedSuppliers(d[table])).filter(
      (c) =>
        (!customer || customerRegionMatches(c, regionSelection)) &&
        (listFilter === "all" || (listFilter === "inactive" ? !!c.inactive_at : !c.inactive_at)) &&
        ([
          c.name,
          c.contact,
          c.phone,
          c.recipient,
          c.delivery_address,
          c.address,
          c.notes,
          ...(customer ? [c.wechat_id, c.wechat_nickname] : []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(key) ||
          (customer && byPhone && (c.phone || "").replace(/[^0-9]/g, "").includes(phoneKey))),
    );
    if (customer)
      rows.sort(
        (a, b) =>
          (ratings.get(b.id)?.stars || 0) - (ratings.get(a.id)?.stars || 0) || a.name.localeCompare(b.name, "zh-CN"),
      );
    const ordered = businessListSorted(table, rows, {
        name: (c) => c.name,
        contact: (c) => c.contact || c.recipient || c.phone,
        address: (c) => (customer ? c.delivery_address : c.address),
      }),
      pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
    page = Math.min(page, pageCount - 1);
    partyPageState[table] = page;
    const visible = ordered.slice(page * pageSize, (page + 1) * pageSize),
      pager =
        pageCount > 1
          ? '<div class="row" style="justify-content:space-between;gap:6px;margin:8px 0"><button data-use="parties.prev" type="button" class="secondary" data-party-page="prev" ' +
            (page === 0 ? "disabled" : "") +
            '>上一页</button><span class="meta">第 ' +
            (page + 1) +
            " / " +
            pageCount +
            ' 页</span><button data-use="parties.next" type="button" class="secondary" data-party-page="next" ' +
            (page + 1 >= pageCount ? "disabled" : "") +
            ">下一页</button></div>"
          : "";
    list.innerHTML =
      '<div class="record-count">共 ' +
      rows.length +
      " 条</div>" +
      pager +
      (rows.length
        ? '<div class="record-list party-list" data-party-list="' +
          table +
          '"><table><thead><tr>' +
          businessListHead(table, "name", "名称") +
          businessListHead(table, "contact", "联系人/电话") +
          businessListHead(table, "address", "地址") +
          "<th>操作</th></tr></thead><tbody>" +
          visible
            .map((c) => {
              const used = linked?.has(c.id),
                action = c.inactive_at ? "restore" : used ? "disable" : "delete",
                actionLabel = action === "restore" ? "恢复使用" : action === "disable" ? "停用" : "删除";
              const actions = customer
                ? btn("parties.customerState", 
                    actionLabel,
                    "customer-state:" + action + ":" + c.id,
                    action === "delete" ? "danger" : "secondary",
                  )
                : supplierRowActions(c, used);
              return (
                '<tr><td><button data-use="parties.detail" type="button" class="party-name" data-action="partyview:' +
                table +
                ":" +
                c.id +
                '"><b translate="no">' +
                e(c.name) +
                "</b>" +
                "</button>" +
                (c.inactive_at ? '<small class="party-off">已停用</small>' : "") +
                (customer ? customerRatingBadge(ratings.get(c.id)) : "") +
                '</td><td><span class="party-contact">' +
                e(c.contact || c.recipient || "—") +
                '</span><small class="party-phone">' +
                phoneDialDisplay(c.phone) +
                "</small>" +
                (customer ? customerWechatDisplay(c) : "") +
                "</td><td>" +
                e((customer ? c.delivery_address : c.address) || "未填写") +
                "</td><td>" +
                (customer ? btn("parties.transactions", "交易记录", "customer-transactions:" + c.id) : "") +
                btn("parties.edit", "编辑", "partyedit:" + table + ":" + c.id) +
                actions +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>" +
          pager
        : '<div class="empty">暂无匹配资料</div>');
    wireBusinessListSort(list, table, () => {
      page = 0;
      draw();
    }); // 客户、供货商各自记住所选列。
  };
  if (customer)
    list.addEventListener("click", (ev) => {
      const button = ev.target.closest("[data-copy-customer-wechat]");
      if (button) copyCustomerWechat(button);
    });
  list.addEventListener("click", (ev) => {
    const button = ev.target.closest("[data-party-page]");
    if (!button || button.disabled) return;
    ev.stopPropagation();
    page = Math.max(0, page + (button.dataset.partyPage === "next" ? 1 : -1));
    draw();
  });
  search.oninput = () => {
    page = 0;
    draw();
  };
  if (state)
    state.onchange = () => {
      if (customer) customerListFilter = state.value;
      else supplierListFilter = state.value;
      page = 0;
      draw();
    };
  draw();
}

// 点名字先看资料，不能改；要改再点「编辑」
function partyDetail(table, id) {
  const c = get(d, table, id),
    customer = table === "customers",
    row = (label, html) => '<div class="party-detail-row"><dt>' + label + "</dt><dd>" + (html || "未填写") + "</dd></div>",
    text = (value) => (value ? '<span translate="no">' + e(value) + "</span>" : "");
  dlg.innerHTML =
    '<div data-view-only data-party-detail><div class="row"><h2>' +
    (customer ? "客户详情" : "供货商详情") +
    "</h2>" +
    btn("parties.detailClose", "关闭", "close") +
    '</div><h3 translate="no">' +
    e(c.name) +
    "</h3>" +
    (c.inactive_at ? '<p class="meta">已停用</p>' : "") +
    "<dl>" +
    row("联系人", text(c.contact)) +
    (customer ? row("收货人", text(c.recipient)) : "") +
    row("电话", phoneDialDisplay(c.phone)) +
    row(customer ? "收货地址" : "地址", text(customer ? c.delivery_address : c.address)) +
    (customer ? row("微信资料", customerWechatDisplay(c)) : "") +
    row("备注", text(c.notes)) +
    '</dl><div class="actions">' +
    (customer ? '<button data-use="parties.transactions" type="button" class="secondary" data-party-history>交易记录</button>' : "") +
    '<button data-use="parties.edit" type="button" class="secondary" data-party-edit>编辑</button></div></div>';
  dlg.querySelector("[data-party-edit]").onclick = () => partyEditor(table, id);
  if (customer) {
    dlg.querySelector("[data-party-history]").onclick = () =>
      openCustomerOrderHistory("", { customerId: id, restore: true, fromDetail: true });
    const copy = dlg.querySelector("[data-copy-customer-wechat]");
    if (copy) copy.onclick = () => copyCustomerWechat(copy);
  }
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// 停用、恢复、删除客户或供货商的确认按钮
function wirePartyState(change, id, action) {
  const button = dlg.querySelector("[data-party-confirm]"),
    message = dlg.querySelector("[data-party-status]");
  if (!button) return;
  button.onclick = async () => {
    if (saving || button.disabled) return;
    const close = dlg.querySelector('[data-action="close"]'),
      report = (m) => {
        showMessage(message, m);
      };
    button.disabled = close.disabled = true;
    report("正在保存到数据库…");
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!button.isConnected || !dlg.open) return;
      if (await act(() => change(d, id, action), report)) dlg.close();
    } catch (err) {
      report(err.message);
    } finally {
      button.disabled = close.disabled = false;
    }
  };
}

function customerStateDialog(action, id) {
  if (saving || !["delete", "disable", "restore"].includes(action)) return;
  const customer = get(d, "customers", id),
    label2 = action === "delete" ? "删除" : action === "disable" ? "停用" : "恢复使用";
  const pending = action === "disable" && d.sales.some((s) => s.customer_id === id && s.status === "待发货");
  const warning =
    action === "delete"
      ? "此客户没有销售单。删除后，这条客户资料不能恢复。"
      : action === "disable"
        ? pending
          ? "这个客户还有未发货订单，请先发货或取消该订单，再停用客户。"
          : "停用后不能再为这个客户开新单。历史销售、发货、退货和对账仍可查看。"
        : "恢复后，可以再次为这个客户开单。";
  dlg.innerHTML =
    '<div class="row"><h2>' +
    label2 +
    "客户</h2>" +
    btn("parties.confirmClose", "关闭", "close") +
    "</div><p><strong>" +
    e(customer.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (pending
      ? ""
      : '<button data-use="parties.customerConfirm" type="button" data-party-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        label2 +
        "</button>") +
    '<p role="status" class="meta" data-party-status hidden></p>';
  wirePartyState(customerStateChange, id, action);
  dlg.open || dlg.showModal();
}

function supplierStateDialog(action, id) {
  if (saving || !["delete", "disable", "restore"].includes(action)) return;
  const supplier = get(d, "suppliers", id),
    blocked = action === "delete" && supplierReferences(d).has(id);
  const title = action === "delete" ? "删除供货商" : action === "disable" ? "停用供货商" : "恢复供货商";
  const buttonText = action === "delete" ? "删除" : action === "disable" ? "停用" : "恢复使用";
  const warning =
    action === "delete"
      ? blocked
        ? "这家供货商已有采购单，不能删除。请使用「停用」保留历史单据。"
        : "此供货商没有历史采购单。删除后，这条资料不能恢复。"
      : action === "disable"
        ? "停用后不能再向此供货商新开采购单。已有库存可照常销售，历史单据和对账记录仍可查看。"
        : "恢复后，进货时可以再次选择这个供货商。";
  dlg.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    btn("parties.supplierConfirmClose", "关闭", "close") +
    "</div><p><strong>" +
    e(supplier.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (blocked
      ? ""
      : '<button data-use="parties.supplierConfirm" type="button" data-party-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        buttonText +
        "</button>") +
    '<p role="status" class="meta" data-party-status hidden></p>';
  wirePartyState(supplierStateChange, id, action);
  dlg.open || dlg.showModal();
}

function partyEditor(table, id) {
  const c = id ? get(d, table, id) : {},
    customer = table === "customers",
    label2 = customer ? "客户" : "供货商",
    expectedParty = id ? partyEditToken(table, c) : null;
  dlg.innerHTML =
    '<div class="row"><h2>' +
    (id ? "编辑" : "新增") +
    label2 +
    "</h2>" +
    btn("parties.editClose", "关闭", "close") +
    '</div><form id="partyForm">' +
    field("name", label2 + "名称", "text", 'required maxlength="120" value="' + e(c.name || "") + '"') +
    field("contact", "联系人", "text", 'maxlength="120" value="' + e(c.contact || "") + '"') +
    (customer ? field("recipient", "收货人", "text", 'maxlength="120" value="' + e(c.recipient || "") + '"') : "") +
    phoneField("电话", c.phone) +
    (customer ? customerWechatFields(c) + customerRegionEditor(c) : "") +
    '<label>地址<textarea name="' +
    (customer ? "delivery_address" : "address") +
    '" maxlength="500" rows="3">' +
    e((customer ? c.delivery_address : c.address) || "") +
    '</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">' +
    e(c.notes || "") +
    '</textarea></label><button data-use="parties.save" type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';
  const f = dlg.querySelector("form"),
    button = f.querySelector("button"),
    message = f.querySelector("[data-save-status]"),
    close = dlg.querySelector('[data-action="close"]'),
    report = (value) => {
      showMessage(message, value);
    };
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), button.disabled)) return;
    const v = {};
    for (const key of [
      "name",
      "contact",
      "recipient",
      "phone",
      "address",
      "delivery_address",
      "notes",
      ...customerRegionKeys,
      ...customerWechatKeys,
    ]) {
      const input = f.elements.namedItem(key);
      input && (v[key] = input.value);
    }
    ((button.disabled = !0), (close.disabled = !0), (button.textContent = "保存中…"), report("正在保存到数据库…"));
    try {
      (await act(() => saveParty(d, table, id, v, expectedParty), report)) &&
        (dlg.close(), showCloudStatus(label2 + "已保存到数据库"));
    } catch (err) {
      report("保存状态未确认，请先核对列表再试。");
    } finally {
      ((button.disabled = !1), (close.disabled = !1), (button.textContent = "保存"));
    }
  }),
    dlg.open || dlg.showModal());
}
