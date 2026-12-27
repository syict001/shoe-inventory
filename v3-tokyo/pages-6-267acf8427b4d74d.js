"use strict";
// pages/supplier-orders
function purchaseDrafts(data) {
  return data.shops[0]?.purchase_drafts || [];
}

function supplierOrderData(pending) {
  const clean = (value) =>
    String(value ?? "")
      .replace(/[\r\n\t]+/g, " ")
      .trim(); // 原文字按字段处理，禁止换行打乱布局。
  let pairs = 0,
    cartons = 0,
    fen = 0;
  const rows = pending.groups.map((row) => {
    const boxes = row.box?.boxes ?? 0; // 散双不假装成整箱。
    const sizes = row.box
      ? checkedBoxRun(row.box.sizes, row.box.counts, row.box.capacity)
      : [{ size: row.size, qty: Number(row.qty) }]; // 复用入库配码校验和数据。
    const each = sizes.reduce((sum, item) => sum + item.qty, 0),
      qty = each * (boxes || 1); // 配码是每箱，数量列是所有箱合计。
    pairs += qty;
    cartons += boxes;
    const cost = Number(row.cost) > 0 ? Math.round(Number(row.cost) * 100) : 0,
      amount = cost * qty;
    fen = cost && fen !== null ? fen + amount : null; // 有一款没填进价，就不写总额
    return { model: clean(row.sku), color: clean(row.color), boxes, each, sizes, qty, cost, amount };
  });
  check(rows.length > 0, "请添加一条订货明细。");
  return {
    number: clean(pending.doc_no),
    supplier: clean(pending.supplier),
    date: beijingDateKey(pending.created_at),
    arrival: clean(pending.arrival),
    recipient: clean(pending.delivery?.recipient),
    phone: clean(pending.delivery?.phone),
    address: clean(pending.delivery?.address),
    note: clean(pending.supplier_note),
    rows,
    pairs,
    cartons,
    fen,
  };
}

function supplierWorkDraftList(data) {
  const rows = supplierWorkDrafts(data);
  return rows.length
    ? '<details class="panel purchase-work-drafts" data-order-work-list><summary data-use="order.drafts">订货草稿 · ' +
        rows.length +
        "</summary>" +
        rows
          .map(
            (row) =>
              '<div class="record pending-purchase-card"><b>' +
              e(row.fields?.party || "未选供货商") +
              " · " +
              e(row.lines?.find((x) => x.fields?.sku)?.fields.sku || "未填型号") +
              "</b>" +
              btn("order.draftContinue", "继续填写", "supplier-work-draft:" + row.id) +
              "</div>",
          )
          .join("") +
        "</details>"
    : "";
}

async function captureSupplierWorkDraft(form) {
  const fields = Object.fromEntries(
    ["party", "memo", "supplierArrival", "supplierNote"].map((key) => [key, String(form.elements[key]?.value ?? "")]),
  );
  if (form.supplierReceivingChoiceTouched)
    fields.supplierReceivingChoice = form.elements.supplierReceivingChoice?.value || ""; // 只记用户临时改的地址，不锁死后来变动的默认。
  const lines = [...form.querySelector("#lines").children].map((row) => {
    const names = ["sku", "name", "color", "cost", "size", "qty", "category", "brandPick", "brandNew"];
    const values = Object.fromEntries(
      names.map((key) => [
        key,
        row.querySelector(
          key === "color" && row.hasAttribute("data-box-row") ? "[data-carton-color]" : '[name="' + key + '"]',
        )?.value ?? "",
      ]),
    );
    return { box: row.readCartonWork?.() || null, fields: values };
  });
  let photo = form.pendingPhoto || "";
  const file = form.elements.image?.files?.[0];
  if (file) photo = await photoData(file);
  const base = form.supplierWorkDraft;
  return { id: base?.id || appRandomUUID(), version: appRandomUUID(), fields, lines, photo, updated_at: stamp() };
}

function restoreSupplierWorkDraft(form, lines, draft, calc) {
  form.supplierWorkDraft = { id: draft.id, version: draft.version };
  for (const [key, value] of Object.entries(draft.fields || {}))
    if (form.elements[key]) form.elements[key].value = value;
  const choice = form.elements.supplierReceivingChoice;
  if (choice && choice.value && draft.fields?.supplierReceivingChoice) {
    form.supplierReceivingChoiceTouched = true;
    choice.onchange?.();
  } else if (choice && !choice.value) paintSupplierReceivingSummary(form); // 地址已变时恢复有效默认。
  form.pendingPhoto = draft.photo || "";
  if (form.pendingPhoto) form.querySelector("#entryPhotoStatus").textContent = interfaceLanguage.translate("已选照片");
  if (draft.lines?.length) {
    lines.replaceChildren();
    for (const item of draft.lines) {
      lines.insertAdjacentHTML("beforeend", item.box ? boxLine() : purchaseLine());
      const row = lines.lastElementChild;
      for (const [name, value] of Object.entries(item.fields || {})) {
        if (name === "category" && item.box) continue; // 箱型组件恢复该字段，同时更新按钮。
        const field = row.querySelector(name === "color" && item.box ? "[data-carton-color]" : '[name="' + name + '"]');
        if (field) field.value = value;
        if (name === "brandPick" && value === "new:" && field) brandEditorChange(field.closest("[data-brand-editor]"));
      }
      if (item.box) {
        wireCartonRow(row, calc);
        row.restoreCartonWork(item.box);
      }
    }
  }
  calc();
  draftTouched = false;
}

async function saveSupplierWorkForm(form, report) {
  if (saving || !form?.isConnected) return false;
  try {
    if (syncPending) await syncPending;
    if (!form.isConnected || saving) return false;
    const record = await captureSupplierWorkDraft(form);
    if (!form.isConnected || saving) return false;
    const base = form.supplierWorkDraft;
    const ok = await act(
      () => recordSupplierWorkDraft(d, base, record),
      report,
      () => {},
      false,
    );
    if (ok && form.isConnected) {
      form.supplierWorkDraft = { id: record.id, version: record.version };
      draftTouched = false;
      document.querySelector("[data-order-work-list]")?.remove(); // 列表立即显示已存草稿，不重画填写中的表单。
      form.insertAdjacentHTML("beforebegin", supplierWorkDraftList(d));
    }
    return ok;
  } catch (err) {
    report(err.message);
    return false;
  }
}

function offerSupplierWorkDraftBeforeLeave(proceed) {
  const form = document.getElementById("entry");
  if (!draftTouched || screen !== "purchase" || form?.dataset.purchaseStage !== "order") return false;
  let dialog = document.getElementById("supplierWorkLeave");
  if (dialog?.open) return true;
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "supplierWorkLeave";
    dialog.setAttribute("aria-labelledby", "supplierWorkLeaveTitle");
    document.body.append(dialog);
    interfaceLanguage.watch(dialog);
  }
  dialog.innerHTML =
    '<div class="row"><h2 id="supplierWorkLeaveTitle">订货单尚未保存</h2></div><p>还没填完也可以保存草稿，下次继续填写。</p><p data-work-leave-status class="meta" role="status" hidden></p><div class="actions"><button data-use="order.leaveSave" type="button" data-work-save>保存草稿</button><button data-use="order.leaveContinue" type="button" class="secondary" data-work-continue>继续填写</button><button data-use="order.leaveDiscard" type="button" class="danger" data-work-discard>不保存离开</button></div>';
  const save = dialog.querySelector("[data-work-save]"),
    status = dialog.querySelector("[data-work-leave-status]"),
    buttons = [...dialog.querySelectorAll("button")];
  const report = (msg) => {
    showMessage(status, msg);
  };
  const finish = () => {
    draftTouched = false;
    dialog.close();
    proceed();
  };
  dialog.querySelector("[data-work-continue]").onclick = () => dialog.close();
  dialog.querySelector("[data-work-discard]").onclick = finish;
  dialog.oncancel = (event) => {
    if (save.disabled) event.preventDefault();
  };
  save.onclick = async () => {
    if (save.disabled) return;
    buttons.forEach((button) => (button.disabled = true));
    report("正在保存草稿…");
    try {
      if (await saveSupplierWorkForm(form, report)) finish();
    } finally {
      buttons.forEach((button) => (button.disabled = false));
    }
  };
  dialog.showModal();
  return true;
}

