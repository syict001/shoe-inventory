"use strict";

function financeBook(data) {
  const index = (rows) => {
    const m = new Map();
    for (const r of rows) if (!m.has(r.id)) m.set(r.id, r);
    return m;
  };
  const group = (rows, key) => {
    const m = new Map();
    for (const r of rows) {
      const k = key(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  };
  const lookup = (m, id) => {
    const v = m.get(id);
    if (!v) throw Error("关联记录不存在");
    return v;
  };
  const arr = (m, id) => m.get(id) || [];
  const saleBy = index(data.sales),
    purchaseBy = index(data.purchases),
    returnBy = index(data.returns),
    customerBy = index(data.customers),
    supplierBy = index(data.suppliers),
    saleLineBy = index(data.sale_lines),
    shipmentLineBy = index(data.shipment_lines);
  const identifiedParty = (by, id) =>
    by.has(id) && typeof id === "string" && id.trim()
      ? { partyId: id, party: by.get(id).name || "往来单位未核实" }
      : { partyId: null, party: "往来单位未核实" };
  const returnLines = group(data.return_lines, (r) => r.return_id),
    saleLines = group(data.sale_lines, (r) => r.sale_id),
    purchaseLines = group(data.purchase_lines, (r) => r.purchase_id),
    shipmentLines = group(data.shipment_lines, (r) => r.shipment_id);
  const movementByReturn = new Map();
  for (const m of data.inventory_movements)
    if (m.qty_delta > 0 && !movementByReturn.has(m.return_line_id)) movementByReturn.set(m.return_line_id, m);
  const returns = data.returns
    .filter((r) => r.status === "已收货")
    .flatMap((r) =>
      arr(returnLines, r.id).map((l) => {
        const sl = lookup(shipmentLineBy, l.shipment_line_id),
          s = lookup(saleLineBy, sl.sale_line_id),
          movement = movementByReturn.get(l.id);
        return {
          sale_id: r.sale_id,
          return_id: r.id,
          shipment_id: sl.shipment_id,
          sale_line_id: s.id,
          qty: l.qty,
          date: movement?.created_at || r.created_at,
          credit: l.qty * cents(s.unit_price),
          cost: l.qty * cents(s.unit_cost),
          variant_id: s.variant_id,
        };
      }),
    );
  // 退货差额：鞋退了但没退的那部分钱，算店里收入，单独列，不算进毛利
  const kept = data.returns
    .filter((r) => r.status === "已收货")
    .flatMap((r) =>
      returnDifferences(r).map((x) => ({
        sale_id: r.sale_id,
        return_id: r.id,
        date: x.at || r.approved_at || r.created_at,
        amount: cents(x.amount),
        reason: x.reason,
      })),
    );
  const flows = data.payments
    .filter((p) => !p.voided_at)
    .map((p) => {
      const r = p.return_id ? lookup(returnBy, p.return_id) : null,
        saleId = p.sale_id || r?.sale_id,
        doc = saleId ? lookup(saleBy, saleId) : p.purchase_id ? lookup(purchaseBy, p.purchase_id) : null;
      return {
        ...p,
        saleId,
        ...(doc
          ? identifiedParty(saleId ? customerBy : supplierBy, saleId ? doc.customer_id : doc.supplier_id)
          : { partyId: null, party: "未关联" }),
        value: cents(p.amount),
        kind: p.return_id || p.cancel_refund ? "退款" : p.direction === "收入" ? "收款" : "付款",
      };
    });
  const returnsBySale = group(returns, (r) => r.sale_id),
    keptBySale = group(kept, (r) => r.sale_id),
    flowsBySale = group(flows, (r) => r.saleId),
    flowsByPurchase = group(flows, (r) => r.purchase_id);
  const orders = [
    ...data.sales.map((s) => {
      const gross = s.opening
          ? cents(s.opening_amount)
          : sumFinanceCents(arr(saleLines, s.id), (l) => l.qty * cents(l.unit_price)),
        credit =
          s.status === "已取消"
            ? gross
            : financeAddCents(
                sumFinanceCents(arr(returnsBySale, s.id), (r) => r.credit),
                -sumFinanceCents(arr(keptBySale, s.id), (r) => r.amount),
              ),
        paid = sumFinanceCents(arr(flowsBySale, s.id), (p) => (p.kind === "退款" ? -p.value : p.value));
      return {
        id: s.id,
        kind: "sale",
        ...identifiedParty(customerBy, s.customer_id),
        date: s.created_at,
        gross,
        credit,
        paid,
        balance: financeAddCents(financeAddCents(gross, -credit), -paid),
        cancelledAt: s.cancelled_at || null,
        opening: !!s.opening,
      };
    }),
    // 期初库存没有应付，不算进货单往来
    ...data.purchases
      .filter((p) => p.opening !== "stock")
      .map((p) => {
        const gross = p.opening
            ? cents(p.opening_amount)
            : sumFinanceCents(arr(purchaseLines, p.id), (l) => l.qty * cents(l.unit_cost)),
          credit = p.voided_at ? gross : 0,
          paid = sumFinanceCents(arr(flowsByPurchase, p.id), (x) => x.value);
        return {
          id: p.id,
          kind: "purchase",
          ...identifiedParty(supplierBy, p.supplier_id),
          date: p.created_at,
          gross,
          credit,
          paid,
          balance: financeAddCents(financeAddCents(gross, -credit), -paid),
          voidedAt: p.voided_at || null,
          opening: !!p.opening,
        };
      }),
  ];
  const shipped = data.shipments.flatMap((sh) =>
    arr(shipmentLines, sh.id).map((l) => {
      const s = lookup(saleLineBy, l.sale_line_id);
      return {
        sale_id: s.sale_id,
        shipment_id: sh.id,
        sale_line_id: s.id,
        qty: l.qty,
        variant_id: s.variant_id,
        date: sh.shipped_at || sh.created_at,
        revenue: l.qty * cents(s.unit_price),
        cost: l.qty * cents(s.unit_cost),
      };
    }),
  );
  return { orders, flows, returns, kept, shipped };
}

function financeAddCents(left, right) {
  const total = left + right;
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right) || !Number.isSafeInteger(total))
    throw new RangeError("财务汇总金额超出安全范围，请核对原单。");
  return total;
}

