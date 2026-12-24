"use strict";
// pages/logistics
// 物流登记窗口。从发货页或业务详情打开；没指定销售单时先选一张。
function logisticsSaleOptions(saleId) {
  const customers = new Map(d.customers.map((c) => [c.id, c.name])),
    pairs = groupRows(d.sale_lines, "sale_id");
  return d.sales
    .filter((s) => s.id === saleId || (canRegisterLogistics(s) && !s.logistics))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 200)
    .map(
      (s) =>
        '<option value="' +
        e(s.id) +
        '"' +
        (s.id === saleId ? " selected" : "") +
        ">" +
        e(
          [customers.get(s.customer_id), orderNumber(s), pairs(s.id).reduce((n, l) => n + l.qty, 0) + " 双"].join(
            " · ",
          ),
        ) +
        "</option>",
    )
    .join("");
}

function logisticsRows(row) {
  const money = (fen) => (fen === undefined ? "—" : "¥" + statementMoney(fen));
  return [
    ["登记日期", row.date],
    ...LOGISTICS_TEXT.map(([key, name]) => [name, row[key]]),
    ["件数", row.pieces ? row.pieces + " 件" : ""],
    [
      "寄付/到付",
      "prepaid_fen" in row || "collect_fen" in row ? money(row.prepaid_fen) + " / " + money(row.collect_fen) : "",
    ],
  ].filter(([, value]) => value);
}

