"use strict";

const backupValidation = (() => {
  const tables = Object.freeze([
    "shops",
    "shop_members",
    "products",
    "variants",
    "suppliers",
    "customers",
    "purchases",
    "purchase_lines",
    "sales",
    "sale_lines",
    "shipments",
    "shipment_lines",
    "returns",
    "return_lines",
    "inventory_movements",
    "payments",
    "attachments",
    "notification_settings",
    "notification_outbox",
  ]);
  const validId = (x) => typeof x === "string" && x.length > 0 && x.length <= 256;
  const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const require = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const nonempty = (x) => x !== null && x !== undefined && x !== "";
  const safeSum = (a, b) => {
    const result = a + b;
    require(Number.isSafeInteger(result), "数量或金额超过可核对范围");
    return result;
  };
  const positive = (n) => Number.isSafeInteger(n) && n > 0;
  const jpegPrefix = "data:image/jpeg;base64,";

  function bytesTo64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(text);
  }
  function bytesFrom64(text, limit) {
    require(typeof text === "string" &&
      text.length <= Math.ceil(limit / 3) * 4 &&
      text.length % 4 === 0 &&
      /^[A-Za-z0-9+/]*={0,2}$/.test(text), "备份编码不正确");
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    require(bytes.length <= limit, "备份文件过大");
    return bytes;
  }
  function jpegBytes(encoded) {
    const b = bytesFrom64(encoded, 5 * 1024 * 1024);
    require(b.length >= 4 &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[2] === 255 &&
      b.at(-2) === 255 &&
      b.at(-1) === 217, "缺少完整 JPEG 附件");
    return b.length;
  }
  function amountInCents(value) {
    require(/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(String(value)), "收付款金额格式有误");
    const [whole, part = ""] = String(value).split(".");
    const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
    require(positive(cents), "收付款金额必须大于零");
    return cents;
  }
  const baseLinks = {
    variants: { product_id: "products" },
    purchases: { supplier_id: "suppliers" },
    purchase_lines: { purchase_id: "purchases", variant_id: "variants" },
    sales: { customer_id: "customers" },
    sale_lines: { sale_id: "sales", variant_id: "variants" },
    shipments: { sale_id: "sales" },
    shipment_lines: { shipment_id: "shipments", sale_line_id: "sale_lines" },
    returns: { sale_id: "sales" },
    return_lines: { return_id: "returns", shipment_line_id: "shipment_lines" },
    inventory_movements: { variant_id: "variants" },
    notification_outbox: { sale_id: "sales" },
  };
  const optionalMovementLinks = {
    purchase_line_id: "purchase_lines",
    shipment_line_id: "shipment_lines",
    return_line_id: "return_lines",
  };
  const paymentLinks = { purchase_id: "purchases", sale_id: "sales", return_id: "returns" };
  const attachmentLinks = { purchase: "purchases", sale: "sales", return: "returns", shipment: "shipments", logistics: "sales" };

  function inspectBackupRecords(data, evidence = [], environment) {
    require(object(data) && tables.every((t) => Array.isArray(data[t])), "账套表不完整");
    require(data.shops.length === 1 &&
      ["demo", "production"].includes(environment) &&
      data.shops[0]?.environment === environment &&
      data.shop_members.length === 0, "账套环境或成员不匹配，不能读取正式或角色账户数据");
    const all = Object.fromEntries(tables.map((t) => [t, new Map()]));
    const shopId = data.shops[0].id;
    for (const t of tables)
      for (const row of data[t]) {
        require(object(row) && validId(row.id) && !all[t].has(row.id), t + " 存在缺失或重复编号");
        if (t !== "shops") require(row.shop_id === shopId, t + " 账套归属不一致");
        all[t].set(row.id, row);
      }
    const linked = (t, id) => {
      require(validId(id) && all[t]?.has(id), "关联记录缺失：" + t);
      return all[t].get(id);
    };
    for (const [t, refs] of Object.entries(baseLinks))
      for (const row of data[t]) for (const [f, target] of Object.entries(refs)) linked(target, row[f]);
    const { stock, reserved } = backupStockIntegrity(data, {
      require,
      positive,
      safeSum,
      linked,
      nonempty,
      validId,
      optionalMovementLinks,
    });
    let receipts = 0,
      purchasePayments = 0,
      refunds = 0,
      voided = 0;
    const collectedBySale = new Map(),
      cancellationBySale = new Map();
    for (const row of data.payments) {
      const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
      require(refs.length === 1, "收付款缺少唯一来源单");
      const f = refs[0],
        order = linked(paymentLinks[f], row[f]);
      const amount = amountInCents(row.amount);
      // Cancellation is the one supported outgoing cash event linked directly to a sale,
      // not a return record. Keep the original receipt and classify the refund separately.
      if (row.cancel_refund === true) {
        require(f === "sale_id" &&
          row.direction === "支出" &&
          order.status === "已取消" &&
          !row.voided_at &&
          !cancellationBySale.has(row.sale_id), "取消退款流水来源、状态或次数不正确");
        cancellationBySale.set(row.sale_id, amount);
        refunds = safeSum(refunds, amount);
        continue;
      }
      require(row.direction === (f === "sale_id" ? "收入" : "支出"), "收付款方向不正确");
      if (row.voided_at) voided++;
      else if (f === "sale_id") {
        receipts = safeSum(receipts, amount);
        collectedBySale.set(row.sale_id, safeSum(collectedBySale.get(row.sale_id) ?? 0, amount));
      } else if (f === "purchase_id") purchasePayments = safeSum(purchasePayments, amount);
      else refunds = safeSum(refunds, amount);
    }
    for (const [saleId, amount] of cancellationBySale)
      require(collectedBySale.get(saleId) === amount, "取消退款与原单实际收款不一致");
    let photoBytes = 0;
    for (const row of data.attachments) {
      const typed = Object.hasOwn(attachmentLinks, row.business_type) && nonempty(row.business_id);
      if (typed) linked(attachmentLinks[row.business_type], row.business_id);
      else {
        const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
        require(refs.length === 1, "附件缺少唯一关联单据");
        linked(paymentLinks[refs[0]], row[refs[0]]);
      }
      if (row.photo_ref !== undefined) {
        require(row.photo_ref === row.id &&
          row.photo === undefined &&
          Number.isSafeInteger(row.photo_size) &&
          row.photo_size > 0, "照片编号不正确");
        photoBytes = safeSum(photoBytes, Math.floor(row.photo_size * 0.75));
        continue;
      }
      require(typeof row.photo === "string" && row.photo.startsWith(jpegPrefix), "仅有附件链接，尚不能完整恢复");
      photoBytes = safeSum(photoBytes, jpegBytes(row.photo.slice(jpegPrefix.length)));
    }
    require(Array.isArray(evidence), "物流附件格式不正确");
    const evidenceIds = new Set();
    for (const row of evidence) {
      require(object(row) && validId(row.id) && !evidenceIds.has(row.id), "物流附件编号无效或重复");
      evidenceIds.add(row.id);
      linked("shipments", row.shipment_id);
      photoBytes = safeSum(photoBytes, jpegBytes(row.jpeg_base64));
    }
    const originalTickets = ["purchases", "sales", "shipments", "returns"].reduce(
      (n, t) => n + data[t].filter((row) => object(row.receipt_snapshot)).length,
      0,
    );
    return {
      records: Object.fromEntries(tables.map((t) => [t, data[t].length])),
      originalTickets,
      stock,
      reserved,
      receipts,
      purchasePayments,
      refunds,
      voided,
      attachmentCount: data.attachments.length + evidence.length,
      photoBytes,
    };
  }

  return { tables, inspectBackupRecords, bytesTo64, bytesFrom64 };
})();
