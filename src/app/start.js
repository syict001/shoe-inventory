"use strict";

function initShoeInstall() {
  const b = document.getElementById("installShoeApp");
  let deferred = null;
  const installed = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const t = (a, b, c) =>
    document.documentElement.lang.startsWith("ja") ? c : document.documentElement.lang.startsWith("en") ? b : a;
  function refresh() {
    b.hidden = installed();
    b.textContent = t("添加桌面图标", "Add to home screen", "ホーム画面に追加");
  }
  b.setAttribute("translate", "no");
  refresh();
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferred = ev;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    refresh();
  });
  document.getElementById("interfaceLanguage").addEventListener("change", refresh);
  b.addEventListener("click", async () => {
    if (deferred) {
      const prompt = deferred;
      deferred = null;
      try {
        await prompt.prompt();
        await prompt.userChoice;
        refresh();
        return;
      } catch (err) {}
    }
    const ua = navigator.userAgent,
      wx = /MicroMessenger/i.test(ua),
      ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (wx)
      appAlert(
        t(
          "请点微信右上角菜单，选择在浏览器打开，再添加到主屏幕。苹果用 Safari，安卓用 Chrome 或系统浏览器。",
          "Open the WeChat menu and choose Open in Browser, then add to your home screen. Use Safari on iPhone or Chrome on Android.",
          "WeChat の右上メニューからブラウザで開き、ホーム画面へ追加してください。",
        ),
        "note",
      );
    else if (ios)
      appAlert(
        t(
          "在 Safari 点分享按钮 → 添加到主屏幕 → 添加。以后点桌面图标直接打开，没有浏览器的网址栏。第一次从图标打开要重新登录。",
          "In Safari, tap Share → Add to Home Screen → Add. Sign in again the first time you open it from the icon.",
          "Safari の共有 → ホーム画面に追加 → 追加。アイコンから初めて開くときは、もう一度ログインしてください。",
        ),
        "note",
      );
    else
      appAlert(
        t(
          "安卓 Chrome：点右上角 ⋮ → 安装应用 或 添加到主屏幕。电脑 Chrome/Edge：打开浏览器菜单，选择安装应用（如支持）。",
          "Android Chrome: menu ⋮ → Install app or Add to Home screen. Desktop Chrome/Edge: use the browser’s Install option if available.",
          "Android Chrome：メニュー ⋮ → アプリをインストール、またはホーム画面に追加。",
        ),
        "note",
      );
  });
}

async function passwordRecovery() {
  const p = new URLSearchParams(location.hash.slice(1));
  let token = p.get("access_token") || "";
  history.replaceState(null, "", location.pathname);
  root.innerHTML =
    '<section class="panel auth-panel"><h1>重置登录密码</h1><p class="meta" id="recoveryMsg" role="status">正在核对邮件链接…</p><form id="recoveryForm" hidden><p>账号：<b data-recovery-email></b></p><label>新密码<input name="nextPassword" required minlength="12" type="password" autocomplete="new-password"></label><label>再输一次<input name="repeatPassword" required minlength="12" type="password" autocomplete="new-password"></label><button data-use="login.savePassword" type="submit">保存新密码</button></form><a data-use="login.backFromRecovery" href="./">返回登录</a></section>';
  const f = document.getElementById("recoveryForm"),
    msg = document.getElementById("recoveryMsg");
  addPasswordToggle(f);
  if (!token) {
    showMessage(msg, "邮件链接已失效，请重新申请。");
    return;
  }
  let account;
  try {
    const user = await V3Cloud.recoverAccount(token);
    account = user.id;
    f.querySelector("[data-recovery-email]").textContent = user.email;
  } catch (_) {
    showMessage(msg, "无法验证邮件链接，请重新申请。");
    return;
  }
  showMessage(msg, "请设置至少 12 位的新登录密码。", "note");
  f.hidden = false;
  const button = f.querySelector("button");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (button.disabled) return;
    const pwd = f.elements.nextPassword.value;
    if (pwd.length < 12 || pwd !== f.elements.repeatPassword.value) {
      showMessage(msg, "两次密码必须一致，且至少 12 位。");
      return;
    }
    button.disabled = true;
    try {
      await V3Cloud.recoverPassword(token, account, pwd);
      token = "";
      f.reset();
      f.hidden = true;
      showMessage(msg, "登录密码已重置，请返回登录。数据加密密码没有改变。");
    } catch (_) {
      showMessage(msg, "没能保存新密码，请稍后再试；如果链接已失效，请重新申请。");
    } finally {
      button.disabled = false;
    }
  };
}

function initTestInterface() {
  const link = new URLSearchParams(location.hash.slice(1));
  if (link.get("type") === "recovery") {
    passwordRecovery();
    return;
  }
  if (link.get("error_code") || link.get("error")) {
    // 过期或用过的邮件链接会带着错误回到登录页
    history.replaceState(null, "", location.pathname);
    const msg = document.getElementById("authMsg");
    if (msg) showMessage(msg, "邮件链接已失效，请重新申请。");
  }
  (interfaceLanguage.init(() => d), initShoeWheel(), initShoeInstall());
  watchCloudPhotos();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkLoginDeadline();
  });
  window.addEventListener("pageshow", checkLoginDeadline);
}
