"use strict";

// 月结锁定：shops[0].closed_through 是已锁定的最后一个月（YYYY-MM），该月及之前的往来不能再变。
function closedThrough(data) {
  const month = data?.shops?.[0]?.closed_through;
  return /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(month || "") ? month : "";
}

function previousMonth(month) {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? y - 1 + "-12" : y + "-" + String(m - 1).padStart(2, "0");
}

// 有业务发生的月份。日期缺失的老资料不属于任何月份，不参与锁定。
function businessMonths(data) {
  const months = new Set(),
    addDay = (day) => isCashDate(day) && months.add(day.slice(0, 7));
  for (const table of ["sales", "purchases", "returns", "inventory_movements"])
    for (const row of data[table]) {
      addDay(fdate(row.created_at));
      if (row.cancelled_at) addDay(fdate(row.cancelled_at));
      if (row.voided_at) addDay(fdate(row.voided_at));
    }
  for (const row of data.payments) addDay(row.occurred_on);
  return months;
}

// 只取编号、日期和金额，客户改名不算改账。
function monthFingerprint(data, book, month, today) {
  const { sides } = buildMonthlyStatement(data, book, month, today, { day: fdate, isDate: isCashDate, add: addCents });
  const events = [];
  for (const side of ["customer", "supplier"])
    for (const row of sides[side].rows)
      for (const v of row.events) events.push([side, row.id, v.type, v.date, v.amount, v.kind, v.id].join("|"));
  return events.sort().join("\n");
}

function checkClosedMonths(before, after, today = fdate(new Date())) {
  const locked = [closedThrough(before), closedThrough(after)].sort()[0]; // 本次正在解锁的月份不拦
  if (!locked) return;
  const months = new Set([...businessMonths(before), ...businessMonths(after)].filter((m) => m <= locked));
  if (!months.size) return;
  const oldBook = financeBook(before),
    newBook = financeBook(after);
  for (const month of [...months].sort())
    check(
      monthFingerprint(before, oldBook, month, today) === monthFingerprint(after, newBook, month, today),
      month + " 已月结锁定，不能改动那个月的账。请用今天的日期另行登记，或先到“按月对账”解锁。",
    );
}

function closeMonth(data, month, today = fdate(new Date())) {
  return atomic(data, (x) => {
    monthlyStatementBounds(month, today, isCashDate);
    check(month < today.slice(0, 7), "本月还没结束，不能锁定");
    check(month > closedThrough(x), "这个月已经锁定");
    const shop = x.shops[0];
    shop.closed_through = month;
    shop.month_lock_log = [...(shop.month_lock_log || []), { action: "lock", month, at: stamp() }];
    return month;
  });
}

function reopenMonth(data, reason) {
  return atomic(data, (x) => {
    const shop = x.shops[0],
      month = closedThrough(x),
      note = String(reason ?? "").trim();
    check(month, "没有已锁定的月份");
    check(note && note.length <= 300, "请填写解锁原因");
    shop.closed_through = previousMonth(month);
    shop.month_lock_log = [...(shop.month_lock_log || []), { action: "unlock", month, at: stamp(), reason: note }];
    return month;
  });
}
