"use strict";
// pages/finance-customers
// 对账 → 客户对账。列表：某一天每位客户的销售、退货、收款、新增欠款；点客户名看详情。
const customerStatementUI = { id: "", day: "", search: "", searching: false, history: 7 };

// 金额/双数：600/10。整数不写小数。
function statementMoney(fen) {
  return (fen < 0 ? "-" : "") + (Math.abs(fen) / 100).toFixed(fen % 100 ? 2 : 0);
}
function statementPair(fen, qty) {
  return statementMoney(fen) + "/<wbr>" + qty;
}
function statementNet(x) {
  return [addCents(addCents(x.sales, -x.returned), -x.voided), x.bought - x.back - x.cancelled];
}
function statementAdded(x) {
  return addCents(x.closing, -x.opening);
}
// 欠款增加或还有欠款才标红
function statementDebtTone(fen) {
  return fen > 0 ? "is-debt" : "";
}
function statementDayTitle(day) {
  return day.slice(0, 4) + "年" + Number(day.slice(5, 7)) + "月" + Number(day.slice(8)) + "日";
}
function customerDebtLabel(amount) {
  return amount < 0 ? "应退客户" : "累计欠款";
}

function customerStatementDay(today) {
  const day = customerStatementUI.day;
  return isCashDate(day) && day < today ? day : today;
}

function customerDateBar(day, today) {
  return (
    '<div class="statement-date"><button type="button" class="secondary" data-cs-day="' +
    financeShiftDay(day, -1) +
    '" aria-label="前一天">‹</button><label><b data-cs-title>' +
    statementDayTitle(day) +
    '</b> <span aria-hidden="true">▾</span><input type="date" id="customerStatementDate" aria-label="选择日期" max="' +
    today +
    '" value="' +
    day +
    '"></label><button type="button" class="secondary" data-cs-day="' +
    financeShiftDay(day, 1) +
    '" aria-label="后一天"' +
    (day >= today ? " disabled" : "") +
    ">›</button></div>"
  );
}

function renderCustomerStatement(book, today) {
  const day = customerStatementDay(today);
  if (customerStatementUI.id) return customerStatementDetail(book, day, today);
  return (
    '<div class="row"><h2>客户对账</h2><button type="button" class="secondary" data-cs-search aria-expanded="' +
    customerStatementUI.searching +
    '">搜索</button></div>' +
    '<input class="finance-preview-search" id="customerStatementSearch" type="search" placeholder="搜客户名" value="' +
    e(customerStatementUI.search) +
    '"' +
    (customerStatementUI.searching ? "" : " hidden") +
    ">" +
    customerDateBar(day, today) +
    '<div id="customerStatementList">' +
    customerStatementList(book, day) +
    "</div>"
  );
}

function customerNameButton(x) {
  return (
    '<button type="button" class="statement-name" data-customer-statement="' +
    e(x.id) +
    '"><span translate="no">' +
    e(x.party) +
    "</span> ›</button>"
  );
}

