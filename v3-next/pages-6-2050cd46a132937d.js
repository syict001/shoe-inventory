"use strict";
// pages/shipping
function confirmShipment(id) {
  if (saving || dlg.open) return;
  const order = get(d, "sales", id);
  if (order.status !== "待发货") return;
  dlg.innerHTML =
    '<div class="row"><h2>确认发货</h2>' +
    btn("ship.confirmClose", "关闭", "close") +
    "</div><p><b>" +
    e(orderNumber(order)) +
    "</b> · " +
    e(get(d, "customers", order.customer_id).name) +
    '</p><p>确认仓库已配货并发出？</p><div class="actions"><button data-use="ship.confirmSubmit" type="button" data-confirm-this-shipment>确认发货</button></div><p class="notice" data-ship-result role="status" tabindex="-1" hidden></p>';
  const go = dlg.querySelector("[data-confirm-this-shipment]"),
    close = dlg.querySelector('[data-action="close"]'),
    status = dlg.querySelector("[data-ship-result]");
  const translate = (key) => interfaceLanguage.translate(key);
  const report = (message, good = false) => {
    status.classList.toggle("ship-done", good);
    showMessage(status, message, good ? "ok" : "");
  };
  go.onclick = async () => {
    if (go.disabled || saving || !dlg.open) return;
    go.disabled = close.disabled = true;
    report(translate("正在保存…"));
    if (syncPending)
      try {
        await syncPending;
      } catch (err) {}
    if (!go.isConnected || !dlg.open) return;
    let shipmentId;
    const ok = await act(
      () => {
        shipmentId = ship(d, id);
      },
      (message) => report(translate(message)),
      () => {},
      false,
    );
    if (!go.isConnected) return;
    close.disabled = false;
    if (!ok) {
      go.disabled = false;
      return;
    }
    const shipment = get(d, "shipments", shipmentId),
      closedLabel = translate("已发货");
    shoeConfirmMark(go, closedLabel);
    for (const button of root.querySelectorAll("button[data-action]")) {
      if (button.dataset.action === "ship:" + id) {
        button.disabled = true;
        button.textContent = closedLabel;
        const badge = button.closest("article,tr")?.querySelector(".status,.record-status");
        if (badge) {
          badge.textContent = closedLabel;
          badge.classList.remove("pending", "record-pending");
        }
      } else if (button.dataset.action === "wechat:" + id) {
        button.disabled = true;
      }
    }
    const count = root.querySelector(".home-stat[data-action='ship-pending'] strong");
    if (count?.firstChild?.nodeType === 3)
      count.firstChild.data = translate(d.sales.filter((s) => s.status === "待发货").length + " 单");
    report(translate("发货成功") + " · " + orderNumber(shipment), true);
    status.focus({ preventScroll: true });
  };
  dlg.showModal();
  dlg.scrollTop = 0;
  close.focus({ preventScroll: true });
}

function shipmentActions(s) {
  return s.status !== "待发货"
    ? ""
    : s.warehouse_notified_at
      ? btn("ship.ship", "确认发货", "ship:" + s.id, "") + btn("ship.wechat", s.wechat_sent_at ? "微信已发 · 再发" : "发送配货单", "wechat:" + s.id)
      : btn("ship.notify", "通知库房", "notify:" + s.id, "");
  return s.status !== "待发货"
    ? ""
    : s.delivery_address
      ? s.warehouse_notified_at
        ? btn("ship.ship", "确认发货", "ship:" + s.id, "") +
          btn("ship.wechat", s.wechat_sent_at ? "微信已发 · 再发" : "发送配货单", "wechat:" + s.id)
        : btn("ship.notify", "通知库房", "notify:" + s.id, "") + btn("ship.address", "修改地址", "address:" + s.id)
      : btn("ship.address", "填写地址", "address:" + s.id);
}

function shipmentMoreActions(order, shipment) {
  if (mode === "warehouse" || mode === "gate") return "";
  const actions =
    (canRegisterLogistics(order) ? btn("ship.logistics", order.logistics ? "修改物流" : "物流登记", "logistics:" + order.id) : "") +
    sellerSaleRowActions(order) +
    relatedDocumentAction(shipment ? "shipment" : "sale", shipment?.id || order.id);
  return actions
    ? '<details class="ship-more-actions"><summary data-use="ship.more">' +
        e(returnActionLabel("更多", "More", "その他")) +
        '</summary><div class="ship-more-items">' +
        actions +
        "</div></details>"
    : "";
}

function pickingGroups(items) {
  const suppliers = new Map();
  let total = 0,
    valid = Array.isArray(items) && items.length > 0;
  for (const item of items || []) {
    const {
      model = "",
      product_name = "",
      color = "",
      category = "",
      supplier_id = "",
      supplier_name = "",
      condition = "",
      brand = "",
    } = item;
    const supplierKey = JSON.stringify([supplier_id || null, supplier_id ? "" : supplier_name]),
      modelKey = JSON.stringify([model, product_name, category, brand]),
      colorKey = JSON.stringify([color, condition]);
    const size = String(item.size ?? "");
    if (!Number.isSafeInteger(item.qty) || item.qty < 1 || !model || !color || !size) {
      valid = false;
      continue;
    }
    if (!suppliers.has(supplierKey)) suppliers.set(supplierKey, { name: supplier_name, total: 0, models: new Map() });
    const supplier = suppliers.get(supplierKey);
    if (!supplier.name && supplier_name) supplier.name = supplier_name;
    if (!supplier.models.has(modelKey))
      supplier.models.set(modelKey, { model, product_name, category, brand, total: 0, colors: new Map() });
    const product = supplier.models.get(modelKey);
    if (!product.colors.has(colorKey)) product.colors.set(colorKey, { color, condition, total: 0, sizes: new Map() });
    const group = product.colors.get(colorKey);
    group.sizes.set(size, (group.sizes.get(size) || 0) + item.qty);
    group.total += item.qty;
    product.total += item.qty;
    supplier.total += item.qty;
    total += item.qty;
  }
  const cmp = (a, b) => String(a).localeCompare(String(b), "zh-CN", { numeric: true });
  const ordered = [...suppliers.values()]
    .sort((a, b) => cmp(a.name, b.name))
    .map((supplier) => ({
      ...supplier,
      models: [...supplier.models.values()]
        .sort((a, b) => cmp(a.model, b.model))
        .map((product) => ({ ...product, colors: [...product.colors.values()].sort((a, b) => cmp(a.color, b.color)) })),
    }));
  return { suppliers: ordered, total, valid };
}

function pickingGroupMarkup(suppliers) {
  return suppliers
    .map(
      (supplier) =>
        '<section class="warehouse-picking-supplier" data-supplier-group>' +
        (mode === "warehouse" && !supplier.name
          ? ""
          : '<div class="warehouse-picking-product"><b>供货商：' +
            e(supplier.name || "未记录") +
            "</b><small>小计 " +
            e(supplier.total) +
            "双</small></div>") +
        supplier.models
          .map(
            (product) =>
              '<div class="warehouse-picking-model" data-model-group><div class="warehouse-picking-model-title"><b>' +
              e(product.model) +
              "</b>" +
              (product.product_name ? "<span>" + e(product.product_name) + "</span>" : "") +
              "</div>" +
              product.colors
                .map(
                  (color) =>
                    '<div class="warehouse-picking-item"><span class="warehouse-picking-color">' +
                    e(color.color + (color.condition ? " · " + color.condition : "")) +
                    '</span><div class="warehouse-picking-sizes">' +
                    [...color.sizes]
                      .sort(([a], [b]) => String(a).localeCompare(String(b), "zh-CN", { numeric: true }))
                      .map(([size, n]) => '<span data-size-qty="' + e(n) + '">' + e(size) + "×" + e(n) + "</span>")
                      .join("") +
                    '</div><small class="warehouse-picking-color-total">小计 ' +
                    e(color.total) +
                    "双</small></div>",
                )
                .join("") +
              "</div>",
          )
          .join("") +
        "</section>",
    )
    .join("");
}

function pickingHasTime(value) {
  return (
    typeof value === "string" && /[T ]\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) && !!beijingDateKey(value)
  );
}

function pickingTime(value, dateOnly = "") {
  if (pickingHasTime(value)) {
    const clock = beijingClock(value).toISOString();
    return clock.slice(0, 10) + " " + clock.slice(11, 16);
  }
  return dateOnly || "时间未记录";
}

function ownerPickingProject(data) {
  const variants = new Map(data.variants.map((v) => [v.id, v])),
    products = new Map(data.products.map((p) => [p.id, p])),
    suppliers = new Map(data.suppliers.map((x) => [x.id, x.name])),
    source = lotSupplierLookup(data);
  return (lines, sale) => {
    const saved = new Map(
      (Array.isArray(sale.receipt_snapshot?.lines) ? sale.receipt_snapshot.lines : []).map((l) => [l.id, l]),
    );
    return lines.map((line) => {
      const v = variants.get(line.variant_id),
        p = v && products.get(v.product_id),
        supplier = source(line.lot_id),
        original = saved.get(line.id);
      const frozen = original && original.variant_id === line.variant_id && original.qty === line.qty ? original : null;
      // Original ticket specifications are frozen where recorded; quantities always
      // come from the original sale line, not a possibly stale display snapshot.
      const model = frozen?.sku || p?.sku,
        color = frozen?.color || v?.color,
        size = frozen?.size || v?.size;
      return {
        model: model || "型号未记录",
        product_name: frozen?.productName || p?.name || "",
        category: p?.category || "",
        brand: p?.brand || "",
        color: color || "颜色未记录",
        size: size || "尺码未记录",
        condition: line.condition,
        qty: line.qty,
        supplier_id: supplier,
        supplier_name: suppliers.get(supplier) || "",
        metadataIncomplete:
          !model || !color || !size || !supplier || !suppliers.has(supplier) || Boolean(original && !frozen),
      };
    });
  };
}

function pickingCards(rows, logisticsFor, warehouse = true, ownerItems) {
  return (
    '<div class="warehouse-picking-list">' +
    rows
      .map(({ s, c, sh, ls, qty }) => {
        const original = warehouse
          ? warehouseSnapshot?.orders?.find((o) => o.id === s.id) || {}
          : { ...s, shipped_at: sh?.shipped_at, shipped_by_name: sh?.shipped_by_name || s.shipped_by_name };
        const projected = warehouse ? ls : ownerItems(ls, s),
          groups = pickingGroups(projected),
          valid = groups.valid && groups.total === qty && !original.supplierAllocationIncomplete;
        const missing = !warehouse && projected.some((x) => x.metadataIncomplete);
        const items =
          pickingGroupMarkup(groups.suppliers) +
          (original.supplierAllocationIncomplete
            ? '<p role="alert" class="notice">供货商配货分配未核实，已保留原单全部尺码及双数。请刷新后再确认发货。</p>'
            : !valid
              ? '<p role="alert" class="notice">配货规格或数量异常，请重新读取订单核对后再发货。</p>'
              : missing
                ? '<small class="meta">部分历史商品来源或规格未记录，请核对原单。</small>'
                : "");
        const shipped = s.status === "已发货",
          note = original.picking_note,
          actor = original.shipped_by_name;
        const actions = warehouse
          ? btn("warehouse.pickDetail", "详情", "wh-pick:" + s.id) +
            (valid && !shipped && s.status === "待发货" ? btn("warehouse.ship", "确认发货", "wh-ship:" + s.id, "") : "")
          : btn("ship.detail", "详情", "detail:" + (sh ? "shipment:" + sh.id : "sale:" + s.id)) + shipmentActions(s);
        return (
          '<article class="warehouse-picking-order" data-picking-order="' +
          e(s.id) +
          '"><div class="warehouse-picking-head"><b>' +
          e(orderNumber(s)) +
          '</b><span class="record-status ' +
          (shipped ? "" : "record-pending") +
          '">' +
          e(saleState(s)) +
          "</span></div><small>开单：" +
          e(pickingTime(original.created_at, original.date ? original.date + "（时间未记录）" : "")) +
          "</small>" +
          (!warehouse ? "<small>客户：" + e(c?.name || "未记录") + "</small>" : "") +
          (s.recipient || s.delivery_address
            ? "<small>收货：" + e([s.recipient, s.delivery_address].filter(Boolean).join(" · ")) + "</small>"
            : !warehouse
              ? "<small>未填写地址</small>"
              : "") +
          items +
          (typeof note === "string" && note.trim()
            ? '<small class="warehouse-picking-note">配货备注：' + e(note) + "</small>"
            : "") +
          (shipped
            ? "<small>发货单：" +
              e(warehouse ? sh?.doc_no || "未记录" : sh ? orderNumber(sh) : "未记录") +
              " · 发货：" +
              e(pickingTime(original.shipped_at)) +
              "</small><small>操作人：" +
              e(typeof actor === "string" && actor.trim() ? actor : "未记录") +
              "</small>"
            : "") +
          (logisticsFor(s.id).tracking_no ? "<small>物流单号：" + e(logisticsFor(s.id).tracking_no) + "</small>" : "") +
          (s.logistics
            ? '<small data-ship-logistics>物流：<span translate="no">' +
              e(
                [
                  s.logistics.carrier,
                  s.logistics.goods_no,
                  s.logistics.tracking_no === logisticsFor(s.id).tracking_no ? "" : s.logistics.tracking_no,
                ]
                  .filter(Boolean)
                  .join(" · ") || "已登记",
              ) +
              "</span></small>"
            : "") +
          '<div class="warehouse-picking-footer"><b data-picking-qty="' +
          e(qty) +
          '">合计 ' +
          e(qty) +
          '双</b><div class="ship-primary-actions">' +
          actions +
          "</div></div>" +
          (!warehouse ? shipmentMoreActions(s, sh) : "") +
          "</article>"
        );
      })
      .join("") +
    "</div>"
  );
}

