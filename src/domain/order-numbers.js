"use strict";

function beijingClock(value) {
  return new Date(new Date(value).getTime() + 8 * 60 * 60 * 1e3);
}

function beijingDateKey(value) {
  const t = beijingClock(value);
  return Number.isFinite(+t) ? t.toISOString().slice(0, 10) : "";
}

function orderPrefix(type, when) {
  const day = beijingDateKey(when);
  return day ? type + "-" + day.slice(2).replace(/-/g, "") + "-" : "";
}

function indexOrderNumbers(rows) {
  const high = new Map();
  for (const { doc_no } of rows) {
    const match = typeof doc_no == "string" && doc_no.match(/^((?:JH|XS|FH|QC)-[0-9]{6}-)([0-9]+)$/);
    match &&
      Number.isSafeInteger(Number(match[2])) &&
      high.set(match[1], Math.max(high.get(match[1]) || 0, Number(match[2])));
  }
  return high;
}

function takeOrderNumber(high, prefix) {
  const next = (high.get(prefix) || 0) + 1;
  return (
    check(Number.isSafeInteger(next), "当天单号已达上限"),
    high.set(prefix, next),
    prefix + String(next).padStart(3, "0")
  );
}

function fillOrderNumbers(rows, type) {
  const high = indexOrderNumbers(rows),
    when = (row) => (type === "FH" && row.shipped_at) || row.created_at,
    previous = rows
      .filter((row) => !row.doc_no && beijingDateKey(when(row)))
      .sort((a, b) => new Date(when(a)) - new Date(when(b)) || String(a.id).localeCompare(String(b.id), "en"));
  for (const row of previous) row.doc_no = takeOrderNumber(high, orderPrefix(type, when(row)));
  return high;
}

function hydrateOrderNumbers(data) {
  return (
    fillOrderNumbers(data.purchases, "JH"),
    fillOrderNumbers(data.sales, "XS"),
    fillOrderNumbers(data.shipments, "FH"),
    data
  );
}

function addOrder(d2, table, type, values, when = stamp()) {
  const high = fillOrderNumbers(d2[table], type);
  return add(d2, table, { ...values, created_at: when, doc_no: takeOrderNumber(high, orderPrefix(type, when)) });
}
