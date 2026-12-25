"use strict";

const V3Visit = (() => {
  const endpoint = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_visit_demo_network",
    publicKey = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";
  function publicPage() {
    return (
      typeof location !== "undefined" &&
      location.origin === "https://syict001.github.io" &&
      /^\/shoe-inventory\/v3-test\/(?:index\.html)?$/.test(location.pathname)
    );
  }
  function recordDemo(nick) {
    if (!publicPage()) return;
    try {
      void fetch(endpoint, {
        method: "POST",
        headers: { apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_open: appRandomUUID(), p_nickname: nick || null }),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }
  function safeNickname(raw) {
    const nickname = String(raw || "").trim();
    return nickname && Array.from(nickname).length <= 24 && !/[@\x00-\x1f\x7f]|[0-9]{7,}/.test(nickname)
      ? nickname
      : "";
  }
  function enterDemo(onEnter) {
    if (!publicPage()) return onEnter();
    dlg.innerHTML =
      '<div class="row"><h2>开始体验</h2>' +
      btn("login.demoClose", "关闭", "close") +
      '</div><form id="demoNicknameForm"><label>体验昵称（选填）<input id="demoNickname" name="nickname" maxlength="24" autocomplete="off" type="text" aria-describedby="demoNicknameNote"></label><p class="meta" id="demoNicknameNote">体验会记录进入时间。匿名进入会记录脱敏 IP 和大致国家或地区，不保存完整 IP。请勿填真实姓名、手机号或邮箱。</p><div class="actions"><button data-use="login.demoNickname" type="submit">用昵称进入</button><button data-use="login.demoAnonymous" type="button" class="secondary" id="demoAnonymous">匿名进入</button></div><p class="meta" id="demoNicknameStatus" role="status" aria-live="polite" hidden></p></form>';
    const form = dlg.querySelector("#demoNicknameForm"),
      skip = dlg.querySelector("#demoAnonymous"),
      status = dlg.querySelector("#demoNicknameStatus");
    ((form.onsubmit = (ev) => {
      ev.preventDefault();
      const nickname = safeNickname(form.elements.nickname.value);
      if (!nickname) {
        ((status.hidden = !1), (status.textContent = "请填昵称（不要填手机号或邮箱），或点匿名进入。"));
        return;
      }
      return (dlg.close(), onEnter(nickname));
    }),
      (skip.onclick = () => (dlg.close(), onEnter(""))),
      dlg.open || dlg.showModal(),
      (dlg.scrollTop = 0));
  }
  async function offer() {
    const host = document.getElementById("visitPrivateEntry");
    if (!host || !(await V3Cloud.isVisitDeveloper()) || !host.isConnected) return;
    try {
      const permission = await V3Cloud.visitList(null, 0);
      if (host.isConnected && permission?.status === "ok") host.innerHTML = btn("home.visits", "访问一览", "visit-private");
    } catch (_) {}
  }
  function countryLabel(code) {
    if (!/^[A-Z]{2}$/.test(code)) return "";
    try {
      return (
        new Intl.DisplayNames([document.documentElement.lang || "zh"], { type: "region", fallback: "none" }).of(code) ||
        code
      );
    } catch (_) {
      return code;
    }
  }
  function framework() {
    return (
      '<div class="row"><h2>访问一览</h2>' +
      btn("visits.close", "关闭", "close") +
      '</div><div id="visitPrivateBody"><p class="meta">正在读取访问记录…</p></div>'
    );
  }
  function open() {
    ((dlg.innerHTML = framework()), dlg.open || dlg.showModal(), (dlg.scrollTop = 0));
    const area = dlg.querySelector("#visitPrivateBody");
    show(area);
  }
  function hide() {
    var _a;
    const area = (_a = dlg.querySelector) == null ? void 0 : _a.call(dlg, "#visitPrivateBody");
    area && ((area.textContent = ""), dlg.open && dlg.close());
  }
  function wire(area) {
    const refresh = area.querySelector("[data-visit-refresh]"),
      clear = area.querySelector("[data-visit-clear]"),
      status = area.querySelector("[data-visit-status]");
    const lock = (on) => [refresh, clear].forEach((b) => b && (b.disabled = on));
    refresh.onclick = () => {
      lock(true);
      showMessage(status, "正在刷新…");
      void show(area, "已刷新 " + beijingClock(new Date()).toISOString().slice(11, 19));
    };
    if (clear)
      clear.onclick = async () => {
        if (!appConfirm("清空全部访问记录？删除后不能恢复，账目不受影响。")) return;
        lock(true);
        showMessage(status, "正在删除…");
        try {
          const result = await V3Cloud.visitClear();
          check(result?.status === "ok", "没有删除：只有开发者账号可以清空");
          await show(area, "已删除 " + result.deleted + " 条记录");
        } catch (err) {
          if (!status.isConnected) return;
          showMessage(status, err.message || "没有删除，请稍后再试");
          lock(false);
        }
      };
  }
  // done：刚做完的事，画完列表后显示在上面
  async function show(area, done) {
    try {
      const response = await V3Cloud.visitList(null);
      if (!area.isConnected || !dlg.open) return;
      if (response?.status !== "ok" || !Array.isArray(response.times)) {
        area.textContent = "只有开发者账号可以查看。";
        return;
      }
      const times = response.times
        .filter((row) => typeof (row == null ? void 0 : row.opened_at) == "string" && beijingDateKey(row.opened_at))
        .map((row) => ({
          time: beijingClock(row.opened_at).toISOString().slice(0, 19).replace("T", " "),
          nickname: typeof row.nickname == "string" ? row.nickname : "",
          network: typeof row.network_label === "string" ? row.network_label : "",
          country: typeof row.country_code === "string" ? row.country_code : "",
        }));
      ((area.innerHTML =
        '<p class="meta">仅开发者账号可见。显示近 30 天最近 200 条登录或体验记录（北京时间）。</p><div class="actions"><button data-use="visits.refresh" type="button" class="secondary" data-visit-refresh>刷新记录</button>' +
        (times.length ? '<button data-use="visits.clear" type="button" class="danger" data-visit-clear>清空记录</button>' : "") +
        '</div><p role="status" data-visit-status hidden></p>' +
        (times.length
          ? '<ol class="visit-times">' +
            times
              .map(
                (row) =>
                  "<li><time>" +
                  e(row.time) +
                  "</time> <span" +
                  (row.nickname ? ' translate="no"' : "") +
                  ">" +
                  e(
                    row.nickname ||
                      (row.network
                        ? ["匿名", row.network, countryLabel(row.country)].filter(Boolean).join(" · ")
                        : "匿名体验"),
                  ) +
                  "</span></li>",
              )
              .join("") +
            "</ol>"
          : '<p class="empty">暂无访问记录</p>')),
        wire(area));
      if (done) showMessage(area.querySelector("[data-visit-status]"), done, "ok");
    } catch (e2) {
      if (!area.isConnected || !dlg.open) return;
      area.innerHTML = '<p class="meta">暂时读不到访问记录，请关闭后重试。</p>';
    }
  }
  return { recordDemo, open, hide, enterDemo, offer };
})();
