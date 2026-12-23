"use strict";

async function downloadEncryptedBackup() {
  const backup = await V3Cloud.encryptedBackup(),
    url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" })),
    link = document.createElement("a");
  link.href = url;
  link.download = "bailing-v3-encrypted-" + beijingDateKey(new Date()) + "-r" + backup.revision + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openFormalBackupPrecheck() {
  if (mode !== "cloud" || !V3Cloud.hasBackupPrecheck() || saving) return;
  dlg.innerHTML =
    '<h2>核对或恢复备份</h2><p>先核对备份，不会改动账套。核对通过后可以选择恢复。只能恢复本账号自己的备份。</p><form id="formalBackupPrecheck"><label>备份文件<input name="archive" type="file" required accept=".json"></label><label>原账套加密密码<input name="password" type="password" minlength="12" maxlength="512" autocomplete="off" required></label><button type="submit">核对备份</button><output role="status" style="display:block;white-space:pre-wrap"></output></form><section id="restoreBackup" hidden><p class="notice">恢复会用这份备份<b>覆盖现在的整个账套</b>，备份之后录的单据都会消失，包括月结锁定状态。恢复前会先下载一份现在的账套，请保存好。</p><label>请输入“恢复”两个字确认<input name="confirmRestore" autocomplete="off"></label><button type="button" id="restoreNow">覆盖并恢复</button><p role="status" class="notice" hidden></p></section>' +
    btn("关闭", "close");
  const form = dlg.querySelector("#formalBackupPrecheck"),
    out = form.querySelector("output");
  const current = () => dlg.open && form.isConnected && mode === "cloud" && V3Cloud.hasBackupPrecheck();
  const panel = dlg.querySelector("#restoreBackup");
  let cancelled = false,
    restored = null;
  const observer = new MutationObserver(() => {
    if (!current()) stop();
  });
  function stop() {
    cancelled = true;
    restored = null;
    form.reset();
    out.textContent = "";
    observer.disconnect();
    dlg.removeEventListener("close", stop);
    document.removeEventListener("bailing-backup-session-end", stop);
    if (dlg.open && form.isConnected) dlg.close();
  }
  dlg.addEventListener("close", stop);
  document.addEventListener("bailing-backup-session-end", stop);
  observer.observe(dlg, { attributes: true, attributeFilter: ["open"], childList: true });
  form.onsubmit = async (event) => {
    event.preventDefault();
    const send = form.querySelector("button");
    if (cancelled || !current() || send.disabled) return;
    const file = form.elements.archive.files[0],
      password = form.elements.password.value;
    form.reset();
    out.textContent = "";
    restored = null;
    panel.hidden = true;
    if (!file || file.size > 24 * 1024 * 1024) {
      out.textContent = "请选择 24 MiB 以内的备份文件。";
      return;
    }
    send.disabled = true;
    out.textContent = "正在本机核对…";
    const valid = () => !cancelled && current();
    try {
      const { report, data } = await V3Cloud.readBackup(await file.text(), password, valid);
      if (!valid()) return;
      out.textContent =
        "核对通过（未恢复）。版本 " +
        report.revision +
        "，原票 " +
        report.originalTickets +
        " 张，库存 " +
        report.stock +
        " 双，锁定 " +
        report.reserved +
        " 双。\n" +
        "实收 " +
        (report.receipts / 100).toFixed(2) +
        " 元 / 实付 " +
        (report.purchasePayments / 100).toFixed(2) +
        " 元 / 实退 " +
        (report.refunds / 100).toFixed(2) +
        " 元。\n" +
        "外部附件未包含或核对。";
      restored = data;
      panel.hidden = false;
    } catch {
      if (valid()) out.textContent = "备份核对失败。请重新选择文件并确认原账套密码。";
    } finally {
      if (valid()) send.disabled = false;
    }
  };
  panel.querySelector("#restoreNow").onclick = async (event) => {
    const send = event.currentTarget,
      status = panel.querySelector("[role=status]"),
      report = (message) => {
        status.hidden = false;
        status.textContent = message;
      };
    if (cancelled || !current() || !restored || send.disabled) return;
    if (panel.querySelector("[name=confirmRestore]").value.trim() !== "恢复") return report("请先输入“恢复”两个字。");
    send.disabled = true;
    try {
      report("正在下载现在的账套…");
      await downloadEncryptedBackup();
      if (cancelled || !current() || !restored) return;
      const data = restored;
      report("正在恢复…");
      const done = await act(
        () => {
          d = hydrateOrderNumbers(appCloneData(data));
        },
        report,
        () => dlg.close(),
        true,
        { allowClosedMonths: true },
      );
      if (done) appAlert("已恢复到备份时的账套。请核对库存和往来金额。");
    } catch (err) {
      report("没有恢复：" + (err.message || "连接异常"));
    } finally {
      send.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}
