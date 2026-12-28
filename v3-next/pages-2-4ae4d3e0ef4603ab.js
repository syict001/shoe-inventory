"use strict";
// pages/finance-debts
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

// pages/logistics
// 物流登记窗口。从发货页或业务详情打开；没指定销售单时先选一张。
const LOGISTICS_CHOICES = 200;

// 指定了销售单就只有这一张；没指定时列还没登记的，新的在前
function logisticsSaleChoices(saleId) {
  return saleId
    ? d.sales.filter((s) => s.id === saleId)
    : d.sales
        .filter((s) => canRegisterLogistics(s) && !s.logistics)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function logisticsSaleOptions(saleId) {
  const customers = new Map(d.customers.map((c) => [c.id, c.name])),
    pairs = groupRows(d.sale_lines, "sale_id");
  return logisticsSaleChoices(saleId)
    .slice(0, LOGISTICS_CHOICES)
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

/** 发货单里显示店主在「物流登记」填的内容；库房填的另外读取。 */
function ownerLogisticsFields(saleId) {
  const row = get(d, "sales", saleId).logistics;
  if (!row) return "";
  return (
    "<section data-owner-logistics><h3>店主登记的物流</h3>" +
    logisticsRows(row)
      .map(([label, value]) => warehouseDetailField(label, value))
      .join("") +
    attachmentPhotos(d, "logistics", saleId)
      .map((a) => attachmentPhotoTag(a, "photo"))
      .join("") +
    "</section>"
  );
}

function openLogistics(saleId = "") {
  if (!ownerMode() || saving) return;
  const sale = d.sales.find((s) => s.id === saleId),
    options = logisticsSaleOptions(saleId);
  if (!options) return appAlert("没有可登记物流的销售单。");
  if (sale && !canRegisterLogistics(sale))
    return appAlert(isPickup(sale) ? "客户自提的单不用登记物流" : "已取消的订单不能登记物流");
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
    "</select></label>" +
    (logisticsSaleChoices(saleId).length > LOGISTICS_CHOICES
      ? '<p class="meta" data-logistics-older>这里只列最近 200 张。更早的单，请到「业务记录」找到那张，点「详情」再登记物流。</p>'
      : "") +
    '<div class="logistics-photo-actions"><label class="secondary">拍照<input data-use="logistics.camera" type="file" accept="image/*" capture="environment" data-logistics-photo></label><label class="secondary">相册导入<input data-use="logistics.album" type="file" accept="image/*" multiple data-logistics-photo></label></div><div class="logistics-photos" data-logistics-photos></div>' +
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
    btn("logistics.cancel", "取消", "close") +
    '<button data-use="logistics.save" type="submit">保存登记</button></div></form>';
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    strip = form.querySelector("[data-logistics-photos]"),
    old = sale ? d.attachments.filter((a) => a.business_type === "logistics" && a.business_id === saleId) : [],
    removed = [],
    photos = [];
  let draftNo = 0, // 换一张销售单加一；前一张没处理完的照片和没读回来的资料，凭它作废
    photosPending = 0;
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
            '<button data-use="logistics.dropOld" type="button" class="secondary" data-drop-old="' +
            e(a.id) +
            '">移除</button></figure>',
        )
        .join("") +
      photos
        .map(
          (photo, i) =>
            '<figure><img class="photo" alt="物流照片" src="' +
            photo +
            '"><button data-use="logistics.dropNew" type="button" class="secondary" data-drop-new="' +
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
        const mine = draftNo,
          files = [...picker.files];
        picker.value = "";
        for (const file of files) {
          if (mine !== draftNo) return; // 已换了别的销售单，剩下的不要
          if (old.length - removed.length + photos.length >= LOGISTICS_PHOTOS) {
            report("照片最多 " + LOGISTICS_PHOTOS + " 张");
            break;
          }
          photosPending++;
          try {
            // 物流单上的字小，比商品照片存得清楚些；加密后不能超过数据库每张 40 万字符。体验空间小，仍按商品照片存
            const photo = await (mode === "demo" ? photoData(file) : photoData(file, 1100, 0.5, 29e4));
            if (mine !== draftNo) return;
            photos.push(photo);
          } catch (err) {
            if (mine !== draftNo) return;
            report(err.message);
          }
          photosPending--;
        }
        if (form.isConnected) drawPhotos();
      }),
  );
  const chooser = form.elements.sale;
  const limitDate = (id) => {
    form.elements.date.min = fdate(d.sales.find((s) => s.id === id)?.created_at); // 日历里不能选开单日以前
  };
  if (sale) limitDate(saleId);
  // 一次列出全部问题，标出是哪几项；已填的内容和照片都留着
  const showProblems = (problems) => {
    for (const el of form.querySelectorAll("[data-logistics-bad]")) {
      el.removeAttribute("aria-invalid");
      delete el.dataset.logisticsBad;
    }
    for (const { field } of problems) {
      const el = form.elements[field];
      el.setAttribute("aria-invalid", "true");
      el.dataset.logisticsBad = "";
    }
    report(
      problems
        .map(({ text, value }) => interfaceLanguage.translate(text).replace("{n}", () => value))
        .join(interfaceLanguage.translate("；")),
    );
    if (!problems.length) return;
    form.elements[problems[0].field].focus({ preventScroll: true });
    status.scrollIntoView({ block: "nearest" });
  };
  // 选好销售单后带出收货人等，已经手填的不覆盖
  const typed = new Set();
  let chosenSale = chooser.value;
  form.addEventListener("input", (ev) => {
    if (ev.target.name && ev.target !== chooser) typed.add(ev.target.name);
    if (form.querySelector("[data-logistics-bad]")) showProblems([]); // 开始改了，旧提示就收起，保存时重新核对
  });
  // 上一张单的内容和照片全部清掉，回到刚打开的样子
  const clearDraft = () => {
    draftNo++;
    photosPending = 0;
    photos.length = 0;
    typed.clear();
    for (const el of form.elements)
      if (el.name && el !== chooser) el.value = { date: fdate(new Date()), goods: "鞋" }[el.name] || "";
    showProblems([]);
    drawPhotos();
  };
  chooser.onchange = () => {
    if (chooser.value === chosenSale) return;
    if (chosenSale) {
      const filled = typed.size || photos.length || photosPending;
      if (filled && !appConfirm("换销售单会清空这张单已填的资料和照片。确定换吗？")) {
        chooser.value = chosenSale;
        return;
      }
      clearDraft();
    }
    chosenSale = chooser.value;
    limitDate(chosenSale);
    if (!chosenSale) return;
    for (const [key, value] of Object.entries(logisticsDefaults(d, chooser.value)))
      if (!typed.has(key)) form.elements[key].value = value;
    fillFromWarehouse(chooser.value);
  };
  // 库房发货时填过的公司、单号，直接带过来
  async function fillFromWarehouse(id) {
    if (saved || !(mode === "demo" || (mode === "cloud" && warehouseDesk.enabled))) return;
    const mine = draftNo;
    try {
      const x = (await requestOwnerShipmentLogistics("search_logistics", {}))?.[id];
      if (!x || !form.isConnected || mine !== draftNo) return; // 读回来时已换了别的单，就不用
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
    // 按此刻最新的原单核对；真正写入时 saveLogistics 还会再核对一次
    const problems = logisticsProblems(d, target, values, old.length - removed.length + photos.length);
    showProblems(problems);
    if (problems.length) return;
    if (photosPending) return report("照片还在处理，请稍候再保存。");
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
      ? '<button data-use="profit.direction" type="button" class="statement-name" data-profit-direction aria-label="切换升降序">' +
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
            '><button data-use="profit.sort" type="button" class="statement-name" data-profit-sort="' +
            key +
            '">' +
            label +
            "</button></th>",
        ).join("") +
        "</tr></thead><tbody>" +
        shown
          .map(
            (x) =>
              '<tr><td><button data-use="profit.item" type="button" class="statement-name" data-profit-item="' +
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
          ? '<button data-use="profit.more" type="button" class="secondary" data-profit-more>显示更多</button>'
          : "")
      : '<p class="finance-preview-empty">所选日期内无已发货或已收货退货的记录。</p>') +
    '<p class="meta">仅计算已发货及已收货退货，不含房租、人工等费用。</p>'
  );
}

