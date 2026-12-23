"use strict";

// 物流登记：记在销售单上，跟账本一起加密保存。运费只登记，不进欠款和毛利。
const LOGISTICS_TEXT = [
  ["carrier", "物流公司", 80],
  ["goods_no", "货号", 80],
  ["recipient", "收货人", 120],
  ["phone", "联系电话", 40],
  ["from", "发站", 80],
  ["to", "到站", 80],
  ["goods", "货物", 80],
  ["tracking_no", "物流单号", 80],
  ["note", "备注", 300],
];
const LOGISTICS_PHOTOS = 3;

function canRegisterLogistics(sale) {
  return !!sale && !sale.opening && sale.status !== "已取消";
}

// 新登记时先带出能知道的：收货人电话取自销售单，公司、发站沿用上一次，到站沿用这位客户上一次
function logisticsDefaults(data, saleId) {
  const sale = get(data, "sales", saleId),
    past = data.sales
      .filter((s) => s.logistics)
      .sort((a, b) => String(b.logistics.saved_at).localeCompare(String(a.logistics.saved_at)));
  return {
    recipient: sale.recipient || "",
    phone: sale.phone || "",
    carrier: past[0]?.logistics.carrier || "",
    from: past[0]?.logistics.from || "",
    to: past.find((s) => s.customer_id === sale.customer_id)?.logistics.to || "",
    goods: "鞋",
  };
}

// photos：新加的照片；removed：要去掉的旧照片编号；expected：打开时看到的内容，防止盖掉别的设备刚改的
function saveLogistics(data, saleId, input, { photos = [], removed = [], expected = null } = {}) {
  return atomic(data, (x) => {
    const sale = x.sales.find((s) => s.id === saleId);
    check(sale, "请选择关联销售单");
    check(canRegisterLogistics(sale), "已取消的订单不能登记物流");
    check(
      JSON.stringify(sale.logistics || null) === JSON.stringify(expected),
      "另一台设备已修改这张单的物流，请重新打开",
    );
    const row = {};
    for (const [key, name, max] of LOGISTICS_TEXT) {
      const value = String(input[key] ?? "").trim();
      check(value.length <= max, name + "最多 " + max + " 个字");
      if (value) row[key] = value;
    }
    check(isCashDate(input.date) && input.date <= fdate(new Date()), "请选择今天或更早的登记日期");
    row.date = input.date;
    const pieces = String(input.pieces ?? "").trim();
    if (pieces) {
      check(/^\d{1,5}$/.test(pieces) && Number(pieces) > 0, "件数须为大于 0 的整数");
      row.pieces = Number(pieces);
    }
    for (const [key, name] of [
      ["prepaid", "寄付"],
      ["collect", "到付"],
    ]) {
      const money = String(input[key] ?? "").trim();
      if (!money) continue;
      check(/^\d{1,7}(?:\.\d{1,2})?$/.test(money), name + "金额须为 0 或以上，最多两位小数");
      row[key + "_fen"] = cents(Number(money));
    }
    const mine = (a) => a.business_type === "logistics" && a.business_id === saleId;
    x.attachments = x.attachments.filter((a) => !(mine(a) && removed.includes(a.id)));
    check(
      x.attachments.filter(mine).length + photos.length <= LOGISTICS_PHOTOS,
      "照片最多 " + LOGISTICS_PHOTOS + " 张",
    );
    for (const photo of photos)
      add(x, "attachments", { business_type: "logistics", business_id: saleId, storage_path: "local-preview", photo });
    check(
      row.carrier || row.goods_no || row.tracking_no || x.attachments.some(mine),
      "请至少填写物流公司、货号、物流单号，或添加照片",
    );
    row.saved_at = stamp();
    sale.logistics = row;
    return saleId;
  });
}
