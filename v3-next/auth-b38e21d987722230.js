"use strict";
// auth/passkey-and-expiry
function passkeyFriendlyError(err) {
  if (err?.name === "NotAllowedError" || err?.name === "AbortError")
    return "通行密钥验证取消或未完成。也可以用密码登录。";
  if (err?.name === "InvalidStateError") return "这台设备可能已开通过通行密钥，请试试用它登录。";
  return err?.message || "暂时无法使用通行密钥。";
}

function showPasskeySetup(visible) {
  const b = document.getElementById("passkeySetup");
  if (!b) return;
  b.hidden = !(visible && V3Cloud.canUsePasskeys());
  b.onclick = openPasskeySetup;
}

function openPasskeySetup() {
  if (saving || !V3Cloud.canUsePasskeys()) return;
  dlg.innerHTML =
    '<div class="row"><h2>开通通行密钥</h2>' +
    btn("passkey.close", "关闭", "close") +
    '</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。不开通也能一直用密码登录。</p><button data-use="passkey.create" id="createPasskey" type="button" disabled>开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';
  const b = dlg.querySelector("#createPasskey"),
    status = dlg.querySelector("#passkeySetupStatus");
  let ready = null;
  const prepare = async () => {
    b.disabled = true;
    ready = null;
    try {
      ready = await V3Cloud.preparePasskey();
      return true;
    } catch (err) {
      if (status.isConnected) showMessage(status, passkeyFriendlyError(err));
      return false;
    } finally {
      b.disabled = false;
    }
  };
  b.onclick = async () => {
    if (!ready) {
      showMessage(status, "正在准备…");
      if (await prepare()) showMessage(status, "已准备好，请再点一次「开通通行密钥」。", "note");
      return;
    }
    const request = ready;
    ready = null; // 每份资料只能用一次
    b.disabled = true;
    showMessage(status, "请在手机上确认…");
    try {
      await V3Cloud.enrollPasskey(request);
      if (!status.isConnected) return;
      showMessage(status, "已开通。下次可以用通行密钥登录。");
      b.hidden = true;
    } catch (err) {
      if (!status.isConnected) return;
      showMessage(
        status,
        err?.name === "NotAllowedError" || err?.name === "AbortError"
          ? "手机没有完成开通。苹果手机请先在「设置」里打开 iCloud「密码与钥匙串」，再试一次。也可以继续用密码登录。"
          : passkeyFriendlyError(err),
      );
      void prepare();
    } finally {
      b.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
  showMessage(status, "正在准备…");
  void prepare().then((ok) => ok && status.isConnected && showMessage(status, ""));
}

function cancelLoginDeadlineTimer() {
  clearTimeout(loginDeadlineTimer);
  const note = document.getElementById("loginDeadlineNote");
  if (note) note.hidden = true;
}

function checkLoginDeadline() {
  cancelLoginDeadlineTimer();
  const deadline = V3Cloud.loginDeadline();
  if (!deadline) return;
  const remaining = deadline - Date.now();
  const note = document.getElementById("loginDeadlineNote");
  if (remaining <= 0) {
    if (saving || syncing) {
      loginDeadlineTimer = setTimeout(checkLoginDeadline, 250);
      return;
    }
    if (mode === "cloud" || mode === "preview") {
      lockLogin();
      return;
    }
    V3Cloud.expireLogin();
    authGate();
    const status = document.getElementById("authMsg");
    if (status) showMessage(status, "本次登录已满 1 小时，请重新登录。");
    return;
  }
  if (remaining <= 120000 && note) {
    showMessage(note, "登录即将到期，到时输入登录密码就能接着用。", "note");
  }
  loginDeadlineTimer = setTimeout(checkLoginDeadline, Math.max(1, remaining > 120000 ? remaining - 120000 : remaining));
}

function loginLocked() {
  return !!document.getElementById("loginLock");
}

// 登录到期时盖住整个页面，不丢正在填的单；同一账号重新登录后回到原处。
function lockLogin(lost = false) {
  if (loginLocked()) return;
  V3Cloud.pauseLogin();
  const lock = document.createElement("dialog");
  lock.id = "loginLock";
  lock.style.cssText = "width:100vw;height:100vh;max-width:none;max-height:none;margin:0;border:0;border-radius:0";
  lock.innerHTML =
    '<form class="panel" style="max-width:440px;margin:15vh auto 0"><h1>' +
    (lost ? "需要重新登录" : "登录已到期") +
    "</h1><p>" +
    (lost
      ? "这次登录已失效，可能是改过密码，或在别处退出了。输入登录密码就能接着用，正在填的内容还在。"
      : "已登录满 1 小时。输入登录密码就能接着用，正在填的内容还在。") +
    '</p><p class="meta">' +
    e(V3Cloud.accountEmail()) +
    '</p><label>登录密码<input name="password" type="password" required autocomplete="current-password"></label><p role="status" class="meta"></p><div class="actions"><button data-use="relogin.submit" type="submit">继续使用</button>' +
    (V3Cloud.canUsePasskeys()
      ? '<button data-use="relogin.passkey" type="button" class="secondary" data-lock-passkey>通行密钥登录</button>'
      : "") +
    '<button data-use="relogin.exit" type="button" class="secondary" data-lock-exit>退出账号</button></div></form>';
  const form = lock.querySelector("form"),
    status = lock.querySelector("[role=status]"),
    buttons = [...lock.querySelectorAll("button")];
  const giveUp = setTimeout(leave, 8 * 3600000); // 太久没人回来就彻底退出
  function close() {
    clearTimeout(giveUp);
    lock.close();
    lock.remove();
  }
  function leave() {
    close();
    if (dlg.open) dlg.close();
    const wheel = document.getElementById("shoeSelectWheel");
    if (wheel?.open) wheel.close();
    authGate();
  }
  async function resume(login) {
    if (buttons[0].disabled) return;
    buttons.forEach((b) => (b.disabled = true));
    showMessage(status, "正在登录…");
    try {
      await login();
      close();
      checkLoginDeadline();
      void syncCloud();
    } catch (err) {
      showMessage(status, err.message || "登录失败，请重试。");
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  form.onsubmit = (ev) => {
    ev.preventDefault();
    void resume(() => V3Cloud.resumeWithPassword(form.elements.password.value));
  };
  const passkey = lock.querySelector("[data-lock-passkey]");
  if (passkey)
    passkey.onclick = () =>
      resume(async () => {
        try {
          await V3Cloud.resumeWithPasskey();
        } catch (err) {
          throw Error(passkeyFriendlyError(err));
        }
      });
  lock.querySelector("[data-lock-exit]").onclick = () => {
    if (appConfirm("退出后，没保存的内容会丢失。确定退出？")) leave();
  };
  lock.addEventListener("cancel", (ev) => ev.preventDefault());
  document.body.append(lock);
  interfaceLanguage.watch(lock);
  lock.showModal();
}

async function completeCloudSignIn(user) {
  checkLoginDeadline();
  startPersonalAppearance(user?.id || null);
  const download = startLedgerDownload(user?.id);
  if (await download.exists) unlockGate(true, download);
  else newShopGate();
  showPasskeySetup(true);
}

// 账本在后台下载。只要确定账套存在（这台设备打开过，或整本已经开始下载），就先让店主输加密密码，不用干等。
// 数据没有下完、没有解锁之前不会进入系统，所以不会出现不完整的库存和欠款。
function startLedgerDownload(owner) {
  const download = { owner, ready: false, failed: false, exists: null, wait: null, retry: null };
  let started;
  const seen = new Promise((done) => (started = () => done(true)));
  download.retry = () => {
    download.ready = download.failed = false;
    download.wait = V3Cloud.status().then((exists) => ((download.ready = true), exists));
    download.wait.catch(() => (download.failed = true)); // 错误在解锁画面上显示
    return download.wait;
  };
  document.addEventListener("bailing-download", started, { once: true });
  download.exists = Promise.race([ledgerOpenedBefore(owner) ? true : seen, download.retry()]).finally(() =>
    document.removeEventListener("bailing-download", started),
  );
  return download;
}

// 只记“这个账号在这台设备打开过账套”，不含任何账目；记不住就照旧等下载完
function ledgerMarkName(owner) {
  return "bailing-ledger-opened:" + owner;
}

function ledgerOpenedBefore(owner) {
  try {
    return !!owner && localStorage.getItem(ledgerMarkName(owner)) === "1";
  } catch (_) {
    return false;
  }
}

function markLedgerOpened(owner, opened = true) {
  try {
    if (!owner) return;
    if (opened) localStorage.setItem(ledgerMarkName(owner), "1");
    else localStorage.removeItem(ledgerMarkName(owner));
  } catch (_) {}
}

// auth/screens
function authGate() {
  leavePersonalAppearance();
  delete document.body.dataset.warehouse;
  warehouseSnapshot = null;
  void warehouseAuth.logout();
  Object.assign(warehouseDesk, { enabled: false, version: 0, checkedAt: 0, syncedAt: 0, error: "", problems: [] });
  document.getElementById("testOwnerManage")?.remove();
  V3Cloud.clear();
  cancelLoginDeadlineTimer();
  document.body.dataset.uiShellPage = "auth";
  document.body.dataset.uiBusinessList = "0";
  showPasskeySetup(false);
  (V3Visit.hide(),
    (mode = "gate"),
    resetNavigation(),
    (d = null),
    (nav.hidden = !0),
    (document.getElementById("account").hidden = !0),
    showCloudStatus(""),
    V3Demo.clear(),
    (root.innerHTML =
      '<section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><form id="loginForm"><label>邮箱<input name="email" type="email" required autocomplete="username"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><div class="actions"><button data-use="login.submit" type="submit">登录</button><button data-use="login.register" type="button" class="secondary" id="register">注册账号</button><button data-use="login.forgot" type="button" class="secondary" id="forgotPassword">忘记登录密码</button><button data-use="login.passkey" type="button" class="secondary" id="passkeyLogin" hidden>通行密钥登录</button></div></form><p class="meta" id="authMsg" role="status"></p></section>'));
  const f = document.getElementById("loginForm"),
    msg = (addPasswordToggle(f), document.getElementById("authMsg")),
    warmed = { at: 0 },
    busy = async (fn) => {
      f.querySelectorAll("button,input").forEach((x) => (x.disabled = !0));
      showMessage(msg, "正在连接…");
      const progress = (event) => showMessage(msg, downloadText(event));
      document.addEventListener("bailing-download", progress);
      try {
        await fn();
      } catch (e2) {
        showMessage(msg, e2.message);
      } finally {
        document.removeEventListener("bailing-download", progress);
        f.querySelectorAll("button,input").forEach((x) => (x.disabled = !1));
      }
    };
  f.addEventListener("focusin", () => warmServer(warmed));
  ((f.onsubmit = (ev) => {
    (ev.preventDefault(),
      busy(async () => {
        await completeCloudSignIn(await V3Cloud.signIn(f.elements.email.value.trim(), f.elements.password.value));
      }));
  }),
    (document.getElementById("passkeyLogin").hidden = !V3Cloud.canUsePasskeys()),
    (document.getElementById("passkeyLogin").onclick = () =>
      busy(async () => {
        try {
          await completeCloudSignIn(await V3Cloud.passkeySignIn());
        } catch (err) {
          throw Error(passkeyFriendlyError(err));
        }
      })),
    (document.getElementById("forgotPassword").onclick = () => forgotPasswordGate(f.elements.email.value)),
    (document.getElementById("register").onclick = () => registerGate(f.elements.email.value)));
  mountGuestEntry(f, busy);
  mountLoginIssueLink();
}

// 填账号密码时先和服务器连好，点登录就不用再等握手。不带账号，也不看结果；连不上不影响登录。
function warmServer(warmed) {
  if (Date.now() - warmed.at < 60000) return;
  warmed.at = Date.now();
  const server = document.querySelector("link[data-warm-server]")?.href;
  if (server) void fetch(server + "auth/v1/health", { mode: "no-cors", credentials: "omit", cache: "no-store" }).catch(() => {});
}

function downloadText(event) {
  const { detail } = event;
  return (
    interfaceLanguage.translate("正在下载账本…") +
    " " +
    (detail.percent === undefined ? (detail / 1e6).toFixed(1) + " MB" : detail.percent + "%")
  );
}

function mountGuestEntry(form, busy) {
  // 免登录体验：读写公开的共享测试账套，与正式账套完全分开。
  const b = document.createElement("button"),
    p = document.createElement("p");
  b.type = "button";
  b.dataset.use = "login.guest";
  b.className = "secondary";
  b.id = "guestEntry";
  b.textContent = "免登录体验";
  p.className = "meta";
  p.textContent = "免登录体验使用公开的测试数据，所有人都能看到和修改，请勿填写真实客户资料。";
  b.onclick = () =>
    busy(async () => {
      startWork("demo", await V3Demo.sync());
      startPersonalAppearance(null);
    });
  const w = document.createElement("button");
  w.type = "button";
  w.dataset.use = "login.warehouse";
  w.className = "secondary";
  w.id = "warehouseEntry";
  w.textContent = "库房登录";
  w.onclick = warehouseLogin;
  form.querySelector(".actions").append(w, b);
  form.after(p);
}

function registerGate(email) {
  root.innerHTML =
    '<section class="panel auth-panel"><h1>注册账号</h1><form id="signupForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="' +
    e(email) +
    '"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button data-use="login.signup" type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button data-use="login.backFromSignup" type="button" class="secondary" id="backLogin">返回登录</button></section>';
  const f = document.getElementById("signupForm"),
    msg = (addPasswordToggle(f), document.getElementById("signupMsg")),
    back = document.getElementById("backLogin");
  ((back.onclick = authGate),
    (f.onsubmit = async (ev) => {
      if ((ev.preventDefault(), f.elements.password.value !== f.elements.confirmPassword.value)) {
        showMessage(msg, "两次密码不一致");
        return;
      }
      ((ev.submitter.disabled = !0), (back.disabled = !0));
      try {
        (await V3Cloud.signUp(f.elements.email.value.trim(), f.elements.password.value),
          showMessage(msg, "已提交注册，请查收验证邮件。验证后返回 V3 登录。"));
      } catch (e2) {
        showMessage(msg, e2.message);
      } finally {
        ((ev.submitter.disabled = !1), (back.disabled = !1));
      }
    }));
}

function forgotPasswordGate(email) {
  root.innerHTML =
    '<section class="panel auth-panel"><h1>忘记登录密码</h1><p class="meta">这里只能重置登录密码。数据加密密码无法找回。</p><form id="forgotForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="' +
    e(email) +
    '"></label><button data-use="login.sendReset" type="submit">发送重置邮件</button></form><p class="meta" id="forgotMsg" role="status"></p><button data-use="login.backFromReset" type="button" class="secondary" id="backLogin">返回登录</button></section>';
  const f = document.getElementById("forgotForm"),
    msg = document.getElementById("forgotMsg"),
    submit = f.querySelector("button");
  document.getElementById("backLogin").onclick = authGate;
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    showMessage(msg, "正在连接…");
    try {
      await V3Cloud.requestPasswordReset(f.elements.email.value.trim());
      showMessage(msg, "如果这个邮箱注册过，很快会收到重置邮件。请点邮件里的链接设置新密码。", "note"); // 不透露邮箱是否注册过
    } catch (err) {
      showMessage(msg, err.message || "请求失败，请稍后重试。");
    } finally {
      submit.disabled = false;
    }
  };
}

/** 密码看不见容易输错：每张有密码的表单都能勾「显示密码」核对。 */
function addPasswordToggle(form) {
  const fields = [...form.querySelectorAll("input[type=password]")];
  if (!fields.length || form.querySelector("[data-show-password]")) return;
  const label = document.createElement("label");
  label.className = "show-password";
  label.innerHTML = '<input data-use="login.showPassword" type="checkbox" data-show-password><span>显示密码</span>';
  label.firstElementChild.onchange = (ev) => {
    for (const field of fields) field.type = ev.target.checked ? "text" : "password";
  };
  fields.at(-1).closest("label").after(label);
  for (const field of fields) {
    field.autocapitalize = "none"; // 显示出来以后，手机键盘也不要自动改大写、改字
    field.spellcheck = false;
    field.setAttribute("autocorrect", "off");
  }
}

function passwordFormMarkup() {
  return '<form class="change-login-form" novalidate><label>当前登录密码<input name="oldPassword" type="password" required autocomplete="current-password"></label><label>新登录密码（至少 12 位）<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"></label><label>再次输入新登录密码<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button data-use="password.submit" type="submit">更改登录密码</button></form>';
}

function bindPasswordForm(form) {
  const status = form.querySelector("[role=status]");
  addPasswordToggle(form);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const current = form.elements.oldPassword.value,
      next = form.elements.newPassword.value;
    if (!current) {
      showMessage(status, "请输入当前登录密码。");
      form.elements.oldPassword.focus();
      return;
    }
    if (next.length < 12) {
      showMessage(status, "新登录密码至少 12 位。");
      form.elements.newPassword.focus();
      return;
    }
    if (next !== form.elements.confirmPassword.value) {
      showMessage(status, "两次输入的新登录密码不一致。");
      return;
    }
    if (next === current) {
      showMessage(status, "新旧登录密码不能相同。");
      return;
    }
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    showMessage(status, "正在更改…");
    lockUI(true);
    try {
      await V3Cloud.changeLoginPassword(current, next);
      form.reset();
      showMessage(status, "登录密码已更改，下次用新密码登录。");
    } catch (err) {
      showMessage(status, err.message || "修改未确认，请重试。");
    } finally {
      submit.disabled = false;
      lockUI(false);
    }
  };
}

function newShopGate() {
  mode = "gate";
  resetNavigation();
  root.innerHTML =
    '<section class="panel auth-panel"><h1>第一次使用</h1><p>先设一个<b>数据加密密码</b>，以后打开账本要用。它和登录密码不是同一个。</p><p class="notice"><b>请抄下来收好。</b>忘记后谁也打不开账本，也没有办法找回。</p>' +
    enableCloudForm("开始使用") +
    '<p class="meta">只想先看看，可以试用。试用时录的单不会保存。</p><div class="actions"><button data-use="login.trial" class="secondary" type="button" id="continueNewShop">先试用，不保存</button><button data-use="login.exitNewShop" class="secondary" type="button" id="exitNewShop">退出</button><span id="visitPrivateEntry"></span></div></section>';
  wireEnableCloudForm(root.querySelector("#enableCloudForm"));
  document.getElementById("continueNewShop").onclick = () => {
    if (!saving) startWork("preview", blankData());
  };
  document.getElementById("exitNewShop").onclick = async () => {
    if (saving) return;
    try {
      await V3Cloud.logout();
    } catch (err) {}
    authGate();
  };
  V3Visit.offer();
}

function enableCloudForm(action) {
  return (
    '<form id="enableCloudForm"><label>数据加密密码（至少 12 位）<input name="key1" type="password" minlength="12" required autocomplete="new-password"></label><label>再输一次数据加密密码<input name="key2" type="password" minlength="12" required autocomplete="new-password"></label><label style="display:flex;align-items:center;gap:8px"><input name="kept" type="checkbox" required style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>我已经把加密密码抄下来了</span></label><p class="meta" role="status"></p><button data-use="login.createLedger" type="submit">' +
    e(action) +
    "</button></form>"
  );
}

function wireEnableCloudForm(form) {
  addPasswordToggle(form);
  const msg = form.querySelector("[role=status]");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    if (form.elements.key1.value.length < 12 || form.elements.key1.value !== form.elements.key2.value) {
      showMessage(msg, "加密密码至少 12 位，且两次输入须一致。");
      return;
    }
    if (!form.elements.kept.checked) {
      showMessage(msg, "请先把加密密码抄下来，再打勾。");
      return;
    }
    lockUI(true);
    showMessage(msg, "正在保存到数据库…");
    try {
      if ((await V3Cloud.status()) !== false) throw Error("此账号已有云端账套，请退出后重新登录解锁。");
      const data = await V3Cloud.unlock(form.elements.key1.value, form.elements.key2.value, blankData());
      form.reset();
      if (dlg.open) dlg.close();
      startWork("cloud", data);
    } catch (err) {
      showMessage(msg, err.message || "尚未启用云端保存。");
    } finally {
      lockUI(false);
    }
  };
}

function openPasswordChange() {
  if (saving || !["preview", "cloud"].includes(mode)) return;
  dlg.innerHTML = '<div class="row"><h2>更改登录密码</h2>' + btn("password.close", "关闭", "close") + "</div>" + passwordFormMarkup();
  bindPasswordForm(dlg.querySelector(".change-login-form"));
  dlg.open || dlg.showModal();
}

function openEnableCloud() {
  if (saving || mode !== "preview") return;
  dlg.innerHTML =
    '<div class="row"><h2>启用云端保存</h2>' +
    btn("enableCloud.close", "关闭", "close") +
    '</div><p class="meta">正式账套不会带入这次试用的客户、库存或订单。加密密码请妥善保存，忘记后无法解密账套。</p>' +
    enableCloudForm("启用云端保存");
  wireEnableCloudForm(dlg.querySelector("form"));
  dlg.open || dlg.showModal();
}

function unlockGate(exists, download) {
  if (exists === "legacy") {
    root.innerHTML =
      '<section class="panel auth-panel"><h1>检测到旧版云端资料</h1><p class="notice">旧版数据加密格式及业务结构不同，暂未迁移。为防止旧数据被误认为丢失，系统不会自动创建空白资料。</p><p><a href="https://syict001.github.io/shoe-inventory/">返回旧版查看资料</a></p><button data-use="login.legacyBack" id="legacyBack" class="secondary">返回登录</button><button data-use="login.legacyNew" class="secondary" id="legacyNew">另建 V3 空白账套</button><span id="visitPrivateEntry"></span></section>';
    document.getElementById("legacyBack").onclick = () => {
      V3Cloud.clear();
      authGate();
    };
    document.getElementById("legacyNew").onclick = () => {
      if (appConfirm("确认另建空白 V3 账套？旧版数据不会被删除，也不会自动导入。")) unlockGate(false);
    };
    V3Visit.offer();
    return;
  }
  root.innerHTML =
    '<section class="panel auth-panel"><h1>解锁云端资料</h1><p class="meta">' +
    (exists ? "请输入之前设置的加密密码。" : "首次使用新版，请设置独立数据加密密码，忘记后无法恢复。") +
    '</p><form id="unlockForm"><label>数据加密密码<input name="pass" type="password" minlength="12" ' +
    'required autocomplete="off"></label>' +
    (exists
      ? ""
      : '<label>确认数据加密密码<input name="confirmPass" type="password" minlength="12" required autocomplete="off"></label>') +
    '<button data-use="login.unlock" type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button data-use="login.backFromUnlock" class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';
  const f = document.getElementById("unlockForm"),
    msg = document.getElementById("unlockMsg");
  addPasswordToggle(f);
  if (download && !download.ready) watchLedgerDownload(f, msg, download);
  ((f.onsubmit = async (ev) => {
    var _a, _b;
    ev.preventDefault();
    const b = ev.submitter;
    ((b.disabled = !0), (document.getElementById("backAuth").disabled = !0), showMessage(msg, "正在读取并解密…"));
    const progress = (event) => showMessage(msg, downloadText(event));
    document.addEventListener("bailing-download", progress);
    try {
      if (download && !download.ready) {
        showMessage(msg, "正在下载账本…");
        const found = await (download.failed ? download.retry() : download.wait);
        if (!f.isConnected) return; // 已换成别的画面
        if (!found) {
          leaveMissingLedger(download);
          return;
        }
        showMessage(msg, "正在读取并解密…");
      }
      const data = await V3Cloud.unlock(
        f.elements.pass.value,
        ((_a = f.elements.confirmPass) == null ? void 0 : _a.value) || "",
        blankData(),
      );
      if (!f.isConnected) return; // 已退出或换了账号
      startWork("cloud", data);
      markLedgerOpened(download?.owner);
    } catch (e2) {
      const reason = String(e2?.message || "").trim();
      showMessage(
        msg,
        !reason || e2?.name === "OperationError" || e2?.name === "DataError"
          ? "无法解密资料，请核对数据加密密码。"
          : reason,
      );
    } finally {
      (document.removeEventListener("bailing-download", progress),
        (b.disabled = !1),
        (_b = document.getElementById("backAuth")) == null || _b.removeAttribute("disabled"));
    }
  }),
    (document.getElementById("backAuth").onclick = () => {
      (V3Cloud.clear(), authGate());
    }),
    V3Visit.offer());
}

// 账本还在后台下载时显示进度；下完就收起，出错留在画面上，再点一次「进入云端系统」会重新下载
function watchLedgerDownload(form, msg, download) {
  const progress = (event) => showMessage(msg, downloadText(event));
  document.addEventListener("bailing-download", progress);
  showMessage(msg, "正在下载账本…");
  const idle = () => form.isConnected && !form.querySelector("[type=submit]").disabled;
  download.wait
    .then(
      (found) => {
        if (!idle()) return;
        if (found) showMessage(msg, "");
        else leaveMissingLedger(download);
      },
      (err) => idle() && showMessage(msg, err.message || "连接异常"),
    )
    .finally(() => document.removeEventListener("bailing-download", progress));
}

// 这台设备以前打开过，但云端已经没有这个账套了
function leaveMissingLedger(download) {
  markLedgerOpened(download.owner, false);
  newShopGate();
}
