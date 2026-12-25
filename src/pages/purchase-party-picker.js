"use strict";

let stockDetailsOpen = false;

const basePartyPicker = partyPicker,
  baseWirePartyPicker = wirePartyPicker;

partyPicker = function (buy) {
  if (!buy) return basePartyPicker(false);
  return (
    '<div class="party-picker purchase-party-picker"><div class="purchase-supplier-current"><label for="partyInput">供货商</label>' +
    '<input id="partyInput" name="party" required autocomplete="off" maxlength="120" placeholder="点选供货商，或手填名称">' +
    '<button data-use="purchase.supplierHistory" type="button" class="secondary" data-purchase-supplier-history disabled>交易记录</button></div>' +
    '<div class="purchase-supplier-bar"><div data-purchase-suppliers role="group" aria-label="选择供货商"></div></div>' +
    '<div class="meta" data-purchase-supplier-contact style="margin:6px 0 0;overflow-wrap:anywhere" aria-live="polite" hidden></div>' +
    "</div>"
  );
};

wirePartyPicker = function (form, buy) {
  if (!buy) return baseWirePartyPicker(form, false);
  const input = form.elements.party,
    host = form.querySelector("[data-purchase-suppliers]"),
    history = form.querySelector("[data-purchase-supplier-history]"),
    contactBox = form.querySelector("[data-purchase-supplier-contact]");
  // 订货可向尚无库存的现有供货商下单；停用的仍不供选择。
  const all = orderedSuppliers(d.suppliers),
    suppliers = all.filter((p) => !p.inactive_at);
  // 测试版才加载供货商分组。
  const shortcuts = suppliers.filter((p) => saleSupplierShortcut(p.id, p.name));
  // 进货标签使用已登记的完整名称，不改变原有顺序、ID 或回填逻辑。
  const byId = new Map(suppliers.map((s) => [String(s.id), s]));
  host.classList.add("supplier-picker-shared");
  host.innerHTML = supplierPickerMarkup(
    "purchase",
    shortcuts.map((p) => ({ id: p.id, name: p.name })),
    '<button data-use="purchase.supplierOther" type="button" class="secondary supplier-picker-other" data-purchase-supplier-other aria-haspopup="dialog" aria-label="其他供应商">其他 ▾</button>',
  );
  // 独立隐藏选项只用于现有滚轮，不改变收集与保存原有供货商名称的控件。
  const picker = document.createElement("select");
  picker.hidden = true;
  picker.setAttribute("aria-hidden", "true");
  host.append(picker);
  const active = () => {
    const matches = d.suppliers.filter((s) => s.name === input.value.trim());
    return matches.length === 1 ? matches[0] : null; // 历史同名时不猜交易记录归属。
  };
  function paint() {
    // 保留手填、新名称与旧草稿恢复；仅状态指示跟随现有输入值。
    const selected = active();
    history.disabled = !selected;
    const selectable = selected && !selected.inactive_at ? selected : null; // 停用商可核历史，不显示为选中采购商。
    input.title = input.value;
    // 供货商自己的资料，和店主的收货资料是两回事；没填就直说，不拿收货资料代替。
    const rows = selected
      ? [
          ["联系人", selected.contact],
          ["电话", selected.phone],
          ["地址", selected.address],
        ]
      : [];
    contactBox.innerHTML = rows
      .map(
        ([name, value]) =>
          "<div><span>" +
          name +
          "</span>：" +
          (value ? '<span translate="no">' + e(value) + "</span>" : "<span>未填写</span>") +
          "</div>",
      )
      .join("");
    contactBox.hidden = !selected;
    supplierPickerPaintPurchase(host, selectable?.id || "", selectable?.name || "");
  }
  function chooseSupplier(selected) {
    // 两个选择入口都回填完整原名，交易记录和必填验证继续走原事件。
    if (!selected) return;
    const live = d.suppliers.find((s) => String(s.id) === String(selected.id) && !s.inactive_at);
    if (!live) return; // 旧快捷标签也不可选择另一设备刚停用的供货商。
    input.value = live.name;
    draftTouched = true;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  picker.addEventListener("change", () => {
    // 确认时再次确认没有在别处停用该供货商。
    const selected = d.suppliers.find((s) => String(s.id) === picker.value && !s.inactive_at);
    chooseSupplier(selected);
  });
  host.addEventListener("click", (ev) => {
    const more = ev.target.closest("[data-purchase-supplier-other]");
    if (more) {
      // 订货不按库存筛选；重新打开时只保留当前可用分组，避免读到超过同步期的资料。
      const eligible = orderedSuppliers(d.suppliers).filter(
        (p) => !p.inactive_at && !saleSupplierShortcut(p.id, p.name),
      );
      picker.replaceChildren(...eligible.map((p) => new Option(p.name, p.id)));
      picker.selectedIndex = eligible.findIndex((p) => p.name === input.value.trim());
      openShoeSelect(picker, { title: interfaceLanguage.translate("其他供应商"), search: true, trigger: more });
      return;
    }
    const b = ev.target.closest("[data-purchase-supplier-id]"),
      selected = b && byId.get(b.dataset.purchaseSupplierId);
    chooseSupplier(selected);
  });
  input.addEventListener("input", paint);
  input.addEventListener("change", paint);
  history.onclick = () => {
    const p = active();
    if (p) showPurchaseSupplierHistory(p);
  };
  wireSaleSupplierHold(form);
  paint();
  // Pending purchase drafts restore their form values after initial wiring.
  Promise.resolve().then(() => {
    if (form.isConnected) paint();
  });
};
