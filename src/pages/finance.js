"use strict";

function financeAdaptiveRow(fields, values, numeric, receipt = false) {
  return (
    '<tr role="row">' +
    values
      .map((value, i) => {
        const field = fields[i],
          key = field?.[0] || "action";
        return (
          '<td role="cell" data-finance-col="' +
          e(key) +
          '"' +
          (receipt ? ' data-receipt-col="' + e(key) + '"' : "") +
          (numeric(i) ? ' class="profit-number"' : "") +
          ">" +
          (field ? '<span class="finance-adaptive-label">' + e(field[1]) + "</span>" : "") +
          '<div class="finance-adaptive-value">' +
          value +
          "</div></td>"
        );
      })
      .join("") +
    "</tr>"
  );
}

function mountFinanceAdaptiveSort(host) {
  for (const list of host.querySelectorAll(".finance-adaptive-list")) {
    if (list.querySelector(":scope>.finance-adaptive-sort")) continue;
    const headers = [...list.querySelectorAll("thead button[data-list-sort-key],thead button[data-profit-sort]")];
    if (!headers.length) continue;
    const name = (header) =>
      [...header.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join("")
        .trim() || header.textContent.trim();
    const key = (header) => header.dataset.listSortKey || header.dataset.profitSort;
    const active = headers.find((h) => h.closest("th")?.hasAttribute("aria-sort"));
    const bar = document.createElement("div");
    bar.className = "finance-adaptive-sort";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "列表排序");
    const label = document.createElement("label"),
      caption = document.createElement("span");
    caption.textContent = "排序";
    caption.className = "finance-sort-caption";
    label.append(caption);
    const select = document.createElement("select");
    select.setAttribute("aria-label", "排序字段");
    const defaultOption = new Option("默认顺序", "");
    defaultOption.disabled = true;
    select.add(defaultOption);
    headers.forEach((h) => select.add(new Option(name(h), key(h))));
    select.value = active ? key(active) : "";
    label.append(select);
    const direction = document.createElement("button");
    direction.type = "button";
    direction.className = "secondary";
    direction.setAttribute("aria-label", "切换升降序");
    direction.disabled = !active;
    direction.textContent = active?.closest("th")?.getAttribute("aria-sort") === "descending" ? "降序 ↓" : "升序 ↑";
    select.onchange = () => headers.find((h) => key(h) === select.value)?.click();
    direction.onclick = () => headers.find((h) => key(h) === select.value)?.click();
    bar.append(label, direction);
    list.prepend(bar);
  }
}

function readOnlyFinanceAmount(value, attention = false) {
  const amount = e(ff(value).replace(/[¥￥]/g, "").trim()); // 沿用现有金额格式，只去掉货币符号。
  return attention && value !== 0 ? '<span class="finance-attention-amount">' + amount + "</span>" : amount; // 零不标红。
}

function readOnlyFinanceTile(label, value, attention = false) {
  return (
    '<div class="tile"><span>' +
    e(label) +
    "</span><strong>" +
    readOnlyFinanceAmount(value, attention) +
    "</strong></div>"
  ); // 保留原卡片样式和金额层级。
}

function readOnlyOriginalButton(kind, id, label) {
  if (!id || !["sale", "purchase", "shipment", "return"].includes(kind)) return ""; // 来历不明的旧记录不误导用户打开错单。
  const name = label || { sale: "销售单", purchase: "进货单", shipment: "发货单", return: "退货单" }[kind]; // 用实际单据类型替代内部缩写。
  return (
    '<button type="button" class="secondary" data-ro-doc="' +
    e(kind) +
    '" data-ro-id="' +
    e(id) +
    '">' +
    e(name) +
    "</button>"
  ); // 一律转义数据值。
}

