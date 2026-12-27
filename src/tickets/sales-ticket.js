"use strict";

function salesThermalOrder(kind, id) {
  // 不让库房、登录页或任意非销售单据进入包含价格的小票。
  if (kind !== "sale" || !["cloud", "local", "demo"].includes(mode)) return null;
  // 只查已保存的订单；取消的订单不能生成盖章凭证。
  return d.sales.find((order) => order.id === id && order.status !== "已取消" && !order.opening) || null;
}

function salesThermalReceived(data, id) {
  // 只认与该单绑定、未冲销的实际收款，不从应收或单据状态推断。
  const paid = pendingSaleCash(data, id).filter(
    (payment) => payment.direction === "收入" && !payment.return_id && !payment.cancel_refund,
  );
  // 金额先转整数分，避免多笔小数收款累加出现舍入差。
  return paid.length ? paid.reduce((sum, payment) => sum + cents(payment.amount), 0) : null;
}

function salesThermalMoneyWords(value) {
  // 不对空金额、非整数和超过安全精度的值生成凭证文字。
  if (!Number.isSafeInteger(value)) return "";
  // 分组不做浮点元小数运算，避免票上金额与大写不一致。
  const minor = Math.abs(value) % 100;
  const groups = String(Math.floor(Math.abs(value) / 100)).match(/.{1,4}(?=(.{4})*$)/g);
  // 千以下用仟/佰/拾；万、亿、兆之间的零只写一次。
  const digits = "零壹贰叁肆伍陆柒捌玖",
    places = ["仟", "佰", "拾", ""],
    big = ["", "万", "亿", "兆"];
  let result = "",
    skipped = false;
  // 每组单独读四位，再拼接组位，组内零用一个待写标志表示。
  groups.forEach((part, index) => {
    if (Number(part) === 0) {
      if (result) skipped = true;
      return;
    }
    if (result && (skipped || Number(part) < 1000)) result += "零";
    const padded = part.padStart(4, "0");
    let group = "",
      innerZero = false;
    [...padded].forEach((digit, i) => {
      if (digit === "0") {
        if (group) innerZero = true;
        return;
      }
      if (innerZero) group += "零";
      group += digits[Number(digit)] + places[i];
      innerZero = false;
    });
    result += group + big[groups.length - 1 - index];
    skipped = false;
  });
  // 不足一角而有分时，保留“元零…分”，不把分并成角。
  const jiao = Math.floor(minor / 10),
    fen = minor % 10;
  const fraction = minor ? (jiao ? digits[jiao] + "角" : "零") + (fen ? digits[fen] + "分" : "") : "整";
  return (value < 0 ? "负" : "") + (result || "零") + "元" + fraction;
}

