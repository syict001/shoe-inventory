"use strict";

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