function renderProfitItem(rows, dates) {
  const mine = rows.filter((r) => JSON.stringify([r.sku, r.color]) === profitView.item),
    [sku, color] = JSON.parse(profitView.item),
    back = '<button data-use="profit.back" type="button" class="secondary" data-profit-item="">‹ 全部商品</button>',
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

// 一家一张卡：平时看余额，点开看本月各项和每一笔往来
function monthlyPartyCard(row, fields, state) {
  const open = state.open.has(row.id),
    shown = fields.filter(([key]) => key !== "party"),
    last = shown.length - 1;
  return (
    '<details class="finance-preview-party debt-party" data-debt-party="' +
    e(row.id) +
    '"' +
    (open ? " open" : "") +
    '><summary data-use="monthly.party"><div><b translate="no">' +
    e(row.party) +
    "</b><small>" +
    (row.events.length ? row.events.length + " 笔往来" : "本月没有往来") +
    (row.closing < 0 ? " · 预收或待退" : "") +
    "</small></div><strong>" +
    readOnlyFinanceAmount(row.closing, true) +
    '</strong><span class="debt-arrow" aria-hidden="true"></span></summary>' +
    (open
      ? debtFigures(
          shown.map(([, label]) => label),
          shown.map(([key]) => row[key]),
          " data-debt-totals",
          last,
        ) +
        '<div class="month-events">' +
        (row.events
          .map(
            (event) =>
              '<div class="month-event"><div><b>' +
              e(event.label) +
              "</b><small>" +
              e(event.date) +
              "</small></div><strong>" +
              (event.movement > 0 ? "+" : "") +
              readOnlyFinanceAmount(event.movement) +
              "</strong>" +
              (["sale", "purchase", "return"].includes(event.kind)
                ? '<button data-use="monthly.document" type="button" class="debt-link" data-ro-doc="' +
                  event.kind +
                  '" data-ro-id="' +
                  e(event.id) +
                  '">查看单据 ›</button>'
                : "") +
              "</div>",
          )
          .join("") || '<p class="meta">这段时间没有发生额，余额来自月初结转。</p>') +
        "</div>"
      : "") +
    "</details>"
  );
}

function renderMonthlyStatement(book, today, unconfirmed = []) {
  const month = monthlyStatementUI.month || today.slice(0, 7),
    model = readCurrentMonthlyStatement(book, today); // 本月默认截至今天。
  const isCustomer = monthlyStatementUI.side === "customer",
    side = model.sides[monthlyStatementUI.side]; // 两类往来不相抵。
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
  const state = monthlyStatementUI[monthlyStatementUI.side],
    pages = Math.max(1, Math.ceil(side.rows.length / DEBT_PAGE));
  state.page = Math.min(state.page, pages);
  const rows = debtSorted([...side.rows], state)
    .slice((state.page - 1) * DEBT_PAGE, state.page * DEBT_PAGE)
    .map((row) => monthlyPartyCard(row, fields, state))
    .join("");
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
      ? '<p class="meta">有退款金额口径待核。此表仍按退货原单和实际退款记录计算。 <button data-use="monthly.unconfirmed" type="button" class="secondary" data-ro-tab="unconfirmed">查看待核</button></p>'
      : ""; // 不把此表当成退款规则已经确认。
  const warning = relevant.length
    ? '<details class="panel" id="monthlyNeedsReview"><summary data-use="monthly.pending">有 ' +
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
          '<button data-use="monthly.side" type="button" class="secondary" data-monthly-side="' +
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
    "<div data-monthly-list>" +
    (rows
      ? debtSortBar(
          state,
          ["closing", ...fields.map(([key]) => key).filter((key) => key !== "closing")],
          [ending, ...fields.filter(([key]) => key !== "closing").map(([, label]) => label)],
        ) +
        rows +
        debtPager(state, pages)
      : '<p class="finance-preview-empty">所选范围内没有已知往来或结转余额。</p>') +
    "</div>" +
    warning +
    refundWarning
  ); // 仅在实际无已知数据时显示空状态。
}

