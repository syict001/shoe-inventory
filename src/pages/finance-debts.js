"use strict";

// 对账里的「客户欠款」和「待付货款」：按往来单位汇总，点开看每一张单。两边同一套画面，只是用词和登记方式不同。
const DEBT_WORDS = {
  sale: {
    title: "按客户汇总",
    search: "搜索客户姓名或销售单号",
    filters: ["未收齐", "已结清"],
    totals: ["应收合计", "实际已收", "剩余未收"],
    amounts: ["应收", "实收", "未收"],
    date: "开单",
    record: "登记收款",
    history: "收款记录",
    sorts: ["欠款金额", "最近开单", "客户名称", "未结单数"],
  },
  purchase: {
    title: "按供货商汇总",
    search: "搜索供货商或进货单号",
    filters: ["未付清", "已结清"],
    totals: ["应付合计", "实际已付", "剩余未付"],
    amounts: ["应付", "实付", "未付"],
    date: "进货",
    record: "登记付款",
    history: "付款记录",
    sorts: ["待付金额", "最近进货", "供货商名称", "未结单数"],
  },
};
const DEBT_SORTS = ["debt", "latest", "party", "count"],
  DEBT_PAGE = 25;

// 每张单的应收、实收、未收，和上方合计卡用同一本账算出
function debtRows(kind, view, book) {
  const docs = new Map((kind === "sale" ? d.sales : d.purchases).map((x) => [x.id, x])),
    confirmed = new Map(
      view[kind === "sale" ? "receivables" : "payables"].flatMap((g) => g.orders.map((row) => [row.id, row.amount])),
    ),
    review = new Set(kind === "sale" ? (view.unconfirmed || []).map((row) => row.saleId) : []); // 退款两边对不上的，不让直接登记
  return book.orders
    .filter((order) => order.kind === kind && docs.has(order.id))
    .map((order) => {
      const doc = docs.get(order.id),
        cancelled = kind === "sale" ? doc.status === "已取消" : !!doc.voided_at,
        left = cancelled ? 0 : Math.max(0, order.balance);
      return {
        order,
        doc,
        cancelled,
        left,
        paid: Math.max(0, order.paid),
        due: cancelled ? 0 : financeAddCents(order.balance, order.paid), // 已扣掉退货
        debt: confirmed.get(order.id) || 0,
        review: review.has(order.id),
        number: orderNumber(doc),
        day: beijingDateKey(order.date) || "",
      };
    });
}

function debtGroups(kind, view, book, query = "") {
  const state = debtListState[kind],
    needle = String(query).trim().toLowerCase(),
    groups = new Map();
  for (const row of debtRows(kind, view, book)) {
    if (state.filter === "open" && !row.left) continue;
    if (state.filter === "settled" && (row.left || row.cancelled)) continue;
    const key = row.order.partyId || "?";
    if (!groups.has(key)) groups.set(key, { key, party: row.order.party, rows: [] });
    groups.get(key).rows.push(row);
  }
  const list = [...groups.values()]
    .filter(
      (g) =>
        !needle ||
        g.party.toLowerCase().includes(needle) ||
        g.rows.some((r) => r.number.toLowerCase().includes(needle)),
    ) // 按单号找到的，也列出这一家的全部单
    .map((g) => {
      const sum = (f) => g.rows.filter((r) => !r.review).reduce((n, r) => financeAddCents(n, f(r)), 0);
      g.rows.sort((a, b) => b.day.localeCompare(a.day) || b.number.localeCompare(a.number, "zh-CN", { numeric: true }));
      return {
        ...g,
        debt: sum((r) => r.debt),
        due: sum((r) => r.due),
        paid: sum((r) => r.paid),
        left: sum((r) => r.left),
        count: g.rows.filter((r) => r.left).length,
        latest: g.rows[0].day,
      };
    });
  return debtSorted(list, state);
}

function debtFigures(labels, values, more = "", red = 2) {
  const size = Math.max(...values.map((v) => ff(v).length)); // 金额很长时自动少排一列，不撑出卡片
  return (
    '<div class="debt-figures"' +
    more +
    ' style="grid-template-columns:repeat(auto-fit,minmax(min(100%,max(27%,calc(' +
    size +
    '*9.5px*var(--ui-font-scale,1)))),1fr))">' +
    labels
      .map(
        (label, i) =>
          "<div><small>" + label + "</small><b>" + readOnlyFinanceAmount(values[i], i === red) + "</b></div>",
      )
      .join("") +
    "</div>"
  );
}

