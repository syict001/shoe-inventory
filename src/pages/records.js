"use strict";

function recordRows() {
  const purchaseLines = groupRows(d.purchase_lines, "purchase_id"),
    saleLines = groupRows(d.sale_lines, "sale_id"),
    returnLines = groupRows(d.return_lines, "return_id"),
    shipmentLines = groupRows(d.shipment_lines, "shipment_id");
  const purchaseRow = (p) => {
      const ls = purchaseLines(p.id);
      return {
        kind: "purchase",
        type: p.opening ? "期初" : "进货",
        id: p.id,
        docNo: orderNumber(p),
        date: p.created_at,
        title: get(d, "suppliers", p.supplier_id).name,
        status: p.voided_at ? "已作废" : p.opening ? "期初" : "已入库",
        memo: p.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: p.opening === "debt" ? p.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_cost, 0),
      };
    },
    saleRow = (s) => {
      const ls = saleLines(s.id);
      return {
        kind: "sale",
        type: s.opening ? "期初" : "销售",
        id: s.id,
        docNo: orderNumber(s),
        date: s.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: s.opening && s.status === "已取消" ? "已作废" : saleState(s),
        memo: s.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: s.opening ? s.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_price, 0),
      };
    },
    returnRow = (r) => {
      const ls = returnLines(r.id),
        s = get(d, "sales", r.sale_id);
      return {
        kind: "return",
        type: "退货",
        id: r.id,
        sourceNo: orderLookupText(s),
        date: r.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: returnState(r),
        memo: r.reason,
        lines: ls.map((l) => get(d, "sale_lines", get(d, "shipment_lines", l.shipment_line_id).sale_line_id)),
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: ls.reduce((n, l) => n + l.refund_amount, 0),
      };
    },
    shipmentRow = (sh) => {
      const s = get(d, "sales", sh.sale_id),
        sl = shipmentLines(sh.id),
        ls = sl.map((l) => get(d, "sale_lines", l.sale_line_id));
      return {
        kind: "shipment",
        type: "发货",
        id: sh.id,
        docNo: orderNumber(sh),
        sourceNo: orderLookupText(s),
        date: sh.shipped_at || sh.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: sh.status,
        memo: s.delivery_address || "",
        lines: ls,
        qty: sl.reduce((n, l) => n + l.qty, 0),
        amount: sl.reduce((n, l) => n + l.qty * get(d, "sale_lines", l.sale_line_id).unit_price, 0),
      };
    };
  return [
    ...d.purchases.map(purchaseRow),
    ...d.sales.map(saleRow),
    ...d.shipments.map(shipmentRow),
    ...d.returns.map(returnRow),
  ].map((x) => ({ ...x, products: [...new Set(x.lines.map((l) => label(d, get(d, "variants", l.variant_id))))] }));
}

function recordDateRange(mode2, day, month, from, to, now = new Date()) {
  const today = recordDateKey(now),
    t = beijingClock(now),
    y = t.getUTCFullYear(),
    m = t.getUTCMonth(),
    key = (year, month2, date) => new Date(Date.UTC(year, month2, date)).toISOString().slice(0, 10);
  if (mode2 === "today") return [today, today];
  if (mode2 === "yesterday") {
    const d2 = key(y, m, t.getUTCDate() - 1);
    return [d2, d2];
  }
  if (mode2 === "week") return [key(y, m, t.getUTCDate() - ((t.getUTCDay() + 6) % 7)), today];
  if (mode2 === "month") return [key(y, m, 1), key(y, m + 1, 0)];
  if (mode2 === "lastmonth") return [key(y, m - 1, 1), key(y, m, 0)];
  if (mode2 === "year") return [y + "-01-01", y + "-12-31"];
  if (mode2 === "day") return [day, day];
  if (mode2 === "pickmonth" && /^\d{4}-\d{2}$/.test(month)) {
    const [yy, mm] = month.split("-").map(Number);
    if (mm >= 1 && mm <= 12) return [month + "-01", key(yy, mm, 0)];
  }
  return mode2 === "custom" ? [from, to] : ["", ""];
}

// 每种业务会出现的状态。发货单在确认发货时才生成，所以只有「已发货」；待通知、待发货、已取消是销售单的状态
const RECORD_STATUSES = {
  purchase: ["已入库", "已作废", "期初"],
  sale: ["待通知库房", "待发货", "已发货", "已取消", "期初", "已作废"],
  shipment: ["已发货"],
  return: ["待收货审核", "已收货", "已拒绝", "已撤回"],
};