function sumFinanceCents(rows, value) {
  return rows.reduce((total, row) => financeAddCents(total, value(row)), 0);
}

function formatFinanceCents(value) {
  const safe = financeAddCents(0, value),
    digits = String(Math.abs(safe)).padStart(3, "0");
  return "¥" + (safe < 0 ? "-" : "") + digits.slice(0, -2) + "." + digits.slice(-2);
}

function financeCashTotals(flows) {
  let received = 0,
    paid = 0,
    refund = 0;
  for (const row of flows) {
    if (row.kind === "收款") received = financeAddCents(received, row.value);
    else if (row.kind === "付款") paid = financeAddCents(paid, row.value);
    else if (row.kind === "退款") refund = financeAddCents(refund, row.value);
  }
  return { received, paid, refund, net: financeAddCents(financeAddCents(received, -paid), -refund) };
}

function financePeriod(book, from, to, confirmedFlows) {
  const inside = (x) => fdate(x.date || x.created_at) >= from && fdate(x.date || x.created_at) <= to,
    flows = confirmedFlows ?? book.flows.filter(inside),
    orders = book.orders.filter(inside),
    ret = book.returns.filter(inside),
    shipped = book.shipped.filter(inside);
  return {
    ...financeCashTotals(flows),
    sales: sumFinanceCents(
      orders.filter((o) => o.kind === "sale" && !o.opening),
      (o) => o.gross,
    ),
    cancelledSales: sumFinanceCents(
      book.orders.filter((o) => o.cancelledAt && !o.opening && inside({ date: o.cancelledAt })),
      (o) => o.gross,
    ),
    purchases: sumFinanceCents(
      orders.filter((o) => o.kind === "purchase" && !o.voidedAt && !o.opening),
      (o) => o.gross,
    ),
    returnCredit: sumFinanceCents(ret, (r) => r.credit),
    returnKept: sumFinanceCents(book.kept.filter(inside), (r) => r.amount),
    grossProfit: financeAddCents(
      sumFinanceCents(shipped, (x) => financeAddCents(x.revenue, -x.cost)),
      -sumFinanceCents(ret, (x) => financeAddCents(x.credit, -x.cost)),
    ),
    flows,
    orders,
    shipped,
    ret,
  };
}

