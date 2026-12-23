"use strict";
// pages/payments
function paymentMethods() {
  return '<label>方式<select name="method"><option>微信</option><option>支付宝</option><option>现金</option><option>银行转账</option><option>其他</option></select></label>';
}

function recordFinancePayment(data, kind, id, value, method, notes = "", date, token) {
  return atomic(data, (x) => {
    check(kind === "sale" || kind === "purchase", "单据类型无效");
    const raw = String(value ?? "").trim();
    check(/^\d{1,10}(?:\.\d{1,2})?$/.test(raw), "请输入有效金额，最多两位小数");
    const fen = cents(amount(raw)),
      { occurred_on } = confirmedCashDate(date);
    check(fen > 0 && typeof token === "string" && token.length >= 16, "金额或提交编号无效");
    check(["微信", "支付宝", "现金", "银行转账", "其他"].includes(method), "请选择收付方式");
    const key = kind === "sale" ? "sale_id" : "purchase_id",
      direction = kind === "sale" ? "收入" : "支出",
      savedNotes = String(notes).slice(0, 300);
    check(!x.payments.some((p) => p.receipt_token === token), "此收付已处理，请刷新核对");
    const old = x.payments.find((p) => p.manual_cash_token === token);
    if (old) {
      check(
        !old.voided_at &&
          old[key] === id &&
          old.direction === direction &&
          cents(old.amount) === fen &&
          old.occurred_on === occurred_on &&
          old.method === method &&
          old.notes === savedNotes,
        "此收付已处理，请刷新核对",
      );
      return old.id;
    }
    const order = financeBook(x).orders.find((o) => o.kind === kind && o.id === id);
    check(order, "单据不存在");
    check(order.partyId, "往来单位未核实，请先核对原单");
    check(fen <= order.balance, "金额必须大于零且不能超过未结金额");
    return add(x, "payments", {
      [key]: id,
      amount: yuan(fen),
      direction,
      method,
      notes: savedNotes,
      occurred_on,
      manual_cash_token: token,
    }).id;
  });
}

function recordConfirmedReturnRefund(data, id, input) {
  return atomic(data, (draft) => {
    const raw = String(input.value ?? "").trim();
    check(/^\d{1,10}(?:\.\d{1,2})?$/.test(raw), "请输入有效的退款金额，最多两位小数");
    const fen = cents(Number(raw)),
      { occurred_on: date } = confirmedCashDate(input.date),
      method = String(input.method ?? ""),
      token = String(input.token ?? ""),
      notes = String(input.notes ?? "").slice(0, 150);
    check(fen > 0 && token.length >= 16, "退款金额或提交编号无效");
    check(["微信", "支付宝", "现金", "银行转账", "其他"].includes(method), "请选择退款方式");
    const previous = draft.payments.find((p) => p.refund_token === token);
    if (previous) {
      check(
        !previous.voided_at &&
          previous.return_id === id &&
          previous.direction === "支出" &&
          cents(previous.amount) === fen &&
          previous.occurred_on === date &&
          previous.method === method &&
          String(previous.notes ?? "") === notes,
        "此退款已处理，请刷新核对",
      );
      return previous.id;
    }
    const paymentId = recordReturnRefund(draft, id, yuan(fen), method, notes);
    const payment = get(draft, "payments", paymentId);
    payment.occurred_on = date;
    payment.refund_token = token;
    return paymentId;
  });
}

function cancelSaleWithConfirmedRefundDate(data, id, reason, confirmed, method, expectedPaid, date) {
  return atomic(data, (draft) => {
    const occurredOn = expectedPaid > 0 ? confirmedCashDate(date).occurred_on : null;
    const before = new Set(draft.payments.map((p) => p.id));
    const result = cancelSale(draft, id, reason, confirmed, method, expectedPaid);
    const appended = draft.payments.filter((p) => !before.has(p.id));
    check(appended.length === (expectedPaid > 0 ? 1 : 0), "取消退款流水异常，未保存");
    if (appended.length) {
      const p = appended[0];
      check(
        p.sale_id === id &&
          p.cancel_refund === true &&
          p.direction === "支出" &&
          cents(p.amount) === cents(expectedPaid),
        "取消退款金额异常，未保存",
      );
      p.occurred_on = occurredOn;
    }
    return result;
  });
}

function wireMoneyDialog(action, returnId) {
  const refundToken = appRandomUUID();
  const f = dlg.querySelector("form"),
    b = f.querySelector('[type="submit"]'),
    close = dlg.querySelector('[data-action="close"]'),
    msg = f.querySelector('[role="status"]');
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), b.disabled)) return;
    const value = f.elements.value.value,
      method = f.elements.method.value,
      note = f.elements.note.value,
      date = f.elements.cash_date?.value ?? f.elements.refund_date?.value,
      report = (text) => {
        ((msg.hidden = !1), (msg.textContent = text));
      };
    ((b.disabled = !0), (close.disabled = !0), (b.textContent = "保存中…"), report("正在保存到数据库…"));
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (e2) {}
      if (!f.isConnected || !dlg.open) return;
      (await act(
        () => action(value, method, note, date, refundToken),
        report,
        () => {},
      )) && (returnId ? showDetail("return", returnId) : dlg.close());
    } catch (err) {
      report("保存状态未确认。输入未清空，请先核对流水再重试。");
    } finally {
      ((b.disabled = !1), (close.disabled = !1), (b.textContent = b.dataset.saveLabel || "保存"));
    }
  }),
    dlg.open || dlg.showModal());
}

function cancelSaleDialog(id) {
  const s = get(d, "sales", id);
  if (s.status !== "待发货") return;
  const paid = money(
    d.payments
      .filter((p) => p.sale_id === id && p.direction === "收入" && !p.voided_at)
      .reduce((n, p) => n + Number(p.amount), 0),
  );
  dlg.innerHTML =
    '<div class="row"><h2>取消销售单</h2>' +
    btn("关闭", "close") +
    '</div><p>取消后释放全部预占库存，保留原单及操作记录。已通知库房的订单，请先让库房停止发货。</p><form id="cancelSaleForm">' +
    field("reason", "取消原因", "text", 'required maxlength="120"') +
    (paid > 0
      ? '<p class="notice">已收款 ' +
        e(fmt(paid)) +
        "。请先实际全额退还客户；本系统不进行转账。</p>" +
        paymentMethods() +
        field("refund_date", "实际退款日期", "date", 'required max="' + fdate(new Date()) + '"') +
        '<label><input name="refund" type="checkbox" required> 已实际全额退款</label>'
      : "") +
    '<button class="danger" type="submit">确认取消销售单</button><p role="status" class="meta"></p></form>';
  const f = dlg.querySelector("form");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const reason = f.elements.reason.value,
      refund = !!f.elements.refund?.checked,
      method = f.elements.method?.value || "";
    if (
      await act(
        () => cancelSaleWithConfirmedRefundDate(d, id, reason, refund, method, paid, f.elements.refund_date?.value),
        (m) => (f.querySelector("[role=status]").textContent = m),
        () => {},
      )
    ) {
      dlg.close();
      showDetail("sale", id);
    }
  };
  dlg.open || dlg.showModal();
}

function refundDialog(id) {
  const f = returnRefundInfo(d, id);
  f.canRecord &&
    ((dlg.innerHTML =
      '<div class="row"><h2>登记已退款</h2>' +
      btn("关闭", "close") +
      "</div><p>尚未退 " +
      fmt(f.due) +
      '。实际把钱退给客户后，再记录这笔退款。少退的，先按实际退的填，剩下的再点“剩下的不退了”。</p><form id="refundPayment">' +
      field(
        "value",
        "本次实际退款（元）",
        "number",
        'inputmode="decimal" required step=".01" min=".01" max="' + f.due + '" value="' + f.due + '"',
      ) +
      paymentMethods() +
      field("refund_date", "实际退款日期", "date", 'required max="' + fdate(new Date()) + '"') +
      field("note", "备注", "text", 'maxlength="150"') +
      '<button type="submit" data-save-label="确认已退款">确认已退款</button><p class="meta" role="status" hidden></p></form>'),
    wireMoneyDialog(
      (value, method, note, date, token) =>
        recordConfirmedReturnRefund(d, id, { value, method, notes: note, date, token }),
      id,
    ));
}

function recordCustomerReceipt(data, saleId, input) {
  return atomic(data, (draft) => {
    const sale = get(draft, "sales", saleId); // 在保存时核对原单，不信任页面缓存余额。
    check(sale.status !== "已取消", "已取消的销售单不能登记收款");
    const amountText = String(input.value ?? "").trim(); // 金额最多两位小数，不把误输自动四舍五入。
    check(/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText), "请输入有效的收款金额，最多两位小数");
    const fen = cents(Number(amountText)),
      { occurred_on: date } = confirmedCashDate(input.date); // 金额以整数分入账，日期不能是未来。
    const method = String(input.method ?? ""),
      notes = String(input.notes ?? "")
        .trim()
        .slice(0, 300); // 渠道和备注均属原始请求。
    check(["微信", "支付宝", "现金", "银行转账", "其他"].includes(method), "请选择收款方式");
    check(fen > 0 && typeof input.token === "string" && input.token.length >= 16, "收款金额必须大于零");
    check(!draft.payments.some((p) => p.manual_cash_token === input.token), "此收款已处理，请返回刷新核对");
    const old = draft.payments.find((p) => p.receipt_token === input.token); // 同一表单的重复提交不能产生第二笔。
    if (old) {
      check(
        !old.voided_at &&
          old.sale_id === saleId &&
          cents(old.amount) === fen &&
          old.occurred_on === date &&
          old.method === method &&
          String(old.notes ?? "") === notes,
        "此收款已处理，请返回刷新核对",
      );
      return old.id;
    }
    const order = financeBook(draft).orders.find((x) => x.kind === "sale" && x.id === saleId); // 使用已扣退货与有效收款的同一口径。
    check(order?.partyId, "往来单位未核实，请先核对原单");
    check(fen <= order.balance, "金额不能超过本单当前未收金额");
    return add(draft, "payments", {
      sale_id: saleId,
      amount: yuan(fen),
      direction: "收入",
      method,
      occurred_on: date,
      notes,
      receipt_source: "customer_reconciliation",
      receipt_token: input.token,
    }).id; // 只追加收款。
  });
}

