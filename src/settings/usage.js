"use strict";

// 管理 → 使用情况统计。只有开发者账号看得到入口，服务器也只回答开发者账号。
let usageView = null;

async function offerUsage(anchor) {
  if (!anchor || !["cloud", "preview"].includes(mode) || !(await V3Cloud.isVisitDeveloper()) || !anchor.isConnected)
    return;
  anchor.insertAdjacentHTML(
    "beforebegin",
    '<section class="ios-settings-group"><h3>开发者</h3><div class="ios-settings-card">' +
      managementLine("usage.open", "使用情况统计", "receipt", 'id="openUsage"') +
      "</div></section>",
  );
  document.getElementById("openUsage").onclick = () => {
    leaveManagementFor();
    openUsage();
  };
}

function openUsage() {
  usageView = { unit: "month", day: fdate(new Date()), who: "", screen: "", group: "", up: false, data: null };
  dlg.innerHTML =
    '<div class="row"><h2>使用情况统计</h2>' +
    btn("usage.close", "关闭", "close") +
    '</div><div id="usageBody"><p class="meta">正在读取…</p></div>';
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  void loadUsage();
}

function usageRange() {
  const { unit, day } = usageView;
  if (unit === "all") return [null, null];
  if (unit === "day") return [day, day];
  const [y, m] = day.split("-").map(Number);
  return [day.slice(0, 7) + "-01", new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
}

async function loadUsage(done = "") {
  const area = dlg.querySelector("#usageBody"),
    view = usageView,
    [from, to] = usageRange();
  try {
    const data = await V3Cloud.usageAdmin("read", { p_from: from, p_to: to });
    if (!area?.isConnected || view !== usageView || String([from, to]) !== String(usageRange())) return;
    if (data?.status !== "ok" || !Array.isArray(data.rows)) {
      area.textContent = "只有开发者账号可以查看。";
      return;
    }
    // 体验环境不统计；还没刷新的旧页面传来的也不显示
    data.users = data.users.filter((u) => u.role !== "demo");
    const shown = new Set(data.users.map((u) => u.who));
    data.rows = data.rows.filter(([who]) => shown.has(who));
    view.data = data;
    drawUsage(done);
  } catch (err) {
    if (!area?.isConnected) return;
    if (view.data) showMessage(area.querySelector("[data-usage-status]"), "暂时读不到统计，请稍后再试。");
    else area.innerHTML = '<p class="meta">暂时读不到统计，请关闭后重试。</p>';
  }
}

function usageUserName(user) {
  if (user.role === "gate") return "未登录";
  if (user.main) return "店主";
  const name = user.name || "已删除的账号";
  return user.role === "warehouse" ? "库房 " + name + (user.boss ? "（" + user.boss + "）" : "") : "其他用户 " + name;
}

// 名称一样的，后面加注册日期和编号，免得分不清
function usageNames(users) {
  const names = users.map(usageUserName);
  return new Map(
    users.map((u, i) => [
      u.who,
      names.filter((x) => x === names[i]).length < 2
        ? names[i]
        : names[i] + "（" + (u.since ? u.since + " 注册 · " : "") + u.who.slice(0, 4) + "）",
    ]),
  );
}

function usageTime(at) {
  return beijingClock(at).toISOString().slice(5, 16).replace("T", " ");
}

// 每个按钮一行：清单里有的都列出来，没点过的是 0
function usageRows({ data, who, screen, group, up }) {
  const role = who.startsWith("role:") ? who.slice(5) : "",
    chosen = new Set(data.users.filter((u) => (role ? u.role === role : !who || u.who === who)).map((u) => u.who)),
    totals = new Map();
  for (const [user, id, clicks, done, at] of data.rows) {
    if (!chosen.has(user)) continue;
    const row = totals.get(id) || { clicks: 0, done: 0, at: "", users: [] };
    row.clicks += clicks;
    row.done += done;
    if (!row.at || new Date(at) > new Date(row.at)) row.at = at;
    row.users.push([user, clicks, done]);
    totals.set(id, row);
  }
  const lines = (text, retired) =>
    text
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [id, name] = line.split("|");
        return { id, name: name.replace(/\*$/, "") + (retired ? "（已停用）" : ""), saves: name.endsWith("*"), retired };
      });
  const all = [...lines(USAGE_LIST), ...lines(USAGE_RETIRED, true)]
    .map((x) => ({ ...x, screen: x.id.split(".")[0], clicks: 0, done: 0, at: "", users: [], ...totals.get(x.id) }))
    .filter((x) => (!screen || screen === "*" || x.screen === screen) && (!x.retired || x.clicks))
    .sort((a, b) => b.clicks - a.clicks);
  const line = (all[0]?.clicks || 0) / 10;
  all.forEach((x, i) => {
    x.rank = i && all[i - 1].clicks === x.clicks ? all[i - 1].rank : i + 1;
    x.group = !x.clicks ? "never" : x.clicks >= line ? "often" : "seldom";
  });
  const kept = group ? all.filter((x) => x.group === group) : all;
  return { rows: up ? kept.reverse() : kept, all };
}