function recordStatusOptions(kind, rows) {
  const listed = kind === "all" ? Object.values(RECORD_STATUSES).flat() : RECORD_STATUSES[kind] || [];
  // 旧数据里若有没列出的状态，也要能选到
  return [...new Set([...listed, ...rows.filter((x) => kind === "all" || x.kind === kind).map((x) => x.status)])];
}

function records() {
  if (mode === "warehouse" || mode === "gate") return;
  root.innerHTML =
    compactMainTitle("业务记录") +
    '<div class="panel record-filters record-filters-compact"><label>业务类型<select id="recordType"><option value="all">全部</option><option value="purchase">采购</option><option value="sale">销售</option><option value="shipment">发货</option><option value="return">退货</option></select></label><label>状态<select id="recordStatus"><option value="all">全部</option></select></label><label title="北京时间">日期范围<select id="recordPeriod"><option value="all">全部日期</option><option value="today">今天</option><option value="yesterday">昨天</option><option value="week">本周</option><option value="month">本月</option><option value="lastmonth">上月</option><option value="year">本年</option><option value="day">指定日期</option><option value="pickmonth">指定月份</option><option value="custom">自定义范围</option></select></label><label style="grid-column:1/-1">搜索<input id="recordSearch" placeholder="型号、客户、供应商或单号"></label><div id="recordSupplierField" style="grid-column:1/-1" hidden><label>供货商<select id="recordSupplier">' +
    saleSupplierOptions() +
    '</select></label></div><div id="recordDates" style="grid-column:1/-1" hidden><div id="pickDay" hidden><label>日期<input type="date" id="recordDay"></label></div><div id="pickMonth" hidden><label>月份<input type="month" id="recordMonth"></label></div><div id="pickRange" class="fields" hidden><label>开始日期<input type="date" id="recordFrom"></label><label>结束日期<input type="date" id="recordTo"></label></div></div></div><div id="records"></div>';
  const f = document.getElementById("recordType"),
    search = document.getElementById("recordSearch"),
    status = document.getElementById("recordStatus"),
    supplier = document.getElementById("recordSupplier"),
    supplierField = document.getElementById("recordSupplierField"),
    matchesSupplier = shipmentSupplierMatcher(d),
    host = document.getElementById("records");
  f.value = filter;
  // 状态跟着业务类型变；原来选的状态在新类型里没有，就回到「全部」
  const fillStatuses = () => {
    const kept = status.value,
      names = recordStatusOptions(f.value, recordRows());
    status.innerHTML =
      '<option value="all">全部</option>' + names.map((s) => "<option>" + e(s) + "</option>").join("");
    status.value = names.includes(kept) ? kept : "all";
  };
  fillStatuses();
  let pageNo = 1;
  const limit = 15,
    period = document.getElementById("recordPeriod"),
    day = document.getElementById("recordDay"),
    month = document.getElementById("recordMonth"),
    from = document.getElementById("recordFrom"),
    to = document.getElementById("recordTo"),
    today = recordDateKey(new Date());
  ((day.value = today),
    (month.value = today.slice(0, 7)),
    (from.value = today.slice(0, 7) + "-01"),
    (to.value = today));
  const draw = () => {
      filter = f.value;
      supplierField.hidden = filter !== "shipment";
      const key = search.value.trim().toLowerCase(),
        [start, end] = recordDateRange(period.value, day.value, month.value, from.value, to.value);
      if (start && end && start > end) {
        host.innerHTML = '<div class="empty">开始日期不能晚于结束日期</div>';
        return;
      }
      const all = recordRows();
      const arr = businessListSorted(
          "records",
          all
            .filter((x) => {
              const k = recordDateKey(x.date);
              return (
                (!start || k >= start) &&
                (!end || k <= end) &&
                (filter === "all" || filter === x.kind) &&
                (status.value === "all" || x.status === status.value) &&
                (filter !== "shipment" || matchesSupplier(x.lines, supplier.value)) &&
                [x.title, x.memo, x.id, x.docNo || short(x.id), x.sourceNo, x.products.join(" "), x.status, x.type]
                  .join(" ")
                  .toLowerCase()
                  .includes(key)
              );
            })
            .sort((a, b) => b.date.localeCompare(a.date)),
          {
            date: (x) => x.date,
            party: (x) => x.title,
            qty: (x) => x.qty,
            amount: (x) => x.amount,
            status: (x) => x.status,
          },
        ),
        pages = Math.max(1, Math.ceil(arr.length / limit));
      pageNo = Math.min(pageNo, pages);
      const rows = arr
        .slice((pageNo - 1) * limit, pageNo * limit)
        .map(renderCompactRecordRow)
        .join("");
      host.innerHTML =
        '<div class="record-count record-count-compact"><span>共 ' +
        arr.length +
        ' 条记录</span><span class="record-date-sort">' +
        businessListHead("records", "date", "日期排序").replace(/^<th[^>]*>|<\/th>$/g, "") +
        "</span></div>" +
        (arr.length
          ? '<div class="record-list records-compact"><table><colgroup><col style="width:18%"><col style="width:29%"><col style="width:11%"><col style="width:20%"><col style="width:22%"></colgroup><thead aria-label="列表排序"><tr>' +
            businessListHead("records", "date", "类型/日期") +
            businessListHead("records", "party", "往来单位") +
            businessListHead("records", "qty", "双数") +
            businessListHead("records", "amount", "金额") +
            businessListHead("records", "status", "状态") +
            "</tr></thead><tbody>" +
            rows +
            "</tbody></table></div>"
          : '<div class="empty">暂无匹配记录</div>') +
        (pages > 1
          ? '<div class="row record-paging"><button data-use="records.prev" type="button" class="secondary" id="prevPage" ' +
            (pageNo === 1 ? "disabled" : "") +
            ">上一页</button><small>" +
            pageNo +
            " / " +
            pages +
            '</small><button data-use="records.next" type="button" class="secondary" id="nextPage" ' +
            (pageNo === pages ? "disabled" : "") +
            ">下一页</button></div>"
          : "");
      wireBusinessListSort(host, "records", () => {
        pageNo = 1;
        draw();
      });
      const prev = document.getElementById("prevPage"),
        next = document.getElementById("nextPage");
      (prev &&
        (prev.onclick = () => {
          (pageNo--, draw());
        }),
        next &&
          (next.onclick = () => {
            (pageNo++, draw());
          }));
    },
    reset = () => {
      ((pageNo = 1), draw());
    };
  ((f.onchange = () => {
    fillStatuses();
    reset();
  }),
    (search.oninput = reset),
    (supplier.onchange = reset),
    (status.onchange = reset),
    (period.onchange = () => {
      const mode2 = period.value;
      ((document.getElementById("recordDates").hidden = !["day", "pickmonth", "custom"].includes(mode2)),
        (document.getElementById("pickDay").hidden = mode2 !== "day"),
        (document.getElementById("pickMonth").hidden = mode2 !== "pickmonth"),
        (document.getElementById("pickRange").hidden = mode2 !== "custom"),
        reset());
    }));
  for (const input of [day, month, from, to]) input.onchange = reset;
  draw();
}

