"use strict";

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
