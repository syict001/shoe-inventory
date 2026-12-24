"use strict";

function shoeCategoryField(value) {
  return (
    '<label>鞋类<select name="category"><option value="">未标记</option>' +
    shoeCategories
      .map((c) => '<option value="' + c + '"' + (c === value ? " selected" : "") + ">" + c + "</option>")
      .join("") +
    "</select></label>"
  );
}

function typedBrand(data, raw) {
  const name = String(raw || "").trim();
  if (!name) return "";
  check(name.length <= 40, "品牌最多 40 字");
  const same = data.products.find((p) => typeof p.brand == "string" && p.brand.toLowerCase() === name.toLowerCase());
  return same ? same.brand : name;
}

function brandsOf(products) {
  const map = new Map();
  for (const p of products) typeof p.brand == "string" && p.brand.trim() && map.set(p.brand.toLowerCase(), p.brand);
  return [...map.values()].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function brandOptions(brands) {
  return brands.map((b) => '<option value="brand:' + e(b.toLowerCase()) + '">' + e(b) + "</option>").join("");
}

// 店里不分品牌，页面上不显示；以前录过的品牌留在资料里，编辑旧单时不丢
function brandEditField(value = "") {
  const brands = brandsOf(d.products);
  return (
    '<div data-brand-editor hidden style="display:none"><label>品牌<select name="brandPick"><option value="">未标记</option>' +
    brandOptions(brands) +
    '<option value="new:">＋ 新品牌</option></select></label><label data-brand-new hidden>新品牌<input name="brandNew" maxlength="40" disabled></label></div>'.replace(
      'value="brand:' + e(value.toLowerCase()) + '"',
      'value="brand:' + e(value.toLowerCase()) + '" selected',
    )
  );
}

function brandEditorChange(holder) {
  const el = holder.querySelector("[name=brandNew]"),
    active = holder.querySelector("[name=brandPick]").value === "new:";
  ((holder.querySelector("[data-brand-new]").hidden = !active),
    (el.disabled = !active),
    (el.required = active),
    active && el.focus());
}

function chosenBrand(holder) {
  const select = holder.querySelector("[name=brandPick]");
  return select.value
    ? select.value === "new:"
      ? typedBrand(d, holder.querySelector("[name=brandNew]").value)
      : select.options[select.selectedIndex].textContent
    : "";
}
