"use strict";
// tickets/issued-ticket
const frozenTicketMarkup = (() => {
  "use strict";
  /** Renderer for an already-issued sales-ticket layout. It never reads current configuration. */
  const publicWarehouseFields = new Set([
    "shop",
    "title",
    "number",
    "date",
    "customer",
    "recipient",
    "phone",
    "delivery_address",
    "sku",
    "color",
    "size",
    "quantity",
    "total_pairs",
    "stamp",
  ]);
  const fieldLabels = Object.freeze({
    shop: "档口",
    title: "标题",
    number: "销售单号",
    date: "日期",
    customer: "客户",
    recipient: "收货人",
    phone: "电话",
    delivery_address: "收货地址",
    sku: "型号",
    color: "颜色",
    size: "尺码",
    quantity: "双数",
    total_pairs: "合计双数",
    stamp: "销售专用章",
    unit_price: "单价",
    subtotal: "小计",
    total_amount: "总金额",
    received: "累计实收",
    paid_words: "大写",
    note: "备注",
  });
  const printFields = new Set([
    ...publicWarehouseFields,
    "unit_price",
    "subtotal",
    "total_amount",
    "received",
    "paid_words",
    "note",
  ]);
  const fonts = new Set(["original", "system", "hei", "song", "kai"]);
  const sizes = new Set([8, 9, 10, 11, 12, 14, 16, 18, 20]);
  const sides = new Set(["left", "center", "right"]);
  const orderZones = new Set(["sku", "color", "size", "quantity", "unit_price", "subtotal"]);
  const tailZones = new Set(["total_pairs", "total_amount", "received", "paid_words", "note", "stamp"]);
  const escape = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function frozenTicketMarkup(version, data, { warehouse = false, stamp = "", notice = "" } = {}) {
    if (
      !version ||
      !Number.isSafeInteger(version.version) ||
      version.version < 1 ||
      !Array.isArray(version.items) ||
      version.items.length > 100 ||
      !Array.isArray(data?.lines)
    )
      return null;
    const seen = new Set();
    const list = [];
    for (const i of version.items) {
      if (
        !i ||
        !fonts.has(i.font) ||
        !sizes.has(i.size) ||
        !sides.has(i.align) ||
        !Number.isInteger(i.order) ||
        i.order < 1 ||
        i.order > 100
      )
        return null;
      const fixed = i.kind === "fixed_text";
      if (warehouse && (fixed || !publicWarehouseFields.has(i.field))) continue;
      if (fixed && (!["head", "foot"].includes(i.zone) || typeof i.literal !== "string" || i.literal.length > 240))
        return null;
      if (!fixed && (i.kind !== "system_field" || !printFields.has(i.field) || seen.has(i.field))) return null;
      if (!fixed) seen.add(i.field);
      const name =
        warehouse || typeof i.name !== "string" || !i.name.trim() || i.name.length > 60 ? fieldLabels[i.field] : i.name;
      list.push({
        ...i,
        name,
        fixed,
        zone: fixed ? i.zone : orderZones.has(i.field) ? "columns" : tailZones.has(i.field) ? "foot" : "head",
      });
    }
    if (!["number", "sku", "quantity"].every((key) => list.some((i) => !i.fixed && i.field === key))) return null;
    list.sort((a, b) => a.order - b.order);
    const inks = new Set(["original", "black", "gray", "red"]);
    const attrs = (i) =>
      ' class="ticket-print-font-' +
      i.font +
      " ticket-print-size-" +
      i.size +
      " ticket-print-align-" +
      i.align +
      " ticket-print-ink-" +
      (!warehouse && inks.has(i.ink) ? i.ink : "original") +
      '"';
    const cell = (tag, i, value, scope = "") => "<" + tag + attrs(i) + scope + ">" + escape(value) + "</" + tag + ">";
    const renderField = (i) => {
      if (i.fixed) return cell("p", i, i.literal);
      if (i.field === "stamp") return stamp; // Only the caller's existing trusted seal renderer supplies markup.
      const value = data[i.field];
      if (value === undefined || value === null || value === "") return "";
      return cell(
        i.field === "title" ? "h2" : "p",
        i,
        i.field === "shop" || i.field === "title" ? value : (i.name ?? i.field) + "：" + value,
      );
    };
    const cols = list.filter((i) => i.zone === "columns");
    // Versioned print variant. Older receipts keep the earlier renderer and its styles.
    if (version.paperLayout === 2) {
      const byKey = (key) => list.find((i) => !i.fixed && i.field === key);
      const printKey = (key) => (byKey(key) ? renderField(byKey(key)) : "");
      const headers = list.filter((i) => i.zone === "head");
      const contactKeys = new Set(["customer", "recipient", "phone", "date"]);
      const firstContact = headers.findIndex((i) => contactKeys.has(i.field));
      const contacts =
        '<div class="ticket-paper-meta"><div>' +
        headers
          .filter((i) => ["customer", "recipient"].includes(i.field))
          .map(renderField)
          .join("") +
        "</div><div>" +
        headers
          .filter((i) => ["phone", "date"].includes(i.field))
          .map(renderField)
          .join("") +
        "</div></div>";
      const head = headers
        .map((i, n) => (n === firstContact ? contacts : contactKeys.has(i.field) ? "" : renderField(i)))
        .join("");
      const footer = typeof version.receiptFooter === "string" ? version.receiptFooter.slice(0, 240).trim() : "";
      const tail = list
        .filter(
          (i) =>
            i.zone === "foot" && !["total_pairs", "total_amount", "received", "paid_words", "stamp"].includes(i.field),
        )
        .map(renderField)
        .join("");
      const draftPaper = notice === "未保存 · 仅供预览";
      const payout = printKey("received") + printKey("paid_words");
      const delivery = data.delivery
        ? '<p class="ticket-paper-delivery">发货方式：' + escape(data.delivery) + "</p>"
        : "";
      const widths = { sku: 23, color: 14, size: 12, quantity: 11, unit_price: 19, subtotal: 21 };
      const sum = cols.reduce((n, i) => n + widths[i.field], 0) || 1;
      return (
        '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen ticket-paper-v2' +
        (draftPaper ? " sales-thermal-draft" : "") +
        '">' +
        (notice ? '<small class="sales-thermal-draft-notice">' + escape(notice) + "</small>" : "") +
        head +
        "<table><colgroup>" +
        cols.map((i) => '<col style="width:' + ((100 * widths[i.field]) / sum).toFixed(3) + '%">').join("") +
        "</colgroup><thead><tr>" +
        cols.map((i) => cell("th", i, i.name, ' scope="col"')).join("") +
        "</tr></thead><tbody>" +
        data.lines.map((row) => "<tr>" + cols.map((i) => cell("td", i, row[i.field])).join("") + "</tr>").join("") +
        "</tbody></table>" +
        '<div class="ticket-paper-total">' +
        printKey("total_pairs") +
        printKey("total_amount") +
        "</div>" +
        (payout
          ? '<div class="ticket-paper-paid">' +
            payout +
            (draftPaper && data.draftBalance ? "<small>本单未收：" + escape(data.draftBalance) + "</small>" : "") +
            "</div>"
          : "") +
        delivery +
        tail +
        (byKey("stamp") && stamp ? '<div class="sales-thermal-stamp">' + stamp + "</div>" : "") +
        (!warehouse && footer ? '<p class="ticket-paper-footer">' + escape(footer) + "</p>" : "") +
        "</article>"
      );
    }
    return (
      '<article id="saleReceipt" class="sale-receipt sales-thermal ticket-print-frozen">' +
      (notice ? '<small class="sales-thermal-draft-notice">' + escape(notice) + "</small>" : "") +
      list
        .filter((i) => i.zone === "head")
        .map(renderField)
        .join("") +
      "<table><thead><tr>" +
      cols.map((i) => cell("th", i, i.name ?? i.field, ' scope="col"')).join("") +
      "</tr></thead><tbody>" +
      data.lines.map((row) => "<tr>" + cols.map((i) => cell("td", i, row[i.field])).join("") + "</tr>").join("") +
      "</tbody></table>" +
      list
        .filter((i) => i.zone === "foot")
        .map(renderField)
        .join("") +
      "</article>"
    );
  }
  return frozenTicketMarkup;
})();

