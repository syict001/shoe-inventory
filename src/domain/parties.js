"use strict";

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