function configurePurchaseOrderForm(form) {
  if (!form.querySelector("[data-supplier-order-fields]"))
    form
      .querySelector("#total")
      .insertAdjacentHTML(
        "beforebegin",
        '<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div><section class="panel" data-supplier-receiving-panel hidden style="display:none"><div class="meta" data-supplier-receiving-summary></div></section>',
      ); // 订货只显示默认资料，不再逐单输入。
  form.elements.supplierArrival.min = fdate(form.pendingPurchase ? purchaseDrafts(d).find((p) => p.id === form.pendingPurchase.id)?.created_at : new Date());
  // Preserve the actual controls (including File input and listeners) while moving
  // optional order-only fields into one collapsed disclosure. Receiving details
  // and payment fields retain their existing visibility/validation rules.
  const memo = form.elements.memo?.closest("label"),
    photo = form.querySelector(".entry-photo"),
    extras = form.querySelector("[data-supplier-order-fields]");
  if (memo && photo && extras && !form.querySelector(".purchase-more-info")) {
    const paymentFields = memo.parentElement;
    const onlyPayment = [...paymentFields.children]
      .filter((el) => el !== memo)
      .every((el) => el.querySelector("[name=paid],[name=payMethod]"));
    const more = document.createElement("details");
    more.className = "purchase-more-info";
    const summary = document.createElement("summary");
    summary.setAttribute("translate", "no");
    summary.dataset.use = "purchase.moreInfo";
    summary.dataset.purchaseMoreSummary = "";
    more.append(summary);
    const putLabel = () => {
      const lang = document.documentElement.lang?.split("-")[0] || "zh",
        label = { zh: "更多信息", en: "More information", ja: "その他の情報" }[lang] || "更多信息";
      const count = ["memo", "supplierArrival", "supplierNote"].filter((name) =>
        String(form.elements[name]?.value || "").trim(),
      ).length;
      summary.textContent = label + (count ? " · " + count : "");
    };
    summary.paintPurchaseMoreLabel = putLabel;
    putLabel();
    queueMicrotask(putLabel);
    form.addEventListener("change", putLabel);
    form.addEventListener("input", putLabel);
    form.querySelector("#total").before(more);
    more.before(photo); // 拍照直接看得到，不藏在「更多信息」里
    more.append(memo, extras);
    if (onlyPayment) paymentFields.classList.add("purchase-empty-payment-fields");
    // Existing central submit/invalid validation must always be able to focus an
    // optional field and show its error, including a selected image failure.
    more.addEventListener(
      "invalid",
      () => {
        more.open = true;
      },
      true,
    );
  }
  paintSupplierReceivingSummary(form);
  form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate("预览订货"); // Make the action explicit.
  const status = form.querySelector("#entryStatus"); // Explain where to finish without adding another form.
  showMessage(status, "选好鞋码和双数，保存后生成订货单，可转发微信。", "note"); // No operation has posted yet.
}

// 店主在「管理」里打开后，进货页才能不订货直接入库。整个账套共用，默认关。
function directIntakeAllowed(data) {
  return data.shops[0]?.allow_direct_intake === true;
}

// 店主在「管理」里打开后，销售开单才出现「个别尺码不同价格」。整个账套共用，默认关。
function sizePricesAllowed(data) {
  return data.shops[0]?.sale_size_prices === true;
}

function setSizePrices(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].sale_size_prices = true;
    else delete x.shops[0].sale_size_prices;
  });
}

function setDirectIntake(data, on) {
  return atomic(data, (x) => {
    if (on) x.shops[0].allow_direct_intake = true;
    else delete x.shops[0].allow_direct_intake;
  });
}

// 在同一张表里切换订货和直接入库，已填的鞋款不清空
function mountPurchaseModeSwitch(form, payment, calc) {
  form.insertAdjacentHTML(
    "afterbegin",
    '<div class="sale-collection-buttons" role="group" aria-label="进货方式" data-purchase-mode><button data-use="purchase.modeOrder" type="button" data-purchase-mode-choice="order">先订货</button><button data-use="purchase.modeDirect" type="button" data-purchase-mode-choice="direct">货已到，直接入库</button></div>',
  );
  const orderOnly = () => [
    form.querySelector("[data-supplier-order-fields]"),
    form.querySelector("[data-supplier-receiving-panel]"),
    form.querySelector("[data-entry-work-save]"),
  ];
  const choose = (stage) => {
    const direct = stage === "direct";
    form.dataset.purchaseStage = stage;
    for (const b of form.querySelectorAll("[data-purchase-mode-choice]"))
      b.setAttribute("aria-pressed", String(b.dataset.purchaseModeChoice === stage));
    for (const box of payment) {
      box.hidden = !direct;
      box.style.display = direct ? "" : "none";
      for (const input of box.querySelectorAll("input,select,button")) input.disabled = !direct;
    }
    for (const box of orderOnly().filter(Boolean)) box.classList.toggle("purchase-order-only", direct);
    form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate(
      direct ? "预览直接入库" : "预览订货",
    );
    const status = form.querySelector("#entryStatus");
    showMessage(
      status,
      direct ? "确认后马上增加库存，不生成订货单。" : "选好鞋码和双数，保存后生成订货单，可转发微信。",
      "note",
    );
    calc();
  };
  form.querySelector("[data-purchase-mode]").onclick = (ev) => {
    const button = ev.target.closest("[data-purchase-mode-choice]");
    if (button && !saving) choose(button.dataset.purchaseModeChoice);
  };
  choose("order");
}

function preparePurchaseStages(form, pending, calc) {
  form.noValidate = true; // 由统一校验器显示全部缺项、定位，避免手机只挡住按钮。
  form.dataset.purchaseStage = pending ? "received" : "order"; // 用阶段决定付款校验，而不是靠标题判断。
  if (pending) {
    form.querySelector("[data-entry-preview]").textContent = interfaceLanguage.translate("预览到货入库"); // 仅用于已选待入库单。
    return;
  }
  configurePurchaseOrderForm(form); // 新开单初始化不受弹窗或保存状态影响。
  const hiddenControls = [
    form.querySelector("[data-purchase-payment]")?.closest(".sale-collection-label"),
    form.querySelector("[data-entry-cash-date]"),
    form.elements.paid?.closest("label")?.parentElement,
    form.elements.payMethod?.closest("label"),
  ]; // 订货不核付款日期或金额。
  for (const group of hiddenControls.filter(Boolean)) {
    group.hidden = true;
    group.style.display = "none"; // 避免布局样式盖过 hidden。
    for (const input of group.querySelectorAll("input,select,button")) input.disabled = true;
  }
  if (directIntakeAllowed(d)) mountPurchaseModeSwitch(form, hiddenControls.filter(Boolean), calc);
}

async function openSavedSupplierOrder(id) {
  if (!["cloud", "demo", "preview", "local"].includes(mode) || saving || dlg.open) return; // Duplicate taps must not open multiple dialogs.
  const pending = purchaseDrafts(d).find((row) => row.id === id); // Reload by ID from the current purchase list.
  if (!pending) return appAlert("这张待入库单已不存在，请刷新。"); // Do not recreate a processed order.
  if (
    mode !== "demo" &&
    !pending.paper_snapshot &&
    !(pending.delivery?.recipient && pending.delivery?.phone && pending.delivery?.address)
  )
    return appAlert("这张旧待入库单没有原始收货资料，不能补猜后转发。可从待入库列表继续办理到货。"); // 不篡改旧单。

  try {
    const originScreen = screen,
      originForm = document.getElementById("entry");
    const images = await renderStampedSupplierOrderPaper(pending); // 先完成盖章，再打开同一张可分享图片。
    if (dlg.open || saving || screen !== originScreen || document.getElementById("entry") !== originForm) return; // 加载完不打断其他弹窗或已切走的页面。
    const files = images.map(pickingImageFile), // 一次打包整份订货单
      shareable = canShareImages(files);
    dlg.innerHTML =
      '<div class="row"><h2>订货图片预览</h2>' +
      btn("order.imageClose", "关闭", "close") +
      "</div>" +
      imageSendHint(shareable) +
      '<div class="actions"><button data-use="order.imageShare" type="button" data-share-order>分享图片</button></div><p class="meta" data-share-order-status role="status" hidden></p><section data-order-image></section>'; // 打开图片是只读；只有明确保存才修改收货资料。
    const host = dlg.querySelector("[data-order-image]"),
      status = dlg.querySelector("[data-share-order-status]"),
      share = dlg.querySelector("[data-share-order]"); // Keep sharing errors inside the dialog.
    const report = (msg) => {
      showMessage(status, msg);
    }; // Indicate failed sharing clearly.
    function displayImages() {
      host.replaceChildren(); // 补录后替换预览和可下载图片，不留旧图入口。
      for (const item of images) {
        const card = document.createElement("section"); // A long order may have several image pages.
        card.className = "picking-image-card"; // Use the existing mobile layout.
        card.innerHTML =
          '<div class="actions"><a data-use="order.imageSave" class="picking-download" download>保存图片</a></div><p class="notice" role="status" hidden></p><img class="picking-image" alt="订货单图片">'; // 分享不支持时仍能逐页保存。
        card.querySelector("img").src = item.data; // Display the same file that will be shared.
        const link = card.querySelector("a");
        wireImageSave(link, item, card.querySelector("[role=status]"));
        if (inWeChat()) link.parentElement.remove(); // 微信里点保存没有反应，用长按
        host.appendChild(card); // Keep image pages in order.
      }
    }
    displayImages();
    if (!shareable) share.parentElement.remove(); // 点了也没用的按钮不显示
    share.onclick = async () => {
      try {
        await navigator.share({ files }); // 需要用户点击并选联系人，不能替用户直接发送。
      } catch (err) {
        report(err.name === "AbortError" ? "没有分享。要发送请再点一次。" : "分享没有完成，请长按图片保存或发送。");
      } // 取消不影响已保存的订货单。
    };
    dlg.showModal();
    dlg.scrollTop = 0; // Reuse standard close and navigation.
  } catch (err) {
    appAlert(err.message);
  } // A bad draft never posts inventory or payment.
}

