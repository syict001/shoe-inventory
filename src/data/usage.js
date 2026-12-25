"use strict";

// 按钮使用次数。点一下只记在本机，攒一批再传，不排在业务请求里；这里出任何错都只丢统计，不影响开单。
// 只记按钮编号、日期、次数和最后时间。是谁由服务器认，默认关闭，由开发者账号打开。
const usage = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_usage_",
    KEY = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
    BATCH = "bailing-usage:",
    STATES = "bailing-usage-states",
    SEND_EVERY = 5 * 60e3,
    ASK_EVERY = 30 * 60e3, // 多久问一次开关
    LEFT_BEHIND = 30 * 60e3, // 别的标签页多久没动，就当它已经关了，代它上传
    KEEP = 60 * 864e5,
    CLAIM = 2 * 60e3;
  const saves = new Set([...USAGE_LIST.matchAll(/^(\S+?)\|.*\*$/gm)].map((m) => m[1]));
  let current = "",
    pressed = null,
    busy = false,
    sentAt = Date.now(),
    asked = {},
    tried = {};

  // 自动化测试、测试网址、本机打开的都不算
  function counting() {
    return (
      !navigator.webdriver &&
      location.origin === "https://syict001.github.io" &&
      /^\/shoe-inventory\/v3-next\/(?:index\.html)?$/.test(location.pathname)
    );
  }
  function login() {
    return mode === "cloud" ? V3Cloud.usageLogin() : mode === "warehouse" ? warehouseAuth.usageLogin() : null;
  }
  // 免登录体验和「先试用，不保存」分不出是谁，不统计
  function whoNow() {
    if (mode === "demo" || mode === "preview") return "demo";
    return login()?.who || "gate";
  }
  function load(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (_) {
      return null;
    }
  }
  function store(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  function batches() {
    return Object.keys(localStorage).filter((k) => k.startsWith(BATCH));
  }

  function count(id, column) {
    const who = whoNow();
    if (who === "demo") return;
    const states = load(STATES) || {},
      state = states[who];
    // 刚登录还不知道这个账号的开关：先记着，问到了再决定留不留
    if (!(state ? state.on : states.gate?.on)) return;
    const epoch = state?.epoch ?? null,
      now = Date.now();
    let batch = current && load(current);
    if (!batch || batch.sealed || batch.who !== who || batch.epoch !== epoch) {
      current = BATCH + appRandomUUID();
      batch = { who, epoch, rows: {} };
    }
    const row = (batch.rows[fdate(new Date()) + "|" + id] ||= [0, 0, ""]);
    row[column]++;
    row[2] = new Date(now).toISOString();
    batch.touched = now;
    store(current, batch);
  }

  async function call(name, body, token, keepalive = false) {
    const ctl = appAbortController(),
      timer = setTimeout(() => ctl.abort(), 20e3);
    try {
      const r = await fetch(API + name, {
        method: "POST",
        headers: {
          apikey: KEY,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
        signal: ctl.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        keepalive,
      });
      if (!r.ok) throw Error("usage " + r.status);
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function learn(who, answer) {
    if (typeof answer?.on !== "boolean" || typeof answer.epoch !== "string") throw Error("usage answer");
    const states = load(STATES) || {};
    states[who] = { on: answer.on, epoch: answer.epoch, at: Date.now() };
    const kept = Object.entries(states).sort((a, b) => b[1].at - a[1].at);
    store(STATES, Object.fromEntries(kept.filter(([k], i) => i < 12 || k === "gate")));
    asked[who] = Date.now();
    for (const key of batches()) {
      const batch = load(key);
      if (batch?.who !== who || batch.epoch !== null) continue;
      if (answer.on) store(key, { ...batch, epoch: answer.epoch });
      else localStorage.removeItem(key);
    }
  }

  async function send(keepalive) {
    const token = login()?.token,
      me = whoNow();
    for (const who of new Set([me, "gate"])) {
      if (who === "demo") continue;
      const signed = who !== "gate";
      const mine = batches().filter((k) => load(k)?.who === who);
      if ((who === me || mine.length) && !(Date.now() - asked[who] < ASK_EVERY))
        learn(who, await call("status", { p_env: "gate" }, signed ? token : "", keepalive));
      for (const key of mine) {
        const batch = load(key);
        if (!batch || batch.epoch === null) continue;
        if (!batch.sealed) {
          if (key !== current && Date.now() - batch.touched < LEFT_BEHIND) continue; // 另一个标签页还在用
          store(key, { ...batch, sealed: true }); // 封好以后内容不再变，重传多少次都是同一批
        }
        const rows = Object.entries(batch.rows).map(([k, v]) => [...k.split("|"), ...v]);
        const answer = await call(
          "add",
          { p_batch: key.slice(BATCH.length), p_epoch: batch.epoch, p_env: "gate", p_rows: rows },
          signed ? token : "",
          keepalive,
        );
        if (answer?.status === "busy") return;
        learn(who, answer);
        localStorage.removeItem(key); // 收到确认才删；没收到就留着，下次用同一个批号再传
      }
    }
  }

  async function flush(keepalive = false) {
    if (busy || !counting() || (!keepalive && (saving || syncing || document.hidden))) return;
    busy = true;
    sentAt = Date.now();
    tried[whoNow()] = true; // 换了账号马上问一次；问不到就等下一个 5 分钟，不反复打扰服务器
    try {
      for (const key of batches()) {
        const batch = load(key);
        if (!batch?.touched || batch.who === "demo" || Date.now() - batch.touched > KEEP) localStorage.removeItem(key);
      }
      await send(keepalive);
    } catch (_) {
      // 断网或服务器不通：留在本机，下次再传
    } finally {
      busy = false;
    }
  }

  // 只有真人点的才算；程序代点的 isTrusted 是 false
  function onClick(ev) {
    if (!ev.isTrusted) return;
    try {
      const id = ev.target.closest?.("[data-use]")?.dataset.use;
      if (!id) return;
      pressed = saves.has(id) ? { id, at: Date.now() } : null;
      if (counting()) count(id, 0);
    } catch (_) {}
  }
  // 保存开始时认领刚点的保存按钮；认领一次就清掉
  function claim() {
    const last = pressed;
    pressed = null;
    return last && Date.now() - last.at < CLAIM ? last.id : "";
  }
  function done(id) {
    try {
      if (id && counting()) count(id, 1);
    } catch (_) {}
  }
  function forget() {
    pressed = null;
  }

  function start() {
    window.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", () => document.hidden && void flush(true));
    setInterval(() => {
      if (Date.now() - sentAt > SEND_EVERY || !tried[whoNow()]) void flush();
    }, 15e3);
    setTimeout(() => void flush(), 3e3);
  }
  return { start, claim, done, forget, flush };
})();