function readOnlyPartyRows(groups, query = "") {
  const needle = query.trim().toLowerCase(); // 保留原型用名字或单号查找的方式。
  const matched = groups
    .map((group) => ({
      ...group,
      orders: group.orders.filter((row) => {
        const docs = row.kind === "purchase" ? d.purchases : d.sales; // 在已有业务单据里取用户熟悉的显示单号。
        const doc = docs.find((item) => item.id === row.id); // 查不到时保留原 ID 作匹配，不补造单号。
        return (String(group.party) + " " + (doc ? orderNumber(doc) : row.id)).toLowerCase().includes(needle); // 姓名和原单号都可以搜索。
      }),
    }))
    .filter((group) => group.orders.length); // 搜索只影响显示，不改上方金额。
  if (!matched.length)
    return '<p class="finance-preview-empty">' + (needle ? "没有符合条件的未结单。" : "目前没有待结记录。") + "</p>";
  return matched
    .map(
      (group) =>
        '<details class="finance-preview-party"><summary><div class="finance-preview-line"><div><b>' +
        e(group.party) +
        "</b><br><small>" +
        group.orders.length +
        " 张未结单 · 点击展开</small></div><strong>" +
        readOnlyFinanceAmount(
          group.orders.reduce((n, row) => addCents(n, row.amount), 0),
          true,
        ) +
        "</strong></div></summary><div>" +
        group.orders
          .map((row) => {
            const purchase = row.kind === "purchase" ? d.purchases.find((p) => p.id === row.id) : null;
            const payable =
              purchase &&
              row.amount > 0 &&
              canWriteReceiptAudit() &&
              !!group.partyId &&
              purchase.supplier_id === group.partyId &&
              d.suppliers.some((s) => s.id === group.partyId);
            return (
              '<div class="finance-preview-line finance-preview-record"><span>' +
              readOnlyFinanceAmount(row.amount, true) +
              '</span><div class="actions">' +
              readOnlyOriginalButton(row.kind, row.id, purchase ? "进货单 " + orderNumber(purchase) : undefined) +
              (payable ? '<button type="button" data-record-payable="' + e(row.id) + '">登记付款</button>' : "") +
              (purchase && d.payments.some((p) => p.purchase_id === row.id)
                ? '<button type="button" class="secondary" data-payable-history="' + e(row.id) + '">付款记录</button>'
                : "") +
              "</div></div>"
            );
          })
          .join("") +
        "</div></details>",
    )
    .join(""); // 付款只允许明确供应商、原单和已确认待付金额。
}

function readOnlyCashRows(rows, group = "cash-confirmed") {
  if (!rows.length) return '<p class="meta">没有符合条件的已知日期记录。</p>'; // 空结果不代表旧账日期已全部核清。
  const fields = [
      ["date", "日期"],
      ["party", "类型与对象"],
      ["value", "金额"],
    ],
    header = fields.map(([key, label]) => businessListHead(group, key, label)).join("") + '<th scope="col">原单</th>'; // 操作列不排序。
  const ordered = businessListSorted(group, rows, {
    date: (row) => row.occurred_on,
    party: (row) => row.kind + " " + row.party,
    value: (row) => row.value,
  }); // 金额按原始分值排序。
  return (
    '<div class="finance-preview-flow-table"><div class="scroll record-list finance-adaptive-list finance-flow-adaptive"><table role="table"><thead role="rowgroup"><tr role="row">' +
    header +
    '</tr></thead><tbody role="rowgroup">' +
    ordered
      .map((row) => {
        const doc = row.return_id
          ? ["return", row.return_id]
          : row.purchase_id
            ? ["purchase", row.purchase_id]
            : ["sale", row.saleId]; // 退款优先链接对应退货单。
        return financeAdaptiveRow(
          fields,
          [
            e(isCashDate(row.occurred_on) ? row.occurred_on : "日期待核"),
            e(row.kind) + " · " + e(row.party),
            readOnlyFinanceAmount(row.value, row.kind === "退款"),
            readOnlyOriginalButton(...doc),
          ],
          (i) => i === 2,
        ); // 不用录入日期补造实际日期。
      })
      .join("") +
    "</tbody></table></div></div>"
  ); // 单笔保持一行，只有表格区域允许横向滚动。
}