function customerReceiptList(view, book, query = "") {
  const ids = new Map(d.sales.map((s) => [s.id, s])); // 通过销售单 ID 精确回原单。
  const confirmed = new Map(view.receivables.flatMap((group) => group.orders.map((row) => [row.id, row.amount]))); // 确认欠款和顶部汇总使用同一余额。
  const review = new Set((view.unconfirmed || []).map((row) => row.saleId)); // 异常订单不提供快速记账。
  const needle = String(query).trim().toLowerCase(); // 搜索客户或单号。
  const matching = book.orders
    .filter((order) => order.kind === "sale" && ids.has(order.id))
    .map((order) => {
      const sale = ids.get(order.id),
        remaining = Math.max(0, order.balance),
        paid = Math.max(0, order.paid); // 按净收款和已收货退货计算当前未收。
      const collection =
        sale.status === "已取消"
          ? "已取消"
          : remaining === 0
            ? paid > 0
              ? "已收"
              : "已结清"
            : paid > 0
              ? "部分已收"
              : "未收"; // 从金额推导，不提供人工改状态开关。
      return {
        order,
        sale,
        number: orderNumber(sale),
        collection,
        remaining,
        paid,
        debt: confirmed.get(order.id) || 0,
        review: review.has(order.id),
      };
    })
    .filter(
      (row) =>
        (!needle || (row.order.party + " " + row.number).toLowerCase().includes(needle)) &&
        (receiptListState.filter === "all" ||
          (receiptListState.filter === "open"
            ? row.remaining > 0 && row.collection !== "已取消"
            : row.remaining === 0 && row.collection !== "已取消")),
    ); // 关闭筛选不会删除已收款订单。
  const group = "customer-receipts"; // 一览的排序和毛利互不影响。
  const rows = businessListSorted(group, matching, {
    date: (r) => r.order.date,
    number: (r) => r.number,
    party: (r) => r.order.party,
    shipment: (r) => r.sale.status,
    collection: (r) => r.collection,
    paid: (r) => r.paid,
    remaining: (r) => r.remaining,
    debt: (r) => r.debt,
  }); // 排序完整结果后才分页。
  const size = 25,
    pages = Math.max(1, Math.ceil(rows.length / size));
  receiptListState.page = Math.min(receiptListState.page, pages); // 搜索后保证页码有效。
  const fields = [
    ["date", "日期"],
    ["number", "销售单"],
    ["party", "客户"],
    ["shipment", "发货"],
    ["collection", "收款状态"],
    ["paid", "实收"],
    ["remaining", "未收"],
    ["debt", "计入欠款"],
  ]; // 与数据单元格保持同序。
  const cells = rows
    .slice((receiptListState.page - 1) * size, receiptListState.page * size)
    .map((row) => {
      const canRecord =
        mode !== "preview" && row.collection !== "已取消" && row.remaining > 0 && !!row.order.partyId && !row.review; // 测试离线预览和异常单不能登记。
      const action =
        (canRecord
          ? '<button type="button" class="secondary" data-record-receipt="' + e(row.sale.id) + '">登记收款</button>'
          : "") +
        '<button type="button" class="secondary" data-receipt-history="' +
        e(row.sale.id) +
        '">收款记录</button>'; // 已收后仍可回看历史并撤销误记。
      // The same cells and amounts drive both wide-table and narrow-record views.
      const values = [
        e(fdate(row.order.date)),
        readOnlyProfitLink("sale", row.sale, row.number),
        e(row.order.party),
        e(row.sale.status),
        e(row.review ? "待核" : row.collection),
        readOnlyFinanceAmount(row.paid),
        readOnlyFinanceAmount(row.remaining, row.remaining > 0),
        readOnlyFinanceAmount(row.debt, row.debt > 0),
        action,
      ];
      return financeAdaptiveRow(fields, values, (i) => i >= 5 && i <= 7, true); // 同一销售单、原字段、排序和操作。
    })
    .join("");
  const filters =
    '<div class="actions">' +
    [
      ["all", "全部"],
      ["open", "未收齐"],
      ["settled", "已结清"],
    ]
      .map(
        ([key, label]) =>
          '<button type="button" class="secondary" data-receipt-filter="' +
          key +
          '" aria-pressed="' +
          (receiptListState.filter === key) +
          '">' +
          e(label) +
          "</button>",
      )
      .join("") +
    "</div>"; // 切换筛选也不写账。
  const pager =
    pages > 1
      ? '<div class="row record-paging"><button type="button" class="secondary" data-receipt-page="-1" ' +
        (receiptListState.page === 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        receiptListState.page +
        " / " +
        pages +
        '</small><button type="button" class="secondary" data-receipt-page="1" ' +
        (receiptListState.page === pages ? "disabled" : "") +
        ">下一页</button></div>"
      : ""; // 保留完整历史，手机只显示当前页。
  return (
    filters +
    (cells
      ? '<div class="finance-profit-scroll finance-adaptive-list finance-receipts-adaptive" role="region" aria-label="客户收款一览" tabindex="0"><table class="finance-profit-table" role="table"><thead role="rowgroup"><tr role="row">' +
        fields.map(([key, label]) => businessListHead(group, key, label)).join("") +
        '<th scope="col">操作</th></tr></thead><tbody role="rowgroup">' +
        cells +
        "</tbody></table></div>"
      : '<p class="finance-preview-empty">没有符合条件的销售单。</p>') +
    pager
  ); // 同一张表展示发货和收款。
}

function wireCustomerReceiptList(view, book) {
  const list = document.getElementById("financePreviewResults"),
    search = document.getElementById("financePreviewSearch"); // 使用既有的客户搜索。
  if (!list || !search || readOnlyFinanceState.tab !== "receivables") return; // 其它财务栏目用既有行为。
  const draw = () => {
    const left = list.querySelector(".finance-profit-scroll")?.scrollLeft || 0; // 重绘后仍留在当前列。
    list.innerHTML = customerReceiptList(view, book, search.value);
    const scroller = list.querySelector(".finance-profit-scroll");
    if (scroller) scroller.scrollLeft = left;
    wire();
    wireReadOnlyOriginals(); // 重新连上本轮原单链接。
  };
  const wire = () => {
    wireBusinessListSort(list, "customer-receipts", () => {
      receiptListState.page = 1;
      draw();
    });
    mountFinanceAdaptiveSort(list); // 先排序再分页。
    list.querySelectorAll("[data-receipt-page]").forEach(
      (x) =>
        (x.onclick = () => {
          receiptListState.page += Number(x.dataset.receiptPage);
          draw();
        }),
    );
    list.querySelectorAll("[data-receipt-filter]").forEach(
      (x) =>
        (x.onclick = () => {
          receiptListState.filter = x.dataset.receiptFilter;
          receiptListState.page = 1;
          draw();
        }),
    );
    list
      .querySelectorAll("[data-record-receipt]")
      .forEach((x) => (x.onclick = () => openCustomerReceipt(x.dataset.recordReceipt)));
    list
      .querySelectorAll("[data-receipt-history]")
      .forEach((x) => (x.onclick = () => showCustomerReceiptHistory(x.dataset.receiptHistory)));
  };
  search.oninput = () => {
    readOnlyFinanceState.search = search.value;
    receiptListState.page = 1;
    draw();
  }; // 搜索不会改变原记录。
  wire();
}

function openCustomerReceipt(id) {
  if (mode === "preview" || saving) return; // 离线预览不允许将试算当成实际收款。
  const sale = get(d, "sales", id),
    order = financeBook(d).orders.find((row) => row.kind === "sale" && row.id === id); // 显示当前仍未收金额。
  if (!order?.partyId || order.balance <= 0 || sale.status === "已取消") {
    appAlert("这张销售单没有可登记的未收金额。");
    return;
  }
  const token = appRandomUUID(); // 同一打开的表单重试使用同一收款编号。
  dlg.innerHTML =
    '<div class="row"><h2>登记收款</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    e(order.party + " · " + orderNumber(sale)) +
    " · 当前未收 " +
    readOnlyFinanceAmount(order.balance) +
    ' 元</p><form id="customerReceiptForm"><label>实际收到金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label>实际到账日<input name="date" type="date" value="' +
    e(fdate(new Date())) +
    '" required></label>' +
    paymentMethods() +
    '<label>备注<input name="notes" maxlength="300"></label><button type="submit">确认到账并登记</button><p role="status" class="notice" hidden></p></form>'; // 明确是已到账，不把约定付款当成实收。
  const form = dlg.querySelector("#customerReceiptForm"); // 表单不允许脱离销售单保存。
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const input = {
      value: form.elements.amount.value,
      date: form.elements.date.value,
      method: form.elements.method.value,
      notes: form.elements.notes.value,
      token,
    };
    return persistReceiptForm(
      form,
      () => recordCustomerReceipt(d, id, input),
      () => dlg.close(),
    ); // 后端确认成功才退出。
  };
  dlg.open || dlg.showModal();
}

function openSupplierPayment(id) {
  if (!canWriteReceiptAudit() || saving) return;
  const purchase = d.purchases.find((p) => p.id === id),
    order = financeBook(d).orders.find((o) => o.kind === "purchase" && o.id === id);
  if (!purchase || !order?.partyId || order.balance <= 0 || order.partyId !== purchase.supplier_id) {
    appAlert("这张进货单没有可登记的待付金额。");
    return;
  }
  const supplierId = order.partyId,
    token = appRandomUUID(); // 表单内失败重试使用同一编号。
  dlg.innerHTML =
    '<div class="row"><h2>登记付款</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    e(order.party + " · " + orderNumber(purchase)) +
    " · 当前待付 " +
    readOnlyFinanceAmount(order.balance) +
    ' 元</p><form id="supplierPaymentForm"><label>实际付出金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" max="' +
    yuan(order.balance) +
    '" step="0.01" required></label><label>实际付款日期<input name="date" type="date" value="' +
    e(fdate(new Date())) +
    '" max="' +
    e(fdate(new Date())) +
    '" required></label>' +
    paymentMethods() +
    '<label>备注<input name="notes" maxlength="300"></label><button type="submit">确认付款并登记</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("#supplierPaymentForm");
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const { amount, date, method, notes } = form.elements,
      input = { value: amount.value, date: date.value, method: method.value, notes: notes.value };
    return persistReceiptForm(
      form,
      () => {
        check(get(d, "purchases", id).supplier_id === supplierId, "往来单位未核实，请先核对原单");
        return recordFinancePayment(d, "purchase", id, input.value, input.method, input.notes, input.date, token);
      },
      () => dlg.close(),
    );
  };
  dlg.open || dlg.showModal();
}

function canWriteReceiptAudit() {
  if (mode === "cloud") return typeof V3Cloud.hasBackupPrecheck === "function" && V3Cloud.hasBackupPrecheck(); // Verified current owner/session/ledger, not just page mode.
  return mode === "demo";
}

function canReadReceiptAudit() {
  return canWriteReceiptAudit() || mode === "preview" || mode === "local" || mode === "demo";
}

function receiptAuditAmount(fen) {
  return typeof readOnlyFinanceAmount === "function" ? readOnlyFinanceAmount(fen) : ff(fen);
}

function showCustomerReceiptHistory(id) {
  if (!canReadReceiptAudit()) return;
  const sale = get(d, "sales", id);
  const payments = d.payments.filter((p) => p.sale_id === id && p.direction === "收入" && !p.return_id); // 原始收款与撤销保留在本单历史。
  dlg.innerHTML =
    '<div class="row"><h2>收款记录</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    e(orderNumber(sale)) +
    "</p>" +
    payments
      .map(
        (p) =>
          '<div class="panel"><p>' +
          e(p.occurred_on || "到账日待核") +
          " · " +
          receiptAuditAmount(cents(p.amount)) +
          " 元 · " +
          e(p.method || "未记录") +
          "</p>" +
          (p.voided_at
            ? '<p class="meta">已撤销 · ' + e(dt(p.voided_at)) + " · " + e(p.void_reason || "") + "</p>"
            : canWriteReceiptAudit() && canVoidCustomerReceipt(d, p)
              ? '<button type="button" class="secondary" data-void-receipt="' + e(p.id) + '">撤销误记</button>'
              : "") +
          "</div>",
      )
      .join("") +
    (payments.length ? "" : '<p class="meta">这张单还没有收款记录。</p>');
  dlg
    .querySelectorAll("[data-void-receipt]")
    .forEach((x) => (x.onclick = () => openVoidCustomerReceipt(id, x.dataset.voidReceipt))); // 撤销逐笔选择，不是一键清空。
  dlg.open || dlg.showModal();
}

function openVoidCustomerReceipt(saleId, paymentId) {
  if (!canWriteReceiptAudit() || saving) return;
  const payment = get(d, "payments", paymentId);
  if (payment.sale_id !== saleId || !canVoidCustomerReceipt(d, payment)) {
    appAlert("这笔收款当前不能直接撤销。");
    return;
  }
  dlg.innerHTML =
    '<div class="row"><h2>撤销误记</h2>' +
    btn("关闭", "close") +
    "</div><p>只有实际没收到这笔钱才撤销。原记录保留，不会退钱给客户。</p><p>原收款：" +
    receiptAuditAmount(cents(payment.amount)) +
    ' 元</p><form id="voidCustomerReceiptForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("#voidCustomerReceiptForm");
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const reason = form.elements.reason.value;
    return persistReceiptForm(
      form,
      () => voidCustomerReceipt(d, paymentId, reason),
      () => showCustomerReceiptHistory(saleId),
    );
  };
}

