"use strict";

const wheelFeedback = (() => {
  // 仅测试版：首次静音，先由店主在管理里开启。
  const key = "shoe-wheel-sound-v2-test";
  let enabled = false,
    ctx = null,
    clickBuffer = null,
    lastTick = -Infinity,
    lastVibration = -Infinity,
    pending = null,
    primed = false,
    resumingAt = -Infinity;
  try {
    enabled = localStorage.getItem(key) === "on";
  } catch (err) {}
  const gestures = new WeakMap(),
    painted = new WeakMap();
  const iosAudio =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const wechatAudio = /MicroMessenger/i.test(navigator.userAgent);
  let audioSessionSaved = null;
  // 只在支持环境音的移动入口播放，不再打开独占播放器。
  function selectAudioRoute() {
    if (!iosAudio && !wechatAudio) return true;
    try {
      const session = navigator.audioSession;
      if (!session || !["auto", "ambient"].includes(session.type)) return false;
      if (session.type === "ambient") return true;
      const previous = session.type;
      session.type = "ambient";
      if (session.type !== "ambient") return false;
      if (audioSessionSaved === null) audioSessionSaved = previous;
      return true;
    } catch (err) {
      return false;
    }
  }
  function openAudio() {
    resumingAt = -Infinity;
  }
  function resetAudioRoute() {
    pending = null;
    const previous = ctx;
    ctx = null;
    clickBuffer = null;
    primed = false;
    if (previous && previous.state !== "closed")
      try {
        Promise.resolve(previous.close()).catch(() => {});
      } catch (err) {}
    if (audioSessionSaved !== null) {
      try {
        if (navigator.audioSession?.type === "ambient") navigator.audioSession.type = audioSessionSaved;
      } catch (err) {}
      audioSessionSaved = null;
    }
  }
  // A steel detent: leading pawl contact, then a tighter notch snap.
  function tickSample(t) {
    if (t < 0 || t >= 0.028) return 0;
    const ring = (u, f, d) => Math.sin(2 * Math.PI * f * u) * Math.exp(-u * d);
    const lead = 0.17 * ring(t, 1560, 850) + 0.21 * ring(t, 3470, 1030) + 0.12 * ring(t, 5280, 1420);
    const u = t - 0.0024;
    const snap =
      u > 0
        ? (1 - Math.exp(-u * 18000)) *
          (0.24 * ring(u, 1130, 540) + 0.25 * ring(u, 2930, 390) + 0.15 * ring(u, 4590, 580))
        : 0;
    return Math.min(1, (0.028 - t) * 260) * ((1 - Math.exp(-t * 19500)) * lead + snap);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetAudioRoute();
  });
  function vibrateTick() {
    if (document.hidden || typeof navigator.vibrate !== "function") return;
    const now = performance.now();
    if (now - lastVibration < 55) return;
    lastVibration = now;
    try {
      navigator.vibrate(8);
    } catch (err) {}
  }
  function playTick() {
    const now = performance.now();
    if (!enabled || wheelAudioSuppressed() || !ctx || ctx.state !== "running" || !clickBuffer || now - lastTick < 30)
      return;
    if ((iosAudio || wechatAudio) && navigator.audioSession?.type !== "ambient") return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = clickBuffer;
      src.connect(ctx.destination);
      src.onended = () => src.disconnect();
      src.start(0);
      lastTick = now;
      return true;
    } catch (err) {}
  }
  function flush() {
    if (!pending) return;
    const saved = pending;
    if (!saved.host.isConnected || !saved.host.closest("dialog[open]") || performance.now() - saved.at > 450) {
      pending = null;
      return;
    }
    if (ctx?.state !== "running") return;
    pending = null;
    tick(saved.host, saved.feedback);
  }
  // 听从系统音频中断；不试图检测来电或读取其他应用的状态。
  function wheelAudioSuppressed() {
    if (document.hidden || ctx?.state === "interrupted") return true;
    try {
      if (navigator.audioSession?.state === "interrupted") return true;
    } catch (err) {}
    return Array.from(document.querySelectorAll("audio,video")).some(
      (media) => !media.paused && !media.ended && !media.muted && media.volume > 0,
    );
  }
  function unlock() {
    if (!enabled || wheelAudioSuppressed() || !selectAudioRoute()) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!ctx || ctx.state === "closed") {
        ctx = new Audio();
        primed = false;
        resumingAt = -Infinity;
        const rate = ctx.sampleRate,
          length = Math.ceil(rate * 0.033);
        clickBuffer = ctx.createBuffer(1, length, rate);
        const a = clickBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          a[i] = tickSample(i / rate);
        }
        ctx.addEventListener("statechange", flush);
      }
      if (!primed)
        try {
          const src = ctx.createBufferSource();
          src.buffer = ctx.createBuffer(1, 128, ctx.sampleRate);
          src.connect(ctx.destination);
          src.onended = () => src.disconnect();
          src.start(0);
          primed = true;
        } catch (err) {}
      if (ctx.state !== "running" && performance.now() - resumingAt > 35) {
        resumingAt = performance.now();
        Promise.resolve(ctx.resume()).then(flush, () => {});
      } else flush();
    } catch (err) {}
  }
  function mark(host, activate) {
    gestures.set(host, performance.now());
    if (activate) unlock();
  }
  function bind(host) {
    ["pointerdown", "touchstart", "wheel"].forEach((type) =>
      host.addEventListener(
        type,
        (ev) => {
          if (ev.isTrusted) mark(host, type === "pointerdown" && ev.pointerType === "mouse");
        },
        { passive: true },
      ),
    );
    ["pointerup", "touchend", "click"].forEach((type) =>
      host.addEventListener(
        type,
        (ev) => {
          if (ev.isTrusted) mark(host, true);
        },
        { capture: true, passive: true },
      ),
    );
    host.addEventListener(
      "keydown",
      (ev) => {
        if (ev.isTrusted && ["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(ev.key))
          mark(host, true);
      },
      true,
    );
  }
  function clear(host) {
    gestures.delete(host);
    if (pending?.host === host) pending = null;
  }
  function tick(host, feedback = true) {
    const now = performance.now();
    if (!enabled || now - (gestures.get(host) ?? -Infinity) > 4000) return;
    if (wheelAudioSuppressed()) {
      pending = null;
      return;
    }
    if (ctx?.state === "running") {
      if (playTick() && feedback) vibrateTick();
      pending = null;
    } else pending = { host, at: now, feedback };
  }
  function soundLabel(b) {
    const lang = document.documentElement.lang;
    const label = b.querySelector("[data-settings-sound-label]");
    if (label) {
      /* 管理文案由统一语言切换刷新；这里仅更新开关状态。 */ b.setAttribute("aria-checked", String(enabled));
    } else {
      b.textContent = lang.startsWith("ja")
        ? enabled
          ? "スクロール音：オン"
          : "スクロール音：オフ"
        : lang.startsWith("en")
          ? enabled
            ? "Scroll sound: on"
            : "Scroll sound: off"
          : enabled
            ? "滚轮音效：开"
            : "滚轮音效：关";
      b.setAttribute("aria-pressed", String(enabled));
    }
  }
  function setupSound(root) {
    root.querySelectorAll("[data-wheel-sound]").forEach((b) => {
      soundLabel(b);
      if (b.dataset.soundBound) return;
      b.dataset.soundBound = "1";
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!ev.isTrusted) return;
        enabled = !enabled;
        pending = null;
        try {
          localStorage.setItem(key, enabled ? "on" : "off");
        } catch (err) {}
        document.querySelectorAll("[data-wheel-sound]").forEach(soundLabel);
        if (!enabled) resetAudioRoute();
      });
    });
    if (!root.dataset.soundCloseBound) {
      root.dataset.soundCloseBound = "1";
      root.addEventListener("close", () => {
        if (!document.querySelector("dialog[open] [data-wheel-sound]")) resetAudioRoute();
      });
    }
  }
  function face(el) {
    const span = document.createElement("span");
    span.className = "wheel-face";
    el.append(span);
    return span;
  }
  function shade(el, d) {
    if (!el) return;
    const f = el.firstElementChild;
    if (!f) return;
    const mag = Math.min(3, Math.abs(d));
    const angle = Math.max(-12, Math.min(12, -d * 5));
    const scale = 1 - mag * 0.014;
    const opacity = Math.max(0.61, 1 - mag * 0.13);
    const trans = "perspective(360px) rotateX(" + angle.toFixed(1) + "deg) scale(" + scale.toFixed(3) + ")";
    if (f.style.transform !== trans) f.style.transform = trans;
    const alpha = opacity.toFixed(3);
    if (f.style.opacity !== alpha) f.style.opacity = alpha;
  }
  function paint(host, at, count, step) {
    const pos = host.scrollTop / step,
      used = new Set(),
      from = Math.max(0, Math.floor(pos) - 4),
      to = Math.min(count - 1, Math.ceil(pos) + 4);
    for (let i = from; i <= to; i++) {
      const el = at(i);
      if (el) {
        used.add(el);
        shade(el, i - pos);
      }
    }
    for (const el of painted.get(host) || []) if (!used.has(el)) shade(el, 4);
    painted.set(host, used);
  }
  function qtyPaint(host, cells, step = 33) {
    const pos = host.scrollTop / step;
    cells.forEach((el) => {
      if (!el.hidden) shade(el, Number(el.dataset.wheelValue) - pos);
    });
  }
  return { openAudio, bind, clear, tick, setupSound, face, paint, qtyPaint };
})();
