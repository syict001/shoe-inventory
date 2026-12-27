"use strict";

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