function salesThermalMarkup(data, order, isDemo, { draft = false, warehouse = false } = {}) {
  // 品名、配码、开单日期和金额都读取原单快照（历史单无快照时保留原有提示）。
  const slip = warehouse ? order.ticket : receiptData(data, "sale", order.id);
  // 对合计和实收保持两套展示：前者是开单金额，后者仅来自实际收入流水。
  const quantity = slip.lines.reduce((sum, item) => sum + item.qty, 0);
  // 总价与所有明细小计同口径，先转分后乘数量。
  const gross = warehouse ? 0 : slip.lines.reduce((sum, item) => sum + item.qty * cents(item.price), 0);
  // 原单之外的实时信息，打印时注明为累计实收。
  const received = warehouse ? null : salesThermalReceived(data, order.id);
  // 格式固定为元和两位小数，小票只在表头标记金额单位。
  const moneyText = (value) => (value / 100).toFixed(2);
  // 每个商品属性单独成列；折价保留在型号下，便于同款两种性质区分。
  const rows = slip.lines
    .map(
      (item) =>
        '<tr><th scope="row">' +
        e(item.sku) +
        (item.condition === "折价" ? "<small>折价</small>" : "") +
        "</th><td>" +
        e(item.color) +
        "</td><td>" +
        e(item.size) +
        "</td><td>" +
        e(item.qty) +
        "</td>" +
        (warehouse
          ? ""
          : "<td>" +
            e(moneyText(cents(item.price))) +
            "</td><td>" +
            e(moneyText(item.qty * cents(item.price))) +
            "</td>") +
        "</tr>",
    )
    .join("");
  // 客户来自定稿快照；只有原单确实记录时间才显示北京时间，不补当天时间。
  const originalTime =
    typeof slip.when === "string" && /[T ]\d{2}:\d{2}/.test(slip.when) && beijingDateKey(slip.when) === slip.date
      ? beijingClock(slip.when).toISOString().slice(11, 19)
      : "";
  // 仿纸票：左栏是客户与不同收货人，右栏是电话和同一行的业务日期、时间。
  const contacts =
    '<div class="sales-thermal-meta-pairs"><div><div>客户：' +
    e(slip.party) +
    "</div>" +
    (order.recipient && order.recipient !== slip.party ? "<div>收货人：" + e(order.recipient) + "</div>" : "") +
    "</div><div>" +
    (order.phone ? "<div>电话：" + e(order.phone) + "</div>" : "") +
    (draft ? "" : "<div>日期：" + e(slip.date + (originalTime ? " " + originalTime : "")) + "</div>") +
    "</div></div>" +
    (warehouse && order.delivery_address ? "<div>收货地址：" + e(order.delivery_address) + "</div>" : "");
  // 只有销售记录明确填写发货方式才显示；微信通知途径、地址、运单状态都不是发货方式。
  const delivery =
    typeof order.delivery_method === "string" && order.delivery_method.trim()
      ? '<div class="sales-thermal-delivery">发货方式：' + e(order.delivery_method.trim()) + "</div>"
      : "";
  // 未登记的流水不印大写；合计、累计实收和大写金额不是同一取值来源。
  const receivedWords = received === null ? "" : salesThermalMoneyWords(received);
  // 开单预览额外显示本单未收，保留未收、部分收、全收差异；不写进已保存原单。
  const draftBalance = draft ? "<small>本单未收：" + e(moneyText(gross - (received ?? 0))) + " 元</small>" : "";
  // 原单日期没有记录时，不用打印当日日期造章；正常单据全部复用原有章式。
  const stamp =
    draft || (warehouse && slip.legacy)
      ? ""
      : /^\d{4}-\d{2}-\d{2}$/.test(slip.date)
        ? receiptStamp(RECEIPT_SHOP_NAME, slip.date, slip.stamp)
        : "<small>原单日期未记录，未盖章</small>";
  // 只有发单时存下的版本能改变票面。旧单或损坏版本继续用下方原版。
  if (!slip.legacy && slip.ticket_layout) {
    const dataForPrint = {
      shop: (!warehouse && slip.ticket_layout.shopTitle) || RECEIPT_SHOP_NAME,
      title: "销售单",
      number: draft ? "保存后生成" : slip.number,
      date: draft ? "" : slip.date + (originalTime ? " " + originalTime : ""),
      customer: slip.party,
      recipient: order.recipient !== slip.party ? order.recipient : "",
      phone: order.phone,
      delivery_address: warehouse ? order.delivery_address : (slip.delivery_address ?? order.delivery_address),
      total_pairs: quantity + " 双",
      total_amount: warehouse ? null : moneyText(gross) + " 元",
      received: warehouse ? null : received === null ? (draft ? "0.00 元" : "未登记") : moneyText(received) + " 元",
      paid_words: warehouse ? null : receivedWords,
      note: warehouse ? null : (slip.note ?? order.notes),
      draftBalance: draft ? moneyText(gross - (received ?? 0)) + " 元" : null,
      delivery: typeof order.delivery_method === "string" ? order.delivery_method.trim() : "",
      lines: slip.lines.map((item) => ({
        sku: item.sku + (item.condition === "折价" ? "（折价）" : ""),
        color: item.color,
        size: item.size,
        quantity: item.qty,
        unit_price: warehouse ? null : moneyText(cents(item.price)),
        subtotal: warehouse ? null : moneyText(item.qty * cents(item.price)),
      })),
    };
    const ownSeal =
      slip.ticket_layout.paperLayout === 2 &&
      !warehouse &&
      !draft &&
      /^\d{4}-\d{2}-\d{2}$/.test(slip.date) &&
      typeof slip.ticket_layout.sealText === "string" &&
      slip.ticket_layout.sealText.trim();
    const printedSeal = slip.ticket_layout.noSeal
      ? ""
      : ownSeal
        ? receiptStamp(RECEIPT_SHOP_NAME, slip.date, Array.from(ownSeal).slice(0, 12).join(""), true)
        : stamp;
    const frozen = frozenTicketMarkup(slip.ticket_layout, dataForPrint, {
      warehouse,
      stamp: printedSeal,
      notice: draft ? "未保存 · 仅供预览" : isDemo ? "测试样单 · 不作收款凭证" : "",
    });
    if (frozen) return frozen;
  }
  // 标题、档口信息、明细、合计和章依次纵排，既能手机预览也能输出热敏纸。
  return (
    '<article id="saleReceipt" class="sale-receipt sales-thermal' +
    (draft ? " sales-thermal-draft" : "") +
    '"><div class="sales-thermal-head"><strong>' +
    e(RECEIPT_SHOP_NAME) +
    "</strong><h2>销售单</h2>" +
    (draft
      ? '<small class="sales-thermal-draft-notice">未保存 · 仅供预览</small>'
      : isDemo
        ? "<small>测试样单 · 不作收款凭证</small>"
        : "") +
    (!draft && slip.legacy ? "<small>历史单据 · 未存原单快照</small>" : "") +
    '</div><div class="sales-thermal-meta"><div>销售单号：' +
    e(draft ? "保存后生成" : slip.number) +
    "</div>" +
    contacts +
    "</div>" +
    '<table><colgroup><col class="sku"><col class="color"><col class="size"><col class="qty">' +
    (warehouse ? "" : '<col class="price"><col class="amount">') +
    "</colgroup>" +
    '<thead><tr><th scope="col">型号</th><th scope="col">颜色</th><th scope="col">尺码</th><th scope="col">双数</th>' +
    (warehouse ? "" : '<th scope="col">单价</th><th scope="col">小计</th>') +
    "</tr></thead><tbody>" +
    rows +
    '</tbody></table><div class="sales-thermal-total"><div><b>合计 ' +
    e(quantity) +
    " 双</b>" +
    (warehouse ? "" : "<b>" + e(moneyText(gross)) + " 元</b>") +
    "</div></div>" +
    (warehouse
      ? ""
      : '<div class="sales-thermal-paid"><div><b>' +
        (draft ? "本次填写实收" : "累计实收") +
        "</b><strong>" +
        e(received === null ? (draft ? "0.00 元" : "未登记") : moneyText(received) + " 元") +
        "</strong></div>" +
        (receivedWords ? '<div class="sales-thermal-paid-words">大写：' + e(receivedWords) + "</div>" : "") +
        (draft ? draftBalance : "<small>退款另计</small>") +
        "</div>") +
    delivery +
    (draft ? "" : '<div class="sales-thermal-stamp">' + stamp + "</div>") +
    "</article>"
  );
}

