"use strict";

// 把备份交给系统保存。交出去了返回 true；用户没保存返回 false，调用的地方不能当作已备份
async function saveBackupFile(content, name) {
  const file = new File([JSON.stringify(content)], name, { type: "application/json" });
  // 苹果手机从桌面图标打开时，下载可能没反应，改用系统菜单
  if (isAppleMobile() && canShareImages([file])) return askToSaveBackup(file);
  const url = URL.createObjectURL(file),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// 系统菜单要由用户点一下才能打开，所以准备好以后单独问一次；用自己的窗口，不动后面正在核对或恢复的画面
function askToSaveBackup(file) {
  return new Promise((resolve) => {
    const box = document.createElement("dialog");
    box.className = "webview-dialog";
    box.dataset.backupSave = "";
    box.innerHTML =
      '<h2>保存备份文件</h2><p>备份准备好了。点「保存备份文件」，在菜单里选「存储到“文件”」。</p><p class="notice" role="status" hidden></p><div class="actions"><button data-use="backup.saveFile" type="button" data-backup-share>保存备份文件</button><button data-use="backup.saveSkip" type="button" class="secondary" data-backup-skip>不保存</button></div>';
    const share = box.querySelector("[data-backup-share]"),
      status = box.querySelector("[role=status]"),
      finish = (saved) => {
        document.removeEventListener("bailing-backup-session-end", leave);
        box.remove();
        resolve(saved);
      },
      leave = () => finish(false);
    share.onclick = async () => {
      if (share.disabled) return;
      share.disabled = true;
      try {
        await navigator.share({ files: [file] });
        finish(true);
      } catch (err) {
        showMessage(
          status,
          err.name === "AbortError"
            ? "还没有保存。要保存请再点一次，选「存储到“文件”」。"
            : "没能打开保存菜单。请再点一次；还不行，请用 Safari 打开系统再备份。",
        );
      } finally {
        share.disabled = false;
      }
    };
    box.querySelector("[data-backup-skip]").onclick = leave;
    box.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (!share.disabled) leave();
    });
    document.addEventListener("bailing-backup-session-end", leave);
    document.body.append(box);
    box.showModal();
  });
}

const backupFileName = (revision, tail = "") =>
  "bailing-v3-encrypted-" + beijingDateKey(new Date()) + "-r" + revision + tail + ".json";

// 账目和第一批照片放在一个文件里；照片太多时，剩下的由 openPhotoBackup 分批下载
async function downloadEncryptedBackup() {
  const { archive, rest, absent } = await V3Cloud.encryptedBackup();
  const saved = await saveBackupFile(archive, backupFileName(archive.revision));
  return { saved, revision: archive.revision, rest, absent };
}

// 有照片云端已经没有时，不能说备份完整
const backupLacksPhotos = (n) => "备份不完整：有 " + n + " 张照片云端已经没有了，备份里也没有。其余都已放进备份。";

// lost：前面几份里已经发现缺少的张数，要一直带到最后一份
function openPhotoBackup(revision, ids, lost = 0) {
  let rest = ids,
    part = 1;
  dlg.innerHTML =
    '<div class="row"><h2>还有照片没下载</h2>' +
    btn("backup.photosClose", "关闭", "close") +
    '</div><p>账目已经全部下载。照片比较多，要分成几个文件，请点下面的按钮一份一份下载，和账目文件放在一起保存。</p><p id="photoBackupLeft" role="status"></p><button data-use="backup.photosNext" type="button" id="photoBackupNext">下载下一份照片</button>';
  const left = dlg.querySelector("#photoBackupLeft"),
    next = dlg.querySelector("#photoBackupNext"),
    show = () => {
      showMessage(
        left,
        rest.length
          ? "还有 " + rest.length + " 张照片没下载。" + (lost ? "已发现 " + lost + " 张云端已经没有了。" : "")
          : lost
            ? backupLacksPhotos(lost)
            : "照片已经全部下载，备份完整。",
        lost ? "error" : rest.length ? "note" : "ok",
      );
      next.hidden = !rest.length;
    };
  show();
  next.onclick = async () => {
    next.disabled = true;
    showMessage(left, "正在读取照片…");
    try {
      const pack = await V3Cloud.encryptedPhotos(rest, revision, part + 1);
      if (!next.isConnected) return;
      if (!(await saveBackupFile(pack.archive, backupFileName(revision, "-photos-" + (part + 1)))))
        return showMessage(left, "这一份还没有保存。请再点一次。");
      if (!next.isConnected) return;
      part++;
      rest = pack.rest;
      lost += pack.absent;
      show();
    } catch (err) {
      showMessage(left, "这一份没有下载：" + (err.message || "连接异常") + " 请再点一次。");
    } finally {
      next.disabled = false;
    }
  };
  dlg.open || dlg.showModal();
}

// 从选中的文件里分出账目文件和照片文件，只看开头，不把大文件全读进来
async function splitBackupFiles(files) {
  const ledgers = [],
    photos = [];
  for (const file of files) {
    const start = await file.slice(0, 80).text();
    (start.includes("bailing-photos-encrypted-v1") ? photos : ledgers).push(file);
  }
  return { ledgers, photos };
}