function debtOrderCard(kind, row) {
  const words = DEBT_WORDS[kind],
    status = row.review ? "待核" : row.cancelled ? (kind === "sale" ? "已取消" : "已作废") : kind === "sale" ? row.doc.status : "",
    history = kind === "sale" || d.payments.some((p) => p.purchase_id === row.order.id);
  return (
    '<article class="debt-order"><div class="debt-order-head"><b translate="no">' +
    e(row.number) +
    "</b><small data-order-date>" +
    words.date +
    " " +
    e(row.day || "日期未记录") +
    (status ? " · " + e(status) : "") +
    "</small></div>" +
    debtFigures(words.amounts, [row.due, row.paid, row.left]) +
    '<div class="debt-links">' +
    '<button data-use="debts.document" type="button" class="debt-link" data-ro-doc="' +
    kind +
    '" data-ro-id="' +
    e(row.order.id) +
    '">查看单据 ›</button>' +
    (history
      ? '<button data-use="debts.history" type="button" class="debt-link" ' +
        (kind === "sale" ? "data-receipt-history" : "data-payable-history") +
        '="' +
        e(row.order.id) +
        '">' +
        words.history +
        " ›</button>"
      : "") +
    "</div></article>"
  );
}

// 能登记的单，早开的排前面
function debtPayable(kind, group) {
  return group.rows
    .filter((r) => {
      if (!r.left || r.cancelled || r.review || !r.order.partyId) return false;
      return kind === "sale" ? mode !== "preview" : canWriteReceiptAudit() && r.doc.supplier_id === r.order.partyId;
    })
    .reverse()
    .map((r) => r.order.id);
}

function debtGroupCard(kind, group) {
  const state = debtListState[kind],
    words = DEBT_WORDS[kind],
    open = state.open.has(group.key),
    ids = open ? debtPayable(kind, group) : [],
    voided = group.rows.filter((r) => r.cancelled).length,
    settled = group.rows.length - group.count - voided,
    text = [
      group.count ? group.count + " 张未结单" : "",
      settled ? settled + " 张已结清" : "",
      voided ? voided + (kind === "sale" ? " 张已取消" : " 张已作废") : "",
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    '<details class="finance-preview-party debt-party" data-debt-party="' +
    e(group.key) +
    '"' +
    (open ? " open" : "") +
    '><summary data-use="debts.party"><div><b translate="no">' +
    e(group.party) +
    "</b><small>" +
    text +
    "</small></div><strong>" +
    readOnlyFinanceAmount(group.debt, true) +
    '</strong><span class="debt-arrow" aria-hidden="true"></span></summary>' +
    (open
      ? debtFigures(words.totals, [group.due, group.paid, group.left], " data-debt-totals") +
        '<div class="debt-orders">' +
        group.rows.map((row) => debtOrderCard(kind, row)).join("") +
        "</div>" +
        (ids.length
          ? '<button data-use="debts.record" type="button" class="debt-record" ' +
            (kind === "sale" ? "data-record-receipt" : "data-record-payable") +
            '="' +
            e(ids[0]) +
            '" data-record-choices="' +
            e(ids.join(",")) +
            '">' +
            words.record +
            "</button>"
          : "")
      : "") +
    "</details>"
  );
}

// 往来卡片共用的排序条和翻页
function debtSortBar(state, keys, labels) {
  return (
    '<div class="debt-sort" role="group" aria-label="列表排序"><label><span>排序</span><select data-debt-sort aria-label="排序字段">' +
    keys
      .map(
        (key, i) =>
          '<option value="' + key + '"' + (state.sort === key ? " selected" : "") + ">" + labels[i] + "</option>",
      )
      .join("") +
    '</select></label><button data-use="debts.direction" type="button" class="secondary" data-debt-direction aria-label="切换升降序">' +
    (state.direction < 0 ? "降序 ↓" : "升序 ↑") +
    "</button></div>"
  );
}

function debtPager(state, pages) {
  return pages > 1
    ? '<div class="row record-paging"><button data-use="debts.prev" type="button" class="secondary" data-debt-prev' +
        (state.page === 1 ? " disabled" : "") +
        ">上一页</button><small>" +
        state.page +
        " / " +
        pages +
        '</small><button data-use="debts.next" type="button" class="secondary" data-debt-next' +
        (state.page === pages ? " disabled" : "") +
        ">下一页</button></div>"
    : "";
}

function debtSorted(list, state) {
  return list.sort((a, b) => {
    const [x, y] = [a[state.sort], b[state.sort]],
      order = typeof x === "number" ? x - y : String(x).localeCompare(String(y), "zh-CN", { numeric: true });
    return order * state.direction || a.party.localeCompare(b.party, "zh-CN");
  });
}

