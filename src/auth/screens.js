"use strict";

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
    (document.getElementById("cloudStatus").textContent = ""),
    V3Demo.clear(),
    (root.innerHTML =
      '<section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><form id="loginForm"><label>邮箱<input name="email" type="email" required autocomplete="username"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="register">注册账号</button><button type="button" class="secondary" id="forgotPassword">忘记登录密码</button><button type="button" class="secondary" id="passkeyLogin" hidden>通行密钥登录</button></div></form><p class="meta" id="authMsg" role="status"></p></section>'));
  const f = document.getElementById("loginForm"),
    msg = document.getElementById("authMsg"),
    busy = async (fn) => {
      f.querySelectorAll("button,input").forEach((x) => (x.disabled = !0));
      msg.textContent = "正在连接…";
      const progress = (event) => (msg.textContent = downloadText(event));
      document.addEventListener("bailing-download", progress);
      try {
        await fn();
      } catch (e2) {
        msg.textContent = e2.message;
      } finally {
        document.removeEventListener("bailing-download", progress);
        f.querySelectorAll("button,input").forEach((x) => (x.disabled = !1));
      }
    };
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
    '"></label><label>登录密码<input name="password" type="password" required minlength="8" autocomplete="new-password"></label><label>确认登录密码<input name="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></label><button type="submit">注册</button></form><p class="meta" id="signupMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';
  const f = document.getElementById("signupForm"),
    msg = document.getElementById("signupMsg"),
    back = document.getElementById("backLogin");
  ((back.onclick = authGate),
    (f.onsubmit = async (ev) => {
      if ((ev.preventDefault(), f.elements.password.value !== f.elements.confirmPassword.value)) {
        msg.textContent = "两次密码不一致";
        return;
      }
      ((ev.submitter.disabled = !0), (back.disabled = !0));
      try {
        (await V3Cloud.signUp(f.elements.email.value.trim(), f.elements.password.value),
          (msg.textContent = "已提交注册，请查收验证邮件。验证后返回 V3 登录。"));
      } catch (e2) {
        msg.textContent = e2.message;
      } finally {
        ((ev.submitter.disabled = !1), (back.disabled = !1));
      }
    }));
}

function forgotPasswordGate(email) {
  root.innerHTML =
    '<section class="panel auth-panel"><h1>忘记登录密码</h1><p class="meta">这里只能重置登录密码。数据加密密码无法找回。</p><form id="forgotForm"><label>邮箱<input name="email" type="email" required autocomplete="email" value="' +
    e(email) +
    '"></label><button type="submit">发送重置邮件</button></form><p class="meta" id="forgotMsg" role="status"></p><button type="button" class="secondary" id="backLogin">返回登录</button></section>';
  const f = document.getElementById("forgotForm"),
    msg = document.getElementById("forgotMsg"),
    submit = f.querySelector("button");
  document.getElementById("backLogin").onclick = authGate;
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    msg.textContent = "正在连接…";
    try {
      await V3Cloud.requestPasswordReset(f.elements.email.value.trim());
      msg.textContent = "如果这个邮箱注册过，很快会收到重置邮件。请点邮件里的链接设置新密码。"; // 不透露邮箱是否注册过
    } catch (err) {
      msg.textContent = err.message || "请求失败，请稍后重试。";
    } finally {
      submit.disabled = false;
    }
  };
}

function passwordFormMarkup() {
  return '<form class="change-login-form"><label>当前登录密码<input name="oldPassword" type="password" required autocomplete="current-password"></label><label>新登录密码<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"></label><label>再次输入新登录密码<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label><p class="meta" role="status"></p><button type="submit">更改登录密码</button></form>';
}

