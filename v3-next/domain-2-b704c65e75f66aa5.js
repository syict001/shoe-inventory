"use strict";
// domain/sales
function resolveSaleCustomer(data, customer, customerId) {
  const name = word(customer);
  if (customerId !== undefined && customerId !== null) {
    const matches = data.customers.filter((row) => row.id === customerId);
    check(matches.length === 1 && matches[0].name === name, "已选客户资料已变更，请重新选择。");
    check(!matches[0].inactive_at, "该客户已停用，请在客户管理恢复使用后再开单。");
    return matches[0];
  }
  const same = data.customers.filter((row) => row.name === name),
    active = same.filter((row) => !row.inactive_at);
  check(active.length <= 1, "有同名客户，请从客户列表选择具体客户后再开单。");
  check(active.length || !same.length, "该客户已停用，请在客户管理恢复使用后再开单。");
  return active[0] || null;
}

function sale(
  d2,
  { customer, customerId, customerNew = false, lines, memo = "", paid = 0, delivery, collection = "" },
) {
  return atomic(d2, (x) => {
    check(lines.length > 0, "请添加销售明细");
    const chosen = resolveSaleCustomer(x, customer, customerId);
    check(!customerNew || !chosen, "同名客户资料刚有更新，请返回核对后再开单。");
    const c = chosen || party(x, "customers", customer);
    const head2 = addOrder(x, "sales", "XS", {
      customer_id: c.id,
      status: "待发货",
      notes: String(memo).slice(0, 300),
      ...deliveryInfo(delivery || c, c.phone),
    });
    delivery != null && delivery.save_default && Object.assign(c, deliveryInfo(delivery, c.phone));
    let total = 0,
      totalCost = 0;
    const supplierOf = lines.some((r) => r.supplier_id) ? lotSupplierLookup(x) : null;
    for (const r of lines) {
      const q = qty(r.qty),
        price = amount(r.price),
        condition = r.condition || "正品",
        supplier = r.supplier_id ? get(x, "suppliers", r.supplier_id) : null,
        eligible = lots(x).filter(
          (l) =>
            l.variant_id === r.variant_id &&
            l.available > 0 &&
            l.condition === condition &&
            (!supplier || supplierOf(l.lot_id) === supplier.id),
        );
      (r.lot_id && eligible.splice(0, eligible.length, ...eligible.filter((l) => l.lot_id === r.lot_id)),
        check(
          eligible.reduce((n, l) => n + l.available, 0) >= q,
          supplier ? supplier.name + "的可用库存不足" : "可用库存不足",
        ));
      let left = q;
      for (const l of eligible) {
        const take = Math.min(left, l.available);
        if (
          (take &&
            ((totalCost += take * Math.round(l.unit_cost * 100)),
            check(Number.isSafeInteger(totalCost), "销售成本超出金额范围。"),
            add(x, "sale_lines", {
              sale_id: head2.id,
              variant_id: l.variant_id,
              lot_id: l.lot_id,
              qty: take,
              unit_price: price,
              unit_cost: l.unit_cost,
              condition: l.condition,
            }),
            (left -= take)),
          !left)
        )
          break;
      }
      total += q * Math.round(price * 100);
      check(Number.isSafeInteger(total), "销售合计超出金额范围。");
    }
    return (
      (paid = amount(paid)),
      check(Math.round(paid * 100) <= total, "收款不能超过销售金额"),
      collection &&
        (check(["full", "partial", "none"].includes(collection), "请选择收款情况"),
        check(
          collection === "full"
            ? Math.round(paid * 100) === total
            : collection === "none"
              ? paid === 0
              : paid > 0 && Math.round(paid * 100) < total,
          "实收金额和收款情况不一致",
        )),
      paid && add(x, "payments", { sale_id: head2.id, amount: paid, direction: "收入" }),
      captureOriginalReceipt(x, "sale", head2.id),
      head2.id
    );
  });
}

function setDelivery(d2, id, info) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id),
      customer = get(x, "customers", s.customer_id),
      previous = info.phone === s.phone ? s.phone : customer.phone,
      next = deliveryInfo(info, previous);
    return (
      check(s.status === "待发货" && !s.warehouse_notified_at, "已通知库房，不能直接修改收货地址"),
      Object.assign(s, next),
      info.save_default && Object.assign(customer, next),
      id
    );
  });
}

function notifyWarehouse(d2, id) {
  return atomic(d2, (x) => {
    var _a;
    const s = get(x, "sales", id);
    return (
      check(s.status === "待发货" && !s.warehouse_notified_at, "此单已通知或已发货"),
      check((_a = s.delivery_address) == null ? void 0 : _a.trim(), "请先填写收货地址"),
      (s.warehouse_notified_at = stamp()),
      add(x, "notification_outbox", {
        sale_id: id,
        event_type: "warehouse_request",
        idempotency_key: "warehouse:" + id,
        status: "pending",
        attempts: 0,
      }),
      id
    );
  });
}