function pickingSummary(orders, today = beijingDateKey(new Date())) {
  const pending = orders.filter((o) => o.status === "待发货"),
    shipped = orders.filter(
      (o) => o.status === "已发货" && pickingHasTime(o.shipped_at) && beijingDateKey(o.shipped_at) === today,
    );
  const pairs = (list) =>
    list.reduce(
      (sum, o) => sum + (o.items || []).reduce((n, l) => n + (Number.isSafeInteger(l.qty) && l.qty > 0 ? l.qty : 0), 0),
      0,
    );
  const unknown = orders.filter((o) => o.status === "已发货" && !pickingHasTime(o.shipped_at)).length;
  return (
    '<div class="warehouse-picking-summary"><div>待发货<b>' +
    pending.length +
    "单</b></div><div>待发双数<b>" +
    pairs(pending) +
    "双</b></div><div>今日已发<b>" +
    shipped.length +
    "单 · " +
    pairs(shipped) +
    "双</b></div></div>" +
    (unknown ? '<small class="meta">另有 ' + unknown + " 单发货时间未记录，不计入今日。</small>" : "")
  );
}

function ownerPickingSummaryRows(data) {
  const lines = new Map(),
    shipments = new Map(data.shipments.map((sh) => [sh.sale_id, sh]));
  for (const l of data.sale_lines) {
    if (!lines.has(l.sale_id)) lines.set(l.sale_id, []);
    lines.get(l.sale_id).push(l);
  }
  return data.sales
    .filter((s) => !s.opening)
    .map((s) => ({
      status: s.status,
      shipped_at: shipments.get(s.id)?.shipped_at,
      items: lines.get(s.id) || [],
    }));
}

function shipping() {
  const wh = mode === "warehouse",
    canTrack = wh || mode === "demo" || (mode === "cloud" && warehouseDesk.enabled);
  let tracking = {};
  const logisticsFor = (id) => (Object.hasOwn(tracking, id) ? tracking[id] : {});
  const logisticsText = (id) => {
    const x = logisticsFor(id),
      fee = Number.isSafeInteger(x.freight_fen) ? x.freight_fen / 100 : null;
    return [
      x.tracking_no,
      x.carrier,
      x.courier_name,
      x.phone_last4,
      x.note,
      fee === null ? "" : String(fee) + " " + fee.toFixed(2),
    ].join(" ");
  };
  root.innerHTML =
    compactMainTitle(wh ? "库房发货管理" : "发货一览") +
    '<div id="warehousePickingSummary"></div>' +
    '<div class="panel record-filters"><label>状态<select id="shipFilter"><option value="all">全部</option><option value="pending">未发货（全部）</option><option value="待通知库房">待通知库房</option><option value="待发货">待发货</option><option value="已发货">已发货</option><option value="已取消">已取消</option></select></label>' +
    (wh && !d.suppliers.length
      ? ""
      : '<label>供货商<select id="shipSupplier">' + saleSupplierOptions() + "</select></label>") +
    '<div class="ship-query-tools"><label>查询<input id="shipSearch" placeholder="' +
    (wh ? "收货人、型号、单号或地址" : "客户、型号、单号或地址") +
    (canTrack ? "、物流信息" : "") +
    '"></label>' +
    (wh
      ? btn("warehouse.history", "发货记录", "wh-shipment-history")
      : btn("ship.records", "发货记录", "records-shipment") + btn("ship.logisticsNew", "物流登记", "logistics:")) +
    "</div>" +
    (canTrack
      ? '<small class="meta" style="grid-column:1/-1">也可搜物流单号、公司、快递员、电话后四位、运费或备注。</small><small class="meta" style="grid-column:1/-1" role="status" aria-live="polite" data-logistics-search-status translate="no"></small>'
      : "") +
    '</div><div id="shipList"></div>';
  const state = document.getElementById("shipFilter"),
    search = document.getElementById("shipSearch"),
    supplier = document.getElementById("shipSupplier"),
    matchesSupplier = wh
      ? (lines, id) => !id || lines.some((l) => String(l.supplier_id) === id)
      : shipmentSupplierMatcher(d),
    host = document.getElementById("shipList");
  if (wh) for (const o of [...state.options]) if (["待通知库房", "已取消"].includes(o.value)) o.remove();
  state.value = shipFilterKey;
  let page = 1;
  const limit = 15,
    draw = () => {
      const key = search.value.trim().toLowerCase(),
        saleLines = wh ? null : groupRows(d.sale_lines, "sale_id"),
        shipments = groupRows(d.shipments, "sale_id"),
        rows = businessListSorted(
          "shipping",
          d.sales
            .filter((s) => !s.opening)
            .map((s) => {
              const ls = wh ? s.whItems : saleLines(s.id),
                c = wh ? { name: s.recipient || "" } : get(d, "customers", s.customer_id),
                sh = shipments(s.id)[0],
                names = [
                  ...new Set(ls.map((l) => (wh ? warehouseDesc(l) : label(d, get(d, "variants", l.variant_id))))),
                ];
              return {
                s,
                c,
                sh,
                names,
                ls,
                source: wh ? [...new Set(ls.map((l) => l.supplier_name).filter(Boolean))].join("、") : "",
                qty: ls.reduce((n, l) => n + l.qty, 0),
              };
            })
            .filter(
              (x) =>
                (!supplier || matchesSupplier(x.ls, supplier.value)) &&
                (state.value === "all" ||
                  (state.value === "pending" ? x.s.status === "待发货" : saleState(x.s) === state.value)) &&
                (
                  x.c.name +
                  " " +
                  orderLookupText(x.s) +
                  " " +
                  (x.sh ? orderLookupText(x.sh) + " " : "") +
                  (x.s.delivery_address || "") +
                  " " +
                  (wh ? x.s.phone || "" : "") +
                  " " +
                  logisticsText(x.s.id) +
                  " " +
                  Object.values(x.s.logistics || {}).join(" ") +
                  " " +
                  x.source +
                  " " +
                  x.names.join(" ")
                )
                  .toLowerCase()
                  .includes(key),
            )
            .sort((a, b) => {
              var _a, _b;
              return (
                +(a.s.status === "已发货") - +(b.s.status === "已发货") ||
                (((_a = b.sh) == null ? void 0 : _a.shipped_at) || b.s.created_at).localeCompare(
                  ((_b = a.sh) == null ? void 0 : _b.shipped_at) || a.s.created_at,
                )
              );
            }),
          { date: (x) => x.sh?.shipped_at || x.s.created_at, party: (x) => x.c.name, qty: (x) => x.qty },
        ),
        pages = Math.max(1, Math.ceil(rows.length / limit));
      ((page = Math.min(page, pages)),
        (host.innerHTML =
          '<div class="record-count">共 ' +
          rows.length +
          " 单</div>" +
          (rows.length
            ? (wh
                ? ""
                : businessCardSortBar("shipping", [
                    ["date", "状态/日期"],
                    ["party", "客户/收货地址"],
                    ["qty", "双数"],
                  ])) +
              pickingCards(
                rows.slice((page - 1) * limit, page * limit),
                logisticsFor,
                wh,
                wh ? null : ownerPickingProject(d),
              )
            : '<div class="empty">暂无匹配订单</div>') +
          (pages > 1
            ? '<div class="row record-paging"><button data-use="ship.prev" id="shipPrev" ' +
              (page === 1 ? "disabled" : "") +
              ">上一页</button><small>" +
              page +
              " / " +
              pages +
              '</small><button data-use="ship.next" id="shipNext" ' +
              (page === pages ? "disabled" : "") +
              ">下一页</button></div>"
            : "")));
      const summary = document.getElementById("warehousePickingSummary");
      if (summary)
        summary.innerHTML = pickingSummary(wh ? warehouseSnapshot?.orders || [] : ownerPickingSummaryRows(d));
      if (!wh)
        wireBusinessListSort(host, "shipping", () => {
          page = 1;
          draw();
        });
      const prev = document.getElementById("shipPrev"),
        next = document.getElementById("shipNext");
      (prev &&
        (prev.onclick = () => {
          (page--, draw());
        }),
        next &&
          (next.onclick = () => {
            (page++, draw());
          }));
    };
  ((state.onchange = () => {
    shipFilterKey = state.value;
    rememberScreen();
    page = 1;
    draw();
  }),
    (search.oninput = () => {
      page = 1;
      draw();
    }));
  if (supplier) supplier.onchange = search.oninput;
  draw();
  // A successful confirm updates the order in place while its confirmation
  // dialog is open. When the dialog closes, reapply the active filters, count
  // and pagination with the current ledger; do not leave a shipped row in
  // the pending queue or reset the operator's typed search.
  root._shipmentCloseRefresh?.abort();
  const shipmentCloseRefresh = new AbortController();
  root._shipmentCloseRefresh = shipmentCloseRefresh;
  dlg.addEventListener(
    "close",
    () => {
      if (!host.isConnected) {
        shipmentCloseRefresh.abort();
        return;
      }
      if (dlg.querySelector("[data-ship-result].ship-done")) draw();
    },
    { signal: shipmentCloseRefresh.signal },
  );
  if (canTrack) {
    const logisticsStatus = root.querySelector("[data-logistics-search-status]");
    const currentLogisticsView = () => document.getElementById("shipList") === host && logisticsStatus?.isConnected;
    const failedLogistics = () => {
      if (!currentLogisticsView()) return;
      showMessage(
        logisticsStatus,
        returnActionLabel(
          "物流信息暂时无法读取，按物流单号等查询结果可能不完整。请切换页面后重试。",
          "Logistics information is temporarily unavailable. Tracking search results may be incomplete. Reopen this page to retry.",
          "物流情報を一時的に取得できません。送り状番号等の検索結果が不完全な場合があります。ページを開き直して再試行してください。",
        ),
      );
    };
    if (logisticsStatus)
      showMessage(
        logisticsStatus,
        returnActionLabel("正在读取物流信息…", "Loading logistics information…", "物流情報を取得中…"),
        "busy",
      );
    void (wh ? warehouseRpc("search_logistics", {}) : requestOwnerShipmentLogistics("search_logistics", {}))
      .then((rows) => {
        if (!currentLogisticsView()) return;
        if (!rows || typeof rows !== "object") {
          failedLogistics();
          return;
        }
        tracking = rows;
        logisticsStatus.hidden = true;
        showMessage(logisticsStatus, "");
        draw();
      })
      .catch(failedLogistics);
  }
}

