"use strict";

const V3Cloud = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co",
    PUBLIC = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
    APP_PAGE = "https://syict001.github.io/shoe-inventory/v3-next/", // 验证邮件和重置邮件点开后回到这里
    TABLE = "/__old-vault-disabled",
    IDLE_LIMIT = 3e4, // 连续 30 秒没有任何数据才算断开
    PHOTO_BACKUP_LIMIT = 6e7, // 每个备份文件最多放约 60 MB 照片，再多就分成几个文件，不然手机会吃不消
    BACKUP_LIMIT = 256 * 1024 * 1024,
    PHOTO_FORMAT = "bailing-photos-encrypted-v1";
  let session = null,
    key = null,
    salt = null,
    revision = 0,
    ready = !1,
    sessionDeadline = 0;
  const enc = new TextEncoder(),
    dec = new TextDecoder(),
    b64 = (bytes) => {
      let chunks = [];
      for (let i = 0; i < bytes.length; i += 16384) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
      return btoa(chunks.join(""));
    },
    unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    rand = (n) => crypto.getRandomValues(new Uint8Array(n));
  async function derive(pass, s) {
    const raw = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: s, iterations: 6e5, hash: "SHA-256" },
      raw,
      { name: "AES-GCM", length: 256 },
      !1,
      ["encrypt", "decrypt"],
    );
  }
  async function seal(value, k, s) {
    const iv = rand(12),
      cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(value)));
    return { version: 1, salt: b64(s), iv: b64(iv), cipher: b64(new Uint8Array(cipher)) };
  }
  async function open(payload, k) {
    if (payload.version !== 1) throw Error("不支持的加密格式");
    return JSON.parse(
      dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(payload.iv) }, k, unb64(payload.cipher))),
    );
  }
  function apiError(status2, v) {
    const c = (v == null ? void 0 : v.error_code) || (v == null ? void 0 : v.code) || "";
    return c === "invalid_credentials"
      ? "邮箱或登录密码不正确"
      : c === "email_not_confirmed"
        ? "请先验证邮箱"
        : c === "email_address_not_authorized"
          ? "系统还没有开通对外发邮件，请联系管理员。"
          : status2 === 429
            ? "请求过于频繁，请稍后重试"
            : (v == null ? void 0 : v.msg) ||
              (v == null ? void 0 : v.message) ||
              (v == null ? void 0 : v.error_description) ||
              "请求失败 (" + status2 + ")";
  }
  async function readText(response, alive) {
    if (!response.body?.getReader) return response.text();
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let out = "",
      size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out + decoder.decode();
      alive();
      out += decoder.decode(value, { stream: true });
      size += value.length;
      if (size > 3e5 && !paging) document.dispatchEvent(new CustomEvent("bailing-download", { detail: size }));
    }
  }
  async function req(path2, method = "GET", body, bearer = session == null ? void 0 : session.access_token) {
    if (sessionDeadline && Date.now() >= sessionDeadline && bearer && bearer === session?.access_token)
      throw Error("本次登录已满 1 小时，请重新登录。");
    // 只要还在传数据就不中断；上传看不到进度，按大小给足时间（约每秒 20 KB）。
    const payload = body === void 0 ? void 0 : JSON.stringify(body),
      ctl = appAbortController();
    let timer = setTimeout(() => ctl.abort(), IDLE_LIMIT + (payload ? payload.length / 20 : 0));
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctl.abort(), IDLE_LIMIT);
    };
    try {
      const r = await fetch(API + path2, {
          method,
          headers: {
            apikey: PUBLIC,
            "Content-Type": "application/json",
            ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
            ...(path2.startsWith(TABLE) && method !== "GET" ? { Prefer: "return=representation" } : {}),
          },
          signal: ctl.signal,
          cache: "no-store",
          ...(payload === void 0 ? {} : { body: payload }),
        }),
        raw = await readText(r, alive);
      let v = null;
      try {
        v = raw ? JSON.parse(raw) : null;
      } catch (e2) {
        throw Error("服务器响应异常");
      }
      if (!r.ok) throw Error(apiError(r.status, v));
      return v;
    } catch (err) {
      if (err?.name === "AbortError") throw Error("网络太慢或已经断开，请换个网络再试。");
      if (err instanceof TypeError) throw Error("连不上服务器，请检查网络后再试。");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  function setSession(v) {
    var _a;
    if (!(v != null && v.access_token) || !((_a = v == null ? void 0 : v.user) != null && _a.id))
      throw Error("登录响应异常");
    if (!sessionDeadline) sessionDeadline = Date.now() + 3600000;
    session = { ...v, expires_at: Date.now() / 1e3 + Number(v.expires_in || 3600) };
  }
  async function signIn(email, password) {
    clear();
    const epoch = precheckEpoch;
    const v = await req("/auth/v1/token?grant_type=password", "POST", { email, password }, "");
    if (epoch !== precheckEpoch) throw Error("登录已结束，请重新登录。");
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  async function signUp(email, password) {
    await req("/auth/v1/signup?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email, password }, "");
  }
  async function requestPasswordReset(email) {
    await req("/auth/v1/recover?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email }, "");
  }
  async function refresh(context = sessionIdentity()) {
    requireSession(context);
    const now = Date.now(),
      deadline = context.deadline;
    const expires = 1000 * session.expires_at;
    if (expires < now + 60000 && (expires <= now + 2000 || deadline > now + 60000)) {
      const v = await req(
        "/auth/v1/token?grant_type=refresh_token",
        "POST",
        { refresh_token: session.refresh_token },
        "",
      );
      requireSession(context);
      if (v?.user?.id !== context.owner) throw Error("登录账号已变化");
      setSession(v);
    }
  }
  let relational = null,
    relOwner = null,
    relContext = null,
    opening = null;
  const prefix = "/rest/v1/rpc/inventory_v3_inc_prod_";
  let precheckOwner = null,
    precheckEpoch = 0,
    paging = false;
  function sessionIdentity() {
    return { owner: session?.user?.id, epoch: precheckEpoch, deadline: sessionDeadline };
  }
  function requireSession(c) {
    if (!c.owner && !session?.user?.id) throw Error("请先登录");
    if (
      !c.owner ||
      c.owner !== session?.user?.id ||
      c.epoch !== precheckEpoch ||
      c.deadline !== sessionDeadline ||
      Date.now() >= c.deadline
    )
      throw Error("登录已结束，请重新登录。");
  }
  async function currentCall(name, args, context = sessionIdentity()) {
    requireSession(context);
    await refresh(context);
    requireSession(context);
    const bearer = session.access_token;
    const result = await req(prefix + name, "POST", args, bearer);
    requireSession(context);
    return result;
  }
  // 整本下载，用在新设备第一次打开、备份和资料对不上时
  async function wholeLedger(context = sessionIdentity()) {
    const call = (name, args) => currentCall(name, args, context);
    paging = true;
    try {
      return await makeLedgerDownload({
        start: () => call("load_start", {}),
        page: (table, after, limit) => call("load_page", { p_table: table, p_after: after, p_limit: limit }),
        load: (revision) => {
          if (revision === null) paging = false; // 小账套一次取完，照旧按大小显示进度
          return call("load", { p_revision: revision });
        },
        progress: (percent) => document.dispatchEvent(new CustomEvent("bailing-download", { detail: { percent } })),
      })();
    } finally {
      paging = false;
    }
  }
  function activeRelational() {
    const context = sessionIdentity(),
      owner = context.owner;
    requireSession(context);
    if (!relational || relOwner !== owner) {
      relational?.clear();
      relOwner = owner;
      relContext = context;
      relational = RelationalClient(
        owner,
        {
          load: async (revision) =>
            revision !== null
              ? currentCall("load", { p_revision: revision }, context)
              : (opening?.owner === owner && opening.rows) || wholeLedger(context),
          save: (revision, id, payload) =>
            currentCall("save", { p_expected: revision, p_write_id: id, p_payload: payload }, context),
          loadAt: (revision) => currentCall("load_past", { p_revision: revision }, context),
          putPhoto: (id, body) => currentCall("photo_put", { p_id: id, p_body: body }, context),
          getPhotos: (ids) => currentCall("photo_get", { p_ids: ids }, context),
        },
        "prod",
      );
    }
    return relational;
  }
  // 登录时已经下载过一次，解锁时直接用，不再下第二遍
  async function status() {
    const owner = session?.user?.id,
      saved = await ledgerCache.read(owner);
    let rows = saved ? await currentCall("load", { p_revision: saved.revision }) : await wholeLedger(),
      merged = null;
    if (saved && rows) {
      merged = ledgerCache.merge(saved, rows);
      if (merged) rows = { ...merged.row, fromCache: true };
    }
    opening = rows ? { owner, rows, keep: !merged || merged.changes > 200, tries: 0 } : null;
    return !!rows;
  }
  function hasBackupPrecheck() {
    const user = session?.user,
      role = user?.app_metadata?.inventory_role;
    return (
      sessionDeadline > Date.now() &&
      !!user?.id &&
      user.id === precheckOwner &&
      relOwner === user.id &&
      !!relational &&
      !user.is_anonymous &&
      ["prod", undefined].includes(user.app_metadata?.inventory_env) &&
      ["owner", undefined].includes(role)
    );
  }
  async function unlock(pass, confirm) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const first = opening;
    let data;
    try {
      data = await activeRelational().unlock(pass, confirm);
    } catch (err) {
      // 密码输错先让人重输；本机留的那份对不上，就整本重新下载
      if (!first?.rows.fromCache || opening !== first || (err.wrongKey && ++first.tries < 2)) throw err;
      await ledgerCache.drop(owner);
      opening = null;
      data = await activeRelational().unlock(pass, confirm);
    }
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    precheckOwner = owner;
    if (first && first === opening && first.keep) {
      const { revision: at, write_id, payload } = first.rows;
      if (payload.version === 2) void ledgerCache.write(owner, { revision: at, write_id, payload });
    }
    opening = null; // 打开以后都读最新的
    return data;
  }
  // 解密并核对备份；只读，不写入账套。
  async function readBackup(file, password, current, photoFiles = []) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const valid = () => current() && epoch === precheckEpoch && owner === session?.user?.id && hasBackupPrecheck();
    let scratch;
    try {
      if (
        !valid() ||
        typeof file !== "string" ||
        file.length > BACKUP_LIMIT ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 512
      )
        throw Error();
      const archive = JSON.parse(file);
      if (
        archive?.format !== "bailing-relational-encrypted-v1" ||
        archive.environment !== "prod" ||
        !Number.isSafeInteger(archive.revision) ||
        archive.revision < 1 ||
        archive.revision > 2147483647 ||
        !archive.payload
      )
        throw Error();
      await refresh();
      if (!valid()) throw Error();
      scratch = RelationalClient(
        owner,
        {
          load: async () => archive,
          save: async () => {
            throw Error("只读预检不可保存");
          },
        },
        "prod",
      );
      const data = await scratch.unlock(password, password);
      if (!valid() || data.shops?.length !== 1 || data.shops[0].environment !== "production") throw Error();
      const report = backupValidation.inspectBackupRecords(data, [], "production");
      if (!valid()) throw Error();
      // 服务器上已经没有的照片，从备份里取出来，保存时会重新上传
      const onServer = new Set(await currentCall("photo_ids", {}));
      const missing = new Set(data.attachments.map((r) => r.photo_ref).filter((x) => x && !onServer.has(x))),
        found = {};
      const collect = (photos) => {
        for (const [x, body] of Object.entries(photos || {})) if (missing.has(x)) found[x] = body;
      };
      collect(archive.photos);
      for (const extra of photoFiles) {
        const pack = JSON.parse(await extra.text());
        if (!valid() || pack?.format !== PHOTO_FORMAT || pack.environment !== "prod") throw Error();
        collect(pack.photos);
      }
      let lostPhotos = 0;
      for (const row of data.attachments) {
        if (!missing.has(row.photo_ref)) continue;
        const body = found[row.photo_ref];
        if (!body) {
          lostPhotos++;
          continue;
        }
        row.photo = await scratch.openPhoto(row.photo_ref, body);
        delete row.photo_ref;
        delete row.photo_size;
      }
      if (!valid()) throw Error();
      return { report: { revision: archive.revision, ...report, lostPhotos }, data };
    } catch {
      throw Error("备份校验失败：请核对原账号、原账套密码、格式和文件");
    } finally {
      scratch?.clear();
    }
  }

  async function save(data) {
    const context = sessionIdentity();
    await activeRelational().save(data);
    requireSession(context);
  }
  async function sync(onlyChanges = false) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const data = await activeRelational().sync(onlyChanges);
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    return data;
  }
  function clear() {
    precheckOwner = null;
    precheckEpoch++;
    document.dispatchEvent(new Event("bailing-backup-session-end"));
    relational?.clear();
    relational = null;
    relOwner = null;
    relContext = null;
    opening = null;
    session = null;
    sessionDeadline = 0;
  }
  function loginDeadline() {
    return sessionDeadline;
  }
  function expireLogin() {
    const bearer = session?.access_token;
    clear();
    if (bearer) void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  // 登录到期只作废这次登录，账套留在内存里；同一账号重新登录后接着用。
  function pauseLogin() {
    const bearer = session?.access_token;
    if (!bearer) return;
    session = { ...session, access_token: "", refresh_token: "" };
    void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  function resumeLogin(v, owner, epoch) {
    if (epoch !== precheckEpoch || !session || session.user.id !== owner) throw Error("登录已结束，请重新登录。");
    if (v?.user?.id !== owner) throw Error("请用刚才的账号登录。");
    sessionDeadline = 0;
    setSession(v);
    if (relContext) relContext.deadline = sessionDeadline;
  }
  async function resumeWithPassword(password) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(
      await req("/auth/v1/token?grant_type=password", "POST", { email: session?.user?.email, password }, ""),
      owner,
      epoch,
    );
  }
  async function resumeWithPasskey() {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(await passkeySession(), owner, epoch);
  }
  async function logout() {
    expireLogin();
  }
  async function changeLoginPassword(current, password) {
    const context = sessionIdentity();
    requireSession(context);
    const email = session.user.email;
    if (!email) throw Error("请先登录");
    let fresh,
      installed = false;
    try {
      fresh = await req("/auth/v1/token?grant_type=password", "POST", { email, password: current }, "");
      requireSession(context);
      if (!fresh?.access_token || fresh.user?.id !== context.owner) throw Error("账号状态已变化，请重新登录。");
      const updated = await req("/auth/v1/user", "PUT", { password, current_password: current }, fresh.access_token);
      requireSession(context);
      const verified = updated?.user || updated;
      if (verified?.id !== context.owner) throw Error("修改未确认，请重新登录核对。");
      setSession({ ...fresh, user: verified });
      installed = true;
    } finally {
      if (!installed && fresh?.access_token && fresh.access_token !== session?.access_token)
        void req("/auth/v1/logout?scope=local", "POST", void 0, fresh.access_token).catch(() => {});
    }
  }

  const ledgerVersion = () => relational?.version() || 0;
  async function warehouse(name, args) {
    const context = sessionIdentity();
    await refresh(context);
    const result = await req("/rest/v1/rpc/inventory_v3_wh_prod_" + name, "POST", args, session.access_token);
    requireSession(context);
    return result;
  }
  const warehouseAccounts = makeWarehouseOwnerApi({
    url: API,
    key: PUBLIC,
    getAccessToken: async () => {
      await refresh();
      return session.access_token;
    },
  });
  // 服务器保留最近 100 次保存前的版本
  async function ledgerHistory() {
    return currentCall("history", {});
  }
  async function readVersion(version) {
    const context = sessionIdentity(),
      data = await activeRelational().readVersion(version);
    requireSession(context);
    return { report: backupValidation.inspectBackupRecords(data, [], "production"), data };
  }
  async function encryptedBackup() {
    const row = await wholeLedger();
    if (!row) throw Error("云端资料不存在");
    const { photos, rest, absent } = await photoPack(row.payload.rows.attachments.map((x) => x.id));
    return {
      archive: {
        format: "bailing-relational-encrypted-v1",
        environment: "prod",
        ...row,
        photos,
        photos_elsewhere: rest.length,
      },
      rest,
      absent,
    };
  }
  // 取一个文件放得下的照片（密文）。rest 是还没放进来的，absent 是云端也没有的。
  async function photoPack(ids) {
    const photos = {};
    let size = 0,
      at = 0,
      absent = 0;
    for (; at < ids.length && size < PHOTO_BACKUP_LIMIT; at += 20) {
      const wanted = ids.slice(at, at + 20),
        part = await currentCall("photo_get", { p_ids: wanted });
      for (const id of wanted) {
        if (!part[id]) {
          absent++;
          continue;
        }
        photos[id] = part[id];
        size += part[id].length;
      }
    }
    return { photos, rest: ids.slice(at), absent };
  }
  async function encryptedPhotos(ids, revision, part) {
    const { photos, rest, absent } = await photoPack(ids);
    return { archive: { format: PHOTO_FORMAT, environment: "prod", revision, part, photos }, rest, absent };
  }
  const photo = (id) => activeRelational().photo(id);
  async function visitList(device, limit = 200) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_list", "POST", { p_device: device, p_limit: limit }));
  }
  async function visitBind(code, device) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_bind", "POST", { p_code: code, p_device: device }));
  }
  async function recoverAccount(token) {
    const user = await req("/auth/v1/user", "GET", void 0, token);
    if (!user?.id || !user.email) throw Error("邮件链接无效。");
    return { id: user.id, email: user.email };
  }
  async function recoverPassword(token, account, password) {
    if ((await recoverAccount(token)).id !== account) throw Error("账号不匹配。");
    const result = await req("/auth/v1/user", "PUT", { password }, token);
    if (result?.id !== account) throw Error("无法确认密码已更改。");
    try {
      await req("/auth/v1/logout?scope=local", "POST", void 0, token);
    } catch (_) {}
  }
  async function isVisitDeveloper() {
    const email = String(session?.user?.email || "").toLowerCase();
    if (!email || !crypto.subtle) return false;
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)));
      return (
        Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") ===
        "71d868ac624346d67a0be537d2c6256e2dd0ad76e5925cd3e1ff06c82cbe9ac1"
      );
    } catch (_) {
      return false;
    }
  }
  function canUsePasskeys() {
    return (
      typeof PublicKeyCredential === "function" &&
      window.isSecureContext &&
      !!navigator.credentials?.get &&
      !!navigator.credentials?.create
    );
  }
  function decodePasskeyValue(s) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+=*$/.test(s)) throw Error("通行密钥选项无效");
    const normalized = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")), (x) => x.charCodeAt(0));
  }
  function encodePasskeyValue(v) {
    return btoa(Array.from(new Uint8Array(v), (x) => String.fromCharCode(x)).join(""))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  function passkeyOptions(o, create) {
    if (!o || typeof o.challenge !== "string") throw Error("通行密钥选项无效");
    if ((create ? o.rp?.id : o.rpId) !== "syict001.github.io" || location.hostname !== "syict001.github.io")
      throw Error("通行密钥网址设置不正确。");
    const parse = create
      ? PublicKeyCredential.parseCreationOptionsFromJSON
      : PublicKeyCredential.parseRequestOptionsFromJSON;
    if (typeof parse === "function") return parse.call(PublicKeyCredential, o);
    const p = { ...o, challenge: decodePasskeyValue(o.challenge) };
    if (create) p.user = { ...o.user, id: decodePasskeyValue(o.user?.id) };
    const k = create ? "excludeCredentials" : "allowCredentials";
    if (Array.isArray(o[k])) p[k] = o[k].map((c) => ({ ...c, id: decodePasskeyValue(c.id) }));
    return p;
  }
  function passkeyResponse(c, create) {
    if (!c?.response || c.type !== "public-key") throw Error("没有取得通行密钥。");
    if (typeof c.toJSON === "function") return c.toJSON();
    const r = c.response;
    const response = { clientDataJSON: encodePasskeyValue(r.clientDataJSON) };
    if (create) {
      response.attestationObject = encodePasskeyValue(r.attestationObject);
      if (r.getTransports) response.transports = r.getTransports();
    } else {
      response.authenticatorData = encodePasskeyValue(r.authenticatorData);
      response.signature = encodePasskeyValue(r.signature);
      response.userHandle = r.userHandle ? encodePasskeyValue(r.userHandle) : null;
    }
    return {
      id: c.id,
      rawId: encodePasskeyValue(c.rawId),
      type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults(),
      response,
    };
  }
  async function enrollPasskey() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    await refresh();
    const s = session;
    const p = await req("/auth/v1/passkeys/registration/options", "POST", {}, s.access_token);
    const options = passkeyOptions(p.options, true);
    options.authenticatorSelection = { ...options.authenticatorSelection, userVerification: "required" };
    const credential = await navigator.credentials.create({ publicKey: options });
    if (session?.user?.id !== s.user.id) throw Error("登录账号已切换，请重新操作。");
    const v = await req(
      "/auth/v1/passkeys/registration/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, true) },
      session.access_token,
    );
    if (!v?.id) throw Error("尚未确认通行密钥已保存。");
    return v;
  }
  async function passkeySession() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    const p = await req("/auth/v1/passkeys/authentication/options", "POST", {}, "");
    const options = passkeyOptions(p.options, false);
    options.userVerification = "required";
    const credential = await navigator.credentials.get({ publicKey: options });
    return req(
      "/auth/v1/passkeys/authentication/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, false) },
      "",
    );
  }
  async function passkeySignIn() {
    const v = await passkeySession();
    clear();
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  return {
    loginDeadline,
    expireLogin,
    pauseLogin,
    resumeWithPassword,
    resumeWithPasskey,
    accountEmail: () => session?.user?.email || "",
    enrollPasskey,
    passkeySignIn,
    canUsePasskeys,
    isVisitDeveloper,
    recoverAccount,
    recoverPassword,
    signIn,
    signUp,
    requestPasswordReset,
    status,
    unlock,
    save,
    sync,
    logout,
    clear,
    visitList,
    visitBind,
    encryptedBackup,
    encryptedPhotos,
    photo,
    changeLoginPassword,
    hasBackupPrecheck,
    readBackup,
    ledgerHistory,
    ledgerVersion,
    warehouse,
    warehouseAccounts,
    readVersion,
    precheckBackup: async (...input) => (await readBackup(...input)).report,
  };
})();
