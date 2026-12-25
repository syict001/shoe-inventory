"use strict";

// 对账 → 毛利。同型号同颜色合成一行，点型号看各尺码和每一笔。
const profitView = { item: "", sort: "revenue", direction: "descending", limit: 30 };

const PROFIT_COLUMNS = [
  ["name", "商品/尺码", (x) => x.name],
  ["qty", "双数", (x) => x.qty],
  ["revenue", "销售额", (x) => x.revenue],
  ["cost", "成本", (x) => x.cost],
  ["margin", "毛利", (x) => x.margin],
];

function profitTone(fen) {
  return fen < 0 ? "is-debt" : "is-paid";
}

function profitRate(revenue, margin) {
  return revenue > 0 ? ((margin / revenue) * 100).toFixed(2) + "%" : "—";
}

// 按 keyOf 合并；退货是负数，直接抵掉
function groupProfitRows(rows, keyOf) {
  const groups = new Map();
  for (const r of rows) {
    const key = keyOf(r);
    if (!groups.has(key)) groups.set(key, { key, qty: 0, back: 0, revenue: 0, cost: 0, margin: 0, rows: [] });
    const g = groups.get(key);
    g.qty += r.returned ? -r.qty : r.qty;
    if (r.returned) g.back += r.qty;
    for (const k of ["revenue", "cost", "margin"]) g[k] = addCents(g[k], r[k]);
    g.rows.push(r);
  }
  return [...groups.values()];
}

function profitSizes(rows) {
  return [...new Set(rows.map((r) => String(r.size)))].sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));
}

function profitItems(rows) {
  return groupProfitRows(rows, (r) => JSON.stringify([r.sku, r.color])).map((g) => ({
    ...g,
    name: [g.rows[0].sku, g.rows[0].color].join(" "),
    sku: g.rows[0].sku || "未记录",
    color: g.rows[0].color,
    sizes: profitSizes(g.rows),
  }));
}

function profitTotals(rows, kept) {
  const all = groupProfitRows(rows, () => "")[0] || { revenue: 0, cost: 0, margin: 0 };
  const box = (label, value, tone, mark = "") =>
    "<div><span>" + label + '</span><strong class="' + tone + '"' + mark + ">" + value + "</strong></div>";
  return (
    '<div class="statement-totals profit-totals" data-profit-totals>' +
    box("销售额", statementMoney(all.revenue), "") +
    box("总成本", statementMoney(all.cost), "") +
    box("毛利", statementMoney(all.margin), profitTone(all.margin), " data-profit-value") +
    '<p><span>毛利率</span><b class="' +
    profitTone(all.margin) +
    '">' +
    profitRate(all.revenue, all.margin) +
    "</b></p>" +
    (kept ? "<p><span>退货差额（店铺收入，不计入毛利）</span><b>" + statementMoney(kept) + "</b></p>" : "") +
    "</div>"
  );
}