function openCustomerOrderHistory(name, options = {}) {
  if (dlg.open && !options.restore) return;
  const fromManagement = !!options.customerId && !options.fromSale;
  const customer = d.customers.find((c) =>
    options.customerId
      ? c.id === options.customerId
      : options.saleCustomerId
        ? c.id === options.saleCustomerId && c.name === String(name || "").trim()
        : c.name === String(name || "").trim(),
  );
  if (!customer) {
    appAlert("请先选择已有客户。");
    return;
  }
  const sales = d.sales
      .filter((s) => s.customer_id === customer.id && !s.opening)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))),
    saleIds = new Set(sales.map((s) => s.id));
  const productById = new Map(d.products.map((p) => [p.id, p])),
    variantById = new Map(d.variants.map((v) => [v.id, v])),
    items = new Map(),
    returned = new Map();
  for (const line of d.sale_lines) {
    if (!saleIds.has(line.sale_id)) continue;
    const v = variantById.get(line.variant_id),
      p = productById.get(v?.product_id);
    if (!p) continue;
    if (!items.has(line.sale_id)) items.set(line.sale_id, []);
    items
      .get(line.sale_id)
      .push({ sku: p.sku, name: p.name, color: v.color, size: v.size, qty: line.qty, price: line.unit_price });
  }
  for (const r of d.returns) if (saleIds.has(r.sale_id)) returned.set(r.sale_id, (returned.get(r.sale_id) || 0) + 1);
  dlg.innerHTML =
    '<div class="row"><h2>' +
    (fromManagement ? "交易记录" : "历史订单") +
    "</h2>" +
    (options.fromDetail
      ? '<button data-use="transactions.back" type="button" class="secondary" data-party-back>返回</button>'
      : btn("transactions.close", "关闭", "close")) +
    "</div><p><strong>" +
    e(customer.name) +
    '</strong></p><input type="search" data-sale-history-search aria-label="搜索历史订单" placeholder="输入单号、日期或型号"><p class="meta" data-sale-history-count role="status"></p><div data-sale-history-list></div><button data-use="transactions.more" class="secondary" type="button" data-sale-history-more hidden>显示更多</button>';
  const q = dlg.querySelector("[data-sale-history-search]"),
    count = dlg.querySelector("[data-sale-history-count]"),
    list = dlg.querySelector("[data-sale-history-list]"),
    more = dlg.querySelector("[data-sale-history-more]");
  const tr = (key) => interfaceLanguage.translate(key);
  let cap = options.cap || 20;
  q.value = options.query || "";
  function draw() {
    const keys = q.value.trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
    const found = sales.filter((s) => {
      const text = [
        orderNumber(s),
        beijingDateKey(s.created_at),
        s.status,
        ...(items.get(s.id) || []).flatMap((r) => [r.sku, r.name, r.color, r.size]),
      ]
        .join(" ")
        .normalize("NFKC")
        .toLowerCase();
      return keys.every((key) => text.includes(key));
    });
    count.textContent = tr("共 {n} 张历史订单").replace("{n}", String(found.length));
    const totalFor = (s) => (items.get(s.id) || []).reduce((sum, line) => sum + cents(line.price) * line.qty, 0); // 使用原历史成交金额。
    list.innerHTML =
      (found.length
        ? businessCardSortBar("customer-history", [
            ["date", "日期"],
            ["number", "单号"],
            ["amount", "金额"],
          ])
        : "") +
        businessListSorted("customer-history", found, {
          date: (s) => s.created_at,
          number: (s) => orderNumber(s),
          amount: totalFor,
        })
          .slice(0, cap)
          .map((s) => {
            const lines = items.get(s.id) || [],
              total = lines.reduce((n, l) => n + cents(l.price) * l.qty, 0);
            const hint = [
              beijingDateKey(s.created_at),
              tr(s.status),
              returned.has(s.id) ? tr("退货") + " " + returned.get(s.id) : "",
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              '<div class="record"><div class="row"><b>' +
              e(orderNumber(s)) +
              "</b><strong>" +
              e(fmt(yuan(total))) +
              '</strong></div><p class="meta">' +
              e(hint) +
              "</p>" +
              lines
                .map(
                  (l) =>
                    '<small class="customer-history-line">' +
                    [[l.sku, l.color].filter(Boolean).join(" "), l.size + "码", "×" + l.qty + "双", fmt(l.price) + "/双"]
                      .map((x) => "<span>" + e(x) + "</span>")
                      .join("") +
                    "</small>",
                )
                .join("") +
              '<button data-use="transactions.open" class="secondary" type="button" data-customer-tx-sale="' +
              e(s.id) +
              '">查看订单</button>' +
              "</div>"
            );
          })
          .join("") || "<p>" + e(tr(fromManagement && !sales.length ? "暂无交易记录" : "没有匹配的历史订单")) + "</p>";
    more.hidden = found.length <= cap;
    wireBusinessListSort(list, "customer-history", () => {
      cap = 20;
      draw();
    }); // 对全部搜索结果排序后再逐页展示。
  }
  q.oninput = () => {
    cap = 20;
    draw();
  };
  more.onclick = () => {
    cap += 20;
    draw();
  };
  if (!fromManagement) list.dataset.fromSale = "1"; // 看完原单要回到这里，查询条件和位置都留着
  if (options.fromDetail) {
    list.dataset.fromDetail = "1";
    dlg.querySelector("[data-party-back]").onclick = () => partyDetail("customers", customer.id);
  }
  list.onclick = (ev) => {
    const button = ev.target.closest("[data-customer-tx-sale]");
    if (button && saleIds.has(button.dataset.customerTxSale)) showDetail("sale", button.dataset.customerTxSale);
  };
  draw();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = options.scroll || 0;
}

// 供货商改过名的，写现在的名字，并注明订货时的名字
function pendingSupplierName(p) {
  const now = d.suppliers.find((s) => s.id === p.supplier_id)?.name;
  return now && now !== p.supplier ? now + "（订货时叫 " + p.supplier + "）" : p.supplier;
}

function purchaseEntryBack(pending) {
  return (
    '<div class="purchase-entry-back">' +
    btn("order.back", "‹ 返回列表", "purchase-list") +
    (pending ? '<b translate="no">' + e(pending.doc_no + " · " + pendingSupplierName(pending)) + "</b>" : "") +
    "</div>"
  );
}

function pendingPurchaseList() {
  const drafts = purchaseDrafts(d);
  return drafts.length
    ? '<section class="panel"><h3>待入库 · ' +
        drafts.length +
        "</h3>" +
        drafts
          .slice()
          .reverse()
          .map(
            (p) =>
              '<div class="record pending-purchase-card"><b>' +
              e(p.doc_no) +
              " · " +
              e(pendingSupplierName(p)) +
              '</b><p class="meta" data-pending-dates>订货：' +
              e(beijingDateKey(p.created_at)) +
              (p.arrival ? " · 希望到货：" + e(p.arrival) : "") +
              '</p><div class="actions pending-purchase-actions">' +
              btn("order.receive", "到货入库", "pending-purchase:" + p.id) +
              btn("order.image", "订货图片", "saved-supplier-order:" + p.id) +
              btn("order.delete", "删除", "delete-pending-purchase:" + p.id, "danger") +
              "</div></div>",
          )
          .join("") +
        "</section>"
    : "";
}