function openLogistics(saleId = "") {
  if (!ownerMode() || saving) return;
  const sale = d.sales.find((s) => s.id === saleId),
    options = logisticsSaleOptions(saleId);
  if (!options) return appAlert("没有可登记物流的销售单。");
  if (sale && !canRegisterLogistics(sale)) return appAlert("已取消的订单不能登记物流");
  const saved = sale?.logistics || null,
    first = saved || (sale ? logisticsDefaults(d, saleId) : { goods: "鞋" }),
    input = (key, attributes = "") =>
      '<input name="' + key + '" value="' + e(first[key] ?? "") + '" autocomplete="off" ' + attributes + ">",
    text = Object.fromEntries(
      LOGISTICS_TEXT.map(([key, name, max]) => [
        key,
        "<label><span>" +
          name +
          "</span>" +
          input(key, 'maxlength="' + max + '"' + (key === "phone" ? ' type="tel"' : "")) +
          "</label>",
      ]),
    ),
    fee = (key, name) =>
      '<input name="' +
      key +
      '" type="number" inputmode="decimal" min="0" step="0.01" placeholder="' +
      name +
      '" aria-label="' +
      name +
      '（元）" value="' +
      (first[key + "_fen"] === undefined ? "" : statementMoney(first[key + "_fen"])) +
      '">';
  dlg.innerHTML =
    '<form class="logistics-form" novalidate><div class="row"><h2 tabindex="-1" autofocus>物流登记</h2><input name="date" type="date" aria-label="登记日期" max="' +
    fdate(new Date()) +
    '" value="' +
    e(first.date || fdate(new Date())) +
    '"></div>' +
    (mode === "demo" ? '<p class="notice">体验数据所有人可见，请勿填写真实姓名、电话或上传真实物流单。</p>' : "") +
    '<label class="logistics-sale"><span>关联销售单</span><select name="sale"' +
    (sale ? " disabled" : "") +
    ">" +
    (sale ? "" : '<option value="">请选择</option>') +
    options +
    '</select></label><div class="logistics-photo-actions"><label class="secondary">拍照<input type="file" accept="image/*" capture="environment" data-logistics-photo></label><label class="secondary">相册导入<input type="file" accept="image/*" multiple data-logistics-photo></label></div><div class="logistics-photos" data-logistics-photos></div>' +
    text.carrier +
    text.goods_no +
    text.recipient +
    text.phone +
    text.from +
    text.to +
    text.goods +
    "<label><span>件数</span>" +
    input("pieces", 'type="number" inputmode="numeric" min="1" step="1"') +
    '</label><div class="logistics-fee"><span>寄付/到付（元）</span>' +
    fee("prepaid", "寄付") +
    fee("collect", "到付") +
    "</div>" +
    text.tracking_no +
    text.note +
    '<p class="meta">运费只作登记，不计入欠款和毛利。' +
    (mode === "demo" ? "" : "照片加密保存。") +
    '</p><p class="notice" role="status" hidden></p><div class="logistics-buttons">' +
    btn("取消", "close") +
    '<button type="submit">保存登记</button></div></form>';
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    strip = form.querySelector("[data-logistics-photos]"),
    old = sale ? d.attachments.filter((a) => a.business_type === "logistics" && a.business_id === saleId) : [],
    removed = [],
    photos = [];
  const report = (message) => {
    showMessage(status, message);
  };
  const drawPhotos = () => {
    const kept = old.filter((a) => !removed.includes(a.id));
    strip.innerHTML =
      '<p class="meta">原始照片 ' +
      (kept.length + photos.length) +
      " / " +
      LOGISTICS_PHOTOS +
      "</p>" +
      kept
        .map(
          (a) =>
            "<figure>" +
            attachmentPhotoTag(a, "photo") +
            '<button type="button" class="secondary" data-drop-old="' +
            e(a.id) +
            '">移除</button></figure>',
        )
        .join("") +
      photos
        .map(
          (photo, i) =>
            '<figure><img class="photo" alt="物流照片" src="' +
            photo +
            '"><button type="button" class="secondary" data-drop-new="' +
            i +
            '">移除</button></figure>',
        )
        .join("");
    strip
      .querySelectorAll("[data-drop-old]")
      .forEach((b) => (b.onclick = () => (removed.push(b.dataset.dropOld), drawPhotos())));
    strip
      .querySelectorAll("[data-drop-new]")
      .forEach((b) => (b.onclick = () => (photos.splice(Number(b.dataset.dropNew), 1), drawPhotos())));
  };
  drawPhotos();
  form.querySelectorAll("[data-logistics-photo]").forEach(
    (picker) =>
      (picker.onchange = async () => {
        report("");
        for (const file of [...picker.files]) {
          if (old.length - removed.length + photos.length >= LOGISTICS_PHOTOS) {
            report("照片最多 " + LOGISTICS_PHOTOS + " 张");
            break;
          }
          try {
            // 物流单上的字小，比商品照片存得清楚些；加密后不能超过数据库每张 40 万字符。体验空间小，仍按商品照片存
            photos.push(await (mode === "demo" ? photoData(file) : photoData(file, 1100, 0.5, 29e4)));
          } catch (err) {
            report(err.message);
          }
        }
        picker.value = "";
        if (form.isConnected) drawPhotos();
      }),
  );
  const chooser = form.elements.sale;
  // 选好销售单后带出收货人等，已经手填的不覆盖
  const typed = new Set();
  form.addEventListener("input", (ev) => typed.add(ev.target.name));
  chooser.onchange = () => {
    if (!chooser.value) return;
    for (const [key, value] of Object.entries(logisticsDefaults(d, chooser.value)))
      if (!typed.has(key)) form.elements[key].value = value;
    fillFromWarehouse(chooser.value);
  };
  // 库房发货时填过的公司、单号，直接带过来
  async function fillFromWarehouse(id) {
    if (saved || !(mode === "demo" || (mode === "cloud" && warehouseDesk.enabled))) return;
    try {
      const x = (await requestOwnerShipmentLogistics("search_logistics", {}))?.[id];
      if (!x || !form.isConnected) return;
      for (const key of ["carrier", "tracking_no"]) if (x[key] && !typed.has(key)) form.elements[key].value = x[key];
    } catch {} // 读不到就手填
  }
  if (sale) fillFromWarehouse(saleId);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const target = saleId || chooser.value,
      values = Object.fromEntries(
        [...form.elements].filter((x) => x.name && x.name !== "sale").map((x) => [x.name, x.value]),
      );
    if (!target) return report("请选择关联销售单");
    const submit = form.querySelector("[type=submit]");
    if (submit.disabled) return;
    submit.disabled = true;
    report("正在保存…");
    const ok = await act(
      () => saveLogistics(d, target, values, { photos, removed, expected: saved }),
      report,
      () => {},
    );
    if (ok) dlg.close();
    else if (submit.isConnected) submit.disabled = false;
  };
  if (!dlg.open) {
    rememberScreen();
    dlg.showModal();
  }
  dlg.scrollTop = 0;
}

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

// pages/finance-profit
// 对账 → 毛利。同型号同颜色合成一行，点型号看各尺码和每一笔。
const profitView = { item: "", sort: "revenue", direction: "descending", limit: 30 };

const PROFIT_COLUMNS = [
  ["name", "商品/尺码", (x) => x.name],
  ["qty", "双数", (x) => x.qty],
  ["revenue", "销售额", (x) => x.revenue],
  ["cost", "成本", (x) => x.cost],
  ["margin", "毛利", (x) => x.margin],
];

function profitTone(fen) {
  return fen < 0 ? "is-debt" : "is-paid";
}

function profitRate(revenue, margin) {
  return revenue > 0 ? ((margin / revenue) * 100).toFixed(2) + "%" : "—";
}

