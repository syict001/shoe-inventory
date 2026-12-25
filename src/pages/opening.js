"use strict";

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
      '<button data-use="opening.saveDebt" type="submit">保存这一笔</button><p role="status" class="notice" hidden></p></form>'
    );
  return (
    '<form id="openingForm"><label>供货商<input name="party" list="openingNames" maxlength="120" autocomplete="off"></label>' +
    names(d.suppliers) +
    '<label style="display:flex;align-items:center;gap:8px"><input name="unknown" type="checkbox" style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>不记得是哪家供货商</span></label><div class="fields"><label>型号<input name="sku" maxlength="120" required></label><label>鞋名（可不填）<input name="name" maxlength="120"></label><label>颜色<input name="color" maxlength="120" required></label><label>鞋类<select name="category" required><option value="女鞋">女鞋</option><option value="男鞋">男鞋</option></select></label></div><label>每双进价（元）<input name="cost" type="number" inputmode="decimal" min="0.01" step="0.01" required></label><label style="display:flex;align-items:center;gap:8px"><input name="estimated" type="checkbox" style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>进价记不清，这是估计的</span></label><p class="meta">每个尺码现在有几双，没有就空着</p><div id="openingSizes" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px"></div><div class="fields"><label>其他尺码<input name="extraSize" inputmode="decimal" maxlength="10"></label><label>双数<input name="extraQty" type="number" inputmode="numeric" min="1" step="1"></label></div>' +
    note +
    '<button data-use="opening.saveStock" type="submit">保存这一款</button><p role="status" class="notice" hidden></p></form>'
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
    btn("opening.close", "关闭", "close") +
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
        '<button data-use="opening.tab-' + key + '" type="button" class="' +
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
          '</p><button data-use="opening.detail" type="button" class="secondary" data-opening-detail="' +
          e(r.kind + ":" + r.row.id) +
          '">详情</button></div>',
      )
      .join("") +
    (rows.length > limit ? '<p class="meta">只显示最近 30 笔，其余到“业务记录”里查。</p>' : "") +
    '</div><div class="actions">' +
    (locked
      ? '<button data-use="opening.unlock" type="button" class="secondary" id="openingUnlock">解锁期初账</button>'
      : '<button data-use="opening.lock" type="button" class="secondary" id="openingLock">全部录完，锁定</button>') +
    "</div>";
  dlg
    .querySelectorAll("[data-opening-tab]")
    .forEach((b) => (b.onclick = () => mayLeaveDialog() && openOpeningBooks(b.dataset.openingTab)));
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
    let shown = f.category.value;
    const draw = () => {
      const [from, to] = f.category.value === "男鞋" ? [38, 46] : [34, 42],
        filled = [...sizes.querySelectorAll("[data-opening-size]")].filter((el) => Number(el.value)),
        lost = filled.filter((el) => el.dataset.openingSize < from || el.dataset.openingSize > to);
      if (
        lost.length &&
        !appConfirm(
          interfaceLanguage.translate("换鞋类后，下面这些尺码会清掉。确定换吗？") +
            "\n" +
            lost.map((el) => el.dataset.openingSize + " 码 " + el.value + " 双").join("、"),
        )
      ) {
        f.category.value = shown;
        return;
      }
      shown = f.category.value;
      sizes.innerHTML = Array.from(
        { length: to - from + 1 },
        (_, i) =>
          "<label>" +
          (from + i) +
          ' 码<input data-opening-size="' +
          (from + i) +
          '" type="number" inputmode="numeric" min="0" step="1"></label>',
      ).join("");
      for (const el of filled) {
        // 两种鞋都有的尺码，填好的双数照样留着
        const same = sizes.querySelector('[data-opening-size="' + el.dataset.openingSize + '"]');
        if (!same) continue;
        same.value = el.value;
        dialogTouched.add(same); // 带过来的也算填过，关窗口照样提醒
      }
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
    btn("opening.reasonClose", "关闭", "close") +
    '</div><form id="openingReason"><label>' +
    e(label) +
    '<textarea name="reason" maxlength="120" required></textarea></label><button data-use="opening.reasonSubmit" type="submit">确认</button><p role="status" class="notice" hidden></p></form>';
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
    btn("opening.detailClose", "关闭", "close") +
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
          ? '<button data-use="opening.pay" type="button" id="openingPay">' + (customer ? "登记收款" : "登记付款") + "</button>"
          : "") +
        '<button data-use="opening.paid" type="button" class="secondary" id="openingPaid">' +
        (customer ? "收款记录" : "付款记录") +
        "</button>"
      : "") +
    (off || openingLocked(d) ? "" : '<button data-use="opening.void" type="button" class="danger" id="openingVoid">作废这笔期初</button>') +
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