async function persistReceiptForm(form, write, done) {
  const button = form.querySelector('[type="submit"]'),
    close = dlg.querySelector('[data-action="close"]'),
    status = form.querySelector('[role="status"]');
  if (button.disabled || !canWriteReceiptAudit()) return; // 连点和回车不会保存两次。
  const report = (message) => {
    if (status.isConnected) {
      status.hidden = false;
      status.textContent = message;
    }
  };
  button.disabled = true;
  if (close) close.disabled = true;
  report("正在保存…");
  try {
    if (syncPending)
      try {
        await syncPending;
      } catch (err) {}
    if (!form.isConnected || !dlg.open || !canWriteReceiptAudit()) return;
    const ok = await act(write, report, () => {}, true); // 校验最新余额，使用已有冲突保护。
    if (ok === true) done();
    else if (status.textContent === "正在保存…") report("保存未确认，请刷新核对后再试。");
  } catch (err) {
    report(err?.message || "保存未确认，请稍后重试。");
  } finally {
    if (button.isConnected) button.disabled = false;
    if (close?.isConnected) close.disabled = false;
  }
}

function independentCustomerReceipt(payment) {
  if (
    !payment ||
    typeof payment.sale_id !== "string" ||
    !payment.sale_id ||
    payment.direction !== "收入" ||
    payment.purchase_id ||
    payment.return_id ||
    payment.cancel_refund
  )
    return false;
  const token = (value) => typeof value === "string" && value.length >= 16;
  const later =
    payment.receipt_source === "customer_reconciliation" && token(payment.receipt_token) && !payment.manual_cash_token;
  const manual = !payment.receipt_source && !payment.receipt_token && token(payment.manual_cash_token);
  if (!later && !manual) return false;
  const value = cents(payment.amount);
  if (
    typeof payment.amount !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    yuan(value) !== payment.amount ||
    !["微信", "支付宝", "现金", "银行转账", "其他"].includes(payment.method)
  )
    return false;
  try {
    return confirmedCashDate(payment.occurred_on).occurred_on === payment.occurred_on;
  } catch {
    return false;
  }
}

function canVoidCustomerReceipt(data, payment) {
  const sale = data.sales.find((row) => row.id === payment?.sale_id);
  if (
    !sale ||
    !["待发货", "已发货", "期初"].includes(sale.status) ||
    !independentCustomerReceipt(payment) ||
    payment.voided_at
  )
    return false;
  if (
    typeof sale.customer_id !== "string" ||
    !sale.customer_id.trim() ||
    !data.customers.some((row) => row.id === sale.customer_id)
  )
    return false;
  const shipments = data.shipments.filter((row) => row.sale_id === sale.id);
  if (sale.status !== "已发货" ? shipments.length !== 0 : shipments.length !== 1 || shipments[0].status !== "已发货")
    return false;
  const downstream = data.returns.filter((row) => row.sale_id === sale.id);
  if (downstream.some((row) => !["已拒绝", "已撤回"].includes(row.status))) return false;
  const returnedIds = new Set(downstream.map((row) => row.id));
  return !data.payments.some(
    (row) =>
      !row.voided_at &&
      ((row.sale_id === sale.id && (row.direction === "支出" || row.cancel_refund)) || returnedIds.has(row.return_id)),
  );
}

function voidCustomerReceipt(data, paymentId, reason) {
  return atomic(data, (draft) => {
    const payment = get(draft, "payments", paymentId),
      note = String(reason ?? "").trim();
    check(note && note.length <= 300, "请填写撤销原因");
    if (payment.voided_at && independentCustomerReceipt(payment)) return paymentId;
    check(
      canVoidCustomerReceipt(draft, payment),
      "这笔收款不能直接撤销：可能已办理退货、原单取消或不是后续登记的收款。",
    );
    payment.voided_at = stamp();
    payment.void_reason = note;
    return paymentId;
  });
}

function canVoidSupplierPayment(data, payment) {
  const purchase = data.purchases.find((row) => row.id === payment?.purchase_id);
  return (
    !!purchase &&
    data.suppliers.some((row) => row.id === purchase.supplier_id) &&
    payment.direction === "支出" &&
    !payment.sale_id &&
    !payment.return_id &&
    !payment.voided_at &&
    cents(payment.amount) > 0
  );
}

function voidSupplierPayment(data, paymentId, reason) {
  return atomic(data, (draft) => {
    const payment = get(draft, "payments", paymentId),
      note = String(reason ?? "").trim();
    check(note && note.length <= 300, "请填写撤销原因");
    check(canVoidSupplierPayment(draft, payment), "这笔付款不能撤销，可能已经撤销过，请刷新核对。");
    payment.voided_at = stamp();
    payment.void_reason = note;
    return paymentId;
  });
}

function showSupplierPaymentHistory(id) {
  if (!canReadReceiptAudit() || saving) return;
  const purchase = get(d, "purchases", id),
    order = financeBook(d).orders.find((row) => row.kind === "purchase" && row.id === id),
    payments = d.payments.filter((p) => p.purchase_id === id);
  dlg.innerHTML =
    '<div class="row"><h2>付款记录</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    e(order.party + " · " + orderNumber(purchase)) +
    " · 当前待付 " +
    receiptAuditAmount(order.balance) +
    " 元</p>" +
    payments
      .map(
        (p) =>
          '<div class="panel"><p>' +
          e(p.occurred_on || "付款日待核") +
          " · " +
          receiptAuditAmount(cents(p.amount)) +
          " 元 · " +
          e(p.method || "未记录") +
          "</p>" +
          (p.notes ? '<p class="meta">' + e(p.notes) + "</p>" : "") +
          (p.voided_at
            ? '<p class="meta">已撤销 · ' + e(dt(p.voided_at)) + " · " + e(p.void_reason || "") + "</p>"
            : canWriteReceiptAudit() && canVoidSupplierPayment(d, p)
              ? '<button type="button" class="secondary" data-void-payment="' + e(p.id) + '">撤销误记</button>'
              : "") +
          "</div>",
      )
      .join("") +
    (payments.length ? "" : '<p class="meta">这张进货单还没有付款记录。</p>');
  dlg
    .querySelectorAll("[data-void-payment]")
    .forEach((x) => (x.onclick = () => openVoidSupplierPayment(id, x.dataset.voidPayment)));
  dlg.open || dlg.showModal();
}

function openVoidSupplierPayment(purchaseId, paymentId) {
  if (!canWriteReceiptAudit() || saving) return;
  const payment = get(d, "payments", paymentId);
  if (payment.purchase_id !== purchaseId || !canVoidSupplierPayment(d, payment)) {
    appAlert("这笔付款不能撤销，可能已经撤销过，请刷新核对。");
    return;
  }
  dlg.innerHTML =
    '<div class="row"><h2>撤销误记</h2>' +
    btn("关闭", "close") +
    "</div><p>只有实际没付出这笔钱才撤销。原记录保留，待付金额会加回来。</p><p>原付款：" +
    receiptAuditAmount(cents(payment.amount)) +
    ' 元</p><form id="voidSupplierPaymentForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("#voidSupplierPaymentForm");
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const reason = form.elements.reason.value;
    return persistReceiptForm(
      form,
      () => voidSupplierPayment(d, paymentId, reason),
      () => showSupplierPaymentHistory(purchaseId),
    );
  };
}

// pages/purchase-corrections
function purchaseCorrectionHistory(p) {
  const history = p.note_corrections ?? [];
  return history.length
    ? '<details class="purchase-detail-more"><summary>备注更正记录 · ' +
        history.length +
        " 条</summary>" +
        history
          .slice()
          .reverse()
          .map(
            (r) =>
              "<p><small>" +
              e(dt(r.created_at)) +
              " · " +
              e(r.reason) +
              "</small><br>原备注：" +
              e(r.previous || "（无）") +
              "<br>新备注：" +
              e(r.next || "（无）") +
              "</p>",
          )
          .join("") +
        "</details>"
    : "";
}

