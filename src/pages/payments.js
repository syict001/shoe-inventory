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

// 这张单最后一笔有效收款的日期；撤销的不算。旧流水没记实际日期的，按录入那天
function lastReceiptDay(data, saleId) {
  return (
    data.payments
      .filter((p) => p.sale_id === saleId && p.direction === "收入" && !p.voided_at)
      .map((p) => p.occurred_on || fdate(p.created_at))
      .filter(Boolean)
      .sort()
      .at(-1) || ""
  );
}

function cancelSaleWithConfirmedRefundDate(data, id, reason, confirmed, method, expectedPaid, date) {
  return atomic(data, (draft) => {
    const occurredOn = expectedPaid > 0 ? confirmedCashDate(date).occurred_on : null;
    // 全额退款要等钱都收到以后才可能发生
    if (occurredOn) check(occurredOn >= lastReceiptDay(draft, id), "实际退款日期不能早于最后一笔收款日期");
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
    btn("payment.cancelSaleClose", "关闭", "close") +
    '</div><p>取消后释放全部预占库存，保留原单及操作记录。已通知库房的订单，请先让库房停止发货。</p><form id="cancelSaleForm">' +
    field("reason", "取消原因", "text", 'required maxlength="120"') +
    (paid > 0
      ? '<p class="notice">已收款 ' +
        e(fmt(paid)) +
        "。请先实际全额退还客户；本系统不进行转账。</p>" +
        paymentMethods() +
        field(
          "refund_date",
          "实际退款日期",
          "date",
          'required min="' + e(lastReceiptDay(d, id)) + '" max="' + fdate(new Date()) + '"',
        ) +
        '<label><input name="refund" type="checkbox" required> 已实际全额退款</label>'
      : "") +
    '<button data-use="payment.cancelSaleSubmit" class="danger" type="submit">确认取消销售单</button><p role="status" class="meta"></p></form>';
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
      btn("payment.refundClose", "关闭", "close") +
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
      '<button data-use="payment.refundSubmit" type="submit" data-save-label="确认已退款">确认已退款</button><p class="meta" role="status" hidden></p></form>'),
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

// 客户一次付一笔钱：从开单最早的单开始抵，抵完一张再抵下一张
function planCustomerReceipt(data, ids, fen) {
  const wanted = new Set(ids),
    sales = new Map(data.sales.map((x) => [x.id, x])),
    orders = financeBook(data)
      .orders.filter((o) => o.kind === "sale" && wanted.has(o.id) && o.balance > 0)
      .map((o) => ({ ...o, number: orderNumber(sales.get(o.id)) }))
      .sort(
        (a, b) =>
          String(a.date).localeCompare(String(b.date)) || a.number.localeCompare(b.number, "zh-CN", { numeric: true }),
      );
  let rest = fen;
  const rows = orders.map((o) => {
    const part = Math.min(rest, o.balance);
    rest -= part;
    return { id: o.id, partyId: o.partyId, number: o.number, balance: o.balance, part };
  });
  return { rows, over: rest, total: sumFinanceCents(rows, (x) => x.balance) };
}

// 每张单各记一笔收款，要么全部记上，要么一笔都不记。plan 是店主在画面上看过的分法。
function recordCustomerReceiptAuto(data, ids, input) {
  return atomic(data, (draft) => {
    const text = String(input.value ?? "").trim();
    check(/^\d{1,10}(?:\.\d{1,2})?$/.test(text), "请输入有效的收款金额，最多两位小数");
    const fen = cents(Number(text)),
      done = draft.payments.filter((p) => p.receipt_batch === input.token);
    check(fen > 0 && typeof input.token === "string" && input.token.length >= 16, "收款金额必须大于零");
    if (done.length) {
      check(
        done.every((p) => !p.voided_at) && sumFinanceCents(done, (p) => cents(p.amount)) === fen,
        "此收款已处理，请返回刷新核对",
      );
      return done.map((p) => p.id); // 同一张表单重复提交，不再记一遍
    }
    const { rows, over } = planCustomerReceipt(draft, ids, fen),
      parts = rows.filter((x) => x.part);
    check(over === 0, "金额不能超过这位客户当前共欠的金额");
    check(new Set(rows.map((x) => x.partyId)).size === 1 && rows[0].partyId, "往来单位未核实，请先核对原单");
    check(
      JSON.stringify(parts.map((x) => [x.id, x.part])) === JSON.stringify(input.plan),
      "这位客户的欠款刚刚有变化，请关闭后重新打开再登记",
    );
    return parts.map((x, i) => {
      const id = recordCustomerReceipt(draft, x.id, {
        ...input,
        value: String(yuan(x.part)),
        token: input.token + "-" + (i + 1),
      });
      get(draft, "payments", id).receipt_batch = input.token;
      return id;
    });
  });
}

function receiptPlanText(plan, fen) {
  if (!fen) return '<p class="meta">填好金额，这里会显示分到哪几张单。</p>';
  if (plan.over)
    return '<p data-tone="error">' + "金额超过当前共欠的 " + readOnlyFinanceAmount(plan.total) + " 元，请核对。</p>";
  const rest = plan.rows.filter((x) => !x.part);
  return (
    plan.rows
      .filter((x) => x.part)
      .map(
        (x) =>
          '<div class="receipt-part"><span translate="no">' +
          e(x.number) +
          "</span><b>" +
          readOnlyFinanceAmount(x.part) +
          "</b><small>" +
          (x.part === x.balance ? "结清" : "还欠 " + readOnlyFinanceAmount(x.balance - x.part)) +
          "</small></div>",
      )
      .join("") +
    (rest.length
      ? '<p class="meta">其余 ' +
        rest.length +
        " 张单不变，还欠 " +
        readOnlyFinanceAmount(sumFinanceCents(rest, (x) => x.balance)) +
        "</p>"
      : "") +
    '<p class="receipt-after">登记后共欠 ' +
    readOnlyFinanceAmount(plan.total - fen) +
    " 元</p>"
  );
}

// choices：这位客户还没收齐的单。有几张时默认自动分，也可以改成只记在某一张。
function openCustomerReceipt(id, choices = [], auto = choices.length > 1) {
  if (mode === "preview" || saving) return; // 离线预览不允许将试算当成实际收款。
  const sale = get(d, "sales", id),
    order = financeBook(d).orders.find((row) => row.kind === "sale" && row.id === id); // 显示当前仍未收金额。
  if (!auto && (!order?.partyId || order.balance <= 0 || sale.status === "已取消")) {
    appAlert("这张销售单没有可登记的未收金额。");
    return;
  }
  const token = appRandomUUID(); // 同一打开的表单重试使用同一收款编号。
  dlg.innerHTML =
    '<div class="row"><h2>登记收款</h2>' +
    btn("payment.receiptClose", "关闭", "close") +
    "</div><p>" +
    e(order.party) +
    (auto ? " · " + choices.length + " 张未结单" : " · " + e(orderNumber(sale))) +
    " · 当前未收 " +
    readOnlyFinanceAmount(auto ? planCustomerReceipt(d, choices, 0).total : order.balance) +
    ' 元</p><form id="customerReceiptForm">' +
    debtChoice("sale", auto ? "auto" : id, choices) +
    '<label>实际收到金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>' +
    (auto ? '<div class="receipt-plan" data-receipt-plan aria-live="polite"></div>' : "") +
    '<label>实际到账日<input name="date" type="date" value="' +
    e(fdate(new Date())) +
    '" required></label>' +
    paymentMethods() +
    '<label>备注<input name="notes" maxlength="300"></label><button data-use="payment.receiptSubmit" type="submit">确认到账并登记</button><p role="status" class="notice" hidden></p></form>'; // 明确是已到账，不把约定付款当成实收。
  const form = dlg.querySelector("#customerReceiptForm"), // 表单不允许脱离销售单保存。
    amount = form.elements.amount,
    fen = () => (/^\d{1,10}(?:\.\d{1,2})?$/.test(amount.value.trim()) ? cents(Number(amount.value)) : 0);
  if (auto) {
    amount.oninput = () => {
      form.querySelector("[data-receipt-plan]").innerHTML = receiptPlanText(
        planCustomerReceipt(d, choices, fen()),
        fen(),
      );
    };
    amount.oninput();
  }
  wireDebtChoice(form, (x) => openCustomerReceipt(x === "auto" ? choices[0] : x, choices, x === "auto"));
  form.onsubmit = (ev) => {
    ev.preventDefault();
    if (!form.reportValidity()) return;
    const parts = auto ? planCustomerReceipt(d, choices, fen()).rows.filter((x) => x.part) : [],
      input = {
        value: amount.value,
        date: form.elements.date.value,
        method: form.elements.method.value,
        notes: form.elements.notes.value,
        token,
        plan: parts.map((x) => [x.id, x.part]),
      },
      days = (auto ? parts.map((x) => get(d, "sales", x.id)) : [sale])
        .filter((x) => !x.opening)
        .map((x) => beijingDateKey(x.created_at));
    if (days.length && !confirmEarlyCash(input.date, days.sort().at(-1))) return;
    return persistReceiptForm(
      form,
      () => (auto ? recordCustomerReceiptAuto(d, choices, input) : recordCustomerReceipt(d, id, input)),
      () => dlg.close(),
    ); // 后端确认成功才退出。
  };
  dlg.open || dlg.showModal();
}

function openSupplierPayment(id, choices = []) {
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
    btn("payment.payableClose", "关闭", "close") +
    "</div><p>" +
    e(order.party + " · " + orderNumber(purchase)) +
    " · 当前待付 " +
    readOnlyFinanceAmount(order.balance) +
    ' 元</p><form id="supplierPaymentForm">' +
    debtChoice("purchase", id, choices) +
    '<label>实际付出金额（元）<input name="amount" type="number" inputmode="decimal" min="0.01" max="' +
    yuan(order.balance) +
    '" step="0.01" required></label><label>实际付款日期<input name="date" type="date" value="' +
    e(fdate(new Date())) +
    '" max="' +
    e(fdate(new Date())) +
    '" required></label>' +
    paymentMethods() +
    '<label>备注<input name="notes" maxlength="300"></label><button data-use="payment.payableSubmit" type="submit">确认付款并登记</button><p role="status" class="notice" hidden></p></form>';
  const form = dlg.querySelector("#supplierPaymentForm");
  wireDebtChoice(form, (x) => openSupplierPayment(x, choices));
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

// 自动分开记的收款：写明是哪一笔钱里的
function receiptBatchText(payment) {
  const all = payment.receipt_batch ? d.payments.filter((p) => p.receipt_batch === payment.receipt_batch) : [];
  return all.length > 1
    ? '<p class="meta">客户一次付了 ' +
        receiptAuditAmount(sumFinanceCents(all, (p) => cents(p.amount))) +
        " 元，自动分到 " +
        all.length +
        " 张单。</p>"
    : "";
}

function showCustomerReceiptHistory(id) {
  if (!canReadReceiptAudit()) return;
  const sale = get(d, "sales", id);
  const payments = d.payments.filter((p) => p.sale_id === id && p.direction === "收入" && !p.return_id); // 原始收款与撤销保留在本单历史。
  dlg.innerHTML =
    '<div class="row" data-view-only><h2>收款记录</h2>' +
    btn("payment.receiptHistoryClose", "关闭", "close") +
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
          receiptBatchText(p) +
          (p.voided_at
            ? '<p class="meta">已撤销 · ' + e(dt(p.voided_at)) + " · " + e(p.void_reason || "") + "</p>"
            : canWriteReceiptAudit() && canVoidCustomerReceipt(d, p)
              ? '<button data-use="payment.receiptVoid" type="button" class="secondary" data-void-receipt="' + e(p.id) + '">撤销误记</button>'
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
    btn("payment.receiptVoidClose", "关闭", "close") +
    "</div><p>只有实际没收到这笔钱才撤销。原记录保留，不会退钱给客户。</p><p>原收款：" +
    receiptAuditAmount(cents(payment.amount)) +
    ' 元</p><form id="voidCustomerReceiptForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button data-use="payment.receiptVoidSubmit" type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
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
    btn("payment.payableHistoryClose", "关闭", "close") +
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
              ? '<button data-use="payment.payableVoid" type="button" class="secondary" data-void-payment="' + e(p.id) + '">撤销误记</button>'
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
    btn("payment.payableVoidClose", "关闭", "close") +
    "</div><p>只有实际没付出这笔钱才撤销。原记录保留，待付金额会加回来。</p><p>原付款：" +
    receiptAuditAmount(cents(payment.amount)) +
    ' 元</p><form id="voidSupplierPaymentForm"><label>撤销原因<textarea name="reason" maxlength="300" required></textarea></label><button data-use="payment.payableVoidSubmit" type="submit">确认撤销误记</button><p role="status" class="notice" hidden></p></form>';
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
