"use strict";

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
