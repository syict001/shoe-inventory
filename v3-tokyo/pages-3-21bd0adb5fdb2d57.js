"use strict";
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

// pages/parties
function customerRegionEditor(c) {
  const r = customerRegion(c);
  return (
    '<div class="customer-region-edit">' +
    customerRegionKeys
      .map((k) => field(k, customerRegionLabels[k], "text", 'maxlength="40" value="' + e(r[k]) + '"'))
      .join("") +
    "</div>"
  );
}

function wireCustomerRegionFilters(box, rows, onChange) {
  const selected = {};
  const draw = () => {
    box.innerHTML = customerRegionKeys
      .map((k, i) => {
        const options = i && !selected[customerRegionKeys[i - 1]] ? [] : customerRegionOptions(rows, k, selected);
        return options.length
          ? "<details><summary data-use=parties.regionOpen>" +
              customerRegionLabels[k] +
              "：" +
              e(selected[k] || interfaceLanguage.translate("全部")) +
              '</summary><div class="customer-region-choices">' +
              ["", ...options]
                .map(
                  (value) =>
                    '<button data-use="parties.region" type="button" class="secondary" data-region-key="' +
                    k +
                    '" data-region-value="' +
                    e(value) +
                    '" aria-pressed="' +
                    String((selected[k] || "") === value) +
                    '">' +
                    e(value || interfaceLanguage.translate("全部")) +
                    "</button>",
                )
                .join("") +
              "</div></details>"
          : "";
      })
      .join("");
  };
  box.onclick = (ev) => {
    const b = ev.target.closest("button[data-region-key]");
    if (!b) return;
    const { regionKey: k, regionValue: value } = b.dataset,
      index = customerRegionKeys.indexOf(k);
    if (index < 0) return;
    if ((selected[k] || "") !== value) {
      selected[k] = value;
      for (const after of customerRegionKeys.slice(index + 1)) delete selected[after];
    }
    draw();
    onChange();
    box.querySelectorAll("summary")[index]?.focus();
  };
  draw();
  return selected;
}

function customerWechatFields(c) {
  return (
    '<div class="fields customer-wechat-fields">' +
    field(
      "wechat_id",
      "微信号",
      "text",
      'maxlength="64" autocapitalize="none" spellcheck="false" autocomplete="off" value="' + e(c.wechat_id || "") + '"',
    ) +
    field(
      "wechat_nickname",
      "微信昵称",
      "text",
      'maxlength="64" autocomplete="off" value="' + e(c.wechat_nickname || "") + '"',
    ) +
    "</div>" +
    (mode === "demo" ? '<p class="meta">测试版是公开共享的，请勿填写真实微信号或昵称。</p>' : "")
  );
}

function customerWechatDisplay(c) {
  const id = String(c.wechat_id || "").trim(),
    nickname = String(c.wechat_nickname || "").trim();
  return (
    (nickname ? '<small>微信昵称：<span translate="no">' + e(nickname) + "</span></small>" : "") +
    (id
      ? '<div class="customer-wechat-id"><small>微信号：<span translate="no">' +
        e(id) +
        '</span></small><button data-use="parties.copyWechat" type="button" class="secondary" data-copy-customer-wechat="' +
        e(c.id) +
        '">复制微信号</button><span class="meta" data-copy-wechat-status role="status" hidden></span><input readonly data-copy-wechat-fallback aria-label="微信号" value="' +
        e(id) +
        '" hidden></div>'
      : "")
  );
}

async function copyCustomerWechat(button) {
  const id = String(d.customers.find((c) => c.id === button.dataset.copyCustomerWechat)?.wechat_id || "").trim();
  const box = button.closest(".customer-wechat-id"),
    note = box.querySelector("[data-copy-wechat-status]"),
    fallback = box.querySelector("[data-copy-wechat-fallback]");
  if (!id || button.disabled) return;
  button.disabled = true;
  const report = (text) => {
    showMessage(note, text);
  };
  try {
    if (typeof navigator.clipboard?.writeText !== "function") throw Error("clipboard unavailable");
    await navigator.clipboard.writeText(id);
    fallback.hidden = true;
    report("微信号已复制");
  } catch (err) {
    if (!box.isConnected) return;
    fallback.value = id;
    fallback.hidden = false;
    fallback.focus({ preventScroll: true });
    fallback.select();
    let copied = false;
    try {
      copied = typeof document.execCommand === "function" && document.execCommand("copy");
    } catch (_) {}
    if (copied) {
      fallback.hidden = true;
      report("微信号已复制");
    } else report("已选中微信号，请用手机的复制菜单。");
  } finally {
    button.disabled = false;
  }
}

function buildCustomerRatings(data) {
  const shipped = new Map(
    data.sales.filter((s) => s.status === "已发货").map((s) => [s.id, { customer: s.customer_id, pairs: 0, total: 0 }]),
  );
  const received = new Set(data.returns.filter((r) => r.status === "已收货").map((r) => r.id));
  const shipmentLines = new Map(data.shipment_lines.map((l) => [l.id, l.sale_line_id])),
    returnedPairs = new Map();
  for (const line of data.return_lines) {
    if (!received.has(line.return_id)) continue;
    const saleLine = shipmentLines.get(line.shipment_line_id);
    if (saleLine) returnedPairs.set(saleLine, (returnedPairs.get(saleLine) || 0) + Number(line.qty || 0));
  }
  for (const line of data.sale_lines) {
    const order = shipped.get(line.sale_id);
    if (!order) continue;
    const pairs = Math.max(0, Number(line.qty) - Math.max(0, returnedPairs.get(line.id) || 0));
    order.pairs += pairs;
    order.total += pairs * cents(line.unit_price);
  }
  const ratings = new Map();
  for (const o of shipped.values()) {
    if (!(o.pairs > 0)) continue;
    const r = ratings.get(o.customer) || { count: 0, total: 0, stars: 0 };
    r.count++;
    r.total += o.total;
    ratings.set(o.customer, r);
  }
  for (const r of ratings.values()) {
    const countScore = customerStarOrderSteps.filter((v) => r.count >= v).length;
    const amountScore = customerStarAmountSteps.filter((v) => r.total >= v).length;
    r.stars = 1 + Math.floor((countScore + amountScore) / 2);
  }
  return ratings;
}

