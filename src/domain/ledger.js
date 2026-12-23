"use strict";

function check(x, m) {
  if (!x) throw Error(m);
}

function qty(n) {
  return ((n = Number(n)), check(Number.isSafeInteger(n) && n > 0 && n <= 1e6, "数量必须为正整数"), n);
}

function amount(n) {
  return ((n = Number(n)), check(Number.isFinite(n) && n >= 0 && n <= 1e9, "金额不正确"), money(n));
}

function word(v) {
  return ((v = String(v != null ? v : "").trim()), check(v && v.length <= 120, "请填写名称或编号（最多120字）"), v);
}

function add(d2, t, v) {
  const x = { id: uid(), shop_id: SHOP, created_at: stamp(), ...v };
  return (d2[t].push(x), x);
}

function get(d2, t, id) {
  const v = d2[t].find((x) => x.id === id);
  return (check(v, "关联记录不存在"), v);
}

function atomic(d2, work) {
  const copy = appCloneData(d2),
    result = work(copy);
  for (const t of TABLES) d2[t] = copy[t];
  return result;
}

function empty() {
  return Object.fromEntries(TABLES.map((t) => [t, []]));
}

function party(d2, t, name) {
  return ((name = word(name)), d2[t].find((x) => x.name === name) || add(d2, t, { name, contact: "", notes: "" }));
}

function variant(d2, r) {
  let p = d2.products.find((x) => x.sku === word(r.sku));
  if (
    (p || (p = add(d2, "products", { sku: word(r.sku), name: word(r.name) })),
    r.category &&
      (check(shoeCategories.includes(r.category), "请选择女鞋或男鞋"),
      check(!shoeCategories.includes(p.category) || p.category === r.category, "同款已有分类，请到库存详情修改"),
      (p.category = r.category)),
    r.brand)
  ) {
    const brand = word(r.brand);
    (check(brand.length <= 40, "品牌最多 40 字"),
      check(!p.brand || p.brand.toLowerCase() === brand.toLowerCase(), "同款已有品牌，请到库存详情修改"),
      (p.brand = p.brand || brand));
  }
  const color = word(r.color),
    size = word(r.size);
  return (
    d2.variants.find((x) => x.product_id === p.id && x.color === color && x.size === size) ||
    add(d2, "variants", { product_id: p.id, color, size })
  );
}

function label(d2, v) {
  const p = get(d2, "products", v.product_id);
  return p.sku + " · " + p.name + " · " + v.color + " / " + v.size;
}