function deletePendingPurchase(id) {
  if (saving || !mayLeaveDraft()) return;
  const pending = purchaseDrafts(d).find((p) => p.id === id);
  if (!pending || !appConfirm("确定删除这张待入库单？不会影响库存或付款。")) return;
  act(
    () =>
      atomic(d, (x) => {
        const drafts = purchaseDrafts(x),
          current = drafts.find((p) => p.id === id);
        check(current && current.updated_at === pending.updated_at, "这张待入库单已被修改或入库，请返回重新打开。");
        x.shops[0].purchase_drafts = drafts.filter((p) => p.id !== id);
      }),
    null,
    () => {
      draftTouched = false;
    },
  );
}

function restorePendingPurchase(form, lines, pending, calc) {
  form.pendingPurchase = { id: pending.id, updated_at: pending.updated_at };
  form.purchaseAutoPaid = pending.auto_paid === true;
  if (form.elements.payment_state) {
    form.elements.payment_state.value = pending.cash_state || "";
    form.elements.occurred_on.value = pending.occurred_on || "";
  } // 旧草稿无状态就让用户重选，不猜。
  form.pendingPhoto = pending.photo || "";
  if (form.pendingPhoto) form.querySelector("#entryPhotoStatus").textContent = interfaceLanguage.translate("已选照片");
  for (const name of ["paid", "memo", "payMethod"])
    form.elements[name].value = pending[name === "payMethod" ? "method" : name] ?? "";
  form.elements.party.value = pending.supplier;
  if (pending.arrival || pending.supplier_note) {
    // Restore supplier-only fields without turning a received order back into a draft.
    form
      .querySelector("#total")
      .insertAdjacentHTML(
        "beforebegin",
        '<div class="fields" data-supplier-order-fields><label>希望到货日期（选填）<input name="supplierArrival" type="date"></label><label>给供货商的备注（选填）<input name="supplierNote" maxlength="120"></label></div>',
      );
    form.elements.supplierArrival.value = pending.arrival || ""; // Preserve the originally requested date.
    form.elements.supplierNote.value = pending.supplier_note || ""; // Never substitute the internal remark.
  }
  lines.innerHTML = "";
  for (const group of pending.groups) {
    lines.insertAdjacentHTML("beforeend", group.box ? boxLine() : purchaseLine());
    const r = lines.lastElementChild;
    for (const name of ["sku", "name", "color", "cost", "category", "size", "qty"]) {
      const input =
        name === "color" && group.box ? r.querySelector("[data-carton-color]") : r.querySelector("[name=" + name + "]");
      if (input && group[name] != null) input.value = group[name];
    }
    r.querySelector("[data-brand-editor]").outerHTML = brandEditField(group.brand || "");
    if (group.brand && !r.querySelector("[name=brandPick]").value) {
      const select = r.querySelector("[name=brandPick]");
      select.value = "new:";
      const input = r.querySelector("[name=brandNew]");
      input.value = group.brand;
      input.disabled = false;
      input.required = true;
      input.closest("label").hidden = false;
    }
    if (group.box) {
      wireCartonRow(r, calc);
      r.restoreCartonDraft(group);
    }
  }
  calc();
  document.getElementById("entryStatus").hidden = false;
  document.getElementById("entryStatus").textContent =
    interfaceLanguage.translate("正在编辑待入库单") + " " + pending.doc_no;
}

function supplierWorkDrafts(data) {
  return data.shops[0]?.supplier_order_work_drafts || [];
}

function recordSupplierWorkDraft(data, base, record) {
  return atomic(data, (copy) => {
    const rows = supplierWorkDrafts(copy),
      old = rows.find((row) => row.id === record.id);
    check(base ? old?.version === base.version : !old, "这份草稿已被修改或生成订货单，请重新打开。");
    check(old || rows.length < 25, "草稿最多 25 份，请先处理已有草稿。");
    copy.shops[0].supplier_order_work_drafts = [record, ...rows.filter((row) => row.id !== record.id)];
  });
}

function consumeSupplierWorkDraft(data, base) {
  if (!base) return;
  const drafts = supplierWorkDrafts(data),
    current = drafts.find((row) => row.id === base.id);
  check(current?.version === base.version, "这份草稿已被修改或生成订货单，请重新打开。");
  data.shops[0].supplier_order_work_drafts = drafts.filter((row) => row.id !== base.id);
}

function formalSupplierOrderPaper() {
  return {
    version: 0,
    receiptFooter: "",
    sealText: "",
    styles: {},
    paperLayout: 2,
    kind: "supplier_order",
    environment: "formal",
    shopName: "鞋业订货",
    noSeal: true,
  };
}

function supplierOrderPaperSnapshot(data, layout) {
  if (!layout) return null;
  if (layout.environment === "formal") return formalSupplierOrderPaper();
  const active = data.shops[0]?.test_paper_settings;
  return {
    ...layout.paper.freezePaperAppearance(active, "supplier_order", layout.version),
    ...(mode === "demo" ? {} : { environment: "formal" }),
  };
}

function pendingPurchaseSupplier(data, current, draft, intake) {
  const name = word(draft.supplier);
  if (current?.supplier_id) {
    const supplier = supplierPurchaseParty(data, name, current.supplier_id);
    // Old and current names are aliases for the bound ID, even after name reuse.
    if (name === current.supplier || name === supplier.name)
      return { ...draft, supplier: current.supplier, supplierId: supplier.id };
    check(!intake, "供货商已修改，请先保存修改，再确认入库。");
    const replacement = supplierPurchaseParty(data, name);
    return { ...draft, supplier: name, supplierId: replacement?.id ?? null };
  }
  const supplier = supplierPurchaseParty(data, name);
  if (intake && current) {
    check(Object.hasOwn(current, "supplier_id"), "旧订货单未绑定供货商，请核对后先保存修改，再确认入库。");
    check(name === current.supplier && !supplier, "供货商档案已变化，请核对后先保存修改，再确认入库。");
  }
  return { ...draft, supplier: name, supplierId: supplier?.id ?? null };
}

function savePendingPurchase(data, base, id, draft, groups, photo, intake, layout = null) {
  // Never post costs different from the stored original carton amount.
  if (groups.some((g) => g.box && Object.hasOwn(g.box, "amount_cents"))) {
    const expanded = expandPurchaseBoxes(groups);
    const fields = (r) => [
      r.sku,
      r.name,
      r.color,
      r.size,
      r.category,
      r.brand,
      Number(r.qty),
      purchaseUnitCents(r.cost),
      r.box_no,
      r.box_title,
    ];
    check(
      JSON.stringify(expanded.lines.map(fields)) === JSON.stringify(draft.lines.map(fields)),
      "每箱金额与入库明细不一致，请重新预览。",
    );
  }
  return atomic(data, (x) => {
    const saved = purchaseDrafts(x),
      current = saved.find((r) => r.id === id);
    if (base) check(current && current.updated_at === base.updated_at, "这张待入库单已被修改或入库，请返回重新打开。");
    else check(!current, "这张待入库单已保存，请返回重新打开。");
    draft = pendingPurchaseSupplier(x, current, draft, intake);
    if (intake) {
      check(current || directIntakeAllowed(x), "店主已关闭直接入库，请先订货，再从待入库列表办理。");
      check(!x.purchases.some((p) => p.pending_purchase_id === id), "这批货已经入库，请到业务记录核对。");
      const newId = purchaseWithExtras(x, draft, photo, id),
        p = get(x, "purchases", newId);
      if (current) {
        p.pending_doc_no = current.doc_no;
        p.ordered_at = current.created_at;
        if (current.delivery) p.supplier_delivery = appCloneData(current.delivery);
      } // 保存到货单上的原订货收货资料，不改客户档案。
      if (!current) {
        p.direct_intake = true;
        consumeSupplierWorkDraft(x, draft.workDraft);
      }
      p.pending_purchase_id = id;
      if (current?.supplier_changes) p.supplier_changes = appCloneData(current.supplier_changes);
      if (current?.paper_snapshot?.paperLayout === 2)
        p.supplier_order_snapshot = { ...supplierOrderData(current), paper: appCloneData(current.paper_snapshot) };
      if (p.receipt_snapshot) p.receipt_snapshot.stamp = "入库专用章"; // 只锁定新入库原单，不改已盖过章的历史单。
      x.shops[0].purchase_drafts = saved.filter((r) => r.id !== id);
      return newId;
    }
    check(base || saved.length < 25, "待入库单最多 25 张，请先处理已有单据。");
    purchaseWithExtras(appCloneData(x), draft, photo, id);
    consumeSupplierWorkDraft(x, draft.workDraft); // 订货与移除未完草稿一起提交，不重复开单。
    const time = stamp();
    const doc_no =
      current?.doc_no ||
      "CG-" + orderPrefix("JH", time).split("-")[1] + "-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();
    const arrival = draft.arrival ?? current?.arrival ?? "",
      orderedOn = fdate(current?.created_at || time);
    check(!arrival || isCashDate(arrival), "希望到货日期不存在，请重新选择");
    check(!arrival || arrival === current?.arrival || arrival >= orderedOn, "希望到货日期不能早于订货日");
    const record = {
      id,
      doc_no,
      created_at: current?.created_at || time,
      updated_at: appRandomUUID(),
      supplier: draft.supplier,
      supplier_id: draft.supplierId,
      paid: draft.paid,
      auto_paid: draft.autoPaid === true,
      ...(draft.cashState ? { cash_state: draft.cashState, occurred_on: draft.occurredOn } : {}),
      memo: draft.memo,
      method: draft.method,
      arrival,
      supplier_note: draft.supplierNote ?? current?.supplier_note ?? "",
      delivery: draft.delivery || current?.delivery || {},
      groups: appCloneData(groups),
      photo,
    };
    if (current?.supplier_changes) record.supplier_changes = appCloneData(current.supplier_changes);
    if (current && (current.supplier_id !== record.supplier_id || current.supplier !== record.supplier))
      record.supplier_changes = [
        ...(record.supplier_changes || []),
        {
          from_id: current.supplier_id ?? null,
          from_name: current.supplier,
          to_id: record.supplier_id,
          to_name: record.supplier,
          changed_at: time,
        },
      ];
    if (current?.paper_snapshot) record.paper_snapshot = appCloneData(current.paper_snapshot);
    else if (!current && layout) record.paper_snapshot = supplierOrderPaperSnapshot(x, layout);
    x.shops[0].purchase_drafts = [...saved.filter((r) => r.id !== id), record];
    return id;
  });
}

