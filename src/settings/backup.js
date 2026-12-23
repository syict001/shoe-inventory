"use strict";

async function downloadEncryptedBackup() {
  const { archive: backup, photosSkipped } = await V3Cloud.encryptedBackup(),
    url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" })),
    link = document.createElement("a");
  link.href = url;
  link.download = "bailing-v3-encrypted-" + beijingDateKey(new Date()) + "-r" + backup.revision + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (photosSkipped) appAlert("照片太多，这份备份只放了一部分照片。账目是全的，照片仍在云端。");
}

function openFormalBackupPrecheck() {
  if (mode !== "cloud" || !V3Cloud.hasBackupPrecheck() || saving) return;
  dlg.innerHTML =
    '<h2>核对或恢复备份</h2><p>先核对备份，不会改动账套。核对通过后可以选择恢复。只能恢复本账号自己的备份。</p><form id="formalBackupPrecheck"><label>备份文件<input name="archive" type="file" required accept=".json"></label><label>原账套加密密码<input name="password" type="password" minlength="12" maxlength="512" autocomplete="off" required></label><button type="submit">核对备份</button><output role="status" style="display:block;white-space:pre-wrap"></output></form>' +
    restorePanel() +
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
    if (!file || file.size > 256 * 1024 * 1024) {
      out.textContent = "请选择 256 MB 以内的备份文件。";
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
        (report.lostPhotos
          ? "有 " + report.lostPhotos + " 张照片在备份和云端都找不到，其余照片可以恢复。"
          : "照片齐全。");
      restored = data;
      panel.hidden = false;
    } catch {
      if (valid()) out.textContent = "备份核对失败。请重新选择文件并确认原账套密码。";
    } finally {
      if (valid()) send.disabled = false;
    }
  };
  wireRestore(panel, () => (cancelled || !current() ? null : restored));
  dlg.open || dlg.showModal();
}

function restorePanel() {
  return '<section id="restoreBackup" hidden><p class="notice">恢复会用选中的版本<b>覆盖现在的整个账套</b>，那之后录的单据都会消失，包括月结锁定状态。恢复前会先下载一份现在的账套，请保存好。</p><label>请输入“恢复”两个字确认<input name="confirmRestore" autocomplete="off"></label><button type="button" id="restoreNow">覆盖并恢复</button><p role="status" class="notice" hidden></p></section>';
}

function wireRestore(panel, getData) {
  panel.querySelector("#restoreNow").onclick = async (event) => {
    const send = event.currentTarget,
      status = panel.querySelector("[role=status]"),
      report = (message) => {
        status.hidden = false;
        status.textContent = message;
      };
    if (!getData() || send.disabled) return;
    if (panel.querySelector("[name=confirmRestore]").value.trim() !== "恢复") return report("请先输入“恢复”两个字。");
    send.disabled = true;
    try {
      report("正在下载现在的账套…");
      await downloadEncryptedBackup();
      const data = getData();
      if (!data) return;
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
      if (done) appAlert("已恢复。请核对库存和往来金额。");
    } catch (err) {
      report("没有恢复：" + (err.message || "连接异常"));
    } finally {
      send.disabled = false;
    }
  };
}

function openLedgerHistory() {
  if (mode !== "cloud" || !V3Cloud.hasBackupPrecheck() || saving) return;
  dlg.innerHTML =
    '<div class="row"><h2>历史版本</h2>' +
    btn("关闭", "close") +
    '</div><p class="meta">最近 100 次保存都留在云端；更早的每天留最后一次，保留 60 天。</p><div id="ledgerVersions" role="status">正在读取…</div>' +
    restorePanel();
  const list = dlg.querySelector("#ledgerVersions"),
    panel = dlg.querySelector("#restoreBackup");
  let chosen = null;
  const current = () => dlg.open && list.isConnected && mode === "cloud" && V3Cloud.hasBackupPrecheck();
  dlg.addEventListener("close", () => (chosen = null), { once: true });
  wireRestore(panel, () => (current() ? chosen : null));
  const when = (value) =>
    new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "short" }).format(
      new Date(value),
    );
  dlg.open || dlg.showModal();
  void V3Cloud.ledgerHistory()
    .then((rows) => {
      if (!current()) return;
      if (!rows.length) {
        list.textContent = "还没有历史版本。";
        return;
      }
      list.innerHTML =
        '<label>选择版本<select id="ledgerVersion">' +
        rows
          .map(
            (r) =>
              '<option value="' +
              e(r.revision) +
              '">' +
              e(when(r.saved_at)) +
              " · 第 " +
              e(r.revision) +
              " 版</option>",
          )
          .join("") +
        '</select></label><button type="button" class="secondary" id="viewVersion">查看这一版</button><p id="versionReport" role="status"></p>';
      const view = list.querySelector("#viewVersion"),
        select = list.querySelector("#ledgerVersion"),
        out = list.querySelector("#versionReport"),
        reset = () => {
          chosen = null;
          panel.hidden = true;
          out.textContent = "";
        };
      select.onchange = reset;
      view.onclick = async () => {
        const version = Number(select.value);
        reset();
        view.disabled = true;
        out.textContent = "正在读取…";
        try {
          const { report, data } = await V3Cloud.readVersion(version);
          if (!current() || Number(select.value) !== version) return;
          out.textContent =
            "销售单 " +
            report.records.sales +
            " 张，进货单 " +
            report.records.purchases +
            " 张，库存 " +
            report.stock +
            " 双，实收 " +
            (report.receipts / 100).toFixed(2) +
            " 元，实付 " +
            (report.purchasePayments / 100).toFixed(2) +
            " 元。";
          chosen = data;
          panel.hidden = false;
        } catch (err) {
          if (current()) out.textContent = err.message || "这一版暂时无法读取。";
        } finally {
          view.disabled = false;
        }
      };
    })
    .catch((err) => {
      if (current()) list.textContent = err.message || "历史版本暂时无法读取。";
    });
}