function cancelSale(data, id, reason, refundConfirmed = false, method = "", expectedPaid = 0) {
  return atomic(data, (x) => {
    const s = get(x, "sales", id);
    check(s.status === "待发货" && !x.shipments.some((sh) => sh.sale_id === id), "已发货或已取消的单据不能取消");
    const paidFen = sumFinanceCents(
        x.payments.filter((p) => p.sale_id === id && p.direction === "收入" && !p.voided_at),
        (p) => cents(p.amount),
      ),
      paid = yuan(paidFen);
    check(cents(paid) === paidFen, "收款合计无法精确表示，请核对原单。");
    check(paid === expectedPaid, "收款金额已被其他设备修改，请重新核对");
    check(!paid || refundConfirmed, "已收款订单必须先实际全额退款");
    if (paid) {
      check(["微信", "支付宝", "现金", "银行转账", "其他"].includes(method), "请选择退款方式");
      add(x, "payments", {
        sale_id: id,
        amount: paid,
        direction: "支出",
        method,
        notes: "取消订单全额退款",
        cancel_refund: true,
      });
    }
    s.status = "已取消";
    s.cancelled_at = stamp();
    s.cancel_reason = word(reason);
    for (const n of x.notification_outbox.filter((n) => n.sale_id === id && n.status === "pending"))
      n.status = "cancelled";
    return id;
  });
}

function canEditPendingSale(data, order) {
  return (
    order.status === "待发货" &&
    !order.warehouse_notified_at &&
    !order.wechat_sent_at &&
    !data.shipments.some((s) => s.sale_id === order.id) &&
    !data.returns.some((r) => r.sale_id === order.id) &&
    !data.notification_outbox.some((n) => n.sale_id === order.id && n.event_type === "warehouse_request")
  );
}

function pendingSaleCash(data, id) {
  return data.payments.filter((p) => p.sale_id === id && !p.voided_at);
}

function pendingSaleNetPaid(data, id) {
  // Reject an unrepresentable historical cash total before editing the original receipt.
  return sumFinanceCents(pendingSaleCash(data, id), (p) => (p.direction === "收入" ? 1 : -1) * cents(p.amount));
}

function editPendingSale(data, id, { customer_id, delivery, lines, expected }) {
  return atomic(data, (x) => {
    const order = get(x, "sales", id),
      oldLines = x.sale_lines.filter((l) => l.sale_id === id);
    check(canEditPendingSale(x, order), "已通知库房、发货、退货或取消，不能直接修改此销售单。");
    check(expected === pendingSaleEditVersion(x, order), "这张单已变化，请返回详情重新打开再修改。");
    const customer = get(x, "customers", customer_id);
    check(customer_id === order.customer_id || !customer.inactive_at, "此客户已停用，请选择其他客户。");
    check(
      customer_id === order.customer_id || !x.payments.some((p) => p.sale_id === id),
      "已有收款或退款记录，不能更换客户。",
    ); // 撤销现金不计余额，但保留原客户审计归属。
    check(Array.isArray(lines) && lines.length === oldLines.length, "开单明细已变化，请重新打开。");
    const oldById = new Map(oldLines.map((l) => [l.id, l])),
      newById = new Map(),
      byLot = new Map();
    let total = 0,
      totalCost = 0,
      pairs = 0;
    for (const line of lines) {
      const old = oldById.get(line.id);
      check(old && !newById.has(line.id), "原开单明细已变化，请重新打开。");
      check(String(line.qty).trim() !== "" && String(line.price).trim() !== "", "请填写双数和每双售价。");
      const q = Number(line.qty),
        p = amount(line.price);
      check(Number.isSafeInteger(q) && q >= 0 && q <= 1e6, "双数须为非负整数。");
      newById.set(line.id, { qty: q, unit_price: p });
      byLot.set(old.lot_id, (byLot.get(old.lot_id) || 0) + q);
      total += q * Math.round(p * 100);
      pairs += q;
      if (q) totalCost += q * Math.round(old.unit_cost * 100);
      check(Number.isSafeInteger(total), "销售合计超出金额范围。");
      check(Number.isSafeInteger(totalCost), "销售成本超出金额范围。");
    }
    check(pairs > 0, "请保留至少一双；整单不要了请取消订单。");
    check(total >= pendingSaleNetPaid(x, id), "修改后的金额不能少于实际已收款。");
    for (const [lotId, requested] of byLot) {
      const other = x.sale_lines
        .filter((l) => l.lot_id === lotId && l.sale_id !== id && get(x, "sales", l.sale_id).status === "待发货")
        .reduce((n, l) => n + l.qty, 0);
      check(requested <= lotBalance(x, lotId) - other, "原供货批次库存不足，请减少双数。");
    }
    const deliveryFields = deliveryInfo(delivery, order.phone);
    const edits = Array.isArray(order.edit_history) ? order.edit_history : [];
    edits.push({
      edited_at: stamp(),
      ...(order.receipt_snapshot ? { previous_receipt: appCloneData(order.receipt_snapshot) } : {}),
      customer_id: order.customer_id,
      delivery: {
        recipient: order.recipient || "",
        phone: order.phone || "",
        delivery_address: order.delivery_address || "",
      },
      lines: oldLines.map(({ id, qty, unit_price, variant_id, lot_id, condition }) => ({
        id,
        qty,
        unit_price,
        variant_id,
        lot_id,
        condition,
      })),
    });
    order.edit_history = edits;
    Object.assign(order, { customer_id, ...deliveryFields });
    x.sale_lines = x.sale_lines
      .filter((l) => l.sale_id !== id || newById.get(l.id).qty > 0)
      .map((l) => (l.sale_id === id ? { ...l, ...newById.get(l.id) } : l));
    captureOriginalReceipt(x, "sale", id, { reissue: true });
    return id;
  });
}