function wireMonthlyStatement(today) {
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
  const list = root.querySelector("[data-monthly-list]"),
    state = monthlyStatementUI[monthlyStatementUI.side];
  wireDebtCards(list, state, (page) => {
    state.page = page;
    renderTestFinanceReadOnly();
  });
}

// pages/home
function renderWarehouseHome() {
  const available = warehouseSnapshot.stock.reduce((sum, v) => sum + v.available, 0),
    pending = warehouseSnapshot.orders.filter((o) => o.status === "待发货").length;
  root.innerHTML =
    compactMainTitle("工作台") +
    '<div class="tiles"><button data-use="home.ship" type="button" class="tile home-stat" data-action="ship-pending"><span>库房发货</span><strong>待发货 ' +
    pending +
    ' 单<i aria-hidden="true">›</i></strong></button><button data-use="home.stock" type="button" class="tile home-stat" data-action="home-stock"><span>库存查询</span><strong>可用 ' +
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
        '<button data-use="home.tile-' + a.split(":")[0] + '" type="button" class="tile home-stat" data-action="' +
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
        ? btn("home.backup", "加密备份", "backup") + btn("home.password", "更改登录密码", "login-password") + '<span id="visitPrivateEntry"></span>'
        : mode === "preview"
          ? btn("home.enableCloud", "启用云端保存", "enable-cloud") +
            btn("home.password", "更改登录密码", "login-password") +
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
        btn("home.customers", "客户管理", "customers") +
        btn("home.suppliers", "供货商管理", "suppliers") +
        "</div>") +
    '<div class="tiles home-summary-strip">' +
    homeOwnerStats() +
    "</div>" +
    mallTile() +
    '<div class="row home-pending-head"><h2>待发货订单</h2>' +
    btn("home.moreOrders", "更多", "ship-pending") +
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
          '<button data-use="home.order" type="button" class="home-order-row" data-action="detail:sale:' +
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
    btn("issues.close", "关闭", "close") +
    "</div>" +
    '<p class="meta">提问和答复会公开显示在测试版，不用登录。请勿填写电话、客户资料或账套信息。</p>' +
    '<details class="panel" id="testNewIssue"><summary data-use="issues.new">新增问题</summary><form id="testCreateIssue">' +
    issueRoleField("提问人") +
    '<label>问题标题<input name="title" maxlength="120" required></label>' +
    '<label>问题描述<textarea name="body" rows="2" maxlength="800" required></textarea></label>' +
    '<label>建议解决方案（选填）<textarea name="solution" rows="2" maxlength="800"></textarea></label>' +
    '<button data-use="issues.submit" type="submit">发布问题</button><p class="meta" role="status"></p></form></details>' +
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
    '<button data-use="issues.reply" type="submit">提交答复</button><p class="meta" role="status"></p></form></section>';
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
  // 关了以后，还没处理的客户订单仍要看得到
  return mode !== "demo" || !mallDesk.loaded || !(mallOpen(d) || mallPending())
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
  const open = mallOpen(d);
  if (force || mallDesk.revision !== revision || mallDesk.sentOpen !== open) {
    const result = await mallCall("publish", {
      p_revision: revision,
      p_stock: open ? mallStockRows(d, mallDesk.items) : [], // 关了就没有可订双数，客户下不了新单
      p_progress: mallProgress(d, mallDesk.orders),
    });
    if (result.status !== "saved") return false;
    mallDesk.revision = revision;
    mallDesk.sentOpen = open;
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
    changed =
      mallDesk.loaded &&
      V3Demo.revision() &&
      (V3Demo.revision() !== mallDesk.revision || mallDesk.sentOpen !== mallOpen(d));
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
    (open ? btn("", "接单", "mall-accept:" + order.id, "") + (made ? "" : btn("", "不接单", "mall-reject:" + order.id)) : "") +
    (made ? btn("", "查看销售单", "detail:sale:" + made.id) : "") +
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
  if (!mallOpen(d) && !mallPending()) {
    root.innerHTML =
      head("客户商城") + '<p class="notice" role="status">客户商城已关闭。要用时，请在「管理」里打开。</p>';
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
    btn("", "复制客户链接", "mall-copy", "") +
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
    btn("", "关闭", "close") +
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
          btn("", "关闭", "close") +
          "</div><p>已生成销售单 <b>" +
          e(orderNumber(get(d, "sales", saleId))) +
          "</b>。</p>" +
          (settled ? "" : '<p class="notice">客户那边的状态稍后自动更新。</p>') +
          '<div class="actions">' +
          btn("", "查看销售单", "detail:sale:" + saleId, "") +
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
    form.elements.photo.value = ""; // 移除后能再选同一张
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
      ? '<button data-use="monthly.lock" type="button" class="secondary" id="closeMonth">锁定到 ' + e(month) + "</button>"
      : "";
  const reopen =
    write && locked ? '<button data-use="monthly.unlock" type="button" class="secondary" id="reopenMonth">解锁 ' + e(locked) + "</button>" : "";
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
    btn("monthly.lockClose", "关闭", "close") +
    "</div><p>" +
    (locking
      ? "锁定后，" + e(target) + " 及之前的开单、进货、收付款和退货都不能再改。请先核对好金额。"
      : "解锁后，" + e(target) + " 的账可以再改，改完请重新锁定。解锁会留下记录。") +
    '</p><form id="monthLockForm">' +
    (locking ? "" : '<label>解锁原因<textarea name="reason" maxlength="300" required></textarea></label>') +
    '<button data-use="monthly.lockSubmit" type="submit">' +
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
