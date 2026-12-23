"use strict";

const SUPPLIER_ORDER_DEFAULT_FOOTER = "整箱按每箱双数配货；散双按行内双数。";

document.addEventListener(
  "submit",
  (ev) => {
    const more =
      ev.target.matches?.("form#entry[data-purchase-stage=order]") && ev.target.querySelector(".purchase-more-info");
    if (
      more &&
      (more.querySelector("input[type=file]")?.files?.length ||
        [...more.querySelectorAll("input,select,textarea")].some((el) => el.willValidate && !el.validity.valid))
    )
      more.open = true;
  },
  true,
);

document.addEventListener(
  "change",
  (ev) => {
    if (ev.target.id !== "interfaceLanguage") return;
    queueMicrotask(() => document.querySelector("[data-purchase-more-summary]")?.paintPurchaseMoreLabel?.());
  },
  true,
);

document.addEventListener(
  "beforeinput",
  (ev) => {
    const input = ev.target;
    if (input.matches?.("[data-phone-limit]") && ev.inputType?.startsWith("insert"))
      rejectOverlongPhone(ev, input, ev.data);
  },
  true,
);

document.addEventListener(
  "paste",
  (ev) => {
    const input = ev.target;
    if (input.matches?.("[data-phone-limit]")) rejectOverlongPhone(ev, input, ev.clipboardData?.getData("text/plain"));
  },
  true,
);

for (const type of ["input", "change", "focusin"])
  document.addEventListener(type, (ev) => {
    const input = ev.target;
    if (!input.matches?.("[data-phone-limit]")) return;
    syncPhoneDial(input);
    if (type !== "focusin")
      input.closest(".phone-dial-field").querySelector("[data-phone-limit-note]").hidden =
        phoneDigits(input.value) <= MOBILE_PHONE_MAX || input.value === input.dataset.phoneOriginal;
  });

const paintUnscopedMatrixCustomerPrices = paintMatrixCustomerPrices;

paintMatrixCustomerPrices = function paintExperienceMatrixCustomerPrices(lines) {
  const form = lines.closest("form"),
    name = String(form?.elements.party?.value || "").trim();
  const id = form?.saleCustomerSelection?.name === name ? form.saleCustomerSelection.id : undefined;
  const identity = JSON.stringify([name, id]);
  let cache = lines._matrixPriceHistory;
  if (
    !cache ||
    cache.data !== d ||
    cache.identity !== identity ||
    cache.customers !== d.customers ||
    cache.sales !== d.sales ||
    cache.saleLines !== d.sale_lines ||
    cache.variants !== d.variants
  ) {
    let customer = null,
      selectionRequired = false;
    try {
      if (name) customer = resolveSaleCustomer(d, name, id);
    } catch {
      selectionRequired = true;
    }
    // The existing history aggregator resolves a name within its customer list.
    // Pass only the already validated exact customer; never search all same names.
    const index = customer ? matrixCustomerPriceOrders({ ...d, customers: [customer] }, name) : new Map();
    lines._matrixPriceHistory = cache = {
      data: d,
      name,
      identity,
      index,
      selectionRequired,
      customers: d.customers,
      sales: d.sales,
      saleLines: d.sale_lines,
      variants: d.variants,
    };
  }
  const hint = form?.querySelector("[data-matrix-history-customer-hint]");
  if (hint) {
    const text = cache.selectionRequired ? interfaceLanguage.translate("请选择客户列表中的具体客户后查看成交价。") : "";
    hint.hidden = !text;
    if (hint.textContent !== text) hint.textContent = text;
  }
  paintUnscopedMatrixCustomerPrices(lines);
};

document.addEventListener(
  "invalid",
  (ev) => {
    const extra = ev.target.closest?.(".sale-entry-extras");
    if (extra) extra.open = true;
  },
  true,
);

window.visualViewport?.addEventListener("resize", paintSaleKeyboardFooter);

window.addEventListener("resize", paintSaleKeyboardFooter);

document.addEventListener("focusin", paintSaleKeyboardFooter);

document.addEventListener("focusout", () => queueMicrotask(paintSaleKeyboardFooter));

document.addEventListener("click", (ev) => {
  const form = ev.target.closest?.("form#entry.sale-entry");
  if (!form) return;
  for (const menu of form.querySelectorAll(".sale-row-more[open]"))
    if (!menu.contains(ev.target) || ev.target.closest("button")) menu.open = false;
});

document.addEventListener("click", (ev) => {
  const trigger = ev.target.closest?.("form#entry.sale-entry [data-sku-picker]");
  if (!trigger) return;
  const modal = document.getElementById("shoeSelectWheel"),
    list = document.getElementById("shoeWheelList");
  if (!modal?.open || !list) return;
  const full = document.createElement("p");
  full.className = "sale-sku-full-option";
  full.setAttribute("aria-live", "polite");
  full.setAttribute("translate", "no");
  document.getElementById("shoeWheelHelp")?.before(full);
  const paint = () => {
    const value = list.querySelector('[aria-selected="true"] .wheel-face')?.textContent || "";
    if (full.textContent !== value) full.textContent = value;
    full.hidden = !value;
  };
  const observer = new MutationObserver(paint);
  observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected"] });
  paint();
  modal.addEventListener(
    "close",
    () => {
      observer.disconnect();
      full.remove();
    },
    { once: true },
  );
});

document.addEventListener(
  "change",
  (ev) => {
    const form = ev.target.closest?.("form#entry.sale-entry");
    if (form)
      queueMicrotask(() => {
        if (form.isConnected) paintSaleContactDisclosure(form, ev.target.name === "party");
      });
    if (ev.target.id === "interfaceLanguage")
      queueMicrotask(() => paintSaleContactDisclosure(document.querySelector("form#entry.sale-entry")));
  },
  true,
);

document.addEventListener(
  "input",
  (ev) => {
    const form = ev.target.closest?.("form#entry.sale-entry");
    if (form)
      queueMicrotask(() => {
        if (form.isConnected) paintSaleContactDisclosure(form);
      });
  },
  true,
);

document.addEventListener(
  "submit",
  (ev) => {
    const details = ev.target.matches?.("form#entry.sale-entry") && ev.target.querySelector(".sale-contact-details");
    if (details) details.open = true;
  },
  true,
);

document.addEventListener(
  "invalid",
  (ev) => {
    const details = ev.target.closest?.(".sale-contact-details");
    if (details) details.open = true;
  },
  true,
);