// 排序、翻页、展开收起。展开的内容点开时才画，客户再多也不慢
function wireDebtCards(host, state, draw) {
  const direction = host.querySelector("[data-debt-direction]"),
    sort = host.querySelector("[data-debt-sort]");
  if (!sort) return;
  direction.onclick = () => {
    state.direction = -state.direction;
    draw(1);
  };
  sort.onchange = () => {
    state.sort = sort.value;
    state.direction = sort.value === "party" ? 1 : -1; // 名称从前往后，金额、日期从大到小
    draw(1);
  };
  wirePaging(host, "[data-debt-prev]", "[data-debt-next]", (step) => draw(state.page + step));
  host.querySelectorAll("[data-debt-party]>summary").forEach(
    (x) =>
      (x.onclick = (ev) => {
        ev.preventDefault();
        const key = x.parentElement.dataset.debtParty;
        state.open.has(key) ? state.open.delete(key) : state.open.add(key);
        draw(state.page);
        [...document.querySelectorAll("[data-debt-party]")]
          .find((y) => y.dataset.debtParty === key)
          ?.querySelector("summary")
          .focus({ preventScroll: true });
      }),
  );
}

function debtList(kind, view, book, query = "") {
  const state = debtListState[kind],
    words = DEBT_WORDS[kind],
    groups = debtGroups(kind, view, book, query),
    pages = Math.max(1, Math.ceil(groups.length / DEBT_PAGE));
  state.page = Math.min(state.page, pages);
  const shown = groups.slice((state.page - 1) * DEBT_PAGE, state.page * DEBT_PAGE);
  return (
    '<div class="actions">' +
    [
      ["all", "全部"],
      ["open", words.filters[0]],
      ["settled", words.filters[1]],
    ]
      .map(
        ([key, label]) =>
          '<button data-use="debts.filter" type="button" class="secondary" data-debt-filter="' +
          key +
          '" aria-pressed="' +
          (state.filter === key) +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>" +
    debtSortBar(state, DEBT_SORTS, words.sorts) +
    (shown.map((g) => debtGroupCard(kind, g)).join("") ||
      '<p class="finance-preview-empty">' +
        (query.trim() ? "没有符合条件的单。" : "目前没有待结记录。") +
        (state.filter === "open" && query.trim() ? "已结清的单请点「全部」再找。" : "") +
        "</p>") +
    debtPager(state, pages)
  );
}

function wireDebtList(view, book) {
  const kind = { receivables: "sale", payables: "purchase" }[readOnlyFinanceState.tab],
    host = document.getElementById("financePreviewResults"),
    search = document.getElementById("financePreviewSearch");
  if (!kind || !host || !search) return;
  const state = debtListState[kind];
  const draw = (page = state.page) => {
    state.page = page;
    host.innerHTML = debtList(kind, view, book, search.value);
    wire();
    wireReadOnlyOriginals();
  };
  const on = (selector, work) => host.querySelectorAll(selector).forEach((x) => (x.onclick = () => work(x)));
  const wire = () => {
    on("[data-debt-filter]", (x) => {
      state.filter = x.dataset.debtFilter;
      draw(1);
    });
    wireDebtCards(host, state, draw);
    on("[data-record-receipt]", (x) =>
      openCustomerReceipt(x.dataset.recordReceipt, x.dataset.recordChoices.split(",")),
    );
    on("[data-receipt-history]", (x) => showCustomerReceiptHistory(x.dataset.receiptHistory));
  };
  search.oninput = () => {
    readOnlyFinanceState.search = search.value;
    draw(1);
  };
  wire();
}

// 一家有几张未结单时，收款默认自动分，也可以只记在某一张；付款先选记在哪一张
function debtChoice(kind, id, choices) {
  if (choices.length < 2) return "";
  const rows = new Map(
    financeBook(d)
      .orders.filter((o) => o.kind === kind)
      .map((o) => [o.id, o]),
  );
  return (
    "<label>" +
    (kind === "sale" ? "记在哪张单" : "付的是哪张进货单") +
    '<select name="debtOrder">' +
    (kind === "sale"
      ? '<option value="auto"' + (id === "auto" ? " selected" : "") + ">从最早的单开始自动分</option>"
      : "") +
    choices
      .map((x) => {
        const order = rows.get(x);
        return (
          '<option value="' +
          e(x) +
          '"' +
          (x === id ? " selected" : "") +
          ">" +
          e(orderNumber(get(d, kind === "sale" ? "sales" : "purchases", x))) +
          " · " +
          DEBT_WORDS[kind].amounts[2] +
          " " +
          readOnlyFinanceAmount(order.balance) +
          "</option>"
        );
      })
      .join("") +
    "</select></label>"
  );
}

// 换一张单时，已经填的金额、日期、方式和备注都留着
function wireDebtChoice(form, reopen) {
  const select = form.elements.debtOrder;
  if (!select) return;
  select.onchange = () => {
    const keep = ["amount", "date", "method", "notes"].map((name) => [name, form.elements[name].value]);
    reopen(select.value);
    const next = dlg.querySelector("form");
    for (const [name, value] of keep) next.elements[name].value = value;
    next.elements.amount.dispatchEvent(new Event("input", { bubbles: true })); // 重新算分到哪几张
  };
}
