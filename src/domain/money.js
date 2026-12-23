"use strict";

const cents = (n) => Math.round(Number(n) * 100),
  yuan = (n) => n / 100,
  sumC = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0),
  fdate = (value) => {
    const t = new Date(value);
    return Number.isNaN(+t)
      ? ""
      : new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Shanghai",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(t);
  };
