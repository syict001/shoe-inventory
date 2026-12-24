"use strict";

// 单据日期用的是手机时间。手机时间不对，单号、对账和月结都会错，所以和网站服务器的时间对一下。
// clockGap：手机比实际快多少毫秒（慢是负数）；对不上时间的服务器就当没有误差，不影响使用。
const CLOCK_WARN = 5 * 60e3,
  CLOCK_STOP = 24 * 3600e3;
let clockGap = 0;

function noteServerTime(from, to = from) {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return;
  const now = Date.now();
  clockGap = now < from ? now - from : now > to ? now - to : 0;
  paintClockWarning();
}

function clockGapText() {
  const size = Math.abs(clockGap),
    [n, unit] =
      size >= 864e5
        ? [Math.floor(size / 864e5), "天"]
        : size >= 36e5
          ? [Math.floor(size / 36e5), "小时"]
          : [Math.floor(size / 6e4), "分钟"];
  return "手机时间比实际时间" + (clockGap > 0 ? "快" : "慢") + " " + n + " " + unit;
}

// 差一天以上不让保存；返回原因，没问题返回空
function clockBlock() {
  return Math.abs(clockGap) < CLOCK_STOP
    ? ""
    : clockGapText() + "，单据日期会记错，没有保存。请到手机「设置」打开自动设置时间，再回到这里。";
}

function paintClockWarning() {
  let line = document.getElementById("clockWarning");
  if (!line) {
    line = document.createElement("p");
    line.id = "clockWarning";
    line.setAttribute("role", "status");
    line.hidden = true;
    document.querySelector("header").after(line);
  }
  const wrong = Math.abs(clockGap) >= CLOCK_WARN;
  showMessage(
    line,
    wrong ? clockGapText() + "。请到手机「设置」打开自动设置时间，不然单据日期会记错。" : "",
    clockBlock() ? "error" : "note",
  );
}

// 网页文件的回应里带有服务器时间。文件可能是缓存的，Date 加上 Age 之间都算对。
async function checkClock() {
  try {
    const r = await fetch("./index.html?__clock=" + Date.now().toString(36), { method: "HEAD", cache: "no-store" }),
      at = Date.parse(r.headers.get("date"));
    if (r.ok && Number.isFinite(at)) noteServerTime(at - 2000, at + (Number(r.headers.get("age")) || 0) * 1000 + 2000);
  } catch (_) {
    /* 没网络时不判断 */
  }
}
