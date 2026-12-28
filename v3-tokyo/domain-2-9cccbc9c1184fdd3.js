"use strict";
// domain/parties
function phoneDigits(value) {
  return (String(value || "").match(/[0-9０-９]/g) || []).length;
}

function checkedNewMobilePhone(raw, previous = "") {
  const input = String(raw ?? "").trim();
  if (!input || input === String(previous ?? "").trim()) return input;
  const normalized = input.normalize("NFKC");
  check(/^1[3-9][0-9]{9}$/.test(normalized), MOBILE_PHONE_HINT);
  return normalized;
}

function checkedPhone(value) {
  const input = String(value != null ? value : "")
    .trim()
    .replace(/[０-９]/g, (ch) => String(ch.charCodeAt(0) - 65296))
    .replace(/＋/g, "+")
    .replace(/[－–—]/g, "-")
    .replace(/（/g, "(")
    .replace(/）/g, ")");
  if (!input) return "";
  check(phoneDigits(input) <= PHONE_MAX_DIGITS, PHONE_LIMIT_TEXT);
  check(input.length <= 35 && /^\+?[0-9\s()-]+$/.test(input), PHONE_HINT);
  const number = input.replace(/[\s()-]/g, ""),
    mainland = (n) => /^1[3-9]\d{9}$/.test(n) || /^0[1-9]\d{8,10}$/.test(n);
  let valid;
  if (number.startsWith("+86")) {
    const local = number.slice(3);
    valid = mainland(local) || (!/^1[3-9]/.test(local) && /^[1-9]\d{8,10}$/.test(local) && mainland("0" + local));
  } else valid = number.startsWith("+") ? /^\+[1-9]\d{7,14}$/.test(number) : mainland(number);
  return (check(valid, PHONE_HINT), input);
}

function deliveryInfo(v = {}, previousPhone = "") {
  return {
    recipient: String(v.recipient || "")
      .trim()
      .slice(0, 120),
    phone: checkedNewMobilePhone(v.phone, previousPhone),
    delivery_address: String(v.delivery_address || "")
      .trim()
      .slice(0, 500),
  };
}

// 交货方式：没写的（包括以前的单）都是发货；自提只存「自提」两个字
const PICKUP = "自提";

function isPickup(sale) {
  return sale?.delivery_method === PICKUP;
}

function deliveryMethodField(value) {
  check(["", "发货", PICKUP].includes(value ?? ""), "请选择交货方式");
  return value === PICKUP ? { delivery_method: PICKUP } : {};
}

// 发货的单还缺哪几项收货资料；自提不要求
function missingDelivery(sale) {
  if (isPickup(sale)) return [];
  return [
    ["recipient", "收货人"],
    ["phone", "电话"],
    ["delivery_address", "收货地址"],
  ]
    .filter(([key]) => !String(sale?.[key] || "").trim())
    .map(([, name]) => name);
}

// 给库房和配货单看的地址；自提的写「客户自提」
function deliveryPlace(sale) {
  return isPickup(sale) ? "客户自提" : String(sale?.delivery_address || "").trim();
}

function customerRegion(c) {
  const addr = String(c.delivery_address || c.address || "").trim();
  const prefix = addr.match(
    /^(北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区|内蒙古自治区|广西壮族自治区|西藏自治区|宁夏回族自治区|新疆维吾尔自治区|(?:河北|山西|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|山东|河南|湖北|湖南|广东|海南|四川|贵州|云南|陕西|甘肃|青海|台湾)省)/,
  );
  const cityLevel = /^(?:北京市|天津市|上海市|重庆市|香港特别行政区|澳门特别行政区)$/;
  const next = prefix ? addr.slice(prefix[0].length).trimStart() : "";
  const city =
    prefix && (cityLevel.test(prefix[0]) ? prefix : next.match(/^[\u4e00-\u9fff]{2,10}?(?:自治州|地区|市|盟)/));
  const tail = city ? (cityLevel.test(city[0]) ? next : next.slice(city[0].length).trimStart()) : "";
  const district = tail.match(/^[\u4e00-\u9fff]{1,8}?(?:自治县|区|县|旗|市)(?!街道|大道|路)/);
  const parsed = { province: prefix?.[0] || "", city: city?.[0] || "", district: district?.[0] || "" };
  const region = Object.fromEntries(
    customerRegionKeys.map((k) => [k, Object.hasOwn(c, k) ? String(c[k] || "").trim() : parsed[k]]),
  );
  if (!region.province) region.city = "";
  if (!region.city) region.district = "";
  return region;
}

function customerRegionMatches(c, selected) {
  const r = customerRegion(c);
  return customerRegionKeys.every((k) => !selected[k] || selected[k] === r[k]);
}