function readOnlyFinanceContent(view, book, state, today) {
  if (["receivables", "payables", "refunds"].includes(state.tab)) {
    return (
      '<div class="finance-preview-title"><h2>' +
      e(readOnlyFinanceTabs[state.tab]) +
      "</h2><small>" +
      (state.tab === "receivables" ? "按未收金额统计，不区分是否发货" : "只看尚未结清的单") +
      '</small></div><input class="finance-preview-search" id="financePreviewSearch" type="search" placeholder="搜姓名或单号" value="' +
      e(state.search ?? "") +
      '"><div id="financePreviewResults">' +
      (state.tab === "receivables"
        ? customerReceiptList(view, book, state.search ?? "")
        : readOnlyPartyRows(view[state.tab], state.search ?? "")) +
      "</div>"
    ); // 恢复原型的明细标题和搜索。
  }
  if (state.tab === "monthly") return renderMonthlyStatement(book, today, view.unconfirmed); // 当前月对到今天，不等待月底。
  if (state.tab === "unconfirmed") {
    if (!view.unconfirmed.length) return '<p class="meta">目前没有发现两边口径不一致的退款。</p>'; // 无冲突时说明理由，不显示零值重复占位。
    return (
      '<p class="meta">下列退款两边金额不一致，不计入已确认余额。</p>' +
      view.unconfirmed
        .map(
          (row) =>
            '<div class="panel"><p>' +
            e(row.party) +
            "</p><p>退货页待退 " +
            readOnlyFinanceAmount(row.statedRefund, true) +
            " · 财务计算待退 " +
            readOnlyFinanceAmount(row.calculatedRefund, true) +
            "</p>" +
            readOnlyOriginalButton("sale", row.saleId) +
            row.returnIds.map((id) => readOnlyOriginalButton("return", id)).join("") +
            "</div>",
        )
        .join("")
    ); // 展示两个口径，不猜应按哪个结清。
  }
  if (state.tab === "customers") return renderCustomerStatement(book, today);
  const { from, to, html: dates } = financeDateControls(state, today);
  if (state.tab === "profit") {
    const period = financePeriod(book, from, to); // 毛利继续按发货与退货发生口径，不拿现金净流入代替。
    return (
      dates +
      '<p class="meta">只算已发货及已收货退货，不含房租、人工等费用。</p>' +
      readOnlyProfitTotals(period) +
      estimatedCostNote(d, period) +
      readOnlyProfitRows(d, period)
    ); // 合计在前，不用翻完明细才看到。
  }
  const cash = cashDateBuckets(book.flows, from, to); // 只用已确认实际发生日分期。
  const { received, paid, refund: refunded, net } = financeCashTotals(cash.inPeriod); // 两版共用整数分汇总。
  const totals =
    '<div class="finance-grid">' +
    readOnlyFinanceTile("实际收款", received) +
    readOnlyFinanceTile("实际付款", paid) +
    readOnlyFinanceTile("实际退款", refunded, true) +
    readOnlyFinanceTile("现金净流入", net, net < 0) +
    "</div>"; // 金额卡片只反映已知日期记录。
  const legacy = cash.dateUnconfirmed.length
    ? '<details class="panel" data-cash-unconfirmed><summary>日期待核 ' +
      cash.dateUnconfirmed.length +
      " 笔（不计入上述金额）</summary>" +
      readOnlyCashRows(cash.dateUnconfirmed, "cash-unconfirmed") +
      "</details>"
    : ""; // 未核日期完整保留，不能“消失”。
  const scopeNote = cash.dateUnconfirmed.length
    ? '<p class="meta" role="note">这里仅汇总实际收付日期已确认的流水。还有 ' +
      cash.dateUnconfirmed.length +
      " 笔日期待核；显示 0 不代表这段时间没有收付款。</p>"
    : ""; // 待核日期可能影响本期，不把确认小计误当完整金额。
  const filters =
    '<div class="actions">' +
    [
      ["all", "全部"],
      ["收款", "收款"],
      ["付款", "付款"],
      ["退款", "退款"],
    ]
      .map(
        ([key, label]) =>
          '<button type="button" data-ro-filter="' +
          e(key) +
          '" aria-pressed="' +
          ((state.flowKind ?? "all") === key) +
          '">' +
          e(label) +
          "</button>",
      )
      .join("") +
    "</div>"; // 恢复原型的流水类型筛选。
  const visible = cash.inPeriod.filter(
    (row) => !state.flowKind || state.flowKind === "all" || row.kind === state.flowKind,
  ); // 筛选只影响流水列表，不重写三项合计。
  return (
    '<div class="finance-preview-title"><h2>收付流水</h2><small>只看实际发生的款项</small></div>' +
    dates +
    scopeNote +
    totals +
    filters +
    readOnlyCashRows(visible) +
    legacy
  ); // 先说明统计口径，再分别列已确认和待核流水。
}