function correctionDialog(title, body, save, kind, id, reasonLabel = "更正原因") {
  dlg.innerHTML =
    '<div class="row"><h2>' +
    e(title) +
    "</h2>" +
    btn("关闭", "close") +
    "</div><form>" +
    body +
    "<label>" +
    e(reasonLabel) +
    '<input name="reason" maxlength="120" required></label><button type="submit">确认保存</button><p class="meta" role="status"></p></form>';
  const form = dlg.querySelector("form"),
    submit = form.querySelector('[type="submit"]'),
    status = form.querySelector('[role="status"]');
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = "正在保存…";
    try {
      if (
        (await act(
          () => save(form.elements),
          (msg) => {
            status.textContent = msg;
          },
          () => {},
        )) &&
        form.isConnected &&
        dlg.open
      )
        showDetail(kind, id);
    } finally {
      submit.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function editPurchaseCorrection(id) {
  const p = get(d, "purchases", id);
  correctionDialog(
    "更正采购备注",
    '<p class="meta">只更正备注，不会改原采购单的供应商、件数、单价、付款或库存。</p><label>采购备注<textarea name="note" maxlength="300">' +
      e(p.notes ?? "") +
      "</textarea></label>",
    (f) => correctPurchaseNote(d, id, f.note.value, f.reason.value),
    "purchase",
    id,
  );
}

function openVoidPurchase(id) {
  if (saving) return;
  const p = get(d, "purchases", id),
    blocked = purchaseVoidBlock(d, id);
  if (blocked) {
    appAlert(blocked);
    return;
  }
  const lines = d.purchase_lines.filter((l) => l.purchase_id === id),
    pairs = lines.reduce((n, l) => n + l.qty, 0),
    total = lines.reduce((n, l) => n + l.qty * cents(l.unit_cost), 0);
  correctionDialog(
    "作废进货单",
    "<p>" +
      e(
        orderNumber(p) + " · " + get(d, "suppliers", p.supplier_id).name + " · " + pairs + " 双 · " + fmt(yuan(total)),
      ) +
      '</p><p class="notice">作废后，这批货从库存扣除，应付货款一起冲掉。原单保留，不能恢复。</p>',
    (f) => voidPurchase(d, id, f.reason.value),
    "purchase",
    id,
    "作废原因",
  );
}

function openStockAdjustment(id) {
  const supply = screen === "stock" ? stockQuery.supplier : "",
    source = lotSupplierLookup(d);
  const options = lots(d)
    .filter((m) => m.variant_id === id && (!supply || source(m.lot_id) === supply))
    .map((m) => {
      const purchaseLine = d.purchase_lines.find((l) => l.id === m.purchase_line_id),
        purchase = d.purchases.find((p) => p.id === purchaseLine?.purchase_id);
      const supplier = d.suppliers.find((s) => s.id === source(m.lot_id));
      const name = [
        purchase ? orderNumber(purchase) : "退货回库",
        purchaseLine?.box_no ? "第 " + purchaseLine.box_no + " 箱" : "",
        supplier?.name,
        dt(m.created_at),
        m.condition,
        fmt(m.unit_cost) + "/双",
        "可用 " + m.available + " 双",
        m.lot_id.slice(0, 8),
      ]
        .filter(Boolean)
        .join(" · ");
      return '<option value="' + e(m.lot_id) + '">' + e(name) + "</option>";
    })
    .join("");
  if (!options) {
    appAlert("没有可供调整的原批次，请先办理采购入库或退货入库。");
    return;
  }
  correctionDialog(
    "库存盘亏调整",
    '<p class="meta">登记盘点后发现的短少数量，沿用该批次成本，单独记流水。不修改原采购或销售，也不会扣减待发货锁定库存。</p><label>库存批次<select name="lot" required><option value="">请选择库存批次</option>' +
      options +
      '</select></label><label>调整数量（双）<input name="count" type="number" inputmode="numeric" min="1" max="1000000" step="1" required></label>',
    (f) => adjustStockLot(d, id, f.lot.value, f.count.value, f.reason.value, supply),
    "variant",
    id,
  );
}

// pages/purchase-form
function stepPurchasePrice(raw, step) {
  if (![-1000, -100, 100, 1000].includes(step)) return null;
  try {
    const unit = raw === "" ? 0 : purchaseUnitCents(raw),
      next = Math.max(0, unit + step);
    return next > 1e11 ? null : String(next / 100);
  } catch {
    return null;
  }
}

function previousPurchasePrices(data, supplierName) {
  const supplier = data.suppliers.find((row) => row.name === String(supplierName ?? "").trim() && !row.inactive_at);
  if (!supplier) return new Map();
  const orders = new Map(
    data.purchases
      .filter((row) => row.supplier_id === supplier.id && !row.voided_at && !row.opening && row.status !== "已取消")
      .map((row) => [row.id, Date.parse(row.created_at)]),
  );
  const variants = new Map(data.variants.map((v) => [v.id, v.product_id])),
    models = new Map(data.products.map((p) => [p.id, p.sku]));
  const results = new Map();
  for (const line of data.purchase_lines) {
    const time = orders.get(line.purchase_id),
      sku = models.get(variants.get(line.variant_id));
    if (!Number.isFinite(time) || !sku) continue;
    const prior = results.get(sku);
    if (!prior || time > prior.time) results.set(sku, { time, values: new Set(), invalid: false });
    const result = results.get(sku);
    if (time !== result.time) continue;
    try {
      if (line.unit_cost == null || line.unit_cost === "") throw Error();
      result.values.add(purchaseUnitCents(line.unit_cost));
    } catch {
      result.invalid = true;
    }
  }
  // Only suggest a single unambiguous cost in the latest matching receipt(s); never guess across models.
  return new Map(
    [...results]
      .filter(([, value]) => !value.invalid && value.values.size === 1)
      .map(([sku, value]) => [sku, [...value.values][0]]),
  );
}

function centeredPairPriceField(name, title, attrs) {
  return (
    '<label class="pair-price-field"><span>' +
    e(title) +
    '</span><input name="' +
    e(name) +
    '" type="number" ' +
    attrs +
    "></label>"
  );
}

function pairPriceSteps(kind, fieldMarkup) {
  const action = (step, label, title) =>
    '<button type="button" class="secondary" data-pair-price-step="' +
    step +
    '" aria-label="' +
    kind +
    title +
    '">' +
    label +
    "</button>";
  return (
    action(-1000, "−10", "减十元") +
    action(-100, "−1", "减一元") +
    fieldMarkup +
    action(100, "＋1", "加一元") +
    action(1000, "＋10", "加十元")
  );
}

function purchasePriceField(attrs) {
  return (
    '<div class="purchase-pair-price"><div class="purchase-pair-inline purchase-pair-captioned"><span class="purchase-pair-caption" aria-hidden="true">每双进价</span>' +
    pairPriceSteps("进价", centeredPairPriceField("cost", "每双进价", attrs)) +
    "</div>" +
    '<div class="purchase-pair-secondary"><button type="button" class="secondary" data-pair-price-clear hidden>清空进价</button>' +
    '<button type="button" class="secondary" data-pair-price-previous hidden><span>沿用上次</span> <span data-pair-price-value translate="no"></span></button></div></div>'
  );
}

function wirePurchasePriceControls(form, lines) {
  let lastData,
    lastSupplier,
    history = new Map();
  const refreshHistory = () => {
    const supplier = form.elements.party.value.trim();
    if (lastData !== d || lastSupplier !== supplier) {
      lastData = d;
      lastSupplier = supplier;
      history = previousPurchasePrices(d, supplier);
    }
    return history;
  };
  function paint() {
    const prices = refreshHistory();
    for (const row of lines.children) {
      const price = row.querySelector("[name=cost]"),
        sku = row.querySelector("[name=sku]"),
        clear = row.querySelector("[data-pair-price-clear]"),
        prior = row.querySelector("[data-pair-price-previous]");
      if (!price || !sku || !clear || !prior) continue;
      const cents = prices.get(sku.value.trim());
      clear.hidden = !price.value && !price.validity.badInput;
      prior.hidden = cents === undefined;
      const label = prior.querySelector("[data-pair-price-value]"),
        next = cents === undefined ? "" : fmt(cents / 100);
      if (label.textContent !== next) label.textContent = next;
    }
  }
  form.addEventListener("click", (event) => {
    const button = event.target.closest("[data-pair-price-step],[data-pair-price-clear],[data-pair-price-previous]");
    if (!button || saving || button.hidden) return;
    const row = button.closest(".formline"),
      price = row?.querySelector("[name=cost]");
    if (!price) return;
    let next;
    if (button.hasAttribute("data-pair-price-clear")) next = "";
    else if (button.hasAttribute("data-pair-price-previous")) {
      const amount = refreshHistory().get(row.querySelector("[name=sku]").value.trim());
      if (amount === undefined) return;
      next = String(amount / 100);
    } else {
      if (price.validity.badInput) return;
      next = stepPurchasePrice(price.value, Number(button.dataset.pairPriceStep));
      if (next === null) return;
    }
    const clear = button.hasAttribute("data-pair-price-clear");
    price.value = next;
    draftTouched = true;
    price.dispatchEvent(new Event("input", { bubbles: true })); // Same calculation/draft path as typing.
    if (clear) row.querySelector('[data-pair-price-step="1000"]')?.focus({ preventScroll: true });
  });
  return paint;
}

function purchaseLine() {
  return (
    '<div class="formline"><div class="row"><h3>进货明细</h3>' +
    btn("移除", "remove") +
    '</div><div class="fields">' +
    field("sku", "型号", "text", "required") +
    field("name", "鞋名", "text", "required") +
    field("color", "颜色", "text", "required") +
    shoeCategoryField("") +
    brandEditField() +
    field("size", "尺码", "text", "required") +
    field("qty", "双数", "number", 'inputmode="numeric" min="1" step="1" required') +
    purchasePriceField('inputmode="decimal" min="0" step=".01" required') +
    "</div></div>"
  );
}

async function openPurchaseConfirm(form, draft, groups, photo) {
  if (!["cloud", "demo", "preview", "local"].includes(mode) || dlg.open || saving || !form.isConnected) return;
  draft = {
    ...draft,
    arrival: form.elements.supplierArrival?.value,
    supplierNote: form.elements.supplierNote?.value,
    delivery:
      form.dataset.purchaseStage === "order"
        ? newSupplierOrderDelivery(d, form.elements.supplierReceivingChoice?.value)
        : undefined,
    workDraft: form.supplierWorkDraft,
  }; // 新订货抄一份店铺默认，到货时保留原收货资料。
  const base = form.pendingPurchase,
    id = base?.id || appRandomUUID(),
    copy = appCloneData(d),
    sampleId = purchaseWithExtras(
      copy,
      pendingPurchaseSupplier(
        copy,
        purchaseDrafts(copy).find((p) => p.id === id),
        draft,
        false,
      ),
      photo,
      id,
    );
  const ordering = form.dataset.purchaseStage === "order"; // 预览必须符合当前环节，不能借用入库收据样式。
  const direct = form.dataset.purchaseStage === "direct";
  check(
    ordering || base || (direct && directIntakeAllowed(d)),
    direct ? "店主已关闭直接入库，请先订货，再从待入库列表办理。" : "请从待入库列表选择已到货的订货单。",
  );
  const paper =
    ordering && (mode === "demo" || (ownerMode() && d.shops[0]?.test_paper_settings)) && !base
      ? await import("./fixed-paper-settings.js?v=order3")
      : null;
  const version = paper ? paper.paperTemplate(d.shops[0]?.test_paper_settings, "supplier_order").version : 0;
  const layout = paper ? { paper, version } : ordering ? { environment: "formal" } : null;
  const paper_snapshot = base?.paper_snapshot ?? supplierOrderPaperSnapshot(d, layout);
  const preview = ordering
    ? (
        await renderStampedSupplierOrderPaper(
          {
            supplier: draft.supplier,
            doc_no: "保存后生成",
            created_at: stamp(),
            arrival: draft.arrival,
            supplier_note: draft.supplierNote,
            delivery: draft.delivery,
            groups,
            paper_snapshot,
          },
          true,
        )
      )
        .map(
          (page, index) =>
            '<img data-order-paper-preview style="display:block;width:100%;height:auto;margin:6px 0" src="' +
            e(page.data) +
            '" alt="订货单第 ' +
            (index + 1) +
            ' 页">',
        )
        .join("")
    : purchaseDetail(sampleId, () => "", copy, true, purchaseDrafts(d).find((p) => p.id === id)?.doc_no); // 到货才展示进货收据与付款。
  if (!form.isConnected || dlg.open || saving) return; // 异步生成预览后仍是原来这张表单才显示。
  dlg.innerHTML =
    '<section class="sale-review"><div class="row sale-review-head"><h2>' +
    e(ordering ? "订货预览" : direct ? "直接入库预览" : "到货入库预览") +
    "</h2>" +
    btn("返回修改", "close") +
    '</div><p class="meta">' +
    e(
      ordering
        ? "生成订货单后转发给供货商。货到后再从待入库列表办理入库。"
        : "请核对实际到货和付款。确认后才记入库存和流水。",
    ) +
    "</p>" +
    (!ordering && draft.occurredOn ? '<p class="meta">实际付款日期：' + e(draft.occurredOn) + "</p>" : "") +
    preview +
    (!ordering && photo ? '<img class="sale-review-photo" alt="附件照片" src="' + e(photo) + '">' : "") +
    '<div class="sale-review-foot"><p class="meta" data-purchase-confirm-status role="status" aria-live="polite" hidden></p><div class="actions">' +
    (direct
      ? ""
      : '<button type="button" class="secondary" data-purchase-draft-submit>' +
        e(ordering ? "保存并生成订货单" : base ? "保存修改" : "保存待入库单") +
        "</button>") +
    (ordering ? "" : '<button type="button" data-purchase-confirm-submit>确认入库</button>') +
    "</div></div></section>";
  const buttons = [
      ...dlg.querySelectorAll("[data-purchase-draft-submit],[data-purchase-confirm-submit],[data-action=close]"),
    ],
    note = dlg.querySelector("[data-purchase-confirm-status]");
  const report = (msg) => {
    note.hidden = false;
    note.textContent = interfaceLanguage.translate(msg);
  };
  function finish(intake) {
    draftTouched = false;
    filter = "purchase";
    const destination = intake ? "records" : "purchase";
    const showOrder = !intake && ordering; // 只有主动订货才自动弹出，不改变普通保存草稿和入库。
    const proceedAfterSave = () => {
      route(destination);
      if (showOrder) openSavedSupplierOrder(id);
    }; // 从已保存记录生成图片，不重复写账。
    const waitBack = navState?.layer === "detail" && history.state?.shoeNav === navSession;
    if (waitBack) {
      let done = false;
      const proceed = () => {
        if (done) return;
        done = true;
        window.removeEventListener("popstate", proceed);
        if (screen === "purchase" && form.isConnected) proceedAfterSave();
      };
      window.addEventListener("popstate", proceed, { once: true });
      setTimeout(proceed, 450);
      dlg.close();
    } else {
      dlg.close();
      proceedAfterSave();
    }
  }
  for (const button of buttons.filter(
    (x) => x.hasAttribute("data-purchase-draft-submit") || x.hasAttribute("data-purchase-confirm-submit"),
  ))
    button.onclick = async () => {
      if (saving || button.disabled || !dlg.open || !form.isConnected) return;
      const intake = button.hasAttribute("data-purchase-confirm-submit");
      buttons.forEach((x) => (x.disabled = true));
      report("正在保存到数据库…");
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!button.isConnected || !dlg.open || !form.isConnected) return;
      try {
        const completed = intake
          ? d.purchases.some((p) => p.pending_purchase_id === id)
          : !base && purchaseDrafts(d).some((p) => p.id === id);
        const ok =
          completed ||
          (await act(
            () => savePendingPurchase(d, base, id, draft, groups, photo, intake, layout),
            report,
            () => {},
            false,
          ));
        if (ok && button.isConnected && dlg.open) finish(intake);
      } catch (err) {
        if (button.isConnected) report(err.message);
      } finally {
        if (button.isConnected) buttons.forEach((x) => (x.disabled = false));
      }
    };
  dlg.showModal();
  dlg.scrollTop = 0;
}

// pages/records
function recordRows() {
  const purchaseLines = groupRows(d.purchase_lines, "purchase_id"),
    saleLines = groupRows(d.sale_lines, "sale_id"),
    returnLines = groupRows(d.return_lines, "return_id"),
    shipmentLines = groupRows(d.shipment_lines, "shipment_id");
  const purchaseRow = (p) => {
      const ls = purchaseLines(p.id);
      return {
        kind: "purchase",
        type: p.opening ? "期初" : "进货",
        id: p.id,
        docNo: orderNumber(p),
        date: p.created_at,
        title: get(d, "suppliers", p.supplier_id).name,
        status: p.voided_at ? "已作废" : p.opening ? "期初" : "已入库",
        memo: p.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: p.opening === "debt" ? p.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_cost, 0),
      };
    },
    saleRow = (s) => {
      const ls = saleLines(s.id);
      return {
        kind: "sale",
        type: s.opening ? "期初" : "销售",
        id: s.id,
        docNo: orderNumber(s),
        date: s.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: s.opening && s.status === "已取消" ? "已作废" : saleState(s),
        memo: s.notes,
        lines: ls,
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: s.opening ? s.opening_amount : ls.reduce((n, l) => n + l.qty * l.unit_price, 0),
      };
    },
    returnRow = (r) => {
      const ls = returnLines(r.id),
        s = get(d, "sales", r.sale_id);
      return {
        kind: "return",
        type: "退货",
        id: r.id,
        sourceNo: orderLookupText(s),
        date: r.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: returnState(r),
        memo: r.reason,
        lines: ls.map((l) => get(d, "sale_lines", get(d, "shipment_lines", l.shipment_line_id).sale_line_id)),
        qty: ls.reduce((n, l) => n + l.qty, 0),
        amount: ls.reduce((n, l) => n + l.refund_amount, 0),
      };
    },
    shipmentRow = (sh) => {
      const s = get(d, "sales", sh.sale_id),
        sl = shipmentLines(sh.id),
        ls = sl.map((l) => get(d, "sale_lines", l.sale_line_id));
      return {
        kind: "shipment",
        type: "发货",
        id: sh.id,
        docNo: orderNumber(sh),
        sourceNo: orderLookupText(s),
        date: sh.shipped_at || sh.created_at,
        title: get(d, "customers", s.customer_id).name,
        status: sh.status,
        memo: s.delivery_address || "",
        lines: ls,
        qty: sl.reduce((n, l) => n + l.qty, 0),
        amount: sl.reduce((n, l) => n + l.qty * get(d, "sale_lines", l.sale_line_id).unit_price, 0),
      };
    };
  return [
    ...d.purchases.map(purchaseRow),
    ...d.sales.map(saleRow),
    ...d.shipments.map(shipmentRow),
    ...d.returns.map(returnRow),
  ].map((x) => ({ ...x, products: [...new Set(x.lines.map((l) => label(d, get(d, "variants", l.variant_id))))] }));
}