// 每个画面一行：里面所有按钮加起来
function usageScreens({ all }, up) {
  const rows = Object.entries(USAGE_SCREENS)
    .map(([key, name]) => {
      const inside = all.filter((x) => x.screen === key),
        users = new Map();
      for (const x of inside) for (const [who, clicks] of x.users) users.set(who, (users.get(who) || 0) + clicks);
      return {
        key,
        name,
        total: inside.filter((x) => !x.retired).length,
        used: inside.filter((x) => !x.retired && x.clicks).length,
        clicks: inside.reduce((n, x) => n + x.clicks, 0),
        at: inside.reduce((t, x) => (x.at && (!t || new Date(x.at) > new Date(t)) ? x.at : t), ""),
        users: [...users],
      };
    })
    .sort((a, b) => b.clicks - a.clicks);
  rows.forEach((x, i) => (x.rank = i && rows[i - 1].clicks === x.clicks ? rows[i - 1].rank : i + 1));
  return up ? rows.reverse() : rows;
}

// 是谁点的，直接写在名称下面
function usageWho(users, names, saves = false) {
  return users
    .slice()
    .sort((a, b) => b[1] - a[1])
    .map(
      ([who, clicks, done]) =>
        '<br><small class="usage-who">' +
        e(names.get(who)) +
        "：" +
        clicks +
        " 次" +
        (saves ? "，成功 " + done : "") +
        "</small>",
    )
    .join("");
}

