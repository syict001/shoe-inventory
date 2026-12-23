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
    btn("关闭", "close") +
    '</div><p class="meta">使用设备自带的 Face ID、指纹或屏幕锁来登录，不需要上传照片。</p><button id="createPasskey" type="button">开通通行密钥</button><p id="passkeySetupStatus" role="status"></p>';
  const b = dlg.querySelector("#createPasskey"),
    status = dlg.querySelector("#passkeySetupStatus");
  b.onclick = async () => {
    b.disabled = true;
    status.textContent = "请在手机上确认…";
    try {
      await V3Cloud.enrollPasskey();
      if (!status.isConnected) return;
      status.textContent = "已开通。下次可以用通行密钥登录。";
      b.hidden = true;
    } catch (err) {
      if (status.isConnected) status.textContent = passkeyFriendlyError(err);
    } finally {
      b.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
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
    V3Cloud.expireLogin();
    if (dlg.open) dlg.close();
    const wheel = document.getElementById("shoeSelectWheel");
    if (wheel?.open) wheel.close();
    authGate();
    const status = document.getElementById("authMsg");
    if (status) status.textContent = "本次登录已满 1 小时，请重新登录。";
    return;
  }
  if (remaining <= 120000 && note) {
    note.hidden = false;
    note.textContent = "登录即将到期，请先保存正在填写的单据。";
  }
  loginDeadlineTimer = setTimeout(checkLoginDeadline, Math.max(1, remaining > 120000 ? remaining - 120000 : remaining));
}

async function completeCloudSignIn(user) {
  checkLoginDeadline();
  startPersonalAppearance(user?.id || null);
  const exists = await V3Cloud.status();
  if (exists === false) newShopGate();
  else unlockGate(exists);
  showPasskeySetup(true);
}