function recordDateRange(mode2, day, month, from, to, now = new Date()) {
  const today = recordDateKey(now),
    t = beijingClock(now),
    y = t.getUTCFullYear(),
    m = t.getUTCMonth(),
    key = (year, month2, date) => new Date(Date.UTC(year, month2, date)).toISOString().slice(0, 10);
  if (mode2 === "today") return [today, today];
  if (mode2 === "yesterday") {
    const d2 = key(y, m, t.getUTCDate() - 1);
    return [d2, d2];
  }
  if (mode2 === "week") return [key(y, m, t.getUTCDate() - ((t.getUTCDay() + 6) % 7)), today];
  if (mode2 === "month") return [key(y, m, 1), key(y, m + 1, 0)];
  if (mode2 === "lastmonth") return [key(y, m - 1, 1), key(y, m, 0)];
  if (mode2 === "year") return [y + "-01-01", y + "-12-31"];
  if (mode2 === "day") return [day, day];
  if (mode2 === "pickmonth" && /^\d{4}-\d{2}$/.test(month)) {
    const [yy, mm] = month.split("-").map(Number);
    if (mm >= 1 && mm <= 12) return [month + "-01", key(yy, mm, 0)];
  }
  return mode2 === "custom" ? [from, to] : ["", ""];
}

function records() {
  if (mode === "warehouse" || mode === "gate") return;
  root.innerHTML =
    (typeof compactMainTitle === "function" ? compactMainTitle("业务记录") : head("业务记录")) +
    '<div class="panel record-filters record-filters-compact"><label>业务类型<select id="recordType"><option value="all">全部</option><option value="purchase">采购</option><option value="sale">销售</option><option value="shipment">发货</option><option value="return">退货</option></select></label><label>状态<select id="recordStatus"><option value="all">全部</option></select></label><label title="北京时间">日期范围<select id="recordPeriod"><option value="all">全部日期</option><option value="today">今天</option><option value="yesterday">昨天</option><option value="week">本周</option><option value="month">本月</option><option value="lastmonth">上月</option><option value="year">本年</option><option value="day">指定日期</option><option value="pickmonth">指定月份</option><option value="custom">自定义范围</option></select></label><label style="grid-column:1/-1">搜索<input id="recordSearch" placeholder="型号、客户、供应商或单号"></label><div id="recordSupplierField" style="grid-column:1/-1" hidden><label>供货商<select id="recordSupplier">' +
    saleSupplierOptions() +
    '</select></label></div><div id="recordDates" style="grid-column:1/-1" hidden><div id="pickDay" hidden><label>日期<input type="date" id="recordDay"></label></div><div id="pickMonth" hidden><label>月份<input type="month" id="recordMonth"></label></div><div id="pickRange" class="fields" hidden><label>开始日期<input type="date" id="recordFrom"></label><label>结束日期<input type="date" id="recordTo"></label></div></div></div><div id="records"></div>';
  const f = document.getElementById("recordType"),
    search = document.getElementById("recordSearch"),
    status = document.getElementById("recordStatus"),
    supplier = document.getElementById("recordSupplier"),
    supplierField = document.getElementById("recordSupplierField"),
    matchesSupplier = shipmentSupplierMatcher(d),
    host = document.getElementById("records");
  f.value = filter;
  status.innerHTML += [
    ...new Set([
      "已入库",
      "待通知库房",
      "待发货",
      "已发货",
      "已取消",
      "待收货审核",
      "已拒绝",
      "已收货",
      "已撤回",
      ...recordRows().map((x) => x.status),
    ]),
  ]
    .map((s) => "<option>" + e(s) + "</option>")
    .join("");
  let pageNo = 1;
  const limit = 15,
    period = document.getElementById("recordPeriod"),
    day = document.getElementById("recordDay"),
    month = document.getElementById("recordMonth"),
    from = document.getElementById("recordFrom"),
    to = document.getElementById("recordTo"),
    today = recordDateKey(new Date());
  ((day.value = today),
    (month.value = today.slice(0, 7)),
    (from.value = today.slice(0, 7) + "-01"),
    (to.value = today));
  const draw = () => {
      filter = f.value;
      supplierField.hidden = filter !== "shipment";
      const key = search.value.trim().toLowerCase(),
        [start, end] = recordDateRange(period.value, day.value, month.value, from.value, to.value);
      if (start && end && start > end) {
        host.innerHTML = '<div class="empty">开始日期不能晚于结束日期</div>';
        return;
      }
      const all = recordRows();
      const arr = businessListSorted(
          "records",
          all
            .filter((x) => {
              const k = recordDateKey(x.date);
              return (
                (!start || k >= start) &&
                (!end || k <= end) &&
                (filter === "all" || filter === x.kind) &&
                (status.value === "all" || x.status === status.value) &&
                (filter !== "shipment" || matchesSupplier(x.lines, supplier.value)) &&
                [x.title, x.memo, x.id, x.docNo || short(x.id), x.sourceNo, x.products.join(" "), x.status, x.type]
                  .join(" ")
                  .toLowerCase()
                  .includes(key)
              );
            })
            .sort((a, b) => b.date.localeCompare(a.date)),
          {
            date: (x) => x.date,
            party: (x) => x.title,
            qty: (x) => x.qty,
            amount: (x) => x.amount,
            status: (x) => x.status,
          },
        ),
        pages = Math.max(1, Math.ceil(arr.length / limit));
      pageNo = Math.min(pageNo, pages);
      const rows = arr
        .slice((pageNo - 1) * limit, pageNo * limit)
        .map(renderCompactRecordRow)
        .join("");
      host.innerHTML =
        '<div class="record-count record-count-compact"><span>共 ' +
        arr.length +
        ' 条记录</span><span class="record-date-sort">' +
        businessListHead("records", "date", "日期排序").replace(/^<th[^>]*>|<\/th>$/g, "") +
        "</span></div>" +
        (arr.length
          ? '<div class="record-list records-compact"><table><colgroup><col style="width:18%"><col style="width:29%"><col style="width:11%"><col style="width:20%"><col style="width:22%"></colgroup><thead aria-label="列表排序"><tr>' +
            businessListHead("records", "date", "类型/日期") +
            businessListHead("records", "party", "往来单位") +
            businessListHead("records", "qty", "双数") +
            businessListHead("records", "amount", "金额") +
            businessListHead("records", "status", "状态") +
            "</tr></thead><tbody>" +
            rows +
            "</tbody></table></div>"
          : '<div class="empty">暂无匹配记录</div>') +
        (pages > 1
          ? '<div class="row record-paging"><button type="button" class="secondary" id="prevPage" ' +
            (pageNo === 1 ? "disabled" : "") +
            ">上一页</button><small>" +
            pageNo +
            " / " +
            pages +
            '</small><button type="button" class="secondary" id="nextPage" ' +
            (pageNo === pages ? "disabled" : "") +
            ">下一页</button></div>"
          : "");
      wireBusinessListSort(host, "records", () => {
        pageNo = 1;
        draw();
      });
      const prev = document.getElementById("prevPage"),
        next = document.getElementById("nextPage");
      (prev &&
        (prev.onclick = () => {
          (pageNo--, draw());
        }),
        next &&
          (next.onclick = () => {
            (pageNo++, draw());
          }));
    },
    reset = () => {
      ((pageNo = 1), draw());
    };
  ((f.onchange = reset),
    (search.oninput = reset),
    (supplier.onchange = reset),
    (status.onchange = reset),
    (period.onchange = () => {
      const mode2 = period.value;
      ((document.getElementById("recordDates").hidden = !["day", "pickmonth", "custom"].includes(mode2)),
        (document.getElementById("pickDay").hidden = mode2 !== "day"),
        (document.getElementById("pickMonth").hidden = mode2 !== "pickmonth"),
        (document.getElementById("pickRange").hidden = mode2 !== "custom"),
        reset());
    }));
  for (const input of [day, month, from, to]) input.onchange = reset;
  draw();
}

