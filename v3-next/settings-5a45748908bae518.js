"use strict";
// settings/appearance
function applyAppearance(snapshot) {
  const { effective: p } = snapshot,
    html = document.documentElement;
  Object.assign(html.dataset, { uiShell: "1", uiTheme: p.effectiveTheme, uiDensity: p.density, uiFont: p.font });
  document.body.dataset.interfaceTextSize = p.font === "small" ? "compact" : p.font;
  // Legacy sales skin is a temporary compatibility bridge, until the common
  // form layout is migrated. Old global localStorage keys are never used.
  const app = document.getElementById("app");
  if (app) app.dataset.saleDemoTheme = p.effectiveTheme === "blue" ? "windows" : "mac";
}

function startPersonalAppearance(uid, kind = "owner") {
  // A verified ID is only used to segregate local preferences; it is never a role or permission.
  appearanceAccountUid =
    typeof uid === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid) ? uid : "";
  appearanceAccountKind = kind;
  if (appearanceAccountUid) {
    appearanceActiveGuestKey = "";
    personalAppearance.enter({ env: "prod", kind: "account", uid: appearanceAccountUid });
    return;
  }
  const key = appearanceGuestIdKey + ":" + kind,
    store = appearanceStorage("session");
  let id;
  try {
    id = store?.getItem(key);
  } catch {}
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) id = appRandomUUID();
  try {
    store?.setItem(key, id);
  } catch {}
  appearanceActiveGuestKey = key;
  personalAppearance.enter({ env: "test", kind: "guest", sessionId: id }); // 免登录体验只记在这个网页里
}

function leavePersonalAppearance() {
  // Initial page load may resume the same tab's guest profile. Explicit
  // logout of an entered session clears it; a fresh guest is separate.
  personalAppearance.leave();
  if (appearanceActiveGuestKey)
    try {
      appearanceStorage("session")?.removeItem(appearanceActiveGuestKey);
    } catch {}
  appearanceAccountUid = "";
  appearanceAccountKind = "";
  appearanceActiveGuestKey = "";
  applyAppearance(personalAppearance.snapshot());
}

function testSaleLook(host) {
  return personalAppearance.snapshot().effective.effectiveTheme === "blue" ? "windows" : "mac";
}

function testSaleTextSize(host) {
  applyAppearance(personalAppearance.snapshot());
  return host.dataset.interfaceTextSize || "standard";
}

function saleAppearanceSettings() {
  return (
    '<button data-use="appearance.open" type="button" class="ios-settings-row" data-appearance-settings>' +
    managementIcon("appearance") +
    '<span class="ios-settings-label">换颜色和字号</span><span class="ios-language-status"><span class="ios-settings-tail" data-ui-current-theme></span><span class="ios-settings-arrow" aria-hidden="true">›</span></span></button>'
  );
}

function appearanceOptions() {
  const themes = Object.entries(appearanceThemes)
    .map(
      ([id, title]) =>
        '<button data-use="appearance.theme" type="button" data-ui-preference-theme="' +
        e(id) +
        '" aria-pressed="false"><span class="ui-theme-swatch" data-ui-swatch="' +
        e(id) +
        '" aria-hidden="true"></span><span>' +
        e(title) +
        "</span></button>",
    )
    .join("");
  const group = (field, labels) =>
    '<div class="ui-appearance-segments" role="group" aria-label="' +
    (field === "density" ? "页面密度" : "字体大小") +
    '">' +
    Object.entries(labels)
      .map(
        ([key, label]) =>
          '<button data-use="appearance.option" type="button" data-ui-preference-' +
          field +
          '="' +
          e(key) +
          '" aria-pressed="false">' +
          e(label) +
          "</button>",
      )
      .join("") +
    "</div>";
  return (
    '<div class="ios-settings-card ui-appearance-options"><div class="ui-theme-tiles" role="group" aria-label="颜色">' +
    themes +
    "</div>" +
    '<button data-use="appearance.followSystem" type="button" class="ios-settings-row" data-ui-follow-system role="switch" aria-checked="false"><span class="ios-settings-label">跟随手机深浅模式</span><span class="ios-switch" aria-hidden="true"></span></button>' +
    '<div class="ui-appearance-row"><span>页面密度</span>' +
    group("density", { compact: "紧凑", standard: "标准", comfortable: "舒适" }) +
    "</div>" +
    '<div class="ios-text-size-demo" data-text-sample="standard"><div class="ios-text-size-sample"><b>销售开单</b><span>预览文字</span></div><div class="ios-text-size-scale"><span aria-hidden="true">字</span><div class="ios-text-size-track"><input type="range" data-sale-text-size min="0" max="2" step="1" value="1" aria-label="界面字号"></div><span aria-hidden="true">字</span></div><output data-sale-text-current hidden></output></div>' +
    '<p class="meta">点一下马上换，只改这台手机。单据和打印的样子不变。</p><button data-use="appearance.reset" type="button" class="secondary ui-appearance-reset" data-ui-reset>恢复默认设置</button></div>'
  );
}

