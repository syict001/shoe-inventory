"use strict";

// 期初账：开始用系统时，手里已有的库存和旧欠款。
// 老库存存成 opening="stock" 的进货单（有批次和成本，没有应付）；
// 旧欠款存成 opening="debt" 的销售单或进货单（只有 opening_amount，没有商品）。
const OPENING_UNKNOWN_SUPPLIER = "供货商不明";

function openingLocked(data) {
  return data?.shops?.[0]?.opening_closed_at || "";
}

function checkOpeningOpen(data) {
  check(!openingLocked(data), "期初账已经锁定。要改的话，请先到“管理 → 期初账”解锁。");
}

function openingAmount(raw) {
  const text = String(raw ?? "").trim();
  check(/^\d{1,9}(?:\.\d{1,2})?$/.test(text), "请输入有效金额，最多两位小数");
  const fen = cents(Number(text));
  check(fen > 0, "金额必须大于零");
  return yuan(fen);
}

// 期初单用自己的单号 QC，不占进货单和销售单的号
function openingNumber(rows, when) {
  return takeOrderNumber(indexOrderNumbers(rows), orderPrefix("QC", when));
}

function addOpeningStock(data, input) {
  return atomic(data, (x) => {
    checkOpeningOpen(x);
    const lines = input.sizes
      .filter((s) => String(s.qty ?? "").trim() !== "" && Number(s.qty) !== 0)
      .map((s) => ({
        sku: input.sku,
        name: String(input.name ?? "").trim() || input.sku,
        color: input.color,
        category: input.category,
        brand: "",
        size: s.size,
        qty: s.qty,
        cost: openingAmount(input.cost),
      }));
    check(lines.length, "请至少填一个尺码的双数");
    check(new Set(lines.map((l) => word(l.size))).size === lines.length, "同一个尺码只填一次");
    const id = purchase(x, {
      supplier: input.supplierUnknown ? OPENING_UNKNOWN_SUPPLIER : input.supplier,
      lines,
      memo: String(input.note ?? "").trim(),
      paid: 0,
    });
    const p = get(x, "purchases", id);
    delete p.receipt_snapshot; // 期初不是一次真的进货，不出盖章单据
    p.opening = "stock";
    p.doc_no = openingNumber(
      x.purchases.filter((row) => row.id !== id),
      p.created_at,
    );
    if (input.costEstimated) for (const l of x.purchase_lines) if (l.purchase_id === id) l.cost_estimated = true;
    return id;
  });
}

function addOpeningDebt(data, side, input) {
  return atomic(data, (x) => {
    checkOpeningOpen(x);
    check(side === "customer" || side === "supplier", "类型不正确");
    const customer = side === "customer",
      table = customer ? "sales" : "purchases",
      amount = openingAmount(input.amount),
      name = word(input.party),
      owner =
        (customer ? resolveSaleCustomer(x, name) : supplierPurchaseParty(x, name)) ||
        party(x, customer ? "customers" : "suppliers", name),
      when = stamp();
    return add(x, table, {
      created_at: when,
      ...(customer ? { customer_id: owner.id, status: "期初" } : { supplier_id: owner.id }),
      notes: String(input.note ?? "")
        .trim()
        .slice(0, 300),
      opening: "debt",
      opening_amount: amount,
      doc_no: openingNumber(x[table], when),
    }).id;
  });
}

function openingRecord(data, kind, id) {
  const table = { sale: "sales", purchase: "purchases" }[kind],
    row = table && data[table].find((r) => r.id === id);
  return row?.opening ? row : null;
}

function openingVoidBlock(data, kind, id) {
  const row = openingRecord(data, kind, id);
  if (!row) return "这不是期初单。";
  if (openingLocked(data)) return "期初账已经锁定。要改的话，请先到“管理 → 期初账”解锁。";
  if (kind === "purchase") return purchaseVoidBlock(data, id);
  if (row.status === "已取消") return "这张期初单已经作废。";
  if (data.payments.some((p) => p.sale_id === id && !p.voided_at))
    return "这笔欠款已经登记过收款，不能作废。如果是记错的收款，请先撤销收款。";
  return "";
}

function voidOpening(data, kind, id, reason) {
  return atomic(data, (x) => {
    const blocked = openingVoidBlock(x, kind, id),
      why = String(reason ?? "").trim();
    check(!blocked, blocked);
    check(why && why.length <= 120, "请填写作废原因");
    if (kind === "purchase") return voidPurchase(x, id, why);
    const s = get(x, "sales", id);
    s.status = "已取消";
    s.cancelled_at = stamp();
    s.cancel_reason = why;
    return id;
  });
}

function lockOpening(data) {
  return atomic(data, (x) => {
    checkOpeningOpen(x);
    const shop = x.shops[0],
      at = stamp();
    shop.opening_closed_at = at;
    shop.opening_log = [...(shop.opening_log || []), { action: "lock", at }];
  });
}

function unlockOpening(data, reason) {
  return atomic(data, (x) => {
    const shop = x.shops[0],
      why = String(reason ?? "").trim();
    check(shop.opening_closed_at, "期初账没有锁定");
    check(why && why.length <= 300, "请填写解锁原因");
    delete shop.opening_closed_at;
    shop.opening_log = [...(shop.opening_log || []), { action: "unlock", at: stamp(), reason: why }];
  });
}

function openingSummary(data) {
  const live = data.purchases.filter((p) => p.opening === "stock" && !p.voided_at),
    ids = new Set(live.map((p) => p.id)),
    lines = data.purchase_lines.filter((l) => ids.has(l.purchase_id));
  return {
    pairs: lines.reduce((n, l) => n + l.qty, 0),
    cost: sumFinanceCents(lines, (l) => l.qty * cents(l.unit_cost)),
    receivable: sumFinanceCents(
      data.sales.filter((s) => s.opening && s.status !== "已取消"),
      (s) => cents(s.opening_amount),
    ),
    payable: sumFinanceCents(
      data.purchases.filter((p) => p.opening === "debt" && !p.voided_at),
      (p) => cents(p.opening_amount),
    ),
  };
}