// shared/wheel-state
let openShoeSelect = null;

if (typeof window.__bailingSplitState === "undefined") initTestInterface();

// shared/help-and-validation
(() => {
  "use strict";
  const tracked = new WeakMap(),
    attempted = new WeakSet(),
    purchaseTouched = new WeakSet();
  let serial = 0;
  const lang = () => String(document.documentElement.lang).toLowerCase();
  const tr = (zh, en, ja) => (lang().startsWith("ja") ? ja || zh : lang().startsWith("en") ? en || zh : zh);
  const T = tr;
  function phoneHint(raw) {
    if (phoneDigits(raw) > PHONE_MAX_DIGITS) return interfaceLanguage.translate(PHONE_LIMIT_TEXT);
    try {
      checkedPhone(raw);
      return "";
    } catch (_) {}
    const input = String(raw).trim().normalize("NFKC").replace(/[–—]/g, "-");
    if ((input.match(/\+/g) || []).length > 1 || (input.includes("+") && !input.startsWith("+")))
      return T(
        "＋只能写在开头，而且只能写一次。",
        "Use only one + at the start.",
        "＋は先頭に1つだけ入力してください。",
      );
    if (input.length > 35)
      return T(
        "号码太长，请去掉多余空格、括号或横线。",
        "The number is too long. Remove extra spaces or punctuation.",
        "番号が長すぎます。余分な空白や記号を削除してください。",
      );
    if (!/^\+?[0-9\s()-]+$/.test(input))
      return T(
        "电话号码里有不支持的字符。请只填数字、空格、横线或括号，国际号码可在开头加＋。",
        "Remove unsupported characters. Use digits, spaces, hyphens, parentheses, or a leading +.",
        "数字、空白、ハイフン、括弧、先頭の＋のみ使えます。",
      );
    const n = input.replace(/[\s()-]/g, ""),
      international = n.startsWith("+") && !n.startsWith("+86"),
      digits = n.replace(/^\+86|^\+/, "");
    if (!digits)
      return T(
        "请输入电话号码；不填的话，请清空这一栏。",
        "Enter the number or clear this optional field.",
        "電話番号を入力するか、空欄にしてください。",
      );
    if (international) {
      if (digits.startsWith("0"))
        return T(
          "＋后应先写国家或地区代码，不能以 0 开头。",
          "After +, enter a country code that does not start with 0.",
          "＋の後は0以外で始まる国番号を入れてください。",
        );
      return T(
        "＋后输入了 " + digits.length + " 位。请填 8～15 位数字（含国家或地区代码）。",
        "After +, enter 8–15 digits including the country code. You entered " + digits.length + ".",
        "＋の後は国番号を含め8～15桁です。入力は" + digits.length + "桁です。",
      );
    }
    if (!n.startsWith("+") && /^(?:070|080|090)\d{8}$/.test(digits))
      return T(
        "如果是日本手机，请加 +81，并去掉开头的 0，例如 +81 90…。",
        "For a Japanese mobile, use +81 and omit the first 0, e.g. +81 90…",
        "日本の携帯番号は最初の0を外し、+81 90…のように入力してください。",
      );
    if (digits.startsWith("1"))
      return digits.length === 11
        ? T(
            "大陆手机号应以 13～19 开头，请检查前两位。",
            "Check the first two digits: a mainland China mobile starts with 13–19.",
            "中国本土の携帯番号の先頭2桁は13～19です。",
          )
        : T(
            "你输入了 " + digits.length + " 位。中国大陆手机号应为 11 位，请检查是否漏输或多输。",
            "A mainland China mobile has 11 digits. You entered " + digits.length + ".",
            "中国本土の携帯番号は11桁です。入力は" + digits.length + "桁です。",
          );
    return T(
      "座机请填区号和完整号码，例如 024-XXXXXXXX；其他国际号码请加国家或地区代码。",
      "For a landline, include the area code. For an international number, include + and the country code.",
      "固定電話は市外局番を、国際番号は＋と国番号を入れてください。",
    );
  }
  const labels = {
    party: "客户或供货商",
    sku: "型号",
    name: "名称",
    color: "颜色",
    size: "尺码",
    qty: "双数",
    quantity: "退货双数",
    price: "销售单价",
    cost: "每双进价",
    paid: "收付金额",
    collection_state: "收款情况",
    variant_id: "型号",
    shipment_line_id: "已发货商品",
    reason: "原因",
    email: "邮箱",
    password: "登录密码",
    value: "金额",
    refund: "退款金额",
    resale_price: "再售单价",
  };
  function label(el) {
    if (el.hasAttribute("data-carton-color")) return "颜色";
    if (el.name === "party") return el.form.classList.contains("sale-entry") ? "客户" : "供货商";
    if (el.name === "name" && el.form?.dataset.purchaseStage) return "鞋名";
    if (el.name === "occurred_on" && el.form?.dataset.purchaseStage) return "实际付款日期";
    return labels[el.name] || el.labels?.[0]?.firstChild?.textContent.trim() || "这一项";
  }
  function fieldHint(el, f) {
    const n = el.name,
      v = el.value,
      val = el.validity,
      l = label(el);
    if (el.disabled || el.type === "file" || el.type === "hidden" || el.type === "checkbox" || el.type === "radio")
      return "";
    if (n === "phone") {
      if (!el.hasAttribute("data-phone-limit")) return phoneHint(v);
      try {
        checkedNewMobilePhone(v, el.dataset.phoneOriginal);
        return "";
      } catch (err) {
        return T(
          err.message,
          "Enter an 11-digit mainland China mobile number without +86.",
          "中国本土の携帯番号を +86 なしの11桁で入力してください。",
        );
      }
    }
    if (n === "party" && f.classList.contains("sale-entry") && d && v.trim())
      try {
        resolveSaleCustomer(
          d,
          v.trim(),
          f.saleCustomerSelection?.name === v.trim() ? f.saleCustomerSelection.id : undefined,
        );
      } catch (err) {
        return interfaceLanguage.translate(err.message);
      }
    if (
      n === "party" &&
      f.id === "entry" &&
      !f.classList.contains("sale-entry") &&
      d?.suppliers.some((s) => s.inactive_at && s.name === v.trim())
    )
      return T(
        "该供货商已停用，请先在供货商管理恢复使用。",
        "This supplier is inactive. Reactivate them in Suppliers before buying.",
        "この仕入先は停止中です。仕入先管理で利用を再開してください。",
      );
    const pairs = { confirmPassword: "password", repeatPassword: "nextPassword", key2: "key1", confirmPass: "pass" };
    if (pairs[n] && v && v !== f.elements.namedItem(pairs[n])?.value)
      return T("两次输入不一致，请重新确认。", "The two entries do not match.", "2回の入力が一致しません。");
    if (n === "paid" && f.elements.namedItem("collection_state")?.value === "partial" && (!v || val.customError))
      return T(
        "实收须大于 0，且小于本单合计。",
        "Enter an amount above zero and below the order total.",
        "実収額は0より大きく、合計より小さくしてください。",
      );
    if (val.badInput) return T("请输入数字。", "Enter a number.", "数字を入力してください。");
    if (val.valueMissing || (el.required && el.type !== "password" && !String(v).trim()))
      return T(
        (el.tagName === "SELECT" ? "请选择" : "请填写") + l + "。",
        el.tagName === "SELECT" ? "Choose an option." : "Fill in this field.",
        el.tagName === "SELECT" ? "選択してください。" : "入力してください。",
      );
    if (n === "cost" && el.closest("[data-box-row]") && v)
      try {
        purchaseUnitCents(v);
      } catch (err) {
        return interfaceLanguage.translate(err.message);
      }
    if (val.typeMismatch && el.type === "email")
      return T(
        "邮箱格式不对，请检查 @ 和后面的地址。",
        "Enter a valid email address.",
        "メールアドレスの形式を確認してください。",
      );
    if (v && el.minLength > 0 && v.length < el.minLength)
      return T(
        "至少输入 " + el.minLength + " 位。",
        "Enter at least " + el.minLength + " characters.",
        "" + el.minLength + "文字以上で入力してください。",
      );
    if (val.rangeUnderflow)
      return T(l + "不能小于 " + el.min + "。", "Enter " + el.min + " or more.", el.min + "以上を入力してください。");
    if (val.rangeOverflow)
      return T(l + "不能大于 " + el.max + "。", "Enter " + el.max + " or less.", el.max + "以下を入力してください。");
    if (val.stepMismatch)
      return el.step === "1"
        ? T("请输入整数，不要填小数。", "Enter a whole number.", "整数を入力してください。")
        : T("金额最多保留两位小数。", "Use up to two decimal places.", "小数点以下は2桁までです。");
    return !val.valid && el.willValidate ? el.validationMessage : "";
  }
  function errors(f) {
    const out = new Map();
    for (const el of f.querySelectorAll("input,select,textarea")) {
      if ((el.hidden && el.name !== "variant_id") || el.closest("label[hidden]")) continue;
      const msg = fieldHint(el, f);
      if (msg) out.set(el.name === "variant_id" ? el.parentElement.querySelector("[data-sku-picker]") || el : el, msg);
    }
    if (f.id === "entry") {
      for (const row of f.querySelectorAll("[data-box-row]"))
        if (!row.boxChoice) {
          const picker = row.querySelector('[data-carton-gender][aria-pressed="true"],[data-carton-gender]');
          if (picker)
            out.set(
              picker,
              row.querySelector("[data-carton-status]")?.textContent ||
                T(
                  "请先选鞋类，并按每箱规格配齐双数。",
                  "Choose a shoe category and match the pairs per carton.",
                  "靴の種類を選び、箱の規格に合う足数を入力してください。",
                ),
            );
        }
      const collection = f.elements.namedItem("collection_state"),
        choice = f.querySelector("[data-collection-choice]");
      if (collection && !collection.value && choice)
        out.set(choice, T("请选择收款情况。", "Choose how much you received.", "入金状況を選択してください。"));
      const stage = f.dataset.purchaseStage;
      if (stage) {
        const addBox = f.querySelector('[data-action="add-box"]'); // 表格删空时告诉用户从哪里补。
        if (addBox && !f.querySelector("#lines > .formline"))
          out.set(
            addBox,
            T("请至少添加一条鞋款明细。", "Add at least one shoe line.", "靴の明細を1件以上追加してください。"),
          );
        const payment = f.querySelector("[data-purchase-payment]"); // 只在到货入库时核对实际付款。
        if (stage === "received" && payment && !f.elements.namedItem("payment_state")?.value)
          out.set(payment, T("请选择付款情况。", "Choose the payment status.", "支払い状況を選択してください。"));
      }
      const paid = f.elements.namedItem("paid");
      if (
        stage !== "order" &&
        !f.classList.contains("sale-entry") &&
        paid &&
        !out.has(paid) &&
        ![...out.keys()].some((el) => el.closest("#lines"))
      ) {
        const sum = [...f.querySelectorAll("#lines > .formline")].reduce(
          (n, row) => n + purchaseDraftLineCents(row),
          0,
        );
        if (cents(Number(paid.value)) > sum)
          out.set(
            paid,
            T(
              "本次实付不能高于本单采购合计。请核对实付金额或采购明细。",
              "Paid cannot exceed the purchase total. Check the amount or the lines.",
              "支払額は仕入合計を超えられません。金額と明細を確認してください。",
            ),
          );
      }
    }
    return out;
  }
  function paint(f, out) {
    let prev = tracked.get(f);
    if (!prev) {
      prev = new Map();
      tracked.set(f, prev);
    }
    for (const [el, node] of prev)
      if (!out.has(el)) {
        node.remove();
        el.classList.remove("shoe-field-invalid");
        const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && id !== node.id);
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
        if (el.name !== "qty" || !el.validity.customError) el.removeAttribute("aria-invalid");
        prev.delete(el);
      }
    for (const [el, msg] of out) {
      let node = prev.get(el);
      if (!node) {
        node = document.createElement("small");
        node.id = "shoe-input-error-" + ++serial;
        node.className = "shoe-field-error";
        node.setAttribute("aria-live", "polite");
        node.setAttribute("translate", "no");
        node.dataset.noTranslate = "";
        const nearby = el.matches("#partyInput")
          ? el.closest(".party-input")
          : el.matches("[data-collection-choice],[data-purchase-payment]")
            ? el.closest(".sale-collection-buttons")
            : el.matches("[data-carton-gender]")
              ? el.closest(".carton-inline")?.querySelector("[data-carton-status]")
              : el;
        const anchor = nearby || el; // 选择器布局变化时仍有保底锚点，不能让验证中断。
        anchor.insertAdjacentElement("afterend", node);
        prev.set(el, node);
        el.setAttribute(
          "aria-describedby",
          [(el.getAttribute("aria-describedby") || "").trim(), node.id].filter(Boolean).join(" "),
        );
      }
      el.classList.add("shoe-field-invalid");
      el.setAttribute("aria-invalid", "true");
      if (node.textContent !== msg) node.textContent = msg;
    }
  }
  function paintPurchasePreviewBlock(f, out) {
    if (f.id !== "entry" || f.classList.contains("sale-entry")) return;
    const status = f.querySelector("#entryStatus");
    if (!status) return;
    if (!out.size) {
      if (status.dataset.previewBlocked) {
        status.hidden = true;
        status.textContent = "";
        delete status.dataset.previewBlocked;
        status.classList.remove("carton-invalid");
      }
      return;
    }
    const [first] = [...out.keys()].sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    status.hidden = false;
    status.dataset.previewBlocked = "1";
    status.classList.add("carton-invalid");
    status.textContent = T("暂不能预览：", "Cannot preview yet: ", "まだプレビューできません：") + out.get(first);
  }
  function validate(event) {
    const f = event.target;
    if (!(f instanceof HTMLFormElement) || !f.closest("#app, #root, dialog, main, .auth-panel, .panel")) return;
    attempted.add(f);
    const out = errors(f);
    paint(f, out);
    paintPurchasePreviewBlock(f, out);
    if (out.size) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const first = [...out.keys()].sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      )[0];
      first.focus({ preventScroll: true });
      (tracked.get(f)?.get(first) || first).scrollIntoView({
        block: f.id === "entry" && !f.classList.contains("sale-entry") ? "center" : "nearest",
      });
    } else attempted.delete(f);
  }
  document.addEventListener("submit", validate, true);
  for (const type of ["input", "change", "click", "focusout", "carton-quantities"])
    document.addEventListener(
      type,
      (e) => {
        const el = e.target,
          f = el.closest?.("form");
        if (!f) return; // 鼠标及滚轮事件由同一个校验器刷新提示。
        const purchase = f.id === "entry" && !f.classList.contains("sale-entry");
        if (purchase && el.matches("input:not([type=hidden]),select,textarea") && type !== "click")
          purchaseTouched.add(el);
        if (attempted.has(f) || purchase)
          queueMicrotask(() => {
            if (!f.isConnected) return;
            const out = errors(f);
            if (purchase && !attempted.has(f))
              for (const input of out.keys()) if (!purchaseTouched.has(input)) out.delete(input);
            paint(f, out);
            if (purchase && attempted.has(f)) paintPurchasePreviewBlock(f, out);
          });
      },
      true,
    );
  const help = {
    home: [
      "进货、开单、查库存从这里开始。点待发货的订单可直接继续处理。",
      "Start purchases, sales or stock checks here. Open a pending order to prepare it.",
      "仕入・販売・在庫確認の入口です。出荷待ちの注文から作業を続けられます。",
    ],
    purchase: [
      "先选供货商，再填型号、颜色、尺码和进价。整箱进货先选每箱配码和箱数；「实付」只填实际付的钱。",
      "Choose a supplier, then enter the model, color and agreed price per pair. For cartons, choose the sizes, quantities and number of cartons. When entering a price per pair, all pairs in a carton use that price. If you agree a carton amount instead, tap Enter carton amount: the last pair balances the rounding difference so each carton total is exact. Editing the pair price returns to pair-price mode. Enter only what you actually paid.",
      "仕入先を選び、型番・色・サイズ・仕入単価を入力します。箱仕入はサイズ別の足数・箱数と一足あたりの仕入単価を入力します。一足単価で入力する場合、箱内は全て同じ単価です。箱単位の金額で合意した場合は「1箱の金額を入力」を選ぶと、最後の一足で端数を調整し、箱ごとの合計額が一致します。一足単価を直接変更すると単価入力に戻ります。支払額は実際に支払った額を入力します。",
    ],
    sale: [
      "先选客户，再选进货型号、颜色和尺码。买过同款会显示上次售价。填双数和单价，核对合计；「实收」只填实际收到的钱。",
      "Choose the customer first, then the model, color and size. A previous price appears if they bought the same model. Enter quantity and unit price and check the total. Record only money actually received.",
      "最初に顧客を選び、仕入型番・色・サイズを指定し、数量と単価を入力します。以前に同じ型番を購入した場合は前回販売単価が表示されます。合計を確認し、実際の入金額だけ登録します。",
    ],
    ship: [
      "先核对收货人、电话、地址和配货数量。发微信只是通知，实际发货后再确认出库。",
      "Check the recipient, phone, address and quantities. WeChat only notifies the warehouse; confirm dispatch after the goods ship.",
      "受取人・電話番号・住所・数量を確認します。WeChatは通知用です。実際に発送してから出庫を確定します。",
    ],
    stock: [
      "按型号、颜色、尺码或供货商缩小范围。「可用」是还能卖的数量，「锁定」是已开单、待出库的数量。",
      "Filter by model, color, size or supplier. Available stock can be sold; locked stock is reserved for pending dispatch.",
      "型番・色・サイズ・仕入先で絞り込みます。販売可能数は販売できる数、確保済みは出荷待ちの数です。",
    ],
    stockboxes: [
      "按箱查看尺码配比。想看某个尺码实际还能卖多少双，返回库存查询。",
      "Review the size mix by box. Use Stock Search to check the available pairs for a particular size.",
      "箱ごとのサイズ内訳を確認します。サイズ別の販売可能数は在庫検索で確認できます。",
    ],
    return: [
      "从原单已发货的商品登记退货。实际收到鞋、验货后再确认；已退的钱另外登记。",
      "Start the return from the original shipped item. Confirm after receiving and inspecting it, then record refunds separately.",
      "元の出荷明細から返品を登録します。受取・検品後に確定し、返金は別に記録します。",
    ],
    records: [
      "选日期和单据类型，或用单号搜索。点「详情」核对型号、数量、金额及处理状态。",
      "Filter by date or document type, or search by number. Open Details to review items, amounts and status.",
      "日付や伝票種別で絞り込むか、伝票番号で検索します。詳細で商品・金額・状態を確認できます。",
    ],
    finance: [
      "选日期并核对实收、实付和退款。先查对应单据和流水，再处理差额；应收不等于已收。",
      "Choose the dates and compare actual receipts, payments and refunds. Check the source documents before resolving differences.",
      "期間を選び、実際の入金・支払・返金を確認します。差額があれば該当する伝票と明細を確認してください。",
    ],
    customers: [
      "先搜客户名称，找不到再新增。电话可留空；收货信息保存后供下次开单选用。",
      "Search before adding a customer. Phone is optional. Saved shipping details can be reused on the next order.",
      "新規登録前に顧客名で検索します。電話番号は任意です。配送情報は次回の注文でも使えます。",
    ],
    suppliers: [
      "先搜供货商名称，找不到再新增。电话可留空；保存后进货时就能选到。",
      "Search before adding a supplier. Phone is optional. Saved suppliers are available when recording purchases.",
      "登録前に仕入先名で検索します。電話番号は任意です。保存後は仕入登録で選べます。",
    ],
    guest: [
      "点「登录」进入共享测试版，无需账号或账套密码。只用测试资料，不要填写真实客户信息或上传真实单据。",
      "Tap Sign in to enter the shared test version without an account or ledger password. Use fictional data only.",
      "ログインを押すとアカウント不要の共有テスト版に入れます。実在する顧客情報や伝票は使わないでください。",
    ],
    login: [
      "正式版用邮箱和登录密码进入。能使用通行密钥的设备，也可以选择通行密钥登录。",
      "Sign in with your email and password, or use a passkey on a supported device.",
      "メールアドレスとパスワードでログインします。対応端末ではパスキーも使えます。",
    ],
    signup: [
      "输入邮箱并设置登录密码。两次密码须一致，提交后按验证邮件操作。",
      "Enter an email and matching passwords, then follow the verification email.",
      "メールアドレスと同じパスワードを2回入力し、確認メールの案内に従ってください。",
    ],
    password: [
      "这里改的是登录密码，不改邮箱，也不改账套密码。",
      "This changes the login password, not your email or ledger password.",
      "変更するのはログインパスワードです。メールアドレスと帳簿のパスワードは変わりません。",
    ],
    cloud: [
      "账套密码和登录密码不同。开启云端保存后请妥善保管账套密码，重新登录时用它解锁账本。",
      "The ledger password is separate from the login password. Keep it safe so you can unlock the ledger after signing in.",
      "帳簿のパスワードはログイン用とは別です。帳簿を再び開けるよう安全に保管してください。",
    ],
    detail: [
      "这里显示这笔业务的型号、数量和状态。需要找同一笔业务时，复制单号到业务记录查询。",
      "Review the items, quantities and status. Copy the document number to look it up in Business Records.",
      "商品、数量、状態を確認できます。同じ取引を検索するには伝票番号をコピーしてください。",
    ],
    delivery: [
      "核对收货人、电话和地址，再保存。如果电话格式不对，按输入框下面的红字修改。",
      "Check the recipient, phone and address before saving. Fix any errors shown below the fields.",
      "保存前に受取人・電話番号・住所を確認し、入力欄の下のエラーを修正してください。",
    ],
    attachment: [
      "可拍照或从相册选图。保存前确认照片对应当前单据；体验版只用测试照片。",
      "Take a photo or select one. Check it belongs to this document; use test photos only in the demo.",
      "撮影または写真を選択し、対象の伝票を確認してください。テスト版ではテスト用写真のみ使います。",
    ],
    payment: [
      "填写这次实际收付或退款的金额，核对方式后再保存。",
      "Enter the actual amount received, paid or refunded, and check the payment method before saving.",
      "実際の入金・支払・返金額と方法を確認してから保存してください。",
    ],
    share: [
      "先核对收货信息。打开微信后选仓库联系人或群并手动发送。",
      "Check the shipping details. Select the warehouse contact or group in WeChat and send manually.",
      "配送情報を確認し、WeChatで倉庫担当者またはグループを選んで手動で送信します。",
    ],
    backup: [
      "请妥善保管备份文件和账套密码。恢复前先确认这是你要恢复的账套。",
      "Keep the backup and ledger password safe. Confirm the ledger before restoring.",
      "バックアップと帳簿のパスワードを保管し、復元前に対象を確認してください。",
    ],
  };
  const helpChinese = {
    "home":
      "刚进来时，可以从这里开始。\n1. 收到新货，点「" +
      purchaseEntryLabel() +
      "」。要卖鞋，点「销售开单」。\n2. 想知道还剩几双，点「库存查询」。需要通知库房或查发货，点「库房发货」。\n3. 想查之前开过的单，点「业务记录」；想查收付款，点「财务对账」。\n想回到这页，点屏幕最下面的「首页」。",
    "purchase":
      "按和供货商确认的订货资料填这页，货没到也可以先填。\n1. 点「供货商名称」右边的小箭头，再点供货商的名字。\n2. 按双方确认的订货单填「型号」、鞋名和颜色。「每双进价」填你和供货商谈好的一双鞋多少钱。按每双进价填写时，同一箱各尺码使用同一个单价；如果按每箱金额谈价，点「输入每箱金额」，系统按分分摊，最后一双补齐尾差。例如30双500元，前29双每双16.66元，最后一双16.86元，每箱合计精确500元。直接修改每双进价则恢复单价模式。\n3. 整箱先点「女鞋」或「男鞋」，再选每箱 20 双或 30 双。用减号和加号调箱数，下面每个尺码从 0 双开始滚动填写。合计要与所选的每箱双数一致。比如每双40元，20双一箱就是800元，30双一箱就是1200元。两箱的配码不一样就点「添加整箱」分两行录，单价一样就填同一个价。散双点「添加散双」，再填尺码和双数。\n4. 「实付」默认按应付金额填写。还没付就改成 0，只付了部分就改成实际金额。货到后核对实际收到的颜色、尺码和双数，再点「预览进货」，核对后保存待入库单。货未到可保存为待入库单，重新打开后还能改。货已收到，核对单据后可以直接点「确认入库」，库存才会增加。\n想确认入没入进去，点「历史记录」，找刚才那张采购单。",
    "sale":
      "卖出鞋以后，用这页开销售单。\n1. 点「客户名称」右边的小箭头，点客户的名字。\n2. 选择「进货型号」，再点颜色和尺码。客户买过同型号时，单价下方会显示上次售价。有多个颜色或尺码就点「添加一行」分别填。\n3. 填「双数」和「销售单价」。例如3双、每双80元，合计应是240元。\n4. 「收款情况」选「已收齐」「只收一部分」或「还没收」。如果只收到100元，就选「只收一部分」，在「实收」填100。\n5. 核对后点「预览开单」，再核对并点「确认开单」。开单不等于已发货。\n如果点了没有保存，看各个框下的红字，只改标红的地方，不用重新填整张单。",
    "ship":
      "已开单、要让库房配货时来这里。\n1. 在「查询」里填客户名称或单号；还没通知库房的，可选「待通知库房」。\n2. 找到单子，核对收货人、电话、地址，以及每个尺码要发几双。\n3. 先点「通知库房」，再点「发送配货单」。在微信里选对库房联系人或群，再手动发送。\n4. 库房说鞋已经发出后，再回系统点「确认发货」。只发了微信，别标成已发货。\n想查已经发过的单，点「发货记录」。",
    "stock":
      "客人问还有没有货，来这页查。\n1. 在查询框里填鞋盒上的型号。结果太多，再选女鞋/男鞋、供货商、颜色或尺码。\n2. 看「可用」：这是现在还能卖的双数。「锁定」是已开单、留给客户的双数，别再卖给别人。\n3. 想看每箱的配码，点「按箱看」。\n找不到先清掉筛选，再只填型号查一次。",
    "stockboxes":
      "想看箱子里各个尺码还有多少双，用这页。\n1. 输入型号，或用供货商、颜色、尺码缩小范围。\n2. 找到相应的箱子，看每个尺码剩多少双。\n3. 客人只问某一码还能卖几双时，点「按尺码看」，看该码的「可用」数量。",
    "return":
      "客户把鞋退回来，用这页登记。\n1. 点「新增退货」，选当初已发货的那款鞋。\n2. 填退回的双数和原因。有退款的，核对「计划退款」再点「保存退货」。\n3. 鞋真正到手、验过以后，才点「确认收到鞋」。鞋还在路上不要先点。\n4. 钱真正退给客户以后，再点「登记已退款」。收到鞋和退钱是两件事。\n想找已办完的退货，点「已结束」。",
    "records":
      "想查以前开过的单，用这页。\n1. 在「业务类型」选「采购」「销售」「发货」或「退货」。不确定就选「全部」。\n2. 知道单号，就填在「搜索」框里。也可以按型号、客户或供货商查。\n3. 选日期，找到对应的单，点「详情」核对。\n没找到先把日期改成「全部日期」。页面日期按北京时间显示。",
    "finance":
      "先分清是要查欠款，还是查已经动过的钱。\n1. 客户还欠多少，点「客户欠款」。我们还欠供货商多少，点「待付货款」。\n2. 想看实际收到、付出或退了多少钱，点「收付流水」。选「开始」「结束」日期，只核对你需要的那段时间。\n3. 要核对今天的实际金额，进「每日对账」，先拿微信、支付宝、现金或银行记录逐笔比。\n发现差额先查对应单据，不要为了凑平重复登记。",
    "customers":
      "客户是买鞋的人或鞋店。\n1. 在「搜索客户」框填店名。找到了，就点那条资料的「编辑」，别重复新增。\n2. 找不到，点「新增客户」，填名称、收货人、地址和电话。电话暂时不知道可以留空。\n3. 点「保存」。下次开销售单，就可从客户名单里选。",
    "suppliers":
      "供货商是给你供货的人或店。\n1. 先在「搜索供货商」框填店名，找到旧资料就编辑。\n2. 没找到再点「新增供货商」。填名称和已知的联系方式；电话不知道可以留空。\n3. 点「保存」。下次" +
      purchaseEntryLabel() +
      "就能从名单里选。",
    "guest":
      "第一次进来，直接点「登录」。\n不用输邮箱，不用设密码。这是共享测试版，别填真实姓名、电话和地址，也别传真实单据。\n进去看到「工作台」，可以从「" +
      purchaseEntryLabel() +
      "」或「销售开单」开始练习。",
    "login":
      "1. 点「邮箱」下面的空框，输入注册时用的邮箱。\n2. 点「登录密码」空框，输入密码，再点「登录」。\n3. 如果下一页是「解锁云端资料」，请输入店主设置的账套密码，不是登录密码。\n忘记密码不要反复猜，也不要把密码发到群里。",
    "signup":
      "1. 输入你能收邮件的邮箱。\n2. 输入登录密码，再在「确认登录密码」框原样输一次。\n3. 点「注册」，然后打开验证邮件，按邮件提示操作。两次密码不一样就改标红的框。",
    "password":
      "1. 填现在的登录密码。\n2. 把想换的新密码输两次，核对一样再保存。\n这里不改邮箱，也不改用来打开账本的账套密码。",
    "cloud":
      "正式版账套另有一个密码，用来打开账本。\n1. 第一次启用云端保存，按页面要求设置账套密码，两次输一样。\n2. 下次看到「解锁云端资料」，就用这一个密码。它跟登录密码不是一回事。\n把账套密码记在安全的地方，别发到群里。",
    "detail":
      "先核对单号和客户或供货商，再核对型号、颜色、尺码和双数。\n想回头找这张单，复制单号，到「业务记录」的「搜索」框里粘贴。鞋盒上的型号不是单号。",
    "delivery":
      "在三个框里分别填收货人、联系电话和地址。\n核对好再点「保存」。如果电话框下有红字，只改电话，不用重填其他框。",
    "attachment":
      "点「添加照片」，可以拍照或从相册选。\n把整张单拍清楚，别切掉单号、数量或金额。选好照片后，还要保存单据。测试版别上传真实单据。",
    "payment":
      "填写这次实际收到、付出或退给客户的钱。分几次付的，就只填这一次的金额。\n核对金额和方式后再点保存。没实际收付，就不要先登记。",
    "share":
      "先核对收货人、地址、型号和双数；打开微信后，选对负责配货的人或群，再手动点发送。\n发出通知不等于鞋已经发出。",
    "backup": "备份文件和账套密码都要妥善保管。恢复前先核对文件和账套是不是你要的，别在不确定时覆盖账目。",
    "box":
      "左右两列分别选箱型和箱数。手指上下轻轻滑，中间那项就是当前选中的。\n先核对每个尺码一箱几双，再核对总双数。每箱20双、3箱就是60双。确认后回进货页继续填。",
  };
  // CSP fingerprints identify the actual shipped scripts; no manual release date to go stale.
  const helpBuildPolicy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || "";
  const helpBuildCode = (
    (helpBuildPolicy.match(/\bscript-src\s+([^;]+)/i)?.[1] || "").match(/sha256-[A-Za-z0-9+/=]+/g) || []
  )
    .map((hash) => hash.slice(7, 15))
    .join(".");
  const userNotice = [
    "用户须知\n• 正式账套的业务内容在设备上加密；系统管理方仍可见必要的关联编号和密文。请分别保管登录密码和账套密码，不要共享。忘记账套密码后，重置登录密码也不能解锁原账套。\n• 开单、入库和收付款按实际交易核对，保留原始单据。断网或保存结果不明时，先查业务记录，不要重复提交。\n• 数据增长可能达到容量上限，没有固定可用年限。请提前留存重要资料并规划历史归档；未经本人确认，不会因为达到上限而自动删除历史。可以用本账号的加密备份恢复账套；Excel 导出仍在完善。\n• 系统辅助经营，不替代专业会计、税务或法律意见。各方依法承担责任。",
    "User notice\n• Use fictional information only in the shared demo. Do not enter real customer details, phone numbers, addresses or orders, or upload real documents.\n• Production ledger contents are encrypted on your device. System administrators can still see necessary record identifiers and ciphertext. Keep your login and ledger passwords separate and private. Resetting your login password will not unlock a ledger if you forget its password.\n• Check orders, receipts and payments against actual transactions. Keep original documents. If the network fails or saving is uncertain, check Business Records before submitting again.\n• Growing data can reach storage or save limits; no fixed usage period is guaranteed. Keep copies of important documents and plan to archive older records. Reaching a limit does not erase history without your confirmation. Backup recovery and Excel export are still in development.\n• This system supports operations and does not replace professional accounting, tax or legal advice. Each party retains its responsibilities under law.",
    "ご利用上の注意\n• 共有テストでは架空の情報のみ使用してください。実在の顧客・電話番号・住所・注文を入力したり、実際の伝票をアップロードしたりしないでください。\n• 本番の帳簿の取引内容は端末上で暗号化されます。管理者には必要な関連番号と暗号文が見えます。ログイン用と帳簿用のパスワードは別々に保管し、共有しないでください。帳簿用パスワードを忘れると、ログイン用パスワードを変更しても元の帳簿は開けません。\n• 注文・入庫・入出金は実際の取引と照合し、元の伝票を保管してください。通信が切れたり、保存結果が不明な場合は、再送せず先に取引履歴を確認してください。\n• データが増えると容量の上限に達する場合があり、利用可能な年数は保証されません。重要な資料の控えを保管し、過去の記録の保管方法も計画してください。上限に達したことを理由に、ご本人の確認なく履歴を自動削除することはありません。バックアップからの復元と Excel 出力は開発中です。\n• 本システムは業務管理を補助するもので、会計・税務・法律の専門的助言に代わるものではありません。各当事者は法令に従って責任を負います。",
  ];
  function refreshHelp(widget, key) {
    const label = T("帮助", "Help", "ヘルプ");
    const boxHelp = [
      "Swipe the columns to choose the box type and count. Check the pairs for each size and the total before confirming.",
      "各列を上下にスワイプし、箱の種類と箱数を選びます。サイズごとの足数と合計を確認してから確定してください。",
    ];
    const description =
      key === "box" && !lang().startsWith("zh")
        ? T(helpChinese.box, ...boxHelp)
        : lang().startsWith("zh") && helpChinese[key]
          ? helpChinese[key]
          : T(...(help[key] || [helpChinese[key]]));
    if (widget.firstElementChild.textContent !== label) widget.firstElementChild.textContent = label;
    const releaseVersion = "V3.20261222.21-next.6",
      buildDate = "2026-12-22";
    const version =
      T("关于本系统 · 新版候选", "About this system · Preview", "このシステムについて · 候補版") +
      " · " +
      releaseVersion +
      "\n" +
      T("构建日期 ", "Build date ", "ビルド日 ") +
      buildDate +
      (helpBuildCode ? T(" · 脚本指纹 ", " · Script ID ", " · スクリプトID ") + helpBuildCode : "");
    const body = widget.closest("#detail") ? description : description + "\n\n" + T(...userNotice) + "\n\n" + version;
    if (widget.lastElementChild.textContent !== body) widget.lastElementChild.textContent = body;
  }
  new MutationObserver(() => {
    for (const widget of document.querySelectorAll(".shoe-page-help[data-help-key]"))
      refreshHelp(widget, widget.dataset.helpKey);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  function addHelp(heading, key) {
    if (!heading || (!help[key] && !helpChinese[key])) return;
    const auth = heading.closest(".auth-panel"),
      row = heading.parentElement;
    const anchor = auth ? heading : heading.closest(".top") || (row?.classList.contains("row") ? row : heading);
    const next = anchor.nextElementSibling;
    if (next?.classList.contains("shoe-page-help") || next?.classList.contains("shoe-help-lane")) return;
    const widget = document.createElement("details");
    widget.className = "shoe-page-help";
    widget.setAttribute("translate", "no");
    widget.append(document.createElement("summary"), document.createElement("p"));
    widget.dataset.helpKey = key;
    refreshHelp(widget, key);
    if (auth) anchor.insertAdjacentElement("afterend", widget);
    else {
      const lane = document.createElement("div");
      lane.className = "shoe-help-lane";
      lane.append(widget);
      anchor.insertAdjacentElement("afterend", lane);
    }
    widget.addEventListener("toggle", () => {
      if (!widget.open || widget.closest(".auth-panel")) return;
      const box = widget.getBoundingClientRect(),
        card = widget.lastChild;
      card.style.left =
        Math.max(10, Math.min(box.left, document.documentElement.clientWidth - card.offsetWidth - 10)) -
        box.left +
        "px";
      card.style.right = "auto";
      card.style.maxHeight =
        Math.max(130, Math.min(440, (window.visualViewport?.height || window.innerHeight) - box.bottom - 18)) + "px";
    });
  }
  function scan() {
    for (const f of document.querySelectorAll("#app form,#detail form")) f.noValidate = true;
    const app = document.getElementById("app"),
      m = document.getElementById("detail");
    if (app) {
      const heading = app.querySelector("h1");
      const headingText = heading?.textContent || "";
      const key = app.querySelector("#unlockForm")
        ? "cloud"
        : app.querySelector("#signupForm")
          ? "signup"
          : app.querySelector(".change-login-form,#recoveryForm")
            ? "password"
            : app.querySelector("#loginForm")
              ? "login"
              : app.querySelector(".auth-panel")
                ? /测试版|Test|テスト/.test(headingText)
                  ? "guest"
                  : "login"
                : app.querySelector(".page-title,.main-title-accessible")
                  ? typeof screen === "string"
                    ? screen
                    : "home"
                  : "";
      addHelp(heading, key);
    }
    if (m) {
      const head = m.querySelector("h2,h3"),
        title = head?.textContent || "",
        key = m.querySelector("#partyForm")
          ? /供货商|supplier|仕入先/i.test(title)
            ? "suppliers"
            : "customers"
          : m.querySelector("#deliveryForm")
            ? "delivery"
            : m.querySelector("#returnForm")
              ? "return"
              : m.querySelector(".box-wheel[data-box-type]")
                ? "box"
                : m.querySelector("#enableCloudForm")
                  ? "cloud"
                  : m.querySelector(".change-login-form")
                    ? "password"
                    : m.querySelector("#finPayment,#refundPayment")
                      ? "payment"
                      : /照片|photo|写真/i.test(title)
                        ? "attachment"
                        : /微信|WeChat/i.test(title)
                          ? "share"
                          : /备份|backup|バックアップ/i.test(title)
                            ? "backup"
                            : /详情|details|詳細/i.test(title)
                              ? "detail"
                              : "";
      addHelp(head, key);
    }
  }
  const css = document.createElement("style");
  css.textContent =
    ".shoe-field-invalid{outline:2px solid #b92323!important;outline-offset:-2px!important;border-color:#b92323!important}.shoe-field-error{display:block;color:#a51a1a;font-size:13px;line-height:1.4;margin:4px 0 0;text-align:left;white-space:normal;font-weight:600}.shoe-page-help{flex:none;margin:0 0 0 4px;font-size:13px;position:relative;z-index:5}.shoe-page-help summary{cursor:pointer;color:var(--green,#236049);font-weight:600;white-space:nowrap}.shoe-page-help p{position:absolute;right:0;top:100%;margin:5px 0 0;width:min(420px,calc(100vw - 24px));max-height:min(55vh,440px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;box-sizing:border-box;white-space:pre-line;background:#fff;color:#24342c;font-size:16px;line-height:1.65;font-weight:400;padding:12px;border:1px solid #a6c2b3;border-radius:8px;box-shadow:0 4px 18px #182d2030}.auth-panel>.shoe-page-help{margin:4px 0 10px}.auth-panel>.shoe-page-help p{position:static;width:auto;box-shadow:none}.page-title{overflow:visible}.shoe-help-lane{display:flex;justify-content:flex-end;clear:both;margin:0 0 3px;min-width:0}.shoe-help-lane .shoe-page-help{margin:0}#app .shoe-help-lane .shoe-page-help{z-index:1}";
  document.head.append(css);
  let helpTouch = null;
  document.addEventListener(
    "touchstart",
    (event) => {
      const content = event.target.closest?.(".shoe-page-help[open] p");
      const point = event.touches[0];
      helpTouch = content && point ? { content, x: point.clientX, y: point.clientY, moved: false } : null;
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    "touchmove",
    (event) => {
      const point = event.touches[0];
      if (helpTouch && point && Math.hypot(point.clientX - helpTouch.x, point.clientY - helpTouch.y) > 8)
        helpTouch.moved = true;
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    "touchend",
    (event) => {
      if (!helpTouch || helpTouch.moved || !helpTouch.content.contains(event.target) || event.touches.length) return;
      if (event.cancelable) event.preventDefault();
      const panel = helpTouch.content.closest(".shoe-page-help");
      if (panel) panel.open = false;
      helpTouch = null;
    },
    { capture: true, passive: false },
  );
  document.addEventListener(
    "click",
    (event) => {
      const clicked = event.target;
      if (helpTouch?.moved && helpTouch.content.contains(clicked)) {
        helpTouch = null;
        return;
      }
      helpTouch = null;
      for (const panel of document.querySelectorAll(".shoe-page-help[open]")) {
        const summary = panel.firstElementChild;
        if (!summary || !summary.contains(clicked)) panel.open = false;
      }
    },
    true,
  );
  scan();
  for (const el of [document.getElementById("app"), document.getElementById("detail")])
    if (el) new MutationObserver(scan).observe(el, { childList: true, subtree: true });
})();

// app/update-check
(() => {
  const marker = "__shoe_update",
    wait = 60000;
  const policy = () => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || "";
  const sign = (s) =>
    ((s.match(/\bscript-src\s+([^;]+)/i)?.[1] || "").match(/sha256-[A-Za-z0-9+/=]+/g) || []).join("|");
  const me = sign(policy());
  if (
    !me ||
    !("fetch" in window) ||
    !/^https?:$/.test(location.protocol) ||
    !/(?:\/v3(?:-test)?\/(?:index\.html)?)$/.test(location.pathname)
  )
    return;
  // Authentication callbacks should finish without a redirect.
  if (
    location.hash ||
    ["code", "token_hash", "error", "error_code", "access_token"].some((k) =>
      new URLSearchParams(location.search).has(k),
    )
  )
    return;
  const t = (zh, en, ja) =>
    document.documentElement.lang.startsWith("ja") ? ja : document.documentElement.lang.startsWith("en") ? en : zh;
  let current = new URL(location.href),
    last = 0,
    pending = false,
    target = "";
  if (current.searchParams.has(marker)) {
    last = Date.now();
    current.searchParams.delete(marker);
    try {
      history.replaceState(history.state, "", current.href);
    } catch (_) {}
  }
  const canAuto = () =>
    typeof mode !== "undefined" &&
    mode === "gate" &&
    !document.querySelector("dialog[open],#app button[disabled],#app form[aria-busy=true]") &&
    ![...document.querySelectorAll("#app input")].some((x) => String(x.value || "").trim()) &&
    !document.activeElement?.matches?.("input,textarea,select");
  const nudge = document.createElement("aside");
  nudge.hidden = true;
  nudge.className = "shoe-release-notice";
  nudge.setAttribute("translate", "no");
  const message = document.createElement("span"),
    button = document.createElement("button");
  button.type = "button";
  button.className = "secondary";
  nudge.append(message, button);
  const style = document.createElement("style");
  style.textContent =
    ".shoe-release-notice:not([hidden]){display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;padding:7px 10px;background:#fff3cc;color:#584600;font-size:14px}.shoe-release-notice button{font-size:14px;min-height:34px;padding:4px 9px}";
  document.head.append(style);
  (document.getElementById("app") || document.body).insertAdjacentElement("beforebegin", nudge);
  function navigate() {
    const u = new URL(location.href);
    u.searchParams.set(marker, Date.now().toString(36));
    location.replace(u.href);
  }
  button.addEventListener("click", () => {
    if (!target) return;
    if ((typeof saving !== "undefined" && saving) || document.querySelector("dialog[open]")) {
      message.textContent = t(
        "先完成保存并关闭弹窗，再点更新。",
        "Finish saving and close open dialogs before updating.",
        "保存を終え、ダイアログを閉じてから更新してください。",
      );
      return;
    }
    const dirty =
      (typeof draftTouched !== "undefined" && draftTouched) ||
      (typeof mode !== "undefined" && mode === "gate" && !canAuto());
    if (
      dirty &&
      !window.confirm(
        t(
          "更新会清空未保存的输入。确定现在更新吗？",
          "Updating clears unsaved entries. Update now?",
          "未保存の入力が消えます。今すぐ更新しますか？",
        ),
      )
    )
      return;
    navigate();
  });
  async function freshSignature(res) {
    if (!res.ok) return "";
    let top = "";
    if (res.body?.getReader && typeof TextDecoder === "function") {
      const stream = res.body.getReader(),
        dec = new TextDecoder();
      try {
        for (let i = 0; i < 6 && top.length < 4096; i++) {
          const chunk = await stream.read();
          if (chunk.done) break;
          top += dec.decode(chunk.value, { stream: true });
          const h = top.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
          if (h) return sign(h[1]);
        }
      } finally {
        void stream.cancel().catch(() => {});
      }
    } else top = (await res.text()).slice(0, 4096);
    return sign(top.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)?.[1] || "");
  }
  async function checkRelease() {
    if (pending || document.hidden || Date.now() - last < wait) return;
    pending = true;
    last = Date.now();
    let timeout;
    try {
      const url = new URL("./index.html", location.href);
      url.searchParams.set("__shoe_probe", Date.now().toString(36));
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      if (ctl) timeout = setTimeout(() => ctl.abort(), 5000);
      const res = await fetch(url.href, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        ...(ctl ? { signal: ctl.signal } : {}),
      });
      const next = await freshSignature(res);
      if (!next || next === me) return;
      target = next;
      if (!document.hidden && canAuto()) {
        navigate();
        return;
      }
      message.textContent = t(
        "有新版。请先保存正在填的内容，再更新。",
        "An update is available. Save your work first.",
        "新版があります。入力を保存してから更新してください。",
      );
      button.textContent = t("打开最新版", "Open latest version", "最新版を開く");
      nudge.hidden = false;
    } catch (_) {
      /* On a slow or offline connection keep the current page usable. */
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }
  setTimeout(checkRelease, 0);
  addEventListener("pageshow", checkRelease);
  addEventListener("focus", checkRelease);
  document.addEventListener("visibilitychange", checkRelease);
})();

// app/boot
if (window.__bailingSplitState === "starting")
  window.__bailingStartTestApp = () => {
    authGate();
    initTestInterface();
  };