function wireSaleAppearance(node) {
  if (!node) return;
  const levels = ["small", "standard", "large"],
    labels = ["紧凑字号", "标准字号", "较大字号"];
  const follow = node.querySelector("[data-ui-follow-system]"),
    range = node.querySelector("[data-sale-text-size]"),
    sample = node.querySelector(".ios-text-size-demo"),
    output = node.querySelector("[data-sale-text-current]");
  const paint = () => {
    const s = personalAppearance.snapshot(),
      p = s.preferences;
    for (const field of ["theme", "density", "font"])
      for (const b of node.querySelectorAll("[data-ui-preference-" + field + "]"))
        b.setAttribute("aria-pressed", String(b.getAttribute("data-ui-preference-" + field) === p[field]));
    if (follow) follow.setAttribute("aria-checked", String(p.followSystem));
    if (range) {
      const index = levels.indexOf(p.font);
      range.value = String(index);
      range.setAttribute("aria-valuetext", interfaceLanguage.translate(labels[index]));
    }
    if (sample) sample.dataset.textSample = p.font === "small" ? "compact" : p.font;
    if (output) output.textContent = interfaceLanguage.translate(labels[levels.indexOf(p.font)]);
  };
  const act = (patch) => {
    const epoch = personalAppearance.snapshot().epoch;
    personalAppearance.change(patch, { expectedEpoch: epoch });
    paint();
  };
  for (const field of ["theme", "density", "font"])
    for (const b of node.querySelectorAll("[data-ui-preference-" + field + "]"))
      b.onclick = () => {
        const v = b.getAttribute("data-ui-preference-" + field);
        if (field === "theme")
          personalAppearance.selectTheme(v, { expectedEpoch: personalAppearance.snapshot().epoch });
        else act({ [field]: v });
        paint();
      };
  if (follow) follow.onclick = () => act({ followSystem: !personalAppearance.snapshot().preferences.followSystem });
  if (range) range.oninput = () => act({ font: levels[Number(range.value)] || "standard" });
  const reset = node.querySelector("[data-ui-reset]");
  if (reset)
    reset.onclick = () => {
      personalAppearance.reset({ expectedEpoch: personalAppearance.snapshot().epoch });
      paint();
    };
  paint();
}

function wireAppearanceRow(view) {
  const entry = view.querySelector("[data-appearance-settings]");
  if (!entry) return;
  const paint = () => {
    const { theme, followSystem } = personalAppearance.snapshot().preferences;
    entry.querySelector("[data-ui-current-theme]").textContent = interfaceLanguage.translate(
      followSystem ? "跟随手机" : appearanceThemes[theme],
    );
  };
  paint();
  entry.onclick = () => {
    if (saving) return;
    const opened = openManagementLayer(view, entry, "换颜色和字号", appearanceOptions(), paint);
    if (opened) wireSaleAppearance(opened.layer);
  };
}

// settings/backup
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

// settings/management
// 用启动文件名里的校验码当版本号，任何代码改动都会变
function appVersion() {
  return (
    document
      .querySelector("[data-bailing-loader]")
      ?.getAttribute("src")
      ?.match(/loader-([0-9a-f]{7})/)?.[1] || "未知"
  );
}

function managementIcon(key) {
  const [color, path] = managementSymbols[key] ?? managementSymbols.receipt;
  return (
    '<span class="ios-settings-icon" style="--tile:' +
    color +
    '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' +
    path +
    '"/></svg></span>'
  );
}

function managementLine(use, label, icon, attrs = "", tail = "arrow") {
  const end =
    tail === "switch"
      ? '<span class="ios-switch" aria-hidden="true"></span>'
      : tail === "arrow"
        ? '<span class="ios-settings-tail ios-settings-arrow" aria-hidden="true">›</span>'
        : '<span class="ios-settings-tail">' + e(tail) + "</span>";
  return (
    '<button type="button"' +
    (use ? ' data-use="' + use + '"' : "") +
    ' class="ios-settings-row" ' +
    attrs +
    ">" +
    managementIcon(icon) +
    '<span class="ios-settings-label"' +
    (tail === "switch" ? " data-settings-sound-label" : "") +
    ">" +
    e(label) +
    "</span>" +
    end +
    "</button>"
  );
}

function restoreHelpVisibility(body, getStore = () => localStorage) {
  let value = "on";
  try {
    if (getStore().getItem(helpVisibilityKey) === "off") value = "off";
  } catch {}
  body.dataset.businessHelp = value;
}

// 管理里的二级页：盖住列表，返回后停在原来的位置
function openManagementLayer(view, entry, title, body, onBack) {
  const page = entry.closest(".ios-management");
  if (!page || page.classList.contains("ios-language-layer-open")) return null;
  const layer = document.createElement("section"),
    top = view.scrollTop,
    priorCancel = view.oncancel;
  layer.className = "ios-language-layer";
  layer.innerHTML =
    '<div class="ios-settings-head"><h2>' +
    e(title) +
    '</h2><button data-use="manage.languageBack" type="button" class="secondary" data-language-back>关闭（返回管理）</button></div>' +
    body;
  const back = () => {
    layer.remove();
    page.classList.remove("ios-language-layer-open");
    view.oncancel = priorCancel;
    view.scrollTop = top;
    onBack();
    entry.focus({ preventScroll: true });
  };
  view.oncancel = (event) => {
    if (event.target === view) {
      event.preventDefault();
      back();
    }
  };
  page.append(layer);
  page.classList.add("ios-language-layer-open");
  view.scrollTop = 0;
  const backButton = layer.querySelector("[data-language-back]");
  backButton.onclick = back;
  backButton.focus({ preventScroll: true });
  return { layer, back };
}

function businessPreferenceRows() {
  return (
    '<button data-use="manage.language" type="button" class="ios-settings-row ios-language-picker" data-language-settings>' +
    managementIcon("language") +
    '<span class="ios-settings-label">语言</span><span class="ios-language-status"><span class="ios-settings-tail" data-settings-current-language translate="no"></span><span class="ios-settings-arrow" aria-hidden="true">›</span></span></button>' +
    managementLine("manage.guide", "使用说明", "help", 'id="openUserGuide"') +
    managementLine("manage.showHelp", "显示帮助", "help", 'data-settings-help role="switch" aria-checked="true"', "switch")
  );
}