// pages/stock
function emptyStockQuery() {
  return { category: "", supplier: "", color: "", size: "", term: "", boxTerm: "" };
}

function stockBySupplierLedger(data, supplier = "") {
  const variants = new Map(data.variants.map((v) => [v.id, v])),
    stock2 = new Map(),
    source = supplier ? lotSupplierLookup(data) : null,
    pending = new Set(data.sales.filter((s) => s.status === "待发货").map((s) => s.id));
  function row(id) {
    const v = variants.get(id);
    return v
      ? (stock2.has(id) || stock2.set(id, { ...v, physical: 0, reserved: 0, available: 0, discounted: 0 }),
        stock2.get(id))
      : null;
  }
  if (!supplier) for (const v of data.variants) row(v.id);
  for (const m of data.inventory_movements) {
    if (source && source(m.lot_id) !== supplier) continue;
    const a = row(m.variant_id);
    a &&
      ((a.physical += m.qty_delta),
      (a.available += m.qty_delta),
      m.condition === "折价" && (a.discounted += m.qty_delta));
  }
  for (const l of data.sale_lines) {
    if (!pending.has(l.sale_id) || (source && source(l.lot_id) !== supplier)) continue;
    const a = row(l.variant_id);
    a && ((a.reserved += l.qty), (a.available -= l.qty), l.condition === "折价" && (a.discounted -= l.qty));
  }
  return [...stock2.values()];
}

function stockBySupplier(data, supplier = "") {
  if (mode === "warehouse")
    return data.variants.flatMap((v, i) => {
      const entry = warehouseSnapshot.stock[i],
        parts = entry.by_supplier || [];
      if (!supplier) return [{ ...v, ...entry }];
      const match = parts.find((row) => row.id === supplier);
      return match
        ? [
            {
              ...v,
              ...entry,
              physical: match.physical,
              reserved: match.reserved,
              available: match.available,
              discounted: match.discounted,
              by_supplier: [match],
            },
          ]
        : [];
    });
  return stockBySupplierLedger(data, supplier);
}

function stockCategoryMatches(v) {
  const actual = get(d, "products", v.product_id).category;
  return (
    !stockQuery.category ||
    (stockQuery.category === "unknown" ? !shoeCategories.includes(actual) : actual === stockQuery.category)
  );
}

function stockFilterPanel(box) {
  const name = box ? "boxTerm" : "term",
    id = box ? "boxSearch" : "search",
    placeholder = box ? "单号、型号、鞋名、颜色或箱号" : "型号、鞋名、颜色或尺码";
  return (
    '<section class="panel stock-filter-panel" aria-label="库存查询条件"><div class="stock-search-row' +
    (box ? "" : " stock-size-tools") +
    '"><input id="' +
    id +
    '" aria-label="库存关键词" placeholder="' +
    placeholder +
    '" value="' +
    e(stockQuery[name]) +
    '"><button data-use="stock.clear" type="button" class="secondary" data-stock-clear>清除筛选</button>' +
    (box ? "" : btn("stock.byBox", "按箱看", "stock-boxes")) +
    '</div><div class="stock-option-row"><details class="stock-advanced"' +
    (stockDetailsOpen ? " open" : "") +
    '><summary data-use="stock.filter"><span>筛选条件</span> <span data-stock-active translate="no"></span></summary><div class="fields stock-query-fields"><label>鞋类<select data-stock-query="category"><option value="">全部鞋类</option><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option><option value="unknown">未标记</option></select></label><label' +
    (mode === "warehouse" && !d.suppliers.length ? " hidden" : "") +
    '>供货商<select data-stock-query="supplier">' +
    saleSupplierOptions() +
    '</select></label><label>颜色<select data-stock-query="color"></select></label><label>尺码<select data-stock-query="size"></select></label></div></details><label class="stock-zero-option"><input data-use="stock.hideZero" type="checkbox" data-stock-hide-zero' +
    (stockQuery.hideZero ? " checked" : "") +
    "> <span>隐藏零库存</span></label></div></section>"
  );
}

function wireStockFilters(box, draw) {
  const panel = root.querySelector(".stock-filter-panel"),
    term = box ? "boxTerm" : "term",
    search = panel.querySelector("input"),
    controls = Object.fromEntries(
      [...panel.querySelectorAll("[data-stock-query]")].map((x) => [x.dataset.stockQuery, x]),
    );
  function paint() {
    [...controls.supplier.options].some((o) => o.value === stockQuery.supplier) || (stockQuery.supplier = "");
    const variants = stockBySupplier(d, stockQuery.supplier).filter(stockCategoryMatches);
    for (const key of ["color", "size"]) {
      const other = key === "color" ? "size" : "color",
        chosen = stockQuery[key],
        peer = stockQuery[other],
        filtered = variants.filter((v) => !peer || String(v[other]) === peer);
      (chosen && !filtered.some((v) => String(v[key]) === chosen) && filtered.push({ [key]: chosen }),
        (controls[key].innerHTML = saleFacetOptions(filtered, key)));
    }
    for (const [key, el] of Object.entries(controls)) el.value = stockQuery[key];
    ((search.value = stockQuery[term]),
      (panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean)));
  }
  (panel.addEventListener("change", (ev) => {
    const key = ev.target.dataset.stockQuery;
    if (!key) return;
    stockQuery[key] = ev.target.value;
    if (key === "category" || key === "supplier") {
      // 换了鞋类或供货商，原来选的颜色、尺码在里面没有，就回到全部
      const rows = stockBySupplier(d, stockQuery.supplier).filter(stockCategoryMatches);
      if (!rows.some((v) => v.color === stockQuery.color)) stockQuery.color = "";
      if (!rows.some((v) => String(v.size) === stockQuery.size && (!stockQuery.color || v.color === stockQuery.color)))
        stockQuery.size = "";
    }
    paint();
    draw();
  }),
    (search.oninput = () => {
      ((stockQuery[term] = search.value),
        (panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean)),
        draw());
    }),
    (panel.querySelector("[data-stock-clear]").onclick = () => {
      ((stockQuery = emptyStockQuery()), paint(), draw());
    }),
    paint());
}

function stockRowVisible(row) {
  return (
    !stockQuery.hideZero || !(row.physical === 0 && row.reserved === 0 && row.available === 0 && row.discounted === 0)
  );
}

function stockBoxVisible(box) {
  return (
    !stockQuery.hideZero ||
    !(box.physical === 0 && box.available === 0 && box.sizes.every((s) => s.physical === 0 && s.available === 0))
  );
}

function wireStockViewOptions(box, draw) {
  const panel = root.querySelector(".stock-filter-panel"),
    details = panel.querySelector(".stock-advanced"),
    checkbox = panel.querySelector("[data-stock-hide-zero]"),
    count = panel.querySelector("[data-stock-active]");
  function paint() {
    checkbox.checked = !!stockQuery.hideZero;
    const n = ["category", "supplier", "color", "size"].filter((k) => stockQuery[k]).length;
    count.textContent = n ? "(" + n + ")" : "";
  }
  function refresh() {
    paint();
    draw();
  }
  details.addEventListener("toggle", () => {
    stockDetailsOpen = details.open;
  });
  checkbox.addEventListener("change", () => {
    stockQuery.hideZero = checkbox.checked;
    panel.querySelector("[data-stock-clear]").disabled = !Object.values(stockQuery).some(Boolean);
    refresh();
  });
  wireStockFilters(box, refresh);
  paint();
}

