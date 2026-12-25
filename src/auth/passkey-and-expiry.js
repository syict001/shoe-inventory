"use strict";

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