function wireBusinessPreferences(
  view,
  body,
  picker,
  getStore = () => localStorage,
  closeHelp = () =>
    document.querySelectorAll(".shoe-page-help[open]:not(.auth-panel *)").forEach((v) => {
      v.open = false;
    }),
) {
  const entry = view.querySelector("[data-language-settings]"),
    help = view.querySelector("[data-settings-help]");
  if (!entry || !help || !picker) return;
  const current = entry.querySelector("[data-settings-current-language]");
  const paintLanguage = () => {
    const [lang, name] = managementLanguages[picker.value] ?? managementLanguages.zh;
    current.textContent = name;
    current.lang = lang;
  };
  paintLanguage();
  entry.onclick = () => {
    if (saving) return;
    const items = Object.entries(managementLanguages)
      .map(
        ([key, [lang, name]]) =>
          '<button data-use="manage.languagePick" type="button" class="ios-settings-row" data-settings-language="' +
          key +
          '" aria-pressed="' +
          String(picker.value === key) +
          '"><span lang="' +
          lang +
          '" translate="no">' +
          name +
          '</span><span class="ios-language-check" aria-hidden="true">✓</span></button>',
      )
      .join("");
    const opened = openManagementLayer(
      view,
      entry,
      "语言",
      '<div class="ios-settings-card ios-language-options" role="group" aria-label="语言">' + items + "</div>",
      paintLanguage,
    );
    if (!opened) return;
    const { layer, back } = opened;
    for (const button of layer.querySelectorAll("[data-settings-language]"))
      button.onclick = () => {
        const choice = button.dataset.settingsLanguage;
        if (!Object.hasOwn(managementLanguages, choice)) return;
        if (picker.value !== choice) {
          picker.value = choice;
          picker.dispatchEvent(new Event("change"));
        }
        back();
      };
  };
  const announce = () => help.setAttribute("aria-checked", String(body.dataset.businessHelp !== "off"));
  announce();
  help.onclick = () => {
    const value = body.dataset.businessHelp === "off" ? "on" : "off";
    body.dataset.businessHelp = value;
    try {
      getStore().setItem(helpVisibilityKey, value);
    } catch {}
    if (value === "off") closeHelp();
    announce();
  };
}

function sessionExitRow() {
  return managementLine("manage.exit", "退出", "user", "data-session-exit", "arrow");
}

function wireSessionExit(view) {
  const button = view.querySelector("[data-session-exit]"),
    account = document.getElementById("account");
  if (!button || !account) return;
  button.onclick = () => {
    if (saving || syncing || account.hidden) return;
    view.close();
    account.click();
  };
}

function openSessionPreferences() {
  if (mode === "gate" || saving || document.getElementById("account").hidden) return;
  dlg.oncancel = null;
  dlg.innerHTML =
    '<div class="ios-management ui-shell-management"><div class="ios-settings-head"><h2>管理</h2>' +
    btn("manage.preferencesClose", "关闭", "close") +
    '</div><section class="ios-settings-group"><h3>偏好设置</h3><div class="ios-settings-card">' +
    businessPreferenceRows() +
    saleAppearanceSettings() +
    '</div></section><section class="ios-settings-group"><div class="ios-settings-card">' +
    sessionExitRow() +
    "</div></section></div>";
  wireBusinessPreferences(dlg, document.body, document.getElementById("interfaceLanguage"));
  wireAppearanceRow(dlg);
  wireSessionExit(dlg);
  dlg.open || dlg.showModal();
  testManagementScroll.lock(dlg);
}

