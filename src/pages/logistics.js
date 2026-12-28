"use strict";

// 物流登记窗口。从发货页或业务详情打开；没指定销售单时先选一张。
const LOGISTICS_CHOICES = 200;

// 指定了销售单就只有这一张；没指定时列还没登记的，新的在前
function logisticsSaleChoices(saleId) {
  return saleId
    ? d.sales.filter((s) => s.id === saleId)
    : d.sales
        .filter((s) => canRegisterLogistics(s) && !s.logistics)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

function logisticsSaleOptions(saleId) {
  const customers = new Map(d.customers.map((c) => [c.id, c.name])),
    pairs = groupRows(d.sale_lines, "sale_id");
  return logisticsSaleChoices(saleId)
    .slice(0, LOGISTICS_CHOICES)
    .map(
      (s) =>
        '<option value="' +
        e(s.id) +
        '"' +
        (s.id === saleId ? " selected" : "") +
        ">" +
        e(
          [customers.get(s.customer_id), orderNumber(s), pairs(s.id).reduce((n, l) => n + l.qty, 0) + " 双"].join(
            " · ",
          ),
        ) +
        "</option>",
    )
    .join("");
}

function logisticsRows(row) {
  const money = (fen) => (fen === undefined ? "—" : "¥" + statementMoney(fen));
  return [
    ["登记日期", row.date],
    ...LOGISTICS_TEXT.map(([key, name]) => [name, row[key]]),
    ["件数", row.pieces ? row.pieces + " 件" : ""],
    [
      "寄付/到付",
      "prepaid_fen" in row || "collect_fen" in row ? money(row.prepaid_fen) + " / " + money(row.collect_fen) : "",
    ],
  ].filter(([, value]) => value);
}

/** 发货单里显示店主在「物流登记」填的内容；库房填的另外读取。 */
function ownerLogisticsFields(saleId) {
  const row = get(d, "sales", saleId).logistics;
  if (!row) return "";
  return (
    "<section data-owner-logistics><h3>店主登记的物流</h3>" +
    logisticsRows(row)
      .map(([label, value]) => warehouseDetailField(label, value))
      .join("") +
    attachmentPhotos(d, "logistics", saleId)
      .map((a) => attachmentPhotoTag(a, "photo"))
      .join("") +
    "</section>"
  );
}

function openLogistics(saleId = "") {
  if (!ownerMode() || saving) return;
  const sale = d.sales.find((s) => s.id === saleId),
    options = logisticsSaleOptions(saleId);
  if (!options) return appAlert("没有可登记物流的销售单。");
  if (sale && !canRegisterLogistics(sale))
    return appAlert(isPickup(sale) ? "客户自提的单不用登记物流" : "已取消的订单不能登记物流");
  const saved = sale?.logistics || null,
    first = saved || (sale ? logisticsDefaults(d, saleId) : { goods: "鞋" }),
    input = (key, attributes = "") =>
      '<input name="' + key + '" value="' + e(first[key] ?? "") + '" autocomplete="off" ' + attributes + ">",
    text = Object.fromEntries(
      LOGISTICS_TEXT.map(([key, name, max]) => [
        key,
        "<label><span>" +
          name +
          "</span>" +
          input(key, 'maxlength="' + max + '"' + (key === "phone" ? ' type="tel"' : "")) +
          "</label>",
      ]),
    ),
    fee = (key, name) =>
      '<input name="' +
      key +
      '" type="number" inputmode="decimal" min="0" step="0.01" placeholder="' +
      name +
      '" aria-label="' +
      name +
      '（元）" value="' +
      (first[key + "_fen"] === undefined ? "" : statementMoney(first[key + "_fen"])) +
      '">';
  dlg.innerHTML =
    '<form class="logistics-form" novalidate><div class="row"><h2 tabindex="-1" autofocus>物流登记</h2><input name="date" type="date" aria-label="登记日期" max="' +
    fdate(new Date()) +
    '" value="' +
    e(first.date || fdate(new Date())) +
    '"></div>' +
    (mode === "demo" ? '<p class="notice">体验数据所有人可见，请勿填写真实姓名、电话或上传真实物流单。</p>' : "") +
    '<label class="logistics-sale"><span>关联销售单</span><select name="sale"' +
    (sale ? " disabled" : "") +
    ">" +
    (sale ? "" : '<option value="">请选择</option>') +
    options +
    "</select></label>" +
    (logisticsSaleChoices(saleId).length > LOGISTICS_CHOICES
      ? '<p class="meta" data-logistics-older>这里只列最近 200 张。更早的单，请到「业务记录」找到那张，点「详情」再登记物流。</p>'
      : "") +
    '<div class="logistics-photo-actions"><label class="secondary">拍照<input data-use="logistics.camera" type="file" accept="image/*" capture="environment" data-logistics-photo></label><label class="secondary">相册导入<input data-use="logistics.album" type="file" accept="image/*" multiple data-logistics-photo></label></div><div class="logistics-photos" data-logistics-photos></div>' +
    text.carrier +
    text.goods_no +
    text.recipient +
    text.phone +
    text.from +
    text.to +
    text.goods +
    "<label><span>件数</span>" +
    input("pieces", 'type="number" inputmode="numeric" min="1" step="1"') +
    '</label><div class="logistics-fee"><span>寄付/到付（元）</span>' +
    fee("prepaid", "寄付") +
    fee("collect", "到付") +
    "</div>" +
    text.tracking_no +
    text.note +
    '<p class="meta">运费只作登记，不计入欠款和毛利。' +
    (mode === "demo" ? "" : "照片加密保存。") +
    '</p><p class="notice" role="status" hidden></p><div class="logistics-buttons">' +
    btn("logistics.cancel", "取消", "close") +
    '<button data-use="logistics.save" type="submit">保存登记</button></div></form>';
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    strip = form.querySelector("[data-logistics-photos]"),
    old = sale ? d.attachments.filter((a) => a.business_type === "logistics" && a.business_id === saleId) : [],
    removed = [],
    photos = [];
  let draftNo = 0, // 换一张销售单加一；前一张没处理完的照片和没读回来的资料，凭它作废
    photosPending = 0;
  const report = (message) => {
    showMessage(status, message);
  };
  const drawPhotos = () => {
    const kept = old.filter((a) => !removed.includes(a.id));
    strip.innerHTML =
      '<p class="meta">原始照片 ' +
      (kept.length + photos.length) +
      " / " +
      LOGISTICS_PHOTOS +
      "</p>" +
      kept
        .map(
          (a) =>
            "<figure>" +
            attachmentPhotoTag(a, "photo") +
            '<button data-use="logistics.dropOld" type="button" class="secondary" data-drop-old="' +
            e(a.id) +
            '">移除</button></figure>',
        )
        .join("") +
      photos
        .map(
          (photo, i) =>
            '<figure><img class="photo" alt="物流照片" src="' +
            photo +
            '"><button data-use="logistics.dropNew" type="button" class="secondary" data-drop-new="' +
            i +
            '">移除</button></figure>',
        )
        .join("");
    strip
      .querySelectorAll("[data-drop-old]")
      .forEach((b) => (b.onclick = () => (removed.push(b.dataset.dropOld), drawPhotos())));
    strip
      .querySelectorAll("[data-drop-new]")
      .forEach((b) => (b.onclick = () => (photos.splice(Number(b.dataset.dropNew), 1), drawPhotos())));
  };
  drawPhotos();
  form.querySelectorAll("[data-logistics-photo]").forEach(
    (picker) =>
      (picker.onchange = async () => {
        report("");
        const mine = draftNo,
          files = [...picker.files];
        picker.value = "";
        for (const file of files) {
          if (mine !== draftNo) return; // 已换了别的销售单，剩下的不要
          if (old.length - removed.length + photos.length >= LOGISTICS_PHOTOS) {
            report("照片最多 " + LOGISTICS_PHOTOS + " 张");
            break;
          }
          photosPending++;
          try {
            // 物流单上的字小，比商品照片存得清楚些；加密后不能超过数据库每张 40 万字符。体验空间小，仍按商品照片存
            const photo = await (mode === "demo" ? photoData(file) : photoData(file, 1100, 0.5, 29e4));
            if (mine !== draftNo) return;
            photos.push(photo);
          } catch (err) {
            if (mine !== draftNo) return;
            report(err.message);
          }
          photosPending--;
        }
        if (form.isConnected) drawPhotos();
      }),
  );
  const chooser = form.elements.sale;
  const limitDate = (id) => {
    form.elements.date.min = fdate(d.sales.find((s) => s.id === id)?.created_at); // 日历里不能选开单日以前
  };
  if (sale) limitDate(saleId);
  // 一次列出全部问题，标出是哪几项；已填的内容和照片都留着
  const showProblems = (problems) => {
    for (const el of form.querySelectorAll("[data-logistics-bad]")) {
      el.removeAttribute("aria-invalid");
      delete el.dataset.logisticsBad;
    }
    for (const { field } of problems) {
      const el = form.elements[field];
      el.setAttribute("aria-invalid", "true");
      el.dataset.logisticsBad = "";
    }
    report(
      problems
        .map(({ text, value }) => interfaceLanguage.translate(text).replace("{n}", () => value))
        .join(interfaceLanguage.translate("；")),
    );
    if (!problems.length) return;
    form.elements[problems[0].field].focus({ preventScroll: true });
    status.scrollIntoView({ block: "nearest" });
  };
  // 选好销售单后带出收货人等，已经手填的不覆盖
  const typed = new Set();
  let chosenSale = chooser.value;
  form.addEventListener("input", (ev) => {
    if (ev.target.name && ev.target !== chooser) typed.add(ev.target.name);
    if (form.querySelector("[data-logistics-bad]")) showProblems([]); // 开始改了，旧提示就收起，保存时重新核对
  });
  // 上一张单的内容和照片全部清掉，回到刚打开的样子
  const clearDraft = () => {
    draftNo++;
    photosPending = 0;
    photos.length = 0;
    typed.clear();
    for (const el of form.elements)
      if (el.name && el !== chooser) el.value = { date: fdate(new Date()), goods: "鞋" }[el.name] || "";
    showProblems([]);
    drawPhotos();
  };
  chooser.onchange = () => {
    if (chooser.value === chosenSale) return;
    if (chosenSale) {
      const filled = typed.size || photos.length || photosPending;
      if (filled && !appConfirm("换销售单会清空这张单已填的资料和照片。确定换吗？")) {
        chooser.value = chosenSale;
        return;
      }
      clearDraft();
    }
    chosenSale = chooser.value;
    limitDate(chosenSale);
    if (!chosenSale) return;
    for (const [key, value] of Object.entries(logisticsDefaults(d, chooser.value)))
      if (!typed.has(key)) form.elements[key].value = value;
    fillFromWarehouse(chooser.value);
  };
  // 库房发货时填过的公司、单号，直接带过来
  async function fillFromWarehouse(id) {
    if (saved || !(mode === "demo" || (mode === "cloud" && warehouseDesk.enabled))) return;
    const mine = draftNo;
    try {
      const x = (await requestOwnerShipmentLogistics("search_logistics", {}))?.[id];
      if (!x || !form.isConnected || mine !== draftNo) return; // 读回来时已换了别的单，就不用
      for (const key of ["carrier", "tracking_no"]) if (x[key] && !typed.has(key)) form.elements[key].value = x[key];
    } catch {} // 读不到就手填
  }
  if (sale) fillFromWarehouse(saleId);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const target = saleId || chooser.value,
      values = Object.fromEntries(
        [...form.elements].filter((x) => x.name && x.name !== "sale").map((x) => [x.name, x.value]),
      );
    // 按此刻最新的原单核对；真正写入时 saveLogistics 还会再核对一次
    const problems = logisticsProblems(d, target, values, old.length - removed.length + photos.length);
    showProblems(problems);
    if (problems.length) return;
    if (photosPending) return report("照片还在处理，请稍候再保存。");
    const submit = form.querySelector("[type=submit]");
    if (submit.disabled) return;
    submit.disabled = true;
    report("正在保存…");
    const ok = await act(
      () => saveLogistics(d, target, values, { photos, removed, expected: saved }),
      report,
      () => {},
    );
    if (ok) dlg.close();
    else if (submit.isConnected) submit.disabled = false;
  };
  if (!dlg.open) {
    rememberScreen();
    dlg.showModal();
  }
  dlg.scrollTop = 0;
}