function bindPasswordForm(form) {
  const status = form.querySelector("[role=status]");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const current = form.elements.oldPassword.value,
      next = form.elements.newPassword.value;
    if (next.length < 12) {
      status.textContent = "新登录密码至少 12 位。";
      return;
    }
    if (next !== form.elements.confirmPassword.value) {
      status.textContent = "两次输入的新登录密码不一致。";
      return;
    }
    if (next === current) {
      status.textContent = "新旧登录密码不能相同。";
      return;
    }
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    lockUI(true);
    try {
      await V3Cloud.changeLoginPassword(current, next);
      form.reset();
      status.textContent = "登录密码已更改。";
    } catch (err) {
      status.textContent = err.message || "修改未确认，请重试。";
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
    '<p class="meta">只想先看看，可以试用。试用时录的单不会保存。</p><div class="actions"><button class="secondary" type="button" id="continueNewShop">先试用，不保存</button><button class="secondary" type="button" id="exitNewShop">退出</button><span id="visitPrivateEntry"></span></div></section>';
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
    '<form id="enableCloudForm"><label>数据加密密码（至少 12 位）<input name="key1" type="password" minlength="12" required autocomplete="new-password"></label><label>再输一次数据加密密码<input name="key2" type="password" minlength="12" required autocomplete="new-password"></label><label style="display:flex;align-items:center;gap:8px"><input name="kept" type="checkbox" required style="width:22px;height:22px;min-height:0;margin:0;flex:none"><span>我已经把加密密码抄下来了</span></label><p class="meta" role="status"></p><button type="submit">' +
    e(action) +
    "</button></form>"
  );
}

function wireEnableCloudForm(form) {
  const msg = form.querySelector("[role=status]");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    if (form.elements.key1.value.length < 12 || form.elements.key1.value !== form.elements.key2.value) {
      msg.textContent = "加密密码至少 12 位，且两次输入须一致。";
      return;
    }
    if (!form.elements.kept.checked) {
      msg.textContent = "请先把加密密码抄下来，再打勾。";
      return;
    }
    lockUI(true);
    msg.textContent = "正在保存到数据库…";
    try {
      if ((await V3Cloud.status()) !== false) throw Error("此账号已有云端账套，请退出后重新登录解锁。");
      const data = await V3Cloud.unlock(form.elements.key1.value, form.elements.key2.value, blankData());
      form.reset();
      if (dlg.open) dlg.close();
      startWork("cloud", data);
    } catch (err) {
      msg.textContent = err.message || "尚未启用云端保存。";
    } finally {
      lockUI(false);
    }
  };
}

function openPasswordChange() {
  if (saving || !["preview", "cloud"].includes(mode)) return;
  dlg.innerHTML = '<div class="row"><h2>更改登录密码</h2>' + btn("关闭", "close") + "</div>" + passwordFormMarkup();
  bindPasswordForm(dlg.querySelector(".change-login-form"));
  dlg.open || dlg.showModal();
}

function openEnableCloud() {
  if (saving || mode !== "preview") return;
  dlg.innerHTML =
    '<div class="row"><h2>启用云端保存</h2>' +
    btn("关闭", "close") +
    '</div><p class="meta">正式账套不会带入这次试用的客户、库存或订单。加密密码请妥善保存，忘记后无法解密账套。</p>' +
    enableCloudForm("启用云端保存");
  wireEnableCloudForm(dlg.querySelector("form"));
  dlg.open || dlg.showModal();
}

function unlockGate(exists) {
  if (exists === "legacy") {
    root.innerHTML =
      '<section class="panel auth-panel"><h1>检测到旧版云端资料</h1><p class="notice">旧版数据加密格式及业务结构不同，暂未迁移。为防止旧数据被误认为丢失，系统不会自动创建空白资料。</p><p><a href="https://syict001.github.io/shoe-inventory/">返回旧版查看资料</a></p><button id="legacyBack" class="secondary">返回登录</button><button class="secondary" id="legacyNew">另建 V3 空白账套</button><span id="visitPrivateEntry"></span></section>';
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
    '<button type="submit" style="margin-top:12px">进入云端系统</button></form><p class="meta" id="unlockMsg" role="status"></p><div class="actions"><button class="secondary" id="backAuth">返回登录</button><span id="visitPrivateEntry"></span></div></section>';
  const f = document.getElementById("unlockForm"),
    msg = document.getElementById("unlockMsg");
  ((f.onsubmit = async (ev) => {
    var _a, _b;
    ev.preventDefault();
    const b = ev.submitter;
    ((b.disabled = !0), (document.getElementById("backAuth").disabled = !0), (msg.textContent = "正在读取并解密…"));
    const progress = (event) => (msg.textContent = downloadText(event));
    document.addEventListener("bailing-download", progress);
    try {
      const data = await V3Cloud.unlock(
        f.elements.pass.value,
        ((_a = f.elements.confirmPass) == null ? void 0 : _a.value) || "",
        blankData(),
      );
      startWork("cloud", data);
    } catch (e2) {
      const reason = String(e2?.message || "").trim();
      msg.textContent = interfaceLanguage.translate(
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