function customerRatingBadge(r) {
  const tr = (key) => interfaceLanguage.translate(key);
  if (!r || !r.stars) return '<small class="customer-rating-empty">' + e(tr("暂无成交")) + "</small>";
  const title = tr("客户星级：{n} / 5").replace("{n}", String(r.stars));
  const meta = tr("成交 {n} 单 · 净额 {amount}")
    .replace("{n}", String(r.count))
    .replace("{amount}", fmt(yuan(r.total)));
  return (
    '<small class="customer-rating-stars" role="img" aria-label="' +
    e(title) +
    '" title="' +
    e(title) +
    '"><span aria-hidden="true">' +
    "★".repeat(r.stars) +
    '</span><span aria-hidden="true" class="customer-rating-unfilled">' +
    "☆".repeat(5 - r.stars) +
    '</span></small><small class="customer-rating-meta">' +
    e(meta) +
    "</small>"
  );
}

function customerRatingHelp() {
  return '<details class="customer-rating-help"><summary data-use="parties.rating">星级怎么算</summary><p class="meta">只算已发货的单，已收货的退货按原售价扣减；全退的单不计。成交单数和成交净额各占一半，最高五星。</p><p class="meta">有成交先记一星。单数档位：3、10、25、50 单。净额档位：1,000、5,000、15,000、50,000 元。过一档加半星，最后取整。</p></details>';
}

function supplierRowActions(supplier, used) {
  const action = supplier.inactive_at ? "restore" : used ? "disable" : "";
  return (
    (action ? btn("parties.supplierState", action === "restore" ? "恢复使用" : "停用", "supplier-state:" + action + ":" + supplier.id) : "") +
    btn("parties.supplierDelete", "删除", "supplier-state:delete:" + supplier.id, used ? "secondary" : "danger")
  );
}

function orderedSuppliers(rows) {
  const rank = (s) =>
    Number.isSafeInteger(s.display_order) && s.display_order >= 0 ? s.display_order : Number.MAX_SAFE_INTEGER;
  return rows.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "zh-CN"));
}

function saveSupplierOrder(data, ids) {
  const rows = new Map(data.suppliers.map((s) => [String(s.id), s]));
  if (ids.length !== rows.size || new Set(ids).size !== rows.size || ids.some((id) => !rows.has(id)))
    throw Error("供货商名单已更新，请关闭后重新排序。");
  ids.forEach((id, i) => {
    rows.get(id).display_order = i;
  });
}