function readOnlyProfitLink(kind, doc, label) {
  if (!doc?.id) return ""; // 缺少关联时不提供指向其他单据的链接。
  const target = "#receipt-" + kind + "-" + encodeURIComponent(doc.id); // 提供可聚焦的链接，点击时交给现有原单预览。
  return (
    '<a href="' + e(target) + '" data-ro-doc="' + e(kind) + '" data-ro-id="' + e(doc.id) + '">' + e(label) + "</a>"
  ); // 数据只进入已转义属性和文本。
}

function compareReadOnlyProfitValues(a, b, direction) {
  if (a == null || a === "") return b == null || b === "" ? 0 : 1; // 无记录的成本不当成零。
  if (b == null || b === "") return -1; // 升降序都把未知排到最后。
  const comparison =
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "zh-CN", { numeric: true }); // 金额直接用数值比较。
  return direction === "descending" ? -comparison : comparison; // 只反转实际存在的值。
}

// 日期选择：今天、昨天等快捷日期，前一天、后一天，自选起止。返回选中的日期和画面。
function financeDateControls(state, today) {
  const ranges = financeQuickRanges(today),
    preset = ranges.find((x) => x.key === state.when) || ranges[0]; // 快捷日期每次按当天重算，过了零点不会停在昨天。
  const from = isCashDate(state.from) ? state.from : preset.from; // 手选的日期优先。
  const to = isCashDate(state.to) ? state.to : preset.to;
  const custom = isCashDate(state.from) || isCashDate(state.to);
  const chosen = custom ? ranges.find((y) => y.from === from && y.to === to) : preset,
    picking = state.pick || !chosen; // 点了「自选」，或选的不是快捷日期，才显示起止日期
  const quick =
    '<div class="finance-date-quick">' +
    ranges
      .map(
        (x) =>
          '<button type="button" data-ro-when="' +
          x.key +
          '" aria-pressed="' +
          (!state.pick && x === chosen) +
          '">' +
          x.label +
          "</button>",
      )
      .join("") +
    '<button type="button" data-ro-when="pick" aria-pressed="' +
    picking +
    '">自选</button></div>';
  // 看某一天时可以一天一天翻；看一段日期时只写起止
  const range = '<b data-ro-range translate="no">' + e(from === to ? to : from + " ~ " + to) + "</b>",
    turn =
      from === to
        ? '<div class="row finance-date-turn"><button type="button" class="secondary" data-ro-day="' +
          financeShiftDay(to, -1) +
          '">‹ 前一天</button>' +
          range +
          '<button type="button" class="secondary" data-ro-day="' +
          financeShiftDay(to, 1) +
          '"' +
          (to >= today ? " disabled" : "") +
          ">后一天 ›</button></div>"
        : picking
          ? ""
          : '<p class="meta finance-date-turn">' + range + "</p>";
  const inputs = picking
    ? '<div class="finance-preview-dates"><label>开始日期<input type="date" id="financePreviewFrom" max="' +
      e(today) +
      '" value="' +
      e(from) +
      '"></label><label>结束日期<input type="date" id="financePreviewTo" max="' +
      e(today) +
      '" value="' +
      e(to) +
      '"></label></div>'
    : "";
  return { from, to, html: '<div class="finance-dates">' + quick + inputs + turn + "</div>" };
}