function renderCompactRecordRow(x) {
  const date = recordDateKey(x.date),
    t = beijingClock(x.date),
    time = Number.isFinite(+t) ? t.toISOString().slice(11, 16) : "",
    first = x.lines[0] ? get(d, "variants", x.lines[0].variant_id) : null,
    p = first ? get(d, "products", first.product_id) : null,
    spec = p ? [p.sku, first.color, first.size].filter(Boolean).join(" · ") : "";
  return (
    '<tr><td class="record-meta"><small title="' +
    e(date + " " + time + " 北京时间") +
    '">' +
    '<span class="record-doc-meta">' +
    e([x.type, date, time].filter(Boolean).join(" · ")) +
    '</span> <span class="record-doc-number">' +
    e(x.docNo || short(x.id)) +
    "</span>" +
    '</small></td><td class="record-party"><b>' +
    e(x.title) +
    '</b><small title="' +
    e(x.products.join("；")) +
    '">' +
    e(spec) +
    (x.products.length > 1 ? " · 共" + x.products.length + "个规格" : "") +
    '</small></td><td class="numeric record-qty">' +
    x.qty +
    ' 双</td><td class="numeric record-amount">' +
    (x.kind === "return" ? "<small>退款</small>" : "") +
    e(fmt(x.amount)) +
    '</td><td class="record-actions"><small class="record-status ' +
    (x.status.startsWith("待") ? "record-pending" : "") +
    '">' +
    e(x.status) +
    "</small>" +
    btn("详情", "detail:" + x.kind + ":" + x.id).replace(
      ">详情</button>",
      '><span class="record-detail-chip">详情</span></button>',
    ) +
    "</td></tr>"
  );
}

// pages/returns
function pendingReturnActions(data, r) {
  if (r.status !== "待收货审核") return "";
  let draft;
  try {
    draft = pendingReturnDraft(data, r.id);
  } catch {
    return "";
  }
  return (
    (draft.lines.length === 1 ? btn("编辑", "return-edit:" + r.id) : "") +
    btn("撤回", "return-withdraw:" + r.id, "danger")
  );
}

function returnActionLabel(zh, en, ja) {
  return document.documentElement.lang.startsWith("en") ? en : document.documentElement.lang.startsWith("ja") ? ja : zh;
}

function returnDifferenceRows(r, fieldRow) {
  return returnDifferences(r)
    .map((x) => fieldRow("退货差额（不退的钱）", fmt(x.amount) + " · " + x.reason))
    .join("");
}

function returnDifferenceActions(r, f) {
  if (r.status !== "已收货") return "";
  return (
    btn(f.canRecord ? "剩下的不退了" : "登记退货差额", "return-keep:" + r.id) +
    (returnDifferences(r).some((x) => !x.planned) ? btn("撤销退货差额", "return-unkeep:" + r.id, "danger") : "")
  );
}

function returnDifferenceDialog(id) {
  const f = returnRefundInfo(d, id);
  dlg.innerHTML =
    '<div class="row"><h2>退货差额</h2>' +
    btn("关闭", "close") +
    "</div><p>" +
    (f.canRecord
      ? "还有 " + fmt(f.due) + " 没退。商量好不退的部分记在这里，就不再显示待退。"
      : "鞋已经退回，但商量好客户仍要付一部分钱，记在这里，会算进客户欠款。") +
    '</p><p class="meta">这笔钱算店里收入，不算进毛利。</p><form id="returnDifference">' +
    field(
      "value",
      f.canRecord ? "不退多少（元）" : "客户仍要付多少（元）",
      "number",
      'inputmode="decimal" required step=".01" min=".01"' + (f.canRecord ? ' value="' + f.due + '"' : ""),
    ) +
    field("reason", "差额原因", "text", 'required maxlength="120"') +
    '<button type="submit">保存</button><p class="notice" role="status" hidden></p></form>';
  const form = dlg.querySelector("form"),
    send = form.querySelector("button"),
    status = form.querySelector("[role=status]");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (send.disabled || saving) return;
    send.disabled = true;
    try {
      const ok = await act(
        () => addReturnDifference(d, id, form.elements.value.value, form.elements.reason.value),
        (m) => {
          status.hidden = false;
          status.textContent = m;
        },
        () => {},
      );
      if (ok) showDetail("return", id);
    } finally {
      if (send.isConnected) send.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

function returnPage() {
  if (mode === "warehouse" || mode === "gate") return;
  const records2 = d.returns
      .slice()
      .reverse()
      .map((r) => {
        const sale2 = get(d, "sales", r.sale_id),
          client = get(d, "customers", sale2.customer_id),
          f = returnRefundInfo(d, r.id),
          qty2 = d.return_lines.filter((l) => l.return_id === r.id).reduce((n, l) => n + l.qty, 0);
        return { r, sale: sale2, client, f, qty: qty2, pending: r.status === "待收货审核" || f.canRecord };
      }),
    awaiting = records2.filter((x) => x.pending),
    done = records2.filter((x) => !x.pending),
    filters = [
      ["pending", "待处理", awaiting],
      ["review", "待审核", records2.filter((x) => x.r.status === "待收货审核")],
      ["all", "全部", records2],
      ["done", "已结束", done],
    ],
    by = filters.find((x) => x[0] === returnView) || filters[0],
    size = 15,
    pages = Math.max(1, Math.ceil(by[2].length / size));
  returnPageNo = Math.min(returnPageNo, pages);
  const rows = businessListSorted("return-cards", by[2], {
    date: (x) => x.r.created_at,
    customer: (x) => x.client.name,
    qty: (x) => x.qty,
    due: (x) => x.f.due,
  })
    .slice((returnPageNo - 1) * size, returnPageNo * size)
    .map(({ r, sale: sale2, client, f, qty: qty2 }) => {
      const needsReceipt = r.status === "待收货审核",
        badge = needsReceipt ? "待收货审核" : f.canRecord ? f.status : returnState(r),
        detail = btn("详情", "detail:return:" + r.id),
        action = needsReceipt
          ? btn("确认收到鞋", "approve:" + r.id, "") +
            btn("拒绝", "reject:" + r.id, "danger") +
            pendingReturnActions(d, r)
          : f.canRecord
            ? btn("登记已退款", "refund:" + r.id, "") + btn("剩下的不退了", "return-keep:" + r.id)
            : "",
        desc =
          "退货单号 " +
          short(r.id) +
          " · 销售单号 " +
          orderNumber(sale2) +
          " · " +
          qty2 +
          " 双" +
          (f.canRecord ? " · 尚未退 " + fmt(f.due) : !needsReceipt && r.status !== "已拒绝" ? " · " + f.status : "");
      return card(client.name, badge, desc, detail + action);
    })
    .join("");
  const compact = typeof compactMainTitle === "function";
  ((root.innerHTML =
    (compact
      ? compactMainTitle("退货管理") + '<div class="return-list-tools">'
      : head("退货管理", btn("新增退货", "return-new", ""))) +
    '<div class="actions return-tabs" role="group" aria-label="筛选退货">' +
    filters
      .map(
        ([key, label2, rows2]) =>
          '<button type="button" data-return-filter="' +
          key +
          '" aria-pressed="' +
          (key === returnView) +
          '" class="' +
          (key === returnView ? "" : "secondary") +
          '">' +
          label2 +
          " · " +
          rows2.length +
          "</button>",
      )
      .join("") +
    "</div>" +
    (compact ? btn("新增退货", "return-new", "return-create") + "</div>" : "") +
    businessCardSortBar("return-cards", [
      ["date", "日期"],
      ["customer", "客户"],
      ["qty", "双数"],
      ["due", "待退款"],
    ]) +
    '<div id="returnList">' +
    (rows || '<div class="empty">' + (returnView === "pending" ? "没有待处理退货" : "暂无退货记录") + "</div>") +
    "</div>" +
    (pages > 1
      ? '<div class="row record-paging"><button type="button" class="secondary" id="returnPrev" ' +
        (returnPageNo <= 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        returnPageNo +
        " / " +
        pages +
        '</small><button type="button" class="secondary" id="returnNext" ' +
        (returnPageNo >= pages ? "disabled" : "") +
        ">下一页</button></div>"
      : "")),
    root.querySelectorAll("[data-return-filter]").forEach(
      (b) =>
        (b.onclick = () => {
          var _a;
          ((returnView = b.dataset.returnFilter),
            (returnPageNo = 1),
            rememberScreen(),
            returnPage(),
            (_a = root.querySelector('[data-return-filter="' + returnView + '"]')) == null || _a.focus());
        }),
    ));
  wireBusinessListSort(root, "return-cards", () => {
    returnPageNo = 1;
    returnPage();
  });
  const prev = document.getElementById("returnPrev"),
    next = document.getElementById("returnNext");
  (prev &&
    (prev.onclick = () => {
      (returnPageNo--, returnPage());
    }),
    next &&
      (next.onclick = () => {
        (returnPageNo++, returnPage());
      }));
}

function newReturnDialog(editId) {
  let draft, line, expected;
  if (editId) {
    try {
      draft = pendingReturnDraft(d, editId);
      check(draft.lines.length === 1, "这张退货单包含多条明细，不能在此修改");
      line = draft.lines[0];
      expected = returnDraftToken(draft.r, line);
    } catch (err) {
      appAlert(err.message);
      return;
    }
  }
  const available = d.shipment_lines
      .filter((sl) => !line || sl.id === line.shipment_line_id)
      .map((sl) => ({ sl, remaining: sl.qty - returned(d, sl.id, editId) }))
      .filter((x) => x.remaining > 0),
    title =
      '<div class="row"><h2>' +
      (editId ? returnActionLabel("编辑退货", "Edit return", "返品を編集") : "新增退货") +
      "</h2>" +
      btn("关闭", "close") +
      "</div>";
  if (!available.length) {
    ((dlg.innerHTML = title + '<p class="meta">没有可退的已发货商品。请先确认原销售单已发货。</p>'),
      dlg.open || dlg.showModal(),
      (dlg.scrollTop = 0));
    return;
  }
  const options = available
    .map(({ sl, remaining }) => {
      const l = get(d, "sale_lines", sl.sale_line_id),
        s = get(d, "sales", l.sale_id),
        c = get(d, "customers", s.customer_id);
      return (
        '<option value="' +
        e(sl.id) +
        '" data-return-max="' +
        remaining +
        '">' +
        e(orderNumber(s) + " · " + c.name + " · " + label(d, get(d, "variants", l.variant_id))) +
        " · 可退 " +
        remaining +
        " 双</option>"
      );
    })
    .join("");
  dlg.innerHTML =
    title +
    '<form id="returnForm"><label>原发货明细<select name="shipment_line_id" required><option value="">选原销售型号</option>' +
    options +
    '</select></label><div class="fields">' +
    field("quantity", "退货双数", "number", 'inputmode="numeric" min="1" step="1" required') +
    field("refund", "计划退款（元）", "number", 'inputmode="decimal" min="0" step=".01" value="0" required') +
    field("kept", "退货差额（商量好不退的钱，可不填）", "number", 'inputmode="decimal" min="0" step=".01"') +
    "<div data-kept-reason hidden>" +
    field("kept_reason", "差额原因", "text", 'maxlength="120"') +
    "</div>" +
    field("resale_price", "折价再售单价", "number", 'inputmode="decimal" min="0" step=".01" required') +
    field("reason", "退货原因", "text", 'required maxlength="120"') +
    '</div><div class="actions"><button type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';
  const f = dlg.querySelector("form"),
    save = f.querySelector('[type="submit"]'),
    close = dlg.querySelector('[data-action="close"]'),
    notice = f.querySelector("[data-return-save-status]"),
    item = f.elements.shipment_line_id,
    amount2 = f.elements.quantity;
  if (line) {
    item.value = line.shipment_line_id;
    item.disabled = true;
    amount2.value = line.qty;
    f.elements.refund.value = line.refund_amount;
    f.elements.resale_price.value = line.resale_price;
    f.elements.reason.value = draft.r.reason;
    const kept = returnDifferences(draft.r)[0];
    if (kept) {
      f.elements.kept.value = kept.amount;
      f.elements.kept_reason.value = kept.reason;
    }
  }
  // 应退多少按原单已收的钱自动算；改差额或改退款，另一个跟着变
  const expected0 = (fen) => {
      const n = Number(amount2.value);
      return item.value && Number.isInteger(n) && n > 0 ? expectedReturnRefund(d, item.value, n, fen, editId) : 0;
    },
    fenOf = (el) => (Number(el.value) > 0 ? Math.round(Number(el.value) * 100) : 0),
    showKeptReason = () => {
      f.querySelector("[data-kept-reason]").hidden = !fenOf(f.elements.kept);
      f.elements.kept_reason.required = fenOf(f.elements.kept) > 0;
    },
    fillRefund = () => {
      f.elements.refund.value = yuan(expected0(fenOf(f.elements.kept)));
      showKeptReason();
    };
  amount2.addEventListener("input", fillRefund);
  f.elements.kept.addEventListener("input", fillRefund);
  f.elements.refund.addEventListener("input", () => {
    const due = expected0(0);
    if (due > 0) f.elements.kept.value = due > fenOf(f.elements.refund) ? yuan(due - fenOf(f.elements.refund)) : "";
    showKeptReason();
  });
  showKeptReason();
  item.onchange = () => {
    var _a;
    const max = (_a = item.options[item.selectedIndex]) == null ? void 0 : _a.dataset.returnMax;
    max ? (amount2.max = max) : amount2.removeAttribute("max");
  };
  item.onchange();
  item.addEventListener("change", fillRefund);
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), save.disabled)) return;
    const values = {};
    for (const k of ["shipment_line_id", "quantity", "refund", "kept", "kept_reason", "resale_price", "reason"])
      values[k] = f.elements[k].value;
    const report = (message) => {
      ((notice.hidden = !1), (notice.textContent = message));
    };
    ((save.disabled = !0), (close.disabled = !0), report("正在保存到数据库…"));
    try {
      await act(
        () => (editId ? editPendingReturn(d, editId, values, expected) : requestReturn(d, values)),
        report,
        () => {
          if (!editId) {
            returnView = "pending";
            returnPageNo = 1;
          }
          dlg.close();
        },
      );
    } finally {
      ((save.disabled = !1), (close.disabled = !1));
    }
  }),
    dlg.open || dlg.showModal(),
    (dlg.scrollTop = 0));
}

