"use strict";

// 客户商城（店主这边）：接客户订单、选哪些鞋对外展示。目前只接测试区。
function mallCall(name, body = {}) {
  return V3Demo.rpc("inventory_v3_mall_admin_" + name, body);
}

function mallLink() {
  return new URL("./shop.html", location.href.split(/[?#]/)[0]).href;
}

function mallPending() {
  return mallDesk.orders.filter((o) => o.status === "pending" || o.status === "accepting").length;
}

function mallTile() {
  // 关了以后，还没处理的客户订单仍要看得到
  return mode !== "demo" || !mallDesk.loaded || !(mallOpen(d) || mallPending())
    ? ""
    : '<button type="button" class="tile home-stat mall-home" data-action="mall"><span>客户商城</span><strong>待接单 ' +
        mallPending() +
        ' 单<i aria-hidden="true">›</i></strong></button>';
}

async function mallRead() {
  const row = await mallCall("read");
  if (mode !== "demo") return;
  const next = JSON.stringify(row),
    changed = next !== mallDesk.seen;
  Object.assign(mallDesk, {
    loaded: true,
    error: "",
    seen: next,
    readAt: Date.now(),
    items: row.items,
    orders: row.orders,
    revision: row.revision,
  });
  if (changed && !saving && !isEditing() && ["home", "mall"].includes(screen)) refreshView();
}

// 账本有变动就把可订双数和发货进度发上去；做到一半的接单在这里补完
async function mallSettle(force = false) {
  const revision = V3Demo.revision();
  if (!revision || !mallDesk.loaded) return false;
  if (!mallDesk.items.length && !mallDesk.orders.length) return true;
  const open = mallOpen(d);
  if (force || mallDesk.revision !== revision || mallDesk.sentOpen !== open) {
    const result = await mallCall("publish", {
      p_revision: revision,
      p_stock: open ? mallStockRows(d, mallDesk.items) : [], // 关了就没有可订双数，客户下不了新单
      p_progress: mallProgress(d, mallDesk.orders),
    });
    if (result.status !== "saved") return false;
    mallDesk.revision = revision;
    mallDesk.sentOpen = open;
  }
  let finished = false;
  for (const order of mallDesk.orders.filter((o) => o.status === "accepting")) {
    const made = mallSaleOf(d, order.id);
    if (!made) continue;
    const result = await mallCall("finish", { p_order: order.id, p_sale_id: made.id, p_sale_no: orderNumber(made) });
    if (result.status !== "accepted") return false;
    finished = true;
  }
  if (finished) {
    await mallRead();
    return mallSettle(true); // 把刚接的单的进度也发给客户
  }
  return true;
}

async function mallTick() {
  if (mode !== "demo" || document.hidden || saving || syncing || mallDesk.busy || !d) return;
  const watching = ["home", "mall"].includes(screen),
    due = !mallDesk.loaded || (watching && Date.now() - mallDesk.readAt > 15e3),
    changed =
      mallDesk.loaded &&
      V3Demo.revision() &&
      (V3Demo.revision() !== mallDesk.revision || mallDesk.sentOpen !== mallOpen(d));
  if (!due && !changed) return;
  mallDesk.busy = true;
  try {
    if (due || changed) await mallRead();
    await mallSettle();
  } catch (err) {
    mallDesk.error = err.message;
    mallDesk.readAt = Date.now();
  } finally {
    mallDesk.busy = false;
  }
}

// 用户点了按钮：等后台那一次结束再做
async function mallExclusive(work) {
  for (let i = 0; mallDesk.busy && i < 100; i++) await new Promise((ok) => setTimeout(ok, 100));
  mallDesk.busy = true;
  try {
    return await work();
  } finally {
    mallDesk.busy = false;
  }
}

function mallOrderState(order) {
  if (order.status === "accepted") return mallSaleOf(d, order.id)?.status || "已接单";
  return {
    pending: "待接单",
    accepting: "接单未完成",
    rejected: "未接单",
    cancelled: "客户已取消",
    expired: "超时已释放",
  }[order.status];
}

function mallOrderLines(order) {
  return (
    '<ul class="mall-lines">' +
    order.lines
      .map(
        (l) =>
          "<li><span>" +
          e([l.brand, l.sku, l.color].filter(Boolean).join(" · ")) +
          "</span><span>" +
          e(l.size) +
          " 码 × " +
          l.qty +
          " 双</span><b>¥" +
          statementMoney(l.price_fen * l.qty) +
          "</b></li>",
      )
      .join("") +
    "</ul>"
  );
}

function mallOrderCard(order) {
  const open = order.status === "pending" || order.status === "accepting",
    made = mallSaleOf(d, order.id),
    pairs = order.lines.reduce((n, l) => n + l.qty, 0),
    hours = Math.max(0, Math.ceil((new Date(order.expires_at) - Date.now()) / 36e5));
  return (
    '<article class="record mall-order"><div class="row"><h3>' +
    e(order.customer) +
    '</h3><span class="status' +
    (open ? " pending" : "") +
    '">' +
    mallOrderState(order) +
    '</span></div><p class="meta">' +
    e(order.no) +
    " · " +
    e(dt(order.created_at).slice(5, 16)) +
    (order.status === "pending" ? " · 库存保留还剩约 " + hours + " 小时" : "") +
    "</p>" +
    mallOrderLines(order) +
    '<p class="mall-total">共 ' +
    pairs +
    " 双，合计 <b>¥" +
    statementMoney(order.total_fen) +
    '</b></p><p class="meta">收货：' +
    e([order.recipient, order.phone, order.address].join("，")) +
    "</p>" +
    (order.note ? '<p class="meta">客户备注：' + e(order.note) + "</p>" : "") +
    (order.reason ? '<p class="meta">未接单原因：' + e(order.reason) + "</p>" : "") +
    '<div class="actions">' +
    (open ? btn("", "接单", "mall-accept:" + order.id, "") + (made ? "" : btn("", "不接单", "mall-reject:" + order.id)) : "") +
    (made ? btn("", "查看销售单", "detail:sale:" + made.id) : "") +
    "</div></article>"
  );
}

function mallItemRow(color, item) {
  const state = !item ? "未展示" : !item.listed ? "已下架" : item.orderable ? "展示中" : "展示中 · 暂停订货";
  return (
    '<button type="button" class="mall-item-row" data-action="mall-item:' +
    e(encodeURIComponent(color.key)) +
    '"><span><b>' +
    e([color.brand, color.sku, color.color].filter(Boolean).join(" · ")) +
    "</b><small>可用 " +
    color.qty +
    " 双" +
    (item ? " · 售价 ¥" + statementMoney(item.price_fen) + (item.photo_version ? "" : " · 没有照片") : "") +
    '</small></span><span class="status' +
    (item?.listed ? "" : " mall-off") +
    '">' +
    state +
    "</span></button>"
  );
}

function mallPage() {
  if (mode !== "demo" || !mallDesk.loaded) {
    root.innerHTML =
      head("客户商城") +
      '<p class="notice" role="status">' +
      e(
        mode !== "demo"
          ? "客户商城正在测试区试用，正式账套还没有开放。请退出后点「免登录体验」试用。"
          : mallDesk.error || "正在读取客户商城…",
      ) +
      "</p>";
    void mallTick();
    return;
  }
  if (!mallOpen(d) && !mallPending()) {
    root.innerHTML =
      head("客户商城") + '<p class="notice" role="status">客户商城已关闭。要用时，请在「管理」里打开。</p>';
    return;
  }
  const items = new Map(mallDesk.items.map((i) => [i.product_id + "\n" + i.color, i])),
    waiting = mallPending(),
    listed = mallDesk.items.filter((i) => i.listed).length,
    tab = mallDesk.tab;
  let body;
  if (tab === "orders") {
    const rank = (o) => (o.status === "pending" || o.status === "accepting" ? 0 : 1),
      orders = [...mallDesk.orders].sort((a, b) => rank(a) - rank(b));
    body = orders.length
      ? orders.map(mallOrderCard).join("")
      : '<div class="empty">还没有客户订单。把客户链接发给客户就能下单。</div>';
  } else {
    const colors = mallColors(d)
      .filter((c) => items.has(c.key) || c.qty > 0)
      .sort(
        (a, b) =>
          Number(!!items.get(b.key)?.listed) - Number(!!items.get(a.key)?.listed) ||
          a.sku.localeCompare(b.sku, "zh-CN"),
      );
    body =
      '<label class="mall-search">查找型号、品牌或颜色<input type="search" id="mallSearch" autocomplete="off"></label><p class="meta">点一款鞋，设定售价、照片和是否展示。没有选中的鞋，客户看不到。</p><div class="mall-items">' +
      (colors.map((c) => mallItemRow(c, items.get(c.key))).join("") || '<div class="empty">没有找到有库存的鞋</div>') +
      "</div>";
  }
  root.innerHTML =
    head("客户商城") +
    '<div class="mall-share"><p class="notice">测试区：所有人都能看到这里的订单，请勿填写真实姓名、电话和地址。订单 7 天后自动删除。</p><div class="actions">' +
    btn("", "复制客户链接", "mall-copy", "") +
    '<a class="mall-open" href="' +
    e(mallLink()) +
    '" target="_blank" rel="noopener">打开客户页面</a></div></div><div class="mall-tabs" role="group" aria-label="客户商城">' +
    [
      ["orders", "客户订单（待接单 " + waiting + "）"],
      ["items", "展示商品（" + listed + "）"],
    ]
      .map(
        ([key, name]) =>
          '<button type="button" data-action="mall-tab:' +
          key +
          '" aria-pressed="' +
          String(tab === key) +
          '" class="' +
          (tab === key ? "" : "secondary") +
          '">' +
          name +
          "</button>",
      )
      .join("") +
    "</div>" +
    (mallDesk.error ? '<p class="notice" role="status">' + e(mallDesk.error) + "</p>" : "") +
    body;
  const search = document.getElementById("mallSearch");
  if (search)
    search.oninput = () => {
      const wanted = search.value.trim().toLowerCase();
      for (const row of root.querySelectorAll(".mall-item-row"))
        row.hidden = !row.querySelector("b").textContent.toLowerCase().includes(wanted);
    };
}

async function mallCopy(button) {
  const link = mallLink();
  try {
    await navigator.clipboard.writeText(link);
    button.textContent = interfaceLanguage.translate("已复制，可发给客户");
  } catch (err) {
    window.prompt(interfaceLanguage.translate("请长按复制客户链接"), link);
  }
}

function mallDialog(title, body, submit) {
  dlg.innerHTML =
    '<form class="mall-form" novalidate><div class="row"><h2 tabindex="-1" autofocus>' +
    title +
    "</h2>" +
    btn("", "关闭", "close") +
    "</div>" +
    body +
    '<p class="notice" role="status" hidden></p><div class="actions"><button type="submit">' +
    submit +
    "</button></div></form>";
  const form = dlg.querySelector("form"),
    status = form.querySelector("[role=status]"),
    go = form.querySelector("[type=submit]");
  dlg.open || dlg.showModal();
  dlg.scrollTop = 0;
  return {
    form,
    go,
    report: (message) => {
      showMessage(status, message);
    },
  };
}

function openMallAccept(id) {
  const order = mallDesk.orders.find((o) => o.id === id);
  if (!order || saving) return;
  if (mallSaleOf(d, id)) {
    void mallExclusive(() => mallSettle(true)).catch((err) => appAlert(err.message)); // 上次销售单已生成，只差最后一步
    return;
  }
  const { sure, near } = mallCustomerMatch(d, order),
    others = d.customers.filter((c) => !c.inactive_at && !near.includes(c)),
    option = (c) =>
      '<option value="' +
      e(c.id) +
      '"' +
      (c === sure ? " selected" : "") +
      ">" +
      e([c.name, c.phone].filter(Boolean).join(" · ")) +
      "</option>";
  const { form, go, report } = mallDialog(
    "接单",
    "<p><b>" +
      e(order.customer) +
      "</b> · " +
      e(order.no) +
      "</p>" +
      mallOrderLines(order) +
      '<p class="mall-total">合计 <b>¥' +
      statementMoney(order.total_fen) +
      '</b></p><p class="meta">收货：' +
      e([order.recipient, order.phone, order.address].join("，")) +
      '</p><label>登记到哪位客户<select name="customer"><option value="">新客户</option>' +
      near.map(option).join("") +
      others.map(option).join("") +
      "</select></label>" +
      (near.length && !sure ? '<p class="notice">有姓名或电话相同的客户，请核对是不是同一位。</p>' : "") +
      '<label data-new-name>新客户名称<input name="name" maxlength="60" autocomplete="off" value="' +
      e(order.customer) +
      '"></label><label class="mall-check"><input type="checkbox" name="notify" checked> 同时通知库房配货</label><p class="meta">接单后生成销售单，占用库存。收款照旧在对账里登记。</p>',
    "确认接单",
  );
  const select = form.elements.customer,
    nameBox = form.querySelector("[data-new-name]"),
    paint = () => (nameBox.hidden = !!select.value);
  select.onchange = paint;
  paint();
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    go.disabled = true;
    report("正在保存…");
    const choice = {
      customerId: select.value,
      customerName: form.elements.name.value,
      notify: form.elements.notify.checked,
    };
    try {
      if (syncPending) await syncPending.catch(() => {});
      check(!clockBlock(), clockBlock());
      acceptMallOrder(appCloneData(d), order, choice); // 先试算：库存不够或客户重名，就不锁客户的订单
      await mallExclusive(async () => {
        const claim = await mallCall("claim", { p_order: id });
        if (claim.status !== "accepting") {
          await mallRead();
          throw Error("客户已取消、已超时，或其他设备已处理这张订单。请关闭后重新核对");
        }
        let failure = "",
          saleId = "";
        if (syncPending) await syncPending.catch(() => {});
        const ok = await act(
          () => {
            saleId = acceptMallOrder(d, order, choice);
          },
          (message) => (failure = message),
          () => {},
          false,
        );
        if (!ok) {
          await mallRead();
          throw Error(failure || "没有保存，请稍后再试");
        }
        const settled = await mallRead()
          .then(() => mallSettle(true))
          .catch(() => false);
        if (!form.isConnected) return;
        dlg.innerHTML =
          '<div data-view-only><div class="row"><h2>已接单</h2>' +
          btn("", "关闭", "close") +
          "</div><p>已生成销售单 <b>" +
          e(orderNumber(get(d, "sales", saleId))) +
          "</b>。</p>" +
          (settled ? "" : '<p class="notice">客户那边的状态稍后自动更新。</p>') +
          '<div class="actions">' +
          btn("", "查看销售单", "detail:sale:" + saleId, "") +
          "</div></div>";
        if (screen === "mall") render();
      });
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function openMallReject(id) {
  const order = mallDesk.orders.find((o) => o.id === id);
  if (!order || saving) return;
  const { form, go, report } = mallDialog(
    "不接单",
    "<p><b>" +
      e(order.customer) +
      "</b> · " +
      e(order.no) +
      '</p><p>不接单后，这些鞋会重新对外展示可订。客户能看到您填写的原因。</p><label>原因（可不填）<input name="reason" maxlength="100" autocomplete="off"></label>',
    "确认不接单",
  );
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    go.disabled = true;
    try {
      await mallExclusive(async () => {
        const result = await mallCall("reject", { p_order: id, p_reason: form.elements.reason.value });
        await mallRead();
        check(result.status === "rejected", "这张订单已被处理，请关闭后重新核对");
      });
      dlg.close();
      if (screen === "mall") render();
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function openMallItem(key) {
  const color = mallColors(d).find((c) => c.key === key);
  if (!color || saving) return;
  const item = mallDesk.items.find((i) => i.product_id + "\n" + i.color === key),
    variants = new Set(color.sizes.map((s) => s.variant_id)),
    last = d.sale_lines.filter((l) => variants.has(l.variant_id)).at(-1);
  let photo; // undefined：不改；""：去掉
  const { form, go, report } = mallDialog(
    item ? "修改展示商品" : "设为展示商品",
    "<p><b>" +
      e([color.brand, color.sku, color.color].filter(Boolean).join(" · ")) +
      '</b></p><p class="meta">可用库存：' +
      e(
        color.sizes
          .filter((s) => s.qty)
          .map((s) => s.size + " 码 " + s.qty + " 双")
          .join("，") || "暂无",
      ) +
      '</p><div class="mall-photo" data-photo></div><div class="actions"><label class="secondary mall-file">选择照片<input type="file" accept="image/*" name="photo"></label><button type="button" class="secondary" data-drop hidden>去掉照片</button></div><label>对外售价（元）<input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" value="' +
      (item ? statementMoney(item.price_fen) : "") +
      '" placeholder="' +
      (last ? "最近售价 " + money(last.unit_price).toFixed(2) : "") +
      '"></label><label class="mall-check"><input type="checkbox" name="listed"' +
      (!item || item.listed ? " checked" : "") +
      '> 对客户展示</label><label class="mall-check"><input type="checkbox" name="orderable"' +
      (!item || item.orderable ? " checked" : "") +
      "> 允许客户下单</label>",
    "保存",
  );
  const box = form.querySelector("[data-photo]"),
    drop = form.querySelector("[data-drop]"),
    show = (src) => {
      box.innerHTML = src ? '<img alt="商品照片">' : '<p class="meta">还没有照片</p>';
      if (src) box.firstChild.src = src;
      drop.hidden = !src;
    };
  show("");
  if (item?.photo_version) {
    box.innerHTML = '<p class="meta">正在读取照片…</p>';
    mallCall("photo", { p_item: item.id }).then(
      (src) => box.isConnected && photo === undefined && show(src || ""),
      () => box.isConnected && photo === undefined && (box.innerHTML = '<p class="meta">照片暂时打不开</p>'),
    );
  }
  drop.onclick = () => show((photo = ""));
  form.elements.photo.onchange = async () => {
    const file = form.elements.photo.files[0];
    if (!file) return;
    go.disabled = true;
    report("正在处理照片…");
    try {
      photo = await photoData(file, 900, 0.75);
      if (box.isConnected) show(photo);
      report("");
    } catch (err) {
      report(err.message);
    }
    form.elements.photo.value = ""; // 移除后能再选同一张
    go.disabled = false;
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    const price = form.elements.price.value.trim();
    if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(price) || !Number(price)) return report("请填写对外售价，最多两位小数");
    go.disabled = true;
    report("正在保存…");
    try {
      await mallExclusive(async () => {
        const result = await mallCall("item", {
          p_item: {
            product_id: color.product_id,
            color: color.color,
            sku: color.sku,
            name: color.name,
            brand: color.brand,
            category: color.category,
            price_fen: cents(price),
            listed: form.elements.listed.checked,
            orderable: form.elements.orderable.checked,
            ...(photo === undefined ? {} : { photo }),
          },
        });
        check(result.status !== "full", "测试区最多展示 100 款");
        check(result.status === "saved", "没有保存，请稍后再试");
        await mallRead();
        if (!(await mallSettle(true))) mallDesk.revision = 0; // 库存数稍后自动补发
      });
      dlg.close();
      if (screen === "mall") render();
    } catch (err) {
      report(err.message);
      go.disabled = false;
    }
  };
}

function mallAction(name, id, button) {
  if (name === "mall") {
    route("mall");
    if (dlg.open && !saving) dlg.close();
  } else if (name === "mall-copy") void mallCopy(button);
  else if (name === "mall-tab") {
    mallDesk.tab = id;
    render();
  } else if (name === "mall-accept") openMallAccept(id);
  else if (name === "mall-reject") openMallReject(id);
  else if (name === "mall-item") openMallItem(decodeURIComponent(id));
}