function stockBoxes() {
  root.innerHTML =
    head("按箱查库存", btn("stock.bySize", "按尺码看", "stock-sizes")) + stockFilterPanel(!0) + '<div id="boxList"></div>';
  const list = document.getElementById("boxList");
  let page = 1;
  function draw() {
    const k = stockQuery.boxTerm.trim().toLowerCase(),
      orders = new Map(d.purchases.map((p) => [p.id, p])),
      rows = boxBalances(d)
        .reverse()
        .filter((b) => {
          var _a;
          if (
            orders.get(b.doc)?.voided_at ||
            !stockBoxVisible(b) ||
            !stockCategoryMatches(b.variant) ||
            (stockQuery.supplier &&
              ((_a = orders.get(b.doc)) == null ? void 0 : _a.supplier_id) !== stockQuery.supplier) ||
            (stockQuery.color && b.variant.color !== stockQuery.color) ||
            (stockQuery.size && !b.sizes.some((v) => String(v.size) === stockQuery.size))
          )
            return !1;
          const p = get(d, "products", b.variant.product_id);
          return [orderLookupText(get(d, "purchases", b.doc)), b.no + "箱", p.sku, p.name, b.variant.color, b.title]
            .join(" ")
            .toLowerCase()
            .includes(k);
        }),
      pages = Math.max(1, Math.ceil(rows.length / 20));
    ((page = Math.min(page, pages)),
      (list.innerHTML =
        '<div class="record-count">共 ' +
        rows.length +
        " 箱</div>" +
        (rows.length
          ? businessCardSortBar("stock-boxes", [
              ["model", "型号"],
              ["physical", "实物"],
              ["available", "可用"],
            ]) +
            businessListSorted("stock-boxes", rows, {
              model: (b) => get(d, "products", b.variant.product_id).sku,
              physical: (b) => b.physical,
              available: (b) => b.available,
            })
              .slice((page - 1) * 20, page * 20)
              .map((b) => boxCard(b, !0))
              .join("")
          : '<div class="empty">暂无整箱记录</div>') +
        '<div class="row record-paging"><button data-use="stock.boxPrev" data-box-prev ' +
        (page === 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        page +
        " / " +
        pages +
        "</small><button data-use=stock.boxNext data-box-next " +
        (page === pages ? "disabled" : "") +
        ">下一页</button></div>"),
      wireBusinessListSort(list, "stock-boxes", () => {
        page = 1;
        draw();
      }),
      (list.querySelector("[data-box-prev]").onclick = () => {
        (page--, draw());
      }),
      (list.querySelector("[data-box-next]").onclick = () => {
        (page++, draw());
      }));
  }
  (wireStockViewOptions(!0, () => {
    ((page = 1), draw());
  }),
    draw());
}

function stockSupplierNames(data, supplier = "") {
  const source = lotSupplierLookup(data),
    names = new Map(data.suppliers.map((s) => [s.id, s.name])),
    byVariant = new Map();
  const balances = new Map();
  for (const m of data.inventory_movements) balances.set(m.lot_id, (balances.get(m.lot_id) || 0) + m.qty_delta);
  for (const lot of data.inventory_movements) {
    if (lot.qty_delta <= 0 || (balances.get(lot.lot_id) || 0) <= 0) continue;
    const id = source(lot.lot_id);
    if (!id || (supplier && id !== supplier) || !names.has(id)) continue;
    if (!byVariant.has(lot.variant_id)) byVariant.set(lot.variant_id, new Set());
    byVariant.get(lot.variant_id).add(names.get(id));
  }
  return byVariant;
}

function stock() {
  const wh = mode === "warehouse",
    name = (v) => (wh ? warehouseStockLabel(v) : label(d, v)),
    fields = [
      ["model", "型号"],
      ["physical", "实物"],
      ["reserved", "锁定"],
      ["available", "可用"],
      ["discounted", "折价"],
    ];
  root.innerHTML = compactMainTitle("库存查询") + stockFilterPanel(false) + '<div id="stocklist"></div>';
  const host = document.getElementById("stocklist");
  let page = 1,
    visibleModels = [];
  const qtyKeys = ["physical", "reserved", "available", "discounted"],
    total = (rows) => qtyKeys.map((k) => rows.reduce((n, r) => n + r[k], 0));
  const cells = (values, locked = false) =>
    values
      .map(
        (n, i) =>
          "<td" +
          (i === 2 ? ' class="stock-available' + (locked ? " stock-fully-locked" : "") + '"' : "") +
          ">" +
          e(n) +
          "</td>",
      )
      .join("");
  function info(v) {
    return wh ? warehouseSnapshot.stock[Number(v.id.slice(2))] : get(d, "products", v.product_id);
  }
  function modelKey(v) {
    return wh ? String(info(v).model) : v.product_id;
  }
  function modelTitle(v) {
    const p = info(v);
    return [wh ? p.model : p.sku, wh ? p.product_name : p.name].filter(Boolean).join(" · ");
  }
  function modelGroups(rows, suppliersByModel) {
    const groups = new Map();
    for (const row of rows) {
      const id = modelKey(row),
        supply = [...(suppliersByModel.get(id) || [])].sort((a, b) => a.localeCompare(b, "zh-CN"));
      const key = JSON.stringify(supply);
      if (!groups.has(key)) groups.set(key, { supply, models: new Map() });
      const supplier = groups.get(key);
      if (!supplier.models.has(id)) {
        const m = { title: modelTitle(row), rows: [], colors: new Map(), supplier };
        supplier.models.set(id, m);
      }
      const m = supplier.models.get(id);
      m.rows.push(row);
      if (!m.colors.has(row.color)) m.colors.set(row.color, []);
      m.colors.get(row.color).push(row);
    }
    const ordered = [...groups.values()].flatMap((g) => [...g.models.values()]);
    const pages = [];
    let current = [],
      count = 0;
    for (const m of ordered) {
      if (current.length && count + m.rows.length > 20) {
        pages.push(current);
        current = [];
        count = 0;
      }
      current.push(m);
      count += m.rows.length;
    }
    if (current.length) pages.push(current);
    return pages;
  }
  function pendingList(key) {
    if (wh) return "";
    const byModel = new Map();
    let unknown = 0;
    for (const doc of purchaseDrafts(d)) {
      if (stockQuery.supplier && doc.supplier_id !== stockQuery.supplier) continue;
      const supply = d.suppliers.find((s) => s.id === doc.supplier_id)?.name || doc.supplier || "未记录";
      for (const group of doc.groups || []) {
        if (stockQuery.color && String(group.color) !== stockQuery.color) continue;
        if (
          stockQuery.category &&
          (stockQuery.category === "unknown"
            ? shoeCategories.includes(group.category)
            : group.category !== stockQuery.category)
        )
          continue;
        let run, boxes;
        try {
          run = group.box
            ? checkedBoxRun(group.box.sizes, group.box.counts, group.box.capacity)
            : [{ size: group.size, qty: Number(group.qty) }];
          boxes = group.box ? Number(group.box.boxes) : 1;
          if (
            !Number.isSafeInteger(boxes) ||
            boxes <= 0 ||
            run.some((r) => !Number.isSafeInteger(r.qty) || r.qty <= 0 || !Number.isSafeInteger(r.qty * boxes))
          )
            throw Error("invalid quantity");
        } catch (_) {
          unknown++;
          continue;
        }
        for (const item of run) {
          if (stockQuery.size && String(item.size) !== stockQuery.size) continue;
          if (
            ![supply, group.sku, group.name, group.brand, group.color, item.size]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(key)
          )
            continue;
          const id = JSON.stringify([doc.supplier_id || supply, group.sku, group.color]),
            row = byModel.get(id) || {
              title: [supply, group.sku, group.color].filter(Boolean).join(" · "),
              qty: 0,
            };
          row.qty += item.qty * boxes;
          byModel.set(id, row);
        }
      }
    }
    const rows = [...byModel.values()],
      sum = rows.reduce((n, r) => n + r.qty, 0);
    return (
      '<details class="stock-transit"><summary data-use="stock.incoming">在途待入库 ' +
      e(sum) +
      " 双（不计入库存）" +
      (unknown ? " · 部分数量待核" : "") +
      "</summary>" +
      rows
        .map((r) => '<div class="stock-transit-row"><span>' + e(r.title) + "</span><b>" + e(r.qty) + " 双</b></div>")
        .join("") +
      "</details>"
    );
  }
  function detail(m) {
    const choices = m.rows.map((v) => ({
      id: v.id,
      key: modelKey(v),
      color: v.color,
      size: String(v.size),
      category: info(v).category,
    }));
    const colorRows = [...m.colors]
      .map(
        ([color, rows]) =>
          "<h3>" +
          e(color) +
          "</h3>" +
          rows
            .map(
              (v) =>
                '<div class="stock-detail-choice"><span>' +
                e(v.size) +
                " · 可用 " +
                e(v.available) +
                ' 双</span><button data-use="stock.sizeDetail" type="button" data-stock-size-detail="' +
                choices.findIndex((c) => c.id === v.id) +
                '">详情</button></div>',
            )
            .join(""),
      )
      .join("");
    dlg.innerHTML =
      '<div class="row" data-view-only><h2>' + e(m.title) + "</h2>" + btn("stock.modelClose", "关闭", "close") + "</div>" + colorRows;
    dlg.querySelectorAll("[data-stock-size-detail]").forEach(
      (b) =>
        (b.onclick = () => {
          const chosen = choices[Number(b.dataset.stockSizeDetail)],
            current = stockBySupplier(d, stockQuery.supplier).filter(
              (v) =>
                modelKey(v) === chosen.key &&
                v.color === chosen.color &&
                String(v.size) === chosen.size &&
                (!wh ? v.id === chosen.id : info(v).category === chosen.category),
            );
          if (current.length !== 1) {
            appAlert("库存规格已变化，请刷新后重新打开。");
            return;
          }
          if (wh) warehouseStockDetail(current[0].id);
          else showDetail("variant", current[0].id);
        }),
    );
    dlg.showModal();
  }
  function card(m, index) {
    const oneColor = m.colors.size === 1;
    return (
      '<article class="stock-model" data-stock-model><div class="stock-model-title"><strong>' +
      e(m.title) +
      '</strong><button data-use="stock.modelDetail" type="button" class="secondary" data-stock-model-detail="' +
      index +
      '"><span>库存详情</span></button></div>' +
      [...m.colors]
        .map(
          ([color, rows], colorIndex) =>
            '<section class="stock-color" data-stock-color><div class="stock-color-title"><strong>' +
            e(color) +
            "</strong><small>" +
            rows.length +
            ' 个尺码</small></div><table class="stock-qty-table"><thead' +
            (colorIndex ? ' class="stock-repeated-head"' : "") +
            '><tr><th scope="col">尺码</th><th scope="col">实物</th><th scope="col">锁定</th><th scope="col">可用</th><th scope="col">折价</th></tr></thead><tbody>' +
            rows
              .map(
                (v) =>
                  '<tr data-stock-size><th scope="row">' +
                  e(v.size) +
                  "</th>" +
                  cells(
                    qtyKeys.map((k) => v[k]),
                    v.physical > 0 && v.reserved === v.physical && v.available === 0,
                  ) +
                  "</tr>",
              )
              .join("") +
            '</tbody><tfoot><tr><th scope="row">' +
            (oneColor ? "合计" : "小计") +
            "</th>" +
            cells(total(rows)) +
            "</tr></tfoot></table></section>",
        )
        .join("") +
      (oneColor
        ? ""
        : '<table class="stock-qty-table stock-model-total" aria-label="型号合计"><tfoot><tr><th scope="row">型号合计</th>' +
          cells(total(m.rows)) +
          "</tr></tfoot></table>") +
      "</article>"
    );
  }
  function draw() {
    const key = stockQuery.term.trim().toLowerCase(),
      supplierNames = wh ? new Map() : stockSupplierNames(d, stockQuery.supplier),
      raw = stockBySupplier(d, stockQuery.supplier);
    const supplierLabel = (v) =>
      wh
        ? (v.by_supplier || []).map((row) => d.suppliers.find((s) => s.id === row.id)?.name).filter(Boolean)
        : [...(supplierNames.get(v.id) || [])];
    const suppliersByModel = new Map();
    for (const v of raw) {
      const id = modelKey(v);
      if (!suppliersByModel.has(id)) suppliersByModel.set(id, new Set());
      for (const n of supplierLabel(v)) suppliersByModel.get(id).add(n);
    }
    const rows = businessListSorted(
      "stock",
      raw.filter(
        (v) =>
          stockRowVisible(v) &&
          stockCategoryMatches(v) &&
          (!stockQuery.color || v.color === stockQuery.color) &&
          (!stockQuery.size || String(v.size) === stockQuery.size) &&
          (name(v) + " " + supplierLabel(v).join("、")).toLowerCase().includes(key),
      ),
      {
        model: name,
        physical: (v) => v.physical,
        reserved: (v) => v.reserved,
        available: (v) => v.available,
        discounted: (v) => v.discounted,
      },
    );
    const pages = modelGroups(rows, suppliersByModel);
    page = Math.min(page, Math.max(1, pages.length));
    visibleModels = pages[page - 1] || [];
    const suppliers = new Map();
    visibleModels.forEach((m, i) => {
      if (!suppliers.has(m.supplier)) suppliers.set(m.supplier, []);
      suppliers.get(m.supplier).push(card(m, i));
    });
    const sums = total(rows);
    host.innerHTML =
      '<div class="record-count stock-total-summary"><span>共 ' +
      rows.length +
      " 个规格</span><span>实物 " +
      e(sums[0]) +
      "</span><span>锁定 " +
      e(sums[1]) +
      '</span><span class="stock-available">可用 ' +
      e(sums[2]) +
      " 双</span></div>" +
      pendingList(key) +
      (rows.length ? businessCardSortBar("stock", fields) : '<p class="empty">没有符合条件的库存</p>') +
      '<div class="stock-group-list">' +
      [...suppliers]
        .map(
          ([g, cards]) =>
            '<section class="stock-supplier" data-stock-supplier><div class="stock-supplier-title">' +
            e(g.supply.join("、") || (wh ? "" : "供货商未记录")) +
            (g.supply.length > 1 ? "<small> · 来源待核</small>" : "") +
            "</div>" +
            cards.join("") +
            "</section>",
        )
        .join("") +
      "</div>" +
      (pages.length > 1
        ? '<div class="row record-paging"><button data-use="stock.prev" id="stockPrev" ' +
          (page === 1 ? "disabled" : "") +
          ">上一页</button><small>" +
          page +
          " / " +
          pages.length +
          '</small><button data-use="stock.next" id="stockNext" ' +
          (page >= pages.length ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    host
      .querySelectorAll("[data-stock-model-detail]")
      .forEach((b) => (b.onclick = () => detail(visibleModels[Number(b.dataset.stockModelDetail)])));
    wireBusinessListSort(host, "stock", () => {
      page = 1;
      draw();
    });
    wirePaging(host, "#stockPrev", "#stockNext", (step) => {
      page += step;
      draw();
    });
  }
  wireStockViewOptions(false, () => {
    page = 1;
    draw();
  });
  draw();
}

function warehouseStockBoxes() {
  root.innerHTML =
    head("按箱查库存", btn("warehouse.bySize", "按尺码看", "stock-sizes")) + stockFilterPanel(true) + '<div id="boxList"></div>';
  const host = document.getElementById("boxList");
  let page = 1;
  function draw() {
    const all = new Map(),
      key = stockQuery.boxTerm.trim().toLowerCase();
    for (const row of warehouseSnapshot.stock) {
      if (
        stockQuery.category &&
        (stockQuery.category === "unknown"
          ? shoeCategories.includes(row.category)
          : row.category !== stockQuery.category)
      )
        continue;
      if (stockQuery.color && stockQuery.color !== row.color) continue;
      for (const lot of row.lots || []) {
        if (!lot.box_no || !lot.purchase_no || (stockQuery.supplier && stockQuery.supplier !== lot.supplier_id))
          continue;
        const id = JSON.stringify([lot.purchase_no, lot.box_no, row.model, row.color, lot.supplier_id]),
          summary = [
            lot.purchase_no,
            "第 " + lot.box_no + " 箱",
            row.model,
            row.product_name,
            row.color,
            lot.supplier_name,
          ]
            .filter(Boolean)
            .join(" · ");
        if (!all.has(id)) all.set(id, { summary, sizes: new Map(), physical: 0, available: 0, allZero: true });
        const group = all.get(id);
        group.physical += lot.physical;
        group.available += lot.available;
        group.allZero &&= lot.physical === 0 && lot.available === 0 && lot.reserved === 0;
        group.sizes.set(row.size, (group.sizes.get(row.size) || 0) + lot.physical);
      }
    }
    // 按尺码或关键词找到的是整箱，双数按整箱算，和店主那边一致
    const rows = [...all.values()].filter((row) => {
        const sizes = [...row.sizes.keys()].map(String);
        return (
          (!stockQuery.hideZero || !row.allZero) &&
          (!stockQuery.size || sizes.includes(stockQuery.size)) &&
          (row.summary.toLowerCase().includes(key) || sizes.some((size) => size.toLowerCase().includes(key)))
        );
      }),
      pages = Math.max(1, Math.ceil(rows.length / 15));
    page = Math.min(pages, page);
    host.innerHTML =
      '<div class="record-count">共 ' +
      rows.length +
      " 箱</div>" +
      (rows.length
        ? businessCardSortBar("warehouse-boxes", [
            ["title", "箱号"],
            ["physical", "实物"],
            ["available", "可用"],
          ]) +
          businessListSorted("warehouse-boxes", rows, {
            title: (r) => r.summary,
            physical: (r) => r.physical,
            available: (r) => r.available,
          })
            .slice((page - 1) * 15, page * 15)
            .map(
              (row) =>
                '<div class="record"><b>' +
                e(row.summary) +
                "</b><p>" +
                e([...row.sizes].map(([size, qty]) => size + " 码×" + qty).join(" · ")) +
                '</p><small class="keep-line">实物' +
                row.physical +
                " 可用" +
                row.available +
                "双</small></div>",
            )
            .join("")
        : '<div class="empty">没有符合条件的箱库存</div>') +
      (pages > 1
        ? '<div class="row record-paging"><button data-use="warehouse.boxPrev" id="whBoxPrev" ' +
          (page === 1 ? "disabled" : "") +
          ">上一页</button><small>" +
          page +
          " / " +
          pages +
          '</small><button data-use="warehouse.boxNext" id="whBoxNext" ' +
          (page === pages ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    wireBusinessListSort(host, "warehouse-boxes", () => {
      page = 1;
      draw();
    });
    wirePaging(host, "#whBoxPrev", "#whBoxNext", (step) => {
      page += step;
      draw();
    });
  }
  wireStockViewOptions(true, () => {
    page = 1;
    draw();
  });
  draw();
}

// pages/supplier-orders
function purchaseDrafts(data) {
  return data.shops[0]?.purchase_drafts || [];
}

function supplierOrderData(pending) {
  const clean = (value) =>
    String(value ?? "")
      .replace(/[\r\n\t]+/g, " ")
      .trim(); // 原文字按字段处理，禁止换行打乱布局。
  let pairs = 0,
    cartons = 0,
    fen = 0;
  const rows = pending.groups.map((row) => {
    const boxes = row.box?.boxes ?? 0; // 散双不假装成整箱。
    const sizes = row.box
      ? checkedBoxRun(row.box.sizes, row.box.counts, row.box.capacity)
      : [{ size: row.size, qty: Number(row.qty) }]; // 复用入库配码校验和数据。
    const each = sizes.reduce((sum, item) => sum + item.qty, 0),
      qty = each * (boxes || 1); // 配码是每箱，数量列是所有箱合计。
    pairs += qty;
    cartons += boxes;
    const cost = Number(row.cost) > 0 ? Math.round(Number(row.cost) * 100) : 0,
      amount = cost * qty;
    fen = cost && fen !== null ? fen + amount : null; // 有一款没填进价，就不写总额
    return { model: clean(row.sku), color: clean(row.color), boxes, each, sizes, qty, cost, amount };
  });
  check(rows.length > 0, "请添加一条订货明细。");
  return {
    number: clean(pending.doc_no),
    supplier: clean(pending.supplier),
    date: beijingDateKey(pending.created_at),
    arrival: clean(pending.arrival),
    recipient: clean(pending.delivery?.recipient),
    phone: clean(pending.delivery?.phone),
    address: clean(pending.delivery?.address),
    note: clean(pending.supplier_note),
    rows,
    pairs,
    cartons,
    fen,
  };
}

function supplierWorkDraftList(data) {
  const rows = supplierWorkDrafts(data);
  return rows.length
    ? '<details class="panel purchase-work-drafts" data-order-work-list><summary data-use="order.drafts">订货草稿 · ' +
        rows.length +
        "</summary>" +
        rows
          .map(
            (row) =>
              '<div class="record pending-purchase-card"><b>' +
              e(row.fields?.party || "未选供货商") +
              " · " +
              e(row.lines?.find((x) => x.fields?.sku)?.fields.sku || "未填型号") +
              "</b>" +
              btn("order.draftContinue", "继续填写", "supplier-work-draft:" + row.id) +
              "</div>",
          )
          .join("") +
        "</details>"
    : "";
}

async function captureSupplierWorkDraft(form) {
  const fields = Object.fromEntries(
    ["party", "memo", "supplierArrival", "supplierNote"].map((key) => [key, String(form.elements[key]?.value ?? "")]),
  );
  if (form.supplierReceivingChoiceTouched)
    fields.supplierReceivingChoice = form.elements.supplierReceivingChoice?.value || ""; // 只记用户临时改的地址，不锁死后来变动的默认。
  const lines = [...form.querySelector("#lines").children].map((row) => {
    const names = ["sku", "name", "color", "cost", "size", "qty", "category", "brandPick", "brandNew"];
    const values = Object.fromEntries(
      names.map((key) => [
        key,
        row.querySelector(
          key === "color" && row.hasAttribute("data-box-row") ? "[data-carton-color]" : '[name="' + key + '"]',
        )?.value ?? "",
      ]),
    );
    return { box: row.readCartonWork?.() || null, fields: values };
  });
  let photo = form.pendingPhoto || "";
  const file = form.elements.image?.files?.[0];
  if (file) photo = await photoData(file);
  const base = form.supplierWorkDraft;
  return { id: base?.id || appRandomUUID(), version: appRandomUUID(), fields, lines, photo, updated_at: stamp() };
}

function restoreSupplierWorkDraft(form, lines, draft, calc) {
  form.supplierWorkDraft = { id: draft.id, version: draft.version };
  for (const [key, value] of Object.entries(draft.fields || {}))
    if (form.elements[key]) form.elements[key].value = value;
  const choice = form.elements.supplierReceivingChoice;
  if (choice && choice.value && draft.fields?.supplierReceivingChoice) {
    form.supplierReceivingChoiceTouched = true;
    choice.onchange?.();
  } else if (choice && !choice.value) paintSupplierReceivingSummary(form); // 地址已变时恢复有效默认。
  form.pendingPhoto = draft.photo || "";
  if (form.pendingPhoto) form.querySelector("#entryPhotoStatus").textContent = interfaceLanguage.translate("已选照片");
  if (draft.lines?.length) {
    lines.replaceChildren();
    for (const item of draft.lines) {
      lines.insertAdjacentHTML("beforeend", item.box ? boxLine() : purchaseLine());
      const row = lines.lastElementChild;
      for (const [name, value] of Object.entries(item.fields || {})) {
        if (name === "category" && item.box) continue; // 箱型组件恢复该字段，同时更新按钮。
        const field = row.querySelector(name === "color" && item.box ? "[data-carton-color]" : '[name="' + name + '"]');
        if (field) field.value = value;
        if (name === "brandPick" && value === "new:" && field) brandEditorChange(field.closest("[data-brand-editor]"));
      }
      if (item.box) {
        wireCartonRow(row, calc);
        row.restoreCartonWork(item.box);
      }
    }
  }
  calc();
  draftTouched = false;
}

async function saveSupplierWorkForm(form, report) {
  if (saving || !form?.isConnected) return false;
  try {
    if (syncPending) await syncPending;
    if (!form.isConnected || saving) return false;
    const record = await captureSupplierWorkDraft(form);
    if (!form.isConnected || saving) return false;
    const base = form.supplierWorkDraft;
    const ok = await act(
      () => recordSupplierWorkDraft(d, base, record),
      report,
      () => {},
      false,
    );
    if (ok && form.isConnected) {
      form.supplierWorkDraft = { id: record.id, version: record.version };
      draftTouched = false;
      document.querySelector("[data-order-work-list]")?.remove(); // 列表立即显示已存草稿，不重画填写中的表单。
      form.insertAdjacentHTML("beforebegin", supplierWorkDraftList(d));
    }
    return ok;
  } catch (err) {
    report(err.message);
    return false;
  }
}

function offerSupplierWorkDraftBeforeLeave(proceed) {
  const form = document.getElementById("entry");
  if (!draftTouched || screen !== "purchase" || form?.dataset.purchaseStage !== "order") return false;
  let dialog = document.getElementById("supplierWorkLeave");
  if (dialog?.open) return true;
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "supplierWorkLeave";
    dialog.setAttribute("aria-labelledby", "supplierWorkLeaveTitle");
    document.body.append(dialog);
    interfaceLanguage.watch(dialog);
  }
  dialog.innerHTML =
    '<div class="row"><h2 id="supplierWorkLeaveTitle">订货单尚未保存</h2></div><p>还没填完也可以保存草稿，下次继续填写。</p><p data-work-leave-status class="meta" role="status" hidden></p><div class="actions"><button data-use="order.leaveSave" type="button" data-work-save>保存草稿</button><button data-use="order.leaveContinue" type="button" class="secondary" data-work-continue>继续填写</button><button data-use="order.leaveDiscard" type="button" class="danger" data-work-discard>不保存离开</button></div>';
  const save = dialog.querySelector("[data-work-save]"),
    status = dialog.querySelector("[data-work-leave-status]"),
    buttons = [...dialog.querySelectorAll("button")];
  const report = (msg) => {
    showMessage(status, msg);
  };
  const finish = () => {
    draftTouched = false;
    dialog.close();
    proceed();
  };
  dialog.querySelector("[data-work-continue]").onclick = () => dialog.close();
  dialog.querySelector("[data-work-discard]").onclick = finish;
  dialog.oncancel = (event) => {
    if (save.disabled) event.preventDefault();
  };
  save.onclick = async () => {
    if (save.disabled) return;
    buttons.forEach((button) => (button.disabled = true));
    report("正在保存草稿…");
    try {
      if (await saveSupplierWorkForm(form, report)) finish();
    } finally {
      buttons.forEach((button) => (button.disabled = false));
    }
  };
  dialog.showModal();
  return true;
}

function configurePurchaseOrderForm(form) {
  if (!form.querySelector("[data-supplier-order-fields]"))
    form
      .querySelector("#total")
      .insertAdjacentHTML(
        "beforebegin",
        '<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div><section class="panel" data-supplier-receiving-panel hidden style="display:none"><div class="meta" data-supplier-receiving-summary></div></section>',
      ); // 订货只显示默认资料，不再逐单输入。
  form.elements.supplierArrival.min = fdate(form.pendingPurchase ? purchaseDrafts(d).find((p) => p.id === form.pendingPurchase.id)?.created_at : new Date());
  // Preserve the actual controls (including File input and listeners) while moving
  // optional order-only fields into one collapsed disclosure. Receiving details
  // and payment fields retain their existing visibility/validation rules.
  const memo = form.elements.memo?.closest("label"),
    photo = form.querySelector(".entry-photo"),
    extras = form.querySelector("[data-supplier-order-fields]");
  if (memo && photo && extras && !form.querySelector(".purchase-more-info")) {
    const paymentFields = memo.parentElement;
    const onlyPayment = [...paymentFields.children]
      .filter((el) => el !== memo)
      .every((el) => el.querySelector("[name=paid],[name=payMethod]"));
    const more = document.createElement("details");
    more.className = "purchase-more-info";
    const summary = document.createElement("summary");
    summary.setAttribute("translate", "no");
    summary.dataset.use = "purchase.moreInfo";
    summary.dataset.purchaseMoreSummary = "";
    more.append(summary);
    const putLabel = () => {
      const lang = document.documentElement.lang?.split("-")[0] || "zh",
        label = { zh: "更多信息", en: "More information", ja: "その他の情報" }[lang] || "更多信息";
      const count = ["memo", "supplierArrival", "supplierNote"].filter((name) =>
        String(form.elements[name]?.value || "").trim(),
      ).length;
      summary.textContent = label + (count ? " · " + count : "");
    };
    summary.paintPurchaseMoreLabel = putLabel;
    putLabel();
    queueMicrotask(putLabel);
    form.addEventListener("change", putLabel);
    form.addEventListener("input", putLabel);
    form.querySelector("#total").before(more);
    more.before(photo); // 拍照直接看得到，不藏在「更多信息」里
    more.append(memo, extras);
    if (onlyPayment) paymentFields.classList.add("purchase-empty-payment-fields");
    // Existing central submit/invalid validation must always be able to focus an
    // optional field and show its error, including a selected image failure.
    more.addEventListener(
      "invalid",
      () => {
        more.open = true;
      },
      true,
    );
  }
  paintSupplierReceivingSummary(form);
  form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate("预览订货"); // Make the action explicit.
  const status = form.querySelector("#entryStatus"); // Explain where to finish without adding another form.
  showMessage(status, "选好鞋码和双数，保存后生成订货单，可转发微信。", "note"); // No operation has posted yet.
}

// 店主在「管理」里打开后，进货页才能不订货直接入库。整个账套共用，默认关。
function directIntakeAllowed(data) {
  return data.shops[0]?.allow_direct_intake === true;
}

// 店主在「管理」里打开后，销售开单才出现「个别尺码不同价格」。整个账套共用，默认关。
function sizePricesAllowed(data) {
  return data.shops[0]?.sale_size_prices === true;
}

function setSizePrices(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].sale_size_prices = true;
    else delete x.shops[0].sale_size_prices;
  });
}

function setDirectIntake(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].allow_direct_intake = true;
    else delete x.shops[0].allow_direct_intake;
  });
}

