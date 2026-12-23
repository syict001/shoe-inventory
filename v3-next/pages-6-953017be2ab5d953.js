"use strict";
// pages/warehouse
async function warehouseRpc(name, args) {
  return warehouseAuth.rpc(name, args, warehouseGuest);
}

function acceptWarehouse(x) {
  if (!x || !Number.isInteger(x.revision) || !Array.isArray(x.stock) || !Array.isArray(x.orders))
    throw Error("库房数据格式不正确");
  warehouseSnapshot = x;
  const safe = empty();
  if (Array.isArray(x.suppliers)) safe.suppliers = x.suppliers.map(({ id, name }) => ({ id, name }));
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

function warehouseAllocationMatches(original, enriched) {
  const matchCondition =
    Array.isArray(original) && original.every((r) => typeof r?.condition === "string" && r.condition);
  const totals = (rows) => {
    if (!Array.isArray(rows) || !rows.length) return null;
    const map = new Map();
    for (const r of rows) {
      if (!r?.model || !r.color || r.size == null || String(r.size) === "" || !Number.isSafeInteger(r.qty) || r.qty < 1)
        return null;
      const key = JSON.stringify([
          String(r.model),
          String(r.color),
          String(r.size),
          matchCondition ? String(r.condition || "") : "",
        ]),
        n = (map.get(key) || 0) + r.qty;
      if (!Number.isSafeInteger(n)) return null;
      map.set(key, n);
    }
    return map;
  };
  const a = totals(original),
    b = totals(enriched);
  return !!a && !!b && a.size === b.size && [...a].every(([key, n]) => b.get(key) === n);
}

function warehouseIncompleteAllocation(snapshot) {
  return (snapshot?.orders || [])
    .filter((o) => o.supplierAllocationIncomplete)
    .map((o) => o.id)
    .sort()
    .join("|");
}

async function readWarehouseWithSuppliers() {
  const [base, response] = await Promise.all([
    warehouseRpc("read", {}),
    fetch(testOwnerApiUrl + "/rest/v1/rpc/inventory_v3_guest_warehouse_supplier_labels", {
      method: "POST",
      cache: "no-store",
      headers: { apikey: testOwnerApiKey, "Content-Type": "application/json" },
      body: "{}",
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  if (!base) return base;
  if (response?.revision !== base.revision || !Array.isArray(response?.stock) || !Array.isArray(response?.suppliers))
    return {
      ...base,
      orders: base.orders.map((row) => ({ ...row, supplierAllocationIncomplete: true })),
      supplierDataReady: false,
    };
  const productKey = (x) => JSON.stringify([x.model || "", x.color || "", String(x.size ?? ""), x.category || ""]);
  const byKey = new Map(response.stock.map((row) => [productKey(row), row]));
  const stock = base.stock.map((row) => {
    const safe = byKey.get(productKey(row));
    return safe ? { ...row, product_name: safe.product_name, by_supplier: safe.by_supplier, lots: safe.lots } : row;
  });
  const orders = base.orders.map((row) => {
    const items = Object.hasOwn(response.orders || {}, row.id) ? response.orders[row.id] : null;
    if (!warehouseAllocationMatches(row.items, items)) return { ...row, supplierAllocationIncomplete: true };
    return {
      ...row,
      items,
      supplierAllocationIncomplete: items.some((item) => !item.supplier_id || !item.supplier_name),
    };
  });
  return { ...base, stock, orders, suppliers: response.suppliers, supplierDataReady: true };
}

async function startWarehouse(status) {
  if (warehouseLoading) return;
  warehouseLoading = true;
  status.textContent = "正在打开库房…";
  try {
    acceptWarehouse(await readWarehouseWithSuppliers());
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
    document.getElementById("cloudStatus").textContent = "测试版 · 库房";
    startPersonalAppearance(warehouseAuth.appearanceUid?.() || null, "warehouse");
    render();
    window.scrollTo(0, 0);
  } catch (err) {
    status.textContent = err.message;
  } finally {
    warehouseLoading = false;
  }
}

function warehouseLogin() {
  root.innerHTML =
    '<section class="panel auth-panel"><h1>库房登录</h1><form id="warehouseLogin"><label>用户名<input name="username" maxlength="32" autocomplete="username" autocapitalize="none"></label><label>密码<input name="password" type="password" maxlength="72" autocomplete="current-password"></label><div class="actions"><button type="submit">登录</button><button type="button" class="secondary" id="warehouseGuestLogin">免用户名密码登录</button></div><p class="meta" role="status"></p></form></section>';
  mountLoginIssueLink();
  const f = root.querySelector("form"),
    note = f.querySelector("[role=status]"),
    buttons = [...f.querySelectorAll("button")];
  async function open(guest) {
    if (buttons.some((x) => x.disabled)) return;
    buttons.forEach((x) => (x.disabled = true));
    note.textContent = "正在登录…";
    try {
      if (guest) await warehouseAuth.logout();
      else await warehouseAuth.login(f.elements.username.value, f.elements.password.value);
      warehouseGuest = guest;
      f.reset();
      await startWarehouse(note);
    } catch (err) {
      note.textContent = err.message;
    } finally {
      buttons.forEach((x) => (x.disabled = false));
    }
  }
  f.onsubmit = (ev) => {
    ev.preventDefault();
    void open(false);
  };
  f.querySelector("#warehouseGuestLogin").onclick = () => void open(true);
}

async function syncWarehouse() {
  if (warehouseLoading || warehouseConfirming || document.hidden || dlg.open) return;
  warehouseLoading = true;
  try {
    const x = await readWarehouseWithSuppliers();
    if (
      mode !== "warehouse" ||
      !x ||
      (x.revision === warehouseSnapshot?.revision &&
        Boolean(x.supplierDataReady) === Boolean(warehouseSnapshot?.supplierDataReady) &&
        warehouseIncompleteAllocation(x) === warehouseIncompleteAllocation(warehouseSnapshot))
    )
      return;
    acceptWarehouse(x);
    refreshView();
  } catch (err) {
    if (mode === "warehouse") document.getElementById("cloudStatus").textContent = err.message;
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

function warehouseStockDetail(id) {
  const raw = warehouseSnapshot.stock[Number(id.slice(2))];
  if (!raw) return;
  const row = stockBySupplier(d, stockQuery.supplier).find((x) => x.id === id) || raw;
  const names = (row.by_supplier || []).map((x) => d.suppliers.find((s) => s.id === x.id)?.name).filter(Boolean);
  const lots = (raw.lots || []).filter((x) => !stockQuery.supplier || x.supplier_id === stockQuery.supplier);
  const batches = lots.length
    ? "<h3>库存批次</h3>" +
      lots
        .map(
          (x) =>
            '<div class="record"><b>' +
            e(x.supplier_name || "未记录供货商") +
            "</b><p>" +
            e(
              [
                x.purchase_no,
                x.box_no ? "第 " + x.box_no + " 箱" : "",
                x.arrival ? recordDateKey(x.arrival) : "",
                x.condition,
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</p><small>实物 " +
            e(x.physical) +
            " · 锁定 " +
            e(x.reserved) +
            " · 可用 " +
            e(x.available) +
            " 双</small></div>",
        )
        .join("")
    : "";
  dlg.innerHTML =
    '<style>#detail .detail-field{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #edf0ee}#detail .detail-field b{text-align:right;overflow-wrap:anywhere}</style><div class="row"><h2>库存商品详情</h2>' +
    btn("关闭", "close") +
    "</div><p><b>" +
    e(warehouseDesc(row)) +
    "</b></p>" +
    warehouseDetailField("供货商", names.join("、") || (warehouseSnapshot.supplierDataReady ? "未记录" : "暂未加载")) +
    warehouseDetailField("鞋类", row.category) +
    warehouseDetailField("实物库存", row.physical + " 双") +
    warehouseDetailField("锁定库存", row.reserved + " 双") +
    warehouseDetailField("可用库存", row.available + " 双") +
    warehouseDetailField("折价库存", row.discounted + " 双") +
    warehouseDetailField("库存成本", "***") +
    batches;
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
    host.textContent = "未填写物流信息。";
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

async function requestOwnerShipmentLogistics(endpoint, body) {
  const prefix = testOwnerToken ? "inventory_v3_warehouse_test_" : "inventory_v3_guest_warehouse_";
  const r = await fetch(testOwnerApiUrl + "/rest/v1/rpc/" + prefix + endpoint, {
    method: "POST",
    headers: {
      apikey: testOwnerApiKey,
      ...(testOwnerToken ? { Authorization: "Bearer " + testOwnerToken } : {}),
      "Content-Type": "application/json",
    },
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
    warehouseEvidencePreview(host, await requestOwnerShipmentLogistics("evidence", { p_sale: sale }));
  } catch {
    if (host.isConnected) host.textContent = "暂时无法读取物流信息。";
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
  if (order.supplierAllocationIncomplete) {
    appAlert("供货商配货分配未核实，请刷新后再确认发货。");
    return;
  }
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
    btn("关闭", "close") +
    "</div><p>" +
    e(order.number) +
    "</p>" +
    warehouseDeliveryFields(order) +
    '<p class="meta">以下物流信息全部选填。测试版请勿上传真实面单或客户资料。</p>' +
    fields +
    '<label>发货照片<input type="file" accept="image/*" id="whPhoto"></label><label>物流备注<textarea id="whNote" maxlength="500" placeholder="例如：分两箱发出"></textarea></label><button type="button" id="whSave">确认发货</button><p class="meta" role="status"></p>';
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
      status.textContent = err.message;
      return;
    }
    warehouseConfirming = true;
    disable(true);
    status.textContent = "正在保存…";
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
        shoeConfirmMark(go, "已发货");
        status.textContent = "发货已保存。关闭后刷新一览。";
      } else
        status.textContent =
          {
            already_shipped: "这张单已经发货，本次没有重复保存。",
            invalid_photo: "照片格式不正确，请换一张。",
            note_too_long: "物流备注不能超过 500 个字。",
            conflict: "订单已更新，请重新核对后再确认。",
            rate: "提交太频繁，请稍后重试。",
            stock_short: "实际库存不足。",
            invalid_logistics: "物流信息格式不正确。",
            invalid_freight: "实际运费请输入非负金额，最多两位小数。",
          }[result.status] || "发货未保存，已填内容保留，请重试。";
    } catch (err) {
      status.textContent = err.message;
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
        party: "未存原单快照",
        date: order.date || "日期未记录",
        legacy: true,
        lines: order.items.map((x) => ({ sku: x.model, color: x.color, size: x.size, qty: x.qty })),
      };
  // 供货批次是发货辅助信息，不写进销售快照；保留每个型号和尺码对应的供货商。
  const supplierRows = [
    ...new Set(
      order.items.map((row) =>
        [
          [row.model, row.color, row.size].filter(Boolean).join(" · "),
          row.supplier_name || (warehouseSnapshot.supplierDataReady ? "未记录" : "暂未加载"),
        ].join("："),
      ),
    ),
  ];

  const controls =
    '<div class="row receipt-controls"><span>库房查看 · ' +
    e(order.status) +
    "</span>" +
    btn("关闭", "close") +
    "</div>";
  const logistics =
    (order.shipment ? warehouseDetailField("发货单号", order.shipment) : "") +
    (order.shipped_at ? warehouseDetailField("发货时间", dt(order.shipped_at)) : "") +
    (supplierRows.length
      ? "<details><summary>供货商</summary>" +
        supplierRows.map((row) => "<div>" + e(row) + "</div>").join("") +
        "</details>"
      : "");
  dlg.innerHTML =
    controls +
    salesThermalMarkup(null, { ...order, ticket }, true, { warehouse: true }) +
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
      const r = await request(url + "/functions/v1/warehouse-test-accounts", {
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
  const button = (label) => {
    const x = node("button", label);
    x.type = "button";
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
  const save = button("新建账号");
  save.type = "submit";
  const cancel = button("取消重置");
  cancel.hidden = true;
  const refresh = button("刷新账号列表");
  const hint = node(
    "p",
    "用户名用 3–32 个英文字母、数字、点、下划线或短横线；第一位须是字母或数字。密码至少 12 个字符。",
  );
  hint.className = "meta";
  form.append(nameLabel, passLabel, save, cancel, status);
  section.append(title, hint, form, refresh, list);
  root.replaceChildren(section);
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
        const reset = button("重置密码");
        reset.onclick = () => {
          edit(a.username);
          password.focus();
        };
        row.append(reset);
      }
      if (a.state !== "disabled") {
        const disable = button("停用");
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
    status.textContent = working;
    try {
      const result = await run();
      status.textContent = typeof result === "string" ? result : done;
    } catch (e) {
      status.textContent = e?.message || "操作暂时无法确认。";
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
      status.textContent = "用户名须为 3–32 个字符，使用字母、数字、点、下划线或短横线。";
      return;
    }
    if (secret.length < 12 || new TextEncoder().encode(secret).length > 72 || secret.trim() !== secret) {
      password.focus();
      status.textContent = "密码至少 12 个字符，且首尾不能有空格。";
      return;
    }
    if (operation === "create" && rows.some((a) => a.username === name)) {
      username.focus();
      status.textContent = "这个用户名已存在，请换一个。";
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