function financeTable(headers, rows) {
  return (
    '<div class="scroll record-list"><table><thead><tr>' +
    headers.map((h) => "<th>" + e(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.join("") +
    "</tbody></table></div>"
  );
}

function addCents(left, right) {
  const total = left + right; // 先算合计，再校验相加也没有越界。
  if (![left, right, total].every(Number.isSafeInteger)) throw new Error("金额超出安全范围，需核对原单");
  return total; // 保持整数分，调用方只在显示时转换为元。
}

function addOpenOrder(groups, partyId, order, cents) {
  const partyKey = partyId ? "party:" + partyId : "document:" + order.id; // 缺 ID 时按单分开，绝不按名字合在一起。
  const group = groups.get(partyKey) ?? { partyId, party: order.party, amount: 0, orders: [] }; // 读不到所属组就新建显示项。
  group.amount = addCents(group.amount, cents); // 同一人只有一个累计值。
  group.orders.push({ id: order.id, kind: order.kind, amount: cents }); // 保留原单关联，便于下钻核对。
  groups.set(partyKey, group); // 更新索引，不修改原始账目。
}

function readFinanceBalances(data, book, returnRefundInfo) {
  const sales = new Map(data.sales.map((row) => [row.id, row])); // 通过原销售单查客户编号和状态。
  const suppliers = new Map(data.purchases.map((row) => [row.id, row.supplier_id])); // 通过原进货单找供应商编号。
  const approved = new Map(); // 把接收后的退货按原销售单归集。
  for (const row of data.returns) {
    if (row.status !== "已收货") continue; // 待收货和已拒绝的退货不改变本次审核口径。
    const rows = approved.get(row.sale_id) ?? []; // 找到同一销售单之前的已收货退货。
    rows.push(row.id); // 保留每张退货单编号，回到原单查看。
    approved.set(row.sale_id, rows); // 更新临时索引。
  }
  const receivables = new Map(),
    payables = new Map(),
    refunds = new Map(),
    unconfirmed = []; // 待核与普通欠款分开。
  for (const order of book.orders) {
    const balance = addCents(0, order.balance); // 校验来自账本的整数分。
    if (order.kind === "purchase") {
      if (balance > 0) addOpenOrder(payables, suppliers.get(order.id) ?? null, order, balance); // 已结清的供货单不占待付。
      continue; // 供应商余额不进入客户逻辑。
    }
    if (order.kind !== "sale") continue; // 仅处理新版明确支持的两类原单。
    const returnIds = approved.get(order.id) ?? []; // 找到销售单对应的已收货退货单。
    const calculatedRefund = Math.max(0, -balance); // 负销售余额是财务口径下待退的部分。
    const statedRefund = returnIds.reduce((sum, id) => {
      const due = returnRefundInfo(data, id).due; // 读取退货页当前尚未实退金额，单位为元。
      return addCents(sum, Math.round(due * 100)); // 用整数分比较两种说法。
    }, 0);
    if (returnIds.length && !order.cancelledAt && statedRefund !== calculatedRefund) {
      unconfirmed.push({ saleId: order.id, returnIds, party: order.party, statedRefund, calculatedRefund, balance }); // 保留两种值给核对，不猜哪边正确。
      continue; // 口径冲突的金额不搀进确认欠款、确认待退款。
    }
    const sale = sales.get(order.id),
      partyId = sale?.customer_id ?? null; // 同名客户仍分开。
    if (balance > 0 && !order.cancelledAt && sale?.status !== "已取消")
      addOpenOrder(receivables, partyId, order, balance); // 未收和部分收款都按剩余金额统计，不看是否发货。
    if (calculatedRefund > 0) addOpenOrder(refunds, partyId, order, calculatedRefund); // 待退款单列，不塞到客户欠款。
  }
  return {
    receivables: [...receivables.values()],
    payables: [...payables.values()],
    refunds: [...refunds.values()],
    unconfirmed,
  }; // 返回可直接渲染的分组。
}

function isCashDate(value) {
  if (typeof value !== "string" || !CASH_DATE_FORMAT.test(value) || value.startsWith("0000")) return false; // 拒绝非日历值和无意义的零年。
  const parsed = new Date(value + "T00:00:00Z"); // 只为验证日历，不改变业务日期。
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value; // 不允许 2 月 30 日被自动进位。
}

function confirmedCashDate(value, now = new Date()) {
  if (!isCashDate(value)) throw new Error("请选择实际收付日期"); // 不能用录入时间冒充实际发生日。
  if (value > businessDateFormat.format(now)) throw new Error("实际收付日期不能晚于今天"); // 将来计划中的收付不算已发生。
  return { occurred_on: value }; // 只写发生日，由现有记录机制保留 created_at。
}

function cashDateBuckets(records, from, to) {
  if (!isCashDate(from) || !isCashDate(to) || from > to) throw new Error("请选择正确的对账日期范围"); // 无效范围不能得到看似可信的空报表。
  const inPeriod = []; // 只装发生日确实落在区间内的流水。
  const dateUnconfirmed = []; // 无法判定日期的流水也保持可见，不算进区间金额。
  for (const record of records) {
    const date = record.occurred_on; // 明确不用 created_at 兜底。
    if (!isCashDate(date))
      dateUnconfirmed.push(record); // 缺失或损坏的旧日期留给账目核对。
    else if (date >= from && date <= to) inPeriod.push(record); // 对区间两端均包含。
  }
  return { inPeriod, dateUnconfirmed }; // 不修改传入记录，也不推算期末余额。
}

function financeProfitTrace(data, period) {
  const index = (key) => new Map((data[key] || []).map((row) => [row.id, row])); // 一次建立索引，避免每笔遍历全账套。
  const sales = index("sales"),
    saleLines = index("sale_lines"),
    shipments = index("shipments"),
    returns = index("returns"); // 原销售、发货、退货入口。
  const purchaseLines = index("purchase_lines"),
    purchases = index("purchases"),
    shipmentLines = index("shipment_lines"); // 连接进货批次和退货前发货。
  const returnLines = index("return_lines"),
    variants = index("variants"),
    products = index("products"); // 补充历史关联和货品名称。
  const byLot = new Map(); // 同一批次若有两个来源，不随便挑一条。
  for (const move of data.inventory_movements || []) {
    if (!(move.qty_delta > 0) || !move.lot_id || !(move.purchase_line_id || move.return_line_id)) continue; // 库存调整不是采购来源。
    if (byLot.has(move.lot_id))
      byLot.set(move.lot_id, null); // 避免把异常重复批次错关联。
    else byLot.set(move.lot_id, move); // 保存实际库存来源，不用商品型号猜。
  }
  const cache = new Map(); // 重复使用的批次只查一次。
  /**
   * 从本次销售占用的库存批次反查原进货单。
   * @param {string} start - 销售明细的库存批次编号。
   * @returns {object|null} 唯一进货单；历史链接缺失或循环时返回空。
   */
  function sourcePurchase(start) {
    const scanned = new Set(); // 防止异常退货链循环。
    let lot = start,
      origin = null; // 逐段反查至最初的进货明细。
    while (lot && !scanned.has(lot)) {
      if (cache.has(lot)) {
        origin = cache.get(lot);
        break;
      } // 优先复用已经核过的来源。
      scanned.add(lot); // 标记当前批次。
      const move = byLot.get(lot); // 缺少记录或重复记录就停止追溯。
      if (!move) break; // 不从其他同款商品补填。
      if (move.purchase_line_id) {
        origin = purchases.get(purchaseLines.get(move.purchase_line_id)?.purchase_id) || null;
        break;
      } // 真正的进货单。
      const originalShipLine = shipmentLines.get(returnLines.get(move.return_line_id)?.shipment_line_id); // 退回再销售时接回最初的销售批次。
      lot = saleLines.get(originalShipLine?.sale_line_id)?.lot_id; // 继续查上游。
    }
    for (const id of scanned) cache.set(id, origin); // 缺失和已确认的结果都复用。
    return origin; // 保留原始单据对象，不改字段。
  }
  const salesEvents = (period.shipped || []).map((entry) => ({ entry, returned: false })); // 发货才算收入和销售成本。
  const returnEvents = (period.ret || []).map((entry) => ({ entry, returned: true })); // 只用已进入原毛利规则的退货。
  return [...salesEvents, ...returnEvents]
    .sort((a, b) => String(b.entry.date || "").localeCompare(String(a.entry.date || "")))
    .map(({ entry, returned }) => {
      const line = saleLines.get(entry.sale_line_id),
        variant = variants.get(entry.variant_id); // 采用当时匹配到的销售明细。
      const product = products.get(variant?.product_id); // 型号用于辨认，不参与取价。
      const revenue = returned ? -entry.credit : entry.revenue,
        cost = returned ? -entry.cost : entry.cost; // 退货以负值冲回售价和成本。
      return {
        returned,
        date: entry.date,
        qty: entry.qty,
        sku: product?.sku || "",
        color: variant?.color || "",
        size: variant?.size || "",
        priceEach: line?.unit_price,
        costEach: line?.unit_cost,
        revenue,
        cost,
        margin: revenue - cost,
        sale: sales.get(entry.sale_id),
        shipment: shipments.get(entry.shipment_id),
        returnDoc: returns.get(entry.return_id),
        purchase: sourcePurchase(line?.lot_id),
      }; // 只展示当前分录与真实原单的关系。
    });
}

function monthlyStatementBounds(month, today, isDate) {
  if (!isDate(today) || !/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7))
    throw Error("请选择本月或更早的月份");
  const [y, m] = month.split("-").map(Number),
    from = month + "-01"; // 使用业务日历，不依赖访问者本机时区。
  const isCurrent = month === today.slice(0, 7);
  const to = isCurrent ? today : month + "-" + new Date(Date.UTC(y, m, 0)).getUTCDate(); // 当前月不等月底。
  return { from, to, isCurrent };
}

function buildMonthlyStatement(data, book, month, today, ops) {
  return buildStatement(data, book, monthlyStatementBounds(month, today, ops.isDate), ops);
}

// 任意一段日期的往来：期初、开单、冲减、收付、期末
function buildStatement(data, book, range, { day, isDate, add }) {
  const sales = new Map(data.sales.map((x) => [x.id, x])); // 只保留原销售状态，用于识别缺日期的历史取消。
  const owners = new Map(),
    groups = new Map(),
    unknown = []; // 未知日期单列，绝不塞进任意月份。
  const corrections = new Map(); // 已收货退货按销售单关联。
  for (const r of book.returns || []) {
    if (!corrections.has(r.sale_id)) corrections.set(r.sale_id, []);
    corrections.get(r.sale_id).push(r); // 保留每张退货单与原售单。
  }
  const zero = () => ({ opening: 0, newOrders: 0, credits: 0, paid: 0, refunds: 0, closing: 0 }); // 统一以整数分记住各个分项。
  const freshGroup = (id, side, party) => ({ id, side, party, ...zero(), events: [] }); // 同一客户或供货商一行。
  const eventDay = (value) => (value ? (isDate(value) ? value : day(value)) : ""); // 业务单据时间戳转北京时间；空日期保持为空。
  function addEvent(owner, event) {
    if (isDate(event.date) && event.date > range.to) return; // 有日期的未来记录不属于本期。
    if (!owner || !isDate(event.date) || !Number.isSafeInteger(event.amount) || event.amount < 0) {
      unknown.push({ side: owner?.side || null, party: owner?.party || event.party || "未关联", ...event }); // 存在未知数据时明确提示余额待核。
      return;
    }
    if (!groups.has(owner.id)) groups.set(owner.id, freshGroup(owner.id, owner.side, owner.party));
    const row = groups.get(owner.id),
      movement = event.type === "credit" || event.type === "paid" ? -event.amount : event.amount; // 退货冲减与收付抵扣分列。
    if (event.date < range.from) row.opening = add(row.opening, movement);
    else {
      if (event.type === "kept") row.credits = add(row.credits, -event.amount); // 差额抵减退货冲减
      const key = { opening: "opening", new: "newOrders", credit: "credits", paid: "paid", refund: "refunds" }[
        event.type
      ];
      if (key) row[key] = add(row[key], event.amount);
      row.events.push({ ...event, movement }); // 明细可追原单。
    }
  }
  for (const order of book.orders || []) {
    if (!["sale", "purchase"].includes(order.kind)) continue; // 新单入账口径不看发货状态，供应商取已入库采购单。
    const customer = order.kind === "sale",
      side = customer ? "customer" : "supplier";
    const raw = customer ? sales.get(order.id) : null;
    const partyId = typeof order.partyId === "string" && order.partyId.trim() ? order.partyId : null; // 仅使用账本已验证的主资料编号。
    const owner = {
      id: JSON.stringify([side, partyId === null ? "document" : "party", partyId ?? order.id]),
      side,
      party: order.party || "未登记",
    }; // 分开标记两种键空间：自定义编号也不能碰撞。
    owners.set(order.kind + ":" + order.id, owner);
    addEvent(owner, {
      type: order.opening ? "opening" : "new", // 期初欠款算月初余额，不算本期销售或进货
      label: order.opening ? "期初欠款" : customer ? "销售开单" : "进货入库",
      date: eventDay(order.date),
      at: order.date,
      amount: order.gross,
      kind: order.kind,
      id: order.id,
    }); // 使用原单金额而非当前余额。
    if (!customer) {
      if (order.voidedAt)
        addEvent(owner, {
          type: "credit",
          label: order.opening ? "期初作废冲减" : "进货作废冲减",
          date: eventDay(order.voidedAt),
          at: order.voidedAt,
          amount: order.credit,
          kind: "purchase",
          id: order.id,
        }); // 记在作废当天，不改进货那个月的账。
      continue;
    }
    const cancelled = eventDay(order.cancelledAt),
      oldCancelled = raw?.status === "已取消" && !cancelled; // 老作废单缺日期时不猜日期。
    let credits = 0,
      hasUncertainCredit = false;
    for (const r of corrections.get(order.id) || []) {
      const date = eventDay(r.date); // 已收货退货才存在，实际退款另走现金。
      if (cancelled && isDate(date) && date > cancelled) continue; // 作废后出现的退货不重复冲减。
      if (!isDate(date)) hasUncertainCredit = true;
      credits = add(credits, r.credit);
      addEvent(owner, {
        type: "credit",
        label: "退货冲减",
        date,
        at: r.date,
        amount: r.credit,
        kind: r.return_id ? "return" : "sale",
        id: r.return_id || order.id,
      });
    }
    for (const r of (book.kept || []).filter((x) => x.sale_id === order.id))
      addEvent(owner, {
        type: "kept",
        label: "退货差额（不退的钱）",
        date: eventDay(r.date),
        at: r.date,
        amount: r.amount,
        kind: "return",
        id: r.return_id,
      });
    if (cancelled || oldCancelled)
      addEvent(owner, {
        type: "credit",
        label: order.opening ? "期初作废冲减" : "取消销售冲减",
        date: hasUncertainCredit ? "" : cancelled,
        at: order.cancelledAt,
        amount: add(order.gross, -credits),
        kind: "sale",
        id: order.id,
      }); // 已有退货只冲剩余原单金额，不扣两次。
  }
  for (const flow of book.flows || []) {
    const refund = flow.kind === "退款",
      out = flow.kind === "付款"; // 只用实际现金事件，撤销误记此前已被账本排除。
    if (!refund && !out && flow.kind !== "收款") continue;
    const saleId = flow.saleId,
      purchaseId = flow.purchase_id;
    const docKind = flow.return_id ? "return" : saleId ? "sale" : "purchase",
      id = flow.return_id || saleId || purchaseId;
    const owner = saleId ? owners.get("sale:" + saleId) : owners.get("purchase:" + purchaseId);
    addEvent(owner, {
      side: owner?.side || (saleId ? "customer" : purchaseId ? "supplier" : null),
      party: flow.party,
      type: refund ? "refund" : "paid",
      label: flow.kind,
      date: isDate(flow.occurred_on) ? flow.occurred_on : "",
      at: flow.created_at, // 登记时间；补记以前的收款时和实际日期不是同一天
      amount: flow.value,
      kind: docKind,
      id,
    }); // 即使有录入日，也不能冒充实际到款日。
  }
  const sides = { customer: { rows: [], ...zero() }, supplier: { rows: [], ...zero() } };
  for (const row of groups.values()) {
    row.closing = add(add(add(row.opening, row.newOrders), -row.credits), add(-row.paid, row.refunds)); // 月初 + 开单 − 冲减 − 实收/实付 + 退款。
    if (!row.opening && !row.events.length) continue; // 没有历史余额且本月无发生才是空。
    row.events.sort((a, b) => a.date.localeCompare(b.date)); // 月内明细从早到晚。
    const side = sides[row.side];
    side.rows.push(row);
    for (const key of Object.keys(zero())) side[key] = add(side[key], row[key]);
  }
  return { range, sides, unknown }; // 只读结果；可按真实记录更新到今天。
}