// 在同一张表里切换订货和直接入库，已填的鞋款不清空
function mountPurchaseModeSwitch(form, payment, calc) {
  form.insertAdjacentHTML(
    "afterbegin",
    '<div class="sale-collection-buttons" role="group" aria-label="进货方式" data-purchase-mode><button data-use="purchase.modeOrder" type="button" data-purchase-mode-choice="order">先订货</button><button data-use="purchase.modeDirect" type="button" data-purchase-mode-choice="direct">货已到，直接入库</button></div>',
  );
  const orderOnly = () => [
    form.querySelector("[data-supplier-order-fields]"),
    form.querySelector("[data-supplier-receiving-panel]"),
    form.querySelector("[data-entry-work-save]"),
  ];
  const choose = (stage) => {
    const direct = stage === "direct";
    form.dataset.purchaseStage = stage;
    for (const b of form.querySelectorAll("[data-purchase-mode-choice]"))
      b.setAttribute("aria-pressed", String(b.dataset.purchaseModeChoice === stage));
    for (const box of payment) {
      box.hidden = !direct;
      box.style.display = direct ? "" : "none";
      for (const input of box.querySelectorAll("input,select,button")) input.disabled = !direct;
    }
    for (const box of orderOnly().filter(Boolean)) box.classList.toggle("purchase-order-only", direct);
    form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate(
      direct ? "预览直接入库" : "预览订货",
    );
    const status = form.querySelector("#entryStatus");
    showMessage(
      status,
      direct ? "确认后马上增加库存，不生成订货单。" : "选好鞋码和双数，保存后生成订货单，可转发微信。",
      "note",
    );
    calc();
  };
  form.querySelector("[data-purchase-mode]").onclick = (ev) => {
    const button = ev.target.closest("[data-purchase-mode-choice]");
    if (button && !saving) choose(button.dataset.purchaseModeChoice);
  };
  choose("order");
}