// pages/sale-confirm
function sameSaleSelection(a, b) {
  return (
    !!a?.variant_id &&
    a.variant_id === b.variant_id &&
    (a.supplier_id || "") === (b.supplier_id || "") &&
    (a.condition || "正品") === (b.condition || "正品")
  );
}

function existingSaleSelection(lines, index, candidate) {
  return lines.findIndex((line, i) => i !== index && sameSaleSelection(candidate, line));
}

function saleDuplicateLines(lines) {
  return lines.flatMap((line, index) => {
    const first = lines.findIndex((earlier, i) => i < index && sameSaleSelection(line, earlier));
    return first < 0 ? [] : [{ first, index }];
  });
}

function saleDuplicateMessage({ first }) {
  return "这款鞋已在第 " + (first + 1) + " 行，同款同码只开一行。请回第 " + (first + 1) + " 行增加双数。";
}

function saleWithExtras(data, draft, photo) {
  const duplicate = saleDuplicateLines(draft.lines)[0];
  if (duplicate) throw Error(saleDuplicateMessage(duplicate));
  const actual = Number(draft.paid) > 0 && draft.cashState ? confirmedCashDate(draft.occurredOn) : null; // 在任何写入前核实实际日期。
  const id = sale(data, draft);
  if (Number(draft.paid) > 0) {
    const cash = data.payments.find((p) => p.sale_id === id);
    if (cash) {
      cash.method = draft.method || "未记录";
      if (actual) Object.assign(cash, actual);
    }
  }
  if (photo) add(data, "attachments", { business_type: "sale", business_id: id, storage_path: "local-preview", photo });
  return id;
}

function saleSupplierSignature(data, saleId) {
  const source = lotSupplierLookup(data),
    allocated = new Map();
  for (const l of data.sale_lines)
    if (l.sale_id === saleId) {
      const k = JSON.stringify([l.variant_id, l.condition || "正品", cents(l.unit_price), source(l.lot_id)]);
      allocated.set(k, (allocated.get(k) || 0) + l.qty);
    }
  return JSON.stringify([...allocated].sort(([a], [b]) => a.localeCompare(b)));
}

function openSaleConfirm(form, draft, photo, trial = null) {
  if (dlg.open || saving || !form.isConnected) return;
  if (!trial && typeof hasSharedSaleTicketSettings === "function" && hasSharedSaleTicketSettings()) {
    void launchSharedSaleTicketReview(form, draft, photo, openSaleConfirm);
    return;
  }
  const copy = appCloneData(d),
    sampleId = saleWithExtras(copy, draft, photo),
    supplierSignature = saleSupplierSignature(copy, sampleId);
  let trialPreview = null;
  if (trial) {
    const sample = get(copy, "sales", sampleId);
    trialPreview = trial.ticket.prepareSharedDemoTicket(trial.state, sample.receipt_snapshot);
    if (trialPreview) sample.receipt_snapshot = trialPreview.preview;
  }
  const fieldRow = (k, v) => "<div><dt>" + e(k) + "</dt><dd>" + e(v || "未填写") + "</dd></div>";
  // 测试版按同一套纸单模板预览；确认、金额校验和附件通用，正式版保留原预览。
  const review =
    typeof salesThermalDraftMarkup === "function"
      ? salesThermalDraftMarkup(copy, sampleId)
      : saleDetail(sampleId, fieldRow, () => "", copy, true);
  const paidDateLabel = typeof salesThermalDraftMarkup === "function" ? "填写的收款日期：" : "实际收款日期：";
  dlg.innerHTML =
    '<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>' +
    btn("返回修改", "close") +
    '</div><p class="meta">请核对，确认后才会生成销售单。</p>' +
    (draft.occurredOn ? '<p class="meta">' + paidDateLabel + e(draft.occurredOn) + "</p>" : "") +
    review +
    (photo ? '<img class="sale-review-photo" alt="附件照片" src="' + e(photo) + '">' : "") +
    '<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button type="button" data-sale-confirm-submit>确认开单</button></div></section>';
  const confirm = dlg.querySelector("[data-sale-confirm-submit]"),
    back = dlg.querySelector('[data-action="close"]'),
    note = dlg.querySelector("[data-sale-confirm-status]");
  const report = (msg) => {
    note.hidden = false;
    note.textContent = interfaceLanguage.translate(msg);
  };
  let attemptedId;
  function closeAfterSave() {
    draftTouched = false;
    const waitBack = navState?.layer === "detail" && history.state?.shoeNav === navSession;
    if (waitBack) {
      let done = false;
      const proceed = () => {
        if (done) return;
        done = true;
        window.removeEventListener("popstate", proceed);
        if (screen === "sale" && form.isConnected) route("ship");
      };
      window.addEventListener("popstate", proceed, { once: true });
      setTimeout(proceed, 450);
      dlg.close();
    } else {
      dlg.close();
      route("ship");
    }
  }
  confirm.onclick = async () => {
    if (saving || confirm.disabled || !dlg.open || !form.isConnected) return;
    confirm.disabled = back.disabled = true;
    report("正在保存到数据库…");
    if (syncPending)
      try {
        await syncPending;
      } catch (err) {}
    if (!confirm.isConnected || !dlg.open || !form.isConnected) return;
    try {
      const checked = trial ? appCloneData(readSharedSaleTicketSettings()) : null;
      if (!confirm.isConnected || !dlg.open || !form.isConnected || (trial && !ownerMode())) return;
      const ok =
        (attemptedId && d.sales.some((s) => s.id === attemptedId)) ||
        (await act(
          () => {
            const savedId = saleWithExtras(d, draft, photo);
            check(saleSupplierSignature(d, savedId) === supplierSignature, "供货来源已变化，请返回修改，再预览确认。");
            if (trial) {
              const order = get(d, "sales", savedId);
              order.receipt_snapshot = trial.ticket.confirmSharedDemoTicket(
                checked,
                trialPreview,
                order.receipt_snapshot,
              );
            }
            attemptedId = savedId;
          },
          report,
          () => {},
          false,
        ));
      if (ok && confirm.isConnected && dlg.open) {
        // 测试版可以在同一次保存确认后打开原单；正式版未配置时走原来的发货跳转。
        if (typeof showTestSaleAfterSave !== "function" || !showTestSaleAfterSave(attemptedId)) closeAfterSave();
      } else if (confirm.isConnected) {
        confirm.disabled = back.disabled = false;
      }
    } catch (err) {
      if (confirm.isConnected) {
        report(err.message);
        confirm.disabled = back.disabled = false;
      }
    }
  };
  dlg.showModal();
  dlg.scrollTop = 0;
}

// pages/sale-edit
function pendingSaleReopenLots(data, id) {
  const own = new Map();
  for (const row of data.sale_lines) if (row.sale_id === id) own.set(row.lot_id, (own.get(row.lot_id) || 0) + row.qty);
  const result = new Map();
  for (const row of lots(data))
    if (!result.has(row.lot_id))
      result.set(row.lot_id, { ...row, available: row.available + (own.get(row.lot_id) || 0) });
  return result;
}

function pendingSaleReopenChoiceKey(line, source) {
  return JSON.stringify([line.variant_id, line.condition, source(line.lot_id) || ""]);
}

function pendingSaleReopenChoices(data, id, source = lotSupplierLookup(data)) {
  const groups = new Map();
  for (const lot of pendingSaleReopenLots(data, id).values()) {
    if (!["正品", "折价"].includes(lot.condition)) continue;
    const key = pendingSaleReopenChoiceKey(lot, source),
      group = groups.get(key) || {
        id: key,
        variant_id: lot.variant_id,
        condition: lot.condition,
        supplier_id: source(lot.lot_id) || "",
        available: 0,
        lots: [],
      };
    group.available += Math.max(0, lot.available);
    group.lots.push(lot);
    groups.set(key, group);
  }
  return groups;
}

