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

// 按编号查一条记录。单据多了逐条找会很慢，给每个表记住编号的位置；位置对不上就重新找。
const rowPositions = new WeakMap();
function findRow(rows, id) {
  if (rows.length < 50) return rows.find((x) => x.id === id);
  let known = rowPositions.get(rows);
  if (!known || known.size > rows.length) rowPositions.set(rows, (known = { size: 0, at: new Map() }));
  for (; known.size < rows.length; known.size++)
    if (!known.at.has(rows[known.size].id)) known.at.set(rows[known.size].id, known.size);
  const row = rows[known.at.get(id)];
  if (row?.id === id) return row;
  rowPositions.delete(rows);
  return rows.find((x) => x.id === id);
}

function groupRows(rows, key) {
  const groups = new Map();
  for (const r of rows) groups.has(r[key]) ? groups.get(r[key]).push(r) : groups.set(r[key], [r]);
  return (id) => groups.get(id) || [];
}

function get(d2, t, id) {
  const v = findRow(d2[t], id);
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

// 型号不分大小写、全角半角，A1、a1、Ａ１ 是同一款；显示时保留第一次录的写法
function skuKey(v) {
  return word(v).normalize("NFKC").toUpperCase();
}

function productBySku(data, sku) {
  const exact = word(sku),
    key = skuKey(sku);
  return data.products.find((x) => x.sku === exact) || data.products.find((x) => skuKey(x.sku) === key);
}

function shoeSize(raw) {
  const size = normalizedCartonSize(raw);
  check(size !== null && size >= 15 && size <= 55 && Number.isInteger(size * 2), "尺码请填 15 到 55，可以有半码");
  return String(size);
}

function variant(d2, r) {
  let p = productBySku(d2, r.sku);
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
    known = (size) => d2.variants.find((x) => x.product_id === p.id && x.color === color && x.size === size),
    old = known(word(r.size)); // 以前录过的尺码照旧能用
  if (old) return old;
  const size = shoeSize(r.size);
  return known(size) || add(d2, "variants", { product_id: p.id, color, size });
}

function label(d2, v) {
  const p = get(d2, "products", v.product_id);
  return p.sku + " · " + p.name + " · " + v.color + " / " + v.size;
}
