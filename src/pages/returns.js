"use strict";

function pendingReturnActions(data, r) {
  if (r.status !== "待收货审核") return "";
  let draft;
  try {
    draft = pendingReturnDraft(data, r.id);
  } catch {
    return "";
  }
  return (
    (draft.lines.length === 1 ? btn("return.edit", "编辑", "return-edit:" + r.id) : "") +
    btn("return.withdraw", "撤回", "return-withdraw:" + r.id, "danger")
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
    btn("return.keep", f.canRecord ? "剩下的不退了" : "登记退货差额", "return-keep:" + r.id) +
    (returnDifferences(r).some((x) => !x.planned) ? btn("return.unkeep", "撤销退货差额", "return-unkeep:" + r.id, "danger") : "")
  );
}

function returnDifferenceDialog(id) {
  const f = returnRefundInfo(d, id);
  dlg.innerHTML =
    '<div class="row"><h2>退货差额</h2>' +
    btn("return.keepClose", "关闭", "close") +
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
    '<button data-use="return.keepSubmit" type="submit">保存</button><p class="notice" role="status" hidden></p></form>';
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
          showMessage(status, m);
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
        detail = btn("return.detail", "详情", "detail:return:" + r.id),
        action = needsReceipt
          ? btn("return.approve", "确认收到鞋", "approve:" + r.id, "") +
            btn("return.reject", "拒绝", "reject:" + r.id, "danger") +
            pendingReturnActions(d, r)
          : f.canRecord
            ? btn("return.refund", "登记已退款", "refund:" + r.id, "") + btn("return.keepRest", "剩下的不退了", "return-keep:" + r.id)
            : "",
        desc = [
          "退货 " + short(r.id),
          "销售 " + orderNumber(sale2),
          qty2 + " 双",
          "登记 " + beijingDateKey(r.created_at),
          f.canRecord ? "尚未退 " + fmt(f.due) : !needsReceipt && r.status !== "已拒绝" ? f.status : "",
        ].filter(Boolean);
      return card(client.name, badge, desc, detail + action);
    })
    .join("");

  ((root.innerHTML =
    compactMainTitle("退货管理") +
    '<div class="return-list-tools">' +
    '<div class="actions return-tabs" role="group" aria-label="筛选退货">' +
    filters
      .map(
        ([key, label2, rows2]) =>
          '<button data-use="return.filter-' + key + '" type="button" data-return-filter="' +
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
    (btn("return.new", "新增退货", "return-new", "return-create") + "</div>") +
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
      ? '<div class="row record-paging"><button data-use="return.prev" type="button" class="secondary" id="returnPrev" ' +
        (returnPageNo <= 1 ? "disabled" : "") +
        ">上一页</button><small>" +
        returnPageNo +
        " / " +
        pages +
        '</small><button data-use="return.next" type="button" class="secondary" id="returnNext" ' +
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
      btn("return.formClose", "关闭", "close") +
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
    '</div><div class="actions"><button data-use="return.save" type="submit">保存退货</button></div><p class="meta" data-return-save-status role="status" aria-live="polite" hidden></p></form>';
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
  let chosenItem = item.value;
  item.onchange = () => {
    var _a;
    // 换了原发货明细，上一条填的双数、差额、折价和原因都不留；先填双数再选明细的不清
    if (chosenItem && chosenItem !== item.value)
      for (const k of ["quantity", "kept", "kept_reason", "resale_price", "reason"]) f.elements[k].value = "";
    chosenItem = item.value;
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
      showMessage(notice, message);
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