// 按 keyOf 合并；退货是负数，直接抵掉
function groupProfitRows(rows, keyOf) {
  const groups = new Map();
  for (const r of rows) {
    const key = keyOf(r);
    if (!groups.has(key)) groups.set(key, { key, qty: 0, back: 0, revenue: 0, cost: 0, margin: 0, rows: [] });
    const g = groups.get(key);
    g.qty += r.returned ? -r.qty : r.qty;
    if (r.returned) g.back += r.qty;
    for (const k of ["revenue", "cost", "margin"]) g[k] = addCents(g[k], r[k]);
    g.rows.push(r);
  }
  return [...groups.values()];
}

function profitSizes(rows) {
  return [...new Set(rows.map((r) => String(r.size)))].sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));
}

function profitItems(rows) {
  return groupProfitRows(rows, (r) => JSON.stringify([r.sku, r.color])).map((g) => ({
    ...g,
    name: [g.rows[0].sku, g.rows[0].color].join(" "),
    sku: g.rows[0].sku || "未记录",
    color: g.rows[0].color,
    sizes: profitSizes(g.rows),
  }));
}

function profitTotals(rows, kept) {
  const all = groupProfitRows(rows, () => "")[0] || { revenue: 0, cost: 0, margin: 0 };
  const box = (label, value, tone, mark = "") =>
    "<div><span>" + label + '</span><strong class="' + tone + '"' + mark + ">" + value + "</strong></div>";
  return (
    '<div class="statement-totals profit-totals" data-profit-totals>' +
    box("销售额", statementMoney(all.revenue), "") +
    box("总成本", statementMoney(all.cost), "") +
    box("毛利", statementMoney(all.margin), profitTone(all.margin), " data-profit-value") +
    '<p><span>毛利率</span><b class="' +
    profitTone(all.margin) +
    '">' +
    profitRate(all.revenue, all.margin) +
    "</b></p>" +
    (kept ? "<p><span>退货差额（店铺收入，不计入毛利）</span><b>" + statementMoney(kept) + "</b></p>" : "") +
    "</div>"
  );
}

