"use strict";

// 对账 → 客户对账。先列出所有客户，点进去看每天买、退、收、欠。
const customerStatementUI = { id: "", when: "month", from: "", to: "", search: "" };

function customerDebtLabel(amount) {
  return amount < 0 ? "应退客户" : "客户欠款";
}

function renderCustomerStatement(book, today) {
  const { from, to, html } = financeDateControls(customerStatementUI, today),
    { customers, unknown, more } = buildCustomerStatement(d, book, { from, to }),
    one = customers.find((x) => x.id === customerStatementUI.id);
  if (customerStatementUI.id) return customerStatementDetail(one, unknown, html, more(customerStatementUI.id));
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

function customerStatementLine(title, goods, money, note, actions) {
  return (
    '<div class="finance-preview-line" data-statement-line><span><b>' +
    title +
    "</b>" +
    goods.map((g) => '<br><small translate="no">' + e(g.name + "　" + g.sizes) + "</small>").join("") +
    "</span><span><strong>" +
    money +
    "</strong><br><small>" +
    note +
    "</small></span></div>" +
    (actions ? '<div class="actions" data-statement-actions>' + actions + "</div>" : "")
  );
}

function customerReceiptButton(saleId, left) {
  return left > 0 && canWriteReceiptAudit()
    ? '<button type="button" data-record-receipt="' + e(saleId) + '">登记收款</button>'
    : "";
}

function customerStatementDetail(x, unknown, dates, more) {
  const back = '<button type="button" class="secondary" data-customer-statement="">‹ 全部客户</button>';
  if (!x) return back + dates + '<p class="finance-preview-empty">所选日期内无往来，也无欠款。</p>';
  const mine = unknown.filter((u) => u.party === x.party),
    tile = (label, amount, qty) =>
      '<div class="tile"><span>' +
      label +
      "</span><strong>" +
      readOnlyFinanceAmount(amount) +
      "</strong>" +
      (qty === undefined ? "" : "<small>" + qty + " 双</small>") +
      "</div>",
    // 平时是 0 的几项，有数才写，保证每一项加减起来正好是客户欠款
    others = [
      ["上期欠款", x.opening],
      ["取消订单", x.voided],
      ["退款", x.refunds],
    ].filter(([, amount]) => amount);
  return (
    back +
    '<div class="row" data-statement-head><h2 translate="no">' +
    e(x.party) +
    "</h2><span>" +
    customerDebtLabel(x.closing) +
    "<br><strong>" +
    readOnlyFinanceAmount(Math.abs(x.closing), x.closing > 0) +
    "</strong></span></div>" +
    '<div class="finance-grid" data-customer-totals style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
    tile("销售", x.sales, x.bought) +
    tile("退货", x.returned, x.back) +
    tile("收款", x.paid) +
    "</div>" +
    (others.length
      ? '<p class="meta">' +
        others.map(([label, amount]) => label + " " + readOnlyFinanceAmount(amount)).join(" · ") +
        "</p>"
      : "") +
    dates +
    (more.waiting.length
      ? '<section class="panel" data-statement-waiting><b>退货待确认收货（未计入）</b>' +
        more.waiting
          .map((r) =>
            customerStatementLine(
              "退货 " + r.qty + " 双",
              r.goods,
              "未计入",
              r.date,
              canWriteReceiptAudit() ? btn("确认收到鞋", "approve:" + r.id) : "",
            ),
          )
          .join("") +
        "</section>"
      : "") +
    (x.days.length
      ? [...x.days].reverse().map(customerStatementDay).join("") // 最近的一天在最上面
      : '<p class="finance-preview-empty">所选日期内无销售和收款，欠款为上期结转。</p>') +
    (more.earlier.length
      ? '<section class="panel" data-statement-earlier><b>上期未结清的销售单</b>' +
        more.earlier
          .map((o) =>
            customerStatementLine(
              readOnlyProfitLink("sale", { id: o.id }, orderNumber(get(d, "sales", o.id))),
              [],
              "未收 " + readOnlyFinanceAmount(o.left, true),
              o.date,
              customerReceiptButton(o.id, o.left),
            ),
          )
          .join("") +
        "</section>"
      : "") +
    customerStatementNote(mine)
  );
}

function customerStatementDay(day) {
  const line = (x) => {
    const money = readOnlyFinanceAmount(Math.abs(x.movement)),
      effect = x.movement < 0 ? "欠款减少" : "欠款增加",
      original = readOnlyProfitLink(x.kind, { id: x.id }, "查看原单");
    if (x.type === "new")
      return customerStatementLine(
        "销售 " + x.bought + " 双" + (x.returned ? "（已退 " + x.returned + " 双）" : ""),
        x.goods,
        money,
        x.void
          ? "已取消"
          : x.left > 0
            ? "未收 " + readOnlyFinanceAmount(x.left, true)
            : x.left < 0
              ? "应退 " + readOnlyFinanceAmount(-x.left)
              : "已结清",
        original + customerReceiptButton(x.id, x.void ? 0 : x.left),
      );
    if (x.type === "credit" && x.kind === "return") {
      const refund = returnRefundInfo(d, x.id);
      return customerStatementLine(
        "退货 " + x.back + " 双",
        x.goods,
        money,
        effect + (refund.canRecord ? "<br>待退款 " + readOnlyFinanceAmount(cents(refund.due)) : ""),
        original + (refund.canRecord && canWriteReceiptAudit() ? btn("登记退款", "refund:" + x.id) : ""),
      );
    }
    const title = { paid: "收款", refund: "退款", kept: "退货差额" }[x.type] || x.label;
    return customerStatementLine(title + (x.cancelled ? " " + x.cancelled + " 双" : ""), [], money, effect, "");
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
    "</strong></span></div>" +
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
  root
    .querySelectorAll("[data-statement-actions] [data-record-receipt]")
    .forEach((button) => (button.onclick = () => openCustomerReceipt(button.dataset.recordReceipt)));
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
