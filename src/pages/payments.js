"use strict";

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
        showMessage(msg, text);
      };
    if (returnId && !confirmEarlyCash(date, beijingDateKey(get(d, "returns", returnId).created_at))) return;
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
        (m) => showMessage(f.querySelector("[role=status]"), m),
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
        row.debt === row.remaining // 手机上和未收一样就不重复显示
          ? readOnlyFinanceAmount(row.debt, row.debt > 0)
          : "<span data-differs>" + readOnlyFinanceAmount(row.debt, row.debt > 0) + "</span>",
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
    if (!sale.opening && !confirmEarlyCash(input.date, beijingDateKey(sale.created_at))) return;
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
    if (!purchase.opening && !confirmEarlyCash(input.date, beijingDateKey(purchase.ordered_at || purchase.created_at)))
      return;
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
  return readOnlyFinanceAmount(fen);
}

function showCustomerReceiptHistory(id) {
  if (!canReadReceiptAudit()) return;
  const sale = get(d, "sales", id);
  const payments = d.payments.filter((p) => p.sale_id === id && p.direction === "收入" && !p.return_id); // 原始收款与撤销保留在本单历史。
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>收款记录</h2>' +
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

// 收付日期早于开单日，多半是选错；也可能真是提前付的订金，所以只确认，不拦
function confirmEarlyCash(date, since) {
  if (!isCashDate(date) || !since) return true;
  return (
    date >= since ||
    appConfirm(
      "实际收付日期 " +
        date +
        " 早于单据日期 " +
        since +
        "。如果是提前付的订金，点「确定」；如果选错了，点「取消」回去修改。",
    )
  );
}

// 售价或进价填 0：可能是赠品，也可能是漏填
function confirmZeroPrice(lines, key, name) {
  const pairs = lines.filter((l) => cents(l[key]) === 0).reduce((n, l) => n + Number(l.qty || 0), 0);
  return (
    !pairs || appConfirm("有 " + pairs + " 双" + name + "是 0 元。是赠品就点「确定」；漏填了就点「取消」回去修改。")
  );
}

async function persistReceiptForm(form, write, done) {
  const button = form.querySelector('[type="submit"]'),
    close = dlg.querySelector('[data-action="close"]'),
    status = form.querySelector('[role="status"]');
  if (button.disabled || !canWriteReceiptAudit()) return; // 连点和回车不会保存两次。
  const report = (message) => {
    if (status.isConnected) {
      showMessage(status, message);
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
    '<div class="row" data-view-only><h2>付款记录</h2>' +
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