function preparePurchaseStages(form, pending, calc) {
  form.noValidate = true; // 由统一校验器显示全部缺项、定位，避免手机只挡住按钮。
  form.dataset.purchaseStage = pending ? "received" : "order"; // 用阶段决定付款校验，而不是靠标题判断。
  if (pending) {
    form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate("预览到货入库"); // 仅用于已选待入库单。
    return;
  }
  configurePurchaseOrderForm(form); // 新开单初始化不受弹窗或保存状态影响。
  const hiddenControls = [
    form.querySelector("[data-purchase-payment]")?.closest(".sale-collection-label"),
    form.querySelector("[data-entry-cash-date]"),
    form.elements.paid?.closest("label")?.parentElement,
    form.elements.payMethod?.closest("label"),
  ]; // 订货不核付款日期或金额。
  for (const group of hiddenControls.filter(Boolean)) {
    group.hidden = true;
    group.style.display = "none"; // 避免布局样式盖过 hidden。
    for (const input of group.querySelectorAll("input,select,button")) input.disabled = true;
  }
  if (directIntakeAllowed(d)) mountPurchaseModeSwitch(form, hiddenControls.filter(Boolean), calc);
}

async function openSavedSupplierOrder(id) {
  if (!["cloud", "demo", "preview", "local"].includes(mode) || saving || dlg.open) return; // Duplicate taps must not open multiple dialogs.
  const pending = purchaseDrafts(d).find((row) => row.id === id); // Reload by ID from the current purchase list.
  if (!pending) return appAlert("这张待入库单已不存在，请刷新。"); // Do not recreate a processed order.
  if (
    mode !== "demo" &&
    !pending.paper_snapshot &&
    !(pending.delivery?.recipient && pending.delivery?.phone && pending.delivery?.address)
  )
    return appAlert("这张旧待入库单没有原始收货资料，不能补猜后转发。可从待入库列表继续办理到货。"); // 不篡改旧单。

  try {
    const originScreen = screen,
      originForm = document.getElementById("entry");
    const images = await renderStampedSupplierOrderPaper(pending); // 先完成盖章，再打开同一张可分享图片。
    if (dlg.open || saving || screen !== originScreen || document.getElementById("entry") !== originForm) return; // 加载完不打断其他弹窗或已切走的页面。
    const files = images.map(pickingImageFile), // 一次打包整份订货单
      shareable = canShareImages(files);
    dlg.innerHTML =
      '<div class="row"><h2>订货图片预览</h2>' +
      btn("order.imageClose", "关闭", "close") +
      "</div>" +
      imageSendHint(shareable) +
      '<div class="actions"><button data-use="order.imageShare" type="button" data-share-order>分享图片</button></div><p class="meta" data-share-order-status role="status" hidden></p><section data-order-image></section>'; // 打开图片是只读；只有明确保存才修改收货资料。
    const host = dlg.querySelector("[data-order-image]"),
      status = dlg.querySelector("[data-share-order-status]"),
      share = dlg.querySelector("[data-share-order]"); // Keep sharing errors inside the dialog.
    const report = (msg) => {
      showMessage(status, msg);
    }; // Indicate failed sharing clearly.
    function displayImages() {
      host.replaceChildren(); // 补录后替换预览和可下载图片，不留旧图入口。
      for (const item of images) {
        const card = document.createElement("section"); // A long order may have several image pages.
        card.className = "picking-image-card"; // Use the existing mobile layout.
        card.innerHTML =
          '<div class="actions"><a data-use="order.imageSave" class="picking-download" download>保存图片</a></div><p class="notice" role="status" hidden></p><img class="picking-image" alt="订货单图片">'; // 分享不支持时仍能逐页保存。
        card.querySelector("img").src = item.data; // Display the same file that will be shared.
        const link = card.querySelector("a");
        wireImageSave(link, item, card.querySelector("[role=status]"));
        if (inWeChat()) link.parentElement.remove(); // 微信里点保存没有反应，用长按
        host.appendChild(card); // Keep image pages in order.
      }
    }
    displayImages();
    if (!shareable) share.parentElement.remove(); // 点了也没用的按钮不显示
    share.onclick = async () => {
      try {
        await navigator.share({ files }); // 需要用户点击并选联系人，不能替用户直接发送。
      } catch (err) {
        report(err.name === "AbortError" ? "没有分享。要发送请再点一次。" : "分享没有完成，请长按图片保存或发送。");
      } // 取消不影响已保存的订货单。
    };
    dlg.showModal();
    dlg.scrollTop = 0; // Reuse standard close and navigation.
  } catch (err) {
    appAlert(err.message);
  } // A bad draft never posts inventory or payment.
}

function openCustomerOrderHistory(name, options = {}) {
  if (dlg.open && !options.restore) return;
  const fromManagement = !!options.customerId && !options.fromSale;
  const customer = d.customers.find((c) =>
    options.customerId
      ? c.id === options.customerId
      : options.saleCustomerId
        ? c.id === options.saleCustomerId && c.name === String(name || "").trim()
        : c.name === String(name || "").trim(),
  );
  if (!customer) {
    appAlert("请先选择已有客户。");
    return;
  }
  const sales = d.sales
      .filter((s) => s.customer_id === customer.id && !s.opening)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))),
    saleIds = new Set(sales.map((s) => s.id));
  const productById = new Map(d.products.map((p) => [p.id, p])),
    variantById = new Map(d.variants.map((v) => [v.id, v])),
    items = new Map(),
    returned = new Map();
  for (const line of d.sale_lines) {
    if (!saleIds.has(line.sale_id)) continue;
    const v = variantById.get(line.variant_id),
      p = productById.get(v?.product_id);
    if (!p) continue;
    if (!items.has(line.sale_id)) items.set(line.sale_id, []);
    items
      .get(line.sale_id)
      .push({ sku: p.sku, name: p.name, color: v.color, size: v.size, qty: line.qty, price: line.unit_price });
  }
  for (const r of d.returns) if (saleIds.has(r.sale_id)) returned.set(r.sale_id, (returned.get(r.sale_id) || 0) + 1);
  dlg.innerHTML =
    '<div class="row"><h2>' +
    (fromManagement ? "交易记录" : "历史订单") +
    "</h2>" +
    (options.fromDetail
      ? '<button data-use="transactions.back" type="button" class="secondary" data-party-back>返回</button>'
      : btn("transactions.close", "关闭", "close")) +
    "</div><p><strong>" +
    e(customer.name) +
    '</strong></p><input type="search" data-sale-history-search aria-label="搜索历史订单" placeholder="输入单号、日期或型号"><p class="meta" data-sale-history-count role="status"></p><div data-sale-history-list></div><button data-use="transactions.more" class="secondary" type="button" data-sale-history-more hidden>显示更多</button>';
  const q = dlg.querySelector("[data-sale-history-search]"),
    count = dlg.querySelector("[data-sale-history-count]"),
    list = dlg.querySelector("[data-sale-history-list]"),
    more = dlg.querySelector("[data-sale-history-more]");
  const tr = (key) => interfaceLanguage.translate(key);
  let cap = options.cap || 20;
  q.value = options.query || "";
  function draw() {
    const keys = q.value.trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
    const found = sales.filter((s) => {
      const text = [
        orderNumber(s),
        beijingDateKey(s.created_at),
        s.status,
        ...(items.get(s.id) || []).flatMap((r) => [r.sku, r.name, r.color, r.size]),
      ]
        .join(" ")
        .normalize("NFKC")
        .toLowerCase();
      return keys.every((key) => text.includes(key));
    });
    count.textContent = tr("共 {n} 张历史订单").replace("{n}", String(found.length));
    const totalFor = (s) => (items.get(s.id) || []).reduce((sum, line) => sum + cents(line.price) * line.qty, 0); // 使用原历史成交金额。
    list.innerHTML =
      (found.length
        ? businessCardSortBar("customer-history", [
            ["date", "日期"],
            ["number", "单号"],
            ["amount", "金额"],
          ])
        : "") +
        businessListSorted("customer-history", found, {
          date: (s) => s.created_at,
          number: (s) => orderNumber(s),
          amount: totalFor,
        })
          .slice(0, cap)
          .map((s) => {
            const lines = items.get(s.id) || [],
              total = lines.reduce((n, l) => n + cents(l.price) * l.qty, 0);
            const hint = [
              beijingDateKey(s.created_at),
              tr(s.status),
              returned.has(s.id) ? tr("退货") + " " + returned.get(s.id) : "",
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              '<div class="record"><div class="row"><b>' +
              e(orderNumber(s)) +
              "</b><strong>" +
              e(fmt(yuan(total))) +
              '</strong></div><p class="meta">' +
              e(hint) +
              "</p>" +
              lines
                .map(
                  (l) =>
                    '<small class="customer-history-line">' +
                    [[l.sku, l.color].filter(Boolean).join(" "), l.size + "码", "×" + l.qty + "双", fmt(l.price) + "/双"]
                      .map((x) => "<span>" + e(x) + "</span>")
                      .join("") +
                    "</small>",
                )
                .join("") +
              '<button data-use="transactions.open" class="secondary" type="button" data-customer-tx-sale="' +
              e(s.id) +
              '">查看订单</button>' +
              "</div>"
            );
          })
          .join("") || "<p>" + e(tr(fromManagement && !sales.length ? "暂无交易记录" : "没有匹配的历史订单")) + "</p>";
    more.hidden = found.length <= cap;
    wireBusinessListSort(list, "customer-history", () => {
      cap = 20;
      draw();
    }); // 对全部搜索结果排序后再逐页展示。
  }
  q.oninput = () => {
    cap = 20;
    draw();
  };
  more.onclick = () => {
    cap += 20;
    draw();
  };
  if (!fromManagement) list.dataset.fromSale = "1"; // 看完原单要回到这里，查询条件和位置都留着
  if (options.fromDetail) {
    list.dataset.fromDetail = "1";
    dlg.querySelector("[data-party-back]").onclick = () => partyDetail("customers", customer.id);
  }
  list.onclick = (ev) => {
    const button = ev.target.closest("[data-customer-tx-sale]");
    if (button && saleIds.has(button.dataset.customerTxSale)) showDetail("sale", button.dataset.customerTxSale);
  };
  draw();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = options.scroll || 0;
}

