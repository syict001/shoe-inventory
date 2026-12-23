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
    (draft.lines.length === 1 ? btn("编辑", "return-edit:" + r.id) : "") +
    btn("撤回", "return-withdraw:" + r.id, "danger")
  );
}

function returnActionLabel(zh, en, ja) {
  return document.documentElement.lang.startsWith("en") ? en : document.documentElement.lang.startsWith("ja") ? ja : zh;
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
            ? btn("登记已退款", "refund:" + r.id, "")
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
  }
  item.onchange = () => {
    var _a;
    const max = (_a = item.options[item.selectedIndex]) == null ? void 0 : _a.dataset.returnMax;
    max ? (amount2.max = max) : amount2.removeAttribute("max");
  };
  item.onchange();
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), save.disabled)) return;
    const values = {};
    for (const k of ["shipment_line_id", "quantity", "refund", "resale_price", "reason"])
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
