"use strict";
// app/update-check
(() => {
  const marker = "__shoe_update",
    wait = 60000;
  const policy = () => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || "";
  const sign = (s) =>
    ((s.match(/\bscript-src\s+([^;]+)/i)?.[1] || "").match(/sha256-[A-Za-z0-9+/=]+/g) || []).join("|");
  const me = sign(policy());
  if (
    !me ||
    !("fetch" in window) ||
    !/^https?:$/.test(location.protocol) ||
    !/(?:\/v3(?:-test)?\/(?:index\.html)?)$/.test(location.pathname)
  )
    return;
  // Authentication callbacks should finish without a redirect.
  if (
    location.hash ||
    ["code", "token_hash", "error", "error_code", "access_token"].some((k) =>
      new URLSearchParams(location.search).has(k),
    )
  )
    return;
  const t = (zh, en, ja) =>
    document.documentElement.lang.startsWith("ja") ? ja : document.documentElement.lang.startsWith("en") ? en : zh;
  let current = new URL(location.href),
    last = 0,
    pending = false,
    target = "";
  if (current.searchParams.has(marker)) {
    last = Date.now();
    current.searchParams.delete(marker);
    try {
      history.replaceState(history.state, "", current.href);
    } catch (_) {}
  }
  const canAuto = () =>
    typeof mode !== "undefined" &&
    mode === "gate" &&
    !document.querySelector("dialog[open],#app button[disabled],#app form[aria-busy=true]") &&
    ![...document.querySelectorAll("#app input")].some((x) => String(x.value || "").trim()) &&
    !document.activeElement?.matches?.("input,textarea,select");
  const nudge = document.createElement("aside");
  nudge.hidden = true;
  nudge.className = "shoe-release-notice";
  nudge.setAttribute("translate", "no");
  const message = document.createElement("span"),
    button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  nudge.append(message, button);
  const style = document.createElement("style");
  style.textContent =
    ".shoe-release-notice:not([hidden]){display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:7px 10px;background:#fff3cc;color:#584600;font-size:14px}.shoe-release-notice button{font-size:14px;min-height:34px;padding:4px 9px}";
  document.head.append(style);
  (document.getElementById("app") || document.body).insertAdjacentElement("beforebegin", nudge);
  function navigate() {
    const u = new URL(location.href);
    u.searchParams.set(marker, Date.now().toString(36));
    location.replace(u.href);
  }
  button.addEventListener("click", () => {
    if (!target) return;
    if ((typeof saving !== "undefined" && saving) || document.querySelector("dialog[open]")) {
      message.textContent = t(
        "先完成保存并关闭弹窗，再点更新。",
        "Finish saving and close open dialogs before updating.",
        "保存を終え、ダイアログを閉じてから更新してください。",
      );
      return;
    }
    const dirty =
      (typeof draftTouched !== "undefined" && draftTouched) ||
      (typeof mode !== "undefined" && mode === "gate" && !canAuto());
    if (
      dirty &&
      !window.confirm(
        t(
          "更新会清空未保存的输入。确定现在更新吗？",
          "Updating clears unsaved entries. Update now?",
          "未保存の入力が消えます。今すぐ更新しますか？",
        ),
      )
    )
      return;
    navigate();
  });
  async function freshSignature(res) {
    if (!res.ok) return "";
    let top = "";
    if (res.body?.getReader && typeof TextDecoder === "function") {
      const stream = res.body.getReader(),
        dec = new TextDecoder();
      try {
        for (let i = 0; i < 6 && top.length < 4096; i++) {
          const chunk = await stream.read();
          if (chunk.done) break;
          top += dec.decode(chunk.value, { stream: true });
          const h = top.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
          if (h) return sign(h[1]);
        }
      } finally {
        void stream.cancel().catch(() => {});
      }
    } else top = (await res.text()).slice(0, 4096);
    return sign(top.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)?.[1] || "");
  }
  async function checkRelease() {
    if (pending || document.hidden || Date.now() - last < wait) return;
    pending = true;
    last = Date.now();
    let timeout;
    try {
      const url = new URL("./index.html", location.href);
      url.searchParams.set("__shoe_probe", Date.now().toString(36));
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      if (ctl) timeout = setTimeout(() => ctl.abort(), 5000);
      const res = await fetch(url.href, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        ...(ctl ? { signal: ctl.signal } : {}),
      });
      const next = await freshSignature(res);
      if (!next || next === me) return;
      target = next;
      if (!document.hidden && canAuto()) {
        navigate();
        return;
      }
      message.textContent = t(
        "有新版。请先保存正在填的内容，再更新。",
        "An update is available. Save your work first.",
        "新版があります。入力を保存してから更新してください。",
      );
      button.textContent = t("打开最新版", "Open latest version", "最新版を開く");
      nudge.hidden = false;
    } catch (_) {
      /* On a slow or offline connection keep the current page usable. */
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }
  setTimeout(checkRelease, 0);
  addEventListener("pageshow", checkRelease);
  addEventListener("focus", checkRelease);
  document.addEventListener("visibilitychange", checkRelease);
})();

// app/boot
if (window.__bailingSplitState === "starting")
  window.__bailingStartTestApp = () => {
    authGate();
    initTestInterface();
  };
