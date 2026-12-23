"use strict";

function confirmWarehouseSent(data, id) {
  return atomic(data, (x) => {
    const sale = get(x, "sales", id);
    check(sale.status === "待发货" && sale.warehouse_notified_at, "订单已发货、取消或未加入队列");
    if (sale.wechat_sent_at) return id;
    const recordedAt = stamp(),
      events = x.notification_outbox.filter((n) => n.sale_id === id && n.event_type === "warehouse_request");
    for (const n of events) {
      if (n.status === "pending") {
        n.status = "sent_manual";
        n.sent_at = recordedAt;
        n.delivery_method = "manual_wechat_confirmation";
      }
    }
    sale.wechat_sent_at = recordedAt;
    return id;
  });
}

function warehousePickingAmountEnabled(data) {
  const shop = data?.shops?.[0]; // 与已存在的店铺设置选取方式一致。
  if (
    !ownerMode() ||
    !shop ||
    (mode !== "demo" && !Object.prototype.hasOwnProperty.call(shop, "warehouse_picking_amounts"))
  )
    return false; // 正式账套默认不向库房显示金额。
  // 库房、未登录和临时预览一律不读金额，正式入口不变。
  if (!Object.prototype.hasOwnProperty.call(shop, "warehouse_picking_amounts")) return true; // 现有店铺未配置时按店主确认的默认值。
  return shop.warehouse_picking_amounts === true; // 显式关闭或异常值保持脱敏。
}

function warehousePickingMoneyRows(data, id, enabled) {
  if (!enabled || !warehousePickingAmountEnabled(data))
    return [
      ["销售金额", "***"],
      ["累计实收", "***"],
      ["大写", "***"],
    ]; // 分享数据本身不含真实金额。
  let total = "待核对",
    actual = "未登记",
    words = "—"; // 缺数据时不把未登记误印为零元。
  try {
    const slip = receiptData(data, "sale", id); // 与销售热敏单使用同一份原单。
    const lines = slip?.lines; // 明细异常时不生成错误的销售合计。
    if (
      lines?.length &&
      lines.every(
        (item) =>
          Number.isSafeInteger(item.qty) &&
          item.qty > 0 &&
          item.price != null &&
          String(item.price).trim() !== "" &&
          Number.isFinite(Number(item.price)),
      )
    ) {
      const gross = lines.reduce((sum, item) => sum + item.qty * cents(item.price), 0); // 先用整数分计算。
      if (Number.isSafeInteger(gross)) total = (gross / 100).toFixed(2) + " 元"; // 合计值精确到分。
    }
    const paid = salesThermalReceived(data, id); // 沿用已入账、未冲销、非退款的累计实收。
    if (Number.isSafeInteger(paid)) {
      actual = (paid / 100).toFixed(2) + " 元"; // 实收与销售合计是独立的数据。
      words = salesThermalMoneyWords(paid) || "—"; // 大写只从实际收款生成。
    } else if (paid !== null) actual = "待核对"; // 异常流水不印凭证金额。
  } catch (err) {
    actual = "待核对";
  } // 历史原单异常仍能输出配货内容。
  return [
    ["销售金额", total],
    ["累计实收", actual],
    ["大写", words],
  ]; // 不输出单价、成本或毛利。
}