function reopenPendingSale(data, id, { customer_id, delivery, memo, pickingNote, lines, expected }) {
  return atomic(data, (x) => {
    const order = get(x, "sales", id),
      oldLines = x.sale_lines.filter((l) => l.sale_id === id);
    check(canEditPendingSale(x, order), "已通知库房、发货、退货或取消，不能直接修改此销售单。");
    check(expected === pendingSaleEditVersion(x, order), "这张单已变化，请返回详情重新打开再修改。");
    const customer = get(x, "customers", customer_id);
    check(customer_id === order.customer_id || !customer.inactive_at, "此客户已停用，请选择其他客户。");
    check(
      customer_id === order.customer_id || !x.payments.some((p) => p.sale_id === id),
      "已有收款或退款记录，不能更换客户。",
    );
    check(Array.isArray(lines) && lines.length > 0, "请保留至少一双；整单不要了请取消订单。");
    const source = lotSupplierLookup(x),
      choices = pendingSaleReopenChoices(x, id, source),
      oldById = new Map(oldLines.map((l) => [l.id, l])),
      seen = new Set(),
      keys = new Map(),
      requested = new Map(),
      drafts = [],
      prepared = [];
    let pairs = 0,
      total = 0,
      totalCost = 0;
    for (const row of lines) {
      const previous = row.id ? oldById.get(row.id) : null;
      check(!row.id || (previous && !seen.has(row.id)), "原开单明细已变化，请重新打开。");
      if (row.id) seen.add(row.id);
      check(String(row.qty ?? "").trim() !== "" && String(row.price ?? "").trim() !== "", "请填写双数和每双售价。");
      const q = Number(row.qty),
        price = amount(row.price);
      check(Number.isSafeInteger(q) && q >= 0 && q <= 1e6, "双数须为非负整数。");
      if (!q) continue;
      const group = choices.get(row.selection),
        unchanged = previous && row.selection === pendingSaleReopenChoiceKey(previous, source);
      check(group, "请选择有效的商品及供货商。");
      // 历史拆批明细可继续保持原来几行；新增或换品时禁止重复选同一规格。
      if (keys.has(row.selection)) check(unchanged && keys.get(row.selection), "这组商品已录入，请修改原行双数。");
      keys.set(row.selection, Boolean(unchanged));
      total += q * Math.round(price * 100);
      pairs += q;
      check(Number.isSafeInteger(total) && Number.isSafeInteger(pairs), "销售金额或双数超出安全范围。");
      drafts.push({ previous, group, unchanged, q, left: q, price, parts: [] });
    }
    const take = (draft, lot, max) => {
      const used = requested.get(lot.lot_id) || 0,
        available = Math.max(0, lot.available - used);
      check(
        Number.isSafeInteger(available) &&
          Number.isFinite(lot.unit_cost) &&
          lot.unit_cost >= 0 &&
          money(lot.unit_cost) === lot.unit_cost,
        "原批次成本或库存无效。",
      );
      const n = Math.min(max, draft.left, available);
      if (!n) return;
      requested.set(lot.lot_id, used + n);
      draft.left -= n;
      totalCost += n * Math.round(lot.unit_cost * 100);
      check(Number.isSafeInteger(totalCost), "销售金额或双数超出安全范围。");
      const prior = draft.parts.find((p) => p.lot_id === lot.lot_id);
      if (prior) prior.qty += n;
      else
        draft.parts.push({
          sale_id: id,
          variant_id: lot.variant_id,
          lot_id: lot.lot_id,
          qty: n,
          unit_price: draft.price,
          unit_cost: lot.unit_cost,
          condition: lot.condition,
        });
    };
    // 已有未修改的规格先保留自己的原批次，再以正常销售的库存批次顺序分配新增双数。
    for (const draft of drafts)
      if (draft.unchanged) {
        const lot = draft.group.lots.find((l) => l.lot_id === draft.previous.lot_id);
        if (lot) take(draft, lot, draft.previous.qty);
      }
    for (const draft of drafts) {
      for (const lot of draft.group.lots) {
        if (!draft.left) break;
        take(draft, lot, draft.left);
      }
      check(!draft.left, "商品库存不足，请减少双数。");
      for (const [index, fields] of draft.parts.entries())
        prepared.push({ previous: index === 0 ? draft.previous : null, fields });
    }
    check(pairs > 0, "请保留至少一双；整单不要了请取消订单。");
    check(total >= pendingSaleNetPaid(x, id), "修改后的金额不能少于实际已收款；不会自动退款。");
    const deliveryFields = deliveryInfo(delivery, order.phone);
    const edits = Array.isArray(order.edit_history) ? order.edit_history : [];
    edits.push({
      edited_at: stamp(),
      ...(order.receipt_snapshot ? { previous_receipt: appCloneData(order.receipt_snapshot) } : {}),
      customer_id: order.customer_id,
      delivery: {
        recipient: order.recipient || "",
        phone: order.phone || "",
        delivery_address: order.delivery_address || "",
      },
      notes: order.notes || "",
      picking_note: order.picking_note || "",
      lines: oldLines.map(({ id, qty, unit_price, unit_cost, variant_id, lot_id, condition }) => ({
        id,
        qty,
        unit_price,
        unit_cost,
        variant_id,
        lot_id,
        condition,
      })),
    });
    order.edit_history = edits;
    Object.assign(order, { customer_id, ...deliveryFields, notes: String(memo ?? order.notes ?? "").slice(0, 300) });
    if (pickingNote !== undefined) {
      delete order.picking_note;
      Object.assign(order, pickingNoteField(pickingNote));
    }
    x.sale_lines = x.sale_lines.filter((l) => l.sale_id !== id);
    for (const row of prepared) {
      if (row.previous) x.sale_lines.push({ ...row.previous, ...row.fields });
      else add(x, "sale_lines", row.fields);
    }
    // 原ID、号码、日期、实际收退款、附件不改；原票及旧明细保留在审计记录。
    captureOriginalReceipt(x, "sale", id, { reissue: true });
    return id;
  });
}

function pendingSaleEditor(id) {
  const order = get(d, "sales", id);
  if (!canEditPendingSale(d, order)) {
    appAlert("此订单不能直接修改。");
    return;
  }
  const original = d.sale_lines.filter((l) => l.sale_id === id),
    expected = pendingSaleEditVersion(d, order);
  const paid = pendingSaleNetPaid(d, id),
    source = lotSupplierLookup(d),
    available = pendingSaleReopenChoices(d, id, source);
  const hasCash = d.payments.some((p) => p.sale_id === id);
  const customers = d.customers.filter((c) => c.id === order.customer_id || !c.inactive_at);
  const customerInput = hasCash
    ? "<p>客户：<strong>" + e(get(d, "customers", order.customer_id).name) + "</strong>（已有收退款记录，不能更换）</p>"
    : '<label>客户<select name="customer_id">' +
      customers
        .map(
          (c) =>
            '<option value="' +
            e(c.id) +
            '"' +
            (c.id === order.customer_id ? " selected" : "") +
            ">" +
            e(c.name) +
            "</option>",
        )
        .join("") +
      "</select></label>";
  const choices = [...available.values()]
    .filter((group) => group.available > 0 || original.some((r) => pendingSaleReopenChoiceKey(r, source) === group.id))
    .map((group) => ({
      id: group.id,
      title:
        label(d, get(d, "variants", group.variant_id)) +
        " · " +
        group.condition +
        " · " +
        (d.suppliers.find((c) => c.id === group.supplier_id)?.name || "未记录供货商") +
        " · 可用 " +
        group.available +
        " 双",
    }));
  const lotOptions = (selected) =>
    '<option value="">请选择商品及供货商</option>' +
    choices
      .map(
        (l) =>
          '<option value="' + e(l.id) + '"' + (l.id === selected ? " selected" : "") + ">" + e(l.title) + "</option>",
      )
      .join("") +
    (selected && !choices.some((l) => l.id === selected)
      ? '<option value="' + e(selected) + '" selected>原商品已不可用，请重新选择</option>'
      : "");
  const lineMarkup = (line) =>
    '<fieldset data-reopen-line data-line-id="' +
    e(line?.id || "") +
    '"><div class="row"><strong>商品明细</strong><button type="button" class="secondary" data-reopen-remove>移除</button></div><label>商品及供货商<select name="reopenLot" data-reopen-lot required>' +
    lotOptions(line ? pendingSaleReopenChoiceKey(line, source) : "") +
    '</select></label><div class="row"><label>双数<input name="reopenQty" data-reopen-qty type="number" inputmode="numeric" required min="0" max="1000000" step="1" value="' +
    e(line?.qty ?? "") +
    '"></label><label>每双售价（元）<input name="reopenPrice" data-reopen-price type="number" inputmode="decimal" required min="0" max="1000000000" step=".01" value="' +
    e(line?.unit_price ?? "") +
    '"></label></div></fieldset>';
  const attachmentCount = d.attachments.filter((a) => a.business_type === "sale" && a.business_id === id).length;
  dlg.innerHTML =
    '<div class="row"><h2>编辑销售单 · ' +
    e(orderNumber(order)) +
    "</h2>" +
    btn("关闭", "close") +
    '</div><form id="pendingSaleEdit" class="panel" data-sale-reopen><p class="meta">原单日期：' +
    e(dt(order.created_at)) +
    "</p>" +
    customerInput +
    field("recipient", "收货人", "text", 'maxlength="120" value="' + e(order.recipient || "") + '"') +
    phoneField("电话", order.phone) +
    field("delivery_address", "收货地址", "text", 'maxlength="500" value="' + e(order.delivery_address || "") + '"') +
    field("memo", "备注", "text", 'maxlength="300" value="' + e(order.notes || "") + '"') +
    field(
      "pickingNote",
      "配货备注（给库房看，别写价格）",
      "text",
      'maxlength="200" value="' + e(order.picking_note || "") + '"',
    ) +
    (attachmentCount ? '<p class="meta">原附件 ' + attachmentCount + " 张继续保留。</p>" : "") +
    '<p class="meta">整单重新录入，可增删商品并重新选供货商。原单在保存成功前保持不变，已收退款不重复登记。</p><div data-reopen-lines>' +
    original.map(lineMarkup).join("") +
    '</div><button type="button" class="secondary" data-reopen-add>＋ 添加商品</button><p data-edit-total aria-live="polite"></p><p class="meta" data-edit-status role="status" hidden></p><button type="submit">保存修改</button></form>';
  const f = dlg.querySelector("form"),
    holder = f.querySelector("[data-reopen-lines]"),
    save = f.querySelector('[type="submit"]'),
    status = f.querySelector("[data-edit-status]"),
    back = dlg.querySelector("[data-action]");
  const getLines = () =>
    [...holder.children].map((row) => ({
      id: row.dataset.lineId,
      selection: row.querySelector("[data-reopen-lot]").value,
      qty: row.querySelector("[data-reopen-qty]").value,
      price: row.querySelector("[data-reopen-price]").value,
    }));
  const refresh = () => {
    const total = getLines().reduce((n, l) => n + Number(l.qty) * Math.round(Number(l.price) * 100), 0);
    const show = Number.isSafeInteger(total) ? fmt(total / 100) : "—";
    f.querySelector("[data-edit-total]").textContent =
      "修改后合计：" +
      show +
      " · 已收：" +
      fmt(paid / 100) +
      " · 应收：" +
      (Number.isSafeInteger(total) ? fmt(Math.max(0, total - paid) / 100) : "—") +
      (total < paid ? " · 低于已收款，不能保存。不会自动退款。" : "");
  };
  const report = (m) => {
    status.textContent = m;
    status.hidden = false;
  };
  f.addEventListener("input", refresh);
  f.addEventListener("change", refresh);
  f.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-reopen-add]")) {
      holder.insertAdjacentHTML("beforeend", lineMarkup(null));
      refresh();
    }
    const remove = ev.target.closest("[data-reopen-remove]");
    if (remove) {
      remove.closest("[data-reopen-line]").remove();
      refresh();
    }
  });
  refresh();
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (save.disabled || saving) return;
    const draft = {
      expected,
      customer_id: f.elements.customer_id?.value || order.customer_id,
      delivery: {
        recipient: f.elements.recipient.value,
        phone: f.elements.phone.value,
        delivery_address: f.elements.delivery_address.value,
      },
      memo: f.elements.memo.value,
      pickingNote: f.elements.pickingNote.value,
      lines: getLines(),
    };
    const controls = [...f.querySelectorAll("input,select,textarea,button"), back].map((control) => [
      control,
      control.disabled,
    ]);
    controls.forEach(([control]) => (control.disabled = true));
    status.hidden = true;
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!f.isConnected) return;
      const ok = await act(
        () => reopenPendingSale(d, id, draft),
        report,
        () => {},
      );
      // act 的成功回调先于界面解锁；等保存确认且 finally 解锁后再开已保存原票。
      if (ok && f.isConnected && dlg.open) {
        report("已保存");
        showDetail("sale", id);
      }
    } finally {
      if (save.isConnected) controls.forEach(([control, disabled]) => (control.disabled = disabled));
    }
  });
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}
