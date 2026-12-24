"use strict";

const V3Demo = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/",
    PUBLIC = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";
  let revision = null;
  async function rpc(name, body) {
    const ctl = appAbortController(),
      timer = setTimeout(() => ctl.abort(), 15e3);
    try {
      const r = await fetch(API + name, {
        method: "POST",
        headers: { apikey: PUBLIC, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: ctl.signal,
      });
      if (!r.ok)
        throw Error(r.status === 429 ? "访问太频繁，请稍后再试" : "体验数据库暂时无法连接（" + r.status + "）");
      return await r.json();
    } catch (err) {
      if (err?.name === "AbortError") throw Error("网络太慢或已经断开，请换个网络再试。");
      if (err instanceof TypeError || err instanceof SyntaxError) throw Error("连不上服务器，请检查网络后再试。");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  function accept(row) {
    if (
      !Number.isSafeInteger(row == null ? void 0 : row.revision) ||
      row.revision < 1 ||
      !row.payload ||
      !TABLES.every((t) => Array.isArray(row.payload[t]))
    )
      throw Error("体验云端资料格式异常");
    return ((revision = row.revision), row.payload);
  }
  async function sync(onlyChanges = !1) {
    const row = await rpc("inventory_v3_guest_read", { p_revision: onlyChanges ? revision : null });
    return (row == null ? void 0 : row.revision) === revision && onlyChanges && row.payload === void 0
      ? null
      : accept(row);
  }
  async function save(data) {
    if (revision === null) throw Error("请先连接体验数据库");
    const current = revision,
      writeId = appRandomUUID();
    if (new TextEncoder().encode(JSON.stringify(data)).length > 3e6) throw Error("体验空间不足，请减少样例图片");
    let result;
    try {
      result = await rpc("inventory_v3_guest_write", { p_expected: current, p_write_id: writeId, p_payload: data });
    } catch (err) {
      try {
        const row = await rpc("inventory_v3_guest_read", { p_revision: null });
        if ((row == null ? void 0 : row.write_id) === writeId) {
          accept(row);
          return;
        }
      } catch (e2) {}
      throw err;
    }
    if ((result == null ? void 0 : result.status) === "conflict")
      throw Error("其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作");
    if ((result == null ? void 0 : result.status) === "rate") throw Error("体验区保存太频繁，请稍后再试");
    if ((result == null ? void 0 : result.status) !== "saved" || result.revision !== current + 1)
      throw Error("体验保存未成功");
    revision = result.revision;
  }
  function clear() {
    revision = null;
  }
  return { sync, save, clear, rpc, revision: () => revision };
})();