function drawUsage(done = "") {
  const area = dlg.querySelector("#usageBody"),
    view = usageView,
    { data } = view,
    { rows, all } = usageRows(view),
    summary = !view.screen,
    first = data.switches[0],
    names = usageNames(data.users);
  const option = (value, label, now) =>
    '<option value="' + e(value) + '"' + (value === now ? " selected" : "") + ">" + e(label) + "</option>";
  const press = (use, attr, value, label, on) =>
    '<button data-use="' +
    use +
    '" type="button" class="' +
    (on ? "" : "secondary") +
    '" ' +
    attr +
    '="' +
    value +
    '" aria-pressed="' +
    on +
    '">' +
    label +
    "</button>";
  const groups = { "": "全部", often: "常用", seldom: "少用", never: "从未使用" },
    size = (key) => (key ? all.filter((x) => x.group === key).length : all.length);
  const last = fdate(new Date()),
    atEnd = view.unit === "day" ? view.day >= last : view.day.slice(0, 7) >= last.slice(0, 7);
  area.innerHTML =
    '<p class="meta">仅开发者账号可见。' +
    (first
      ? "统计从 " + e(beijingDateKey(first[0])) + " 开始，以前的点击补不出来。"
      : "统计还没有打开过。打开后才开始累计。") +
    "</p>" +
    '<div class="ios-settings-card">' +
    managementLine("usage.switch", "统计开关", "receipt", 'id="usageSwitch" role="switch" aria-checked="' + data.on + '"', "switch") +
    '</div><div class="actions" role="group" aria-label="时间范围">' +
    press("usage.range", "data-usage-unit", "day", "日", view.unit === "day") +
    press("usage.range", "data-usage-unit", "month", "月", view.unit === "month") +
    press("usage.range", "data-usage-unit", "all", "全部时间", view.unit === "all") +
    "</div>" +
    (view.unit === "all"
      ? ""
      : '<div class="row finance-date-turn"><button data-use="usage.prev" type="button" class="secondary" data-usage-turn="-1">‹ 前一' +
        (view.unit === "day" ? "天" : "月") +
        '</button><b translate="no" data-usage-when>' +
        e(view.unit === "day" ? view.day : view.day.slice(0, 7)) +
        '</b><button data-use="usage.next" type="button" class="secondary" data-usage-turn="1"' +
        (atEnd ? " disabled" : "") +
        ">后一" +
        (view.unit === "day" ? "天" : "月") +
        " ›</button></div>") +
    '<div class="fields"><label>用户<select data-usage-who>' +
    option("", "全部用户", view.who) +
    [
      ["owner", "店主和其他用户"],
      ["warehouse", "全部库房"],
    ]
      .filter(([role]) => data.users.filter((u) => u.role === role).length > 1)
      .map(([role, label]) => option("role:" + role, label, view.who))
      .join("") +
    data.users.map((u) => option(u.who, names.get(u.who), view.who)).join("") +
    "</select></label><label>画面<select data-usage-screen>" +
    option("", "按画面汇总", view.screen) +
    option("*", "全部按钮", view.screen) +
    Object.entries(USAGE_SCREENS)
      .map(([key, label]) => option(key, label, view.screen))
      .join("") +
    "</select></label></div>" +
    (summary
      ? ""
      : '<div class="actions" role="group" aria-label="使用频率">' +
        Object.entries(groups)
          .map(([key, label]) =>
            press("usage.group", "data-usage-group", key, label + " " + size(key), view.group === key),
          )
          .join("") +
        "</div>") +
    '<div class="actions">' +
    (summary
      ? ""
      : '<button data-use="usage.back" type="button" class="secondary" data-usage-back>‹ 全部画面</button>') +
    '<button data-use="usage.order" type="button" class="secondary" data-usage-order>' +
    (view.up ? "从少到多 ↑" : "从多到少 ↓") +
    '</button><button data-use="usage.refresh" type="button" class="secondary" data-usage-refresh>刷新</button></div>' +
    '<p role="status" data-usage-status hidden></p>' +
    (summary
      ? '<table class="usage-table"><thead><tr><th>排行</th><th>画面</th><th>点击</th><th>用过的按钮</th><th>最后使用</th></tr></thead><tbody>' +
        usageScreens({ all }, view.up)
          .map(
            (x) =>
              "<tr><td>" +
              x.rank +
              '</td><td><button data-use="usage.screen" type="button" data-usage-open="' +
              x.key +
              '">' +
              e(x.name) +
              " ›</button>" +
              usageWho(x.users, names) +
              "</td><td>" +
              x.clicks +
              "</td><td>" +
              x.used +
              "/" +
              x.total +
              "</td><td>" +
              (x.at ? e(usageTime(x.at)) : "没点过") +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>"
      : rows.length
        ? '<table class="usage-table"><thead><tr><th>排行</th><th>按钮</th><th>点击</th><th>成功</th><th>最后使用</th></tr></thead><tbody>' +
          rows
            .map(
              (x) =>
                "<tr><td>" +
                x.rank +
                "</td><td><b>" +
                e(x.name) +
                "</b>" +
                (view.screen === "*" ? "<br><small>" + e(USAGE_SCREENS[x.screen]) + "</small>" : "") +
                usageWho(x.users, names, x.saves) +
                "</td><td>" +
                x.clicks +
                "</td><td>" +
                (x.saves ? x.done : "—") +
                "</td><td>" +
                (x.at ? e(usageTime(x.at)) : "没点过") +
                "</td></tr>",
            )
            .join("") +
          "</tbody></table>"
        : '<p class="empty">没有符合条件的按钮</p>') +
    '<p class="meta">' +
    (summary ? "点画面名称，看里面每个按钮。" : "达到最高次数十分之一的算常用。") +
    "免登录体验不统计。0 次只代表统计打开期间没点过；月结、恢复备份这类按钮平时就少用，不代表没用。</p>" +
    (data.switches.length > 1
      ? '<p class="meta">开关记录：' +
        data.switches
          .slice(-6)
          .map(([at, on]) => e(usageTime(at)) + (on ? " 打开" : " 关闭"))
          .join(" · ") +
        "</p>"
      : "") +
    (data.users.length
      ? '<div class="actions"><button data-use="usage.clear" type="button" class="danger" data-usage-clear>' +
        (names.has(view.who) ? "清理这个用户的统计" : "清理全部统计") +
        "</button></div>"
      : "");
  wireUsage(area, names);
  if (done) showMessage(area.querySelector("[data-usage-status]"), done, "ok");
}

function wireUsage(area, names) {
  const view = usageView,
    status = area.querySelector("[data-usage-status]");
  const set = (change) => {
    Object.assign(view, change);
    drawUsage();
  };
  const reload = (change) => {
    Object.assign(view, change);
    showMessage(status, "正在读取…");
    void loadUsage();
  };
  const run = async (work, done) => {
    for (const x of area.querySelectorAll("button,select")) x.disabled = true;
    try {
      const answer = await work();
      check(answer?.status === "ok", "只有开发者账号可以操作");
      await loadUsage(done);
    } catch (err) {
      if (!area.isConnected) return;
      drawUsage();
      showMessage(area.querySelector("[data-usage-status]"), err.message || "没有成功，请稍后再试");
    }
  };
  area.querySelectorAll("[data-usage-unit]").forEach((b) => (b.onclick = () => reload({ unit: b.dataset.usageUnit })));
  area.querySelectorAll("[data-usage-turn]").forEach(
    (b) =>
      (b.onclick = () => {
        const step = Number(b.dataset.usageTurn),
          [y, m] = view.day.split("-").map(Number);
        reload({
          day:
            view.unit === "day"
              ? financeShiftDay(view.day, step)
              : new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 10),
        });
      }),
  );
  area.querySelector("[data-usage-who]").onchange = (ev) => set({ who: ev.target.value });
  area.querySelector("[data-usage-screen]").onchange = (ev) => set({ screen: ev.target.value });
  area.querySelectorAll("[data-usage-group]").forEach((b) => (b.onclick = () => set({ group: b.dataset.usageGroup })));
  area.querySelector("[data-usage-order]").onclick = () => set({ up: !view.up });
  area.querySelector("[data-usage-refresh]").onclick = () => reload({});
  area
    .querySelectorAll("[data-usage-open]")
    .forEach((b) => (b.onclick = () => set({ screen: b.dataset.usageOpen, group: "" })));
  const back = area.querySelector("[data-usage-back]");
  if (back) back.onclick = () => set({ screen: "", group: "" });
  area.querySelector("#usageSwitch").onclick = () => {
    const on = !view.data.on;
    if (!on && !appConfirm("关闭后不再统计，已有的数字保留。确定关闭？")) return;
    void run(() => V3Cloud.usageAdmin("switch", { p_on: on }), on ? "统计已打开" : "统计已关闭");
  };
  const clear = area.querySelector("[data-usage-clear]");
  if (clear)
    clear.onclick = () => {
      const one = names.has(view.who),
        what = one ? "「" + names.get(view.who) + "」的统计" : "全部用户的统计";
      if (!appConfirm("清理" + what + "？所有日期的次数都会删除，不能恢复。业务账目不受影响。")) return;
      void run(async () => {
        const answer = await V3Cloud.usageAdmin("clear", { p_who: one ? view.who : null });
        if (one) view.who = "";
        return answer;
      }, "已清理" + what);
    };
}
