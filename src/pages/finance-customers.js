"use strict";

// 对账 → 客户对账。先列出所有客户，点进去看每天买、退、收、欠。
const customerStatementUI = { id: "", when: "month", from: "", to: "", search: "" };

function customerDebtLabel(amount) {
  return amount < 0 ? "多收客户" : "还欠";
}

function renderCustomerStatement(book, today) {
  const { from, to, html } = financeDateControls(customerStatementUI, today),
    { customers, unknown } = buildCustomerStatement(d, book, { from, to }),
    one = customers.find((x) => x.id === customerStatementUI.id);
  if (customerStatementUI.id) return customerStatementDetail(one, unknown, html);
  const sum = (key) => customers.reduce((n, x) => addCents(n, x[key]), 0),
    count = (key) => customers.reduce((n, x) => n + x[key], 0);
  return (
    '<div class="finance-preview-title"><h2>客户对账</h2></div>' +
    html +
    '<div class="finance-grid" data-customer-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    customerPairsTile("买了", count("bought")) +
    customerPairsTile("退了", count("back")) +
    readOnlyFinanceTile("收款", sum("paid")) +
    "</div>" +
    '<input class="finance-preview-search" id="customerStatementSearch" type="search" placeholder="搜客户名" value="' +
    e(customerStatementUI.search) +
    '"><div id="customerStatementList">' +
    customerStatementRows(customers) +
    "</div>" +
    customerStatementNote(unknown)
  );
}

function customerPairsTile(label, qty) {
  return '<div class="tile"><span>' + label + "</span><strong>" + qty + " 双</strong></div>";
}

function customerStatementNote(unknown) {
  return (
    '<p class="meta">按开单日期算，没发货的单也算在内。退货要收到鞋才扣。</p>' +
    (unknown.length
      ? '<p class="notice" role="note">有 ' +
        unknown.length +
        " 笔没有登记日期，没算进来。到「按月对账」最下面可以查。</p>"
      : "")
  );
}

function customerStatementRows(customers) {
  const key = customerStatementUI.search.trim().toLowerCase(),
    rows = customers
      .filter((x) => x.party.toLowerCase().includes(key))
      .sort((a, b) => b.closing - a.closing || a.party.localeCompare(b.party, "zh-CN"));
  if (!rows.length) return '<p class="finance-preview-empty">这段时间没有客户往来。</p>';
  return rows
    .map(
      (x) =>
        '<button type="button" class="finance-preview-party" data-customer-statement="' +
        e(x.id) +
        '" style="display:block;width:100%;text-align:left;font-weight:400;color:inherit"><span class="finance-preview-line"><span><b translate="no">' +
        e(x.party) +
        "</b><br><small>买 " +
        x.bought +
        " 双 · 退 " +
        x.back +
        " 双 · 收 " +
        fmt(x.paid / 100) +
        '</small></span><span style="text-align:right"><small>' +
        customerDebtLabel(x.closing) +
        "</small><br><strong>" +
        readOnlyFinanceAmount(Math.abs(x.closing), x.closing > 0) +
        "</strong></span></span></button>",
    )
    .join("");
}

function customerStatementDetail(x, unknown, dates) {
  const back = '<button type="button" class="secondary" data-customer-statement="">‹ 全部客户</button>';
  if (!x) return back + dates + '<p class="finance-preview-empty">这位客户在这段时间没有往来，也没有欠款。</p>';
  const mine = unknown.filter((u) => u.party === x.party);
  return (
    '<div class="row"><h2 translate="no">' +
    e(x.party) +
    "</h2>" +
    back +
    "</div>" +
    dates +
    '<div class="finance-grid" data-customer-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    [
      readOnlyFinanceTile("之前欠", x.opening),
      customerPairsTile("买了", x.bought),
      customerPairsTile("退了", x.back),
      readOnlyFinanceTile("收款", x.paid),
      readOnlyFinanceTile("退款给客户", x.refunds),
      readOnlyFinanceTile(customerDebtLabel(x.closing), Math.abs(x.closing), x.closing > 0),
    ].join("") +
    "</div>" +
    (x.days.length
      ? [...x.days].reverse().map(customerStatementDay).join("") // 最近的一天在最上面
      : '<p class="finance-preview-empty">这段时间没有买卖和收款，欠款是以前的。</p>') +
    customerStatementNote(mine)
  );
}

function customerStatementDay(day) {
  const line = (x) => {
    const name = { new: "买 " + x.bought + " 双", paid: "收款", refund: "退款给客户", kept: "退货差额（不退的钱）" }[
        x.type
      ],
      title =
        name || (x.kind === "return" ? "退 " + x.back + " 双" : x.back ? "取消订单，退 " + x.back + " 双" : x.label);
    return (
      '<div class="finance-preview-line" data-statement-line style="border-top:1px solid #edf0ee;padding:8px 0;align-items:start"><span><b>' +
      e(x.type === "opening" ? x.label : title) +
      "</b>" +
      x.goods.map((g) => '<br><small translate="no">' + e(g.name + "　" + g.sizes) + "</small>").join("") +
      "<br>" +
      readOnlyProfitLink(x.kind, { id: x.id }, "看原单") +
      '</span><strong style="white-space:nowrap">' +
      (x.movement < 0 ? "−" : "+") +
      e(fmt(Math.abs(x.movement) / 100)) +
      "</strong></div>"
    );
  };
  return (
    '<section class="panel" data-statement-day="' +
    day.date +
    '"><div class="row"><b>' +
    day.date +
    "</b><span>当天结束" +
    customerDebtLabel(day.after) +
    " <strong>" +
    readOnlyFinanceAmount(Math.abs(day.after), day.after > 0) +
    '</strong></span></div><p class="meta">' +
    [
      day.bought ? "买 " + day.bought + " 双" : "",
      day.back ? "退 " + day.back + " 双" : "",
      day.bought && day.back ? "实际 " + (day.bought - day.back) + " 双" : "",
      "收款 " + fmt(day.paid / 100),
      day.refunds ? "退款 " + fmt(day.refunds / 100) : "",
    ]
      .filter(Boolean)
      .join(" · ") +
    "</p>" +
    day.events.map(line).join("") +
    "</section>"
  );
}

function wireCustomerStatement(book, today) {
  if (readOnlyFinanceState.tab !== "customers") return;
  const open = () =>
    root.querySelectorAll("[data-customer-statement]").forEach(
      (button) =>
        (button.onclick = () => {
          customerStatementUI.id = button.dataset.customerStatement;
          renderTestFinanceReadOnly();
        }),
    );
  open();
  const search = document.getElementById("customerStatementSearch");
  if (search)
    search.oninput = () => {
      customerStatementUI.search = search.value;
      const { from, to } = financeDateControls(customerStatementUI, today);
      document.getElementById("customerStatementList").innerHTML = customerStatementRows(
        buildCustomerStatement(d, book, { from, to }).customers,
      );
      open();
    };
}
