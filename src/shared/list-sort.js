"use strict";

function businessListSorted(group, rows, keys) {
  const selected = businessListOrders.get(group),
    getValue = selected && Object.hasOwn(keys, selected.key) && keys[selected.key]; // 只接受明确配置的列。
  if (!getValue) return rows; // 不改变未操作时的默认顺序。
  const missing = (value) => value == null || value === "" || (typeof value === "number" && !Number.isFinite(value)); // 缺数据始终放后面。
  const compare = (a, b) =>
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "zh-CN", { numeric: true }); // 金额和双数用数值，单号按自然顺序。
  return rows
    .map((row, i) => ({ row, value: getValue(row), i }))
    .sort((a, b) => {
      if (missing(a.value) || missing(b.value)) return Number(missing(a.value)) - Number(missing(b.value)) || a.i - b.i; // 空值不伪装成零，遇同值保持默认顺序。
      return compare(a.value, b.value) * selected.direction || a.i - b.i; // 升降序和稳定排序。
    })
    .map((x) => x.row); // 返回显示用数组。
}

function businessListHead(group, key, label) {
  const selected = businessListOrders.get(group),
    active = selected?.key === key; // 只有当前排序列显示方向。
  return (
    '<th scope="col"' +
    (active ? ' aria-sort="' + (selected.direction === 1 ? "ascending" : "descending") + '"' : "") +
    '><button data-use="common.sortHead" type="button" class="business-sort-head" data-list-sort-group="' +
    e(group) +
    '" data-list-sort-key="' +
    e(key) +
    '">' +
    e(label) +
    (active ? '<span aria-hidden="true">' + (selected.direction === 1 ? " ↑" : " ↓") + "</span>" : "") +
    "</button></th>"
  ); // 方向对辅助工具可读。
}

function wireBusinessListSort(host, group, redraw) {
  host.querySelectorAll("[data-list-sort-group]").forEach((button) => {
    if (button.dataset.listSortGroup !== group) return; // 其他表格保留自己的排序。
    button.onclick = () => {
      const key = button.dataset.listSortKey,
        old = businessListOrders.get(group),
        scroller = button.closest(".record-list");
      const left = scroller?.scrollLeft || 0; // 横滑后点击右侧列不改变查看位置。
      businessListOrders.set(group, { key, direction: old?.key === key ? -old.direction : 1 }); // 再点同列反向。
      redraw(); // 分页列表回到排序后的第一页。
      const next = [...host.querySelectorAll("[data-list-sort-group]")].find(
        (item) => item.dataset.listSortGroup === group && item.dataset.listSortKey === key,
      ); // 找到替换后的标题。
      const nextScroll = next?.closest(".record-list"); // 同一表的滚动区。
      if (nextScroll) nextScroll.scrollLeft = left; // 保持原滚动位置。
    };
  }); // 不接管现有业务操作。
}

function businessCardSortBar(group, fields) {
  const selected = businessListOrders.get(group); // 同组卡片使用相同排序状态。
  return (
    '<div class="actions business-card-sort" role="group" aria-label="列表排序">' +
    fields
      .map(
        ([key, label]) =>
          '<button data-use="common.sort" type="button" class="secondary" data-list-sort-group="' +
          e(group) +
          '" data-list-sort-key="' +
          e(key) +
          '" aria-pressed="' +
          (selected?.key === key) +
          '">' +
          e(label) +
          (selected?.key === key ? (selected.direction === 1 ? " ↑" : " ↓") : "") +
          "</button>",
      )
      .join("") +
    "</div>"
  ); // 不将卡片强行改成宽表。
}
