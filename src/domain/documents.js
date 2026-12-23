"use strict";

function short(id) {
  return String(id).slice(0, 8).toUpperCase();
}

function orderNumber(row) {
  return row.doc_no || short(row.id);
}

function orderLookupText(row) {
  return [row.id, orderNumber(row), short(row.id)].join(" ");
}

function receiptRecord(data, kind, id) {
  const table = { purchase: "purchases", sale: "sales", shipment: "shipments", return: "returns" }[kind];
  return get(data, table, id);
}

function originalReceipt(data, kind, id) {
  const ref = receiptRecord(data, kind, id);
  const sale = kind === "sale" ? ref : kind === "purchase" ? null : get(data, "sales", ref.sale_id);
  const party =
    kind === "purchase" ? get(data, "suppliers", ref.supplier_id) : get(data, "customers", sale.customer_id);
  let when = ref.created_at,
    rows,
    status = "",
    approved = true;
  if (kind === "purchase")
    rows = data.purchase_lines.filter((x) => x.purchase_id === id).map((x) => [x, x, { price: x.unit_cost }]);
  if (kind === "sale")
    rows = data.sale_lines.filter((x) => x.sale_id === id).map((x) => [x, x, { price: x.unit_price }]);
  if (kind === "shipment") {
    when = ref.shipped_at || when;
    rows = data.shipment_lines
      .filter((x) => x.shipment_id === id)
      .map((x) => [x, get(data, "sale_lines", x.sale_line_id), {}]);
  }
  if (kind === "return") {
    status = ref.status;
    approved = status === "已收货";
    when = (approved && ref.approved_at) || when;
    rows = data.return_lines
      .filter((x) => x.return_id === id)
      .map((x) => {
        const shipment = get(data, "shipment_lines", x.shipment_line_id);
        return [x, get(data, "sale_lines", shipment.sale_line_id), { sum: x.refund_amount }];
      });
  }
  const lines = rows.map(([line, original, values]) => {
    const variant = get(data, "variants", original.variant_id),
      product = get(data, "products", variant.product_id);
    return {
      id: line.id,
      variant_id: variant.id,
      sku: product.sku,
      productName: product.name,
      color: variant.color,
      size: variant.size,
      condition: kind === "return" ? "" : original.condition || "",
      qty: line.qty,
      ...values,
    };
  });
  return {
    kind,
    id,
    partyId: party.id,
    party: party.name,
    number: orderNumber(ref),
    when,
    saleNumber: kind === "shipment" ? orderNumber(sale) : "",
    approved,
    status,
    hasPrice: kind !== "shipment",
    lines,
  };
}

function captureOriginalReceipt(data, kind, id, { reissue = false } = {}) {
  const record = receiptRecord(data, kind, id);
  if (record.receipt_snapshot && !reissue) return;
  const prior = record.receipt_snapshot;
  const receipt = originalReceipt(data, kind, id);
  // 更正原单时保留已冻结的章名；销售重发仍使用原销售票布局。
  // 一次克隆，避免原票快照或编辑历史与新快照共享引用。
  const layout = kind === "sale" && reissue === true ? prior?.ticket_layout : undefined;
  record.receipt_snapshot = appCloneData({
    version: 1,
    revision: (prior?.revision || 0) + 1,
    ...receipt,
    ...(prior?.stamp ? { stamp: prior.stamp } : {}),
    ...(layout !== undefined ? { ticket_layout: layout } : {}),
  });
}