function customerStatementList(book, day) {
  const { customers, unknown } = buildCustomerStatement(d, book, { from: day, to: day }),
    key = customerStatementUI.search.trim().toLowerCase(),
    found = customers.filter((x) => x.party.toLowerCase().includes(key)),
    rows = found.filter((x) => x.active).sort((a, b) => b.sales - a.sales || a.party.localeCompare(b.party, "zh-CN")),
    idle = found.filter((x) => !x.active).sort((a, b) => b.closing - a.closing),
    total = {
      opening: 0,
      sales: 0,
      bought: 0,
      returned: 0,
      back: 0,
      voided: 0,
      cancelled: 0,
      paid: 0,
      refunds: 0,
      closing: 0,
    };
  for (const x of rows) for (const k of Object.keys(total)) total[k] = addCents(total[k], x[k]);
  const box = (label, value, tone = "") =>
    "<div><span>" + label + '</span><strong class="' + tone + '">' + value + "</strong></div>";
  return (
    '<div class="statement-totals" data-customer-totals>' +
    box("销售", statementPair(total.sales, total.bought)) +
    box("退货", statementPair(total.returned, total.back), "is-return") +
    box("净销售", statementPair(...statementNet(total))) +
    box("收款", statementMoney(total.paid), "is-paid") +
    box("退款", statementMoney(total.refunds)) +
    box("新增欠款", statementMoney(statementAdded(total)), statementDebtTone(statementAdded(total))) +
    "</div>" +
    (total.voided || total.cancelled
      ? '<p class="meta">净销售已扣除取消订单 ' + statementPair(total.voided, total.cancelled) + "</p>"
      : "") +
    (rows.length
      ? '<table class="statement-table" data-statement-customers><thead><tr><th>客户</th><th>销售</th><th>退货</th><th>收款</th><th>新增欠款</th></tr></thead><tbody>' +
        rows
          .map(
            (x) =>
              "<tr><td>" +
              customerNameButton(x) +
              "</td><td>" +
              statementPair(x.sales, x.bought) +
              '</td><td class="is-return">' +
              statementPair(x.returned, x.back) +
              '</td><td class="is-paid">' +
              statementMoney(x.paid) +
              '</td><td class="' +
              statementDebtTone(statementAdded(x)) +
              '">' +
              statementMoney(statementAdded(x)) +
              "</td></tr>",
          )
          .join("") +
        "</tbody><tfoot><tr><th>合计</th><td>" +
        statementPair(total.sales, total.bought) +
        "</td><td>" +
        statementPair(total.returned, total.back) +
        "</td><td>" +
        statementMoney(total.paid) +
        "</td><td>" +
        statementMoney(statementAdded(total)) +
        '</td></tr></tfoot></table><p class="meta">金额/双数 · 共 ' +
        rows.length +
        " 位客户</p>"
      : '<p class="finance-preview-empty">当日无客户往来。</p>') +
    (idle.length
      ? '<details class="finance-preview-party" data-statement-idle' +
        (key || !rows.length ? " open" : "") +
        "><summary>当日无往来、仍有余额的客户（" +
        idle.length +
        '）</summary><table class="statement-table"><tbody>' +
        idle
          .map(
            (x) =>
              "<tr><td>" +
              customerNameButton(x) +
              "</td><td>" +
              customerDebtLabel(x.closing) +
              '</td><td class="is-debt">' +
              statementMoney(Math.abs(x.closing)) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></details>"
      : "") +
    customerStatementNote(unknown)
  );
}

function customerStatementNote(unknown) {
  return (
    '<p class="meta">按开单日期统计，含未发货订单。退货以确认收货为准。</p>' +
    (unknown.length
      ? '<p class="notice" role="note">有 ' + unknown.length + " 笔未登记日期，未计入。可在「按月对账」底部查看。</p>"
      : "")
  );
}

// 某位客户到今天为止的全部往来，和所选那天的小计
function customerStatementData(book, day, today) {
  const { customers, unknown, more } = buildCustomerStatement(
      d,
      book,
      { from: "2000-01-01", to: today },
      customerStatementUI.id,
    ),
    all = customers[0];
  if (!all) return null;
  const before = all.days.filter((x) => x.date < day).at(-1),
    blank = {
      ...all,
      opening: before?.closing ?? all.opening,
      closing: before?.closing ?? all.opening,
      days: [],
      events: [],
    };
  for (const k of ["sales", "bought", "returned", "back", "voided", "cancelled", "paid", "refunds"]) blank[k] = 0;
  return {
    all,
    one: all.days.find((x) => x.date === day) || blank,
    more: more(customerStatementUI.id),
    unknown: unknown.filter((x) => x.party === all.party),
  };
}

function customerStatementSummary(one, isToday) {
  const word = isToday ? "今日" : "当日";
  return [
    [isToday ? "昨日欠款" : "上日欠款", statementMoney(one.opening)],
    [word + "销售", statementPair(one.sales, one.bought)],
    [word + "退货", statementPair(one.returned, one.back), "is-return"],
    ...(one.voided || one.cancelled ? [[word + "取消", statementPair(one.voided, one.cancelled)]] : []),
    ["净销售", statementPair(...statementNet(one))],
    [word + "收款", statementMoney(one.paid), "is-paid"],
    [word + "退款", statementMoney(one.refunds)],
    ["新增欠款", statementMoney(statementAdded(one)), statementDebtTone(statementAdded(one))],
    [word + "结余欠款", statementMoney(one.closing), statementDebtTone(one.closing)],
  ];
}

function statementEventName(x) {
  return (
    { new: "销售", paid: "收款", refund: "退款", kept: "退货差额" }[x.type] ||
    (x.kind === "return" ? "退货" : x.type === "opening" ? "期初欠款" : "取消")
  );
}

function customerStatementDetail(book, day, today) {
  const back = '<button type="button" class="secondary" data-customer-statement="">‹ 全部客户</button>',
    data = customerStatementData(book, day, today);
  if (!data) return back + '<p class="finance-preview-empty">该客户暂无往来。</p>';
  const { all, one, more, unknown } = data,
    write = canWriteReceiptAudit(),
    tone = { 退货: "is-return", 退货差额: "is-return", 收款: "is-paid" },
    history = [...all.days].reverse(),
    shown = history.slice(0, customerStatementUI.history);
  return (
    back +
    '<h2 class="statement-title" translate="no">' +
    e(all.party) +
    "</h2>" +
    customerDateBar(day, today) +
    '<div class="statement-debt" data-statement-head><span>' +
    customerDebtLabel(all.closing) +
    '</span><strong class="' +
    (all.closing > 0 ? "is-debt" : "") +
    '">¥' +
    statementMoney(Math.abs(all.closing)) +
    '</strong></div><dl class="statement-summary" data-statement-summary>' +
    customerStatementSummary(one, day === today)
      .map(
        ([label, value, color = ""]) => "<div><dt>" + label + '</dt><dd class="' + color + '">' + value + "</dd></div>",
      )
      .join("") +
    "</dl><h3>当天交易明细</h3>" +
    (one.events.length
      ? '<table class="statement-table" data-statement-events><thead><tr><th>时间</th><th>类型</th><th>金额/双数</th><th>单据</th></tr></thead><tbody>' +
        one.events
          .map((x) => {
            const name = statementEventName(x),
              qty = x.bought || x.back || x.cancelled,
              money = Math.abs(x.movement),
              refund = x.type === "credit" && x.kind === "return" ? returnRefundInfo(d, x.id) : null;
            return (
              "<tr><td>" +
              (x.time || "—") +
              '</td><td class="' +
              (tone[name] || "") +
              '">' +
              name +
              '</td><td class="' +
              (tone[name] || "") +
              '">' +
              (qty ? statementPair(money, qty) : statementMoney(money)) +
              "</td><td>" +
              readOnlyProfitLink(x.kind, { id: x.id }, "原单 ›") +
              "</td></tr>" +
              (refund?.canRecord
                ? '<tr class="statement-extra"><td colspan="4">待退款 ' +
                  statementMoney(cents(refund.due)) +
                  (write ? " " + btn("登记退款", "refund:" + x.id) : "") +
                  "</td></tr>"
                : "")
            );
          })
          .join("") +
        "</tbody></table>"
      : '<p class="finance-preview-empty">当天无交易。</p>') +
    (more.waiting.length
      ? '<h3>退货待确认收货（未计入）</h3><table class="statement-table" data-statement-waiting><tbody>' +
        more.waiting
          .map(
            (r) =>
              "<tr><td>" +
              r.date.slice(5).replace("-", "/") +
              '</td><td translate="no">' +
              r.goods.map((g) => e(g.name + " " + g.sizes)).join("<br>") +
              "</td><td>" +
              r.qty +
              " 双</td><td>" +
              (write ? btn("确认收到鞋", "approve:" + r.id) : "") +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>"
      : "") +
    '<h3>历史对账</h3><table class="statement-table" data-statement-history><thead><tr><th>日期</th><th>销售</th><th>退货</th><th>收款</th><th>结余欠款</th></tr></thead><tbody>' +
    shown
      .map(
        (x) =>
          "<tr" +
          (x.date === day ? ' aria-current="date"' : "") +
          '><td><button type="button" class="statement-name" data-cs-day="' +
          x.date +
          '">' +
          (x.date.slice(0, 4) === today.slice(0, 4) ? x.date.slice(5) : x.date).replaceAll("-", "/") +
          "</button></td><td>" +
          statementPair(x.sales, x.bought) +
          '</td><td class="is-return">' +
          statementPair(x.returned, x.back) +
          '</td><td class="is-paid">' +
          statementMoney(x.paid) +
          '</td><td class="' +
          statementDebtTone(x.closing) +
          '">' +
          statementMoney(x.closing) +
          "</td></tr>" +
          (x.refunds || x.voided
            ? '<tr class="statement-extra"><td colspan="5">' +
              [
                x.refunds ? "退款 " + statementMoney(x.refunds) : "",
                x.voided ? "取消订单 " + statementPair(x.voided, x.cancelled) : "",
              ]
                .filter(Boolean)
                .join(" · ") +
              "</td></tr>"
            : ""),
      )
      .join("") +
    "</tbody></table>" +
    (history.length > shown.length
      ? '<button type="button" class="secondary" data-statement-more>显示更多</button>'
      : "") +
    customerStatementNote(unknown) +
    '<div class="statement-actions"><button type="button" class="secondary statement-share" data-statement-share>分享对账单</button><button type="button" data-statement-receipt' +
    (write && more.unpaid.length ? "" : " disabled") +
    ">登记收款</button></div>"
  );
}

// 只有一张没结清的单就直接收；有几张时先选是哪一张
function chooseStatementReceipt(unpaid) {
  if (unpaid.length === 1) return openCustomerReceipt(unpaid[0].id);
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>选择收款的销售单</h2>' +
    btn("关闭", "close") +
    '</div><table class="statement-table"><tbody>' +
    unpaid
      .map(
        (o) =>
          "<tr><td>" +
          o.date.slice(5).replace("-", "/") +
          '</td><td translate="no">' +
          e(orderNumber(get(d, "sales", o.id))) +
          "</td><td>未收 " +
          statementMoney(o.left) +
          '</td><td><button type="button" data-pick-receipt="' +
          e(o.id) +
          '">收款</button></td></tr>',
      )
      .join("") +
    "</tbody></table>";
  dlg
    .querySelectorAll("[data-pick-receipt]")
    .forEach((button) => (button.onclick = () => openCustomerReceipt(button.dataset.pickReceipt)));
  if (!dlg.open) dlg.showModal();
}

function wireCustomerStatement(book, today) {
  if (readOnlyFinanceState.tab !== "customers") return;
  const day = customerStatementDay(today),
    go = (change) => {
      Object.assign(customerStatementUI, change);
      renderTestFinanceReadOnly();
    },
    open = () =>
      root.querySelectorAll("[data-customer-statement]").forEach(
        (button) =>
          (button.onclick = () => {
            go({ id: button.dataset.customerStatement, history: 7 });
            scrollTo(0, 0);
          }),
      );
  open();
  root.querySelectorAll("[data-cs-day]").forEach(
    (button) =>
      (button.onclick = () => {
        go({ day: button.dataset.csDay === today ? "" : button.dataset.csDay });
        if (button.closest("table")) scrollTo(0, 0); // 从历史里点某一天，回到上面看
      }),
  );
  const date = document.getElementById("customerStatementDate");
  date &&
    ((date.onclick = () => {
      try {
        date.showPicker?.(); // 电脑上点文字也弹出日历；手机本来就会弹
      } catch {}
    }),
    (date.onchange = () => {
      if (isCashDate(date.value)) go({ day: date.value >= today ? "" : date.value });
    }));
  const more = root.querySelector("[data-statement-more]"),
    receipt = root.querySelector("[data-statement-receipt]"),
    share = root.querySelector("[data-statement-share]"),
    toggle = root.querySelector("[data-cs-search]"),
    search = document.getElementById("customerStatementSearch");
  if (more) more.onclick = () => go({ history: customerStatementUI.history + 30 });
  if (receipt) receipt.onclick = () => chooseStatementReceipt(customerStatementData(book, day, today).more.unpaid);
  if (share) share.onclick = () => shareCustomerStatement(customerStatementData(book, day, today), day, day === today);
  if (toggle)
    toggle.onclick = () => {
      go({ searching: !customerStatementUI.searching, search: "" });
      if (customerStatementUI.searching) document.getElementById("customerStatementSearch").focus();
    };
  if (search)
    search.oninput = () => {
      customerStatementUI.search = search.value;
      document.getElementById("customerStatementList").innerHTML = customerStatementList(book, day);
      open();
    };
}

// pages/finance-monthly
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
    '<div class="finance-grid" data-monthly-totals style="grid-template-columns:repeat(' +
    (isCustomer ? 3 : 2) +
    ',minmax(0,1fr))">' +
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

// pages/home
function renderWarehouseHome() {
  const available = warehouseSnapshot.stock.reduce((sum, v) => sum + v.available, 0),
    pending = warehouseSnapshot.orders.filter((o) => o.status === "待发货").length;
  root.innerHTML =
    compactMainTitle("工作台") +
    '<div class="tiles"><button type="button" class="tile home-stat" data-action="ship-pending"><span>库房发货</span><strong>待发货 ' +
    pending +
    ' 单<i aria-hidden="true">›</i></strong></button><button type="button" class="tile home-stat" data-action="home-stock"><span>库存查询</span><strong>可用 ' +
    available +
    ' 双<i aria-hidden="true">›</i></strong></button></div>';
}

function homeOwnerNotice() {
  return mode === "cloud"
    ? "账号加密云存储 · 同一账号跨设备同步"
    : mode === "preview"
      ? "可以试进货、开单和查库存。这里的操作只留在本页，退出或刷新后清空，不会写入云端账套。"
      : "公开共享体验 · 所有访客可见 · 请只录入虚构资料";
}

function homeOwnerStats() {
  const all = inventory(d),
    pending = d.sales.filter((s) => s.status === "待发货").length,
    rr = d.returns.filter((s) => s.status === "待收货审核").length;
  return [
    ["可用库存", all.reduce((s, v) => s + v.available, 0) + " 双", "home-stock"],
    ["待发货", pending + " 单", "ship-pending"],
    ["待审核退货", rr + " 单", "return-review"],
  ]
    .map(
      ([l, v, a]) =>
        '<button type="button" class="tile home-stat" data-action="' +
        a +
        '"><span>' +
        l +
        "</span><strong>" +
        v +
        '<i aria-hidden="true">›</i></strong></button>',
    )
    .join("");
}

function home() {
  if (mode === "warehouse") {
    renderWarehouseHome();
    return;
  }
  root.innerHTML =
    compactMainTitle(
      "工作台",
      mode === "cloud"
        ? btn("加密备份", "backup") + btn("更改登录密码", "login-password") + '<span id="visitPrivateEntry"></span>'
        : mode === "preview"
          ? btn("启用云端保存", "enable-cloud") +
            btn("更改登录密码", "login-password") +
            '<span id="visitPrivateEntry"></span>'
          : "",
    ) +
    warehouseProblemNotice() +
    warehouseSyncLine() +
    '<div class="notice">' +
    homeOwnerNotice() +
    "</div>" +
    (mode === "demo"
      ? ""
      : '<div class="actions" style="margin:0 0 12px">' +
        btn("客户管理", "customers") +
        btn("供货商管理", "suppliers") +
        "</div>") +
    '<div class="tiles home-summary-strip">' +
    homeOwnerStats() +
    '</div><div class="row home-pending-head"><h2>待发货订单</h2>' +
    btn("更多", "ship-pending") +
    "</div>" +
    homeOrderRows(
      d.sales
        .filter((s) => s.status === "待发货")
        .slice(-5)
        .reverse(),
    );
  paintWarehouseSync();
}

function homeOrderRows(orders) {
  if (!orders.length) return '<div class="empty">暂无订单</div>';
  return (
    '<div class="home-order-list">' +
    orders
      .map((order) => {
        const customer = get(d, "customers", order.customer_id),
          number = orderNumber(order);
        const qty = d.sale_lines.filter((line) => line.sale_id === order.id).reduce((sum, line) => sum + line.qty, 0);
        return (
          '<button type="button" class="home-order-row" data-action="detail:sale:' +
          e(order.id) +
          '"><span class="home-order-name">' +
          e(customer.name) +
          '</span><span class="home-order-number">' +
          e(number) +
          '</span><span class="home-order-qty">' +
          e(qty + " 双") +
          " ›</span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}

// pages/issues
async function testIssueRequest(action, body = {}) {
  const response = await fetch(testOwnerApiUrl + "/rest/v1/rpc/inventory_v3_test_issue_" + action, {
    method: "POST",
    cache: "no-store",
    headers: { apikey: testOwnerApiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("暂时无法连接，请稍后重试。");
  return response.json();
}

function questionCounterpart(author) {
  return author === "开发者" ? "店主" : author === "店主" ? "开发者" : "";
}

function issueRoleField(label, preferred = "") {
  const roles = ["开发者", "店主"];
  return (
    "<label>" +
    label +
    '<select name="author" required><option value="">请选择</option>' +
    roles.map((role) => "<option" + (role === preferred ? " selected" : "") + ">" + role + "</option>").join("") +
    "</select></label>"
  );
}

function issueWaitingText(topic) {
  const expected = questionCounterpart(topic.asked_by);
  return expected && !topic.replies.some((r) => r.answered_by === expected) ? "待" + expected + "回答" : "";
}

function showTestIssueList() {
  dlg.innerHTML =
    '<div class="row"><h2>问题一览</h2>' +
    btn("关闭", "close") +
    "</div>" +
    '<p class="meta">提问和答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>' +
    '<details class="panel" id="testNewIssue"><summary>新增问题</summary><form id="testCreateIssue">' +
    issueRoleField("提问人") +
    '<label>问题标题<input name="title" maxlength="120" required></label>' +
    '<label>问题描述<textarea name="body" rows="2" maxlength="800" required></textarea></label>' +
    '<label>建议解决方案（选填）<textarea name="solution" rows="2" maxlength="800"></textarea></label>' +
    '<button type="submit">发布问题</button><p class="meta" role="status"></p></form></details>' +
    '<div id="testIssueBoard" aria-live="polite">正在读取问题…</div>';
  const close = dlg.querySelector('[data-action="close"]');
  close.onclick = (evt) => {
    evt.stopPropagation();
    dlg.close();
  };
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  const board = dlg.querySelector("#testIssueBoard"),
    form = dlg.querySelector("#testCreateIssue");
  const submitStatus = (r, fallback) => {
    if (r.status !== "saved") throw Error(r.status === "rate" ? "提交太频繁，请稍后再试。" : fallback);
  };
  const replyList = (rows) =>
    rows.length
      ? "<ul>" +
        rows
          .map(
            (x) =>
              '<li style="white-space:pre-wrap;overflow-wrap:anywhere">' +
              "<b>答复人：" +
              e(x.answered_by || "未署名") +
              "</b> <small>" +
              e(dt(x.time)) +
              "</small><br>" +
              e(x.answer) +
              "</li>",
          )
          .join("") +
        "</ul>"
      : "还没有答复。";
  const block = (x) =>
    '<section class="panel" data-topic="' +
    e(x.id) +
    '"><h3>' +
    e(x.title) +
    "</h3>" +
    '<p class="meta">提问人：' +
    e(x.asked_by || "未署名") +
    (x.time ? " · " + e(dt(x.time)) : "") +
    "</p>" +
    (x.body ? '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>问题描述：</b>' + e(x.body) + "</p>" : "") +
    '<p style="white-space:pre-wrap;overflow-wrap:anywhere"><b>建议解决方案：</b>' +
    e(x.solution || "待讨论") +
    "</p>" +
    '<p class="meta" data-issue-waiting>' +
    e(issueWaitingText(x)) +
    '</p><div class="meta" data-reply-list>' +
    replyList(x.replies) +
    '</div><form data-test-issue="' +
    e(x.id) +
    '">' +
    issueRoleField("答复人", questionCounterpart(x.asked_by)) +
    '<label>你的答复<textarea name="answer" rows="2" maxlength="800" required></textarea></label>' +
    '<button type="submit">提交答复</button><p class="meta" role="status"></p></form></section>';
  async function refresh() {
    const topics = await testIssueRequest("topics");
    if (!board.isConnected || !Array.isArray(topics)) return;
    const existing = new Map([...board.querySelectorAll("[data-topic]")].map((n) => [n.dataset.topic, n]));
    if (!existing.size) board.textContent = topics.length ? "" : "还没有问题。";
    for (const x of [...topics].reverse()) {
      const found = existing.get(x.id);
      if (found) {
        found.querySelector("[data-reply-list]").innerHTML = replyList(x.replies);
        found.querySelector("[data-issue-waiting]").textContent = issueWaitingText(x);
        existing.delete(x.id);
        continue;
      }
      board.insertAdjacentHTML("afterbegin", block(x));
    }
    for (const n of existing.values()) n.remove();
  }
  const sub = async (target, work) => {
    const button = target.querySelector('button[type="submit"]'),
      status = target.querySelector("[role=status]");
    button.disabled = true;
    status.textContent = "正在保存…";
    try {
      status.textContent = await work();
      target.reset();
      await refresh().catch(() => {});
    } catch (err) {
      status.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    void sub(form, async () => {
      submitStatus(
        await testIssueRequest("create_named", {
          p_title: form.elements.title.value.trim(),
          p_body: form.elements.body.value.trim(),
          p_author: form.elements.author.value.trim(),
          p_solution: form.elements.solution.value.trim(),
        }),
        "请填写提问人、问题标题和描述。",
      );
      return "问题已发布。";
    });
  };
  board.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.matches("[data-test-issue]")) return;
    void sub(f, async () => {
      submitStatus(
        await testIssueRequest("reply_named", {
          p_issue: f.dataset.testIssue,
          p_answer: f.elements.answer.value.trim(),
          p_author: f.elements.author.value.trim(),
        }),
        "请填写答复人和答复内容。",
      );
      return "答复已保存。";
    });
  };
  void refresh().catch(() => {
    if (board.isConnected) board.textContent = "暂时无法读取问题，请关闭后重开。";
  });
}

function openUserGuide() {
  window.open("./help.html", "_blank", "noopener");
}

function mountLoginIssueLink() {
  const panel = root.querySelector(".auth-panel");
  if (!panel || panel.querySelector("#testLoginIssues")) return;
  const guideRow = document.createElement("p"),
    guide = document.createElement("a");
  guide.id = "userGuide";
  guide.href = "./help.html";
  guide.target = "_blank";
  guide.rel = "noopener";
  guide.textContent = "使用说明";
  guideRow.append(guide);
  panel.append(guideRow);
  const p = document.createElement("p"),
    link = document.createElement("a");
  link.id = "testLoginIssues";
  link.href = "#test-issues";
  link.textContent = "问题一览";
  link.onclick = (evt) => {
    evt.preventDefault();
    showTestIssueList();
  };
  p.append(link);
  panel.append(p);
}

// pages/month-lock
function monthLockPanel(month, isCurrent) {
  const locked = closedThrough(d),
    write = canWriteReceiptAudit();
  const status = locked ? "已锁定到 " + locked + "，该月及之前的账不能再改。" : "还没有锁定过月份。";
  const lock =
    write && !isCurrent && month > locked
      ? '<button type="button" class="secondary" id="closeMonth">锁定到 ' + e(month) + "</button>"
      : "";
  const reopen =
    write && locked ? '<button type="button" class="secondary" id="reopenMonth">解锁 ' + e(locked) + "</button>" : "";
  return (
    '<section class="panel" id="monthLock"><p class="meta">' +
    e(status) +
    '</p><div class="actions">' +
    lock +
    reopen +
    "</div></section>"
  );
}

function openMonthLockDialog(month) {
  const locking = !!month,
    target = month || closedThrough(d);
  if (saving || !target || !canWriteReceiptAudit()) return;
  dlg.innerHTML =
    '<div class="row"><h2>' +
    (locking ? "锁定 " : "解锁 ") +
    e(target) +
    "</h2>" +
    btn("关闭", "close") +
    "</div><p>" +
    (locking
      ? "锁定后，" + e(target) + " 及之前的开单、进货、收付款和退货都不能再改。请先核对好金额。"
      : "解锁后，" + e(target) + " 的账可以再改，改完请重新锁定。解锁会留下记录。") +
    '</p><form id="monthLockForm">' +
    (locking ? "" : '<label>解锁原因<textarea name="reason" maxlength="300" required></textarea></label>') +
    '<button type="submit">' +
    (locking ? "确认锁定" : "确认解锁") +
    '</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("#monthLockForm"),
    status = form.querySelector("[role=status]"),
    send = form.querySelector("[type=submit]");
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    const report = (message) => {
      status.hidden = false;
      status.textContent = message;
    };
    try {
      await act(
        () => (locking ? closeMonth(d, target) : reopenMonth(d, form.elements.reason.value)),
        report,
        () => dlg.close(),
      );
    } finally {
      send.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function wireMonthLock() {
  const lock = document.getElementById("closeMonth"),
    reopen = document.getElementById("reopenMonth");
  if (lock) lock.onclick = () => openMonthLockDialog(document.getElementById("monthlyStatementMonth").value);
  if (reopen) reopen.onclick = () => openMonthLockDialog("");
}

// pages/opening
const OPENING_TABS = [
  ["stock", "老库存"],
  ["customer", "客户欠我的"],
  ["supplier", "我欠供货商的"],
];

function openingRows(tab) {
  const rows =
    tab === "customer"
      ? d.sales
          .filter((s) => s.opening)
          .map((s) => ({
            kind: "sale",
            row: s,
            party: get(d, "customers", s.customer_id).name,
            text: fmt(s.opening_amount),
            off: s.status === "已取消",
          }))
      : d.purchases
          .filter((p) => p.opening === (tab === "stock" ? "stock" : "debt"))
          .map((p) => {
            const lines = d.purchase_lines.filter((l) => l.purchase_id === p.id),
              v = lines[0] && get(d, "variants", lines[0].variant_id),
              supplier = get(d, "suppliers", p.supplier_id).name;
            return {
              kind: "purchase",
              row: p,
              party: v ? get(d, "products", v.product_id).sku + " · " + v.color : supplier,
              text: v
                ? lines.reduce((n, l) => n + l.qty, 0) +
                  " 双 · 进价 " +
                  fmt(lines[0].unit_cost) +
                  (lines[0].cost_estimated ? "（估计）" : "") +
                  " · " +
                  supplier
                : fmt(p.opening_amount),
              off: !!p.voided_at,
            };
          });
  return rows.sort((a, b) => String(b.row.created_at).localeCompare(String(a.row.created_at)));
}

function openingForm(tab) {
  const note = '<label>备注（可不填）<input name="note" maxlength="120"></label>',
    names = (rows) =>
      '<datalist id="openingNames">' +
      rows
        .filter((r) => !r.inactive_at)
        .map((r) => '<option value="' + e(r.name) + '">')
        .join("") +
      "</datalist>";
  if (tab !== "stock")
    return (
      '<form id="openingForm"><label>' +
      (tab === "customer" ? "客户名称" : "供货商名称") +
      '<input name="party" list="openingNames" maxlength="120" autocomplete="off" required></label>' +
      names(tab === "customer" ? d.customers : d.suppliers) +
      "<label>" +
      (tab === "customer" ? "现在还欠我多少（元）" : "我现在还欠他多少（元）") +
      '<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>' +
      note +
      '<button type="submit">保存这一笔</button><p role="status" class="notice" hidden></p></form>'
    );
  return (
    '<form id="openingForm"><label>供货商<input name="party" list="openingNames" maxlength="120" autocomplete="off"></label>' +
    names(d.suppliers) +
    '<label style="display:flex;align-items:center;gap:8px"><input name="unknown" type="checkbox" style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>不记得是哪家供货商</span></label><div class="fields"><label>型号<input name="sku" maxlength="120" required></label><label>鞋名（可不填）<input name="name" maxlength="120"></label><label>颜色<input name="color" maxlength="120" required></label><label>鞋类<select name="category" required><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option></select></label></div><label>每双进价（元）<input name="cost" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label style="display:flex;align-items:center;gap:8px"><input name="estimated" type="checkbox" style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>进价记不清，这是估计的</span></label><p class="meta">每个尺码现在有几双，没有就空着</p><div id="openingSizes" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px"></div><div class="fields"><label>其他尺码<input name="extraSize" inputmode="decimal" maxlength="10"></label><label>双数<input name="extraQty" type="number" inputmode="numeric" min="1" step="1"></label></div>' +
    note +
    '<button type="submit">保存这一款</button><p role="status" class="notice" hidden></p></form>'
  );
}

function openOpeningBooks(tab = "stock") {
  if (saving || !["cloud", "demo", "preview"].includes(mode)) return;
  const sum = openingSummary(d),
    locked = openingLocked(d),
    rows = openingRows(tab),
    limit = 30;
  dlg.innerHTML =
    '<div class="row"><h2>期初账</h2>' +
    btn("关闭", "close") +
    '</div><p class="meta">开始用系统以前就有的库存和欠款，录在这里。不算新进货，也不算新销售。</p><p><b>老库存 ' +
    e(sum.pairs) +
    " 双 · " +
    e(formatFinanceCents(sum.cost)) +
    "</b><br>客户欠我 " +
    e(formatFinanceCents(sum.receivable)) +
    " · 我欠供货商 " +
    e(formatFinanceCents(sum.payable)) +
    '</p><div class="actions">' +
    OPENING_TABS.map(
      ([key, label]) =>
        '<button type="button" class="' +
        (key === tab ? "" : "secondary") +
        '" data-opening-tab="' +
        key +
        '" aria-pressed="' +
        (key === tab) +
        '">' +
        e(label) +
        "</button>",
    ).join("") +
    "</div>" +
    (locked ? '<p class="notice">期初账已锁定 · ' + e(dt(locked)) + "</p>" : openingForm(tab)) +
    "<h3>已录 " +
    rows.filter((r) => !r.off).length +
    " 笔</h3><div>" +
    rows
      .slice(0, limit)
      .map(
        (r) =>
          '<div class="record"><p><b>' +
          e(r.party) +
          "</b> · " +
          e(r.text) +
          (r.off ? " · 已作废" : "") +
          '</p><button type="button" class="secondary" data-opening-detail="' +
          e(r.kind + ":" + r.row.id) +
          '">详情</button></div>',
      )
      .join("") +
    (rows.length > limit ? '<p class="meta">只显示最近 30 笔，其余到“业务记录”里查。</p>' : "") +
    '</div><div class="actions">' +
    (locked
      ? '<button type="button" class="secondary" id="openingUnlock">解锁期初账</button>'
      : '<button type="button" class="secondary" id="openingLock">全部录完，锁定</button>') +
    "</div>";
  dlg.querySelectorAll("[data-opening-tab]").forEach((b) => (b.onclick = () => openOpeningBooks(b.dataset.openingTab)));
  dlg.querySelectorAll("[data-opening-detail]").forEach(
    (b) =>
      (b.onclick = () => {
        const [kind, id] = b.dataset.openingDetail.split(":");
        showOpeningDetail(kind, id);
      }),
  );
  const form = dlg.querySelector("#openingForm");
  if (form) wireOpeningForm(form, tab);
  const lock = dlg.querySelector("#openingLock"),
    unlock = dlg.querySelector("#openingUnlock");
  if (lock)
    lock.onclick = async () => {
      if (saving || !appConfirm("锁定后，期初账不能再加也不能作废。确定全部录完了？")) return;
      if (
        await act(
          () => lockOpening(d),
          null,
          () => {},
        )
      )
        openOpeningBooks(tab);
    };
  if (unlock)
    unlock.onclick = () =>
      openOpeningReason(
        "解锁期初账",
        "解锁原因",
        (why) => unlockOpening(d, why),
        () => openOpeningBooks(tab),
      );
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}

function wireOpeningForm(form, tab) {
  const status = form.querySelector("[role=status]"),
    send = form.querySelector("[type=submit]"),
    f = form.elements,
    sizes = form.querySelector("#openingSizes");
  const report = (message) => {
    status.hidden = false;
    status.textContent = message;
  };
  if (sizes) {
    const draw = () => {
      const [from, to] = f.category.value === "男鞋" ? [38, 46] : [34, 42];
      sizes.innerHTML = Array.from(
        { length: to - from + 1 },
        (_, i) =>
          "<label>" +
          (from + i) +
          ' 码<input data-opening-size="' +
          (from + i) +
          '" type="number" inputmode="numeric" min="0" step="1"></label>',
      ).join("");
    };
    f.category.onchange = draw;
    f.unknown.onchange = () => (f.party.disabled = f.unknown.checked);
    draw();
  }
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (send.disabled || saving) return;
    const input = {
      note: f.note.value,
      party: f.party.value,
      amount: f.amount?.value,
    };
    if (sizes) {
      Object.assign(input, {
        supplier: f.party.value,
        supplierUnknown: f.unknown.checked,
        sku: f.sku.value,
        name: f.name.value,
        color: f.color.value,
        category: f.category.value,
        cost: f.cost.value,
        costEstimated: f.estimated.checked,
        sizes: [...sizes.querySelectorAll("[data-opening-size]")].map((el) => ({
          size: el.dataset.openingSize,
          qty: el.value,
        })),
      });
      const extra = normalizedCartonSize(f.extraSize.value);
      if (f.extraSize.value.trim() || f.extraQty.value) {
        if (extra === null || !f.extraQty.value) return report("请把其他尺码和双数都填上。");
        input.sizes.push({ size: String(extra), qty: f.extraQty.value });
      }
      if (!input.supplierUnknown && !input.supplier.trim()) return report("请填供货商，不记得就打勾。");
    }
    send.disabled = true;
    try {
      const keep = sizes && { party: f.party.value, unknown: f.unknown.checked, category: f.category.value };
      const ok = await act(
        () => (sizes ? addOpeningStock(d, input) : addOpeningDebt(d, tab, input)),
        report,
        () => {},
      );
      if (!ok || !form.isConnected) return;
      openOpeningBooks(tab); // 留在这里接着录下一笔
      const next = dlg.querySelector("#openingForm");
      if (keep && next) {
        next.elements.party.value = keep.party;
        next.elements.unknown.checked = keep.unknown;
        next.elements.category.value = keep.category;
        next.elements.unknown.onchange();
        next.elements.category.onchange();
      }
      const note = next?.querySelector("[role=status]");
      if (note) {
        note.hidden = false;
        note.textContent = "已保存，可以接着录下一笔。";
      }
    } finally {
      if (send.isConnected) send.disabled = false;
    }
  };
}

function openOpeningReason(title, label, write, done) {
  dlg.innerHTML =
    '<div class="row"><h2>' +
    e(title) +
    "</h2>" +
    btn("关闭", "close") +
    '</div><form id="openingReason"><label>' +
    e(label) +
    '<textarea name="reason" maxlength="120" required></textarea></label><button type="submit">确认</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    send = form.querySelector("button");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (send.disabled || saving) return;
    send.disabled = true;
    try {
      const ok = await act(
        () => write(form.elements.reason.value),
        (m) => {
          status.hidden = false;
          status.textContent = m;
        },
        () => {},
      );
      if (ok) done();
    } finally {
      if (send.isConnected) send.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function showOpeningDetail(kind, id) {
  const row = openingRecord(d, kind, id);
  if (!row || saving) return;
  const customer = kind === "sale",
    stock = row.opening === "stock",
    owner = get(d, customer ? "customers" : "suppliers", customer ? row.customer_id : row.supplier_id).name,
    off = customer ? row.status === "已取消" : !!row.voided_at,
    order = stock ? null : financeBook(d).orders.find((o) => o.kind === kind && o.id === id),
    lines = d.purchase_lines.filter((l) => stock && l.purchase_id === id),
    line = (k, v) => "<p>" + e(k) + "：<b>" + e(v) + "</b></p>",
    blocked = openingVoidBlock(d, kind, id),
    write = canWriteReceiptAudit();
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>' +
    (stock ? "期初库存" : customer ? "期初欠款（客户）" : "期初欠款（供货商）") +
    "</h2>" +
    btn("关闭", "close") +
    "</div>" +
    line("单号", orderNumber(row)) +
    line(customer ? "客户" : "供货商", owner) +
    line("录入时间", dt(row.created_at)) +
    (off
      ? line("状态", "已作废 · " + dt(customer ? row.cancelled_at : row.voided_at)) +
        line("作废原因", customer ? row.cancel_reason : row.void_reason)
      : "") +
    (row.notes ? line("备注", row.notes) : "") +
    (stock
      ? lines.map((l) => line(label(d, get(d, "variants", l.variant_id)), l.qty + " 双")).join("") +
        line("每双进价", fmt(lines[0].unit_cost) + (lines[0].cost_estimated ? "（估计）" : ""))
      : line("原来欠", fmt(row.opening_amount)) +
        (off
          ? ""
          : line(customer ? "已收" : "已付", formatFinanceCents(order.paid)) +
            line(customer ? "还欠我" : "还欠他", formatFinanceCents(order.balance)))) +
    '<div class="actions">' +
    (!stock && !off && write
      ? (order.balance > 0
          ? '<button type="button" id="openingPay">' + (customer ? "登记收款" : "登记付款") + "</button>"
          : "") +
        '<button type="button" class="secondary" id="openingPaid">' +
        (customer ? "收款记录" : "付款记录") +
        "</button>"
      : "") +
    (off || openingLocked(d) ? "" : '<button type="button" class="danger" id="openingVoid">作废这笔期初</button>') +
    "</div>";
  const on = (name, run) => {
    const b = dlg.querySelector(name);
    if (b) b.onclick = run;
  };
  on("#openingPay", () => (customer ? openCustomerReceipt(id) : openSupplierPayment(id)));
  on("#openingPaid", () => (customer ? showCustomerReceiptHistory(id) : showSupplierPaymentHistory(id)));
  on("#openingVoid", () =>
    blocked
      ? appAlert(blocked)
      : openOpeningReason(
          "作废这笔期初",
          "作废原因",
          (why) => voidOpening(d, kind, id, why),
          () => showOpeningDetail(kind, id),
        ),
  );
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}

// 毛利页提示：本期卖出的鞋里有多少双用的是估计进价
function estimatedCostNote(data, period) {
  const estimated = new Set(data.purchase_lines.filter((l) => l.cost_estimated).map((l) => l.id));
  if (!estimated.size) return "";
  const lots = new Map(data.sale_lines.map((l) => [l.id, l.lot_id])),
    pairs = period.shipped.filter((s) => estimated.has(lots.get(s.sale_line_id))).reduce((n, s) => n + s.qty, 0);
  return pairs ? '<p class="notice">其中 ' + pairs + " 双是老库存，进价是估计的，毛利只供参考。</p>" : "";
}

// pages/parties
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
          ? "<details><summary>" +
              customerRegionLabels[k] +
              "：" +
              e(selected[k] || interfaceLanguage.translate("全部")) +
              '</summary><div class="customer-region-choices">' +
              ["", ...options]
                .map(
                  (value) =>
                    '<button type="button" class="secondary" data-region-key="' +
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
        '</span></small><button type="button" class="secondary" data-copy-customer-wechat="' +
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
    note.textContent = interfaceLanguage.translate(text);
    note.hidden = false;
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
  return '<details class="customer-rating-help"><summary>星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}

function supplierRowActions(supplier, used) {
  const action = supplier.inactive_at ? "restore" : used ? "disable" : "";
  return (
    (action ? btn(action === "restore" ? "恢复使用" : "停用", "supplier-state:" + action + ":" + supplier.id) : "") +
    btn("删除", "supplier-state:delete:" + supplier.id, used ? "secondary" : "danger")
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
    btn("关闭", "close") +
    '</div><p>拖动左侧把手，或点上下箭头。保存后，进货和销售会同步更新。</p><div class="supplier-order-list" data-supplier-order-list></div><p class="meta" data-supplier-order-status role="status"></p><button type="button" data-supplier-order-save>保存顺序</button>';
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
        '</span><button type="button" class="secondary" data-sort-step="-1" aria-label="上移">↑</button><button type="button" class="secondary" data-sort-step="1" aria-label="下移">↓</button></div>',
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
      status.textContent = "正在保存…";
      if (
        await act(
          () => saveSupplierOrder(d, next),
          (m) => {
            status.textContent = m;
          },
          null,
          false,
        )
      ) {
        dlg.close();
        render();
      }
    } catch (err) {
      status.textContent = err.message;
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
      (customer ? "" : '<button type="button" class="secondary" data-open-supplier-order>排序</button>') +
        btn("新增" + label2, "partynew:" + table, ""),
    ) +
    '<div class="actions" style="margin:0 0 12px">' +
    btn("客户管理", "customers", customer ? "" : "secondary") +
    btn("供货商管理", "suppliers", customer ? "secondary" : "") +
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
          ? '<div class="row" style="justify-content:space-between;gap:6px;margin:8px 0"><button type="button" class="secondary" data-party-page="prev" ' +
            (page === 0 ? "disabled" : "") +
            '>上一页</button><span class="meta">第 ' +
            (page + 1) +
            " / " +
            pageCount +
            ' 页</span><button type="button" class="secondary" data-party-page="next" ' +
            (page + 1 >= pageCount ? "disabled" : "") +
            ">下一页</button></div>"
          : "";
    list.innerHTML =
      '<div class="record-count">共 ' +
      rows.length +
      " 条</div>" +
      pager +
      (rows.length
        ? '<div class="record-list"><table><thead><tr>' +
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
                ? btn(
                    actionLabel,
                    "customer-state:" + action + ":" + c.id,
                    action === "delete" ? "danger" : "secondary",
                  )
                : supplierRowActions(c, used);
              return (
                "<tr><td><b>" +
                e(c.name) +
                "</b>" +
                (c.inactive_at ? "<small>已停用</small>" : "") +
                (customer ? customerRatingBadge(ratings.get(c.id)) : "") +
                "</td><td>" +
                e(c.contact || c.recipient || "—") +
                "<small>" +
                phoneDialDisplay(c.phone) +
                "</small>" +
                (customer ? customerWechatDisplay(c) : "") +
                "</td><td>" +
                e((customer ? c.delivery_address : c.address) || "未填写") +
                "</td><td>" +
                (customer ? btn("交易记录", "customer-transactions:" + c.id) : "") +
                btn("编辑", "partyedit:" + table + ":" + c.id) +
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
    btn("关闭", "close") +
    "</div><p><strong>" +
    e(customer.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (pending
      ? ""
      : '<button type="button" data-customer-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        label2 +
        "</button>") +
    '<p role="status" class="meta" data-customer-status hidden></p>';
  const button = dlg.querySelector("[data-customer-confirm]"),
    message = dlg.querySelector("[data-customer-status]");
  if (button)
    button.onclick = async () => {
      if (saving || button.disabled) return;
      const close = dlg.querySelector('[data-action="close"]'),
        report = (m) => {
          message.hidden = false;
          message.textContent = m;
        };
      button.disabled = close.disabled = true;
      report("正在保存到数据库…");
      try {
        if (syncPending)
          try {
            await syncPending;
          } catch (err) {}
        if (!button.isConnected || !dlg.open) return;
        if (await act(() => customerStateChange(d, id, action), report)) dlg.close();
      } catch (err) {
        report(err.message);
      } finally {
        button.disabled = close.disabled = false;
      }
    };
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
    btn("关闭", "close") +
    "</div><p><strong>" +
    e(supplier.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (blocked
      ? ""
      : '<button type="button" data-supplier-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        buttonText +
        "</button>") +
    '<p role="status" class="meta" data-supplier-status hidden></p>';
  const button = dlg.querySelector("[data-supplier-confirm]"),
    message = dlg.querySelector("[data-supplier-status]");
  if (button)
    button.onclick = async () => {
      if (saving || button.disabled) return;
      const close = dlg.querySelector('[data-action="close"]'),
        report = (m) => {
          message.hidden = false;
          message.textContent = m;
        };
      button.disabled = close.disabled = true;
      report("正在保存到数据库…");
      try {
        if (syncPending)
          try {
            await syncPending;
          } catch (err) {}
        if (!button.isConnected || !dlg.open) return;
        if (await act(() => supplierStateChange(d, id, action), report)) dlg.close();
      } catch (err) {
        report(err.message);
      } finally {
        button.disabled = close.disabled = false;
      }
    };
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
    btn("关闭", "close") +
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
    '</textarea></label><button type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';
  const f = dlg.querySelector("form"),
    button = f.querySelector("button"),
    message = f.querySelector("[data-save-status]"),
    close = dlg.querySelector('[data-action="close"]'),
    report = (value) => {
      ((message.hidden = !1), (message.textContent = value));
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
        (dlg.close(), (document.getElementById("cloudStatus").textContent = label2 + "已保存到数据库"));
    } catch (err) {
      report("保存状态未确认，请先核对列表再试。");
    } finally {
      ((button.disabled = !1), (close.disabled = !1), (button.textContent = "保存"));
    }
  }),
    dlg.open || dlg.showModal());
}

// pages/party-picker
function partyPicker(buy) {
  const label2 = buy ? "供货商" : "客户";
  return (
    '<div class="party-picker"><div class="customer-party-label"><label for="partyInput">' +
    label2 +
    '名称</label></div><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择' +
    label2 +
    '" aria-controls="partyOptions" aria-expanded="false"><button type="button" class="secondary" id="partyToggle" aria-label="展开' +
    label2 +
    '列表">▾</button>' +
    (buy ? "" : '<button type="button" class="secondary" data-open-customer-history disabled>历史订单</button>') +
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
    btn("关闭", "close") +
    '</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary>按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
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
            '<button type="button" class="secondary customer-finder-choice" data-customer-choice="' +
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
        ? '<button type="button" class="secondary" data-customer-more>显示更多</button>'
        : "") +
      (!shown.length ? '<p class="meta">' + e(tr("没有匹配的客户")) + "</p>" : "") +
      (raw &&
      !regions.some((k) => selected[k]) &&
      !all.some((r) => r.c.name === raw) &&
      !d.customers.some((c) => c.inactive_at && c.name === raw)
        ? '<button type="button" class="secondary" data-customer-new>' + e(tr("使用新客户") + "：" + raw) + "</button>"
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
              '<button type="button" class="secondary" data-region-key="' +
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

function wirePartyPicker(f, buy) {
  const input = f.elements.party,
    box = f.querySelector("#partyOptions"),
    toggle = f.querySelector("#partyToggle"),
    type = buy ? "供货商" : "客户",
    table = buy ? "suppliers" : "customers";
  let lastParty = "";
  const autofill = () => {
    const name = input.value.trim(),
      id = f.saleCustomerSelection?.name === name ? f.saleCustomerSelection.id : undefined,
      key = JSON.stringify([name, id]);
    if (!buy && key !== lastParty) {
      let c;
      try {
        if (name) c = resolveSaleCustomer(d, name, id);
      } catch {}
      for (const k of ["recipient", "phone", "delivery_address"]) f.elements[k].value = c?.[k] || "";
      f.elements.phone.dataset.phoneOriginal = f.elements.phone.value;
      syncPhoneDial(f.elements.phone);
    }
    lastParty = key;
  };
  if (!buy) {
    toggle.setAttribute("aria-haspopup", "dialog");
    toggle.setAttribute("aria-controls", "detail");
    input.removeAttribute("aria-controls");
    input.removeAttribute("aria-expanded");
    toggle.onclick = () =>
      openCustomerFinder(
        input.value,
        (name, id) => {
          input.value = name;
          f.saleCustomerSelection = id ? { name, id } : null;
          autofill();
          draftTouched = true;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        },
        toggle,
      );
    input.addEventListener("input", () => {
      f.saleCustomerSelection = null;
    });
    input.addEventListener("change", autofill);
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
    '><button type="button" class="secondary' +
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
    btn("关闭", "close") +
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
                btn("进货详情", "detail:purchase:" + p.id) +
                "</div>",
            )
            .join("")
        : '<p class="empty">这家供货商还没有已入库记录。</p>') +
      (pages > 1
        ? '<div class="row record-paging"><button data-history-prev ' +
          (page === 0 ? "disabled" : "") +
          ">上一页</button><small>" +
          (page + 1) +
          " / " +
          pages +
          "</small><button data-history-next " +
          (page === pages - 1 ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    const prev = host.querySelector("[data-history-prev]"),
      next = host.querySelector("[data-history-next]");
    if (prev)
      prev.onclick = () => {
        page--;
        draw();
      };
    if (next)
      next.onclick = () => {
        page++;
        draw();
      };
  }
  draw();
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}
