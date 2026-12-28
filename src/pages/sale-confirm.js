"use strict";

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
  if (!trial && hasSharedSaleTicketSettings()) {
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

  // 测试版按同一套纸单模板预览；确认、金额校验和附件通用，正式版保留原预览。
  const review = salesThermalDraftMarkup(copy, sampleId);
  const paidDateLabel = "填写的收款日期：";
  const missing = missingDelivery(get(copy, "sales", sampleId));
  dlg.innerHTML =
    '<section class="sale-review"><div class="row sale-review-head"><h2>开单预览</h2>' +
    btn("sale.confirmBack", "返回修改", "close") +
    '</div><p class="meta">请核对，确认后才会生成销售单。</p>' +
    (missing.length
      ? '<p class="sale-delivery-missing" role="status" data-delivery-missing><b>收货资料不完整</b><span>' +
        e(interfaceLanguage.translate("还缺：") + missing.map((x) => interfaceLanguage.translate(x)).join(interfaceLanguage.translate("、"))) +
        "</span><span>可以先开单，发货前请补齐。没有收货地址不能通知库房。</span></p>"
      : "") +
    (draft.occurredOn ? '<p class="meta">' + paidDateLabel + e(draft.occurredOn) + "</p>" : "") +
    review +
    (photo ? '<img class="sale-review-photo" alt="附件照片" src="' + e(photo) + '">' : "") +
    '<div class="sale-review-foot"><p class="meta" data-sale-confirm-status role="status" hidden></p><button data-use="sale.confirm" type="button" data-sale-confirm-submit>确认开单</button></div></section>';
  const confirm = dlg.querySelector("[data-sale-confirm-submit]"),
    back = dlg.querySelector('[data-action="close"]'),
    note = dlg.querySelector("[data-sale-confirm-status]");
  const report = (msg) => {
    showMessage(note, msg);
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
    if (!attemptedId && !confirmZeroPrice(draft.lines, "price", "售价")) return;
    if (!attemptedId && Number(draft.paid) > 0 && !confirmEarlyCash(draft.occurredOn, fdate(new Date()))) return;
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
        if (!showTestSaleAfterSave(attemptedId)) closeAfterSave();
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