function customerRegionOptions(rows, key, selected) {
  const parents = customerRegionKeys.slice(0, customerRegionKeys.indexOf(key));
  return [
    ...new Set(
      rows
        .map(customerRegion)
        .filter((r) => parents.every((p) => !selected[p] || selected[p] === r[p]))
        .map((r) => r[key])
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function supplierEditToken(row) {
  return JSON.stringify([
    row.id,
    row.name,
    row.contact ?? "",
    row.phone ?? "",
    row.address ?? "",
    row.notes ?? "",
    row.inactive_at ?? "",
  ]);
}

function customerEditToken(row) {
  return JSON.stringify([
    row.id,
    row.name,
    row.contact ?? "",
    row.phone ?? "",
    row.recipient ?? "",
    row.delivery_address ?? "",
    row.address ?? "",
    row.notes ?? "",
    row.inactive_at ?? "",
    ...customerRegionKeys.map((k) => row[k] ?? ""),
    ...customerWechatKeys.map((k) => row[k] ?? ""),
  ]);
}

function partyEditToken(table, row) {
  return table === "customers" ? customerEditToken(row) : supplierEditToken(row);
}

function saveParty(d2, table, id, info, expectedParty = null) {
  return atomic(d2, (x) => {
    check(["customers", "suppliers"].includes(table), "往来单位类型不正确");
    const name = word(info.name);
    check(!x[table].some((p) => p.name === name && p.id !== id), "名称已存在，请选择已有资料");
    const previous = id ? get(x, table, id) : null;
    if (previous && expectedParty !== null)
      check(
        partyEditToken(table, previous) === expectedParty,
        (table === "customers" ? "客户" : "供货商") + "资料已被其他设备修改，请关闭后重新打开；当前输入未保存。",
      );
    if (table === "suppliers" && previous && name !== previous.name)
      check(!supplierOpenDocumentReferences(x, previous.name), "这个供货商有待入库单或订货草稿，请先处理单据再改名。");
    const previousPhone = previous?.phone ?? "";
    const values = {
      name,
      contact: String(info.contact || "")
        .trim()
        .slice(0, 120),
      phone: checkedNewMobilePhone(info.phone, previousPhone),
      notes: String(info.notes || "")
        .trim()
        .slice(0, 300),
    };
    return (
      table === "customers"
        ? Object.assign(
            values,
            deliveryInfo(info, previousPhone),
            Object.fromEntries(
              customerRegionKeys
                .filter((k) => Object.hasOwn(info, k))
                .map((k) => [
                  k,
                  String(info[k] || "")
                    .trim()
                    .slice(0, 40),
                ]),
            ),
            Object.fromEntries(
              customerWechatKeys
                .filter((k) => Object.hasOwn(info, k))
                .map((k) => [
                  k,
                  String(info[k] || "")
                    .trim()
                    .slice(0, 64),
                ]),
            ),
          )
        : (values.address = String(info.address || "")
            .trim()
            .slice(0, 500)),
      id ? (Object.assign(get(x, table, id), values), id) : add(x, table, values).id
    );
  });
}

function supplierPurchaseParty(data, value, id) {
  if (id != null) {
    const row = data.suppliers.find((row) => row.id === id);
    check(row, "原供货商已不存在，请先核对订货单；未入库。");
    check(!row.inactive_at, "该供货商已停用，请先在供货商管理恢复使用。");
    return row;
  }
  const name = word(value),
    matches = data.suppliers.filter((row) => row.name === name);
  check(matches.length <= 1, "有多个同名供货商，请先核对供货商档案；未保存单据。");
  const s = matches[0];
  check(!s?.inactive_at, "该供货商已停用，请先在供货商管理恢复使用。");
  return s || null;
}

function supplierOpenDocumentReferences(data, name) {
  const shop = data.shops[0],
    same = (value) => String(value ?? "").trim() === name;
  return (
    (shop?.purchase_drafts || []).some((row) => !row.supplier_id && same(row.supplier)) ||
    (shop?.supplier_order_work_drafts || []).some((row) => same(row.fields?.party))
  );
}

function supplierReferences(data) {
  return new Set(data.purchases.map((row) => row.supplier_id));
}

function supplierStateChange(data, id, action) {
  return atomic(data, (x) => {
    const supplier = get(x, "suppliers", id);
    if (action === "restore") {
      delete supplier.inactive_at;
      return id;
    }
    if (action === "delete") {
      check(!supplierReferences(x).has(id), "这个供货商有历史采购单，不能删除。");
      check(
        !supplierOpenDocumentReferences(x, supplier.name) &&
          !(x.shops[0]?.purchase_drafts || []).some((row) => row.supplier_id === id),
        "这个供货商有待入库单或订货草稿，不能删除。",
      );
      x.suppliers = x.suppliers.filter((row) => row.id !== id);
      return id;
    }
    check(action === "disable", "未知操作。");
    supplier.inactive_at = supplier.inactive_at || stamp();
    return id;
  });
}

function customerStateChange(data, id, action) {
  return atomic(data, (x) => {
    const customer = get(x, "customers", id);
    if (action === "restore") {
      delete customer.inactive_at;
      return id;
    }
    const previous = x.sales.filter((s) => s.customer_id === id);
    if (action === "delete") {
      check(!previous.length, "这个客户有历史销售单，不能删除。");
      x.customers = x.customers.filter((c) => c.id !== id);
      return id;
    }
    check(action === "disable", "未知操作。");
    check(!previous.some((s) => s.status === "待发货"), "这个客户还有未发货订单，请先发货或取消该订单，再停用客户。");
    customer.inactive_at = customer.inactive_at || stamp();
    return id;
  });
}

// domain/purchasing
// 能整单作废就返回空串，否则返回原因。只有没卖、没锁定、没付款的进货单可以作废。
function purchaseVoidBlock(data, id) {
  const p = get(data, "purchases", id);
  if (p.voided_at) return "这张进货单已经作废。";
  if (p.opening && openingLocked(data)) return "期初账已经锁定。要改的话，请先到“管理 → 期初账”解锁。";
  if (data.payments.some((x) => x.purchase_id === id && !x.voided_at))
    return "这张进货单有付款记录，不能作废。如果是记错的付款，请先到“付款记录”撤销。";
  const lotIds = new Set(data.purchase_lines.filter((l) => l.purchase_id === id).map((l) => l.id)),
    cancelled = new Set(data.sales.filter((s) => s.status === "已取消").map((s) => s.id));
  if (data.sale_lines.some((l) => lotIds.has(l.lot_id) && !cancelled.has(l.sale_id)))
    return "这批货已经开过销售单，不能整单作废。";
  return "";
}

function voidPurchase(data, id, reason) {
  return atomic(data, (x) => {
    const why = String(reason ?? "").trim(),
      blocked = purchaseVoidBlock(x, id);
    check(!blocked, blocked);
    check(why && why.length <= 120, "请填写作废原因");
    for (const l of x.purchase_lines.filter((row) => row.purchase_id === id)) {
      const left = lotBalance(x, l.id); // 已登记的盘亏不再扣第二次
      check(Number.isSafeInteger(left) && left >= 0, "原批次库存异常，不能作废");
      if (left)
        add(x, "inventory_movements", {
          lot_id: l.id,
          variant_id: l.variant_id,
          qty_delta: -left,
          unit_cost: l.unit_cost,
          condition: "正品",
          adjustment_reason: "进货单作废：" + why,
          purchase_void: true,
        });
    }
    const p = get(x, "purchases", id);
    p.voided_at = stamp();
    p.void_reason = why;
    return id;
  });
}

function purchase(d2, { supplier, supplierId, lines, memo = "", paid = 0, presets = [] }, excludedPendingId = null) {
  return atomic(d2, (x) => {
    check(lines.length > 0, "请添加进货明细");
    const supplierName = word(supplier),
      selected = supplierPurchaseParty(x, supplierName, supplierId);
    purchaseSupplierGuard(x, lines, selected?.id, supplierName, excludedPendingId);
    rememberBoxPresets(x, presets);
    const p = selected || party(x, "suppliers", supplierName),
      head2 = addOrder(x, "purchases", "JH", { supplier_id: p.id, notes: String(memo).slice(0, 300) });
    let total = 0;
    for (const r of lines) {
      const v = variant(x, r),
        q = qty(r.qty),
        cost = amount(r.cost),
        l = add(x, "purchase_lines", {
          purchase_id: head2.id,
          variant_id: v.id,
          qty: q,
          unit_cost: cost,
          ...(r.box_no ? { box_no: r.box_no, box_title: r.box_title } : {}),
        });
      ((total += q * Math.round(cost * 100)),
        check(Number.isSafeInteger(total), "金额超出范围。"),
        add(x, "inventory_movements", {
          lot_id: l.id,
          variant_id: v.id,
          purchase_line_id: l.id,
          qty_delta: q,
          unit_cost: cost,
          condition: "正品",
        }));
    }
    return (
      (paid = amount(paid)),
      check(Number.isSafeInteger(Math.round(paid * 100)) && Math.round(paid * 100) <= total, "付款不能超过采购金额"),
      paid && add(x, "payments", { purchase_id: head2.id, amount: paid, direction: "支出" }),
      captureOriginalReceipt(x, "purchase", head2.id),
      head2.id
    );
  });
}

// domain/returns
function returnState(r) {
  return r.status === "已拒绝" && r.withdrawn_at ? "已撤回" : r.status;
}

function returned(data, shipmentLineId, excludeId) {
  return data.return_lines
    .filter(
      (l) =>
        l.shipment_line_id === shipmentLineId &&
        l.return_id !== excludeId &&
        get(data, "returns", l.return_id).status !== "已拒绝",
    )
    .reduce((n, l) => n + l.qty, 0);
}

// 退货差额：鞋退回来了，但商量好有一部分钱不退（或客户仍要付）。记在退货单的 differences 里。
// planned：登记退货时就谈好的，计划退款已经扣掉；否则是收到鞋以后才谈的，从还没退的钱里扣。
function returnDifferences(r) {
  return (r.differences || []).filter((x) => !x.voided_at);
}

function returnDifferenceCents(r, laterOnly = false) {
  return sumFinanceCents(
    returnDifferences(r).filter((x) => !laterOnly || !x.planned),
    (x) => cents(x.amount),
  );
}

function returnValueCents(data, l) {
  const sl = get(data, "shipment_lines", l.shipment_line_id);
  return l.qty * cents(get(data, "sale_lines", sl.sale_line_id).unit_price);
}

function returnMoneyCents(value, name) {
  const text = String(value ?? "").trim();
  check(/^\d{1,10}(?:\.\d{1,2})?$/.test(text), name + "请填有效金额，最多两位小数");
  return cents(Number(text));
}

// 按原单已收的钱算这次应退多少（分）。客户没付过钱就是 0。
function expectedReturnRefund(data, shipmentLineId, quantity, keptFen = 0, excludeId) {
  const sl = get(data, "shipment_lines", shipmentLineId),
    s = get(data, "sale_lines", sl.sale_line_id),
    order = sumFinanceCents(
      data.sale_lines.filter((l) => l.sale_id === s.sale_id),
      (l) => l.qty * cents(l.unit_price),
    ),
    collected = sumFinanceCents(
      data.payments.filter((p) => p.sale_id === s.sale_id && p.direction === "收入" && !p.voided_at),
      (p) => cents(p.amount),
    );
  let owed = financeAddCents(order, keptFen - quantity * cents(s.unit_price)),
    promised = 0;
  for (const r of data.returns) {
    if (r.sale_id !== s.sale_id || r.id === excludeId || r.status === "已拒绝") continue;
    const lines = data.return_lines.filter((l) => l.return_id === r.id);
    owed = financeAddCents(owed, returnDifferenceCents(r) - sumFinanceCents(lines, (l) => returnValueCents(data, l)));
    promised = financeAddCents(
      promised,
      Math.max(0, sumFinanceCents(lines, (l) => cents(l.refund_amount)) - returnDifferenceCents(r, true)),
    );
  }
  return Math.max(0, financeAddCents(financeAddCents(collected, -promised), -owed));
}

function checkedReturnDraft(data, values, excludeId) {
  const { shipment_line_id, quantity, reason, refund, resale_price } = values;
  const sl = get(data, "shipment_lines", shipment_line_id),
    s = get(data, "sale_lines", sl.sale_line_id),
    q = qty(quantity),
    r = amount(refund),
    price = amount(resale_price),
    note = word(reason);
  check(returned(data, sl.id, excludeId) + q <= sl.qty, "超过可退数量");
  check(cents(r) <= financeAddCents(0, q * cents(s.unit_price)), "退款不能超过原销售金额");
  const collected = sumFinanceCents(
      data.payments.filter((p) => p.sale_id === s.sale_id && p.direction === "收入" && !p.voided_at),
      (p) => cents(p.amount),
    ),
    pendingRefund = sumFinanceCents(
      data.return_lines.filter((l) => {
        const h = get(data, "returns", l.return_id);
        return h.id !== excludeId && h.sale_id === s.sale_id && h.status !== "已拒绝";
      }),
      (l) => cents(l.refund_amount),
    );
  check(
    cents(r) <= Math.max(0, financeAddCents(collected, -pendingRefund)),
    "退款不能超过原单实际已收减已申请退款金额",
  );
  const kept = returnMoneyCents(values.kept || 0, "退货差额"),
    keptReason = String(values.kept_reason ?? "").trim(),
    due = expectedReturnRefund(data, sl.id, q, kept, excludeId);
  check(kept <= q * cents(s.unit_price), "退货差额不能超过这次退货的原售价");
  check(!kept || (keptReason && keptReason.length <= 120), "请填写差额原因");
  check(
    cents(r) >= due,
    "按原单应退 " + formatFinanceCents(due) + "，计划退款少了。商量好少退的部分，请填到“退货差额”并写原因",
  );
  check(!kept || cents(r) === due, "扣掉退货差额后应退 " + formatFinanceCents(due) + "，请核对计划退款");
  return {
    sl,
    s,
    fields: { qty: q, refund_amount: r, resale_price: price },
    note,
    differences: kept ? [{ amount: yuan(kept), reason: keptReason, planned: true }] : [],
  };
}

function requestReturn(data, values) {
  return atomic(data, (x) => {
    const { sl, s, fields, note, differences } = checkedReturnDraft(x, values),
      head = add(x, "returns", {
        sale_id: s.sale_id,
        status: "待收货审核",
        reason: note,
        ...(differences.length ? { differences } : {}),
      });
    add(x, "return_lines", { return_id: head.id, shipment_line_id: sl.id, ...fields });
    return head.id;
  });
}

function pendingReturnDraft(data, id) {
  const r = get(data, "returns", id),
    lines = data.return_lines.filter((l) => l.return_id === id),
    lineIds = new Set(lines.map((l) => l.id));
  check(
    r.status === "待收货审核" &&
      !r.approved_at &&
      !r.withdrawn_at &&
      !data.payments.some((p) => p.return_id === id) &&
      !data.inventory_movements.some((m) => lineIds.has(m.return_line_id) || lineIds.has(m.lot_id)),
    "已收货、退款或结束的退货不能修改",
  );
  return { r, lines };
}

function returnDraftToken(r, l) {
  return JSON.stringify([
    r.reason,
    l.id,
    l.shipment_line_id,
    l.qty,
    l.refund_amount,
    l.resale_price,
    returnDifferences(r),
  ]);
}

function editPendingReturn(data, id, values, expected) {
  return atomic(data, (x) => {
    const { r, lines } = pendingReturnDraft(x, id);
    check(lines.length === 1, "这张退货单包含多条明细，不能在此修改");
    const l = lines[0];
    check(expected === returnDraftToken(r, l), "退货单已变更，请关闭后重新打开");
    check(values.shipment_line_id === l.shipment_line_id, "修改退货不能更换原发货明细");
    const { s, fields, note, differences } = checkedReturnDraft(x, values, id);
    check(s.sale_id === r.sale_id, "原发货与销售单不一致");
    Object.assign(l, fields);
    r.reason = note;
    if (differences.length) r.differences = differences;
    else delete r.differences;
    return id;
  });
}

function withdrawPendingReturn(data, id) {
  return atomic(data, (x) => {
    const { r } = pendingReturnDraft(x, id);
    // The legacy inactive code keeps all older readers from reserving rejected/withdrawn lines.
    r.status = "已拒绝";
    r.withdrawn_at = stamp();
    return id;
  });
}

// 登记退货以后、收到鞋以前客户又付了款：当时算的应退会偏少，收到鞋时按多付的补上。
// 只补这段时间新收的钱；店主自己填少的，不去改。
function addLateRefund(data, r) {
  const later = sumFinanceCents(
      data.payments.filter(
        (p) => p.sale_id === r.sale_id && p.direction === "收入" && !p.voided_at && p.created_at >= r.created_at,
      ),
      (p) => cents(p.amount),
    ),
    order = later && financeBook(data).orders.find((o) => o.kind === "sale" && o.id === r.sale_id),
    due = data.returns
      .filter((x) => x.sale_id === r.sale_id && x.status === "已收货")
      .reduce((n, x) => financeAddCents(n, returnRefundCents(data, x.id).due), 0),
    short = later ? Math.min(later, -order.balance - due) : 0;
  if (short <= 0) return;
  const line = data.return_lines.filter((l) => l.return_id === r.id).at(-1);
  line.refund_amount = yuan(financeAddCents(cents(line.refund_amount), short));
}

function decide(d2, id, approve) {
  return atomic(d2, (x) => {
    const r = get(x, "returns", id);
    if ((check(r.status === "待收货审核", "此退货已处理"), !approve)) return ((r.status = "已拒绝"), id);
    for (const l of x.return_lines.filter((l2) => l2.return_id === id)) {
      const sl = get(x, "shipment_lines", l.shipment_line_id),
        s = get(x, "sale_lines", sl.sale_line_id);
      add(x, "inventory_movements", {
        lot_id: l.id,
        variant_id: s.variant_id,
        return_line_id: l.id,
        qty_delta: l.qty,
        condition: "折价",
        unit_cost: s.unit_cost,
        resale_price: l.resale_price,
      });
    }
    for (const x of returnDifferences(r)) x.at = stamp(); // 收到鞋那天起才算数
    r.status = "已收货";
    r.approved_at = stamp();
    addLateRefund(x, r);
    captureOriginalReceipt(x, "return", id);
    return id;
  });
}

function returnRefundCents(data, id) {
  const request = sumFinanceCents(
    data.return_lines.filter((l) => l.return_id === id),
    (l) => cents(l.refund_amount || 0),
  );
  const paid = sumFinanceCents(
    data.payments.filter((p) => p.return_id === id && p.direction === "支出" && !p.voided_at),
    (p) => cents(p.amount || 0),
  );
  const later = returnDifferenceCents(get(data, "returns", id), true); // 收货后才谈好不退的
  return { request, paid, due: Math.max(0, financeAddCents(financeAddCents(request, -paid), -later)) };
}

function returnRefundInfo(data, id) {
  const r = get(data, "returns", id),
    { request, paid, due } = returnRefundCents(data, id),
    status =
      r.status === "已拒绝"
        ? returnState(r)
        : request === 0
          ? "无需退款"
          : r.status !== "已收货"
            ? "收货后再退款"
            : due === 0
              ? paid > 0
                ? "已登记退款"
                : "无需退款"
              : paid > 0
                ? "已退一部分"
                : "待退款";
  return {
    request: yuan(request),
    paid: yuan(paid),
    due: yuan(due),
    kept: yuan(returnDifferenceCents(r)),
    status,
    canRecord: r.status === "已收货" && due > 0,
  };
}

function unconfirmedRefund(data, saleId) {
  return readFinanceBalances(data, financeBook(data), returnRefundInfo).unconfirmed.some((x) => x.saleId === saleId);
}

// 已经收到鞋，才商量好有一部分不退。客户没付钱的，就是他还要付这么多。
function addReturnDifference(data, id, value, reason) {
  return atomic(data, (x) => {
    const r = get(x, "returns", id),
      fen = returnMoneyCents(value, "退货差额"),
      note = String(reason ?? "").trim(),
      { due } = returnRefundCents(x, id),
      full = sumFinanceCents(
        x.return_lines.filter((l) => l.return_id === id),
        (l) => returnValueCents(x, l),
      );
    check(r.status === "已收货", "请先确认收到鞋，再登记退货差额");
    check(fen > 0, "退货差额必须大于零");
    check(note && note.length <= 120, "请填写差额原因");
    check(!due || fen <= due, "退货差额不能超过尚未退的 " + formatFinanceCents(due));
    check(fen <= full - returnDifferenceCents(r), "退货差额不能超过这次退货的原售价");
    const doubtful = unconfirmedRefund(x, r.sale_id);
    r.differences = [...(r.differences || []), { amount: yuan(fen), reason: note, at: stamp() }];
    check(doubtful || !unconfirmedRefund(x, r.sale_id), "同一张销售单还有退款没处理完，请先处理那笔退款");
    return id;
  });
}

function voidReturnDifference(data, id, reason) {
  return atomic(data, (x) => {
    const last = returnDifferences(get(x, "returns", id))
        .filter((v) => !v.planned)
        .at(-1),
      note = String(reason ?? "").trim();
    check(last, "没有可以撤销的退货差额");
    check(note && note.length <= 120, "请填写撤销原因");
    last.voided_at = stamp();
    last.void_reason = note;
    return id;
  });
}

function recordReturnRefund(data, id, value, method, notes = "") {
  return atomic(data, (x) => {
    const r = get(x, "returns", id),
      refund = returnRefundCents(x, id),
      refundAmount = amount(value),
      refundFen = cents(refundAmount);
    (check(r.status === "已收货" && refund.due > 0, "此退货未收货、无需退款或已退完"),
      check(refundFen > 0 && refundFen <= refund.due, "退款必须大于零且不能超过尚未退的金额"));
    const returnedIds = new Set(x.returns.filter((y) => y.sale_id === r.sale_id).map((y) => y.id)),
      net = sumFinanceCents(
        x.payments.filter((p) => !p.voided_at),
        (p) =>
          p.sale_id === r.sale_id && p.direction === "收入"
            ? cents(p.amount)
            : returnedIds.has(p.return_id) && p.direction === "支出"
              ? -cents(p.amount)
              : 0,
      );
    return (
      check(refundFen <= net, "实退不能超过这张销售单尚未退回的实收金额"),
      add(x, "payments", {
        return_id: id,
        amount: refundAmount,
        direction: "支出",
        method: word(method),
        notes: String(notes).slice(0, 150),
      }).id
    );
  });
}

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

// domain/sale-edit
function pendingSaleReopenLots(data, id) {
  const own = new Map();
  for (const row of data.sale_lines) if (row.sale_id === id) own.set(row.lot_id, (own.get(row.lot_id) || 0) + row.qty);
  const result = new Map();
  for (const row of lots(data))
    if (!result.has(row.lot_id))
      result.set(row.lot_id, { ...row, available: row.available + (own.get(row.lot_id) || 0) });
  return result;
}

function pendingSaleReopenChoiceKey(line, source) {
  return JSON.stringify([line.variant_id, line.condition, source(line.lot_id) || ""]);
}

function pendingSaleReopenChoices(data, id, source = lotSupplierLookup(data)) {
  const groups = new Map();
  for (const lot of pendingSaleReopenLots(data, id).values()) {
    if (!["正品", "折价"].includes(lot.condition)) continue;
    const key = pendingSaleReopenChoiceKey(lot, source),
      group = groups.get(key) || {
        id: key,
        variant_id: lot.variant_id,
        condition: lot.condition,
        supplier_id: source(lot.lot_id) || "",
        available: 0,
        lots: [],
      };
    group.available += Math.max(0, lot.available);
    group.lots.push(lot);
    groups.set(key, group);
  }
  return groups;
}

function reopenPendingSale(data, id, { customer_id, delivery, deliveryMethod, memo, pickingNote, lines, expected }) {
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
    );
    check(Array.isArray(lines) && lines.length > 0, "请保留至少一双；整单不要了请取消订单。");
    const source = lotSupplierLookup(x),
      choices = pendingSaleReopenChoices(x, id, source),
      oldById = new Map(oldLines.map((l) => [l.id, l])),
      seen = new Set(),
      keys = new Map(),
      requested = new Map(),
      drafts = [],
      prepared = [];
    let pairs = 0,
      total = 0,
      totalCost = 0;
    for (const row of lines) {
      const previous = row.id ? oldById.get(row.id) : null;
      check(!row.id || (previous && !seen.has(row.id)), "原开单明细已变化，请重新打开。");
      if (row.id) seen.add(row.id);
      check(String(row.qty ?? "").trim() !== "" && String(row.price ?? "").trim() !== "", "请填写双数和每双售价。");
      const q = Number(row.qty),
        price = amount(row.price);
      check(Number.isSafeInteger(q) && q >= 0 && q <= 1e6, "双数须为非负整数。");
      if (!q) continue;
      const group = choices.get(row.selection),
        unchanged = previous && row.selection === pendingSaleReopenChoiceKey(previous, source);
      check(group, "请选择有效的商品及供货商。");
      // 历史拆批明细可继续保持原来几行；新增或换品时禁止重复选同一规格。
      if (keys.has(row.selection)) check(unchanged && keys.get(row.selection), "这组商品已录入，请修改原行双数。");
      keys.set(row.selection, Boolean(unchanged));
      total += q * Math.round(price * 100);
      pairs += q;
      check(Number.isSafeInteger(total) && Number.isSafeInteger(pairs), "销售金额或双数超出安全范围。");
      drafts.push({ previous, group, unchanged, q, left: q, price, parts: [] });
    }
    const take = (draft, lot, max) => {
      const used = requested.get(lot.lot_id) || 0,
        available = Math.max(0, lot.available - used);
      check(
        Number.isSafeInteger(available) &&
          Number.isFinite(lot.unit_cost) &&
          lot.unit_cost >= 0 &&
          money(lot.unit_cost) === lot.unit_cost,
        "原批次成本或库存无效。",
      );
      const n = Math.min(max, draft.left, available);
      if (!n) return;
      requested.set(lot.lot_id, used + n);
      draft.left -= n;
      totalCost += n * Math.round(lot.unit_cost * 100);
      check(Number.isSafeInteger(totalCost), "销售金额或双数超出安全范围。");
      const prior = draft.parts.find((p) => p.lot_id === lot.lot_id);
      if (prior) prior.qty += n;
      else
        draft.parts.push({
          sale_id: id,
          variant_id: lot.variant_id,
          lot_id: lot.lot_id,
          qty: n,
          unit_price: draft.price,
          unit_cost: lot.unit_cost,
          condition: lot.condition,
        });
    };
    // 已有未修改的规格先保留自己的原批次，再以正常销售的库存批次顺序分配新增双数。
    for (const draft of drafts)
      if (draft.unchanged) {
        const lot = draft.group.lots.find((l) => l.lot_id === draft.previous.lot_id);
        if (lot) take(draft, lot, draft.previous.qty);
      }
    for (const draft of drafts) {
      for (const lot of draft.group.lots) {
        if (!draft.left) break;
        take(draft, lot, draft.left);
      }
      check(!draft.left, "商品库存不足，请减少双数。");
      for (const [index, fields] of draft.parts.entries())
        prepared.push({ previous: index === 0 ? draft.previous : null, fields });
    }
    check(pairs > 0, "请保留至少一双；整单不要了请取消订单。");
    check(total >= pendingSaleNetPaid(x, id), "修改后的金额不能少于实际已收款；不会自动退款。");
    const deliveryFields = deliveryInfo(
      delivery,
      // 沿用原单或客户档案里的旧号码，不按新手机号格式拦
      customer_id !== order.customer_id && String(delivery?.phone || "").trim() === String(customer.phone || "").trim()
        ? customer.phone
        : order.phone,
    );
    const edits = Array.isArray(order.edit_history) ? order.edit_history : [];
    edits.push({
      edited_at: stamp(),
      ...(order.receipt_snapshot ? { previous_receipt: appCloneData(order.receipt_snapshot) } : {}),
      customer_id: order.customer_id,
      delivery: {
        recipient: order.recipient || "",
        phone: order.phone || "",
        delivery_address: order.delivery_address || "",
        ...(isPickup(order) ? { delivery_method: PICKUP } : {}),
      },
      notes: order.notes || "",
      picking_note: order.picking_note || "",
      lines: oldLines.map(({ id, qty, unit_price, unit_cost, variant_id, lot_id, condition }) => ({
        id,
        qty,
        unit_price,
        unit_cost,
        variant_id,
        lot_id,
        condition,
      })),
    });
    order.edit_history = edits;
    Object.assign(order, { customer_id, ...deliveryFields, notes: String(memo ?? order.notes ?? "").slice(0, 300) });
    if (deliveryMethod !== undefined) {
      check(deliveryMethod !== PICKUP || !order.logistics, "这张单已登记物流，不能改成自提");
      delete order.delivery_method;
      Object.assign(order, deliveryMethodField(deliveryMethod));
    }
    if (isPickup(order)) order.delivery_address = "";
    // 已登记物流的，收货人和电话跟着原单改
    if (order.logistics)
      for (const key of ["recipient", "phone"]) {
        if (order[key]) order.logistics[key] = order[key];
        else delete order.logistics[key];
      }
    if (pickingNote !== undefined) {
      delete order.picking_note;
      Object.assign(order, pickingNoteField(pickingNote));
    }
    x.sale_lines = x.sale_lines.filter((l) => l.sale_id !== id);
    for (const row of prepared) {
      if (row.previous) x.sale_lines.push({ ...row.previous, ...row.fields });
      else add(x, "sale_lines", row.fields);
    }
    // 原ID、号码、日期、实际收退款、附件不改；原票及旧明细保留在审计记录。
    captureOriginalReceipt(x, "sale", id, { reissue: true });
    return id;
  });
}