function createTestManagementScrollLock(body, win) {
  const doc = body.ownerDocument;
  let saved = null,
    touch = null;
  const opened = () => Array.from(body.querySelectorAll("dialog[open]"));
  function sync() {
    const dialogs = opened();
    if (dialogs.length && !saved) {
      saved = { x: win.scrollX || 0, y: win.scrollY || 0 };
      body.style.setProperty("--test-management-scroll-top", -saved.y + "px");
      body.style.setProperty("--test-modal-scroll-left", -saved.x + "px");
      body.classList.add("test-management-scroll-lock");
      doc.documentElement.classList.add("bailing-modal-locked");
    }
    if (!dialogs.length && saved) {
      const pos = saved;
      saved = null;
      touch = null;
      body.classList.remove("test-management-scroll-lock");
      doc.documentElement.classList.remove("bailing-modal-locked");
      body.style.removeProperty("--test-management-scroll-top");
      body.style.removeProperty("--test-modal-scroll-left");
      win.scrollTo(pos.x, pos.y);
    }
  }
  function scrollable(target, dy, dialog) {
    let node = target;
    while (node && node.nodeType === 1) {
      const style = win.getComputedStyle(node),
        overflow = style.overflowY || style.overflow;
      if (
        /auto|scroll|overlay/.test(overflow) &&
        node.scrollHeight - node.clientHeight > 1 &&
        ((dy > 0 && node.scrollTop < node.scrollHeight - node.clientHeight - 1) || (dy < 0 && node.scrollTop > 1))
      )
        return true;
      if (node === dialog) break;
      node = node.parentElement;
    }
    return false;
  }
  function targetElement(e) {
    return e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
  }
  doc.addEventListener(
    "touchstart",
    (e) => {
      if (saved && e.touches.length === 1) touch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      else touch = null;
    },
    { capture: true, passive: true },
  );
  doc.addEventListener(
    "touchmove",
    (e) => {
      if (!saved || e.touches.length !== 1 || !touch) return;
      const p = e.touches[0],
        dx = touch.x - p.clientX,
        dy = touch.y - p.clientY;
      touch = { x: p.clientX, y: p.clientY };
      if (!dy || Math.abs(dx) > Math.abs(dy)) return;
      const target = targetElement(e),
        dialog = target?.closest("dialog[open]");
      if ((!dialog || !scrollable(target, dy, dialog)) && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );
  doc.addEventListener(
    "wheel",
    (e) => {
      if (!saved || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const target = targetElement(e),
        dialog = target?.closest("dialog[open]");
      if ((!dialog || !scrollable(target, e.deltaY, dialog)) && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );
  // lock is called synchronously by existing management code. Other dialogs
  // are detected by the shared observer, including dynamically created guard.
  return { lock: sync, sync };
}

// 从管理打开的弹窗（期初账、历史版本等），关掉后回到管理原来的位置
// 离开管理页进到下一层，关掉时能回来
function leaveManagementFor() {
  managementReturn = { top: dlg.scrollTop };
  dlg.oncancel = (event) => {
    if (event.target !== dlg || !managementReturn) return;
    if (!event.cancelable)
      managementReturn.reopen = true; // 浏览器有时不让拦，关掉后再打开
    else if (returnToManagement()) event.preventDefault();
  };
}

const managementChildren =
  '[data-action="supplier-receiving-settings"],#openOpeningBooks,#warehouseAccountsLine,#ledgerHistory,#formalBackupCheck,#dataKeyRecovery';
let managementReturn = null;

function returnToManagement() {
  const from = managementReturn;
  if (!from || saving || !ownerMode()) return false;
  managementReturn = null;
  if (dlg.querySelector(".ios-management")) return false;
  showTestOwnerManagement();
  dlg.scrollTop = from.top;
  return true;
}

function showTestOwnerManagement(view = "main") {
  if (!ownerMode() || saving) return;
  managementReturn = null;
  const ticketsView = view === "tickets";
  dlg.oncancel = ticketsView
    ? (event) => {
        if (event.target !== dlg) return;
        event.preventDefault();
        if (!saving) showTestOwnerManagement();
      }
    : null;
  const group = (label, rows) =>
    '<section class="ios-settings-group"><h3>' +
    e(label) +
    '</h3><div class="ios-settings-card">' +
    rows +
    "</div></section>";
  dlg.innerHTML =
    '<div class="ios-management' +
    (ticketsView ? "" : " ui-shell-management") +
    '">' +
    (ticketsView
      ? '<div class="ios-settings-head"><h2>账票管理</h2><button data-use="tickets.back" type="button" id="ticketSettingsBack">关闭（返回管理）</button></div><div class="ios-settings-card" id="ticketSettingsMenu"></div>'
      : '<div class="ios-settings-head"><h2>管理</h2>' +
        btn("manage.close", "关闭", "close") +
        "</div>" +
        group(
          "基础资料",
          managementLine("manage.customers", "客户管理", "customer", 'data-action="customers"') +
            managementLine("manage.suppliers", "供货商管理", "supplier", 'data-action="suppliers"') +
            (mode === "demo" && mallOpen(d) ? managementLine("", "客户商城", "customer", 'data-action="mall"') : "") +
            managementLine("manage.receiving", "收货人管理", "recipient", 'data-action="supplier-receiving-settings"') +
            managementLine("manage.warehouseAccounts", "库房账号", "user", 'id="warehouseAccountsLine"') +
            managementLine("manage.opening", "期初账", "receipt", 'id="openOpeningBooks"'),
        ) +
        group("单据", managementLine("manage.tickets", "账票管理", "receipt", 'id="openTicketSettings"')) +
        group(
          "偏好设置",
          saleAppearanceSettings() +
            managementLine("manage.wheelSound", "滚轮音效", "sound", 'data-wheel-sound role="switch" aria-checked="false"', "switch") +
            businessPreferenceRows() +
            managementLine("manage.directIntake", 
              "允许直接入库",
              "receipt",
              'id="directIntakeLine" role="switch" aria-checked="' + directIntakeAllowed(d) + '"',
              "switch",
            ) +
            managementLine("manage.sizePrices", 
              "个别尺码不同价格",
              "receipt",
              'id="sizePricesLine" role="switch" aria-checked="' + sizePricesAllowed(d) + '"',
              "switch",
            ) +
            (mode === "demo"
              ? managementLine("", 
                  "启用客户商城",
                  "customer",
                  'id="mallOpenLine" role="switch" aria-checked="' + mallOpen(d) + '"',
                  "switch",
                )
              : ""),
        ) +
        group(
          "账号",
          (mode === "cloud" && V3Cloud.hasBackupPrecheck()
            ? managementLine("manage.versions", "历史版本", "receipt", 'id="ledgerHistory"') +
              managementLine("manage.backupCheck", "核对或恢复备份", "receipt", 'id="formalBackupCheck"') +
              managementLine("manage.recovery", "数据密码恢复码", "help", 'id="dataKeyRecovery"')
            : "") + sessionExitRow(),
        ) +
        '<p class="meta" id="appVersion">版本 ' +
        e(appVersion()) +
        "</p>") +
    '<div id="testOwnerUserContent"></div></div>';
  if (!ticketsView) {
    wheelFeedback.setupSound(dlg); // Only the main management page has the sound preference.
    wireAppearanceRow(dlg);
    wireBusinessPreferences(dlg, document.body, document.getElementById("interfaceLanguage"));
    wireSessionExit(dlg);
    dlg.querySelector("#openUserGuide").onclick = openUserGuide;
    dlg.querySelector("#dataKeyRecovery")?.addEventListener("click", openRecoveryCode);
    const wireShopSwitch = (selector, isOn, set, after = () => {}) => {
      const line = dlg.querySelector(selector);
      line.onclick = async () => {
        if (saving || line.disabled) return;
        line.disabled = true;
        const on = !isOn(d);
        if (
          !(await act(
            () => set(d, on),
            null,
            () => {},
          ))
        )
          appAlert("没有保存，请稍后再试。");
        if (!line.isConnected) return;
        line.setAttribute("aria-checked", String(isOn(d)));
        line.disabled = false;
        after();
      };
    };
    wireShopSwitch("#directIntakeLine", directIntakeAllowed, setDirectIntake);
    wireShopSwitch("#sizePricesLine", sizePricesAllowed, setSizePrices);
    if (mode === "demo")
      wireShopSwitch("#mallOpenLine", mallOpen, setMallOpen, () => {
        void mallTick(); // 马上告诉客户页面
        if (["home", "mall"].includes(screen)) refreshView();
        const top = dlg.scrollTop;
        showTestOwnerManagement();
        dlg.scrollTop = top;
      });
    dlg.querySelector("#openOpeningBooks").onclick = () => openOpeningBooks();
    dlg.querySelector("#openTicketSettings").onclick = () => showTestOwnerManagement("tickets");
  } else {
    dlg.querySelector("#ticketSettingsBack").onclick = () => {
      if (!saving) showTestOwnerManagement();
    };
    const menu = dlg.querySelector("#ticketSettingsMenu");
    const link = (label, icon, callback, disabled = false) => {
      menu.insertAdjacentHTML(
        "beforeend",
        managementLine("tickets." + icon, label, icon, disabled ? "disabled" : "", disabled ? "未开放" : "arrow"),
      );
      const b = menu.lastElementChild;
      b.onclick = callback;
      return b;
    };
    const soon = (label, icon) => link(label, icon, null, true);
    const returnToTickets = () => {
      if (!saving) showTestOwnerManagement("tickets");
    };
    const enterTicket = () => {
      menu.hidden = true;
      menu.style.display = "none";
      const back = dlg.querySelector("#ticketSettingsBack");
      back.textContent = "关闭（返回账票管理）";
      back.onclick = () => mayLeaveDialog() && returnToTickets();
      dlg.oncancel = (event) => {
        if (event.target !== dlg) return;
        event.preventDefault();
        returnToTickets();
      };
    };
    link("订货单", "ticketOrder", () => {
      enterTicket();
      void openTestOrderPaperSettings(dlg.querySelector("#testOwnerUserContent"));
    });
    soon("采购入库单", "ticketIntake");
    const layout = link("销售单", "ticketSale", null),
      content = dlg.querySelector("#testOwnerUserContent");
    link("仓库配货单 · 金额设置", "ticketPick", () => openWarehousePickingAmountSettings(returnToTickets));
    soon("出库单", "ticketShip");
    soon("退货单", "ticketReturn");
    layout.onclick = async () => {
      enterTicket();
      const here = () => ownerMode() && dlg.open && content.isConnected;
      content.textContent = "正在打开账票设置…";
      content.setAttribute("aria-live", "polite");
      layout.disabled = true;
      layout.querySelector(".ios-settings-label").textContent = "正在加载账票设置…";
      try {
        const ticket = await import("./ticket-settings.js?v=seal1");
        if (!here()) return;
        const host = document.createElement("section"),
          notice = document.createElement("p");
        notice.className = "notice";
        notice.textContent = "模板只影响之后开的销售单。免登录体验里的模板所有人共用。";
        content.replaceChildren(notice, host);
        ticket.mountSharedDemoTicketSettings({
          host,
          read: readSharedSaleTicketSettings,
          makeId: () => appRandomUUID(),
          onExit: returnToTickets,
          mayExit: mayLeaveDialog,
          write: async (base, next) => {
            if (!here()) throw Error("请重新打开账票设置。");
            let failure = "";
            if (syncPending)
              try {
                await syncPending;
              } catch {}
            if (!here()) throw Error("请重新打开账票设置。");
            const done = await act(
              () => {
                const shop = d.shops[0];
                if (!shop) throw Error("账套未初始化。");
                if (JSON.stringify(readSharedSaleTicketSettings()) !== JSON.stringify(base))
                  throw Error("模板已被更新，请重新打开设置。");
                shop.test_sale_ticket_settings = appCloneData(next);
              },
              (message) => {
                failure = message;
              },
              () => {},
              false,
            );
            if (done !== true) throw Error(failure || "模板未保存，请重新打开后再试。");
          },
          renderPreview: (version) => {
            const order = d?.sales?.find((s) => s.status !== "已取消" && s.receipt_snapshot?.kind === "sale");
            if (!order) return null;
            const view = {
              ...d,
              sales: d.sales.map((s) =>
                s.id === order.id ? { ...s, receipt_snapshot: { ...s.receipt_snapshot, ticket_layout: version } } : s,
              ),
            };
            return salesThermalMarkup(view, get(view, "sales", order.id), true);
          },
        });
      } catch (err) {
        if (here()) content.textContent = err.message || "暂时无法打开账票设置，请重新进入。";
      } finally {
        if (layout.isConnected) {
          layout.disabled = false;
          layout.querySelector(".ios-settings-label").textContent = "销售单";
        }
      }
    };
  }
  const accounts = dlg.querySelector("#warehouseAccountsLine");
  if (accounts)
    accounts.onclick = () => {
      if (mode === "cloud") return openWarehouseAccounts();
      managementReturn = null; // 没有离开管理页
      appAlert("免登录体验里的数据是公开的，不能建库房账号。请先退出，用邮箱登录或注册自己的账号，再到这里新建。");
    };
  const versions = dlg.querySelector("#ledgerHistory");
  if (versions) versions.onclick = openLedgerHistory;
  const check = dlg.querySelector("#formalBackupCheck");
  if (check) check.onclick = openFormalBackupPrecheck;
  for (const line of dlg.querySelectorAll(managementChildren))
    line.addEventListener("click", leaveManagementFor, true);
  if (!ticketsView) void offerUsage(dlg.querySelector("#appVersion"));
  dlg.open || dlg.showModal();
  testManagementScroll.lock(dlg);
}

function mountTestOwnerManagementButton() {
  document.getElementById("testOwnerManage")?.remove();
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.use = "nav.manage";
  button.className = "secondary";
  button.id = "testOwnerManage";
  button.textContent = "管理";
  button.onclick = showTestOwnerManagement;
  document.getElementById("account").before(button);
}

// settings/usage
// 管理 → 使用情况统计。只有开发者账号看得到入口，服务器也只回答开发者账号。
let usageView = null;

async function offerUsage(anchor) {
  if (!anchor || !["cloud", "preview"].includes(mode) || !(await V3Cloud.isVisitDeveloper()) || !anchor.isConnected)
    return;
  anchor.insertAdjacentHTML(
    "beforebegin",
    '<section class="ios-settings-group"><h3>开发者</h3><div class="ios-settings-card">' +
      managementLine("usage.open", "使用情况统计", "receipt", 'id="openUsage"') +
      "</div></section>",
  );
  document.getElementById("openUsage").onclick = () => {
    leaveManagementFor();
    openUsage();
  };
}

function openUsage() {
  usageView = { unit: "month", day: fdate(new Date()), who: "", screen: "", group: "", up: false, data: null };
  dlg.innerHTML =
    '<div class="row"><h2>使用情况统计</h2>' +
    btn("usage.close", "关闭", "close") +
    '</div><div id="usageBody"><p class="meta">正在读取…</p></div>';
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  void loadUsage();
}

function usageRange() {
  const { unit, day } = usageView;
  if (unit === "all") return [null, null];
  if (unit === "day") return [day, day];
  const [y, m] = day.split("-").map(Number);
  return [day.slice(0, 7) + "-01", new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
}

async function loadUsage(done = "") {
  const area = dlg.querySelector("#usageBody"),
    view = usageView,
    [from, to] = usageRange();
  try {
    const data = await V3Cloud.usageAdmin("read", { p_from: from, p_to: to });
    if (!area?.isConnected || view !== usageView || String([from, to]) !== String(usageRange())) return;
    if (data?.status !== "ok" || !Array.isArray(data.rows)) {
      area.textContent = "只有开发者账号可以查看。";
      return;
    }
    // 体验环境不统计；还没刷新的旧页面传来的也不显示
    data.users = data.users.filter((u) => u.role !== "demo");
    const shown = new Set(data.users.map((u) => u.who));
    data.rows = data.rows.filter(([who]) => shown.has(who));
    view.data = data;
    drawUsage(done);
  } catch (err) {
    if (!area?.isConnected) return;
    if (view.data) showMessage(area.querySelector("[data-usage-status]"), "暂时读不到统计，请稍后再试。");
    else area.innerHTML = '<p class="meta">暂时读不到统计，请关闭后重试。</p>';
  }
}

function usageUserName(user) {
  if (user.role === "gate") return "未登录";
  if (user.main) return "店主";
  const name = user.name || "已删除的账号";
  return user.role === "warehouse" ? "库房 " + name + (user.boss ? "（" + user.boss + "）" : "") : "其他用户 " + name;
}

// 名称一样的，后面加注册日期和编号，免得分不清
function usageNames(users) {
  const names = users.map(usageUserName);
  return new Map(
    users.map((u, i) => [
      u.who,
      names.filter((x) => x === names[i]).length < 2
        ? names[i]
        : names[i] + "（" + (u.since ? u.since + " 注册 · " : "") + u.who.slice(0, 4) + "）",
    ]),
  );
}

function usageTime(at) {
  return beijingClock(at).toISOString().slice(5, 16).replace("T", " ");
}

// 每个按钮一行：清单里有的都列出来，没点过的是 0
function usageRows({ data, who, screen, group, up }) {
  const role = who.startsWith("role:") ? who.slice(5) : "",
    chosen = new Set(data.users.filter((u) => (role ? u.role === role : !who || u.who === who)).map((u) => u.who)),
    totals = new Map();
  for (const [user, id, clicks, done, at] of data.rows) {
    if (!chosen.has(user)) continue;
    const row = totals.get(id) || { clicks: 0, done: 0, at: "", users: [] };
    row.clicks += clicks;
    row.done += done;
    if (!row.at || new Date(at) > new Date(row.at)) row.at = at;
    row.users.push([user, clicks, done]);
    totals.set(id, row);
  }
  const lines = (text, retired) =>
    text
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [id, name] = line.split("|");
        return { id, name: name.replace(/\*$/, "") + (retired ? "（已停用）" : ""), saves: name.endsWith("*"), retired };
      });
  const all = [...lines(USAGE_LIST), ...lines(USAGE_RETIRED, true)]
    .map((x) => ({ ...x, screen: x.id.split(".")[0], clicks: 0, done: 0, at: "", users: [], ...totals.get(x.id) }))
    .filter((x) => (!screen || screen === "*" || x.screen === screen) && (!x.retired || x.clicks))
    .sort((a, b) => b.clicks - a.clicks);
  const line = (all[0]?.clicks || 0) / 10;
  all.forEach((x, i) => {
    x.rank = i && all[i - 1].clicks === x.clicks ? all[i - 1].rank : i + 1;
    x.group = !x.clicks ? "never" : x.clicks >= line ? "often" : "seldom";
  });
  const kept = group ? all.filter((x) => x.group === group) : all;
  return { rows: up ? kept.reverse() : kept, all };
}

// 每个画面一行：里面所有按钮加起来
function usageScreens({ all }, up) {
  const rows = Object.entries(USAGE_SCREENS)
    .map(([key, name]) => {
      const inside = all.filter((x) => x.screen === key),
        users = new Map();
      for (const x of inside) for (const [who, clicks] of x.users) users.set(who, (users.get(who) || 0) + clicks);
      return {
        key,
        name,
        total: inside.filter((x) => !x.retired).length,
        used: inside.filter((x) => !x.retired && x.clicks).length,
        clicks: inside.reduce((n, x) => n + x.clicks, 0),
        at: inside.reduce((t, x) => (x.at && (!t || new Date(x.at) > new Date(t)) ? x.at : t), ""),
        users: [...users],
      };
    })
    .sort((a, b) => b.clicks - a.clicks);
  rows.forEach((x, i) => (x.rank = i && rows[i - 1].clicks === x.clicks ? rows[i - 1].rank : i + 1));
  return up ? rows.reverse() : rows;
}

// 是谁点的，直接写在名称下面
function usageWho(users, names, saves = false) {
  return users
    .slice()
    .sort((a, b) => b[1] - a[1])
    .map(
      ([who, clicks, done]) =>
        '<br><small class="usage-who">' +
        e(names.get(who)) +
        "：" +
        clicks +
        " 次" +
        (saves ? "，成功 " + done : "") +
        "</small>",
    )
    .join("");
}

function drawUsage(done = "") {
  const area = dlg.querySelector("#usageBody"),
    view = usageView,
    { data } = view,
    { rows, all } = usageRows(view),
    summary = !view.screen,
    first = data.switches[0],
    names = usageNames(data.users);
  const option = (value, label, now) =>
    '<option value="' + e(value) + '"' + (value === now ? " selected" : "") + ">" + e(label) + "</option>";
  const press = (use, attr, value, label, on) =>
    '<button data-use="' +
    use +
    '" type="button" class="' +
    (on ? "" : "secondary") +
    '" ' +
    attr +
    '="' +
    value +
    '" aria-pressed="' +
    on +
    '">' +
    label +
    "</button>";
  const groups = { "": "全部", often: "常用", seldom: "少用", never: "从未使用" },
    size = (key) => (key ? all.filter((x) => x.group === key).length : all.length);
  const last = fdate(new Date()),
    atEnd = view.unit === "day" ? view.day >= last : view.day.slice(0, 7) >= last.slice(0, 7);
  area.innerHTML =
    '<p class="meta">仅开发者账号可见。' +
    (first
      ? "统计从 " + e(beijingDateKey(first[0])) + " 开始，以前的点击补不出来。"
      : "统计还没有打开过。打开后才开始累计。") +
    "</p>" +
    '<div class="ios-settings-card">' +
    managementLine("usage.switch", "统计开关", "receipt", 'id="usageSwitch" role="switch" aria-checked="' + data.on + '"', "switch") +
    '</div><div class="actions" role="group" aria-label="时间范围">' +
    press("usage.range", "data-usage-unit", "day", "日", view.unit === "day") +
    press("usage.range", "data-usage-unit", "month", "月", view.unit === "month") +
    press("usage.range", "data-usage-unit", "all", "全部时间", view.unit === "all") +
    "</div>" +
    (view.unit === "all"
      ? ""
      : '<div class="row finance-date-turn"><button data-use="usage.prev" type="button" class="secondary" data-usage-turn="-1">‹ 前一' +
        (view.unit === "day" ? "天" : "月") +
        '</button><b translate="no" data-usage-when>' +
        e(view.unit === "day" ? view.day : view.day.slice(0, 7)) +
        '</b><button data-use="usage.next" type="button" class="secondary" data-usage-turn="1"' +
        (atEnd ? " disabled" : "") +
        ">后一" +
        (view.unit === "day" ? "天" : "月") +
        " ›</button></div>") +
    '<div class="fields"><label>用户<select data-usage-who>' +
    option("", "全部用户", view.who) +
    [
      ["owner", "店主和其他用户"],
      ["warehouse", "全部库房"],
    ]
      .filter(([role]) => data.users.filter((u) => u.role === role).length > 1)
      .map(([role, label]) => option("role:" + role, label, view.who))
      .join("") +
    data.users.map((u) => option(u.who, names.get(u.who), view.who)).join("") +
    "</select></label><label>画面<select data-usage-screen>" +
    option("", "按画面汇总", view.screen) +
    option("*", "全部按钮", view.screen) +
    Object.entries(USAGE_SCREENS)
      .map(([key, label]) => option(key, label, view.screen))
      .join("") +
    "</select></label></div>" +
    (summary
      ? ""
      : '<div class="actions" role="group" aria-label="使用频率">' +
        Object.entries(groups)
          .map(([key, label]) =>
            press("usage.group", "data-usage-group", key, label + " " + size(key), view.group === key),
          )
          .join("") +
        "</div>") +
    '<div class="actions">' +
    (summary
      ? ""
      : '<button data-use="usage.back" type="button" class="secondary" data-usage-back>‹ 全部画面</button>') +
    '<button data-use="usage.order" type="button" class="secondary" data-usage-order>' +
    (view.up ? "从少到多 ↑" : "从多到少 ↓") +
    '</button><button data-use="usage.refresh" type="button" class="secondary" data-usage-refresh>刷新</button></div>' +
    '<p role="status" data-usage-status hidden></p>' +
    (summary
      ? '<table class="usage-table"><thead><tr><th>排行</th><th>画面</th><th>点击</th><th>用过的按钮</th><th>最后使用</th></tr></thead><tbody>' +
        usageScreens({ all }, view.up)
          .map(
            (x) =>
              "<tr><td>" +
              x.rank +
              '</td><td><button data-use="usage.screen" type="button" data-usage-open="' +
              x.key +
              '">' +
              e(x.name) +
              " ›</button>" +
              usageWho(x.users, names) +
              "</td><td>" +
              x.clicks +
              "</td><td>" +
              x.used +
              "/" +
              x.total +
              "</td><td>" +
              (x.at ? e(usageTime(x.at)) : "没点过") +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>"
      : rows.length
        ? '<table class="usage-table"><thead><tr><th>排行</th><th>按钮</th><th>点击</th><th>成功</th><th>最后使用</th></tr></thead><tbody>' +
          rows
            .map(
              (x) =>
                "<tr><td>" +
                x.rank +
                "</td><td><b>" +
                e(x.name) +
                "</b>" +
                (view.screen === "*" ? "<br><small>" + e(USAGE_SCREENS[x.screen]) + "</small>" : "") +
                usageWho(x.users, names, x.saves) +
                "</td><td>" +
                x.clicks +
                "</td><td>" +
                (x.saves ? x.done : "—") +
                "</td><td>" +
                (x.at ? e(usageTime(x.at)) : "没点过") +
                "</td></tr>",
            )
            .join("") +
          "</tbody></table>"
        : '<p class="empty">没有符合条件的按钮</p>') +
    '<p class="meta">' +
    (summary ? "点画面名称，看里面每个按钮。" : "达到最高次数十分之一的算常用。") +
    "免登录体验不统计。0 次只代表统计打开期间没点过；月结、恢复备份这类按钮平时就少用，不代表没用。</p>" +
    (data.switches.length > 1
      ? '<p class="meta">开关记录：' +
        data.switches
          .slice(-6)
          .map(([at, on]) => e(usageTime(at)) + (on ? " 打开" : " 关闭"))
          .join(" · ") +
        "</p>"
      : "") +
    (data.users.length
      ? '<div class="actions"><button data-use="usage.clear" type="button" class="danger" data-usage-clear>' +
        (names.has(view.who) ? "清理这个用户的统计" : "清理全部统计") +
        "</button></div>"
      : "");
  wireUsage(area, names);
  if (done) showMessage(area.querySelector("[data-usage-status]"), done, "ok");
}

function wireUsage(area, names) {
  const view = usageView,
    status = area.querySelector("[data-usage-status]");
  const set = (change) => {
    Object.assign(view, change);
    drawUsage();
  };
  const reload = (change) => {
    Object.assign(view, change);
    showMessage(status, "正在读取…");
    void loadUsage();
  };
  const run = async (work, done) => {
    for (const x of area.querySelectorAll("button,select")) x.disabled = true;
    try {
      const answer = await work();
      check(answer?.status === "ok", "只有开发者账号可以操作");
      await loadUsage(done);
    } catch (err) {
      if (!area.isConnected) return;
      drawUsage();
      showMessage(area.querySelector("[data-usage-status]"), err.message || "没有成功，请稍后再试");
    }
  };
  area.querySelectorAll("[data-usage-unit]").forEach((b) => (b.onclick = () => reload({ unit: b.dataset.usageUnit })));
  area.querySelectorAll("[data-usage-turn]").forEach(
    (b) =>
      (b.onclick = () => {
        const step = Number(b.dataset.usageTurn),
          [y, m] = view.day.split("-").map(Number);
        reload({
          day:
            view.unit === "day"
              ? financeShiftDay(view.day, step)
              : new Date(Date.UTC(y, m - 1 + step, 1)).toISOString().slice(0, 10),
        });
      }),
  );
  area.querySelector("[data-usage-who]").onchange = (ev) => set({ who: ev.target.value });
  area.querySelector("[data-usage-screen]").onchange = (ev) => set({ screen: ev.target.value });
  area.querySelectorAll("[data-usage-group]").forEach((b) => (b.onclick = () => set({ group: b.dataset.usageGroup })));
  area.querySelector("[data-usage-order]").onclick = () => set({ up: !view.up });
  area.querySelector("[data-usage-refresh]").onclick = () => reload({});
  area
    .querySelectorAll("[data-usage-open]")
    .forEach((b) => (b.onclick = () => set({ screen: b.dataset.usageOpen, group: "" })));
  const back = area.querySelector("[data-usage-back]");
  if (back) back.onclick = () => set({ screen: "", group: "" });
  area.querySelector("#usageSwitch").onclick = () => {
    const on = !view.data.on;
    if (!on && !appConfirm("关闭后不再统计，已有的数字保留。确定关闭？")) return;
    void run(() => V3Cloud.usageAdmin("switch", { p_on: on }), on ? "统计已打开" : "统计已关闭");
  };
  const clear = area.querySelector("[data-usage-clear]");
  if (clear)
    clear.onclick = () => {
      const one = names.has(view.who),
        what = one ? "「" + names.get(view.who) + "」的统计" : "全部用户的统计";
      if (!appConfirm("清理" + what + "？所有日期的次数都会删除，不能恢复。业务账目不受影响。")) return;
      void run(async () => {
        const answer = await V3Cloud.usageAdmin("clear", { p_who: one ? view.who : null });
        if (one) view.who = "";
        return answer;
      }, "已清理" + what);
    };
}
