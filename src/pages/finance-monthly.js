"use strict";

function readCurrentMonthlyStatement(book, today) {
  return buildMonthlyStatement(d, book, monthlyStatementUI.month || today.slice(0, 7), today, {
    day: fdate,
    isDate: isCashDate,
    add: addCents,
  }); // 与现金流水共用实际日期校验。
}

function monthlyOriginal(event) {
  return ["sale", "purchase", "return"].includes(event.kind) ? readOnlyOriginalButton(event.kind, event.id) : ""; // 无法确认原单时不造链接。
}

function renderMonthlyStatement(book, today, unconfirmed = []) {
  const month = monthlyStatementUI.month || today.slice(0, 7),
    model = readCurrentMonthlyStatement(book, today); // 本月默认截至今天。
  const isCustomer = monthlyStatementUI.side === "customer",
    side = model.sides[monthlyStatementUI.side],
    group = "monthly-" + monthlyStatementUI.side; // 两类往来不相抵。
  const { range } = model,
    ending = range.isCurrent ? "截至今天" : "月末余额";
  const fields = isCustomer
    ? [
        ["party", "客户"],
        ["opening", "月初余额"],
        ["newOrders", "本期销售"],
        ["credits", "退货／取消"],
        ["paid", "实际收款"],
        ["refunds", "实际退款"],
        ["closing", ending],
      ]
    : [
        ["party", "供货商"],
        ["opening", "月初待付"],
        ["newOrders", "本期进货"],
        ["paid", "实际付款"],
        ["closing", range.isCurrent ? "截至今天" : "月末待付"],
      ];
  const relevant = model.unknown.filter((row) => !row.side || row.side === monthlyStatementUI.side); // 未归属单据在两边提醒，不计入任何一边的金额。
  const sortKeys = Object.fromEntries(fields.map(([key]) => [key, (row) => row[key]]));
  const rows = businessListSorted(group, side.rows, sortKeys)
    .map((row) =>
      financeAdaptiveRow(
        fields,
        [
          ...fields.map(([key]) =>
            key === "party" ? e(row.party) : readOnlyFinanceAmount(row[key], key === "closing" && row[key] !== 0),
          ),
          '<button type="button" class="secondary" data-monthly-party="' + e(row.id) + '">明细</button>',
        ],
        (i) => i > 0 && i < fields.length,
      ),
    )
    .join(""); // 保留原排序与逐笔明细。
  // 合计放最上面，不用翻完名单才看到；余额排第一个。
  const totals =
    '<div class="finance-grid" data-monthly-totals style="grid-template-columns:repeat(auto-fit,minmax(min(100%,max(' +
    (isCustomer ? 26 : 40) + // 平时一排三个或两个，金额长了自动少排一个，不让数字撑出卡片
    "%,calc(" +
    Math.max(...fields.filter(([key]) => key !== "party").map(([key]) => readOnlyFinanceAmount(side[key]).length)) +
    '*11.5px*var(--bailing-ui-scale,1) + 22px))),1fr))">' +
    readOnlyFinanceTile(isCustomer ? "客户余额合计" : "待付合计", side.closing, side.closing !== 0) +
    fields
      .filter(([key]) => key !== "party" && key !== "closing")
      .map(([key, label]) => readOnlyFinanceTile(label, side[key]))
      .join("") +
    "</div>";
  const refundWarning =
    isCustomer && unconfirmed.length
      ? '<p class="meta">有退款金额口径待核。此表仍按退货原单和实际退款记录计算。 <button type="button" class="secondary" data-ro-tab="unconfirmed">查看待核</button></p>'
      : ""; // 不把此表当成退款规则已经确认。
  const warning = relevant.length
    ? '<details class="panel" id="monthlyNeedsReview"><summary>有 ' +
      relevant.length +
      " 笔资料待核，未计入上述余额</summary>" +
      financeTable(
        ["对象", "事项", "金额", "原单"],
        relevant.map(
          (row) =>
            "<tr><td>" +
            e(row.party) +
            "</td><td>" +
            e(row.label) +
            " · 日期、归属或原额待核</td><td>" +
            readOnlyFinanceAmount(row.amount, true) +
            "</td><td>" +
            monthlyOriginal(row) +
            "</td></tr>",
        ),
      ) +
      "</details>"
    : ""; // 未知日期保留可查，不能显示为已结账。
  return (
    '<div class="finance-preview-title"><h2>按月对账</h2></div><label>对账月份<input id="monthlyStatementMonth" type="month" value="' +
    e(month) +
    '" max="' +
    e(today.slice(0, 7)) +
    '"></label>' +
    '<p class="meta" id="monthlyStatementRange">' +
    e(range.from + " 至 " + range.to) +
    (range.isCurrent ? "（截至今天）" : "（截至月底）") +
    "</p>" +
    '<div class="actions">' +
    [
      ["customer", "客户往来"],
      ["supplier", "供货商往来"],
    ]
      .map(
        ([key, label]) =>
          '<button type="button" class="secondary" data-monthly-side="' +
          key +
          '" aria-pressed="' +
          (monthlyStatementUI.side === key) +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>" +
    totals +
    '<p class="meta">' +
    (isCustomer
      ? "余额为净额：正数待收，负数为预收或待退，与顶部按单统计的客户欠款不同。"
      : "待付按进货和实际付款统计，不代表已安排付款。") +
    " 按已知日期计算，不自动锁定。</p>" +
    monthLockPanel(month, range.isCurrent) +
    '<div class="finance-profit-scroll finance-adaptive-list finance-monthly-adaptive" role="region" aria-label="月度对账一览" tabindex="0" data-monthly-layout="' +
    e(monthlyStatementUI.side) +
    '"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">' +
    fields.map(([key, label]) => businessListHead(group, key, label)).join("") +
    '<th scope="col">原单</th></tr></thead><tbody role="rowgroup">' +
    rows +
    "</tbody></table></div>" +
    (rows ? "" : '<p class="meta">所选范围内没有已知往来或结转余额。</p>') +
    warning +
    refundWarning
  ); // 仅在实际无已知数据时显示空状态。
}

function wireMonthlyStatement(book, today) {
  if (readOnlyFinanceState.tab !== "monthly") return; // 只为该栏目绑定事件。
  wireMonthLock();
  const month = document.getElementById("monthlyStatementMonth");
  month.onchange = () => {
    try {
      monthlyStatementBounds(month.value, today, isCashDate);
      monthlyStatementUI.month = month.value;
      renderTestFinanceReadOnly();
    } catch (err) {
      month.value = monthlyStatementUI.month || today.slice(0, 7);
      appAlert(err.message);
    } // 不允许空月份或未来月份。
  };
  root.querySelectorAll("[data-monthly-side]").forEach(
    (button) =>
      (button.onclick = () => {
        monthlyStatementUI.side = button.dataset.monthlySide;
        renderTestFinanceReadOnly();
      }),
  ); // 客户和供货商分别看。
  wireBusinessListSort(root, "monthly-" + monthlyStatementUI.side, () => {
    const left = root.querySelector(".finance-profit-scroll")?.scrollLeft || 0;
    renderTestFinanceReadOnly();
    const next = root.querySelector(".finance-profit-scroll");
    if (next) next.scrollLeft = left; // 手机排序保留所看的列。
  });
  root.querySelectorAll("[data-monthly-party]").forEach(
    (button) =>
      (button.onclick = () => {
        const model = readCurrentMonthlyStatement(book, today),
          row = model.sides[monthlyStatementUI.side].rows.find((x) => x.id === button.dataset.monthlyParty);
        if (!row) return;
        const events = row.events.map(
          (event) =>
            "<tr><td>" +
            e(event.date) +
            "</td><td>" +
            e(event.label) +
            "</td><td>" +
            readOnlyFinanceAmount(event.movement, event.movement < 0) +
            "</td><td>" +
            monthlyOriginal(event) +
            "</td></tr>",
        ); // 原单、冲减、实收当然按本期实际日期。
        dlg.innerHTML =
          '<div class="row" data-view-only><h2>' +
          e(row.party) +
          " · 对账明细</h2>" +
          btn("关闭", "close") +
          '</div><p class="meta">' +
          e(model.range.from + " 至 " + model.range.to) +
          "</p><p>月初余额 " +
          readOnlyFinanceAmount(row.opening) +
          " · 截至余额 " +
          readOnlyFinanceAmount(row.closing) +
          "</p>" +
          (events.length
            ? '<div class="finance-reference finance-preview-flow-table">' +
              financeTable(["日期", "事项", "余额变动", "原单"], events) +
              "</div>"
            : '<p class="meta">这段时间没有发生额，余额来自月初结转。</p>'); // 月初结转无本期发生时也可查。
        dlg.querySelectorAll("[data-ro-doc]").forEach(
          (control) =>
            (control.onclick = () => {
              try {
                showBusinessReceipt(control.dataset.roDoc, control.dataset.roId);
              } catch (err) {
                appAlert("这张原单无法打开，请到业务记录核对。");
              }
            }),
        ); // 沿用现有原单格式。
        if (!dlg.open) dlg.showModal();
      }),
  );
}
