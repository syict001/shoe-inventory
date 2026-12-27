"use strict";
// data/cloud
const V3Cloud = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co",
    PUBLIC = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
    APP_PAGE = "https://syict001.github.io/shoe-inventory/v3-next/", // 验证邮件和重置邮件点开后回到这里
    IDLE_LIMIT = 3e4, // 连续 30 秒没有任何数据才算断开
    PHOTO_BACKUP_LIMIT = 6e7, // 每个备份文件最多放约 60 MB 照片，再多就分成几个文件，不然手机会吃不消
    BACKUP_LIMIT = 256 * 1024 * 1024,
    PHOTO_FORMAT = "bailing-photos-encrypted-v1";
  let session = null,
    revision = 0,
    sessionDeadline = 0;

  const LOGIN_LOST = "登录已失效，请重新登录。",
    API_ERRORS = {
      invalid_credentials: "邮箱或登录密码不正确",
      email_not_confirmed: "请先验证邮箱",
      email_address_not_authorized: "系统还没有开通对外发邮件，请联系管理员。",
      over_email_send_rate_limit: "邮件发送太频繁，请过一小时再试。",
      user_already_exists: "这个邮箱已经注册过，请直接登录。",
      email_exists: "这个邮箱已经注册过，请直接登录。",
      email_address_invalid: "这个邮箱地址不能用，请检查后再试。",
      signup_disabled: "现在不开放注册，请联系管理员。",
      user_banned: "这个账号已停用，请联系管理员。",
      weak_password: "登录密码太简单，请换一个更长的。",
      same_password: "新旧登录密码不能相同。",
      otp_expired: "邮件链接已失效，请重新申请。",
      bad_jwt: LOGIN_LOST,
      session_not_found: LOGIN_LOST,
      refresh_token_not_found: LOGIN_LOST,
      PGRST301: LOGIN_LOST,
      22023: "服务器没有接受这次的内容，请刷新页面后再试；还不行请联系管理员。",
      25006: "数据库暂时只能看、不能存，请联系管理员。",
      42501: "这个账号没有权限做这项操作，请核对登录的账号。",
      53100: "数据库空间已满，请联系管理员。",
      57014: "服务器处理太慢，请稍后再试。",
    };
  // 服务器给的英文说明店主看不懂，都换成中文；认不出的带上编号，方便查原因
  function apiError(status2, v) {
    const code = String(v?.error_code || v?.code || ""),
      text = v?.msg || v?.message || v?.error_description || "";
    if (/[\u4e00-\u9fff]/.test(text)) return text;
    if (Object.hasOwn(API_ERRORS, code)) return API_ERRORS[code];
    if (status2 === 429) return "请求过于频繁，请稍后重试";
    if (status2 === 401) return LOGIN_LOST;
    if (status2 === 540) return "数据库已暂停，请联系管理员恢复。";
    return "服务器暂时出错，请稍后再试（" + (code || status2) + "）";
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
      throw Error("登录已到期，请重新登录。");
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
        if (r.ok) throw Error("服务器响应异常");
      }
      if (!r.ok) {
        const message = apiError(r.status, v);
        throw Object.assign(Error(message), { status: r.status, loginLost: message === LOGIN_LOST && !!session });
      }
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
    if (v.expires_at && v.expires_in) noteServerTime((v.expires_at - v.expires_in) * 1000); // 登录回应里有服务器时间
    if (!sessionDeadline) sessionDeadline = Date.now() + remember.span();
    session = { ...v, expires_at: Date.now() / 1e3 + Number(v.expires_in || 3600) };
    remember.keep(session);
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
  const renewToken = (token) => req("/auth/v1/token?grant_type=refresh_token", "POST", { refresh_token: token }, "");
  async function refresh(context = sessionIdentity()) {
    requireSession(context);
    const now = Date.now(),
      deadline = context.deadline;
    const expires = 1000 * session.expires_at;
    if (expires < now + 60000 && (expires <= now + 2000 || deadline > now + 60000)) {
      const v = await remember.renew(session, renewToken);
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
  async function unlock(pass, confirm, saved = null) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const first = opening;
    let data;
    try {
      data = await activeRelational().unlock(pass, confirm, saved);
    } catch (err) {
      // 手机输入法常在末尾多加一个空格，看不出来；去掉再试一次
      if (err.wrongKey && pass !== pass.trim()) return unlock(pass.trim(), confirm.trim(), saved);
      // 密码输错先让人重输；本机留的那份对不上，就整本重新下载
      if (!first?.rows.fromCache || opening !== first || (err.wrongKey && ++first.tries < 2)) throw err;
      await ledgerCache.drop(owner);
      opening = null;
      data = await activeRelational().unlock(pass, confirm, saved);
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
    if (remember.on()) return clear(); // 记住了密码：退出只回到登录页，下次点「登录」还能进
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
    await remember.leave();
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
      fresh = await req("/auth/v1/token?grant_type=password", "POST", { email, password: current }, "").catch((err) => {
        throw err.message === API_ERRORS.invalid_credentials ? Error("当前登录密码不正确。") : err;
      });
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
  // 统计画面只有开发者账号能用，服务器会再核对一次
  async function usageAdmin(name, args) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_usage_" + name, "POST", args));
  }
  // 按钮统计自己上传，不排在业务请求里，也不会触发重新登录
  function usageLogin() {
    return session?.access_token && session.user?.id ? { who: session.user.id, token: session.access_token } : null;
  }
  async function visitClear() {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_clear", "POST", {}));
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
  // 先向服务器要好资料，点按钮时直接叫出手机的确认窗口；中间隔着慢网络，苹果手机会不肯弹
  async function preparePasskey() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    await refresh();
    const s = session;
    const p = await req("/auth/v1/passkeys/registration/options", "POST", {}, s.access_token);
    const options = passkeyOptions(p.options, true);
    options.authenticatorSelection = { ...options.authenticatorSelection, userVerification: "required" };
    return { s, p, options };
  }
  async function enrollPasskey({ s, p, options }) {
    if (session?.user?.id !== s.user.id) throw Error("登录账号已切换，请重新操作。");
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
  async function rememberedSignIn() {
    clear();
    const epoch = precheckEpoch,
      v = await remember.resume(renewToken);
    if (!v) return null;
    if (epoch !== precheckEpoch) throw Error("登录已结束，请重新登录。");
    setSession(v);
    return session.user;
  }
  async function unlockRemembered() {
    const saved = await remember.key(session?.user?.id);
    return saved ? unlock("", "", saved) : null;
  }
  async function rememberKey() {
    const now = relational?.unlockKey();
    return !!now?.key && remember.saveKey(session.user.id, now);
  }
  async function recoveryCode(password) {
    const ledger = activeRelational();
    try {
      return await ledger.recoveryCode(password);
    } catch (err) {
      if (err.wrongKey && password !== password.trim()) return ledger.recoveryCode(password.trim());
      throw err;
    }
  }
  async function passkeySignIn() {
    const v = await passkeySession();
    clear();
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  return {
    rememberedSignIn,
    unlockRemembered,
    rememberKey,
    recoveryCode,
    loginDeadline,
    expireLogin,
    pauseLogin,
    resumeWithPassword,
    resumeWithPasskey,
    accountEmail: () => session?.user?.email || "",
    // 账号编号的摘要，用来认账号，不泄露编号
    async accountMark() {
      const id = session?.user?.id;
      if (!id) return "";
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)));
      return id === session?.user?.id ? Array.from(hash, (x) => x.toString(16).padStart(2, "0")).join("") : "";
    },
    preparePasskey,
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
    visitClear,
    usageAdmin,
    usageLogin,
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

// data/demo-ledger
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

// domain/money
const cents = (n) => Math.round(Number(n) * 100),
  yuan = (n) => n / 100,
  sumC = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0),
  // 只建一次：客户对账一次要转几十万个日期，每次新建很慢
  shanghaiDay = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }),
  fdate = (value) => {
    const t = new Date(value);
    return Number.isNaN(+t) ? "" : shanghaiDay.format(t);
  };