function openWarehousePickingAmountSettings(goBack) {
  if (!ownerMode() || saving || !d?.shops?.[0]) return; // 库房即使直接调用也进不了设置。
  dlg.oncancel = (event) => {
    if (event.target !== dlg) return;
    if (typeof goBack === "function") {
      event.preventDefault();
      if (!saving) goBack();
    }
  };
  const shop = d.shops[0],
    baseline = shop.warehouse_picking_amounts; // 检查保存前是否收到新的设置。
  dlg.innerHTML =
    '<div class="ios-management"><div class="ios-settings-head"><h2>微信配货单设置</h2>' +
    (typeof goBack === "function"
      ? '<button id="closePickingSettings" type="button" class="secondary">关闭（返回账票管理）</button>'
      : btn("关闭", "close")) +
    '</div><div class="ios-settings-card"><label class="ios-settings-row">' +
    managementIcon("money") +
    '<span class="ios-settings-label">显示实际金额</span><input type="checkbox" role="switch" class="ios-money-toggle" id="warehousePickingAmountsEnabled"' +
    (warehousePickingAmountEnabled(d) ? " checked" : "") +
    '></label></div><p class="notice">开启后，新生成的微信配货图片和复制文字会显示销售金额、累计实收及大写，收到转发的人都能看到。关闭后，这三项均显示 ***。库房账号的系统权限不变。</p><div class="actions"><button type="button" id="saveWarehousePickingAmounts">保存设置</button></div><p id="warehousePickingAmountsStatus" role="status" hidden></p></div>'; // 把信息披露范围在保存前说清。
  const close = dlg.querySelector("#closePickingSettings");
  if (close)
    close.onclick = () => {
      if (!saving) goBack();
    };
  const toggle = dlg.querySelector("#warehousePickingAmountsEnabled"),
    save = dlg.querySelector("#saveWarehousePickingAmounts"),
    status = dlg.querySelector("#warehousePickingAmountsStatus"); // 保存时只读取此弹窗的显式值。
  /** @param {string} message 设置保存进度；@returns {void} 仅更新当前窗。 */
  const report = (message) => {
    if (status.isConnected) {
      status.hidden = false;
      status.textContent = message;
    }
  }; // 已关闭时不重开弹窗。
  save.onclick = async () => {
    if (!ownerMode() || saving || save.disabled) return; // 与现有测试店主设置权限及双击保护一致。
    const next = toggle.checked; // 用布尔值保存，显式关闭不会恢复默认开。
    save.disabled = toggle.disabled = true; // 直到云端确认，不给重复提交。
    try {
      const ok = await act(
        () =>
          atomic(d, (data) => {
            const current = data.shops[0]; // 只改当前店铺一项配置，不改订单与库房角色数据。
            check(
              current?.id === shop.id && current.warehouse_picking_amounts === baseline,
              "配货单设置已被更新，请重新打开。",
            ); // 避免覆盖其他设备的更新。
            current.warehouse_picking_amounts = next; // 使用现有账套保存；不加表列。
          }),
        report,
        () => {},
        false,
      );
      if (ok && save.isConnected) {
        save.onclick = null; // 此窗持有旧设置，成功后重开以取得新版本。
        report(next ? "已开启。新生成的配货单会显示金额。" : "已关闭。新生成的配货单金额显示 ***。");
      }
    } finally {
      if (save.isConnected && save.onclick) {
        save.disabled = toggle.disabled = false;
      }
    } // 失败可保留当前值并重试。
  };
  if (!dlg.open) dlg.showModal(); // 从管理弹窗内打开时不重复调用 showModal。
  dlg.scrollTop = 0; // 从隐私提示处开始。
}

function warehousePickingPaperData(data, id) {
  const sale = get(data, "sales", id),
    customer = get(data, "customers", sale.customer_id); // 用订单实际收货资料及客户名称。
  const supplierForLot = lotSupplierLookup(data),
    suppliers = new Map(data.suppliers.map((s) => [s.id, s.name])); // 供货来源与原配货单保持一致。
  const groups = new Map(); // 同一规格但不同货品状态或供货来源不混发。
  for (const line of data.sale_lines) {
    if (line.sale_id !== id) continue; // 不把其他订单明细带到这张单。
    const supplier = supplierForLot(line.lot_id),
      key = JSON.stringify([line.variant_id, line.condition, supplier, supplier ? "" : line.lot_id]); // 供应商未知时保留批次边界。
    if (!groups.has(key)) {
      const variant = get(data, "variants", line.variant_id),
        product = get(data, "products", variant.product_id); // 型号、颜色、尺码独立取值。
      groups.set(key, {
        model: product.sku,
        name: product.name,
        color: variant.color,
        size: variant.size,
        condition: line.condition,
        supplier: suppliers.get(supplier),
        qty: 0,
      }); // 不向分享层传入金额、用户或账套凭证。
    }
    groups.get(key).qty += line.qty; // 同组汇总双数。
  }
  const items = [...groups.values()]; // 保持销售明细原有排列顺序。
  const date = sale.created_at ? fdate(sale.created_at) : "",
    number = orderNumber(sale); // 出库尚未发生，章内日期使用单据原开单日期。
  const time = date
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date(sale.created_at))
    : ""; // 与开单日期使用同一业务时区。
  const fields = [
    ["单号", number],
    ["开单时间", time || "未记录"],
    ["开单日期", date || "未记录"],
    ["状态", "待发货（非出库凭证）"],
    ["客户", customer.name],
    ["收货人", sale.recipient || customer.name],
    ["电话", sale.phone || "未填写"],
    ["地址", sale.delivery_address || "未填写"],
    ...(sale.picking_note ? [["配货备注", sale.picking_note]] : []),
  ]; // 收货电话保留卖家分享所需的既有信息。
  const amountsVisible = warehousePickingAmountEnabled(data); // 复制和图片共享同一份受控数据。
  const moneyRows = warehousePickingMoneyRows(data, id, amountsVisible); // 未获准时只生成星号。
  return {
    number,
    date,
    fields,
    items,
    amountsVisible,
    moneyRows,
    total: items.reduce((sum, item) => sum + item.qty, 0),
  }; // 页脚显示整单合计而不是页内数量。
}