// pages/supplier-receiving
function supplierDeliveryFields(delivery = {}) {
  return (
    '<fieldset data-supplier-delivery style="min-width:0;border:1px solid #d9e2dc;border-radius:8px;padding:10px;margin:10px 0"><legend>收货信息</legend><div class="fields"><label>收货人<input name="supplierRecipient" maxlength="60" value="' +
    e(delivery.recipient || "") +
    '"></label><label>联系电话<input name="supplierPhone" type="tel" inputmode="tel" maxlength="25" value="' +
    e(delivery.phone || "") +
    '"></label></div><label>收货地址<input name="supplierAddress" maxlength="180" value="' +
    e(delivery.address || "") +
    '"></label><p class="meta">' +
    (mode === "demo" ? "共享测试版请勿填写真实姓名、电话或地址。" : "本账套收货资料仅用于当前订货单。") +
    "</p></fieldset>"
  );
}

function readSupplierDelivery(form) {
  const clean = (name, max) =>
    String(form.elements[name]?.value ?? "")
      .replace(/[\r\n\t]+/g, " ")
      .trim()
      .slice(0, max);
  const delivery = {
    recipient: clean("supplierRecipient", 60),
    phone: clean("supplierPhone", 25),
    address: clean("supplierAddress", 180),
  };
  if (delivery.phone) {
    const digits = delivery.phone.replace(/\D/g, "");
    check(
      /^\+?[\d()\-\s]+$/.test(delivery.phone) && digits.length >= 5 && digits.length <= 15,
      "请检查联系电话：使用 5 至 15 位数字。",
    );
  }
  return delivery;
}

function supplierReceivingBook(data) {
  const shop = data.shops[0] || {},
    stored = shop.supplier_receiving_book;
  if (stored && Array.isArray(stored.contacts)) {
    const contacts = stored.contacts.filter((x) => x?.id && x.recipient && x.phone && x.address);
    return {
      contacts,
      defaultId: contacts.some((x) => x.id === stored.defaultId) ? stored.defaultId : contacts[0]?.id || "",
      version: stored.version || "",
    };
  }
  const legacy = shop.supplier_receiving_default;
  const contacts =
    legacy?.recipient && legacy.phone && legacy.address
      ? [{ id: "existing-shop", label: "", recipient: legacy.recipient, phone: legacy.phone, address: legacy.address }]
      : [];
  return { contacts, defaultId: contacts[0]?.id || "", version: legacy?.version || "" };
}

function newSupplierOrderDelivery(data, choice = "") {
  const book = supplierReceivingBook(data);
  const contact = book.contacts.find((x) => x.id === (choice || book.defaultId));
  check(contact, choice ? "所选收货地址已更新，请重新选择。" : "请先在「管理 → 收货人管理」保存收货人、电话和地址。");
  const { recipient, phone, address } = contact;
  return { recipient, phone, address };
}

