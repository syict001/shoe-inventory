"use strict";

function purchaseCorrectionHistory(p) {
  const history = p.note_corrections ?? [];
  return history.length
    ? '<details class="purchase-detail-more"><summary data-use="purchaseFix.history">备注更正记录 · ' +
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
    btn("purchaseFix.close", "关闭", "close") +
    "</div><form>" +
    body +
    "<label>" +
    e(reasonLabel) +
    '<input name="reason" maxlength="120" required></label><button data-use="purchaseFix.submit" type="submit">确认保存</button><p class="meta" role="status"></p></form>';
  const form = dlg.querySelector("form"),
    submit = form.querySelector('[type="submit"]'),
    status = form.querySelector('[role="status"]');
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    showMessage(status, "正在保存…");
    try {
      if (
        (await act(
          () => save(form.elements),
          (msg) => {
            showMessage(status, msg);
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
