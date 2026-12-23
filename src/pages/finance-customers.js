"use strict";

// 对账 → 客户对账。先列出所有客户，点进去看每天买、退、收、欠。
const customerStatementUI = { id: "", when: "month", from: "", to: "", search: "" };

function customerDebtLabel(amount) {
  return amount < 0 ? "应退客户" : "客户欠款";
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
    customerPairsTile("销售", count("bought")) +
    customerPairsTile("退货", count("back")) +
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
    '<p class="meta">按开单日期统计，含未发货订单。退货以确认收货为准。</p>' +
    (unknown.length
      ? '<p class="notice" role="note">有 ' + unknown.length + " 笔未登记日期，未计入。可在「按月对账」底部查看。</p>"
      : "")
  );
}

function customerStatementRows(customers) {
  const key = customerStatementUI.search.trim().toLowerCase(),
    rows = customers
      .filter((x) => x.party.toLowerCase().includes(key))
      .sort((a, b) => b.closing - a.closing || a.party.localeCompare(b.party, "zh-CN"));
  if (!rows.length) return '<p class="finance-preview-empty">所选日期内无客户往来。</p>';
  return rows
    .map(
      (x) =>
        '<button type="button" class="finance-preview-party" data-customer-statement="' +
        e(x.id) +
        '" style="display:block;width:100%;text-align:left;font-weight:400;color:inherit"><span class="finance-preview-line"><span><b translate="no">' +
        e(x.party) +
        "</b><br><small>销售 " +
        x.bought +
        " 双 · 退货 " +
        x.back +
        " 双 · 收款 " +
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
  if (!x) return back + dates + '<p class="finance-preview-empty">所选日期内无往来，也无欠款。</p>';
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
      readOnlyFinanceTile("上期欠款", x.opening),
      customerPairsTile("销售", x.bought),
      customerPairsTile("退货", x.back),
      readOnlyFinanceTile("收款", x.paid),
      readOnlyFinanceTile("退款", x.refunds),
      readOnlyFinanceTile(customerDebtLabel(x.closing), Math.abs(x.closing), x.closing > 0),
    ].join("") +
    "</div>" +
    (x.days.length
      ? [...x.days].reverse().map(customerStatementDay).join("") // 最近的一天在最上面
      : '<p class="finance-preview-empty">所选日期内无销售和收款，欠款为上期结转。</p>') +
    customerStatementNote(mine)
  );
}

function customerStatementDay(day) {
  const line = (x) => {
    const name = { new: "销售 " + x.bought + " 双", paid: "收款", refund: "退款", kept: "退货差额" }[x.type],
      title =
        name || (x.kind === "return" ? "退货 " + x.back + " 双" : x.back ? "取消订单 " + x.back + " 双" : x.label);
    return (
      '<div class="finance-preview-line" data-statement-line style="border-top:1px solid #edf0ee;padding:8px 0;align-items:start"><span><b>' +
      e(x.type === "opening" ? x.label : title) +
      "</b>" +
      x.goods.map((g) => '<br><small translate="no">' + e(g.name + "　" + g.sizes) + "</small>").join("") +
      "<br>" +
      readOnlyProfitLink(x.kind, { id: x.id }, "查看原单") +
      '</span><span style="text-align:right;white-space:nowrap"><strong>' +
      e(fmt(Math.abs(x.movement) / 100)) +
      "</strong><br><small>" +
      (x.movement < 0 ? "欠款减少" : "欠款增加") +
      "</small></span></div>"
    );
  };
  return (
    '<section class="panel" data-statement-day="' +
    day.date +
    '"><div class="row"><b>' +
    day.date +
    "</b><span>截至当日" +
    customerDebtLabel(day.after) +
    " <strong>" +
    readOnlyFinanceAmount(Math.abs(day.after), day.after > 0) +
    '</strong></span></div><p class="meta">' +
    [
      day.bought ? "销售 " + day.bought + " 双" : "",
      day.back ? "退货 " + day.back + " 双" : "",
      day.bought && day.back ? "净销售 " + (day.bought - day.back) + " 双" : "",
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