// domain/shipping
// at：实际发货时间，库房发货时用库房点击的时间
function ship(d2, id, at = stamp()) {
  return atomic(d2, (x) => {
    const s = get(x, "sales", id);
    (check(s.status === "待发货", "此单已发货或取消"),
      check(s.warehouse_notified_at && deliveryPlace(s), "必须先通知库房并确认收货地址"));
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
// 店主在「库房账号」里打开后，库房才看得到供货商名称。整个账套共用，默认关。
function warehouseSeesSupplier(data) {
  return data.shops[0]?.warehouse_sees_supplier === true;
}

function setWarehouseSeesSupplier(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].warehouse_sees_supplier = true;
    else delete x.shops[0].warehouse_sees_supplier;
  });
}

// 每个规格还有哪些入库批次、在哪一箱。只给还有货或已锁定的批次，不含进价。
function warehouseLots(data, supplierOf, supplierNames) {
  const purchases = new Map(data.purchases.map((p) => [p.id, p])),
    purchaseLines = new Map(data.purchase_lines.map((l) => [l.id, l])),
    waiting = new Set(data.sales.filter((s) => s.status === "待发货").map((s) => s.id)),
    lots = new Map(),
    row = (id, variant) => {
      if (!lots.has(id)) lots.set(id, { variant, physical: 0, reserved: 0, discounted: 0 });
      return lots.get(id);
    };
  for (const m of data.inventory_movements) {
    const lot = row(m.lot_id, m.variant_id);
    lot.physical += m.qty_delta;
    if (m.condition === "折价") lot.discounted += m.qty_delta;
  }
  for (const l of data.sale_lines)
    if (waiting.has(l.sale_id)) {
      const lot = row(l.lot_id, l.variant_id);
      lot.reserved += l.qty;
      if (l.condition === "折价") lot.discounted -= l.qty;
    }
  const byVariant = new Map();
  for (const [id, lot] of lots) {
    if (!lot.physical && !lot.reserved) continue;
    const line = purchaseLines.get(id),
      purchase = purchases.get(line?.purchase_id),
      supplier = supplierNames ? supplierOf(id) : "",
      day = purchase ? beijingDateKey(purchase.created_at) : "";
    if (!byVariant.has(lot.variant)) byVariant.set(lot.variant, []);
    byVariant.get(lot.variant).push({
      ...(purchase ? { purchase_no: orderNumber(purchase) } : { returned: true }), // 不是进货来的，就是客户退回的
      ...(day ? { date: day } : {}),
      ...(line?.box_no ? { box_no: String(line.box_no) } : {}),
      physical: lot.physical,
      reserved: lot.reserved,
      available: lot.physical - lot.reserved,
      discounted: lot.discounted,
      ...(supplier ? { supplier_id: supplier, supplier_name: supplierNames.get(supplier) || "" } : {}),
    });
  }
  return byVariant;
}