// 供货商改过名的，写现在的名字，并注明订货时的名字
function pendingSupplierName(p) {
  const now = d.suppliers.find((s) => s.id === p.supplier_id)?.name;
  return now && now !== p.supplier ? now + "（订货时叫 " + p.supplier + "）" : p.supplier;
}

function purchaseEntryBack(pending) {
  return (
    '<div class="purchase-entry-back">' +
    btn("order.back", "‹ 返回列表", "purchase-list") +
    (pending ? '<b translate="no">' + e(pending.doc_no + " · " + pendingSupplierName(pending)) + "</b>" : "") +
    "</div>"
  );
}

function pendingPurchaseList() {
  const drafts = purchaseDrafts(d);
  return drafts.length
    ? '<section class="panel"><h3>待入库 · ' +
        drafts.length +
        "</h3>" +
        drafts
          .slice()
          .reverse()
          .map(
            (p) =>
              '<div class="record pending-purchase-card"><b>' +
              e(p.doc_no) +
              " · " +
              e(pendingSupplierName(p)) +
              '</b><p class="meta" data-pending-dates>订货：' +
              e(beijingDateKey(p.created_at)) +
              (p.arrival ? " · 希望到货：" + e(p.arrival) : "") +
              '</p><div class="actions pending-purchase-actions">' +
              btn("order.receive", "到货入库", "pending-purchase:" + p.id) +
              btn("order.image", "订货图片", "saved-supplier-order:" + p.id) +
              btn("order.delete", "删除", "delete-pending-purchase:" + p.id, "danger") +
              "</div></div>",
          )
          .join("") +
        "</section>"
    : "";
}

function deletePendingPurchase(id) {
  if (saving || !mayLeaveDraft()) return;
  const pending = purchaseDrafts(d).find((p) => p.id === id);
  if (!pending || !appConfirm("确定删除这张待入库单？不会影响库存或付款。")) return;
  act(
    () =>
      atomic(d, (x) => {
        const drafts = purchaseDrafts(x),
          current = drafts.find((p) => p.id === id);
        check(current && current.updated_at === pending.updated_at, "这张待入库单已被修改或入库，请返回重新打开。");
        x.shops[0].purchase_drafts = drafts.filter((p) => p.id !== id);
      }),
    null,
    () => {
      draftTouched = false;
    },
  );
}

function restorePendingPurchase(form, lines, pending, calc) {
  form.pendingPurchase = { id: pending.id, updated_at: pending.updated_at };
  form.purchaseAutoPaid = pending.auto_paid === true;
  if (form.elements.payment_state) {
    form.elements.payment_state.value = pending.cash_state || "";
    form.elements.occurred_on.value = pending.occurred_on || "";
  } // 旧草稿无状态就让用户重选，不猜。
  form.pendingPhoto = pending.photo || "";
  if (form.pendingPhoto) form.querySelector("#entryPhotoStatus").textContent = interfaceLanguage.translate("已选照片");
  for (const name of ["paid", "memo", "payMethod"])
    form.elements[name].value = pending[name === "payMethod" ? "method" : name] ?? "";
  form.elements.party.value = pending.supplier;
  if (pending.arrival || pending.supplier_note) {
    // Restore supplier-only fields without turning a received order back into a draft.
    form
      .querySelector("#total")
      .insertAdjacentHTML(
        "beforebegin",
        '<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div>',
      );
    form.elements.supplierArrival.value = pending.arrival || ""; // Preserve the originally requested date.
    form.elements.supplierNote.value = pending.supplier_note || ""; // Never substitute the internal remark.
  }
  lines.innerHTML = "";
  for (const group of pending.groups) {
    lines.insertAdjacentHTML("beforeend", group.box ? boxLine() : purchaseLine());
    const r = lines.lastElementChild;
    for (const name of ["sku", "name", "color", "cost", "category", "size", "qty"]) {
      const input =
        name === "color" && group.box ? r.querySelector("[data-carton-color]") : r.querySelector("[name=" + name + "]");
      if (input && group[name] != null) input.value = group[name];
    }
    r.querySelector("[data-brand-editor]").outerHTML = brandEditField(group.brand || "");
    if (group.brand && !r.querySelector("[name=brandPick]").value) {
      const select = r.querySelector("[name=brandPick]");
      select.value = "new:";
      const input = r.querySelector("[name=brandNew]");
      input.value = group.brand;
      input.disabled = false;
      input.required = true;
      input.closest("label").hidden = false;
    }
    if (group.box) {
      wireCartonRow(r, calc);
      r.restoreCartonDraft(group);
    }
  }
  calc();
  document.getElementById("entryStatus").hidden = false;
  document.getElementById("entryStatus").textContent =
    interfaceLanguage.translate("正在编辑待入库单") + " " + pending.doc_no;
}

function supplierWorkDrafts(data) {
  return data.shops[0]?.supplier_order_work_drafts || [];
}

function recordSupplierWorkDraft(data, base, record) {
  return atomic(data, (copy) => {
    const rows = supplierWorkDrafts(copy),
      old = rows.find((row) => row.id === record.id);
    check(base ? old?.version === base.version : !old, "这份草稿已被修改或生成订货单，请重新打开。");
    check(old || rows.length < 25, "草稿最多 25 份，请先处理已有草稿。");
    copy.shops[0].supplier_order_work_drafts = [record, ...rows.filter((row) => row.id !== record.id)];
  });
}

function consumeSupplierWorkDraft(data, base) {
  if (!base) return;
  const drafts = supplierWorkDrafts(data),
    current = drafts.find((row) => row.id === base.id);
  check(current?.version === base.version, "这份草稿已被修改或生成订货单，请重新打开。");
  data.shops[0].supplier_order_work_drafts = drafts.filter((row) => row.id !== base.id);
}

function formalSupplierOrderPaper() {
  return {
    version: 0,
    receiptFooter: "",
    sealText: "",
    styles: {},
    paperLayout: 2,
    kind: "supplier_order",
    environment: "formal",
    shopName: "鞋业订货",
    noSeal: true,
  };
}

function supplierOrderPaperSnapshot(data, layout) {
  if (!layout) return null;
  if (layout.environment === "formal") return formalSupplierOrderPaper();
  const active = data.shops[0]?.test_paper_settings;
  return {
    ...layout.paper.freezePaperAppearance(active, "supplier_order", layout.version),
    ...(mode === "demo" ? {} : { environment: "formal" }),
  };
}

function pendingPurchaseSupplier(data, current, draft, intake) {
  const name = word(draft.supplier);
  if (current?.supplier_id) {
    const supplier = supplierPurchaseParty(data, name, current.supplier_id);
    // Old and current names are aliases for the bound ID, even after name reuse.
    if (name === current.supplier || name === supplier.name)
      return { ...draft, supplier: current.supplier, supplierId: supplier.id };
    check(!intake, "供货商已修改，请先保存修改，再确认入库。");
    const replacement = supplierPurchaseParty(data, name);
    return { ...draft, supplier: name, supplierId: replacement?.id ?? null };
  }
  const supplier = supplierPurchaseParty(data, name);
  if (intake && current) {
    check(Object.hasOwn(current, "supplier_id"), "旧订货单未绑定供货商，请核对后先保存修改，再确认入库。");
    check(name === current.supplier && !supplier, "供货商档案已变化，请核对后先保存修改，再确认入库。");
  }
  return { ...draft, supplier: name, supplierId: supplier?.id ?? null };
}