function renderProfit(book, state, today) {
  const { from, to, html } = financeDateControls(state, today),
    period = financePeriod(book, from, to), // 毛利按发货和确认收货的退货计算，和收没收到钱无关
    rows = financeProfitTrace(d, period);
  if (profitView.item) return renderProfitItem(rows, html);
  const column = PROFIT_COLUMNS.find(([key]) => key === profitView.sort) || PROFIT_COLUMNS[2],
    items = profitItems(rows).sort(
      (a, b) =>
        compareReadOnlyProfitValues(column[2](a), column[2](b), profitView.direction) ||
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    ),
    arrow = profitView.direction === "ascending" ? " ↑" : " ↓",
    shown = items.slice(0, profitView.limit);
  return (
    html +
    profitTotals(rows, period.returnKept) +
    estimatedCostNote(d, period) +
    '<div class="row"><h3>毛利明细</h3>' +
    (items.length
      ? '<button type="button" class="statement-name" data-profit-direction aria-label="切换升降序">' +
        column[1] +
        arrow +
        "</button>"
      : "") +
    "</div>" +
    (items.length
      ? '<table class="statement-table" data-profit-items><thead><tr>' +
        PROFIT_COLUMNS.map(
          ([key, label]) =>
            "<th" +
            (key === column[0] ? ' aria-sort="' + profitView.direction + '"' : "") +
            '><button type="button" class="statement-name" data-profit-sort="' +
            key +
            '">' +
            label +
            "</button></th>",
        ).join("") +
        "</tr></thead><tbody>" +
        shown
          .map(
            (x) =>
              '<tr><td><button type="button" class="statement-name" data-profit-item="' +
              e(x.key) +
              '"><span translate="no">' +
              e(x.sku) +
              '</span> ›<br><small translate="no">' +
              e([x.color, x.sizes.join("、")].filter(Boolean).join("/")) +
              "</small></button>" +
              (x.back ? '<br><small class="is-return">含退货 ' + x.back + " 双</small>" : "") +
              "</td><td>" +
              x.qty +
              "</td><td>" +
              statementMoney(x.revenue) +
              "</td><td>" +
              statementMoney(x.cost) +
              '</td><td class="' +
              profitTone(x.margin) +
              '">' +
              statementMoney(x.margin) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>" +
        (items.length > shown.length
          ? '<button type="button" class="secondary" data-profit-more>显示更多</button>'
          : "")
      : '<p class="finance-preview-empty">所选日期内无已发货或已收货退货的记录。</p>') +
    '<p class="meta">仅计算已发货及已收货退货，不含房租、人工等费用。</p>'
  );
}

function renderProfitItem(rows, dates) {
  const mine = rows.filter((r) => JSON.stringify([r.sku, r.color]) === profitView.item),
    [sku, color] = JSON.parse(profitView.item),
    back = '<button type="button" class="secondary" data-profit-item="">‹ 全部商品</button>',
    title =
      '<h2 class="statement-title" translate="no">' + e([sku || "未记录", color].filter(Boolean).join(" · ")) + "</h2>",
    each = (value) => (value == null ? "未记录" : statementMoney(cents(value)));
  if (!mine.length)
    return back + title + dates + '<p class="finance-preview-empty">所选日期内无已发货或已收货退货的记录。</p>';
  const sizes = groupProfitRows(mine, (r) => String(r.size)).sort((a, b) =>
    a.key.localeCompare(b.key, "zh-CN", { numeric: true }),
  );
  return (
    back +
    title +
    dates +
    profitTotals(mine, 0) +
    '<h3>尺码明细</h3><table class="statement-table" data-profit-sizes><thead><tr><th>尺码</th><th>双数</th><th>销售额</th><th>成本</th><th>毛利</th></tr></thead><tbody>' +
    sizes
      .map(
        (x) =>
          '<tr><td translate="no">' +
          e(x.key) +
          "</td><td>" +
          x.qty +
          "</td><td>" +
          statementMoney(x.revenue) +
          "</td><td>" +
          statementMoney(x.cost) +
          '</td><td class="' +
          profitTone(x.margin) +
          '">' +
          statementMoney(x.margin) +
          "</td></tr>",
      )
      .join("") +
    '</tbody></table><h3>每笔记录</h3><table class="statement-table" data-profit-records><thead><tr><th>日期</th><th>尺码/双数</th><th>每双售价</th><th>每双成本</th><th>毛利</th><th>原单</th></tr></thead><tbody>' +
    mine
      .map(
        (r) =>
          "<tr><td>" +
          fdate(r.date).slice(5).replace("-", "/") +
          (r.returned ? '<br><small class="is-return">退货</small>' : "") +
          "</td><td>" +
          e(r.size) +
          "/" +
          (r.returned ? -r.qty : r.qty) +
          "</td><td>" +
          each(r.priceEach) +
          "</td><td>" +
          each(r.costEach) +
          '</td><td class="' +
          profitTone(r.margin) +
          '">' +
          statementMoney(r.margin) +
          "</td><td>" +
          (r.returned
            ? readOnlyProfitLink("return", r.returnDoc, "退货") + " " + readOnlyProfitLink("sale", r.sale, "销售")
            : readOnlyProfitLink("sale", r.sale, "销售") || "待核") +
          " " +
          (readOnlyProfitLink("purchase", r.purchase, "进货") || "进货待核") +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}

function wireProfit() {
  if (readOnlyFinanceState.tab !== "profit") return;
  const on = (selector, change) =>
    root.querySelectorAll(selector).forEach(
      (button) =>
        (button.onclick = () => {
          change(button);
          renderTestFinanceReadOnly();
        }),
    );
  const flip = () => (profitView.direction = profitView.direction === "ascending" ? "descending" : "ascending");
  on("[data-profit-direction]", flip);
  on("[data-profit-sort]", (button) => {
    if (profitView.sort === button.dataset.profitSort) return flip();
    profitView.sort = button.dataset.profitSort;
    profitView.direction = profitView.sort === "name" ? "ascending" : "descending"; // 金额先看大的
  });
  on("[data-profit-more]", () => (profitView.limit += 50));
  on("[data-profit-item]", (button) => {
    profitView.item = button.dataset.profitItem;
    scrollTo(0, 0);
  });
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
    "</div>" +
    mallTile() +
    '<div class="row home-pending-head"><h2>待发货订单</h2>' +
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
          '<small class="home-order-date">开单 ' +
          e(beijingDateKey(order.created_at).slice(5)) +
          '</small></span><span class="home-order-qty">' +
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
    showMessage(status, "正在保存…");
    try {
      showMessage(status, await work(), "ok");
      target.reset();
      await refresh().catch(() => {});
    } catch (err) {
      showMessage(status, err.message);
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

// pages/mall
// 客户商城（店主这边）：接客户订单、选哪些鞋对外展示。目前只接测试区。
function mallCall(name, body = {}) {
  return V3Demo.rpc("inventory_v3_mall_admin_" + name, body);
}

function mallLink() {
  return new URL("./shop.html", location.href.split(/[?#]/)[0]).href;
}

function mallPending() {
  return mallDesk.orders.filter((o) => o.status === "pending" || o.status === "accepting").length;
}

function mallTile() {
  return mode !== "demo" || !mallDesk.loaded
    ? ""
    : '<button type="button" class="tile home-stat mall-home" data-action="mall"><span>客户商城</span><strong>待接单 ' +
        mallPending() +
        ' 单<i aria-hidden="true">›</i></strong></button>';
}

async function mallRead() {
  const row = await mallCall("read");
  if (mode !== "demo") return;
  const next = JSON.stringify(row),
    changed = next !== mallDesk.seen;
  Object.assign(mallDesk, {
    loaded: true,
    error: "",
    seen: next,
    readAt: Date.now(),
    items: row.items,
    orders: row.orders,
    revision: row.revision,
  });
  if (changed && !saving && !isEditing() && ["home", "mall"].includes(screen)) refreshView();
}

// 账本有变动就把可订双数和发货进度发上去；做到一半的接单在这里补完
async function mallSettle(force = false) {
  const revision = V3Demo.revision();
  if (!revision || !mallDesk.loaded) return false;
  if (!mallDesk.items.length && !mallDesk.orders.length) return true;
  if (force || mallDesk.revision !== revision) {
    const result = await mallCall("publish", {
      p_revision: revision,
      p_stock: mallStockRows(d, mallDesk.items),
      p_progress: mallProgress(d, mallDesk.orders),
    });
    if (result.status !== "saved") return false;
    mallDesk.revision = revision;
  }
  let finished = false;
  for (const order of mallDesk.orders.filter((o) => o.status === "accepting")) {
    const made = mallSaleOf(d, order.id);
    if (!made) continue;
    const result = await mallCall("finish", { p_order: order.id, p_sale_id: made.id, p_sale_no: orderNumber(made) });
    if (result.status !== "accepted") return false;
    finished = true;
  }
  if (finished) {
    await mallRead();
    return mallSettle(true); // 把刚接的单的进度也发给客户
  }
  return true;
}

async function mallTick() {
  if (mode !== "demo" || document.hidden || saving || syncing || mallDesk.busy || !d) return;
  const watching = ["home", "mall"].includes(screen),
    due = !mallDesk.loaded || (watching && Date.now() - mallDesk.readAt > 15e3),
    changed = mallDesk.loaded && V3Demo.revision() && V3Demo.revision() !== mallDesk.revision;
  if (!due && !changed) return;
  mallDesk.busy = true;
  try {
    if (due || changed) await mallRead();
    await mallSettle();
  } catch (err) {
    mallDesk.error = err.message;
    mallDesk.readAt = Date.now();
  } finally {
    mallDesk.busy = false;
  }
}

// 用户点了按钮：等后台那一次结束再做
async function mallExclusive(work) {
  for (let i = 0; mallDesk.busy && i < 100; i++) await new Promise((ok) => setTimeout(ok, 100));
  mallDesk.busy = true;
  try {
    return await work();
  } finally {
    mallDesk.busy = false;
  }
}

function mallOrderState(order) {
  if (order.status === "accepted") return mallSaleOf(d, order.id)?.status || "已接单";
  return {
    pending: "待接单",
    accepting: "接单未完成",
    rejected: "未接单",
    cancelled: "客户已取消",
    expired: "超时已释放",
  }[order.status];
}

function mallOrderLines(order) {
  return (
    '<ul class="mall-lines">' +
    order.lines
      .map(
        (l) =>
          "<li><span>" +
          e([l.brand, l.sku, l.color].filter(Boolean).join(" · ")) +
          "</span><span>" +
          e(l.size) +
          " 码 × " +
          l.qty +
          " 双</span><b>¥" +
          statementMoney(l.price_fen * l.qty) +
          "</b></li>",
      )
      .join("") +
    "</ul>"
  );
}

function mallOrderCard(order) {
  const open = order.status === "pending" || order.status === "accepting",
    made = mallSaleOf(d, order.id),
    pairs = order.lines.reduce((n, l) => n + l.qty, 0),
    hours = Math.max(0, Math.ceil((new Date(order.expires_at) - Date.now()) / 36e5));
  return (
    '<article class="record mall-order"><div class="row"><h3>' +
    e(order.customer) +
    '</h3><span class="status' +
    (open ? " pending" : "") +
    '">' +
    mallOrderState(order) +
    '</span></div><p class="meta">' +
    e(order.no) +
    " · " +
    e(dt(order.created_at).slice(5, 16)) +
    (order.status === "pending" ? " · 库存保留还剩约 " + hours + " 小时" : "") +
    "</p>" +
    mallOrderLines(order) +
    '<p class="mall-total">共 ' +
    pairs +
    " 双，合计 <b>¥" +
    statementMoney(order.total_fen) +
    '</b></p><p class="meta">收货：' +
    e([order.recipient, order.phone, order.address].join("，")) +
    "</p>" +
    (order.note ? '<p class="meta">客户备注：' + e(order.note) + "</p>" : "") +
    (order.reason ? '<p class="meta">未接单原因：' + e(order.reason) + "</p>" : "") +
    '<div class="actions">' +
    (open ? btn("接单", "mall-accept:" + order.id, "") + (made ? "" : btn("不接单", "mall-reject:" + order.id)) : "") +
    (made ? btn("查看销售单", "detail:sale:" + made.id) : "") +
    "</div></article>"
  );
}

function mallItemRow(color, item) {
  const state = !item ? "未展示" : !item.listed ? "已下架" : item.orderable ? "展示中" : "展示中 · 暂停订货";
  return (
    '<button type="button" class="mall-item-row" data-action="mall-item:' +
    e(encodeURIComponent(color.key)) +
    '"><span><b>' +
    e([color.brand, color.sku, color.color].filter(Boolean).join(" · ")) +
    "</b><small>可用 " +
    color.qty +
    " 双" +
    (item ? " · 售价 ¥" + statementMoney(item.price_fen) + (item.photo_version ? "" : " · 没有照片") : "") +
    '</small></span><span class="status' +
    (item?.listed ? "" : " mall-off") +
    '">' +
    state +
    "</span></button>"
  );
}

function mallPage() {
  if (mode !== "demo" || !mallDesk.loaded) {
    root.innerHTML =
      head("客户商城") +
      '<p class="notice" role="status">' +
      e(
        mode !== "demo"
          ? "客户商城正在测试区试用，正式账套还没有开放。请退出后点「免登录体验」试用。"
          : mallDesk.error || "正在读取客户商城…",
      ) +
      "</p>";
    void mallTick();
    return;
  }
  const items = new Map(mallDesk.items.map((i) => [i.product_id + "\n" + i.color, i])),
    waiting = mallPending(),
    listed = mallDesk.items.filter((i) => i.listed).length,
    tab = mallDesk.tab;
  let body;
  if (tab === "orders") {
    const rank = (o) => (o.status === "pending" || o.status === "accepting" ? 0 : 1),
      orders = [...mallDesk.orders].sort((a, b) => rank(a) - rank(b));
    body = orders.length
      ? orders.map(mallOrderCard).join("")
      : '<div class="empty">还没有客户订单。把客户链接发给客户就能下单。</div>';
  } else {
    const colors = mallColors(d)
      .filter((c) => items.has(c.key) || c.qty > 0)
      .sort(
        (a, b) =>
          Number(!!items.get(b.key)?.listed) - Number(!!items.get(a.key)?.listed) ||
          a.sku.localeCompare(b.sku, "zh-CN"),
      );
    body =
      '<label class="mall-search">查找型号、品牌或颜色<input type="search" id="mallSearch" autocomplete="off"></label><p class="meta">点一款鞋，设定售价、照片和是否展示。没有选中的鞋，客户看不到。</p><div class="mall-items">' +
      (colors.map((c) => mallItemRow(c, items.get(c.key))).join("") || '<div class="empty">没有找到有库存的鞋</div>') +
      "</div>";
  }
  root.innerHTML =
    head("客户商城") +
    '<div class="mall-share"><p class="notice">测试区：所有人都能看到这里的订单，请勿填写真实姓名、电话和地址。订单 7 天后自动删除。</p><div class="actions">' +
    btn("复制客户链接", "mall-copy", "") +
    '<a class="mall-open" href="' +
    e(mallLink()) +
    '" target="_blank" rel="noopener">打开客户页面</a></div></div><div class="mall-tabs" role="group" aria-label="客户商城">' +
    [
      ["orders", "客户订单（待接单 " + waiting + "）"],
      ["items", "展示商品（" + listed + "）"],
    ]
      .map(
        ([key, name]) =>
          '<button type="button" data-action="mall-tab:' +
          key +
          '" aria-pressed="' +
          String(tab === key) +
          '" class="' +
          (tab === key ? "" : "secondary") +
          '">' +
          name +
          "</button>",
      )
      .join("") +
    "</div>" +
    (mallDesk.error ? '<p class="notice" role="status">' + e(mallDesk.error) + "</p>" : "") +
    body;
  const search = document.getElementById("mallSearch");
  if (search)
    search.oninput = () => {
      const wanted = search.value.trim().toLowerCase();
      for (const row of root.querySelectorAll(".mall-item-row"))
        row.hidden = !row.querySelector("b").textContent.toLowerCase().includes(wanted);
    };
}

async function mallCopy(button) {
  const link = mallLink();
  try {
    await navigator.clipboard.writeText(link);
    button.textContent = interfaceLanguage.translate("已复制，可发给客户");
  } catch (err) {
    window.prompt(interfaceLanguage.translate("请长按复制客户链接"), link);
  }
}

function mallDialog(title, body, submit) {
  dlg.innerHTML =
    '<form class="mall-form" novalidate><div class="row"><h2 tabindex="-1" autofocus>' +
    title +
    "</h2>" +
    btn("关闭", "close") +
    "</div>" +
    body +
    '<p class="notice" role="status" hidden></p><div class="actions"><button type="submit">' +
    submit +
    "</button></div></form>";
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    go = form.querySelector("[type=submit]");
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  return {
    form,
    go,
    report: (message) => {
      showMessage(status, message);
    },
  };
}

function openMallAccept(id) {
  const order = mallDesk.orders.find((o) => o.id === id);
  if (!order || saving) return;
  if (mallSaleOf(d, id)) {
    void mallExclusive(() => mallSettle(true)).catch((err) => appAlert(err.message)); // 上次销售单已生成，只差最后一步
    return;
  }
  const { sure, near } = mallCustomerMatch(d, order),
    others = d.customers.filter((c) => !c.inactive_at && !near.includes(c)),
    option = (c) =>
      '<option value="' +
      e(c.id) +
      '"' +
      (c === sure ? " selected" : "") +
      ">" +
      e([c.name, c.phone].filter(Boolean).join(" · ")) +
      "</option>";
  const { form, go, report } = mallDialog(
    "接单",
    "<p><b>" +
      e(order.customer) +
      "</b> · " +
      e(order.no) +
      "</p>" +
      mallOrderLines(order) +
      '<p class="mall-total">合计 <b>¥' +
      statementMoney(order.total_fen) +
      '</b></p><p class="meta">收货：' +
      e([order.recipient, order.phone, order.address].join("，")) +
      '</p><label>登记到哪位客户<select name="customer"><option value="">新客户</option>' +
      near.map(option).join("") +
      others.map(option).join("") +
      "</select></label>" +
      (near.length && !sure ? '<p class="notice">有姓名或电话相同的客户，请核对是不是同一位。</p>' : "") +
      '<label data-new-name>新客户名称<input name="name" maxlength="60" autocomplete="off" value="' +
      e(order.customer) +
      '"></label><label class="mall-check"><input type="checkbox" name="notify" checked> 同时通知库房配货</label><p class="meta">接单后生成销售单，占用库存。收款照旧在对账里登记。</p>',
    "确认接单",
  );
  const select = form.elements.customer,
    nameBox = form.querySelector("[data-new-name]"),
    paint = () => (nameBox.hidden = !!select.value);
  select.onchange = paint;
  paint();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    go.disabled = true;
    report("正在保存…");
    const choice = {
      customerId: select.value,
      customerName: form.elements.name.value,
      notify: form.elements.notify.checked,
    };
    try {
      if (syncPending) await syncPending.catch(() => {});
      check(!clockBlock(), clockBlock());
      acceptMallOrder(appCloneData(d), order, choice); // 先试算：库存不够或客户重名，就不锁客户的订单
      await mallExclusive(async () => {
        const claim = await mallCall("claim", { p_order: id });
        if (claim.status !== "accepting") {
          await mallRead();
          throw Error("客户已取消、已超时，或其他设备已处理这张订单。请关闭后重新核对");
        }
        let failure = "",
          saleId = "";
        if (syncPending) await syncPending.catch(() => {});
        const ok = await act(
          () => {
            saleId = acceptMallOrder(d, order, choice);
          },
          (message) => (failure = message),
          () => {},
          false,
        );
        if (!ok) {
          await mallRead();
          throw Error(failure || "没有保存，请稍后再试");
        }
        const settled = await mallRead()
          .then(() => mallSettle(true))
          .catch(() => false);
        if (!form.isConnected) return;
        dlg.innerHTML =
          '<div data-view-only><div class="row"><h2>已接单</h2>' +
          btn("关闭", "close") +
          "</div><p>已生成销售单 <b>" +
          e(orderNumber(get(d, "sales", saleId))) +
          "</b>。</p>" +
          (settled ? "" : '<p class="notice">客户那边的状态稍后自动更新。</p>') +
          '<div class="actions">' +
          btn("查看销售单", "detail:sale:" + saleId, "") +
          "</div></div>";
        if (screen === "mall") render();
      });
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function openMallReject(id) {
  const order = mallDesk.orders.find((o) => o.id === id);
  if (!order || saving) return;
  const { form, go, report } = mallDialog(
    "不接单",
    "<p><b>" +
      e(order.customer) +
      "</b> · " +
      e(order.no) +
      '</p><p>不接单后，这些鞋会重新对外展示可订。客户能看到您填写的原因。</p><label>原因（可不填）<input name="reason" maxlength="100" autocomplete="off"></label>',
    "确认不接单",
  );
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    go.disabled = true;
    try {
      await mallExclusive(async () => {
        const result = await mallCall("reject", { p_order: id, p_reason: form.elements.reason.value });
        await mallRead();
        check(result.status === "rejected", "这张订单已被处理，请关闭后重新核对");
      });
      dlg.close();
      if (screen === "mall") render();
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function openMallItem(key) {
  const color = mallColors(d).find((c) => c.key === key);
  if (!color || saving) return;
  const item = mallDesk.items.find((i) => i.product_id + "\n" + i.color === key),
    variants = new Set(color.sizes.map((s) => s.variant_id)),
    last = d.sale_lines.filter((l) => variants.has(l.variant_id)).at(-1);
  let photo; // undefined：不改；""：去掉
  const { form, go, report } = mallDialog(
    item ? "修改展示商品" : "设为展示商品",
    "<p><b>" +
      e([color.brand, color.sku, color.color].filter(Boolean).join(" · ")) +
      '</b></p><p class="meta">可用库存：' +
      e(
        color.sizes
          .filter((s) => s.qty)
          .map((s) => s.size + " 码 " + s.qty + " 双")
          .join("，") || "暂无",
      ) +
      '</p><div class="mall-photo" data-photo></div><div class="actions"><label class="secondary mall-file">选择照片<input type="file" accept="image/*" name="photo"></label><button type="button" class="secondary" data-drop hidden>去掉照片</button></div><label>对外售价（元）<input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" value="' +
      (item ? statementMoney(item.price_fen) : "") +
      '" placeholder="' +
      (last ? "最近售价 " + money(last.unit_price).toFixed(2) : "") +
      '"></label><label class="mall-check"><input type="checkbox" name="listed"' +
      (!item || item.listed ? " checked" : "") +
      '> 对客户展示</label><label class="mall-check"><input type="checkbox" name="orderable"' +
      (!item || item.orderable ? " checked" : "") +
      "> 允许客户下单</label>",
    "保存",
  );
  const box = form.querySelector("[data-photo]"),
    drop = form.querySelector("[data-drop]"),
    show = (src) => {
      box.innerHTML = src ? '<img alt="商品照片">' : '<p class="meta">还没有照片</p>';
      if (src) box.firstChild.src = src;
      drop.hidden = !src;
    };
  show("");
  if (item?.photo_version) {
    box.innerHTML = '<p class="meta">正在读取照片…</p>';
    mallCall("photo", { p_item: item.id }).then(
      (src) => box.isConnected && photo === undefined && show(src || ""),
      () => box.isConnected && photo === undefined && (box.innerHTML = '<p class="meta">照片暂时打不开</p>'),
    );
  }
  drop.onclick = () => show((photo = ""));
  form.elements.photo.onchange = async () => {
    const file = form.elements.photo.files[0];
    if (!file) return;
    go.disabled = true;
    report("正在处理照片…");
    try {
      photo = await photoData(file, 900, 0.75);
      if (box.isConnected) show(photo);
      report("");
    } catch (err) {
      report(err.message);
    }
    go.disabled = false;
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    const price = form.elements.price.value.trim();
    if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(price) || !Number(price)) return report("请填写对外售价，最多两位小数");
    go.disabled = true;
    report("正在保存…");
    try {
      await mallExclusive(async () => {
        const result = await mallCall("item", {
          p_item: {
            product_id: color.product_id,
            color: color.color,
            sku: color.sku,
            name: color.name,
            brand: color.brand,
            category: color.category,
            price_fen: cents(price),
            listed: form.elements.listed.checked,
            orderable: form.elements.orderable.checked,
            ...(photo === undefined ? {} : { photo }),
          },
        });
        check(result.status !== "full", "测试区最多展示 100 款");
        check(result.status === "saved", "没有保存，请稍后再试");
        await mallRead();
        if (!(await mallSettle(true))) mallDesk.revision = 0; // 库存数稍后自动补发
      });
      dlg.close();
      if (screen === "mall") render();
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function mallAction(name, id, button) {
  if (name === "mall") {
    route("mall");
    if (dlg.open && !saving) dlg.close();
  } else if (name === "mall-copy") void mallCopy(button);
  else if (name === "mall-tab") {
    mallDesk.tab = id;
    render();
  } else if (name === "mall-accept") openMallAccept(id);
  else if (name === "mall-reject") openMallReject(id);
  else if (name === "mall-item") openMallItem(decodeURIComponent(id));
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
      showMessage(status, message);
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
    showMessage(status, message);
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
      const priced = input.sizes.filter((s) => Number(s.qty)).map((s) => ({ qty: s.qty, cost: input.cost }));
      if (input.cost !== "" && !confirmZeroPrice(priced, "cost", "进价")) return;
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
        showMessage(note, "已保存，可以接着录下一笔。");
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
          showMessage(status, m);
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