// app/state
const businessListOrders = new Map();

const ff = (n) => formatFinanceCents(n);

("use strict");

("use strict");

const CASH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const BUSINESS_TIMEZONE = "Asia/Shanghai";

const businessDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const readOnlyFinanceState = { tab: "receivables", when: "today", search: "", flowKind: "all", from: "", to: "" };

const readOnlyFinanceTabs = Object.freeze({
  receivables: "客户欠款",
  payables: "待付货款",
  refunds: "待退款",
  unconfirmed: "退款待核",
  flows: "收付流水",
  profit: "毛利",
});

const root = document.getElementById("app"),
  nav = document.getElementById("nav"),
  dlg = document.getElementById("detail");

let d,
  screen = "home",
  mode = "gate",
  saving = !1,
  cloudBlocked = !1;

// 客户欠款、待付货款、按月对账各自的筛选、排序和展开了哪几家
const debtListState = {
  sale: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
  purchase: { filter: "open", page: 1, sort: "debt", direction: -1, open: new Set() },
};

const monthlyStatementUI = {
  month: "",
  side: "customer",
  customer: { page: 1, sort: "closing", direction: -1, open: new Set() },
  supplier: { page: 1, sort: "closing", direction: -1, open: new Set() },
};

let navSession = "",
  navState = null,
  navClosePending = null,
  draftTouched = false;

const screenNames = new Set([
  "home",
  "purchase",
  "sale",
  "ship",
  "stock",
  "stockboxes",
  "return",
  "finance",
  "customers",
  "suppliers",
  "records",
  "mall",
]);

let shipFilterKey = "all";

