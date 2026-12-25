"use strict";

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