function salesThermalDraftMarkup(data, id) {
  // 读取同一份试算单，并保留确认前需要核对但不属于正式小票的资料。
  const order = get(data, "sales", id);
  // 只有确实填入的正向流水才有收款方式；未收时不猜默认值。
  const payment = pendingSaleCash(data, id).find(
    (row) => row.direction === "收入" && !row.return_id && !row.cancel_refund,
  );
  // 把收货地址、备注和付款方式置于票面之外，确认页仍能核对原表单的关键项。
  const fields = [
    ["收货地址", order.delivery_address],
    ["备注", order.notes],
    ["配货备注（给库房看）", order.picking_note],
    ["收款方式", payment?.method],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => "<div><dt>" + e(key) + "</dt><dd>" + e(value) + "</dd></div>")
    .join("");
  // 同一小票不展示试算章、日期和单号；旁边校对区域也不能打印。
  return (
    salesThermalMarkup(data, order, false, { draft: true }) +
    (fields ? '<dl class="sale-review-fields">' + fields + "</dl>" : "")
  );
}

function showSalesThermalTicket(id) {
  // 即使直接触发按钮事件也要同时过角色和单据校验。
  const order = salesThermalOrder("sale", id);
  // 无效单据不渲染，也不打印上次打开的内容。
  if (!order) return;
  // 与其他原单共用对话框，热敏票仍由最新渲染器产生。
  openOriginalReceiptDialog("sale", id, salesThermalMarkup(d, order, mode === "demo"));
}

function showTestSaleAfterSave(id) {
  // 不允许草稿、无效单或仅内存试用数据进入“已保存”原单。
  if (screen !== "sale" || !salesThermalOrder("sale", id)) return false;
  // 从此单不再有离开草稿提示；保存失败时不会调用这个接管函数。
  draftTouched = false;
  // 确认弹窗已有自己的历史项，用发货基础页替换它，不等待异步 history.back。
  if (navState?.layer === "detail" && history.state?.shoeNav === navSession) {
    navWrite({ ...navSnapshot("", navState.depth), screen: "ship" }, true);
  }
  // 关闭确认弹窗，再切换到底层发货界面；原单会单独建立新弹窗历史项。
  dlg.close();
  const postSale = "ship";
  route(postSale);
  // 浏览器返回或点关闭都只收起原单，底层仍在既有发货一览。
  if (screen === postSale) {
    showBusinessReceipt("sale", id);
    const controls = dlg.querySelector(".receipt-controls");
    if (controls) {
      const indicator = document.createElement("span");
      indicator.className = "shoe-save-indicator";
      indicator.setAttribute("role", "status");
      const mark = document.createElement("span");
      mark.className = "shoe-action-check";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓";
      indicator.append(mark, document.createTextNode(interfaceLanguage.translate("已保存")));
      controls.prepend(indicator);
    }
  }
  return true;
}