function warehousePickingPaperText(paper) {
  const header = paper.fields.map(([label, value]) => label + "：" + value); // 与图片使用同一组业务字段。
  const rows = paper.items.map((item) =>
    [item.model, item.color, item.size + "码", item.qty + "双", item.condition, item.supplier]
      .filter(Boolean)
      .join(" / "),
  ); // 用分隔符，不依赖微信等宽字体。
  const moneyRows = paper.moneyRows.map(([label, value]) => label + "：" + value); // 复制的数据在构建 DTO 时已脱敏或授权。
  return ["【仓库配货单】", ...header, ...rows, "合计：" + paper.total + " 双", ...moneyRows].join("\n"); // 明确剪贴板是纯文字。
}

function warehousePickingWrap(g, value, width) {
  const lines = []; // 单元格值不通过截断解决窄纸问题。
  let row = ""; // 当前测量行。
  for (const ch of Array.from(String(value ?? "—"))) {
    if (row && g.measureText(row + ch).width > width) {
      lines.push(row); // 满行后开启下一行。
      row = ""; // 新行从当前字符起。
    }
    row += ch; // 不拆 UTF-16 代理对。
  }
  lines.push(row); // 允许缺省字段占一行。
  return lines;
}

async function renderWarehousePickingPaper(paper) {
  const canvasWidth = 720,
    left = 40,
    right = 680,
    lineHeight = 34,
    bodyFont = "25px " + WAREHOUSE_PICKING_FONT; // 按窄幅票据约束列宽。
  const measure = document.createElement("canvas").getContext("2d"); // 同一套字体测量行高。
  if (!measure) throw Error("无法生成配货单图片。"); // 保留复制文字入口。
  measure.font = bodyFont; // 按实际绘制字号换行。
  const fieldMap = new Map(paper.fields); // 纯文字与 JPEG 仍共享同一份数据。
  const fieldWidth = right - left,
    fieldGap = 16,
    rightColumnWidth = 300,
    leftColumnWidth = fieldWidth - rightColumnWidth - fieldGap; // 元信息分成两个独立栏。
  const fieldX = [left, left + leftColumnWidth + fieldGap]; // 地址可使用整张票据宽度。
  const fieldRows = [
    ["单号", "状态"],
    ["客户", "开单日期"],
    ["电话", "开单时间"],
  ]; // 参考纸质票据并排显示客户和日期、电话和时间。
  if (fieldMap.get("收货人") !== fieldMap.get("客户")) fieldRows.push(["收货人"]); // 与客户同名时不重复印。
  if (fieldMap.has("配货备注")) fieldRows.push(["配货备注"]);
  fieldRows.push(["地址"]); // 长地址单独成组并完整显示。
  const fieldHeight = 31; // 头部信息比商品明细略紧凑。
  const fields = fieldRows.map((keys) =>
    keys.map((key, index) => {
      const width = keys.length === 1 ? fieldWidth : index === 0 ? leftColumnWidth : rightColumnWidth; // 两列分别测宽，长文本不会挤进相邻列。
      const value = fieldMap.get(key) ?? "—"; // 历史缺值不回填当日信息。
      return warehousePickingWrap(measure, key === "状态" ? value : key + "：" + value, width); // 状态无需重复印标签。
    }),
  );
  const fieldsHeight = fields.reduce(
    (height, row) => height + Math.max(...row.map((cell) => cell.length)) * fieldHeight,
    0,
  ); // 根据每组最高列算高度。
  const widths = [231, 128, 116, 149],
    columns = [left + 2, left + 233, left + 361, right - 4]; // 型号、颜色、尺码、数量清晰分列。
  const items = paper.items.map((item) => {
    const cells = [item.model, item.color, item.size, item.qty].map((value, index) =>
      warehousePickingWrap(measure, value, widths[index] - 10),
    ); // 数据按各列宽折行。
    const extra = [item.name, item.condition, item.supplier].filter(Boolean).join(" · "); // 保留仓库核货需要的货品和来源。
    const sub = extra ? warehousePickingWrap(measure, extra, right - left - 12) : []; // 辅助信息放在所属行下方，不跟型号、颜色混写。
    const primaryLines = Math.max(...cells.map((cell) => cell.length)); // 行高由折行最多的主列决定。
    return { cells, sub, primaryLines, height: primaryLines * lineHeight + sub.length * lineHeight + 17 }; // 页内始终保持整行。
  });
  const chunks = [[]]; // 多页都保留单号、状态与四列标题。
  let used = 0; // 跟踪当前页明细高度。
  for (const row of items) {
    if (used && used + row.height > 1120) {
      chunks.push([]); // 约束单页高度便于手机分享与保存。
      used = 0; // 从新页重新累计。
    }
    chunks[chunks.length - 1].push(row); // 一组配货明细不拆成两页。
    used += row.height; // 按实际绘制行高计算。
  }
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paper.date ?? ""); // 历史缺开单日期不能冒用今日日期。
  const stamp = validDate
    ? await new Promise((resolve, reject) => {
        const img = new Image(); // 使用现有系统原单章，不另造图样。
        img.onload = () => resolve(img); // 完成后才允许图片分享。
        img.onerror = () => reject(Error("配货章无法加载。")); // 不悄悄分享一张没盖章的图片。
        img.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(receiptStamp(RECEIPT_SHOP_NAME, paper.date, WAREHOUSE_PICKING_STAMP)); // 含日期、星、店名和现有分隔线。
      })
    : null; // 无原日期时在落款处明确未盖章。
  const settlement = paper.moneyRows.flatMap(([label, value]) =>
    warehousePickingWrap(measure, label + "：" + value, right - left - 170),
  ); // 不借用章位，超长大写金额单独折行。
  const safeNumber =
    String(paper.number ?? "")
      .replace(/[^A-Za-z0-9-]/g, "")
      .slice(0, 40) || "order"; // 文件名不包含地址、电话或自由文本。
  return chunks.map((page, index) => {
    const last = index === chunks.length - 1,
      stampSize = 142,
      fieldsTop = 104,
      footerHeight = last
        ? Math.max(stamp ? stampSize + 26 : 0, 41 + lineHeight * (settlement.length + 1 + (stamp ? 0 : 1))) +
          (chunks.length > 1 ? 23 : 0)
        : 66; // 章放末页页脚，不覆盖总数和明细。
    const canvas = document.createElement("canvas"); // 每页独立生成 JPEG。
    canvas.width = canvasWidth; // 微信展示与下载使用相同宽度。
    canvas.height = fieldsTop + fieldsHeight + 55 + page.reduce((sum, row) => sum + row.height, 0) + footerHeight; // 不强设最小高度，合计与章贴着明细。
    const g = canvas.getContext("2d"); // 由同一个画布产生预览与分享源。
    if (!g) throw Error("无法生成配货单图片。"); // 空画布不对外分享。
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height); // 热敏票据的干净白底。
    g.fillStyle = "#242424";
    g.textBaseline = "top";
    g.textAlign = "center"; // 同一页抬头居中。
    g.font = "bold 34px " + WAREHOUSE_PICKING_FONT;
    g.fillText(RECEIPT_SHOP_NAME, canvas.width / 2, 18); // 真实店铺名称而非照片中的商户。
    g.font = "bold 37px " + WAREHOUSE_PICKING_FONT;
    g.fillText("仓库配货单", canvas.width / 2, 58); // 配货用途明确，不冒充销售小票。
    g.font = bodyFont;
    g.textAlign = "left"; // 顶部基本信息和正文统一字号。
    let y = fieldsTop; // 先排列单号、客户与物流字段。
    for (const row of fields) {
      row.forEach((cell, column) =>
        cell.forEach((text, line) => g.fillText(text, fieldX[column], y + line * fieldHeight)),
      ); // 对齐同组字段的首行。
      y += Math.max(...row.map((cell) => cell.length)) * fieldHeight; // 两列均写完后再开始下一组。
    }
    const rule = (top) => {
      g.strokeStyle = "#555";
      g.lineWidth = 1;
      g.setLineDash([6, 4]); // 轻量虚线区分票据信息和商品。
      g.beginPath();
      g.moveTo(left, top);
      g.lineTo(right, top);
      g.stroke();
      g.setLineDash([]); // 不给外框加粗。
    };
    rule(y + 1);
    y += 13; // 浅线下显示对齐表头。
    g.font = "bold " + bodyFont; // 表头与明细略作层次区分。
    ["型号", "颜色", "尺码", "双数"].forEach((value, column) => {
      g.textAlign = column === 3 ? "right" : "left"; // 数字右对齐，便于扫看。
      g.fillText(value, columns[column], y); // 表头与相同下方列对齐。
    });
    y += 42;
    g.font = bodyFont; // 预留表头与首行之间的阅读间距。
    for (const row of page) {
      row.cells.forEach((cell, column) => {
        g.textAlign = column === 3 ? "right" : "left"; // 数量与表头同一个右边界。
        cell.forEach((part, line) => g.fillText(part, columns[column], y + line * lineHeight)); // 长字段也留在自己的列内。
      });
      g.textAlign = "left";
      g.fillStyle = "#555"; // 货品来源附属信息降低视觉重量。
      row.sub.forEach((part, line) => g.fillText(part, left + 2, y + (row.primaryLines + line) * lineHeight)); // 与上一主行归为同一商品。
      g.fillStyle = "#242424";
      y += row.height; // 不让下一行覆盖上一行的补充信息。
    }
    rule(y);
    y += 15; // 数量合计与明细分隔。
    g.textAlign = "left"; // 总数放左下，章放右下。
    g.font = "bold 30px " + WAREHOUSE_PICKING_FONT;
    g.fillText(last ? "合计：" + paper.total + " 双" : "未完 · 见下页", left, y); // 仅末页给整单总数。
    if (last) {
      g.font = bodyFont; // 金额独立分区，无论开关状态都保留相同标签。
      settlement.forEach((part, index) => g.fillText(part, left, y + lineHeight * (index + 1))); // 在图像像素层只输出受控金额 DTO。
    }
    if (last && stamp) g.drawImage(stamp, right - stampSize, y, stampSize, stampSize); // 合计同区右侧放原章，留开文字且不加空白带。
    if (last && !stamp) g.fillText("缺开单日期，未盖章", left, y + lineHeight * (settlement.length + 1)); // 旧单缺日期不给虚假日期的章。
    if (chunks.length > 1) {
      g.font = bodyFont;
      const x = last ? right - 75 : left;
      g.fillText(index + 1 + " / " + chunks.length, x, canvas.height - 29); // 群里收到多张图也能按页码核对。
    }
    const data = canvas.toDataURL("image/jpeg", 0.94); // 缩放后保留文字的清晰度。
    if (!data.startsWith("data:image/jpeg;base64,")) throw Error("无法生成配货单图片。"); // 避免发送空白图。
    return { data, name: "picking-" + safeNumber + (chunks.length > 1 ? "-" + (index + 1) : "") + ".jpg" }; // 文件名与旧入口兼容。
  });
}