function pendingSaleEditVersion(data, order) {
  return JSON.stringify([
    order,
    data.sale_lines.filter((l) => l.sale_id === order.id),
    data.payments.filter((p) => p.sale_id === order.id),
  ]); // 已撤销的流水也参与变更检测。
}

function saleState(s) {
  return s.status === "待发货" && !s.warehouse_notified_at ? "待通知库房" : s.status;
}

// domain/shipping
// at：实际发货时间，库房发货时用库房点击的时间
function ship(d2, id, at = stamp()) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id);
    (check(s.status === "待发货", "此单已发货或取消"),
      check(s.warehouse_notified_at && s.delivery_address, "必须先通知库房并确认收货地址"));
    check(Number.isFinite(Date.parse(at)), "发货时间无效");
    const shippedAt = new Date(at).toISOString(),
      sh = addOrder(x, "shipments", "FH", { sale_id: id, status: "已发货", shipped_at: shippedAt }, shippedAt);
    for (const l of x.sale_lines.filter((v) => v.sale_id === id)) {
      check(lotBalance(x, l.lot_id) >= l.qty, "实际库存不足");
      const sl = add(x, "shipment_lines", { shipment_id: sh.id, sale_line_id: l.id, qty: l.qty });
      add(x, "inventory_movements", {
        lot_id: l.lot_id,
        variant_id: l.variant_id,
        shipment_line_id: sl.id,
        qty_delta: -l.qty,
        unit_cost: l.unit_cost,
        condition: l.condition,
      });
    }
    return ((s.status = "已发货"), captureOriginalReceipt(x, "shipment", sh.id), sh.id);
  });
}

function shipmentSupplierMatcher(data) {
  const source = lotSupplierLookup(data);
  return (lines, supplier) => !supplier || lines.some((line) => String(source(line.lot_id)) === supplier);
}

// domain/warehouse-view
// 给库房看的资料：只有要发的单和各尺码双数，不含价格、客户名和供货商。
// 已发货的只带最近 500 单，加上还没入账的 waiting；更早的服务器上已经有了，不用重复传。
function buildWarehouseView(data, now = Date.now(), waiting = []) {
  const products = new Map(data.products.map((p) => [p.id, p])),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    shipments = new Map(data.shipments.map((s) => [s.sale_id, s])),
    lines = new Map(),
    since = now - 60 * 86400000;
  for (const l of data.sale_lines) lines.set(l.sale_id, [...(lines.get(l.sale_id) || []), l]);
  const shippedAt = (s) => Date.parse(shipments.get(s.id)?.shipped_at || ""),
    recent = new Set([
      ...waiting,
      ...data.sales
        .filter((s) => s.status === "已发货" && shippedAt(s) > since)
        .sort((a, b) => shippedAt(b) - shippedAt(a))
        .slice(0, 500)
        .map((s) => s.id),
    ]);
  const orders = data.sales
    .filter((s) => (s.status === "待发货" ? s.warehouse_notified_at : s.status === "已发货" && recent.has(s.id)))
    .map((s) => {
      const items = new Map(),
        shipment = shipments.get(s.id);
      for (const l of lines.get(s.id) || []) {
        const v = variants.get(l.variant_id),
          model = products.get(v.product_id).sku,
          key = JSON.stringify([model, v.color, v.size]),
          old = items.get(key);
        if (old) old.qty += l.qty;
        else items.set(key, { model, color: String(v.color), size: String(v.size), qty: l.qty });
      }
      return {
        id: s.id,
        number: orderNumber(s),
        status: s.status === "已发货" ? "shipped" : "pending",
        ordered_at: s.created_at,
        recipient: s.recipient || "",
        phone: s.phone || "",
        address: s.delivery_address || "",
        items: [...items.values()],
        ...(s.status === "已发货" ? { shipment: orderNumber(shipment), shipped_at: shipment.shipped_at } : {}),
      };
    });
  const stock = inventory(data).map((v) => {
    const p = products.get(v.product_id);
    return {
      model: p.sku,
      product_name: p.name || "",
      category: p.category || "",
      color: String(v.color),
      size: String(v.size),
      physical: v.physical,
      reserved: v.reserved,
      discounted: v.discounted,
    };
  });
  return { orders, stock };
}