root.addEventListener("input", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

root.addEventListener("change", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

window.addEventListener("popstate", (ev) => {
  if (mode === "gate" || !navSession) return;
  const previous = navState,
    target = ev.state;
  if (!target || target.shoeNav !== navSession || !screenNames.has(target.screen)) {
    if (previous && screen !== "home") {
      navWrite(previous);
      if (!saving) route("home");
    }
    return;
  }
  const pending = navClosePending;
  navClosePending = null;
  if (!saving && !pending && target.screen !== screen && offerSupplierWorkDraftBeforeLeave(() => history.back())) {
    navWrite(previous || navSnapshot());
    return;
  }
  if (saving || (!pending && target.screen !== screen && !mayLeaveDraft())) {
    navWrite(previous || navSnapshot());
    if (saving) appAlert("正在保存，请稍候再返回。", "note");
    return;
  }
  if (!pending && dlg.open && !["detail", "zoom", "wheel"].includes(target.layer) && !mayLeaveDialog()) {
    navWrite(previous || navSnapshot("detail"));
    return;
  }
  navState = target;
  const wheel = document.getElementById("shoeSelectWheel");
  if (wheel?.open && target.layer !== "wheel") wheel.close();
  const zoom = document.getElementById("textZoom");
  if (zoom?.open && target.layer !== "zoom" && target.layer !== "wheel") zoom.close();
  if (dlg.open && target.layer !== "detail" && target.layer !== "zoom" && target.layer !== "wheel") {
    if (pending === "detail") {
      navWrite(navSnapshot("detail", target.depth + 1));
      return;
    }
    if (returnToManagement()) {
      navWrite(navSnapshot("detail", target.depth + 1)); // 手机返回键也先回到管理
      return;
    }
    dlg.close();
  }
  if (
    (target.layer === "wheel" && !wheel?.open) ||
    (target.layer === "zoom" && !zoom?.open) ||
    (target.layer === "detail" && !dlg.open)
  ) {
    navWrite({ ...target, layer: "" }, true);
  }
  if (pending && target.screen !== screen) {
    navWrite(navSnapshot("", target.depth + 1)); // 刚关弹窗就切了页：留在新页，不带回去
  } else if (target.screen !== screen) {
    filter = target.filter || "all";
    shipFilterKey = target.shipFilter || "all";
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    route(target.screen, true);
  } else if (screen === "records" && target.filter !== filter) {
    // Closing a picker popped the old URL state, not a user request to restore the old selection.
    if (pending === "wheel") navWrite({ ...target, filter }, true);
    else {
      filter = target.filter || "all";
      render();
    }
  } else if (screen === "ship" && (target.shipFilter || "all") !== shipFilterKey) {
    // 滚轮关闭也会走到这里，要留住刚选的状态
    if (pending === "wheel") navWrite({ ...target, shipFilter: shipFilterKey }, true);
    else {
      shipFilterKey = target.shipFilter || "all";
      render();
    }
  } else if (screen === "return" && (target.returnFilter || "pending") !== returnView) {
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    render();
  }
});

navigationDialog(dlg, "detail");

const e = (s) =>
    String(s != null ? s : "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  fmt = (n) => "¥" + money(n).toFixed(2),
  dt = (x) =>
    beijingDateKey(x) ? beijingClock(x).toISOString().slice(0, 19).replace("T", " ") + "（北京时间）" : "日期未记录",
  items = [
    ["home", "⌂", "首页"],
    ["purchase", "↓", "进货"],
    ["sale", "＋", "销售"],
    ["ship", "⇢", "发货"],
    ["stock", "▤", "库存"],
    ["return", "↶", "退货"],
    ["finance", "¥", "对账"],
  ],
  // use 是按钮的固定编号（见 data/usage-buttons.js），改名字、换语言都不要改它
  btn = (use, label2, action, cls = "secondary") =>
    '<button type="button"' +
    (use ? ' data-use="' + use + '"' : "") +
    ' class="' +
    cls +
    '" data-action="' + e(action) + '">' + e(label2) + "</button>";

let loginDeadlineTimer = 0;

const warehouseDesk = { busy: false, enabled: false, version: 0, checkedAt: 0, syncedAt: 0, error: "", problems: [] };

// 客户商城：最近一次读到的展示商品和客户订单
const mallDesk = {
  loaded: false,
  busy: false,
  error: "",
  seen: "",
  readAt: 0,
  revision: 0,
  sentOpen: null, // 上次告诉客户页面的是开还是关
  items: [],
  orders: [],
  tab: "orders",
};

let warehouseSnapshot = null,
  warehouseLoading = false,
  warehouseConfirming = false;

// data/warehouse-auth
const warehouseAuth = (() => {
  function makeWarehouseAuth({ url, key, request = fetch }) {
    let token = "",
      appearanceUid = "";
    async function post(path, body, bearer = "") {
      const response = await request(url + path, {
        method: "POST",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
      }).catch(() => {
        throw Object.assign(Error("连不上服务器，请检查网络后再试。"), { offline: true });
      });
      if (!response.ok) throw Object.assign(new Error("库房请求未通过"), { status: response.status });
      return response.status === 204 ? null : response.json();
    }
    async function login(username, password) {
      const name = username.trim().toLowerCase();
      if (!name || !password) throw Error("请输入用户名和密码。");
      if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)) throw Error("用户名或密码不正确。");
      token = "";
      appearanceUid = "";
      let bearer = "",
        verifiedUid = "";
      try {
        const session = await post("/auth/v1/token?grant_type=password", {
          email: "warehouse-prod." + name + "@accounts.invalid",
          password,
        });
        bearer = session?.access_token;
        verifiedUid = session?.user?.id || "";
        if (!bearer || (await post("/rest/v1/rpc/inventory_v3_wh_prod_session", {}, bearer)) !== true)
          throw Error("denied");
      } catch (e) {
        if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
        if (e.offline) throw e;
        throw Error(e.status === 429 ? "尝试次数太多，请稍后重试。" : "用户名或密码不正确。可以勾「显示密码」核对。");
      }
      token = bearer;
      appearanceUid = verifiedUid;
    }
    async function logout() {
      const bearer = token;
      token = "";
      appearanceUid = "";
      if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
    }
    async function rpc(name, args) {
      if (!["read", "ship_logistics", "evidence", "search_logistics"].includes(name)) throw Error("不支持的库房操作。");
      if (!token) throw Error("请重新登录。");
      try {
        return await post("/rest/v1/rpc/inventory_v3_wh_prod_" + name, args, token);
      } catch (error) {
        if ([401, 403].includes(error.status)) {
          await logout();
          throw Error("库房账号已退出，请重新登录。");
        }
        throw error;
      }
    }
    const usageLogin = () => (token && appearanceUid ? { who: appearanceUid, token } : null);
    return { login, logout, rpc, usageLogin, active: () => !!token, appearanceUid: () => (token ? appearanceUid : "") };
  }

  return makeWarehouseAuth({
    url: "https://pswtuqtasfkthpahyudq.supabase.co",
    key: "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
  });
})();

const warehouseLogisticsFields = [
  ["carrier", "物流公司", 80],
  ["tracking_no", "物流单号", 80],
  ["freight_fen", "实际运费（元）", 11, "decimal"],
  ["courier_name", "快递员姓名", 60],
  ["courier_phone", "快递员电话", 40, "tel"],
];

const testOwnerApiUrl = "https://pswtuqtasfkthpahyudq.supabase.co",
  testOwnerApiKey = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";

// settings/appearance-store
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

// settings/setup
const appearanceGuestIdKey = "bailing:appearance:v1:test:guest-session";

let appearanceAccountUid = "",
  appearanceAccountKind = "",
  appearanceActiveGuestKey = "";

const appearanceStorage = (kind) => {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

const personalAppearance = appearancePreferences.createAppearanceController({
  accountStorage: appearanceStorage("local"),
  guestStorage: appearanceStorage("session"),
  getAccountUid: () =>
    appearanceAccountKind === "warehouse" ? warehouseAuth.appearanceUid?.() || null : appearanceAccountUid || null,
  matchMedia: typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : undefined,
  onChange: applyAppearance,
});

const appearanceThemes = Object.freeze({
  "gray-white": "灰白",
  green: "绿色",
  blue: "蓝色",
  "minimal-white": "黑白",
  dark: "深色",
});

const managementSymbols = Object.freeze({
  customer: ["#246cce", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
  supplier: ["#a44d13", "M3 9l9-5 9 5-9 5-9-5v7l9 5 9-5V9 M12 14v7"],
  recipient: ["#197a65", "M12 21s6-5 6-10a6 6 0 1 0-12 0c0 5 6 10 6 10z M12 9a2 2 0 1 0 0 4 2 2 0 1 0 0-4"],
  receipt: ["#6960c9", "M6 3h12v18l-3-2-3 2-3-2-3 2V3 M9 8h6 M9 12h6"],
  ticketOrder: ["#6960c9", "M7 5H5v16h14V5h-2 M8 3h8v5H8z M8 12h8 M8 16h5"],
  ticketIntake: ["#197a65", "M4 12h16v8H4z M9 16h6 M12 3v7 M9 7l3 3 3-3"],
  ticketSale: ["#a44d13", "M3 9h10l1 11H2z M5 9V7a3 3 0 0 1 6 0v2 M15 12h7 M19 9l3 3-3 3"],
  ticketPick: ["#246cce", "M6 3h12v18H6z M9 8l1 1 2-2 M14 8h2 M9 13l1 1 2-2 M14 13h2 M9 18h7"],
  ticketShip: [
    "#176785",
    "M2 6h12v11H2z M14 10h4l4 4v3h-8 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M5 3h6",
  ],
  ticketReturn: ["#a63f60", "M9 5 4 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4"],
  money: ["#246cce", "M4 6h16v12H4z M4 10h16 M7 14h4"],
  language: ["#246cce", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-4 4-4 14 0 18 M12 3c4 4 4 14 0 18"],
  help: ["#6960c9", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01"],
  appearance: ["#626d7a", "M4 4h16v12H4z M8 21h8 M12 16v5 M7 8h10 M7 11h7"],
  sound: ["#bc4160", "M4 10h4l5-4v12l-5-4H4z M16 9c2 2 2 4 0 6 M18 7c4 3 4 7 0 10"],
  user: ["#616975", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
});

const helpVisibilityKey = "bailing-v3-test-show-help";

const managementLanguages = Object.freeze({ zh: ["zh-CN", "中文"], en: ["en", "English"], ja: ["ja", "日本語"] });

const testManagementScroll = createTestManagementScrollLock(document.body, window);

restoreHelpVisibility(document.body);

testSaleTextSize(document.body);

document.getElementById("sessionPreferences").onclick = openSessionPreferences;

new MutationObserver((records) => {
  if (
    records.some((r) =>
      r.type === "attributes"
        ? r.target.tagName === "DIALOG"
        : [...r.addedNodes, ...r.removedNodes].some(
            (n) => n.nodeType === 1 && (n.matches("dialog") || n.querySelector("dialog")),
          ),
    )
  )
    testManagementScroll.sync();
}).observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true, childList: true });

dlg.addEventListener("close", () => {
  if (dlg.open) return;
  dlg.oncancel = null;
  if (managementReturn?.reopen) returnToManagement();
  managementReturn = null;
});

// app/clock-check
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

// app/sync-loop
const saleTicketPreviewBusy = new WeakSet();
let statementNamesWatch = null; // 客户对账名字按宽度省略，全程只用这一个监听
let firstSaleTicketOwner = false; // 当前账号是不是带初始票头的那一个

let syncing = !1,
  syncPending = null,
  pendingRefresh = !1,
  stockQuery = emptyStockQuery();

(setInterval(() => syncCloud(!0), 5e3),
  setInterval(() => void warehouseDeskTick(), 2e3),
  setInterval(() => void mallTick(), 3e3),
  document.addEventListener("visibilitychange", () => {
    document.hidden || (syncCloud(!0), checkClock());
  }),
  void checkClock(),
  setInterval(() => document.hidden || checkClock(), 30 * 60e3),
  window.addEventListener("online", () => syncCloud(!0)),
  dlg.addEventListener("close", () => syncCloud(!0)),
  (document.getElementById("account").onclick = async () => {
    if (!(saving || syncing)) {
      if (unsavedEntry() && !appConfirm("当前单据尚未保存，退出会丢弃已填的内容。确定退出吗？")) return;
      const leftDraft = unsavedEntry();
      if (mode === "preview") {
        if (previewHasRecords() && !appConfirm("试用时录的单没有保存，退出后就没有了。确定退出？")) return;
        try {
          await V3Cloud.logout();
        } catch (err) {}
        authGate();
        return;
      }
      if (mode === "cloud") {
        if (
          (cloudBlocked || !leftDraft) &&
          !appConfirm(
            cloudBlocked
              ? "此次操作尚未确认保存，退出前建议同步。仍要退出？"
              : remember.on()
                ? "确定退出？"
                : "退出后，要重新输入密码才能进来。确定退出？",
          )
        )
          return;
        try {
          await V3Cloud.logout();
        } catch (e2) {
          V3Cloud.clear();
        }
      }
      authGate();
    }
  }),
  window.addEventListener("beforeunload", (ev) => {
    (saving || previewHasRecords() || unsavedEntry() || (mode !== "gate" && dialogUnsaved())) &&
      (ev.preventDefault(), (ev.returnValue = ""));
  }));

let cartonColorSerial = 0;

// shared/wheel-sound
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

// pages/purchase-party-picker
let stockDetailsOpen = false;

const basePartyPicker = partyPicker,
  baseWirePartyPicker = wirePartyPicker;

partyPicker = function (buy) {
  if (!buy) return basePartyPicker(false);
  return (
    '<div class="party-picker purchase-party-picker"><div class="purchase-supplier-current"><label for="partyInput">供货商</label>' +
    '<input id="partyInput" name="party" required autocomplete="off" maxlength="120" placeholder="点选供货商，或手填名称">' +
    '<button data-use="purchase.supplierHistory" type="button" class="secondary" data-purchase-supplier-history disabled>交易记录</button></div>' +
    '<div class="purchase-supplier-bar"><div data-purchase-suppliers role="group" aria-label="选择供货商"></div></div>' +
    '<div class="meta" data-purchase-supplier-contact style="margin:6px 0 0;overflow-wrap:anywhere" aria-live="polite" hidden></div>' +
    "</div>"
  );
};

wirePartyPicker = function (form, buy) {
  if (!buy) return baseWirePartyPicker(form, false);
  const input = form.elements.party,
    host = form.querySelector("[data-purchase-suppliers]"),
    history = form.querySelector("[data-purchase-supplier-history]"),
    contactBox = form.querySelector("[data-purchase-supplier-contact]");
  // 订货可向尚无库存的现有供货商下单；停用的仍不供选择。
  const all = orderedSuppliers(d.suppliers),
    suppliers = all.filter((p) => !p.inactive_at);
  // 测试版才加载供货商分组。
  const shortcuts = suppliers.filter((p) => saleSupplierShortcut(p.id, p.name));
  // 进货标签使用已登记的完整名称，不改变原有顺序、ID 或回填逻辑。
  const byId = new Map(suppliers.map((s) => [String(s.id), s]));
  host.classList.add("supplier-picker-shared");
  host.innerHTML = supplierPickerMarkup(
    "purchase",
    shortcuts.map((p) => ({ id: p.id, name: p.name })),
    '<button data-use="purchase.supplierOther" type="button" class="secondary supplier-picker-other" data-purchase-supplier-other aria-haspopup="dialog" aria-label="其他供应商">其他 ▾</button>',
  );
  // 独立隐藏选项只用于现有滚轮，不改变收集与保存原有供货商名称的控件。
  const picker = document.createElement("select");
  picker.hidden = true;
  picker.setAttribute("aria-hidden", "true");
  host.append(picker);
  const active = () => {
    const matches = d.suppliers.filter((s) => s.name === input.value.trim());
    return matches.length === 1 ? matches[0] : null; // 历史同名时不猜交易记录归属。
  };
  function paint() {
    // 保留手填、新名称与旧草稿恢复；仅状态指示跟随现有输入值。
    const selected = active();
    history.disabled = !selected;
    const selectable = selected && !selected.inactive_at ? selected : null; // 停用商可核历史，不显示为选中采购商。
    input.title = input.value;
    // 供货商自己的资料，和店主的收货资料是两回事；没填就直说，不拿收货资料代替。
    const rows = selected
      ? [
          ["联系人", selected.contact],
          ["电话", selected.phone],
          ["地址", selected.address],
        ]
      : [];
    contactBox.innerHTML = rows
      .map(
        ([name, value]) =>
          "<div><span>" +
          name +
          "</span>：" +
          (value ? '<span translate="no">' + e(value) + "</span>" : "<span>未填写</span>") +
          "</div>",
      )
      .join("");
    contactBox.hidden = !selected;
    supplierPickerPaintPurchase(host, selectable?.id || "", selectable?.name || "");
  }
  function chooseSupplier(selected) {
    // 两个选择入口都回填完整原名，交易记录和必填验证继续走原事件。
    if (!selected) return;
    const live = d.suppliers.find((s) => String(s.id) === String(selected.id) && !s.inactive_at);
    if (!live) return; // 旧快捷标签也不可选择另一设备刚停用的供货商。
    input.value = live.name;
    draftTouched = true;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  picker.addEventListener("change", () => {
    // 确认时再次确认没有在别处停用该供货商。
    const selected = d.suppliers.find((s) => String(s.id) === picker.value && !s.inactive_at);
    chooseSupplier(selected);
  });
  host.addEventListener("click", (ev) => {
    const more = ev.target.closest("[data-purchase-supplier-other]");
    if (more) {
      // 订货不按库存筛选；重新打开时只保留当前可用分组，避免读到超过同步期的资料。
      const eligible = orderedSuppliers(d.suppliers).filter(
        (p) => !p.inactive_at && !saleSupplierShortcut(p.id, p.name),
      );
      picker.replaceChildren(...eligible.map((p) => new Option(p.name, p.id)));
      picker.selectedIndex = eligible.findIndex((p) => p.name === input.value.trim());
      openShoeSelect(picker, { title: interfaceLanguage.translate("其他供应商"), search: true, trigger: more });
      return;
    }
    const b = ev.target.closest("[data-purchase-supplier-id]"),
      selected = b && byId.get(b.dataset.purchaseSupplierId);
    chooseSupplier(selected);
  });
  input.addEventListener("input", paint);
  input.addEventListener("change", paint);
  history.onclick = () => {
    const p = active();
    if (p) showPurchaseSupplierHistory(p);
  };
  wireSaleSupplierHold(form);
  paint();
  // Pending purchase drafts restore their form values after initial wiring.
  Promise.resolve().then(() => {
    if (form.isConnected) paint();
  });
};

// pages/form-events
const SUPPLIER_ORDER_DEFAULT_FOOTER = "整箱按每箱双数配货；散双按行内双数。";

document.addEventListener(
  "submit",
  (ev) => {
    const more =
      ev.target.matches?.("form#entry[data-purchase-stage=order]") && ev.target.querySelector(".purchase-more-info");
    if (
      more &&
      (more.querySelector("input[type=file]")?.files?.length ||
        [...more.querySelectorAll("input,select,textarea")].some((el) => el.willValidate && !el.validity.valid))
    )
      more.open = true;
  },
  true,
);

document.addEventListener(
  "change",
  (ev) => {
    if (ev.target.id !== "interfaceLanguage") return;
    queueMicrotask(() => document.querySelector("[data-purchase-more-summary]")?.paintPurchaseMoreLabel?.());
  },
  true,
);

document.addEventListener(
  "beforeinput",
  (ev) => {
    const input = ev.target;
    if (input.matches?.("[data-phone-limit]") && ev.inputType?.startsWith("insert"))
      rejectOverlongPhone(ev, input, ev.data);
  },
  true,
);

document.addEventListener(
  "paste",
  (ev) => {
    const input = ev.target;
    if (input.matches?.("[data-phone-limit]")) rejectOverlongPhone(ev, input, ev.clipboardData?.getData("text/plain"));
  },
  true,
);

for (const type of ["input", "change", "focusin"])
  document.addEventListener(type, (ev) => {
    const input = ev.target;
    if (!input.matches?.("[data-phone-limit]")) return;
    syncPhoneDial(input);
    if (type !== "focusin")
      input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]").hidden =
        phoneDigits(input.value) <= MOBILE_PHONE_MAX || input.value === input.dataset.phoneOriginal;
  });

const paintUnscopedMatrixCustomerPrices = paintMatrixCustomerPrices;

paintMatrixCustomerPrices = function paintExperienceMatrixCustomerPrices(lines) {
  const form = lines.closest("form"),
    name = String(form?.elements.party?.value || "").trim();
  const id = form?.saleCustomerSelection?.name === name ? form.saleCustomerSelection.id : undefined;
  const identity = JSON.stringify([name, id]);
  let cache = lines._matrixPriceHistory;
  if (
    !cache ||
    cache.data !== d ||
    cache.identity !== identity ||
    cache.customers !== d.customers ||
    cache.sales !== d.sales ||
    cache.saleLines !== d.sale_lines ||
    cache.variants !== d.variants
  ) {
    let customer = null,
      selectionRequired = false;
    try {
      if (name) customer = resolveSaleCustomer(d, name, id);
    } catch {
      selectionRequired = true;
    }
    // The existing history aggregator resolves a name within its customer list.
    // Pass only the already validated exact customer; never search all same names.
    const index = customer ? matrixCustomerPriceOrders({ ...d, customers: [customer] }, name) : new Map();
    lines._matrixPriceHistory = cache = {
      data: d,
      name,
      identity,
      index,
      selectionRequired,
      customers: d.customers,
      sales: d.sales,
      saleLines: d.sale_lines,
      variants: d.variants,
    };
  }
  const hint = form?.querySelector("[data-matrix-history-customer-hint]");
  if (hint) {
    const text = cache.selectionRequired ? interfaceLanguage.translate("请选择客户列表中的具体客户后查看成交价。") : "";
    hint.hidden = !text;
    if (hint.textContent !== text) hint.textContent = text;
  }
  paintUnscopedMatrixCustomerPrices(lines);
};

document.addEventListener(
  "invalid",
  (ev) => {
    const extra = ev.target.closest?.(".sale-entry-extras");
    if (extra) extra.open = true;
  },
  true,
);

window.visualViewport?.addEventListener("resize", paintSaleKeyboardFooter);

window.addEventListener("resize", paintSaleKeyboardFooter);

document.addEventListener("focusin", paintSaleKeyboardFooter);

document.addEventListener("focusout", () => queueMicrotask(paintSaleKeyboardFooter));

document.addEventListener("click", (ev) => {
  const form = ev.target.closest?.("form#entry.sale-entry");
  if (!form) return;
  for (const menu of form.querySelectorAll(".sale-row-more[open]"))
    if (!menu.contains(ev.target) || ev.target.closest("button")) menu.open = false;
});

document.addEventListener("click", (ev) => {
  const trigger = ev.target.closest?.("form#entry.sale-entry [data-sku-picker]");
  if (!trigger) return;
  const modal = document.getElementById("shoeSelectWheel"),
    list = document.getElementById("shoeWheelList");
  if (!modal?.open || !list) return;
  const full = document.createElement("p");
  full.className = "sale-sku-full-option";
  full.setAttribute("aria-live", "polite");
  full.setAttribute("translate", "no");
  document.getElementById("shoeWheelHelp")?.before(full);
  const paint = () => {
    const value = list.querySelector('[aria-selected="true"] .wheel-face')?.textContent || "";
    if (full.textContent !== value) full.textContent = value;
    full.hidden = !value;
  };
  const observer = new MutationObserver(paint);
  observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
  paint();
  modal.addEventListener(
    "close",
    () => {
      observer.disconnect();
      full.remove();
    },
    { once: true },
  );
});

document.addEventListener(
  "change",
  (ev) => {
    const form = ev.target.closest?.("form#entry.sale-entry");
    if (form)
      queueMicrotask(() => {
        if (form.isConnected) paintSaleContactDisclosure(form, ev.target.name === "party");
      });
    if (ev.target.id === "interfaceLanguage")
      queueMicrotask(() => paintSaleContactDisclosure(document.querySelector("form#entry.sale-entry")));
  },
  true,
);

document.addEventListener(
  "input",
  (ev) => {
    const form = ev.target.closest?.("form#entry.sale-entry");
    if (form)
      queueMicrotask(() => {
        if (form.isConnected) paintSaleContactDisclosure(form);
      });
  },
  true,
);

document.addEventListener(
  "submit",
  (ev) => {
    const details = ev.target.matches?.("form#entry.sale-entry") && ev.target.querySelector(".sale-contact-details");
    if (details) details.open = true;
  },
  true,
);

document.addEventListener(
  "invalid",
  (ev) => {
    const details = ev.target.closest?.(".sale-contact-details");
    if (details) details.open = true;
  },
  true,
);

// shared/dialog-keyboard
// 手机键盘弹出时，把正在填的弹窗缩到键盘上方，列表照样能看、能滑、能点
function fitDialogToKeyboard() {
  const view = window.visualViewport,
    active = document.activeElement,
    kept = document.querySelector("dialog.keyboard-open[open]"), // 点选列表时输入框会先失焦，这时不能动，不然会点错行
    typing = active?.matches?.("input:not([type=range],[type=checkbox],[type=radio],[type=file]),textarea"),
    up = view && window.innerHeight - view.height > 120 && (view.scale || 1) < 1.1,
    target = up ? (typing && active.closest("dialog[open]")) || kept : null;
  for (const other of document.querySelectorAll("dialog.keyboard-open"))
    if (other !== target) other.classList.remove("keyboard-open");
  if (!target) return;
  target.style.setProperty("--keyboard-top", Math.round(view.offsetTop) + 6 + "px");
  target.style.setProperty("--keyboard-room", Math.round(view.height) - 12 + "px");
  target.classList.add("keyboard-open");
}

window.visualViewport?.addEventListener("resize", fitDialogToKeyboard);

window.visualViewport?.addEventListener("scroll", fitDialogToKeyboard);

document.addEventListener("focusin", fitDialogToKeyboard);

// pages/list-state
let matrixFacetLedger = null,
  matrixFacetIndex = new Map();

const matrixField = (row, name) => row.querySelector("[name=" + name + "]");

const matrixScope = (row) =>
  ["sale_model", "supplier_id", "sale_color", "condition"].map((n) => matrixField(row, n).value);

const matrixOption = (el, value) => {
  if (value && ![...el.options].some((x) => x.value === value)) el.add(new Option(value, value));
  el.value = value;
};

let customerListFilter = "all";

let supplierListFilter = "all";

const customerStarOrderSteps = [3, 10, 25, 50],
  customerStarAmountSteps = [100000, 500000, 1500000, 5000000];

const partyPageState = { customers: 0, suppliers: 0 };

const WAREHOUSE_PICKING_STAMP = "出库专用章";

const WAREHOUSE_PICKING_FONT = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';

let returnView = "pending",
  returnPageNo = 1;

let filter = "all";

const recordDateKey = beijingDateKey;

// app/click-actions
watchDialogEdits(); // 要排在下面这些关闭动作的前面

// 只是看看的窗口（原单、详情、收款记录等，标了 data-view-only），点其他地方就关，等于点「关闭」。
// 要填写或确认的窗口没有这个标记，免得误触丢内容。
{
  let from = null; // 手指按下的位置也要在外面，拖动选字或滚动后松手不算
  const outside = (ev) => {
    if (!dlg.querySelector("[data-view-only]")) return false;
    const box = dlg.getBoundingClientRect();
    if (ev.clientX < box.left || ev.clientX > box.right || ev.clientY < box.top || ev.clientY > box.bottom) return true;
    // 原单：单子旁边的空白也算外面，单子本身和按钮不算
    return (
      !!dlg.querySelector("#saleReceipt") && !ev.target.closest("#saleReceipt,button,a,input,select,textarea,label")
    );
  };
  dlg.addEventListener("pointerdown", (ev) => {
    from = outside(ev) ? [ev.clientX, ev.clientY] : null;
  });
  dlg.addEventListener("click", (ev) => {
    const start = from;
    from = null;
    if (!start || ev.detail > 1 || !outside(ev) || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 10)
      return;
    if ([...dlg.querySelectorAll("input,textarea")].some((x) => x.type !== "hidden" && x.value)) return; // 正在填写
    dlg.querySelector('[data-action="close"]')?.click();
  });
}

dlg.addEventListener("close", () => document.documentElement.removeAttribute("data-print-pdf"));

(dlg.addEventListener("cancel", (ev) => {
  saving && ev.preventDefault();
}),
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.go) {
      if (b.closest("#nav") && b.dataset.go === screen) return;
      if (b.dataset.go === "ship" && !saving) shipFilterKey = "all";
      route(b.dataset.go);
      return;
    }
    const a = b.dataset.action;
    if (!a || ["add", "remove", "add-box", "box-pick"].includes(a)) return;
    if (mode === "warehouse" && a === "wh-shipment-history") {
      if (!saving) {
        shipFilterKey = "已发货";
        route("ship");
      }
      return;
    }
    if (
      mode === "warehouse" &&
      !["close", "back", "home-stock", "ship-pending", "stock-boxes", "stock-sizes"].includes(a)
    ) {
      if (a.startsWith("wh-stock:")) warehouseStockDetail(a.slice(9));
      else if (a.startsWith("wh-pick:")) warehousePickDetail(a.slice(8));
      else if (a.startsWith("wh-ship:")) await warehouseShip(a.slice(8), b);
      return;
    }
    if (a === "back") {
      appBack();
      return;
    }
    if (a === "close") {
      if (saving) {
        appAlert("正在保存，请稍候再返回。", "note");
        return;
      }
      if (returnToManagement()) return;
      dlg.close();
      return;
    }
    if (a === "home-stock") {
      if (!saving) stockQuery = emptyStockQuery();
      route("stock");
      return;
    }
    if (a === "return-review") {
      route("return", false, "review");
      return;
    }
    if (a === "ship-pending") {
      if (!saving) shipFilterKey = "pending";
      route("ship");
      return;
    }
    if (a === "stock-boxes") {
      route("stockboxes");
      return;
    }
    if (a === "stock-sizes") {
      route("stock");
      return;
    }
    if (a === "login-password") {
      openPasswordChange();
      return;
    }
    if (a === "enable-cloud") {
      openEnableCloud();
      return;
    }
    if (a.startsWith("wh-resolve:")) {
      await resolveWarehouseProblem(a.slice(11));
      return;
    }
    if (a === "backup") {
      try {
        const { revision, rest, absent } = await downloadEncryptedBackup();
        if (rest.length) openPhotoBackup(revision, rest, absent);
        else if (absent) appAlert(backupLacksPhotos(absent), "error");
        else appAlert("已请求下载加密备份，账目和照片都在里面。请妥善保管原加密密码。", "ok");
      } catch (err) {
        appAlert(err.message);
      }
      return;
    }
    if (a === "finance") {
      route("finance");
      return;
    }
    if (a === "return-new") {
      newReturnDialog();
      return;
    }
    if (a === "visit-private") {
      V3Visit.open();
      return;
    }
    if (a === "customers" || a === "suppliers") {
      route(a);
      if (dlg.open && screen === a && !saving) dlg.close();
      return;
    }
    if (a.startsWith("records")) {
      ((filter = a.split("-")[1] || "all"), route("records"));
      return;
    }
    const [t, x, y] = a.split(":");
    if (t === "mall" || t.startsWith("mall-")) {
      mallAction(t, x, b);
      return;
    }
    if (t === "logistics") {
      openLogistics(x);
      return;
    }
    if (t === "cancel-sale") {
      cancelSaleDialog(x);
      return;
    }
    if (t === "supplier-work-draft") {
      if (saving) return;
      const draft = supplierWorkDrafts(d).find((row) => row.id === x);
      if (!draft) {
        appAlert("草稿不存在，请刷新。");
        return;
      }
      const proceed = () => {
        entry(true, null, draft);
        window.scrollTo(0, 0);
      };
      if (!offerSupplierWorkDraftBeforeLeave(proceed)) proceed();
      return;
    }
    if (t === "supplier-receiving-settings") {
      openSupplierReceivingSettings();
      return;
    }
    if (t === "saved-supplier-order") {
      openSavedSupplierOrder(x);
      return;
    }
    if (t === "delete-pending-purchase") {
      deletePendingPurchase(x);
      return;
    }
    if (t === "purchase-list") {
      if (saving || !mayLeaveDraft()) return;
      draftTouched = false;
      entry(true);
      window.scrollTo(0, 0);
      return;
    }
    if (t === "pending-purchase") {
      if (saving || !mayLeaveDraft()) return;
      const pending = purchaseDrafts(d).find((r) => r.id === x);
      if (pending) {
        draftTouched = false;
        entry(true, pending);
        window.scrollTo(0, 0);
      }
      return;
    }
    if (t === "supplier-payments") {
      showSupplierPaymentHistory(x);
      return;
    }
    if (t === "void-purchase") {
      openVoidPurchase(x);
      return;
    }
    if (t === "edit-purchase-note") {
      editPurchaseCorrection(x);
      return;
    }
    if (t === "adjust-stock-lot") {
      openStockAdjustment(x);
      return;
    }
    if (t === "shoe-category") {
      editShoeCategory(x);
      return;
    }
    if (t === "related-docs") {
      showRelatedDocumentRows(x, y);
      return;
    }
    if (t === "detail") {
      b.closest("#records") ? showRecordOverview(x, y) : showDetail(x, y);
      return;
    }
    if (t === "receipt") {
      showBusinessReceipt(x, y);
      return;
    }
    if (t === "receipt-print" || t === "receipt-pdf") {
      // 同一张单两种出法：小票黑白不带章，PDF 保留红章；样式见 13-ticket-print.css
      document.documentElement.toggleAttribute("data-print-pdf", t === "receipt-pdf");
      window.print();
      return;
    }
    if (t === "partynew") {
      partyEditor(x);
      return;
    }
    if (t === "customer-transactions") {
      openCustomerOrderHistory("", { customerId: x });
      return;
    }
    if (t === "partyview") {
      partyDetail(x, y);
      return;
    }
    if (t === "partyedit") {
      partyEditor(x, y);
      return;
    }
    if (t === "customer-state") {
      customerStateDialog(x, y);
      return;
    }
    if (t === "supplier-state") {
      supplierStateDialog(x, y);
      return;
    }
    if (t === "customer") {
      partyEditor("customers", x);
      return;
    }
    if (t === "edit-sale") {
      pendingSaleEditor(x);
      return;
    }
    if (t === "address") {
      appAlert("请在客户管理修改常用地址；已开单地址不会改变。如需更正，请取消后重新开单。", "note");
      return;
    }
    if (t === "notify") {
      if (!get(d, "sales", x).delivery_address) {
        appAlert("这张单没有收货地址。请在客户管理补好地址，再取消并重新开单。");
        return;
      }
      warehouseReminder(x);
      return;
    }
    if (t === "ship") {
      confirmShipment(x);
      return;
    }
    if (t === "return-edit") {
      newReturnDialog(x);
      return;
    }
    if (t === "return-withdraw") {
      if (
        appConfirm(
          returnActionLabel(
            "撤回这张退货单？记录会保留，释放可退数量和退款额度，不改变库存或实际退款。",
            "Withdraw this return? The record will be kept. Return quantity and planned refund allowance will be released; stock and cash will not change.",
            "この返品を取り消しますか？履歴は残ります。返品可能数と返金可能額は戻り、在庫や実際の返金は変わりません。",
          ),
        )
      )
        await act(
          () => withdrawPendingReturn(d, x),
          null,
          () => {
            if (dlg.open) showDetail("return", x);
          },
        );
      return;
    }
    if (t === "return-keep") {
      returnDifferenceDialog(x);
      return;
    }
    if (t === "return-unkeep") {
      openOpeningReason(
        "撤销退货差额",
        "撤销原因",
        (reason) => voidReturnDifference(d, x, reason),
        () => showDetail("return", x),
      );
      return;
    }
    if (t === "refund") {
      refundDialog(x);
      return;
    }
    if (
      (t === "approve" && appConfirm("确认收到鞋？会回补折价库存，不会登记退款。") && act(() => decide(d, x, !0)),
      t === "reject" && appConfirm("确认拒绝？") && act(() => decide(d, x, !1)),
      t === "wechat")
    ) {
      warehouseReminder(x);
      return;
    }
    if (t === "shipment-no-copy") {
      copyShipmentNumber(x, b);
      return;
    }
  }));

if (typeof window.__bailingSplitState === "undefined") authGate();
