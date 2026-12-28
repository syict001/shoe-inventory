"use strict";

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

// 配货备注单独存，库房能看到；普通备注只有店主看得到
function pickingNoteField(value) {
  const note = String(value ?? "").trim();
  check(note.length <= 200, "配货备注最多 200 字");
  return note ? { picking_note: note } : {};
}

function sale(
  d2,
  {
    customer,
    customerId,
    customerNew = false,
    customerPhone = "",
    lines,
    memo = "",
    pickingNote = "",
    paid = 0,
    delivery,
    collection = "",
    deliveryMethod = "",
  },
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
      ...pickingNoteField(pickingNote),
      ...deliveryInfo(delivery || c, c.phone),
      ...deliveryMethodField(deliveryMethod),
    });
    if (isPickup(head2)) head2.delivery_address = ""; // 自提不留地址，免得被当成要发货
    // 开单只给新客户建档。老客户的档案只能在「客户管理」里改，这里填的收货资料只用于本单
    if (!chosen) {
      const info = deliveryInfo({ ...delivery, phone: String(customerPhone || "").trim() || delivery?.phone });
      Object.assign(c, info);
    }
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

function notifyWarehouse(d2, id) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id);
    return (
      check(s.status === "待发货" && !s.warehouse_notified_at, "此单已通知或已发货"),
      check(deliveryPlace(s), "请先填写收货地址"),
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