function openFormalBackupPrecheck() {
  if (mode !== "cloud" || !V3Cloud.hasBackupPrecheck() || saving) return;
  dlg.innerHTML =
    '<h2>核对或恢复备份</h2><p>先核对备份，不会改动账套。核对通过后可以选择恢复。只能恢复本账号自己的备份。</p><form id="formalBackupPrecheck"><label>备份文件（照片分成几份的，请一起选上）<input name="archive" type="file" required multiple accept=".json"></label><label>原账套加密密码<input name="password" type="password" minlength="12" maxlength="512" autocomplete="off" required></label><button data-use="backup.check" type="submit">核对备份</button><output role="status" style="display:block;white-space:pre-wrap"></output></form>' +
    restorePanel() +
    btn("backup.checkClose", "关闭", "close");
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
    showMessage(out, "");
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
    const files = [...form.elements.archive.files],
      password = form.elements.password.value;
    form.reset();
    showMessage(out, "");
    restored = null;
    panel.hidden = true;
    if (!files.length || files.some((file) => file.size > 256 * 1024 * 1024)) {
      showMessage(out, "请选择 256 MB 以内的备份文件。");
      return;
    }
    send.disabled = true;
    showMessage(out, "正在本机核对…");
    const valid = () => !cancelled && current();
    try {
      const { ledgers, photos } = await splitBackupFiles(files);
      if (!valid()) return;
      if (ledgers.length !== 1) {
        showMessage(out, "请选一个账目文件；文件名带 photos 的是照片，要和账目文件一起选。");
        return;
      }
      const { report, data } = await V3Cloud.readBackup(await ledgers[0].text(), password, valid, photos);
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
          ? "有 " +
            report.lostPhotos +
            " 张照片没找到。如果备份时照片分成了几份，请把所有文件一起选上再核对；现在恢复会缺这些照片。"
          : "照片齐全。");
      restored = data;
      panel.hidden = false;
    } catch {
      if (valid()) showMessage(out, "备份核对失败。请重新选择文件并确认原账套密码。");
    } finally {
      if (valid()) send.disabled = false;
    }
  };
  wireRestore(panel, () => (cancelled || !current() ? null : restored));
  dlg.open || dlg.showModal();
}

function restorePanel() {
  return '<section id="restoreBackup" hidden><p class="notice">恢复会用选中的版本<b>覆盖现在的整个账套</b>，那之后录的单据都会消失，包括月结锁定状态。恢复前会先下载一份现在的账套，请保存好。</p><label>请输入“恢复”两个字确认<input name="confirmRestore" autocomplete="off"></label><button data-use="backup.restore" type="button" id="restoreNow">覆盖并恢复</button><p role="status" class="notice" hidden></p></section>';
}

function wireRestore(panel, getData) {
  panel.querySelector("#restoreNow").onclick = async (event) => {
    const send = event.currentTarget,
      status = panel.querySelector("[role=status]"),
      report = (message) => {
        showMessage(status, message);
      };
    const picked = getData(); // 确认的就是这一版，中途换了别的就不恢复
    if (!picked || send.disabled) return;
    if (panel.querySelector("[name=confirmRestore]").value.trim() !== "恢复") return report("请先输入“恢复”两个字。");
    send.disabled = true;
    try {
      report("正在下载现在的账套…");
      const { saved, rest, absent } = await downloadEncryptedBackup();
      if (!saved) return report("没有恢复：现在的账套还没有备份好。");
      if (
        (rest.length || absent) &&
        !appConfirm(
          (rest.length
            ? "现在的账套还有 " + rest.length + " 张照片没放进刚下载的备份。要先备份全部照片，点「取消」，到首页点「加密备份」。"
            : "") +
            (absent ? "有 " + absent + " 张照片云端已经没有了，备份里也没有。" : "") +
            "不管这些照片，继续恢复吗？",
        )
      )
        return report("没有恢复：照片还没备份完整。");
      if (syncPending) await syncPending.catch(() => {}); // 正好在自动同步时，等它完再恢复，不用再点一次
      if (getData() !== picked) return report("没有恢复：刚才换了别的版本。请核对现在选的这一版，再确认一次。");
      report("正在恢复…");
      const done = await act(
        () => {
          d = hydrateOrderNumbers(appCloneData(picked));
        },
        report,
        () => dlg.close(),
        true,
        { allowClosedMonths: true },
      );
      if (done) appAlert("已恢复。请核对库存和往来金额。", "ok");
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
    btn("backup.versionsClose", "关闭", "close") +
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
        '</select></label><button data-use="backup.viewVersion" type="button" class="secondary" id="viewVersion">查看这一版</button><p id="versionReport" role="status"></p>';
      const view = list.querySelector("#viewVersion"),
        select = list.querySelector("#ledgerVersion"),
        out = list.querySelector("#versionReport"),
        reset = () => {
          chosen = null;
          panel.hidden = true;
          panel.querySelector("[name=confirmRestore]").value = ""; // 换一版要重新确认
          showMessage(out, "");
        };
      select.onchange = reset;
      view.onclick = async () => {
        const version = Number(select.value);
        reset();
        view.disabled = true;
        showMessage(out, "正在读取…");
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
          if (current()) showMessage(out, err.message || "这一版暂时无法读取。");
        } finally {
          view.disabled = false;
        }
      };
    })
    .catch((err) => {
      if (current()) list.textContent = err.message || "历史版本暂时无法读取。";
    });
}