function financeShiftDay(day, days) {
  return new Date(Date.parse(day + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
}

// 收付流水和毛利共用的快捷日期，都按北京时间的日期算。
function financeQuickRanges(today) {
  const at = (days) => financeShiftDay(today, days),
    monthStart = today.slice(0, 7) + "-01",
    lastMonthEnd = at(-Number(today.slice(8)));
  return [
    { key: "today", label: "今天", from: today, to: today },
    { key: "yesterday", label: "昨天", from: at(-1), to: at(-1) },
    { key: "before", label: "前天", from: at(-2), to: at(-2) },
    { key: "month", label: "本月", from: monthStart, to: today },
    { key: "lastMonth", label: "上月", from: lastMonthEnd.slice(0, 7) + "-01", to: lastMonthEnd },
  ];
}

function readOnlyProfitTotals(period) {
  // 销售额和成本都已扣掉退货，两者相减正好是毛利。
  const revenue = addCents(
      sumFinanceCents(period.shipped, (x) => x.revenue),
      -sumFinanceCents(period.ret, (x) => x.credit),
    ),
    cost = addCents(
      sumFinanceCents(period.shipped, (x) => x.cost),
      -sumFinanceCents(period.ret, (x) => x.cost),
    );
  return (
    '<div class="finance-grid" data-profit-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    readOnlyFinanceTile("毛利合计", period.grossProfit, period.grossProfit < 0) +
    readOnlyFinanceTile("销售额", revenue, revenue < 0) +
    readOnlyFinanceTile("总成本", cost) +
    "</div>" +
    (period.returnKept
      ? readOnlyFinanceTile("退货差额", period.returnKept) +
        '<p class="meta">客户退了鞋、但商量好没退的钱。算店里收入，不算进毛利。</p>'
      : "")
  );
}

function readOnlyProfitRows(data, period) {
  const number = (doc) => doc?.doc_no || doc?.id || ""; // 沿用原单编号。
  const item = (row) => [row.sku, row.color, row.size].filter(Boolean).join(" / "); // 合并规格，金额不合并。
  const moneyCell = (value, attention = false) => (value == null ? "未记录" : readOnlyFinanceAmount(value, attention)); // 金额以分传入。
  const columns = [
    ["date", "日期", false, (r) => r.date, (r) => e(fdate(r.date))],
    [
      "doc",
      "单据",
      false,
      (r) => number(r.returned ? r.returnDoc : r.sale),
      (r) =>
        e(r.returned ? "退货 " : "发货 ") +
        (readOnlyProfitLink(
          r.returned ? "return" : "sale",
          r.returned ? r.returnDoc : r.sale,
          number(r.returned ? r.returnDoc : r.sale),
        ) || "原单待核"),
    ],
    ["sku", "型号 / 颜色 / 尺码", false, item, (r) => e(item(r) || "—")],
    ["qty", "双数", true, (r) => r.qty, (r) => e(r.qty ?? "—")],
    [
      "price",
      "每双售价",
      true,
      (r) => (r.priceEach == null ? null : cents(r.priceEach)),
      (r) => moneyCell(r.priceEach == null ? null : cents(r.priceEach)),
    ],
    [
      "unitCost",
      "每双成本",
      true,
      (r) => (r.costEach == null ? null : cents(r.costEach)),
      (r) => moneyCell(r.costEach == null ? null : cents(r.costEach)),
    ],
    ["revenue", "销售额", true, (r) => r.revenue, (r) => moneyCell(r.revenue)],
    ["cost", "总成本", true, (r) => r.cost, (r) => moneyCell(r.cost)],
    ["margin", "毛利", true, (r) => r.margin, (r) => "<strong>" + moneyCell(r.margin, r.margin < 0) + "</strong>"],
    [
      "original",
      "关联原单",
      false,
      null,
      (r) =>
        [
          readOnlyProfitLink("purchase", r.purchase, "进货") || "进货待核",
          readOnlyProfitLink("shipment", r.shipment, "发货"),
          r.returned ? readOnlyProfitLink("sale", r.sale, "原销售") : "",
        ]
          .filter(Boolean)
          .join("　"),
    ],
  ]; // 同一列定义生成标题和数据，避免上下列错位；链接列不是金额或维度。
  const sortColumn = columns.find(([key]) => key === readOnlyProfitSort.key) || columns[0]; // 遇到无效列回退日期。
  const sorted = financeProfitTrace(data, period).sort((a, b) =>
    compareReadOnlyProfitValues(sortColumn[3](a), sortColumn[3](b), readOnlyProfitSort.direction),
  ); // 只排序当前日期筛选后的明细。
  const head = columns
    .map(([key, label, numeric, value]) => {
      const active = key === readOnlyProfitSort.key,
        direction = readOnlyProfitSort.direction; // 仅当前排序列显示上下箭头。
      return (
        '<th scope="col"' +
        (active ? ' aria-sort="' + e(direction) + '"' : "") +
        (numeric ? ' class="profit-number"' : "") +
        ">" +
        (value
          ? '<button type="button" data-profit-sort="' +
            key +
            '">' +
            e(label) +
            (active ? '<span aria-hidden="true">' + (direction === "ascending" ? " ↑" : " ↓") + "</span>" : "") +
            "</button>"
          : e(label)) +
        "</th>"
      ); // 点击表头本身，无须另开排序菜单。
    })
    .join(""); // 所有表头与各行逐列对齐。
  const rows = sorted
    .map((row) =>
      financeAdaptiveRow(
        columns,
        columns.map(([, , , , render]) => render(row)),
        (i) => columns[i][2],
      ),
    )
    .join(""); // 与表头复用同一个列序。
  const list = rows
    ? '<p class="meta finance-sort-desktop-hint">点列标题排序</p><div class="finance-profit-scroll finance-adaptive-list finance-profit-adaptive" role="region" aria-label="毛利明细" tabindex="0"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">' +
      head +
      '</tr></thead><tbody role="rowgroup">' +
      rows +
      "</tbody></table></div>"
    : '<p class="finance-preview-empty">这段时间没有已发货或已收货退货的记录。</p>'; // 一个表格、一个滚动区，标题和数据一起移动。
  return "<h2>毛利明细</h2>" + list;
}

function renderTestFinanceReadOnly() {
  const book = financeBook(d); // 在当前测试账套上实时读，不构造第二份假余额。
  const view = readFinanceBalances(d, book, returnRefundInfo); // 两种退款口径不一致则单列。
  const today = fdate(new Date()); // 与现有报表使用同一业务时区。
  const cards = [
    ["receivables", "位客户"],
    ["payables", "家供货商"],
    ["refunds", "笔退款"],
  ]
    .map(([key, unit]) => {
      const groups = view[key]; // 三张卡同用已确认余额，不写固定样例金额。
      const total = groups.reduce((sum, item) => addCents(sum, item.amount), 0); // 合计仍用整数分。
      const count = key === "refunds" ? groups.reduce((sum, item) => sum + item.orders.length, 0) : groups.length; // 退款显示笔数，另外两张显示单位数。
      return (
        '<button type="button" class="finance-preview-tile" data-ro-tab="' +
        key +
        '" aria-pressed="' +
        (readOnlyFinanceState.tab === key) +
        '">' +
        e(readOnlyFinanceTabs[key]) +
        "<strong>" +
        readOnlyFinanceAmount(total, true) +
        "</strong><span>" +
        count +
        " " +
        e(unit) +
        "</span></button>"
      ); // 选中卡片只展开对应明细。
    })
    .join("");
  const tabs = [
    ["flows", "收付流水"],
    ["profit", "毛利"],
    ["customers", "客户对账"],
    ["monthly", "按月对账"],
  ]
    .map(
      ([key, label]) =>
        '<button type="button" data-ro-tab="' +
        key +
        '" aria-pressed="' +
        (readOnlyFinanceState.tab === key) +
        '">' +
        e(label) +
        "</button>",
    )
    .join(""); // 和已确认原型一致，不必横向滑。
  const pending = view.unconfirmed.length
    ? '<div class="finance-preview-note"><button type="button" class="secondary" data-ro-tab="unconfirmed">退款待核（' +
      view.unconfirmed.length +
      "）</button></div>"
    : ""; // 仅有分歧时提醒，不挤掉主入口。
  // 看单个客户时不显示全店金额，方便直接给客户看。
  const oneCustomer = readOnlyFinanceState.tab === "customers" && customerStatementUI.id;
  root.innerHTML =
    compactMainTitle("财务对账") +
    (oneCustomer
      ? '<section class="finance-reference">'
      : '<section class="finance-reference">' +
        (readOnlyFinanceState.tab === "customers"
          ? "" // 客户对账自己有合计，不再占一排
          : '<p class="finance-preview-note">金额单位：元。登记收款只记实际到账。</p><div class="finance-preview-tiles">' +
            cards +
            "</div>") +
        '<div role="navigation" class="finance-preview-tabs" style="grid-template-columns:repeat(4,minmax(0,1fr))" aria-label="对账功能">' +
        tabs +
        "</div>" +
        pending) +
    readOnlyFinanceContent(view, book, readOnlyFinanceState, today) +
    "</section>"; // 页面采用已确认的三卡片结构。
  root.querySelectorAll("[data-ro-tab]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.tab = button.dataset.roTab;
        readOnlyFinanceState.search = "";
        customerStatementUI.id = "";
        renderTestFinanceReadOnly();
      }),
  ); // 切换栏目时重置旧搜索。
  root.querySelectorAll("[data-ro-when]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.pick = button.dataset.roWhen === "pick"; // 自选先沿用现在的日期
        if (!readOnlyFinanceState.pick) {
          readOnlyFinanceState.when = button.dataset.roWhen;
          readOnlyFinanceState.from = "";
          readOnlyFinanceState.to = "";
        }
        renderTestFinanceReadOnly();
      }),
  ); // 当天及本月快捷重置范围。
  root.querySelectorAll("[data-ro-day]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.from = readOnlyFinanceState.to = button.dataset.roDay;
        renderTestFinanceReadOnly();
      }),
  );
  root.querySelectorAll("[data-ro-filter]").forEach(
    (button) =>
      (button.onclick = () => {
        readOnlyFinanceState.flowKind = button.dataset.roFilter;
        renderTestFinanceReadOnly();
      }),
  ); // 类型筛选只重绘。
  for (const [id, key] of [
    ["financePreviewFrom", "from"],
    ["financePreviewTo", "to"],
  ]) {
    const input = document.getElementById(id); // 只在流水栏目挂载日期监听。
    if (input)
      input.onchange = () => {
        if (!isCashDate(input.value)) return;
        readOnlyFinanceState[key] = input.value;
        const other = key === "from" ? "to" : "from";
        const shown = document.getElementById(other === "from" ? "financePreviewFrom" : "financePreviewTo")?.value;
        if (shown && (key === "from" ? input.value > shown : input.value < shown))
          readOnlyFinanceState[other] = input.value;
        renderTestFinanceReadOnly();
      }; // 录入反向区间时把另一端调到同一天。
  }
  const search = document.getElementById("financePreviewSearch"); // 交易对象只读搜索。
  if (search && readOnlyFinanceState.tab !== "receivables")
    search.oninput = () => {
      readOnlyFinanceState.search = search.value;
      document.getElementById("financePreviewResults").innerHTML = readOnlyPartyRows(
        view[readOnlyFinanceState.tab],
        search.value,
      );
      wireReadOnlyOriginals();
    }; // 其它往来明细仍按既有规则搜索。
  wireCustomerReceiptList(view, book); // 客户一览自己处理排序、筛选和收款入口。
  root.querySelectorAll("[data-profit-sort]").forEach(
    (control) =>
      (control.onclick = () => {
        const key = control.dataset.profitSort,
          scroller = root.querySelector(".finance-profit-scroll"); // 记录当前看的列和横向位置。
        const left = scroller?.scrollLeft || 0; // 不因重绘丢掉右侧的排序列。
        readOnlyProfitSort.direction =
          readOnlyProfitSort.key === key && readOnlyProfitSort.direction === "ascending" ? "descending" : "ascending"; // 同一列每点击一次切换方向。
        readOnlyProfitSort.key = key; // 只调整明细显示顺序。
        renderTestFinanceReadOnly(); // 用当前数据和日期重绘。
        const next = root.querySelector(".finance-profit-scroll"); // 原节点随重绘替换。
        if (next) next.scrollLeft = left; // 还原横向滚动，不把用户拉回第一列。
      }),
  ); // 原单仍走既有处理，不加入排序。
  wireBusinessListSort(root, "cash-confirmed", renderTestFinanceReadOnly); // 正常流水排序不影响待核表。
  wireBusinessListSort(root, "cash-unconfirmed", () => {
    renderTestFinanceReadOnly();
    const list = root.querySelector("[data-cash-unconfirmed]");
    if (list) list.open = true;
  }); // 保持待核明细展开。
  wireMonthlyStatement(book, today);
  wireCustomerStatement(book, today);
  mountFinanceAdaptiveSort(root); // 月份、往来类别及明细入口。
  wireReadOnlyOriginals(); // 初次生成后同样连接已有原单。
}

function wireReadOnlyOriginals() {
  root.querySelectorAll("[data-ro-doc]").forEach(
    (control) =>
      (control.onclick = (event) => {
        event?.preventDefault();
        try {
          showBusinessReceipt(control.dataset.roDoc, control.dataset.roId);
        } catch {
          appAlert("这张原单无法打开，请到业务记录核对。");
        }
      }),
  ); // 用已存在的盖章原单处理程序。
  root
    .querySelectorAll("[data-record-payable]")
    .forEach((control) => (control.onclick = () => openSupplierPayment(control.dataset.recordPayable)));
  root
    .querySelectorAll("[data-payable-history]")
    .forEach((control) => (control.onclick = () => showSupplierPaymentHistory(control.dataset.payableHistory)));
}

function financePage() {
  if (!["demo", "cloud", "preview"].includes(mode) || !d) return; // 只有已进入账套的店主查看；库房和登录页不显示财务。
  renderTestFinanceReadOnly(); // 旧链接的查询参数不再决定显示哪个版本。
}