// 给库房看的资料：要发的单、各尺码双数、入库批次和箱号。
// 不含价格、客户名和普通备注；供货商要店主允许才给。
// 已发货的只带最近 500 单，加上还没入账的 waiting；更早的服务器上已经有了，不用重复传。
function buildWarehouseView(data, now = Date.now(), waiting = []) {
  const products = new Map(data.products.map((p) => [p.id, p])),
    variants = new Map(data.variants.map((v) => [v.id, v])),
    shipments = new Map(data.shipments.map((s) => [s.sale_id, s])),
    lines = new Map(),
    since = now - 60 * 86400000,
    supplierNames = warehouseSeesSupplier(data) ? new Map(data.suppliers.map((x) => [x.id, x.name])) : null,
    supplierOf = supplierNames ? lotSupplierLookup(data) : null;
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
          supplier = supplierOf?.(l.lot_id) || "",
          key = JSON.stringify([model, v.color, v.size, supplier]),
          old = items.get(key);
        if (old) old.qty += l.qty;
        else
          items.set(key, {
            model,
            color: String(v.color),
            size: String(v.size),
            qty: l.qty,
            ...(supplier ? { supplier_id: supplier, supplier_name: supplierNames.get(supplier) || "" } : {}),
          });
      }
      return {
        id: s.id,
        number: orderNumber(s),
        status: s.status === "已发货" ? "shipped" : "pending",
        ordered_at: s.created_at,
        recipient: s.recipient || "",
        phone: s.phone || "",
        address: deliveryPlace(s),
        ...(s.picking_note ? { picking_note: s.picking_note } : {}),
        items: [...items.values()],
        ...(s.status === "已发货" ? { shipment: orderNumber(shipment), shipped_at: shipment.shipped_at } : {}),
      };
    });
  const lotsOf = warehouseLots(data, supplierOf, supplierNames);
  const stock = inventory(data).map((v) => {
    const p = products.get(v.product_id),
      lots = lotsOf.get(v.id) || [],
      bySupplier = new Map();
    for (const lot of supplierNames ? lots : []) {
      const id = lot.supplier_id || "unknown",
        old = bySupplier.get(id) || {
          id,
          name: lot.supplier_name || "未记录",
          physical: 0,
          reserved: 0,
          available: 0,
          discounted: 0,
        };
      for (const k of ["physical", "reserved", "available", "discounted"]) old[k] += lot[k];
      bySupplier.set(id, old);
    }
    return {
      model: p.sku,
      product_name: p.name || "",
      category: p.category || "",
      color: String(v.color),
      size: String(v.size),
      physical: v.physical,
      reserved: v.reserved,
      discounted: v.discounted,
      lots: lots.map(({ discounted, ...lot }) => lot),
      ...(supplierNames ? { by_supplier: [...bySupplier.values()] } : {}),
    };
  });
  return { orders, stock };
}