function supplierReceivingOptions(book, name, selected = book.defaultId) {
  if (book.contacts.length < 2) return "";
  return (
    '<label>收货地址<select name="' +
    e(name) +
    '">' +
    book.contacts
      .map(
        (x) =>
          '<option value="' +
          e(x.id) +
          '"' +
          (x.id === selected ? " selected" : "") +
          ">" +
          e((x.label ? x.label + " · " : "") + x.recipient + " · " + x.address) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}

function paintSupplierReceivingSummary(form) {
  const summary = form?.querySelector("[data-supplier-receiving-summary]");
  if (!summary) return;
  const book = supplierReceivingBook(d);
  const addressBox = summary.closest("[data-supplier-receiving-panel]");
  if (addressBox) {
    addressBox.hidden = book.contacts.length === 1;
    addressBox.style.display = book.contacts.length === 1 ? "none" : "";
  }
  if (book.contacts.length === 1) {
    summary.replaceChildren();
    return;
  } // 只有一个地址时整块隐藏，留给成单读取。
  if (!book.contacts.length) {
    summary.innerHTML = '<span style="color:#a52020">尚未设置收货人，请先设置。</span>';
    return;
  }
  const earlier = form.elements.supplierReceivingChoice?.value;
  const picked =
    form.supplierReceivingChoiceTouched && book.contacts.some((item) => item.id === earlier) ? earlier : book.defaultId;
  summary.innerHTML =
    supplierReceivingOptions(book, "supplierReceivingChoice", picked) + "<div data-supplier-selected-address></div>";
  const selector = form.elements.supplierReceivingChoice;
  const display = () => {
    const contact = book.contacts.find((item) => item.id === (selector?.value || picked));
    summary.querySelector("[data-supplier-selected-address]").innerHTML =
      "<div><b>" +
      e(contact.id === book.defaultId ? "默认收货信息" : "本单收货信息") +
      "</b></div><div>" +
      e(contact.recipient) +
      " · " +
      e(contact.phone) +
      '</div><div style="overflow-wrap:anywhere">' +
      e(contact.address) +
      "</div>";
  };
  if (selector)
    selector.onchange = () => {
      form.supplierReceivingChoiceTouched = true;
      display();
    };
  display();
}

function openSupplierReceivingSettings() {
  if (!["cloud", "demo", "preview"].includes(mode) || saving) return;
  dlg.innerHTML =
    '<div class="row"><h2>收货人管理</h2>' +
    btn("receiving.close", "关闭", "close") +
    '</div><p class="meta">只有一个地址时自动带入；多个地址时先用默认，也可单次切换。</p><div data-receiving-book></div><p class="meta" data-receiving-settings-status role="status" hidden></p>';
  const host = dlg.querySelector("[data-receiving-book]"),
    status = dlg.querySelector("[data-receiving-settings-status]");
  const report = (message, tone) => {
    showMessage(status, message, tone);
  };
  function redraw(editId = null) {
    const book = supplierReceivingBook(d),
      existing = book.contacts.find((x) => x.id === editId);
    const entries = book.contacts
      .map(
        (x) =>
          '<div class="record"><p><b>' +
          e(x.label || x.recipient) +
          "</b>" +
          (x.id === book.defaultId ? ' <span class="badge">默认</span>' : "") +
          "</p><p>" +
          e(x.recipient + " · " + x.phone) +
          '</p><p style="overflow-wrap:anywhere">' +
          e(x.address) +
          '</p><div class="actions"><button data-use="receiving.edit" type="button" class="secondary" data-receiving-edit="' +
          e(x.id) +
          '">编辑</button>' +
          (x.id !== book.defaultId
            ? '<button data-use="receiving.default" type="button" class="secondary" data-receiving-default="' + e(x.id) + '">设为默认</button>'
            : "") +
          "</div></div>",
      )
      .join("");
    const edit = editId !== null || !book.contacts.length;
    host.innerHTML =
      entries +
      (edit
        ? '<form data-supplier-receiving-settings><label>地址名称（选填）<input name="supplierReceivingLabel" maxlength="36" value="' +
          e(existing?.label || "") +
          '" placeholder="例如总店、分店"></label>' +
          supplierDeliveryFields(existing) +
          '<div class="actions"><button data-use="receiving.save" type="submit">保存收货地址</button>' +
          (book.contacts.length
            ? '<button data-use="receiving.cancel" type="button" class="secondary" data-receiving-cancel>取消编辑</button>'
            : "") +
          "</div></form>"
        : '<button data-use="receiving.add" type="button" data-receiving-add>添加收货地址</button>');
    async function save(change, success) {
      if (saving) return;
      const controls = [...host.querySelectorAll("button")];
      controls.forEach((button) => (button.disabled = true));
      try {
        const ok = await act(
          () =>
            atomic(d, (data) => {
              const live = supplierReceivingBook(data);
              check(live.version === book.version, "收货资料已被其他设备修改，请重新打开收货人管理。");
              const next = change(live);
              data.shops[0].supplier_receiving_book = { ...next, version: appRandomUUID() }; // 同一账套只有一个默认 ID。
            }),
          report,
          () => {},
          false,
        );
        if (ok && host.isConnected) {
          paintSupplierReceivingSummary(document.getElementById("entry"));
          redraw();
          report(success, "ok");
        }
      } catch (err) {
        report(err.message);
      } finally {
        controls.forEach((button) => (button.disabled = false));
      }
    }
    for (const button of host.querySelectorAll("[data-receiving-edit]"))
      button.onclick = () => redraw(button.dataset.receivingEdit);
    for (const button of host.querySelectorAll("[data-receiving-default]"))
      button.onclick = () => save((live) => ({ ...live, defaultId: button.dataset.receivingDefault }), "已设为默认。");
    const add = host.querySelector("[data-receiving-add]");
    if (add) add.onclick = () => redraw("");
    const cancel = host.querySelector("[data-receiving-cancel]");
    if (cancel) cancel.onclick = () => redraw();
    const form = host.querySelector("[data-supplier-receiving-settings]");
    if (form)
      form.onsubmit = async (event) => {
        event.preventDefault();
        try {
          const delivery = readSupplierDelivery(form);
          check(delivery.recipient && delivery.phone && delivery.address, "请填写收货人、联系电话和收货地址。");
          const label = String(form.elements.supplierReceivingLabel.value || "")
            .trim()
            .slice(0, 36);
          const id = existing?.id || appRandomUUID();
          await save((live) => {
            check(existing || live.contacts.length < 20, "最多保存 20 个收货地址。");
            const record = { id, label, ...delivery };
            const contacts = existing
              ? live.contacts.map((x) => (x.id === id ? record : x))
              : [...live.contacts, record];
            return { contacts, defaultId: live.defaultId || id };
          }, "收货地址已保存。");
        } catch (err) {
          report(err.message);
        }
      };
  }
  redraw();
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
}

// pages/warehouse
async function warehouseRpc(name, args) {
  return warehouseAuth.rpc(name, args);
}

function acceptWarehouse(x) {
  if (!x || !Number.isInteger(x.revision) || !Array.isArray(x.stock) || !Array.isArray(x.orders))
    throw Error("库房数据格式不正确");
  warehouseSnapshot = x;
  const safe = empty();
  const suppliers = new Map();
  for (const row of x.stock) for (const s of row.by_supplier || []) suppliers.set(s.id, s.name);
  for (const o of x.orders)
    for (const i of o.items || []) if (i.supplier_id) suppliers.set(i.supplier_id, i.supplier_name);
  safe.suppliers = [...suppliers].map(([id, name]) => ({ id, name })); // 店主没允许看供货商时是空的
  x.stock.forEach((r, i) => {
    const id = "w-" + i;
    safe.products.push({ id, sku: r.model, name: r.product_name || "", category: r.category });
    safe.variants.push({ id, product_id: id, color: r.color, size: r.size });
  });
  x.orders.forEach((o) => {
    safe.sales.push({
      id: o.id,
      doc_no: o.number,
      status: o.status,
      created_at: o.created_at || o.date || "",
      warehouse_notified_at: o.date || "test",
      whItems: o.items,
      recipient: o.recipient || "",
      phone: o.phone || "",
      delivery_address: o.delivery_address || "",
    });
    if (o.shipment)
      safe.shipments.push({ id: o.id, doc_no: o.shipment, sale_id: o.id, shipped_at: o.shipped_at || o.date || "" });
  });
  d = safe;
}

async function startWarehouse(status) {
  if (warehouseLoading) return;
  warehouseLoading = true;
  showMessage(status, "正在打开库房…");
  try {
    acceptWarehouse(await warehouseRpc("read", {}));
    V3Cloud.clear();
    mode = "warehouse";
    screen = "home";
    stockQuery = emptyStockQuery();
    shipFilterKey = "all";
    resetNavigation();
    document.body.dataset.warehouse = "1";
    nav.hidden = false;
    document.getElementById("account").hidden = false;
    document.getElementById("account").textContent = "退出";
    showCloudStatus("库房");
    startPersonalAppearance(warehouseAuth.appearanceUid?.() || null, "warehouse");
    render();
    window.scrollTo(0, 0);
  } catch (err) {
    showMessage(status, err.message);
  } finally {
    warehouseLoading = false;
  }
}

function warehouseLogin() {
  root.innerHTML =
    '<section class="panel auth-panel"><h1>库房登录</h1><form id="warehouseLogin"><label>用户名<input name="username" maxlength="32" autocomplete="username" autocapitalize="none"></label><label>密码<input name="password" type="password" maxlength="72" autocomplete="current-password"></label><div class="actions"><button data-use="login.warehouseSubmit" type="submit">登录</button><button data-use="login.warehouseBack" type="button" class="secondary" id="warehouseBack">返回店主登录</button></div><p class="meta" role="status"></p></form></section>';
  const f = root.querySelector("form"),
    note = (addPasswordToggle(f), f.querySelector("[role=status]")),
    buttons = [...f.querySelectorAll("button")];
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (buttons.some((x) => x.disabled)) return;
    buttons.forEach((x) => (x.disabled = true));
    showMessage(note, "正在登录…");
    try {
      await warehouseAuth.login(f.elements.username.value, f.elements.password.value);
      f.reset();
      await startWarehouse(note);
    } catch (err) {
      showMessage(note, err.message);
    } finally {
      buttons.forEach((x) => (x.disabled = false));
    }
  };
  f.querySelector("#warehouseBack").onclick = authGate;
}

async function syncWarehouse() {
  if (warehouseLoading || warehouseConfirming || document.hidden || dlg.open) return;
  warehouseLoading = true;
  try {
    const x = await warehouseRpc("read", {});
    if (mode !== "warehouse" || !x || x.revision === warehouseSnapshot?.revision) return;
    acceptWarehouse(x);
    refreshView();
  } catch (err) {
    if (mode !== "warehouse") return;
    if (!warehouseAuth.active()) {
      authGate();
      warehouseLogin();
      showMessage(root.querySelector("[role=status]"), err.message);
    } else showCloudStatus(err.message, true);
  } finally {
    warehouseLoading = false;
  }
}

function warehouseDesc(x) {
  return [x.model, x.product_name, x.color, x.size].filter(Boolean).join(" · ");
}

function warehouseStockLabel(v) {
  return warehouseDesc(warehouseSnapshot.stock[Number(v.id.slice(2))]);
}

// 这个规格还有哪几批、放在哪一箱
function warehouseLotList(lots, stale) {
  const shown = lots.filter((x) => !stockQuery.supplier || x.supplier_id === stockQuery.supplier);
  if (!shown.length) return "";
  return (
    "<h3>入库批次</h3>" +
    (stale ? '<p class="meta">刚发走的货还没从批次里扣，店主那边入账后会更新。</p>' : "") +
    shown
      .map(
        (x) =>
          '<div class="record" data-warehouse-lot><b>' +
          e([x.purchase_no || "客户退回", x.box_no ? "第 " + x.box_no + " 箱" : "散双"].join(" · ")) +
          "</b><p>" +
          e(
            [x.date ? "入库 " + x.date : "", x.supplier_name ? "供货商：" + x.supplier_name : ""]
              .filter(Boolean)
              .join(" · "),
          ) +
          "</p><small>实物 " +
          x.physical +
          " · 锁定 " +
          x.reserved +
          " · 可用 " +
          x.available +
          " 双</small></div>",
      )
      .join("")
  );
}

function warehouseStockDetail(id) {
  const raw = warehouseSnapshot.stock[Number(id.slice(2))];
  if (!raw) return;
  const row = stockBySupplier(d, stockQuery.supplier).find((x) => x.id === id) || raw;
  dlg.innerHTML =
    '<style>#detail .detail-field{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee}#detail .detail-field b{text-align:right;overflow-wrap:anywhere}</style><div class="row" data-view-only><h2>库存商品详情</h2>' +
    btn("warehouse.stockClose", "关闭", "close") +
    "</div><p><b>" +
    e(warehouseDesc(row)) +
    "</b></p>" +
    warehouseDetailField("鞋类", row.category) +
    warehouseDetailField("实物库存", row.physical + " 双") +
    warehouseDetailField("锁定库存", row.reserved + " 双") +
    warehouseDetailField("可用库存", row.available + " 双") +
    warehouseDetailField("折价库存", row.discounted + " 双") +
    warehouseLotList(raw.lots || [], (raw.lots || []).reduce((n, x) => n + x.physical, 0) !== raw.physical);
  dlg.showModal();
}

function collectWarehouseLogistics(container) {
  const result = {};
  for (const [key] of warehouseLogisticsFields) {
    const input = container.querySelector('[data-wh-logistics="' + key + '"]'),
      value = input.value.trim();
    if (!value) continue;
    if (key === "freight_fen") {
      const match = /^([0-9]{1,8})(?:[.,]([0-9]{1,2}))?$/.exec(value);
      if (!match) {
        input.focus();
        throw Error("实际运费请输入非负金额，最多两位小数。");
      }
      result[key] = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
    } else result[key] = value;
  }
  return result;
}

function warehouseEvidencePreview(host, value) {
  if (!host?.isConnected) return;
  host.replaceChildren();
  const rows = warehouseLogisticsFields.flatMap(([key, label]) => {
    const field = value?.[key];
    if (key === "freight_fen")
      return Number.isSafeInteger(field) && field >= 0 ? [[label, (field / 100).toFixed(2)]] : [];
    return typeof field === "string" && field ? [[label, field]] : [];
  });
  if (!rows.length && !value?.note && !value?.photo) {
    host.textContent = "库房未填写物流信息。";
    return;
  }
  host.insertAdjacentHTML("beforeend", rows.map(([label, field]) => warehouseDetailField(label, field)).join(""));
  if (value.note) {
    const p = document.createElement("p");
    p.textContent = "物流备注：" + value.note;
    p.style.whiteSpace = "pre-wrap";
    host.append(p);
  }
  if (typeof value.photo === "string" && value.photo.length <= 320000 && /^[A-Za-z0-9+/]+={0,2}$/.test(value.photo)) {
    const img = document.createElement("img");
    img.alt = "发货照片";
    img.style.maxWidth = "100%";
    img.style.maxHeight = "320px";
    img.src = "data:image/jpeg;base64," + value.photo;
    host.append(img);
  }
}

// 店主查看库房填的物流信息
async function requestOwnerShipmentLogistics(endpoint, body) {
  return V3Cloud.warehouse({ evidence: "shop_evidence", search_logistics: "shop_logistics" }[endpoint], body);
}

async function loadWarehouseEvidence(host, sale, owner = false) {
  if (!host) return;
  try {
    if (!owner) {
      warehouseEvidencePreview(host, await warehouseRpc("evidence", { p_sale: sale }));
      return;
    }
    const value = await requestOwnerShipmentLogistics("evidence", { p_sale: sale }),
      registered = !!d.sales.find((s) => s.id === sale)?.logistics,
      empty = !value || !Object.values(value).some((x) => x !== null && x !== "");
    if (empty) {
      // 店主已登记的不再说「未填写」；两边都没有才说
      if (registered || host.hidden) host.remove();
      else host.textContent = "未填写物流信息。";
      return;
    }
    host.hidden = false;
    warehouseEvidencePreview(host, value);
    host.insertAdjacentHTML("afterbegin", "<h3>库房填写的物流</h3>");
  } catch {
    host.hidden = false;
    if (host.isConnected) host.textContent = owner ? "暂时无法读取库房填写的物流信息。" : "暂时无法读取物流信息。";
  }
}

async function warehousePhotoBase64(file) {
  if (!file) return "";
  if (file.size > 16000000 || !file.type.startsWith("image/")) throw Error("请选择不超过 16 MB 的图片。");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((ok, no) => {
      image.onload = ok;
      image.onerror = () => no(Error("照片打不开，请换一张。"));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 60000000)
      throw Error("照片尺寸太大，请换一张。");
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d");
    if (!ctx) throw Error("这台设备暂时无法处理照片。");
    for (const max of [1024, 800, 640]) {
      const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
      c.width = Math.max(1, Math.round(image.naturalWidth * scale));
      c.height = Math.max(1, Math.round(image.naturalHeight * scale));
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(image, 0, 0, c.width, c.height);
      const encoded = c.toDataURL("image/jpeg", 0.72);
      if (encoded.startsWith("data:image/jpeg;base64,") && encoded.length <= 320023) return encoded.slice(23);
    }
    throw Error("照片压缩后仍太大，请换一张。");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function shoeConfirmMark(button, label) {
  const check = button.ownerDocument.createElement("span");
  check.setAttribute("aria-hidden", "true");
  check.className = "shoe-action-check";
  check.textContent = "✓";
  button.classList.add("shoe-action-committed");
  button.replaceChildren(check, button.ownerDocument.createTextNode(label));
  button.disabled = true;
}

function warehouseShipEvidence(id, button) {
  const order = warehouseSnapshot.orders.find((x) => x.id === id);
  if (!order) return;
  const fields = warehouseLogisticsFields
    .map(
      ([key, label, max, keyboard]) =>
        "<label>" +
        e(label) +
        '<input data-wh-logistics="' +
        key +
        '" maxlength="' +
        max +
        '"' +
        (keyboard ? ' inputmode="' + keyboard + '"' : "") +
        ' autocomplete="off"></label>',
    )
    .join("");
  dlg.innerHTML =
    '<div class="row"><h2>确认发货</h2>' +
    btn("warehouse.shipClose", "关闭", "close") +
    "</div><p>" +
    e(order.number) +
    "</p>" +
    warehouseDeliveryFields(order) +
    '<p class="meta">以下物流信息全部选填。确认后立即扣减库存，不能撤回。</p>' +
    fields +
    '<label>发货照片<input data-use="warehouse.photo" type="file" accept="image/*" id="whPhoto"></label><label>物流备注<textarea id="whNote" maxlength="500" placeholder="例如：分两箱发出"></textarea></label><button data-use="warehouse.shipSubmit" type="button" id="whSave">确认发货</button><p class="meta" role="status"></p>';
  const go = dlg.querySelector("#whSave"),
    photo = dlg.querySelector("#whPhoto"),
    note = dlg.querySelector("#whNote"),
    status = dlg.querySelector("[role=status]"),
    close = dlg.querySelector('[data-action="close"]');
  const inputs = [go, photo, note, close, button, ...dlg.querySelectorAll("[data-wh-logistics]")];
  const disable = (value) => {
    for (const input of inputs) input.disabled = value;
  };
  const cancel = (e) => {
    if (warehouseConfirming) e.preventDefault();
  };
  dlg.addEventListener("cancel", cancel);
  dlg.addEventListener(
    "close",
    () => {
      dlg.removeEventListener("cancel", cancel);
      void syncWarehouse();
    },
    { once: true },
  );
  let committed = false;
  go.onclick = async () => {
    if (warehouseConfirming || committed || go.disabled) return;
    let logistics;
    try {
      logistics = collectWarehouseLogistics(dlg);
    } catch (err) {
      showMessage(status, err.message);
      return;
    }
    warehouseConfirming = true;
    disable(true);
    showMessage(status, "正在保存…");
    try {
      const photoData = await warehousePhotoBase64(photo.files[0]);
      const result = await warehouseRpc("ship_logistics", {
        p_sale: id,
        p_revision: warehouseSnapshot.revision,
        p_note: note.value.trim(),
        p_photo_base64: photoData,
        p_logistics: logistics,
      });
      if (result.status === "saved") {
        committed = true;
        usage.done(usage.claim());
        shoeConfirmMark(go, "已发货");
        showMessage(status, "发货已保存。关闭后刷新一览。");
      } else
        showMessage(
          status,
          {
            already_shipped: "这张单已经发货，本次没有重复保存。",
            invalid_photo: "照片格式不正确，请换一张。",
            note_too_long: "物流备注不能超过 500 个字。",
            conflict: "订单已更新，请重新核对后再确认。",
            rate: "提交太频繁，请稍后重试。",
            stock_short: "实际库存不足。",
            invalid_logistics: "物流信息格式不正确。",
            invalid_freight: "实际运费请输入非负金额，最多两位小数。",
          }[result.status] || "发货未保存，已填内容保留，请重试。",
        );
    } catch (err) {
      showMessage(status, err.message);
    } finally {
      warehouseConfirming = false;
      if (committed) {
        close.disabled = false;
        close.focus({ preventScroll: true });
      } else disable(false);
    }
  };
  dlg.open || dlg.showModal();
}

function warehouseDetailField(label, value) {
  return '<div class="detail-field"><span>' + e(label) + "</span><b>" + e(value || "未填写") + "</b></div>";
}

function warehouseDeliveryFields(order) {
  return (
    warehouseDetailField("收货人", order.recipient) +
    warehouseDetailField("电话", order.phone) +
    warehouseDetailField("收货地址", order.delivery_address)
  );
}

function warehousePickDetail(id) {
  const order = warehouseSnapshot.orders.find((x) => x.id === id);
  if (!order) return;
  const saved = order.sales_ticket;
  const ticket = saved
    ? { ...saved, date: fdate(saved.when) || "日期未记录", stamp: SLIP_TYPES.sale.stamp }
    : {
        number: order.number,
        party: order.recipient || "未填写",
        date: order.date || "日期未记录",
        legacy: true,
        lines: order.items.map((x) => ({ sku: x.model, color: x.color, size: x.size, qty: x.qty })),
      };
  const controls =
    '<div class="row receipt-controls" data-view-only><span>库房查看 · ' +
    e(order.status) +
    "</span>" +
    btn("warehouse.pickClose", "关闭", "close") +
    "</div>";
  const logistics =
    (order.picking_note ? warehouseDetailField("配货备注", order.picking_note) : "") +
    (order.shipment ? warehouseDetailField("发货单号", order.shipment) : "") +
    (order.shipped_at ? warehouseDetailField("发货时间", dt(order.shipped_at)) : "");
  dlg.innerHTML =
    controls +
    salesThermalMarkup(null, { ...order, ticket }, false, { warehouse: true }) +
    logistics +
    (order.status === "已发货" ? "<div data-wh-evidence>正在读取物流信息…</div>" : "");
  dlg.showModal();
  dlg.scrollTop = 0;
  if (order.status === "已发货") void loadWarehouseEvidence(dlg.querySelector("[data-wh-evidence]"), id);
}

async function warehouseShip(id, button) {
  if (!warehouseConfirming) warehouseShipEvidence(id, button);
}

function makeWarehouseOwnerApi({ url, key, getAccessToken, request = fetch }) {
  return async (action, fields = {}) => {
    const token = await getAccessToken();
    if (!token) throw Error("请先用有权限的店主账号登录。");
    const controller = appAbortController(),
      timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await request(url + "/functions/v1/warehouse-accounts", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { apikey: key, Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, action }),
      });
      if (r.status === 401 || r.status === 403) throw Error("请用有权限的店主账号重新登录。");
      if (r.status === 429) throw Error("操作太频繁，请稍后再试。");
      if (r.status === 400) {
        const reply = await r.json().catch(() => null);
        if (reply?.error === "invalid_username") throw Error("用户名格式不正确，请检查。");
        if (reply?.error === "invalid_password") throw Error("密码至少 12 个字符，首尾不能有空格。");
        if (reply?.error === "taken") throw Error("这个用户名已被使用，请换一个。");
        if (reply?.error === "too_many") throw Error("最多 20 个库房账号。");
      }
      if (!r.ok) throw Error("操作未确认，请先刷新账号列表再重试。");
      return await r.json();
    } catch (error) {
      if (error.name === "AbortError" || error instanceof TypeError)
        throw Error("账号服务连接超时或中断，请先刷新账号列表再试。");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  };
}

function mountWarehouseAccounts(root, { call, confirmDisable = globalThis.confirm?.bind(globalThis) }) {
  const doc = root.ownerDocument;
  let busy = false,
    editing = null,
    rows = [];
  const node = (tag, label) => {
    const x = doc.createElement(tag);
    if (label !== undefined) x.textContent = label;
    return x;
  };
  const button = (use, label) => {
    const x = node("button", label);
    x.type = "button";
    x.dataset.use = use;
    return x;
  };
  const section = node("section"),
    title = node("h2", "库房账号管理"),
    status = node("p", ""),
    list = node("ul"),
    form = node("form");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.style.marginTop = "8px";
  status.style.minHeight = "1.4em";
  form.noValidate = true;
  const username = node("input"),
    password = node("input");
  username.name = "username";
  username.autocomplete = "off";
  username.maxLength = 32;
  username.autocapitalize = "none";
  username.spellcheck = false;
  username.required = true;
  password.name = "password";
  password.type = "password";
  password.autocomplete = "new-password";
  password.required = true;
  const nameLabel = node("label", "用户名"),
    passLabel = node("label", "密码（至少 12 个字符）");
  nameLabel.append(username);
  passLabel.append(password);
  const save = button("warehouseAccounts.save", "新建账号");
  save.type = "submit";
  const cancel = button("warehouseAccounts.cancel", "取消重置");
  cancel.hidden = true;
  const refresh = button("warehouseAccounts.refresh", "刷新账号列表");
  const hint = node(
    "p",
    "用户名用 3–32 个英文字母、数字、点、下划线或短横线；第一位须是字母或数字。密码至少 12 个字符。",
  );
  hint.className = "meta";
  form.append(nameLabel, passLabel, save, cancel, status);
  section.append(title, hint, form, refresh, list);
  root.replaceChildren(section);
  addPasswordToggle(form);
  function lock(flag) {
    busy = flag;
    for (const b of section.querySelectorAll("button,input")) b.disabled = flag || (b === username && editing !== null);
  }
  function edit(name) {
    editing = name;
    username.value = name ?? "";
    username.disabled = busy || !!name;
    password.value = "";
    save.textContent = name ? "保存新密码" : "新建账号";
    cancel.hidden = !name;
  }
  function show(data) {
    if (!Array.isArray(data)) throw Error("账号列表暂时无法读取。");
    rows = data.filter((a) => typeof a.username === "string" && ["active", "resetting", "disabled"].includes(a.state));
    list.replaceChildren();
    if (rows.length === 0) list.append(node("li", "还没有库房账号。"));
    for (const a of rows) {
      const row = node("li"),
        state = { active: "启用", resetting: "重置未完成", disabled: "已停用" }[a.state];
      row.append(node("span", a.username + " · " + state));
      if (a.state === "active") {
        const reset = button("warehouseAccounts.reset", "重置密码");
        reset.onclick = () => {
          edit(a.username);
          password.focus();
        };
        row.append(reset);
      }
      if (a.state !== "disabled") {
        const disable = button("warehouseAccounts.disable", "停用");
        disable.onclick = () => {
          if (!busy && confirmDisable?.("停用后，" + a.username + " 将不能继续使用库房账号。确定停用？"))
            void job(async () => {
              await call("disable", { username: a.username });
              if (editing === a.username) edit(null);
              await load();
            }, "账号已停用。");
        };
        row.append(disable);
      }
      list.append(row);
    }
  }
  async function load() {
    show(await call("list"));
  }
  async function job(run, done = "", working = "正在读取账号列表…") {
    if (busy) return;
    lock(true);
    showMessage(status, working);
    try {
      const result = await run();
      showMessage(status, typeof result === "string" ? result : done, "ok");
    } catch (e) {
      showMessage(status, e?.message || "操作暂时无法确认。");
    } finally {
      lock(false);
    }
  }
  refresh.onclick = () => void job(load);
  cancel.onclick = () => edit(null);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    const name = (editing ?? username.value).trim().toLowerCase(),
      secret = password.value,
      operation = editing ? "reset" : "create";
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)) {
      username.focus();
      showMessage(status, "用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。");
      return;
    }
    if (secret.length < 12 || new TextEncoder().encode(secret).length > 72 || secret.trim() !== secret) {
      password.focus();
      showMessage(status, "密码至少 12 个字符，且首尾不能有空格。");
      return;
    }
    if (operation === "create" && rows.some((a) => a.username === name)) {
      username.focus();
      showMessage(status, "这个用户名已存在，请换一个。");
      return;
    }
    const resultText = operation === "create" ? "已创建库房账号：" + name + "。" : "密码已重置，请用新密码登录。";
    void job(
      async () => {
        await call(operation, { username: name, password: secret });
        edit(null);
        try {
          await load();
        } catch {
          return resultText + "账号列表暂未刷新，可以点「刷新账号列表」。";
        }
      },
      resultText,
      operation === "create" ? "正在创建库房账号…" : "正在重置密码…",
    );
  };
  return { ready: job(load) };
}