function savePendingPurchase(data, base, id, draft, groups, photo, intake, layout = null) {
  // Never post costs different from the stored original carton amount.
  if (groups.some((g) => g.box && Object.hasOwn(g.box, "amount_cents"))) {
    const expanded = expandPurchaseBoxes(groups);
    const fields = (r) => [
      r.sku,
      r.name,
      r.color,
      r.size,
      r.category,
      r.brand,
      Number(r.qty),
      purchaseUnitCents(r.cost),
      r.box_no,
      r.box_title,
    ];
    check(
      JSON.stringify(expanded.lines.map(fields)) === JSON.stringify(draft.lines.map(fields)),
      "每箱金额与入库明细不一致，请重新预览。",
    );
  }
  return atomic(data, (x) => {
    const saved = purchaseDrafts(x),
      current = saved.find((r) => r.id === id);
    if (base) check(current && current.updated_at === base.updated_at, "这张待入库单已被修改或入库，请返回重新打开。");
    else check(!current, "这张待入库单已保存，请返回重新打开。");
    draft = pendingPurchaseSupplier(x, current, draft, intake);
    if (intake) {
      check(current || directIntakeAllowed(x), "店主已关闭直接入库，请先订货，再从待入库列表办理。");
      check(!x.purchases.some((p) => p.pending_purchase_id === id), "这批货已经入库，请到业务记录核对。");
      const newId = purchaseWithExtras(x, draft, photo, id),
        p = get(x, "purchases", newId);
      if (current) {
        p.pending_doc_no = current.doc_no;
        p.ordered_at = current.created_at;
        if (current.delivery) p.supplier_delivery = appCloneData(current.delivery);
      } // 保存到货单上的原订货收货资料，不改客户档案。
      if (!current) {
        p.direct_intake = true;
        consumeSupplierWorkDraft(x, draft.workDraft);
      }
      p.pending_purchase_id = id;
      if (current?.supplier_changes) p.supplier_changes = appCloneData(current.supplier_changes);
      if (current?.paper_snapshot?.paperLayout === 2)
        p.supplier_order_snapshot = { ...supplierOrderData(current), paper: appCloneData(current.paper_snapshot) };
      if (p.receipt_snapshot) p.receipt_snapshot.stamp = "入库专用章"; // 只锁定新入库原单，不改已盖过章的历史单。
      x.shops[0].purchase_drafts = saved.filter((r) => r.id !== id);
      return newId;
    }
    check(base || saved.length < 25, "待入库单最多 25 张，请先处理已有单据。");
    purchaseWithExtras(appCloneData(x), draft, photo, id);
    consumeSupplierWorkDraft(x, draft.workDraft); // 订货与移除未完草稿一起提交，不重复开单。
    const time = stamp();
    const doc_no =
      current?.doc_no ||
      "CG-" + orderPrefix("JH", time).split("-")[1] + "-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();
    const arrival = draft.arrival ?? current?.arrival ?? "",
      orderedOn = fdate(current?.created_at || time);
    check(!arrival || isCashDate(arrival), "希望到货日期不存在，请重新选择");
    check(!arrival || arrival === current?.arrival || arrival >= orderedOn, "希望到货日期不能早于订货日");
    const record = {
      id,
      doc_no,
      created_at: current?.created_at || time,
      updated_at: appRandomUUID(),
      supplier: draft.supplier,
      supplier_id: draft.supplierId,
      paid: draft.paid,
      auto_paid: draft.autoPaid === true,
      ...(draft.cashState ? { cash_state: draft.cashState, occurred_on: draft.occurredOn } : {}),
      memo: draft.memo,
      method: draft.method,
      arrival,
      supplier_note: draft.supplierNote ?? current?.supplier_note ?? "",
      delivery: draft.delivery || current?.delivery || {},
      groups: appCloneData(groups),
      photo,
    };
    if (current?.supplier_changes) record.supplier_changes = appCloneData(current.supplier_changes);
    if (current && (current.supplier_id !== record.supplier_id || current.supplier !== record.supplier))
      record.supplier_changes = [
        ...(record.supplier_changes || []),
        {
          from_id: current.supplier_id ?? null,
          from_name: current.supplier,
          to_id: record.supplier_id,
          to_name: record.supplier,
          changed_at: time,
        },
      ];
    if (current?.paper_snapshot) record.paper_snapshot = appCloneData(current.paper_snapshot);
    else if (!current && layout) record.paper_snapshot = supplierOrderPaperSnapshot(x, layout);
    x.shops[0].purchase_drafts = [...saved.filter((r) => r.id !== id), record];
    return id;
  });
}

// pages/supplier-receiving
function supplierDeliveryFields(delivery = {}) {
  return (
    '<fieldset data-supplier-delivery style="min-width:0;border:1px solid #d9e2dc;border-radius:8px;padding:10px;margin:10px 0"><legend>收货信息</legend><div class="fields"><label>收货人<input name="supplierRecipient" maxlength="60" value="' +
    e(delivery.recipient || "") +
    '"></label><label>联系电话<input name="supplierPhone" type="tel" inputmode="tel" maxlength="25" value="' +
    e(delivery.phone || "") +
    '"></label></div><label>收货地址<input name="supplierAddress" maxlength="180" value="' +
    e(delivery.address || "") +
    '"></label><p class="meta">' +
    (mode === "demo" ? "共享测试版请勿填写真实姓名、电话或地址。" : "本账套收货资料仅用于当前订货单。") +
    "</p></fieldset>"
  );
}

function readSupplierDelivery(form) {
  const clean = (name, max) =>
    String(form.elements[name]?.value ?? "")
      .replace(/[\r\n\t]+/g, " ")
      .trim()
      .slice(0, max);
  const delivery = {
    recipient: clean("supplierRecipient", 60),
    phone: clean("supplierPhone", 25),
    address: clean("supplierAddress", 180),
  };
  if (delivery.phone) {
    const digits = delivery.phone.replace(/\D/g, "");
    check(
      /^\+?[\d()\-\s]+$/.test(delivery.phone) && digits.length >= 5 && digits.length <= 15,
      "请检查联系电话：使用 5 至 15 位数字。",
    );
  }
  return delivery;
}

function supplierReceivingBook(data) {
  const shop = data.shops[0] || {},
    stored = shop.supplier_receiving_book;
  if (stored && Array.isArray(stored.contacts)) {
    const contacts = stored.contacts.filter((x) => x?.id && x.recipient && x.phone && x.address);
    return {
      contacts,
      defaultId: contacts.some((x) => x.id === stored.defaultId) ? stored.defaultId : contacts[0]?.id || "",
      version: stored.version || "",
    };
  }
  const legacy = shop.supplier_receiving_default;
  const contacts =
    legacy?.recipient && legacy.phone && legacy.address
      ? [{ id: "existing-shop", label: "", recipient: legacy.recipient, phone: legacy.phone, address: legacy.address }]
      : [];
  return { contacts, defaultId: contacts[0]?.id || "", version: legacy?.version || "" };
}

function newSupplierOrderDelivery(data, choice = "") {
  const book = supplierReceivingBook(data);
  const contact = book.contacts.find((x) => x.id === (choice || book.defaultId));
  check(contact, choice ? "所选收货地址已更新，请重新选择。" : "请先在「管理 → 收货人管理」保存收货人、电话和地址。");
  const { recipient, phone, address } = contact;
  return { recipient, phone, address };
}

function supplierReceivingOptions(book, name, selected = book.defaultId) {
  if (book.contacts.length < 2) return "";
  return (
    '<label>收货地址<select name="' +
    e(name) +
    '">' +
    book.contacts
      .map(
        (x) =>
          '<option value="' +
          e(x.id) +
          '"' +
          (x.id === selected ? " selected" : "") +
          ">" +
          e((x.label ? x.label + " · " : "") + x.recipient + " · " + x.address) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}

function paintSupplierReceivingSummary(form) {
  const summary = form?.querySelector("[data-supplier-receiving-summary]");
  if (!summary) return;
  const book = supplierReceivingBook(d);
  const addressBox = summary.closest("[data-supplier-receiving-panel]");
  if (addressBox) {
    addressBox.hidden = book.contacts.length === 1;
    addressBox.style.display = book.contacts.length === 1 ? "none" : "";
  }
  if (book.contacts.length === 1) {
    summary.replaceChildren();
    return;
  } // 只有一个地址时整块隐藏，留给成单读取。
  if (!book.contacts.length) {
    summary.innerHTML = '<span style="color:#a52020">尚未设置收货人，请先设置。</span>';
    return;
  }
  const earlier = form.elements.supplierReceivingChoice?.value;
  const picked =
    form.supplierReceivingChoiceTouched && book.contacts.some((item) => item.id === earlier) ? earlier : book.defaultId;
  summary.innerHTML =
    supplierReceivingOptions(book, "supplierReceivingChoice", picked) + "<div data-supplier-selected-address></div>";
  const selector = form.elements.supplierReceivingChoice;
  const display = () => {
    const contact = book.contacts.find((item) => item.id === (selector?.value || picked));
    summary.querySelector("[data-supplier-selected-address]").innerHTML =
      "<div><b>" +
      e(contact.id === book.defaultId ? "默认收货信息" : "本单收货信息") +
      "</b></div><div>" +
      e(contact.recipient) +
      " · " +
      e(contact.phone) +
      '</div><div style="overflow-wrap:anywhere">' +
      e(contact.address) +
      "</div>";
  };
  if (selector)
    selector.onchange = () => {
      form.supplierReceivingChoiceTouched = true;
      display();
    };
  display();
}

function openSupplierReceivingSettings() {
  if (!["cloud", "demo", "preview"].includes(mode) || saving) return;
  dlg.innerHTML =
    '<div class="row"><h2>收货人管理</h2>' +
    btn("receiving.close", "关闭", "close") +
    '</div><p class="meta">只有一个地址时自动带入；多个地址时先用默认，也可单次切换。</p><div data-receiving-book></div><p class="meta" data-receiving-settings-status role="status" hidden></p>';
  const host = dlg.querySelector("[data-receiving-book]"),
    status = dlg.querySelector("[data-receiving-settings-status]");
  const report = (message, tone) => {
    showMessage(status, message, tone);
  };
  function redraw(editId = null) {
    const book = supplierReceivingBook(d),
      existing = book.contacts.find((x) => x.id === editId);
    const entries = book.contacts
      .map(
        (x) =>
          '<div class="record"><p><b>' +
          e(x.label || x.recipient) +
          "</b>" +
          (x.id === book.defaultId ? ' <span class="badge">默认</span>' : "") +
          "</p><p>" +
          e(x.recipient + " · " + x.phone) +
          '</p><p style="overflow-wrap:anywhere">' +
          e(x.address) +
          '</p><div class="actions"><button data-use="receiving.edit" type="button" class="secondary" data-receiving-edit="' +
          e(x.id) +
          '">编辑</button>' +
          (x.id !== book.defaultId
            ? '<button data-use="receiving.default" type="button" class="secondary" data-receiving-default="' + e(x.id) + '">设为默认</button>'
            : "") +
          "</div></div>",
      )
      .join("");
    const edit = editId !== null || !book.contacts.length;
    host.innerHTML =
      entries +
      (edit
        ? '<form data-supplier-receiving-settings><label>地址名称（选填）<input name="supplierReceivingLabel" maxlength="36" value="' +
          e(existing?.label || "") +
          '" placeholder="例如总店、分店"></label>' +
          supplierDeliveryFields(existing) +
          '<div class="actions"><button data-use="receiving.save" type="submit">保存收货地址</button>' +
          (book.contacts.length
            ? '<button data-use="receiving.cancel" type="button" class="secondary" data-receiving-cancel>取消编辑</button>'
            : "") +
          "</div></form>"
        : '<button data-use="receiving.add" type="button" data-receiving-add>添加收货地址</button>');
    async function save(change, success) {
      if (saving) return;
      const controls = [...host.querySelectorAll("button")];
      controls.forEach((button) => (button.disabled = true));
      try {
        const ok = await act(
          () =>
            atomic(d, (data) => {
              const live = supplierReceivingBook(data);
              check(live.version === book.version, "收货资料已被其他设备修改，请重新打开收货人管理。");
              const next = change(live);
              data.shops[0].supplier_receiving_book = { ...next, version: appRandomUUID() }; // 同一账套只有一个默认 ID。
            }),
          report,
          () => {},
          false,
        );
        if (ok && host.isConnected) {
          paintSupplierReceivingSummary(document.getElementById("entry"));
          redraw();
          report(success, "ok");
        }
      } catch (err) {
        report(err.message);
      } finally {
        controls.forEach((button) => (button.disabled = false));
      }
    }
    for (const button of host.querySelectorAll("[data-receiving-edit]"))
      button.onclick = () => redraw(button.dataset.receivingEdit);
    for (const button of host.querySelectorAll("[data-receiving-default]"))
      button.onclick = () => save((live) => ({ ...live, defaultId: button.dataset.receivingDefault }), "已设为默认。");
    const add = host.querySelector("[data-receiving-add]");
    if (add) add.onclick = () => redraw("");
    const cancel = host.querySelector("[data-receiving-cancel]");
    if (cancel) cancel.onclick = () => redraw();
    const form = host.querySelector("[data-supplier-receiving-settings]");
    if (form)
      form.onsubmit = async (event) => {
        event.preventDefault();
        try {
          const delivery = readSupplierDelivery(form);
          check(delivery.recipient && delivery.phone && delivery.address, "请填写收货人、联系电话和收货地址。");
          const label = String(form.elements.supplierReceivingLabel.value || "")
            .trim()
            .slice(0, 36);
          const id = existing?.id || appRandomUUID();
          await save((live) => {
            check(existing || live.contacts.length < 20, "最多保存 20 个收货地址。");
            const record = { id, label, ...delivery };
            const contacts = existing
              ? live.contacts.map((x) => (x.id === id ? record : x))
              : [...live.contacts, record];
            return { contacts, defaultId: live.defaultId || id };
          }, "收货地址已保存。");
        } catch (err) {
          report(err.message);
        }
      };
  }
  redraw();
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}