function showSupplierOrder() {
  const rows = orderedSuppliers(d.suppliers),
    ids = rows.map((s) => String(s.id));
  if (ids.length < 2) {
    appAlert("至少需要两家供货商才能排序。");
    return;
  }
  dlg.innerHTML =
    '<div class="row"><h2>供货商排序</h2>' +
    btn("parties.sortClose", "关闭", "close") +
    '</div><p>拖动左侧把手，或点上下箭头。保存后，进货和销售会同步更新。</p><div class="supplier-order-list" data-supplier-order-list></div><p class="meta" data-supplier-order-status role="status"></p><button data-use="parties.sortSave" type="button" data-supplier-order-save>保存顺序</button>';
  const list = dlg.querySelector("[data-supplier-order-list]"),
    status = dlg.querySelector("[data-supplier-order-status]"),
    save = dlg.querySelector("[data-supplier-order-save]"),
    close = dlg.querySelector('[data-action="close"]');
  list.innerHTML = rows
    .map(
      (s) =>
        '<div class="supplier-order-row" data-sort-id="' +
        e(s.id) +
        '"><span class="supplier-sort-grip" data-sort-grip aria-hidden="true">⠿</span><span>' +
        e(s.name) +
        (s.inactive_at ? "（已停用）" : "") +
        '</span><button data-use="parties.sortUp" type="button" class="secondary" data-sort-step="-1" aria-label="上移">↑</button><button data-use="parties.sortDown" type="button" class="secondary" data-sort-step="1" aria-label="下移">↓</button></div>',
    )
    .join("");
  function boundaries() {
    [...list.children].forEach((row, i) => {
      row.querySelector('[data-sort-step="-1"]').disabled = i === 0;
      row.querySelector('[data-sort-step="1"]').disabled = i === ids.length - 1;
    });
  }
  let drag = null;
  list.onclick = (ev) => {
    const button = ev.target.closest("[data-sort-step]");
    if (!button || save.disabled) return;
    const row = button.closest("[data-sort-id]"),
      adjacent = Number(button.dataset.sortStep) < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!adjacent) return;
    if (adjacent === row.previousElementSibling) list.insertBefore(row, adjacent);
    else list.insertBefore(adjacent, row);
    boundaries();
    (button.disabled ? row.querySelector("button:not([disabled])") : button)?.focus();
  };
  list.onpointerdown = (ev) => {
    if (save.disabled || drag || ev.button !== 0 || !ev.target.closest("[data-sort-grip]")) return;
    ev.preventDefault();
    drag = { row: ev.target.closest("[data-sort-id]"), id: ev.pointerId, y: ev.clientY };
    list.setPointerCapture(ev.pointerId);
    drag.row.classList.add("sorting");
  };
  list.onpointermove = (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    drag.y = ev.clientY;
    const hover = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-sort-id]");
    if (!hover || hover === drag.row || hover.parentNode !== list) return;
    const rect = hover.getBoundingClientRect();
    list.insertBefore(drag.row, ev.clientY < rect.top + rect.height / 2 ? hover : hover.nextElementSibling);
  };
  const timer = setInterval(() => {
    if (!dlg.open || !list.isConnected) {
      clearInterval(timer);
      return;
    }
    if (!drag) return;
    const rect = list.getBoundingClientRect();
    if (drag.y < rect.top + 22) list.scrollTop -= 10;
    else if (drag.y > rect.bottom - 22) list.scrollTop += 10;
  }, 35);
  list.onpointerup =
    list.onpointercancel =
    list.onlostpointercapture =
      (ev) => {
        if (!drag || drag.id !== ev.pointerId) return;
        drag.row.classList.remove("sorting");
        drag = null;
        boundaries();
      };
  save.onclick = async () => {
    if (drag || save.disabled) return;
    const next = [...list.children].map((row) => row.dataset.sortId);
    if (next.every((id, i) => id === ids[i])) {
      dlg.close();
      return;
    }
    save.disabled = close.disabled = true;
    try {
      showMessage(status, "正在保存…");
      if (
        await act(
          () => saveSupplierOrder(d, next),
          (m) => {
            showMessage(status, m);
          },
          null,
          false,
        )
      ) {
        dlg.close();
        render();
      }
    } catch (err) {
      showMessage(status, err.message);
    } finally {
      save.disabled = close.disabled = false;
    }
  };
  boundaries();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function partiesPage(table) {
  const customer = table === "customers",
    label2 = customer ? "客户" : "供货商",
    ratings = customer ? buildCustomerRatings(d) : null;
  root.innerHTML =
    head(
      label2 + "管理",
      (customer ? "" : '<button data-use="parties.sortOpen" type="button" class="secondary" data-open-supplier-order>排序</button>') +
        btn("parties.new", "新增" + label2, "partynew:" + table, ""),
    ) +
    '<div class="actions" style="margin:0 0 12px">' +
    btn("parties.customers", "客户管理", "customers", customer ? "" : "secondary") +
    btn("parties.suppliers", "供货商管理", "suppliers", customer ? "secondary" : "") +
    '</div><div class="panel record-filters"><label>搜索' +
    label2 +
    '<input id="partySearch" placeholder="' +
    (customer ? "名称、联系人、电话、地址或微信" : "名称、联系人、电话或地址") +
    '"></label>' +
    '<label>状态<select id="' +
    (customer ? "customerListFilter" : "supplierListFilter") +
    '"><option value="all">全部</option><option value="active">正常</option><option value="inactive">已停用</option></select></label>' +
    (customer ? '<div id="customerRegionFilters" class="customer-region-filters"></div>' : "") +
    '</div><div id="partyList"></div>';
  if (!customer) root.querySelector("[data-open-supplier-order]").onclick = showSupplierOrder;
  if (customer) root.querySelector(".record-filters").insertAdjacentHTML("beforeend", customerRatingHelp());
  const search = document.getElementById("partySearch"),
    state = document.getElementById(customer ? "customerListFilter" : "supplierListFilter"),
    list = document.getElementById("partyList");
  if (state) state.value = customer ? customerListFilter : supplierListFilter;
  let page = partyPageState[table] || 0;
  const pageSize = 50;
  const regionSelection = customer
    ? wireCustomerRegionFilters(document.getElementById("customerRegionFilters"), d.customers, () => {
        page = 0;
        draw();
      })
    : {};
  const draw = () => {
    const key = search.value.trim().toLowerCase(),
      phoneKey = key.replace(/[\s()+\-]/g, ""),
      byPhone = /^[0-9]{2,}$/.test(phoneKey),
      linked = customer ? new Set(d.sales.map((o) => o.customer_id)) : supplierReferences(d),
      listFilter = customer ? customerListFilter : supplierListFilter;
    const rows = (customer ? d[table] : orderedSuppliers(d[table])).filter(
      (c) =>
        (!customer || customerRegionMatches(c, regionSelection)) &&
        (listFilter === "all" || (listFilter === "inactive" ? !!c.inactive_at : !c.inactive_at)) &&
        ([
          c.name,
          c.contact,
          c.phone,
          c.recipient,
          c.delivery_address,
          c.address,
          c.notes,
          ...(customer ? [c.wechat_id, c.wechat_nickname] : []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(key) ||
          (customer && byPhone && (c.phone || "").replace(/[^0-9]/g, "").includes(phoneKey))),
    );
    if (customer)
      rows.sort(
        (a, b) =>
          (ratings.get(b.id)?.stars || 0) - (ratings.get(a.id)?.stars || 0) || a.name.localeCompare(b.name, "zh-CN"),
      );
    const ordered = businessListSorted(table, rows, {
        name: (c) => c.name,
        contact: (c) => c.contact || c.recipient || c.phone,
        address: (c) => (customer ? c.delivery_address : c.address),
      }),
      pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
    page = Math.min(page, pageCount - 1);
    partyPageState[table] = page;
    const visible = ordered.slice(page * pageSize, (page + 1) * pageSize),
      pager =
        pageCount > 1
          ? '<div class="row" style="justify-content:space-between;gap:6px;margin:8px 0"><button data-use="parties.prev" type="button" class="secondary" data-party-page="prev" ' +
            (page === 0 ? "disabled" : "") +
            '>上一页</button><span class="meta">第 ' +
            (page + 1) +
            " / " +
            pageCount +
            ' 页</span><button data-use="parties.next" type="button" class="secondary" data-party-page="next" ' +
            (page + 1 >= pageCount ? "disabled" : "") +
            ">下一页</button></div>"
          : "";
    list.innerHTML =
      '<div class="record-count">共 ' +
      rows.length +
      " 条</div>" +
      pager +
      (rows.length
        ? '<div class="record-list"><table><thead><tr>' +
          businessListHead(table, "name", "名称") +
          businessListHead(table, "contact", "联系人/电话") +
          businessListHead(table, "address", "地址") +
          "<th>操作</th></tr></thead><tbody>" +
          visible
            .map((c) => {
              const used = linked?.has(c.id),
                action = c.inactive_at ? "restore" : used ? "disable" : "delete",
                actionLabel = action === "restore" ? "恢复使用" : action === "disable" ? "停用" : "删除";
              const actions = customer
                ? btn("parties.customerState", 
                    actionLabel,
                    "customer-state:" + action + ":" + c.id,
                    action === "delete" ? "danger" : "secondary",
                  )
                : supplierRowActions(c, used);
              return (
                "<tr><td><b>" +
                e(c.name) +
                "</b>" +
                (c.inactive_at ? "<small>已停用</small>" : "") +
                (customer ? customerRatingBadge(ratings.get(c.id)) : "") +
                "</td><td>" +
                e(c.contact || c.recipient || "—") +
                "<small>" +
                phoneDialDisplay(c.phone) +
                "</small>" +
                (customer ? customerWechatDisplay(c) : "") +
                "</td><td>" +
                e((customer ? c.delivery_address : c.address) || "未填写") +
                "</td><td>" +
                (customer ? btn("parties.transactions", "交易记录", "customer-transactions:" + c.id) : "") +
                btn("parties.edit", "编辑", "partyedit:" + table + ":" + c.id) +
                actions +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>" +
          pager
        : '<div class="empty">暂无匹配资料</div>');
    wireBusinessListSort(list, table, () => {
      page = 0;
      draw();
    }); // 客户、供货商各自记住所选列。
  };
  if (customer)
    list.addEventListener("click", (ev) => {
      const button = ev.target.closest("[data-copy-customer-wechat]");
      if (button) copyCustomerWechat(button);
    });
  list.addEventListener("click", (ev) => {
    const button = ev.target.closest("[data-party-page]");
    if (!button || button.disabled) return;
    ev.stopPropagation();
    page = Math.max(0, page + (button.dataset.partyPage === "next" ? 1 : -1));
    draw();
  });
  search.oninput = () => {
    page = 0;
    draw();
  };
  if (state)
    state.onchange = () => {
      if (customer) customerListFilter = state.value;
      else supplierListFilter = state.value;
      page = 0;
      draw();
    };
  draw();
}

// 停用、恢复、删除客户或供货商的确认按钮
function wirePartyState(change, id, action) {
  const button = dlg.querySelector("[data-party-confirm]"),
    message = dlg.querySelector("[data-party-status]");
  if (!button) return;
  button.onclick = async () => {
    if (saving || button.disabled) return;
    const close = dlg.querySelector('[data-action="close"]'),
      report = (m) => {
        showMessage(message, m);
      };
    button.disabled = close.disabled = true;
    report("正在保存到数据库…");
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!button.isConnected || !dlg.open) return;
      if (await act(() => change(d, id, action), report)) dlg.close();
    } catch (err) {
      report(err.message);
    } finally {
      button.disabled = close.disabled = false;
    }
  };
}

function customerStateDialog(action, id) {
  if (saving || !["delete", "disable", "restore"].includes(action)) return;
  const customer = get(d, "customers", id),
    label2 = action === "delete" ? "删除" : action === "disable" ? "停用" : "恢复使用";
  const pending = action === "disable" && d.sales.some((s) => s.customer_id === id && s.status === "待发货");
  const warning =
    action === "delete"
      ? "此客户没有销售单。删除后，这条客户资料不能恢复。"
      : action === "disable"
        ? pending
          ? "这个客户还有未发货订单，请先发货或取消该订单，再停用客户。"
          : "停用后不能再为这个客户开新单。历史销售、发货、退货和对账仍可查看。"
        : "恢复后，可以再次为这个客户开单。";
  dlg.innerHTML =
    '<div class="row"><h2>' +
    label2 +
    "客户</h2>" +
    btn("parties.confirmClose", "关闭", "close") +
    "</div><p><strong>" +
    e(customer.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (pending
      ? ""
      : '<button data-use="parties.customerConfirm" type="button" data-party-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        label2 +
        "</button>") +
    '<p role="status" class="meta" data-party-status hidden></p>';
  wirePartyState(customerStateChange, id, action);
  dlg.open || dlg.showModal();
}

function supplierStateDialog(action, id) {
  if (saving || !["delete", "disable", "restore"].includes(action)) return;
  const supplier = get(d, "suppliers", id),
    blocked = action === "delete" && supplierReferences(d).has(id);
  const title = action === "delete" ? "删除供货商" : action === "disable" ? "停用供货商" : "恢复供货商";
  const buttonText = action === "delete" ? "删除" : action === "disable" ? "停用" : "恢复使用";
  const warning =
    action === "delete"
      ? blocked
        ? "这家供货商已有采购单，不能删除。请使用「停用」保留历史单据。"
        : "此供货商没有历史采购单。删除后，这条资料不能恢复。"
      : action === "disable"
        ? "停用后不能再向此供货商新开采购单。已有库存可照常销售，历史单据和对账记录仍可查看。"
        : "恢复后，进货时可以再次选择这个供货商。";
  dlg.innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2>" +
    btn("parties.supplierConfirmClose", "关闭", "close") +
    "</div><p><strong>" +
    e(supplier.name) +
    "</strong></p><p>" +
    e(warning) +
    "</p>" +
    (blocked
      ? ""
      : '<button data-use="parties.supplierConfirm" type="button" data-party-confirm class="' +
        (action === "delete" ? "danger" : "") +
        '">' +
        buttonText +
        "</button>") +
    '<p role="status" class="meta" data-party-status hidden></p>';
  wirePartyState(supplierStateChange, id, action);
  dlg.open || dlg.showModal();
}

function partyEditor(table, id) {
  const c = id ? get(d, table, id) : {},
    customer = table === "customers",
    label2 = customer ? "客户" : "供货商",
    expectedParty = id ? partyEditToken(table, c) : null;
  dlg.innerHTML =
    '<div class="row"><h2>' +
    (id ? "编辑" : "新增") +
    label2 +
    "</h2>" +
    btn("parties.editClose", "关闭", "close") +
    '</div><form id="partyForm">' +
    field("name", label2 + "名称", "text", 'required maxlength="120" value="' + e(c.name || "") + '"') +
    field("contact", "联系人", "text", 'maxlength="120" value="' + e(c.contact || "") + '"') +
    (customer ? field("recipient", "收货人", "text", 'maxlength="120" value="' + e(c.recipient || "") + '"') : "") +
    phoneField("电话", c.phone) +
    (customer ? customerWechatFields(c) + customerRegionEditor(c) : "") +
    '<label>地址<textarea name="' +
    (customer ? "delivery_address" : "address") +
    '" maxlength="500" rows="3">' +
    e((customer ? c.delivery_address : c.address) || "") +
    '</textarea></label><label>备注<textarea name="notes" maxlength="300" rows="2">' +
    e(c.notes || "") +
    '</textarea></label><button data-use="parties.save" type="submit">保存</button><p class="meta" data-save-status role="status" aria-live="polite" hidden></p></form>';
  const f = dlg.querySelector("form"),
    button = f.querySelector("button"),
    message = f.querySelector("[data-save-status]"),
    close = dlg.querySelector('[data-action="close"]'),
    report = (value) => {
      showMessage(message, value);
    };
  ((f.onsubmit = async (ev) => {
    if ((ev.preventDefault(), button.disabled)) return;
    const v = {};
    for (const key of [
      "name",
      "contact",
      "recipient",
      "phone",
      "address",
      "delivery_address",
      "notes",
      ...customerRegionKeys,
      ...customerWechatKeys,
    ]) {
      const input = f.elements.namedItem(key);
      input && (v[key] = input.value);
    }
    ((button.disabled = !0), (close.disabled = !0), (button.textContent = "保存中…"), report("正在保存到数据库…"));
    try {
      (await act(() => saveParty(d, table, id, v, expectedParty), report)) &&
        (dlg.close(), showCloudStatus(label2 + "已保存到数据库"));
    } catch (err) {
      report("保存状态未确认，请先核对列表再试。");
    } finally {
      ((button.disabled = !1), (close.disabled = !1), (button.textContent = "保存"));
    }
  }),
    dlg.open || dlg.showModal());
}

// pages/party-picker
// 上一页、下一页按钮；没有的那个就跳过
function wirePaging(host, prev, next, go) {
  for (const [selector, step] of [
    [prev, -1],
    [next, 1],
  ]) {
    const button = host.querySelector(selector);
    if (button) button.onclick = () => go(step);
  }
}

function partyPicker(buy) {
  const label2 = buy ? "供货商" : "客户";
  return (
    '<div class="party-picker"><div class="customer-party-label"><label for="partyInput">' +
    label2 +
    '名称</label></div><div class="party-input"><input id="partyInput" required name="party" autocomplete="off" maxlength="120" placeholder="输入或选择' +
    label2 +
    '" aria-controls="partyOptions" aria-expanded="false"><button data-use="sale.partyToggle" type="button" class="secondary" id="partyToggle" aria-label="展开' +
    label2 +
    '列表">▾</button>' +
    (buy ? "" : '<button data-use="sale.customerHistory" type="button" class="secondary" data-open-customer-history disabled>历史订单</button>') +
    '</div><div class="party-options" id="partyOptions" hidden></div></div>'
  );
}

function customerLookupRows(data) {
  const recent = new Map();
  for (const order of data.sales) {
    if (order.status === "已取消") continue;
    const stamp2 = Date.parse(order.created_at);
    if (Number.isFinite(stamp2)) recent.set(order.customer_id, Math.max(recent.get(order.customer_id) || 0, stamp2));
  }
  return data.customers
    .filter((c) => !c.inactive_at)
    .map((c) => {
      const region = customerRegion(c),
        phone = String(c.phone || "").replace(/\D/g, "");
      return {
        c,
        region,
        phone,
        t: recent.get(c.id) || 0,
        words: [
          c.name,
          c.contact,
          c.recipient,
          c.phone,
          phone,
          c.delivery_address,
          region.province,
          region.city,
          region.district,
        ]
          .map((v) =>
            String(v || "")
              .toLowerCase()
              .normalize("NFKC"),
          )
          .join(" "),
      };
    })
    .sort((a, b) => b.t - a.t || a.c.name.localeCompare(b.c.name, "zh-CN"));
}

function openCustomerFinder(value, choose, trigger) {
  if (dlg.open) return;
  const all = customerLookupRows(d),
    regions = ["province", "city", "district"],
    regionLabels = ["省 / 直辖市", "市", "区 / 县"],
    selected = { province: "", city: "", district: "" };
  dlg.innerHTML =
    '<div class="row"><h2>选择客户</h2>' +
    btn("sale.finderClose", "关闭", "close") +
    '</div><input type="search" maxlength="120" data-customer-key aria-label="搜索客户" placeholder="店名、联系人、手机号后四位"><details class="purchase-detail-more" data-customer-regions><summary data-use="sale.finderRegionOpen">按地区筛选</summary><div data-customer-chips></div></details><p class="meta" data-customer-summary role="status"></p><div class="customer-finder-results" data-customer-results></div>';
  const search = dlg.querySelector("[data-customer-key]"),
    chips = dlg.querySelector("[data-customer-chips]"),
    results = dlg.querySelector("[data-customer-results]"),
    summary = dlg.querySelector("[data-customer-summary]"),
    filter = dlg.querySelector("[data-customer-regions]");
  const tr = (x) => interfaceLanguage.translate(x),
    terms = (x) => String(x).trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  const lookup = new Map(all.map((row) => [row.c.id, row.c.name]));
  const sameName = new Map();
  for (const { c } of all) sameName.set(c.name, (sameName.get(c.name) || 0) + 1);
  let pageSize = 25;
  function select(name, id) {
    dlg.close();
    choose(name, id);
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }
  function rowsForRegion(row, upTo = regions.length) {
    return regions.slice(0, upTo).every((k) => !selected[k] || row.region[k] === selected[k]);
  }
  function drawResults() {
    const raw = search.value.trim(),
      tokens = terms(raw),
      filtered = all.filter(
        (row) =>
          rowsForRegion(row) &&
          tokens.every(
            (t) =>
              row.words.includes(t) ||
              (/^[\d()+\-]+$/.test(t) && row.phone.includes(t.replace(/\D/g, "")) && /\d/.test(t)),
          ),
      );
    const scoped = !!tokens.length || regions.some((k) => selected[k]);
    const recent = filtered.filter((row) => row.t);
    const featured = !scoped && recent.length ? recent : filtered;
    const shown = scoped ? featured.slice(0, pageSize) : featured.slice(0, 8);
    summary.textContent = scoped
      ? tr("找到 {n} 位客户").replace("{n}", String(filtered.length))
      : recent.length
        ? tr("最近开单的客户")
        : tr("搜索客户，或从下面选择");
    results.innerHTML =
      shown
        .map(({ c, region, phone }) => {
          const details = [
            region.province,
            region.city,
            region.district,
            c.contact || c.recipient,
            phone ? tr("尾号") + " " + phone.slice(-4) : "",
            sameName.get(c.name) > 1 ? "编号 " + c.id : "",
          ].filter((x, i, a) => x && a.indexOf(x) === i);
          return (
            '<button data-use="sale.finderChoose" type="button" class="secondary customer-finder-choice" data-customer-choice="' +
            e(c.id) +
            '"><strong>' +
            e(c.name) +
            "</strong>" +
            (details.length ? "<small>" + e(details.join(" · ")) + "</small>" : "") +
            "</button>"
          );
        })
        .join("") +
      (scoped && filtered.length > shown.length
        ? '<button data-use="sale.finderMore" type="button" class="secondary" data-customer-more>显示更多</button>'
        : "") +
      (!shown.length ? '<p class="meta">' + e(tr("没有匹配的客户")) + "</p>" : "") +
      (raw &&
      !regions.some((k) => selected[k]) &&
      !all.some((r) => r.c.name === raw) &&
      !d.customers.some((c) => c.inactive_at && c.name === raw)
        ? '<button data-use="sale.finderNew" type="button" class="secondary" data-customer-new>' + e(tr("使用新客户") + "：" + raw) + "</button>"
        : "");
  }
  function drawChips() {
    chips.innerHTML = regions
      .map((key, index) => {
        if (index && !selected[regions[index - 1]]) return "";
        const choices = [
          ...new Set(
            all
              .filter((row) => rowsForRegion(row, index))
              .map((row) => row.region[key])
              .filter(Boolean),
          ),
        ].sort((a, b) => a.localeCompare(b, "zh-CN"));
        if (!choices.length) return "";
        const items = ["", ...choices]
          .map(
            (v) =>
              '<button data-use="sale.finderRegion" type="button" class="secondary" data-region-key="' +
              key +
              '" data-region-value="' +
              e(v) +
              '" aria-pressed="' +
              String(v === selected[key]) +
              '">' +
              e(v || tr("不限")) +
              "</button>",
          )
          .join("");
        return (
          '<p class="meta">' + e(tr(regionLabels[index])) + '</p><div class="customer-finder-chips">' + items + "</div>"
        );
      })
      .join("");
  }
  chips.onclick = (ev) => {
    const chip = ev.target.closest("[data-region-key]");
    if (!chip) return;
    const at = regions.indexOf(chip.dataset.regionKey);
    if (at < 0) return;
    selected[regions[at]] = chip.dataset.regionValue;
    for (let i = at + 1; i < regions.length; i++) selected[regions[i]] = "";
    pageSize = 25;
    drawChips();
    drawResults();
  };
  search.oninput = () => {
    pageSize = 25;
    drawResults();
  };
  results.onclick = (ev) => {
    const button = ev.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-customer-more")) {
      pageSize += 25;
      drawResults();
      return;
    }
    if (button.hasAttribute("data-customer-new")) {
      select(search.value.trim());
      return;
    }
    if (lookup.has(button.dataset.customerChoice))
      select(lookup.get(button.dataset.customerChoice), button.dataset.customerChoice);
  };
  filter.ontoggle = () => {
    if (filter.open) drawChips();
  };
  search.value = value.trim();
  drawResults();
  dlg.showModal();
  dlg.scrollTop = 0;
  // 只打开列表，不自动进搜索框，免得手机键盘弹出来挡住客户；要搜索时自己点
  dlg.querySelector('[data-action="close"]')?.focus({ preventScroll: true });
}

/**
 * 销售开单的客户：选了老客户，名称和电话只读，要改去「客户管理」；新客户才能填。
 * 收货资料可以按本单改；换客户会冲掉已填的收货资料时，先问一句。
 */
function wireSaleCustomer(f, input, toggle) {
  const keys = ["recipient", "phone", "delivery_address"],
    phoneLine = f.querySelector("[data-sale-customer-phone]"),
    newPhone = f.elements.customer_phone,
    read = () => keys.map((k) => f.elements[k].value.trim());
  let last = { name: "", id: undefined, existing: false },
    filled = read();
  const paint = (c, name) => {
    input.readOnly = !!c;
    toggle.textContent = c ? interfaceLanguage.translate("换客户") : "▾";
    phoneLine.hidden = !c;
    phoneLine.textContent = c
      ? interfaceLanguage.translate("客户电话") + "：" + (c.phone || interfaceLanguage.translate("未填写"))
      : "";
    const fresh = !c && !!name && !d.customers.some((x) => x.name === name);
    newPhone.closest("label").hidden = !fresh;
    newPhone.disabled = !fresh;
    if (!fresh) newPhone.value = "";
  };
  const autofill = () => {
    const name = input.value.trim(),
      id = f.saleCustomerSelection?.name === name ? f.saleCustomerSelection.id : undefined;
    if (name === last.name && id === last.id) return true;
    let c = null;
    try {
      if (name) c = resolveSaleCustomer(d, name, id);
    } catch {}
    if (c && c.id === last.id) return true;
    const now = read(),
      typed = now.some((v, i) => v && v !== filled[i]);
    // 新客户没有档案可带，已填的留着；从老客户换过来的，要清掉上一位的资料
    if (c || last.existing) {
      if (typed && !appConfirm("本单已填的收货资料会换成这位客户的。确定换吗？")) {
        input.value = last.name;
        f.saleCustomerSelection = last.id ? { name: last.name, id: last.id } : null;
        return false;
      }
      keys.forEach((k) => (f.elements[k].value = c?.[k] || ""));
      f.elements.phone.dataset.phoneOriginal = f.elements.phone.value;
      syncPhoneDial(f.elements.phone);
      filled = read();
    }
    if (c) f.saleCustomerSelection = { name, id: c.id };
    last = { name, id: c?.id, existing: !!c };
    paint(c, name);
    if (f.querySelector(".sale-contact-details > summary")) {
      paintSaleContactDisclosure(f);
      if (c && read().every(Boolean)) f.querySelector(".sale-contact-details").open = false; // 资料齐了就收起
    }
    return true;
  };
  newPhone.addEventListener("change", () => {
    if (f.elements.phone.value.trim()) return;
    f.elements.phone.value = newPhone.value.trim();
    syncPhoneDial(f.elements.phone);
  });
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.setAttribute("aria-controls", "detail");
  input.removeAttribute("aria-controls");
  input.removeAttribute("aria-expanded");
  toggle.onclick = () =>
    openCustomerFinder(
      last.existing ? "" : input.value,
      (name, id) => {
        input.value = name;
        f.saleCustomerSelection = id ? { name, id } : null;
        if (!autofill()) return;
        draftTouched = true;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      },
      toggle,
    );
  input.addEventListener("input", () => {
    f.saleCustomerSelection = null;
  });
  input.addEventListener("change", autofill);
  return autofill;
}

function wirePartyPicker(f, buy) {
  const input = f.elements.party,
    box = f.querySelector("#partyOptions"),
    toggle = f.querySelector("#partyToggle"),
    type = buy ? "供货商" : "客户",
    table = buy ? "suppliers" : "customers";
  const autofill = buy ? () => {} : wireSaleCustomer(f, input, toggle);
  if (!buy) {
    f.addEventListener("submit", autofill, { capture: true });
    return;
  }
  const picker = document.createElement("select");
  picker.hidden = true;
  picker.setAttribute("aria-hidden", "true");
  picker.setAttribute("aria-label", type);
  box.append(picker);
  toggle.setAttribute("aria-haspopup", "dialog");
  toggle.setAttribute("aria-controls", "shoeSelectWheel");
  input.removeAttribute("aria-controls");
  input.removeAttribute("aria-expanded");
  picker.addEventListener("change", () => {
    input.value = picker.value;
    autofill();
    draftTouched = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  toggle.onclick = () => {
    const key = input.value.trim(),
      parties = d[table].filter((c) => !c.inactive_at).sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
      inactive = d[table].some((c) => c.name === key && c.inactive_at);
    picker.replaceChildren();
    for (const c of parties) {
      const o = new Option(c.name + (c.phone ? " · " + c.phone : ""), c.name);
      picker.add(o);
    }
    if (key && !inactive && !parties.some((c) => c.name === key))
      picker.add(new Option("＋ 使用新" + type + "：" + key, key));
    picker.selectedIndex = Array.from(picker.options).findIndex((o) => o.value === key);
    if (!picker.options.length) {
      appAlert(buy && inactive ? "该供货商已停用，请先在供货商管理恢复使用。" : "暂无" + type + "，直接输入新名称即可");
      input.focus();
      return;
    }
    openShoeSelect(picker, {
      title: interfaceLanguage.translate("选择" + type),
      search: true,
      trigger: toggle,
      query: key && !parties.some((c) => c.name === key) ? key : "",
    });
  };
  input.addEventListener("change", autofill);
  f.addEventListener("submit", autofill, { capture: true });
}

function supplierPickerSlot(kind, item) {
  if (kind !== "purchase" && kind !== "sale") throw Error("Unknown supplier picker");
  const id = String(item.id ?? ""),
    name = String(item.name ?? ""),
    detail = String(item.detail ?? "");
  const pressed = !!item.selected,
    selectedClass = pressed && id ? " supplier-tab-selected" + (kind === "sale" ? " sale-selected-supplier" : "") : "";
  const full = id ? ' data-sale-supplier-full="' + e(name) + '" title="' + e(name) + '" translate="no"' : "";
  return (
    '<span class="sale-supplier-slot"' +
    full +
    '><button data-use="' + (kind === "sale" ? "sale" : "purchase") + '.supplierChoice" type="button" class="secondary' +
    selectedClass +
    '" data-' +
    kind +
    '-supplier-id="' +
    e(id) +
    '" aria-pressed="' +
    String(pressed) +
    '"' +
    (item.disabled ? " disabled" : "") +
    ' aria-label="' +
    e(detail ? name + " · " + detail : name) +
    '">' +
    e(name) +
    "</button></span>"
  );
}

function supplierPickerCurrentName(kind, name) {
  if (!name) return "";
  const alias = kind === "sale" ? " sale-selected-supplier" : "";
  return (
    '<span class="supplier-tab-current' +
    alias +
    '" data-supplier-current-name tabindex="0" title="' +
    e(name) +
    '" data-sale-supplier-full="' +
    e(name) +
    '" translate="no">' +
    e(name) +
    "</span>"
  );
}

function supplierPickerMarkup(kind, items, otherMarkup = "", currentName = "") {
  return (
    '<div class="supplier-tab-strip" role="group" aria-label="常用供货商">' +
    supplierPickerCurrentName(kind, currentName) +
    items.map((item) => supplierPickerSlot(kind, item)).join("") +
    "</div>" +
    otherMarkup
  );
}

function supplierPickerReveal(host) {
  const strip = host.querySelector(".supplier-tab-strip"),
    selected = strip?.querySelector("[data-supplier-current-name],[aria-pressed=true]");
  if (!selected || !strip.clientWidth) return;
  // Scroll only the picker. Never shift the page or a nearby wheel.
  const box = strip.getBoundingClientRect(),
    target = selected.getBoundingClientRect();
  if (target.left < box.left - 1 || target.right > box.right + 1) {
    const delta =
      target.width > box.width || target.left < box.left ? target.left - box.left : target.right - box.right;
    strip.scrollLeft += delta;
  }
}

function supplierPickerPaintPurchase(host, currentId, currentName) {
  const strip = host.querySelector(".supplier-tab-strip");
  if (!strip) return;
  let onShortcut = false;
  for (const button of strip.querySelectorAll("[data-purchase-supplier-id]")) {
    const pressed = !!currentId && button.dataset.purchaseSupplierId === String(currentId);
    onShortcut ||= pressed;
    button.setAttribute("aria-pressed", String(pressed));
    button.classList.toggle("supplier-tab-selected", pressed);
  }
  const name = !onShortcut && currentId ? String(currentName ?? "") : "",
    previous = strip.querySelector("[data-supplier-current-name]");
  if (previous?.textContent !== name) {
    previous?.remove();
    if (name) strip.insertAdjacentHTML("afterbegin", supplierPickerCurrentName("purchase", name));
  }
  if (host._supplierCurrent !== currentId) {
    host._supplierCurrent = currentId;
    supplierPickerReveal(host);
  }
}

function purchaseSupplierHistoryRows(data, id) {
  const totals = new Map();
  for (const line of data.purchase_lines) {
    const tally = totals.get(line.purchase_id) || { qty: 0, cost: 0 };
    tally.qty += Number(line.qty) || 0;
    tally.cost += Math.round(Number(line.unit_cost) * 100) * (Number(line.qty) || 0);
    totals.set(line.purchase_id, tally);
  }
  return data.purchases
    .filter((p) => p.supplier_id === id && p.opening !== "debt")
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((p) => ({ p, ...(totals.get(p.id) || { qty: 0, cost: 0 }) }));
}

function showPurchaseSupplierHistory(supplier) {
  const rows = purchaseSupplierHistoryRows(d, supplier.id);
  dlg.innerHTML =
    '<div class="row"><h2>交易记录</h2>' +
    btn("purchase.supplierHistoryClose", "关闭", "close") +
    "</div><p><b>" +
    e(supplier.name) +
    "</b></p><div data-purchase-history></div>";
  const host = dlg.querySelector("[data-purchase-history]"),
    limit = 10;
  let page = 0;
  function draw() {
    const pages = Math.max(1, Math.ceil(rows.length / limit));
    host.innerHTML =
      (rows.length
        ? rows
            .slice(page * limit, (page + 1) * limit)
            .map(
              ({ p, qty, cost }) =>
                '<div class="record"><b>' +
                e(orderNumber(p)) +
                (p.opening ? " · 期初" : "") +
                (p.voided_at ? " · 已作废" : "") +
                '</b><p class="meta">' +
                e(recordDateKey(p.created_at)) +
                " · " +
                e(qty) +
                " 双 · " +
                e(fmt(cost / 100)) +
                "</p>" +
                btn("purchase.supplierHistoryDetail", "进货详情", "detail:purchase:" + p.id) +
                "</div>",
            )
            .join("")
        : '<p class="empty">这家供货商还没有已入库记录。</p>') +
      (pages > 1
        ? '<div class="row record-paging"><button data-use="purchase.supplierHistoryPrev" data-history-prev ' +
          (page === 0 ? "disabled" : "") +
          ">上一页</button><small>" +
          (page + 1) +
          " / " +
          pages +
          "</small><button data-use=purchase.supplierHistoryNext data-history-next " +
          (page === pages - 1 ? "disabled" : "") +
          ">下一页</button></div>"
        : "");
    wirePaging(host, "[data-history-prev]", "[data-history-next]", (step) => {
      page += step;
      draw();
    });
  }
  draw();
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}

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
        field("refund_date", "实际退款日期", "date", 'required max="' + fdate(new Date()) + '"') +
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

// pages/purchase-corrections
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
