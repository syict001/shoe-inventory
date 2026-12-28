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
const LOGISTICS_FEES = [
  ["prepaid", "寄付"],
  ["collect", "到付"],
];
const LOGISTICS_FEE_MAX = 999999999; // 分

function canRegisterLogistics(sale) {
  return !!sale && !sale.opening && sale.status !== "已取消" && !isPickup(sale);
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

// 保存前统一核对：每一项本身，以及和关联销售单是否对得上。按 data 里最新的原单核对。
// 返回全部问题 { field, text, value }，text 里的 {n} 换成 value；没有问题返回空数组。
// 寄付是发货时付，到付是客户收货时付，一张单只能有一种大于 0；不是起止范围，不比大小。
function logisticsProblems(data, saleId, input, photoCount = 0) {
  const sale = data.sales.find((s) => s.id === saleId),
    problems = [],
    bad = (field, text, value = "") => problems.push({ field, text, value: String(value) }),
    read = (key) => String(input[key] ?? "").trim(),
    same = (value) => String(value ?? "").normalize("NFKC").replace(/\s+/g, "");
  if (!sale) return bad("sale", "请选择关联销售单"), problems;
  if (sale.status === "已取消") return bad("sale", "已取消的订单不能登记物流"), problems;
  if (isPickup(sale)) return bad("sale", "客户自提的单不用登记物流"), problems;
  if (!canRegisterLogistics(sale)) return bad("sale", "期初欠款单不能登记物流"), problems;

  const date = read("date"),
    today = fdate(new Date()),
    opened = fdate(sale.created_at);
  if (!date) bad("date", "请填写登记日期");
  else if (!isCashDate(date)) bad("date", "登记日期不存在，请重新选择");
  else if (date > today) bad("date", "登记日期不能晚于今天（{n}）", today);
  else if (opened && date < opened) bad("date", "登记日期不能早于销售单的开单日（{n}）", opened);

  for (const [key, name, max] of LOGISTICS_TEXT)
    if (read(key).length > max) bad(key, name + "最多 {n} 个字", max);
  if (same(sale.recipient) && same(read("recipient")) !== same(sale.recipient))
    bad("recipient", "收货人须与销售单一致（原单：{n}）", sale.recipient);
  const digits = (value) => same(value).replace(/[()\-–—]/g, "");
  if (digits(sale.phone)) {
    if (digits(read("phone")) !== digits(sale.phone)) bad("phone", "联系电话须与销售单一致（原单：{n}）", sale.phone);
  } else if (read("phone"))
    try {
      checkedPhone(read("phone"));
    } catch {
      bad("phone", "联系电话格式不正确");
    }

  const pieces = read("pieces");
  if (pieces && !(/^\d+$/.test(pieces) && Number(pieces) > 0)) bad("pieces", "件数须为大于 0 的整数");
  else if (Number(pieces) > 99999) bad("pieces", "件数不能超过 {n}", 99999);
  for (const [key, name] of LOGISTICS_FEES) {
    const money = read(key);
    if (!money) continue;
    if (!/^\d+(?:\.\d{1,2})?$/.test(money)) bad(key, name + "金额须为 0 或以上，最多两位小数");
    else if (cents(Number(money)) > LOGISTICS_FEE_MAX) bad(key, name + "金额不能超过 {n} 元", "9999999.99");
  }
  if (
    !problems.some((x) => LOGISTICS_FEES.some(([key]) => key === x.field)) &&
    LOGISTICS_FEES.every(([key]) => Number(read(key)) > 0)
  )
    bad("collect", "寄付和到付只能填一种，请清掉一个");
  if (!read("carrier") && !read("goods_no") && !read("tracking_no") && !photoCount)
    bad("carrier", "请至少填写物流公司、货号、物流单号，或添加照片");
  return problems;
}

// photos：新加的照片；removed：要去掉的旧照片编号；expected：打开时看到的内容，防止盖掉别的设备刚改的
function saveLogistics(data, saleId, input, { photos = [], removed = [], expected = null } = {}) {
  return atomic(data, (x) => {
    const sale = x.sales.find((s) => s.id === saleId);
    const mine = (a) => a.business_type === "logistics" && a.business_id === saleId;
    const [problem] = logisticsProblems(
      x,
      saleId,
      input,
      x.attachments.filter((a) => mine(a) && !removed.includes(a.id)).length + photos.length,
    );
    check(!problem, problem?.text.replace("{n}", () => problem.value));
    check(
      JSON.stringify(sale.logistics || null) === JSON.stringify(expected),
      "另一台设备已修改这张单的物流，请重新打开",
    );
    const row = {};
    for (const [key] of LOGISTICS_TEXT) {
      const value = String(input[key] ?? "").trim();
      if (value) row[key] = value;
    }
    row.date = String(input.date).trim();
    const pieces = String(input.pieces ?? "").trim();
    if (pieces) row.pieces = Number(pieces);
    for (const [key] of LOGISTICS_FEES) {
      const money = String(input[key] ?? "").trim();
      if (money) row[key + "_fen"] = cents(Number(money));
    }
    x.attachments = x.attachments.filter((a) => !(mine(a) && removed.includes(a.id)));
    check(
      x.attachments.filter(mine).length + photos.length <= LOGISTICS_PHOTOS,
      "照片最多 " + LOGISTICS_PHOTOS + " 张",
    );
    for (const photo of photos)
      add(x, "attachments", { business_type: "logistics", business_id: saleId, storage_path: "local-preview", photo });
    row.saved_at = stamp();
    sale.logistics = row;
    return saleId;
  });
}