function renderCompactRecordRow(x) {
  const date = recordDateKey(x.date),
    t = beijingClock(x.date),
    time = Number.isFinite(+t) ? t.toISOString().slice(11, 16) : "",
    first = x.lines[0] ? get(d, "variants", x.lines[0].variant_id) : null,
    p = first ? get(d, "products", first.product_id) : null,
    spec = p ? [p.sku, first.color, first.size].filter(Boolean).join(" · ") : "",
    refundDue = x.kind === "return" && x.status === "已收货" && returnRefundInfo(d, x.id).canRecord; // 鞋收到了，钱还没退完
  return (
    '<tr data-doc="' +
    (x.type === "期初" ? "opening" : x.kind) +
    '"><td class="record-meta"><small title="' +
    e(date + " " + time + " 北京时间") +
    '">' +
    '<span class="record-doc-meta">' +
    '<b class="doc-type">' +
    e(x.type) +
    "</b> · " +
    e([date, time].filter(Boolean).join(" · ")) +
    '</span> <span class="record-doc-number">' +
    e(x.docNo || short(x.id)) +
    "</span>" +
    '</small></td><td class="record-party"><b>' +
    e(x.title) +
    '</b><small title="' +
    e(x.products.join("；")) +
    '">' +
    e(spec) +
    (x.products.length > 1 ? " · 共" + x.products.length + "个规格" : "") +
    '</small></td><td class="numeric record-qty">' +
    x.qty +
    ' 双</td><td class="numeric record-amount">' +
    (x.kind === "return" ? "<small>退款</small>" : "") +
    e(fmt(x.amount)) +
    '</td><td class="record-actions"><small class="record-status ' +
    (x.status.startsWith("待") || refundDue ? "record-pending" : "") +
    '">' +
    e(x.status) +
    (refundDue ? " · 待退款" : "") +
    "</small>" +
    btn("records.detail", "详情", "detail:" + x.kind + ":" + x.id).replace(
      ">详情</button>",
      '><span class="record-detail-chip">详情</span></button>',
    ) +
    "</td></tr>"
  );
}
