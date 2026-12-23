"use strict";

const appearancePreferences = (() => {
  "use strict";
  const THEMES = Object.freeze(["gray-white", "green", "blue", "minimal-white", "dark"]);
  const DENSITIES = Object.freeze(["compact", "standard", "comfortable"]);
  const FONTS = Object.freeze(["small", "standard", "large"]);
  const FIELDS = Object.freeze(["theme", "density", "font", "followSystem"]);
  const DEFAULTS = Object.freeze({ theme: "gray-white", density: "compact", font: "standard", followSystem: false });
  const NAMESPACE = "bailing_ui_prod_v1";
  const VERSION = 1;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const own = (o, k) => Object.hasOwn(o, k);
  const plain = (o) =>
    !!o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  function freezePrefs(value) {
    return Object.freeze({ ...value });
  }
  function validField(key, value) {
    return key === "theme"
      ? THEMES.includes(value)
      : key === "density"
        ? DENSITIES.includes(value)
        : key === "font"
          ? FONTS.includes(value)
          : key === "followSystem"
            ? typeof value === "boolean"
            : false;
  }
  function parsePatch(input) {
    if (!plain(input)) return null;
    const patch = {};
    // Only own ordinary data properties; never evaluate accessor values.
    for (const key of Reflect.ownKeys(input)) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (
        typeof key !== "string" ||
        !FIELDS.includes(key) ||
        !own(descriptor, "value") ||
        !validField(key, descriptor.value)
      )
        return null;
      patch[key] = descriptor.value;
    }
    return Object.freeze(patch);
  }
  function parsePreferences(input) {
    const value = parsePatch(input);
    return value && FIELDS.every((k) => own(value, k)) ? value : null;
  }
  function normalizePreferences(input) {
    return parsePreferences(input) || DEFAULTS;
  }
  function migrateLegacy(input, { confirmedOwnership = false } = {}) {
    if (!confirmedOwnership || !plain(input)) return DEFAULTS;
    const look = Object.getOwnPropertyDescriptor(input, "look")?.value;
    const size = Object.getOwnPropertyDescriptor(input, "size")?.value;
    const map = Object.freeze({ compact: "small", standard: "standard", large: "large" });
    return freezePrefs({
      ...DEFAULTS,
      theme: look === "windows" ? "blue" : "gray-white",
      font: typeof size === "string" && own(map, size) ? map[size] : DEFAULTS.font,
    });
  }
  function validateScope(scope) {
    if (!plain(scope)) throw TypeError("Invalid appearance identity");
    function take(k) {
      return Object.getOwnPropertyDescriptor(scope, k)?.value;
    }
    const env = take("env"),
      kind = take("kind");
    if (!["prod", "test"].includes(env)) throw TypeError("Invalid appearance environment");
    if (kind === "account") {
      const uid = take("uid");
      if (typeof uid !== "string" || !UUID.test(uid)) throw TypeError("Invalid account UID");
      return Object.freeze({ env, kind, uid: uid.toLowerCase() });
    }
    if (kind === "guest" && env === "test") {
      const sessionId = take("sessionId");
      if (typeof sessionId !== "string" || !UUID.test(sessionId)) throw TypeError("Invalid guest session ID");
      return Object.freeze({ env, kind, sessionId: sessionId.toLowerCase() });
    }
    throw TypeError("Invalid appearance identity");
  }
  function scopeKey(scope) {
    const s = validateScope(scope);
    return ["bailing", "appearance", "v" + VERSION, s.env, s.kind, s.uid || s.sessionId].join(":");
  }
  function resolveAppearance(input, systemDark = false) {
    const p = normalizePreferences(input);
    return Object.freeze({
      ...p,
      effectiveTheme: p.followSystem ? (systemDark ? "dark" : p.theme === "dark" ? DEFAULTS.theme : p.theme) : p.theme,
    });
  }
  function subscribeSystem(matchMedia, onDark) {
    if (typeof matchMedia !== "function") {
      onDark(false);
      return () => {};
    }
    let media;
    try {
      media = matchMedia("(prefers-color-scheme: dark)");
    } catch {
      onDark(false);
      return () => {};
    }
    if (!media) {
      onDark(false);
      return () => {};
    }
    const changed = (event) => onDark(Boolean(event?.matches ?? media.matches));
    changed(media);
    try {
      if (typeof media.addEventListener === "function") {
        media.addEventListener("change", changed);
        return () => {
          try {
            media.removeEventListener("change", changed);
          } catch {}
        };
      }
      if (typeof media.addListener === "function") {
        media.addListener(changed);
        return () => {
          try {
            media.removeListener(changed);
          } catch {}
        };
      }
    } catch {}
    return () => {};
  }
  function createAppearanceController({
    accountStorage,
    guestStorage,
    adapter,
    getAccountUid,
    matchMedia,
    onChange = () => {},
  } = {}) {
    let active = null,
      serial = 0,
      preferences = DEFAULTS,
      systemDark = false,
      revision = 0,
      lastChanged = new Map(),
      dirty = new Set(),
      latestLoad = 0,
      flushJob = null,
      stopSystem = () => {},
      localError = false,
      abort = null;
    const getStore = (scope) => (scope?.kind === "guest" ? guestStorage : accountStorage);
    function scopeAuthorized(scope) {
      if (!scope || scope.kind === "guest") return Boolean(scope);
      try {
        const getter =
          typeof getAccountUid === "function"
            ? () => getAccountUid(scope.env)
            : scope.env === "prod" && typeof adapter?.getActiveUid === "function"
              ? () => adapter.getActiveUid()
              : null;
        const uid = getter?.();
        return typeof uid === "string" && uid.toLowerCase() === scope.uid;
      } catch {
        return false;
      }
    }
    const snapshot = () => {
      const valid = scopeAuthorized(active),
        value = valid ? preferences : DEFAULTS;
      return Object.freeze({
        scope: valid ? active : null,
        epoch: serial,
        preferences: value,
        effective: resolveAppearance(value, valid && systemDark),
        pendingRemote: valid && eligible() && dirty.size > 0,
        dirtyFields: Object.freeze(valid ? [...dirty] : []),
        localError: valid && localError,
      });
    };
    function note() {
      try {
        onChange(snapshot());
      } catch {}
    }
    function persist() {
      if (!scopeAuthorized(active)) return false;
      const store = getStore(active);
      if (!store) {
        localError = true;
        return false;
      }
      try {
        store.setItem(scopeKey(active), JSON.stringify({ schema: VERSION, key: scopeKey(active), preferences }));
        localError = false;
        return true;
      } catch {
        localError = true;
        return false;
      }
    }
    function eligible() {
      return Boolean(active?.env === "prod" && active?.kind === "account");
    }
    function verified(uid) {
      try {
        const current = adapter?.getActiveUid?.();
        return typeof current === "string" && current.toLowerCase() === uid;
      } catch {
        return false;
      }
    }
    function stale(ticket, scope) {
      return serial !== ticket || active !== scope;
    }
    function invalidated(ticket, scope) {
      return stale(ticket, scope) || !scopeAuthorized(scope) || !verified(scope.uid);
    }
    function replaceActive(next) {
      const previous = active;
      serial++;
      latestLoad++;
      flushJob = null;
      try {
        abort?.abort();
      } catch {}
      abort = null;
      try {
        stopSystem();
      } catch {}
      stopSystem = () => {};
      if (previous?.kind === "guest") {
        try {
          getStore(previous)?.removeItem(scopeKey(previous));
        } catch {}
      }
      active = next;
      preferences = DEFAULTS;
      systemDark = false;
      revision = 0;
      dirty = new Set();
      lastChanged = new Map();
      localError = false;
      if (next) {
        try {
          abort = typeof AbortController === "function" ? new AbortController() : null;
        } catch {}
        const store = getStore(next);
        if (store) {
          try {
            const raw = store.getItem(scopeKey(next));
            if (raw !== null && raw !== undefined) {
              const item = JSON.parse(raw);
              const parsed =
                item?.schema === VERSION && item.key === scopeKey(next) ? parsePreferences(item.preferences) : null;
              if (parsed) preferences = parsed;
              else localError = true;
            }
          } catch {
            localError = true;
          }
        }
        const ticket = serial;
        stopSystem = subscribeSystem(matchMedia, (dark) => {
          if (stale(ticket, next)) return;
          if (systemDark === dark) return;
          systemDark = dark;
          note();
        });
      }
      note();
      return snapshot();
    }
    function enter(scope) {
      const next = validateScope(scope);
      if (!scopeAuthorized(next)) {
        replaceActive(null);
        throw Error("Appearance account identity unverified");
      }
      return replaceActive(next);
    }
    function leave() {
      return replaceActive(null);
    }
    function applyPatch(input, { forceAll = false, expectedEpoch } = {}) {
      if (expectedEpoch !== undefined && expectedEpoch !== serial) return result("stale");
      if (!active) throw Error("No active appearance scope");
      if (!scopeAuthorized(active)) {
        replaceActive(null);
        return result("identity-unverified");
      }
      const patch = parsePatch(input);
      if (!patch) throw TypeError("Invalid appearance patch");
      const next = { ...preferences };
      for (const k of FIELDS) {
        if (forceAll || (own(patch, k) && patch[k] !== next[k])) {
          next[k] = patch[k];
          lastChanged.set(k, ++revision);
          if (eligible()) dirty.add(k);
        }
      }
      preferences = freezePrefs(next);
      const localPersisted = persist();
      note();
      return Object.freeze({ status: "applied", localPersisted, ...snapshot() });
    }
    function change(input, { expectedEpoch } = {}) {
      return applyPatch(input, { expectedEpoch });
    }
    function selectTheme(theme, { expectedEpoch } = {}) {
      return applyPatch({ theme, followSystem: false }, { expectedEpoch });
    }
    function reset({ expectedEpoch } = {}) {
      return applyPatch(DEFAULTS, { forceAll: true, expectedEpoch });
    }
    const result = (status, extra = {}) => Object.freeze({ status, ...extra });
    async function loadRemote() {
      if (!eligible()) return result("not-eligible");
      const ticket = serial,
        scope = active,
        loadNumber = ++latestLoad;
      if (!scopeAuthorized(scope) || !verified(scope.uid) || typeof adapter?.load !== "function")
        return result("identity-unverified");
      const started = new Map(lastChanged),
        dirtyAtStart = new Set(dirty);
      try {
        const reply = await adapter.load({ uid: scope.uid, namespace: NAMESPACE, signal: abort?.signal });
        if (invalidated(ticket, scope) || loadNumber !== latestLoad) return result("stale");
        if (!plain(reply) || reply.uid !== scope.uid || !own(reply, "preferences")) return result("invalid-response");
        if (reply.preferences === null) return result("absent");
        const p = parsePreferences(reply.preferences);
        if (!p) return result("invalid-response");
        const next = { ...preferences };
        let applied = [];
        for (const k of FIELDS) {
          if (dirtyAtStart.has(k) || dirty.has(k) || started.get(k) !== lastChanged.get(k)) continue;
          next[k] = p[k];
          applied.push(k);
        }
        preferences = freezePrefs(next);
        const localPersisted = persist();
        note();
        return result("loaded", { applied: Object.freeze(applied), localPersisted });
      } catch {
        return result(invalidated(ticket, scope) || loadNumber !== latestLoad ? "stale" : "remote-error");
      }
    }
    function flushRemote() {
      if (!eligible()) return Promise.resolve(result("not-eligible"));
      const ticket = serial,
        scope = active;
      if (!scopeAuthorized(scope) || !verified(scope.uid) || typeof adapter?.save !== "function")
        return Promise.resolve(result("identity-unverified"));
      if (flushJob && flushJob.ticket === ticket) return flushJob.promise;
      if (!dirty.size) return Promise.resolve(result("clean"));
      const fields = [...dirty],
        versions = new Map(fields.map((k) => [k, lastChanged.get(k)]));
      const changes = Object.freeze(Object.fromEntries(fields.map((k) => [k, preferences[k]])));
      const signal = abort?.signal,
        job = { ticket, promise: null };
      // Defer execution by a microtask so job identity is in place even if adapter throws synchronously.
      job.promise = Promise.resolve()
        .then(async () => {
          if (invalidated(ticket, scope)) return result("stale");
          try {
            const reply = await adapter.save({ uid: scope.uid, namespace: NAMESPACE, changes, signal });
            if (invalidated(ticket, scope)) return result("stale");
            const applied = plain(reply) && reply.uid === scope.uid ? parsePatch(reply.applied) : null;
            if (
              !applied ||
              Object.keys(applied).length !== fields.length ||
              fields.some((k) => !own(applied, k) || applied[k] !== changes[k])
            )
              return result("invalid-response");
            for (const k of fields) if (versions.get(k) === lastChanged.get(k)) dirty.delete(k);
            note();
            return result("saved", { pending: dirty.size > 0 });
          } catch {
            return result(invalidated(ticket, scope) ? "stale" : "remote-error", {
              pending: !stale(ticket, scope) && dirty.size > 0,
            });
          }
        })
        .finally(() => {
          if (flushJob === job) flushJob = null;
        });
      flushJob = job;
      return job.promise;
    }
    return Object.freeze({ enter, leave, change, selectTheme, reset, loadRemote, flushRemote, snapshot });
  }
  return Object.freeze({
    THEMES,
    DENSITIES,
    FONTS,
    FIELDS,
    DEFAULTS,
    NAMESPACE,
    VERSION,
    parsePatch,
    parsePreferences,
    normalizePreferences,
    migrateLegacy,
    validateScope,
    scopeKey,
    resolveAppearance,
    subscribeSystem,
    createAppearanceController,
  });
})();