function renderProfit(book, state, today) {
  const { from, to, html } = financeDateControls(state, today),
    period = financePeriod(book, from, to), // 毛利按发货和确认收货的退货计算，和收没收到钱无关
    rows = financeProfitTrace(d, period);
  if (profitView.item) return renderProfitItem(rows, html);
  const column = PROFIT_COLUMNS.find(([key]) => key === profitView.sort) || PROFIT_COLUMNS[2],
    items = profitItems(rows).sort(
      (a, b) =>
        compareReadOnlyProfitValues(column[2](a), column[2](b), profitView.direction) ||
        a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
    ),
    arrow = profitView.direction === "ascending" ? " ↑" : " ↓",
    shown = items.slice(0, profitView.limit);
  return (
    html +
    profitTotals(rows, period.returnKept) +
    estimatedCostNote(d, period) +
    '<div class="row"><h3>毛利明细</h3>' +
    (items.length
      ? '<button data-use="profit.direction" type="button" class="statement-name" data-profit-direction aria-label="切换升降序">' +
        column[1] +
        arrow +
        "</button>"
      : "") +
    "</div>" +
    (items.length
      ? '<table class="statement-table" data-profit-items><thead><tr>' +
        PROFIT_COLUMNS.map(
          ([key, label]) =>
            "<th" +
            (key === column[0] ? ' aria-sort="' + profitView.direction + '"' : "") +
            '><button data-use="profit.sort" type="button" class="statement-name" data-profit-sort="' +
            key +
            '">' +
            label +
            "</button></th>",
        ).join("") +
        "</tr></thead><tbody>" +
        shown
          .map(
            (x) =>
              '<tr><td><button data-use="profit.item" type="button" class="statement-name" data-profit-item="' +
              e(x.key) +
              '"><span translate="no">' +
              e(x.sku) +
              '</span> ›<br><small translate="no">' +
              e([x.color, x.sizes.join("、")].filter(Boolean).join("/")) +
              "</small></button>" +
              (x.back ? '<br><small class="is-return">含退货 ' + x.back + " 双</small>" : "") +
              "</td><td>" +
              x.qty +
              "</td><td>" +
              statementMoney(x.revenue) +
              "</td><td>" +
              statementMoney(x.cost) +
              '</td><td class="' +
              profitTone(x.margin) +
              '">' +
              statementMoney(x.margin) +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>" +
        (items.length > shown.length
          ? '<button data-use="profit.more" type="button" class="secondary" data-profit-more>显示更多</button>'
          : "")
      : '<p class="finance-preview-empty">所选日期内无已发货或已收货退货的记录。</p>') +
    '<p class="meta">仅计算已发货及已收货退货，不含房租、人工等费用。</p>'
  );
}

function renderProfitItem(rows, dates) {
  const mine = rows.filter((r) => JSON.stringify([r.sku, r.color]) === profitView.item),
    [sku, color] = JSON.parse(profitView.item),
    back = '<button data-use="profit.back" type="button" class="secondary" data-profit-item="">‹ 全部商品</button>',
    title =
      '<h2 class="statement-title" translate="no">' + e([sku || "未记录", color].filter(Boolean).join(" · ")) + "</h2>",
    each = (value) => (value == null ? "未记录" : statementMoney(cents(value)));
  if (!mine.length)
    return back + title + dates + '<p class="finance-preview-empty">所选日期内无已发货或已收货退货的记录。</p>';
  const sizes = groupProfitRows(mine, (r) => String(r.size)).sort((a, b) =>
    a.key.localeCompare(b.key, "zh-CN", { numeric: true }),
  );
  return (
    back +
    title +
    dates +
    profitTotals(mine, 0) +
    '<h3>尺码明细</h3><table class="statement-table" data-profit-sizes><thead><tr><th>尺码</th><th>双数</th><th>销售额</th><th>成本</th><th>毛利</th></tr></thead><tbody>' +
    sizes
      .map(
        (x) =>
          '<tr><td translate="no">' +
          e(x.key) +
          "</td><td>" +
          x.qty +
          "</td><td>" +
          statementMoney(x.revenue) +
          "</td><td>" +
          statementMoney(x.cost) +
          '</td><td class="' +
          profitTone(x.margin) +
          '">' +
          statementMoney(x.margin) +
          "</td></tr>",
      )
      .join("") +
    '</tbody></table><h3>每笔记录</h3><table class="statement-table" data-profit-records><thead><tr><th>日期</th><th>尺码/双数</th><th>每双售价</th><th>每双成本</th><th>毛利</th><th>原单</th></tr></thead><tbody>' +
    mine
      .map(
        (r) =>
          "<tr><td>" +
          fdate(r.date).slice(5).replace("-", "/") +
          (r.returned ? '<br><small class="is-return">退货</small>' : "") +
          "</td><td>" +
          e(r.size) +
          "/" +
          (r.returned ? -r.qty : r.qty) +
          "</td><td>" +
          each(r.priceEach) +
          "</td><td>" +
          each(r.costEach) +
          '</td><td class="' +
          profitTone(r.margin) +
          '">' +
          statementMoney(r.margin) +
          "</td><td>" +
          (r.returned
            ? readOnlyProfitLink("return", r.returnDoc, "退货") + " " + readOnlyProfitLink("sale", r.sale, "销售")
            : readOnlyProfitLink("sale", r.sale, "销售") || "待核") +
          " " +
          (readOnlyProfitLink("purchase", r.purchase, "进货") || "进货待核") +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}

function wireProfit() {
  if (readOnlyFinanceState.tab !== "profit") return;
  const on = (selector, change) =>
    root.querySelectorAll(selector).forEach(
      (button) =>
        (button.onclick = () => {
          change(button);
          renderTestFinanceReadOnly();
        }),
    );
  const flip = () => (profitView.direction = profitView.direction === "ascending" ? "descending" : "ascending");
  on("[data-profit-direction]", flip);
  on("[data-profit-sort]", (button) => {
    if (profitView.sort === button.dataset.profitSort) return flip();
    profitView.sort = button.dataset.profitSort;
    profitView.direction = profitView.sort === "name" ? "ascending" : "descending"; // 金额先看大的
  });
  on("[data-profit-more]", () => (profitView.limit += 50));
  on("[data-profit-item]", (button) => {
    profitView.item = button.dataset.profitItem;
    scrollTo(0, 0);
  });
}