function savePickingNotice(data, id, confirmedWechat) {
  return atomic(data, (draft) => {
    const order = get(draft, "sales", id); // 以保存时的订单状态判断。
    check(order.status === "待发货" && order.delivery_address?.trim(), "订单已发货、取消或缺少收货地址"); // 不替作废或无地址订单入队。
    if (!order.warehouse_notified_at) notifyWarehouse(draft, id); // 已入队时避免重复创建通知。
    if (confirmedWechat) confirmWarehouseSent(draft, id); // 只有人工确认才写微信已发送。
    return id; // 两个标记在同一次账套保存中更新。
  });
}

function warehouseReminder(id) {
  const order = get(d, "sales", id); // 显示当前订单的配货单。
  if (order.status !== "待发货" || !order.delivery_address) return; // 保持原有权限和地址约束。
  const testFlow = typeof warehousePickingPaperData === "function"; // 正式入口保持原有布局与流程。
  let ticket = null,
    text = "",
    copyAvailable = true; // 即使票据不可用，也保留明确的系统通知操作。
  if (testFlow) {
    try {
      ticket = warehousePickingPaperData(d, id);
      text = warehousePickingPaperText(ticket);
    } catch (err) {
      ticket = null;
      copyAvailable = false;
    } // 生成数据失败时不回退到另一种未经金额设置处理的票据。
  } else {
    text = shipmentText(d, id);
  } // 正式入口继续用原有文本。
  let images = [],
    files = [],
    preparingTicket = !!ticket; // 图片失败时继续保留纯文字复制。
  const tr = (key) => interfaceLanguage.translate(key); // 保持界面语言入口一致。
  const confirmed = !!(order.warehouse_notified_at && order.wechat_sent_at); // 只有库房已入队且登记了微信，才能显示已完成。
  const state =
    confirmed && testFlow
      ? "已通知库房 · 已登记微信群发送"
      : order.wechat_sent_at
        ? "已确认发到微信群"
        : order.warehouse_notified_at
          ? "已加入库房队列，未确认发微信"
          : "请选择通知方式"; // 重新打开时使用账套实际状态。
  const confirmationLabel = testFlow ? "确认已分享并通知库房" : "我已发送到微信群"; // 说明点击后会做什么。
  const confirmMarkup = testFlow
    ? '<div id="pickingWeChatConfirm"' +
      (confirmed ? " hidden" : "") +
      '><p class="meta">确认配货单已在微信群发出后，再点下方按钮。重新打开这里也能确认。</p><button type="button" id="pickingSent" style="width:100%">' +
      e(tr(confirmationLabel)) +
      "</button></div>"
    : '<div id="pickingWeChatConfirm" hidden><button type="button" id="pickingSent">我已发送到微信群</button></div>'; // 测试入口在票据预览上方操作，关闭再开也不丢。
  const moneyHint = ticket
    ? '<p class="notice" id="pickingMoneyState">' +
      e(
        tr(
          ticket.amountsVisible
            ? "本次分享图片和复制文字将包含销售金额和累计实收。"
            : "本次分享图片和复制文字的金额显示为 ***。",
        ),
      ) +
      "</p>"
    : ""; // 外发前让操作者确认本次图文的披露范围。
  dlg.innerHTML =
    '<div class="row"><h2>通知库房</h2>' +
    btn("关闭", "close") +
    '</div><div class="notice" id="pickingSentState">' +
    e(tr(state)) +
    "</div>" +
    moneyHint +
    '<div class="actions picking-primary"><button type="button" id="pickingShareImage">分享到微信群</button><button type="button" class="secondary" id="pickingCopy">复制到剪贴板</button><button type="button" class="secondary" id="pickingDirect">仅通知库房</button></div><p class="meta">仅通知库房：加入系统待发货队列，不发微信。</p><p id="pickingSentFeedback" role="status" aria-live="polite" class="notice" hidden></p>' +
    (testFlow ? confirmMarkup : "") +
    '<div id="pickingImages"></div><details class="purchase-detail-more"><summary>配货单文字</summary><textarea class="picking-preview" id="pickingPreview" readonly rows="9" spellcheck="false"></textarea></details>' +
    (testFlow ? "" : confirmMarkup); // 测试入口把确认按钮放到预览前；正式入口仍由原操作显示。
  const preview = dlg.querySelector("#pickingPreview"),
    copy = dlg.querySelector("#pickingCopy"),
    share = dlg.querySelector("#pickingShareImage"),
    direct = dlg.querySelector("#pickingDirect"); // 保留原有分享、复制和系统通知入口。
  const status = dlg.querySelector("#pickingSentFeedback"),
    host = dlg.querySelector("#pickingImages"),
    confirmRow = dlg.querySelector("#pickingWeChatConfirm"),
    sentButton = dlg.querySelector("#pickingSent"),
    close = dlg.querySelector('[data-action="close"]'); // 确认操作与系统直接入队分别处理。
  preview.value = text; // 保留无法调用剪贴板时手动复制的途径。
  const report = (message) => {
    if (status.isConnected) {
      status.hidden = false;
      status.textContent = tr(message);
    }
  }; // 记录完成前不显示成功。
  if (!copyAvailable) {
    copy.disabled = share.disabled = true;
    report("暂时无法生成配货单，仍可仅通知库房。");
  } // 禁止分享或复制空白数据，不锁住正式通知动作。
  /** 以同一组 JPEG 生成预览与文件。@param {object[]} pages 已生成的图片。@returns {void} 只更新当前对话框。 */
  const loadPages = (pages) => {
    if (!host.isConnected) return; // 开着另一张单时不再写入之前的框。
    images = pages; // 预览使用完整的 JPEG。
    files = images.map(pickingImageFile); // 系统分享使用同样的 JPEG。
    if (files.some((file) => !file)) files = []; // 不分享缺页或转换失败的文件。
    images.forEach((item, n) => {
      const img = document.createElement("img"); // 微信不支持分享时可长按这个预览保存。
      img.className = "picking-image";
      img.alt = "配货单 " + (n + 1) + " / " + images.length;
      img.src = item.data; // 每页沿用源 JPEG。
      if (ticket) {
        img.classList.add("warehouse-ticket-paper");
        host.append(img);
      } // 窄票据显示本体，不复用采购卡片边框。
      else {
        const card = document.createElement("section");
        card.className = "picking-image-card";
        card.append(img);
        host.append(card);
      } // 正式入口保持原样。
    });
  };
  if (ticket) {
    renderWarehousePickingPaper(ticket)
      .then(loadPages)
      .catch(() => report("无法生成配货图片，可复制配货单文字。"))
      .finally(() => {
        preparingTicket = false;
      }); // 章加载完成后才提供可分享图。
  } else if (!testFlow) {
    try {
      loadPages(renderPickingImages(text, orderNumber(order)));
    } catch (err) {} // 原有正式入口仍支持无图片时复制。
  }
  copy.onclick = async () => {
    if (copy.disabled) return; // 防双点引起重复提示。
    copy.disabled = true;
    confirmRow.hidden = testFlow ? confirmed : !!order.wechat_sent_at; // 复制只为手动发微信，不改通知状态。
    const copySuccess =
      testFlow && !confirmed
        ? "配货单已复制。请到微信群粘贴发送，返回后点「确认已分享并通知库房」。"
        : "配货单已复制。需要发微信时，可到群里粘贴。"; // 手动复制时也明确下一步。
    try {
      if (typeof navigator.clipboard?.writeText === "function") {
        try {
          await navigator.clipboard.writeText(text);
          report(copySuccess);
          return;
        } catch (err) {}
      }
      preview.closest("details").open = true;
      preview.focus();
      preview.select(); // 旧浏览器中选中文字备用。
      let copied = false;
      try {
        copied = typeof document.execCommand === "function" && document.execCommand("copy");
      } catch (err) {}
      report(copied ? copySuccess : "已选中配货单文字，请使用手机菜单复制。");
    } finally {
      if (copy.isConnected) copy.disabled = false;
    } // 复制不入队、不写微信发送标记。
  };
  share.onclick = async () => {
    if (share.disabled) return; // 同时只打开一次系统分享。
    if (preparingTicket) {
      report("正在生成带章配货单，请稍候。");
      return;
    } // 不排队替用户打开分享，留住手机手势上下文。
    let canShare = false;
    try {
      canShare =
        files.length > 0 &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files });
    } catch (err) {}
    if (!canShare) {
      confirmRow.hidden = testFlow ? confirmed : !!order.wechat_sent_at; // 手动从相册发送后也能确认。
      report(
        images.length
          ? "当前浏览器不能直接分享这些图片。可长按图片保存，或复制配货单到群里发送。"
          : "暂时无法生成图片，请复制配货单到群里发送。",
      );
      return; // 不因为浏览器不支持而自动改发文字或记录已发送。
    }
    share.disabled = true; // 从用户点击直接唤起分享菜单，不自动指定微信群。
    try {
      await navigator.share({ files }); // 若手机版支持，多张图从同一个按钮分享。
      confirmRow.hidden = testFlow ? confirmed : !!order.wechat_sent_at; // 返回手机分享菜单本身不是微信送达凭据。
      report(
        testFlow && confirmed
          ? "系统已通知库房，本次分享无需再次通知。"
          : "请在微信群确认已发出，再点「" + confirmationLabel + "」。",
      ); // 只提示，绝不自动入队。
      if (testFlow && !confirmed && sentButton.isConnected && dlg.open) {
        dlg.scrollTop = 0;
        sentButton.focus({ preventScroll: true }); // 回到主要操作区，按钮不会被长预览挤到最下方。
      }
    } catch (err) {
      report(
        err?.name === "AbortError" ? "未完成分享，可重试或仅通知库房。" : "没有完成分享。可长按保存图片或复制配货单。",
      );
    } finally {
      if (share.isConnected) share.disabled = false;
    }
  };
  /**
   * 保存选择并收起对话框。
   * @param {boolean} withWechat - 是否已经由用户确认微信已发送。
   * @returns {Promise<void>} 失败时保留对话框。
   */
  async function submit(withWechat) {
    if (direct.disabled || !dlg.open) return; // 避免同时提交系统通知和微信确认。
    direct.disabled = sentButton.disabled = share.disabled = copy.disabled = true;
    if (close) close.disabled = true;
    report("正在保存…");
    try {
      if (syncPending)
        try {
          await syncPending;
        } catch (err) {}
      if (!direct.isConnected || !dlg.open) return; // 等待期间关闭的页面不再保存。
      const current = get(d, "sales", id); // 重新读取同步之后的状态。
      check(current.status === "待发货" && current.delivery_address?.trim(), "订单已发货、取消或缺少收货地址"); // 已入队订单也需重新校验。
      const already = !!current.warehouse_notified_at && (!withWechat || !!current.wechat_sent_at);
      const saved =
        already ||
        (await act(
          () => savePickingNotice(d, id, withWechat),
          report,
          () => {},
          true,
        )) === true;
      if (!saved) {
        if (status.textContent === tr("正在保存…")) report("保存未确认，请稍后重试。");
        return;
      }
      if (dlg.open) dlg.close(); // “仅通知库房”不再要求经过分享确认。
      const cloud = document.getElementById("cloudStatus");
      if (cloud) cloud.textContent = tr(withWechat ? "已通知库房并登记微信发送" : "已加入库房待发货队列"); // 正确区分两条成功路径。
    } catch (err) {
      report(err?.message || "保存未确认，请稍后重试。");
    } finally {
      if (direct.isConnected) {
        direct.disabled = sentButton.disabled = false; // 失败时先恢复通知操作。
        share.disabled = copy.disabled = !copyAvailable; // 不启用缺票据的分享和复制。
      }
      if (close?.isConnected) close.disabled = false;
    }
  }
  direct.onclick = () => submit(false); // 只走系统待发货队列。
  sentButton.onclick = () => submit(true); // 从人工确认入口才记录微信已发送。
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0; // 进入此页本身没有副作用。
}
