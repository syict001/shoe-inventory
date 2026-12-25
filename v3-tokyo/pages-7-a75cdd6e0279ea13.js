"use strict";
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
    V3Demo.clear();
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

// 店主查看库房填的物流信息；免登录体验读公开测试数据
async function requestOwnerShipmentLogistics(endpoint, body) {
  if (mode === "cloud")
    return V3Cloud.warehouse({ evidence: "shop_evidence", search_logistics: "shop_logistics" }[endpoint], body);
  const r = await fetch(testOwnerApiUrl + "/rest/v1/rpc/inventory_v3_guest_warehouse_" + endpoint, {
    method: "POST",
    headers: { apikey: testOwnerApiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!r.ok) throw Error("暂时无法读取");
  return r.json();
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
