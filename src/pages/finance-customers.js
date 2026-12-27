"use strict";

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
// 结余是负数时，说明要退钱给客户，不写成负的欠款
function statementBalance(label, fen) {
  return [fen < 0 ? label.replace("欠款", "应退") : label, statementMoney(Math.abs(fen)), statementDebtTone(fen)];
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
    '<div class="statement-date"><button data-use="statement.prevDay" type="button" class="secondary" data-cs-day="' +
    financeShiftDay(day, -1) +
    '" aria-label="前一天">‹</button><label><b data-cs-title>' +
    statementDayTitle(day) +
    '</b> <span aria-hidden="true">▾</span><input type="date" id="customerStatementDate" aria-label="选择日期" max="' +
    today +
    '" value="' +
    day +
    '"></label><button data-use="statement.nextDay" type="button" class="secondary" data-cs-day="' +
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
    '<div class="row"><h2>客户对账</h2><button data-use="statement.search" type="button" class="secondary" data-cs-search aria-expanded="' +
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
    '<button data-use="statement.customer" type="button" class="statement-name" translate="no" data-customer-statement="' +
    e(x.id) +
    '" aria-label="' +
    e(x.party) +
    '"><span>' +
    e(x.party) +
    '</span><span class="name-more" aria-hidden="true"> ›</span></button>'
  );
}
// 350px 以下放不下时省略名字中间，留第一个字和尽量多的结尾，同市场的客户才分得清；读屏和详情仍是全名
function fitStatementNames() {
  if (!root.querySelector("[data-statement-customers]")) {
    statementNamesWatch?.disconnect(); // 离开这一页就停
    return;
  }
  const pen = document.createElement("canvas").getContext("2d");
  for (const button of root.querySelectorAll("[data-statement-customers] [data-customer-statement]")) {
    const full = [...button.getAttribute("aria-label")],
      name = button.firstElementChild,
      { fontWeight, fontSize, fontFamily } = getComputedStyle(button),
      room = button.clientWidth - 1,
      fits = (text) => pen.measureText(text).width <= room;
    let text = full.join("");
    pen.font = fontWeight + " " + fontSize + " " + fontFamily; // 用了等宽数字，合写的 font 是空的
    if (innerWidth <= 350 && full.length > 2 && !fits(text)) {
      let keep = 1;
      while (keep + 2 < full.length && fits(full[0] + "…" + full.slice(-keep - 1).join(""))) keep++;
      text = full[0] + "…" + full.slice(-keep).join("");
    }
    if (name.textContent !== text) name.textContent = text;
  }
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
    box(
      statementAdded(total) < 0 ? "欠款减少" : "新增欠款",
      statementMoney(Math.abs(statementAdded(total))),
      statementDebtTone(statementAdded(total)),
    ) +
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
        "><summary data-use=statement.idle>当日无往来、仍有余额的客户（" +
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
      opening: before?.closing ?? 0,
      closing: before?.closing ?? 0,
      days: [],
      events: [],
    };
  for (const k of ["sales", "bought", "returned", "back", "voided", "cancelled", "paid", "refunds", "began", "dropped"])
    blank[k] = 0;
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
    statementBalance(one.began ? "之前欠款（含期初）" : isToday ? "昨日欠款" : "上日欠款", one.opening).slice(0, 2),
    [word + "销售", statementPair(one.sales, one.bought)],
    [word + "退货", statementPair(one.returned, one.back), "is-return"],
    ...(one.voided || one.cancelled ? [[word + "取消", statementPair(one.voided, one.cancelled)]] : []),
    ["净销售", statementPair(...statementNet(one))],
    ...(one.dropped ? [["期初作废", statementMoney(one.dropped)]] : []),
    [word + "收款", statementMoney(one.paid), "is-paid"],
    [word + "退款", statementMoney(one.refunds)],
    [
      statementAdded(one) < 0 ? "欠款减少" : "新增欠款",
      statementMoney(Math.abs(statementAdded(one))),
      statementDebtTone(statementAdded(one)),
    ],
    statementBalance(word + "结余欠款", one.closing),
  ];
}

function statementEventName(x) {
  return (
    { new: "销售", paid: "收款", refund: "退款", kept: "退货差额" }[x.type] ||
    (x.kind === "return"
      ? "退货"
      : x.type === "opening"
        ? "期初欠款"
        : x.label === "期初作废冲减"
          ? "期初作废"
          : "取消")
  );
}

function customerStatementDetail(book, day, today) {
  const back = '<button data-use="statement.back" type="button" class="secondary" data-customer-statement="">‹ 全部客户</button>',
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
    (day === today ? "" : "到今天为止 · ") +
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
                  (write ? " " + btn("statement.refund", "登记退款", "refund:" + x.id) : "") +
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
              (write ? btn("statement.approveReturn", "确认收到鞋", "approve:" + r.id) : "") +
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
          '><td><button data-use="statement.day" type="button" class="statement-name" data-cs-day="' +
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
          (x.closing < 0 ? "应退 " : "") +
          statementMoney(Math.abs(x.closing)) +
          "</td></tr>" +
          (x.refunds || x.voided || x.began || x.dropped
            ? '<tr class="statement-extra"><td colspan="5">' +
              [
                x.began ? "期初欠款 " + statementMoney(x.began) : "",
                x.dropped ? "期初作废 " + statementMoney(x.dropped) : "",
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
      ? '<button data-use="statement.more" type="button" class="secondary" data-statement-more>显示更多</button>'
      : "") +
    customerStatementNote(unknown) +
    '<div class="statement-actions"><button data-use="statement.share" type="button" class="secondary statement-share" data-statement-share>分享对账单</button><button data-use="statement.receipt" type="button" data-statement-receipt' +
    (write && more.unpaid.length ? "" : " disabled") +
    ">登记收款</button></div>"
  );
}

// 只有一张没结清的单就直接收；有几张时先选是哪一张
function chooseStatementReceipt(unpaid) {
  if (unpaid.length === 1) return openCustomerReceipt(unpaid[0].id);
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>选择收款的销售单</h2>' +
    btn("statement.pickClose", "关闭", "close") +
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
          '</td><td><button data-use="statement.pickReceipt" type="button" data-pick-receipt="' +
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
    open = () => {
      root.querySelectorAll("[data-customer-statement]").forEach(
        (button) =>
          (button.onclick = () => {
            go({ id: button.dataset.customerStatement, history: 7 });
            scrollTo(0, 0);
          }),
      );
      const table = root.querySelector("[data-statement-customers]");
      statementNamesWatch ??= new ResizeObserver(fitStatementNames);
      statementNamesWatch.disconnect(); // 重画后不再看旧表
      if (table) statementNamesWatch.observe(table); // 出现时和转屏时各算一次
    };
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
