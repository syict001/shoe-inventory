"use strict";

// 恢复码：忘了数据加密密码，把它贴进密码框就能打开账本。
// 由店主自己的手机发给自己的邮箱，不经过我们的数据库，也没有另外的发信服务。
function recoveryMail(code) {
  const say = (x) => interfaceLanguage.translate(x),
    email = V3Cloud.accountEmail(),
    lines = [
      say("这是百玲鞋业进销存的数据加密密码恢复码。请不要删除这封邮件，也不要转发给别人。"),
      "",
      code,
      "",
      say("忘了数据加密密码时，先登录，再把上面这串恢复码贴进「数据加密密码」框里，就能打开账本。"),
      email,
      location.origin + location.pathname,
    ];
  return (
    "mailto:" +
    encodeURIComponent(email).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent(say("百玲鞋业进销存 · 恢复码（请勿删除）")) +
    "&body=" +
    encodeURIComponent(lines.join("\r\n"))
  );
}

function showRecoveryCode(code) {
  dlg.innerHTML =
    '<div class="row"><h2>恢复码</h2>' +
    btn("manage.recoveryClose", "关闭", "close") +
    '</div><p>点「发到自己邮箱」，手机会打开写好的邮件，再按一下发送就好。以后忘了数据加密密码，用它打开账本。</p><p class="recovery-code" translate="no">' +
    e(code) +
    '</p><div class="actions"><button data-use="manage.recoveryMail" type="button" data-recovery-mail>发到自己邮箱</button><button data-use="manage.recoveryCopy" type="button" class="secondary" data-copy-recovery>复制恢复码</button></div><p class="meta" role="status">没有打开邮件，就点「复制恢复码」，自己存好。不要发给别人。</p>';
  const status = dlg.querySelector("[role=status]");
  dlg.querySelector("[data-recovery-mail]").onclick = () => location.assign(recoveryMail(code));
  dlg.querySelector("[data-copy-recovery]").onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      showMessage(status, "已复制恢复码。");
    } catch (err) {
      showMessage(status, "没能复制，请长按上面的恢复码复制。");
    }
  };
  dlg.open || dlg.showModal();
}

// 「管理」里重新取恢复码：这台设备只存着取不出内容的钥匙，所以要输一次密码
function openRecoveryCode() {
  if (saving || mode !== "cloud") return;
  dlg.innerHTML =
    '<div class="row"><h2>恢复码</h2>' +
    btn("manage.recoveryClose", "关闭", "close") +
    '</div><p>忘了数据加密密码时，用恢复码打开账本。输入现在的数据加密密码，就能把恢复码发到自己邮箱。</p><form id="recoveryForm"><label>数据加密密码<input name="pass" class="data-key masked" type="text" minlength="12" required autocomplete="off"></label><p class="meta" role="status"></p><button data-use="manage.recoverySubmit" type="submit">下一步</button></form>';
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    submit = form.querySelector("[type=submit]");
  addPasswordToggle(form);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    submit.disabled = true;
    showMessage(status, "正在核对…");
    try {
      const code = await V3Cloud.recoveryCode(form.elements.pass.value);
      if (form.isConnected && mode === "cloud") showRecoveryCode(code);
    } catch (err) {
      showMessage(status, err.message || "没有核对成功，请重试。");
    } finally {
      submit.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

// 刚建好账本：进去以后就把恢复码给他
async function startNewLedger(data, password) {
  const code = await V3Cloud.recoveryCode(password).catch(() => null);
  startWork("cloud", data);
  void saveRememberedKey();
  if (code) showRecoveryCode(code);
}
