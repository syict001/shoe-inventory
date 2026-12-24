"use strict";

// 客户订货页。看鞋不用注册；订单只跟这台手机里保存的随机凭证走，别人知道电话也看不到。
(() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/inventory_v3_mall_",
    KEY = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
    $ = (id) => document.getElementById(id),
    box = $("box"),
    esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"),
    yuan = (fen) => "¥" + (fen / 100).toFixed(fen % 100 ? 2 : 0),
    memory = {};
  let items = [],
    cart = {}, // { 商品编号: { 尺码: 双数 } }
    timer = 0;

  // 有的浏览器不让存，就只在本页有效
  const load = (key) => {
    try {
      return JSON.parse(localStorage.getItem("bailing-shop:" + key)) ?? memory[key];
    } catch {
      return memory[key];
    }
  };
  const store = (key, value) => {
    memory[key] = value;
    try {
      localStorage.setItem("bailing-shop:" + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const uuid = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("");
  };
  const token = () => {
    let t = load("token");
    if (!/^[0-9a-f]{64}$/.test(t || "")) {
      t = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("");
      store("token", t);
    }
    return t;
  };

  async function call(name, body = {}) {
    const stop = new AbortController(),
      wait = setTimeout(() => stop.abort(), 15e3);
    try {
      const r = await fetch(API + name, {
        method: "POST",
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: stop.signal,
      });
      if (!r.ok) throw Error();
      return await r.json();
    } catch {
      throw Error("网络连接失败，请稍后再试");
    } finally {
      clearTimeout(wait);
    }
  }

  const title = (i) => [i.brand, i.sku, i.color].filter(Boolean).join(" · "),
    find = (id) => items.find((i) => i.id === id),
    inStock = (i) => i.sizes.some((s) => s.level !== "none"),
    levelText = (s) => (s.level === "none" ? "无货" : s.level === "few" ? "仅剩 " + s.left + " 双" : "有货");

  // 照片滑到眼前才下载，下过的不再下
  const photos = new Map(),
    photo = (i) => {
      const key = i.id + ":" + i.photo;
      if (!photos.has(key)) {
        const p = call("photo", { p_item: i.id });
        p.catch(() => photos.delete(key));
        photos.set(key, p);
      }
      return photos.get(key);
    },
    fill = (el) => {
      const i = find(el.dataset.photo);
      if (!i?.photo || el.dataset.done) return;
      el.dataset.done = "1";
      photo(i).then(
        (src) => {
          if (!/^data:image\/jpeg;base64,/.test(src || "")) return;
          const img = new Image();
          img.alt = title(i);
          img.src = src;
          el.replaceChildren(img);
        },
        () => delete el.dataset.done,
      );
    },
    seen =
      "IntersectionObserver" in window
        ? new IntersectionObserver((rows) => rows.forEach((r) => r.isIntersecting && fill(r.target)), {
            rootMargin: "300px",
          })
        : null,
    watch = (el) =>
      el.querySelectorAll("[data-photo]").forEach((x) => (seen && !box.contains(x) ? seen.observe(x) : fill(x)));
  const frame = (i) =>
    '<div class="pic" data-photo="' + esc(i.id) + '"><span>' + (i.photo ? "照片加载中" : "暂无照片") + "</span></div>";

  // ---------- 看鞋 ----------
  function options(el, name, values) {
    const now = el.value;
    el.innerHTML =
      '<option value="">' + name + "</option>" + values.map((v) => "<option>" + esc(v) + "</option>").join("");
    el.value = values.includes(now) ? now : "";
  }
  const unique = (rows) =>
    [...new Set(rows.filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));

  let drawn = "";
  function draw() {
    const words = $("q").value.trim().toLowerCase().split(/\s+/),
      brand = $("brand").value,
      kind = $("kind").value,
      size = $("size").value,
      rows = items.filter(
        (i) =>
          words.every((w) => [i.brand, i.sku, i.name, i.color].join(" ").toLowerCase().includes(w)) &&
          (!brand || i.brand === brand) &&
          (!kind || i.category === kind) &&
          (!size || i.sizes.some((s) => s.size === size && s.level !== "none")),
      );
    $("state").textContent = rows.length
      ? "共 " + rows.length + " 款"
      : items.length
        ? "没有符合条件的鞋"
        : "店主还没有上架商品";
    const html = rows
      .map((i) => {
        const open = i.orderable && inStock(i),
          sizes = i.sizes.filter((s) => s.level !== "none").map((s) => s.size);
        return (
          '<article class="card" data-item="' +
          esc(i.id) +
          '">' +
          frame(i) +
          "<h2>" +
          esc(title(i)) +
          "</h2><p>" +
          (sizes.length ? esc(sizes.join(" ")) + " 码" : "无货") +
          '</p><div class="buy"><b>' +
          yuan(i.price_fen) +
          '</b><button type="button"' +
          (open ? "" : " disabled") +
          ">" +
          (open ? "订货" : i.orderable ? "无货" : "暂停订货") +
          "</button></div></article>"
        );
      })
      .join("");
    if (html === drawn) return;
    drawn = html;
    $("list").innerHTML = html;
    watch($("list"));
  }

  async function refresh() {
    items = await call("list");
    options($("brand"), "全部品牌", unique(items.map((i) => i.brand)));
    options($("kind"), "全部分类", unique(items.map((i) => i.category)));
    options($("size"), "全部尺码", unique(items.flatMap((i) => i.sizes.map((s) => s.size))));
    draw();
    bar();
  }
  const quietly = () => refresh().catch((err) => items.length || ($("state").textContent = err.message));

  // ---------- 选好的鞋 ----------
  const lines = () =>
    Object.entries(cart).flatMap(([id, sizes]) => {
      const i = find(id);
      return i
        ? Object.entries(sizes).map(([size, qty]) => ({ i, size, qty, stock: i.sizes.find((s) => s.size === size) }))
        : [];
    });
  const total = (rows) => rows.reduce((n, l) => n + l.i.price_fen * l.qty, 0),
    pairs = (rows) => rows.reduce((n, l) => n + l.qty, 0);
  function bar() {
    const rows = lines();
    $("bar").hidden = !rows.length;
    $("sum").innerHTML = "已选 " + pairs(rows) + " 双　<b>" + yuan(total(rows)) + "</b>";
  }
  function put(id, size, qty) {
    cart[id] = { ...cart[id] };
    if (qty > 0) cart[id][size] = qty;
    else delete cart[id][size];
    if (!Object.keys(cart[id]).length) delete cart[id];
    store("cart", cart);
    bar();
  }

  function open(html) {
    box.innerHTML = html;
    if (!box.open) box.showModal();
    box.scrollTop = 0;
    watch(box);
  }
  const top = (name) =>
    '<div class="top"><h2 tabindex="-1" autofocus>' +
    name +
    '</h2><button type="button" class="plain" data-close>关闭</button></div>';
  const say = (text, tone = "error") => {
    const el = box.querySelector("[role=status]");
    if (el) {
      el.textContent = text;
      el.dataset.tone = tone;
      el.hidden = !text;
      if (text) el.scrollIntoView({ block: "nearest" });
    }
  };

  const stepper = (id, s, qty) =>
    '<div class="size" data-id="' +
    esc(id) +
    '" data-size="' +
    esc(s.size) +
    '"><span><b>' +
    esc(s.size) +
    " 码</b><small" +
    (s.level === "few" ? ' class="few"' : "") +
    ">" +
    levelText(s) +
    '</small></span><span class="step"><button type="button" data-step="-1" aria-label="减少 ' +
    esc(s.size) +
    ' 码"' +
    (qty ? "" : " disabled") +
    '>−</button><input inputmode="numeric" maxlength="3" aria-label="' +
    esc(s.size) +
    ' 码双数" value="' +
    (qty || 0) +
    '"' +
    (s.level === "none" && !qty ? " disabled" : "") +
    '><button type="button" data-step="1" aria-label="增加 ' +
    esc(s.size) +
    ' 码"' +
    (s.level === "none" ? " disabled" : "") +
    ">＋</button></span></div>";

  function openItem(id) {
    const i = find(id);
    if (!i) return;
    open(
      top(esc(title(i))) +
        frame(i) +
        '<p class="price">' +
        yuan(i.price_fen) +
        " / 双" +
        (i.name ? "　<small>" + esc(i.name) + "</small>" : "") +
        "</p>" +
        (i.orderable ? i.sizes.map((s) => stepper(i.id, s, cart[i.id]?.[s.size])).join("") : "<p>这款暂停订货。</p>") +
        '<p class="tip" role="status" hidden></p><div class="foot"><button type="button" class="plain" data-close>继续看鞋</button><button type="button" data-checkout>去下单</button></div>',
    );
  }

  function change(row, want) {
    const id = row.dataset.id,
      size = row.dataset.size,
      s = find(id)?.sizes.find((x) => x.size === size),
      max = !s || s.level === "none" ? 0 : s.level === "few" ? s.left : 999,
      qty = Math.max(0, Math.min(max, want));
    put(id, size, qty);
    row.querySelector("input").value = qty;
    row.querySelector('[data-step="-1"]').disabled = !qty;
    say(want > max ? (max ? size + " 码仅剩 " + max + " 双" : size + " 码已无货") : "");
    const sum = box.querySelector("[data-sum]");
    if (sum) sum.innerHTML = sumText();
  }
  const sumText = () => "共 " + pairs(lines()) + " 双，合计 <b>" + yuan(total(lines())) + "</b>";

  // ---------- 下单 ----------
  const FIELDS = [
    ["customer", "客户名称（店名或姓名）", 60, 'autocomplete="organization"'],
    ["phone", "手机号", 11, 'type="tel" inputmode="numeric" autocomplete="tel-national"'],
    ["recipient", "收货人", 60, 'autocomplete="name"'],
    ["address", "收货地址", 200, 'autocomplete="street-address"'],
  ];
  function checkout(message = "") {
    const rows = lines(),
      known = load("contact") || {};
    if (!rows.length) {
      open(top("确认订单") + "<p>还没有选鞋。</p>");
      return;
    }
    const groups = new Map();
    for (const l of rows) groups.set(l.i, [...(groups.get(l.i) || []), l]);
    open(
      top("确认订单") +
        [...groups]
          .map(
            ([i, own]) =>
              '<section class="chosen"><h3>' +
              esc(title(i)) +
              "　" +
              yuan(i.price_fen) +
              "</h3>" +
              own.map((l) => stepper(i.id, l.stock || { size: l.size, level: "none" }, l.qty)).join("") +
              "</section>",
          )
          .join("") +
        '<p class="total" data-sum>' +
        sumText() +
        "</p><form novalidate>" +
        FIELDS.map(
          ([key, name, max, extra]) =>
            "<label>" +
            name +
            '<input name="' +
            key +
            '" maxlength="' +
            max +
            '" ' +
            extra +
            ' value="' +
            esc(known[key]) +
            '"></label>',
        ).join("") +
        '<label>备注（可不填）<input name="note" maxlength="200" autocomplete="off"></label><p class="tip" role="status" hidden></p><p class="hint">提交后，鞋为您保留 24 小时，等店主接单。付款请与店主联系。</p><button type="submit" class="wide">提交订单</button></form>',
    );
    say(message);
    box.querySelector("form").onsubmit = submit;
  }

  async function submit(ev) {
    ev.preventDefault();
    const form = ev.target,
      go = form.querySelector("[type=submit]"),
      contact = {};
    if (go.disabled) return;
    for (const [key] of FIELDS) contact[key] = form.elements[key].value.normalize("NFKC").trim();
    if (!contact.customer) return say("请填写客户名称");
    if (!/^1[3-9]\d{9}$/.test(contact.phone)) return say("请填写 11 位手机号");
    if (!contact.recipient) return say("请填写收货人");
    if (contact.address.length < 5) return say("请填写详细的收货地址");
    const rows = lines();
    if (!rows.length) return say("还没有选鞋");
    const order = {
        ...contact,
        note: form.elements.note.value.trim(),
        lines: rows.map((l) => ({ item: l.i.id, size: l.size, qty: l.qty, price_fen: l.i.price_fen })),
      },
      same = JSON.stringify(order);
    // 网络断了再点一次，用同一个编号，不会变成两张单
    let sent = load("sending");
    if (sent?.order !== same) store("sending", (sent = { id: uuid(), order: same }));
    go.disabled = true;
    go.textContent = "正在提交…";
    let result;
    try {
      result = await call("place", { p_token: token(), p_write_id: sent.id, p_order: order });
    } catch (err) {
      say(err.message + "。已填的内容还在，重试不会重复下单");
      go.disabled = false;
      go.textContent = "提交订单";
      return;
    }
    if (result.status === "saved") {
      const kept = store("contact", contact);
      store("sending", null);
      cart = {};
      store("cart", cart);
      bar();
      open(
        top("订单已提交") +
          '<p class="price">' +
          esc(result.no) +
          "</p><p>鞋已为您保留 24 小时，等店主接单。</p>" +
          (kept ? "" : '<p class="tip">这个浏览器不能保存订单记录，请截图留存订单号。</p>') +
          '<div class="foot"><button type="button" class="plain" data-close>继续看鞋</button><button type="button" data-mine>查看我的订单</button></div>',
      );
      void quietly();
      return;
    }
    store("sending", null);
    const name = title(find(result.item) || {}),
      text = {
        stock: name + " " + result.size + " 码库存不足，请减少双数",
        price: name + " 价格有变动，已更新，请核对后再提交",
        closed: name + " 已暂停订货，请从订单中去掉",
        many: "您还有 5 张订单等店主接单，请稍后再下单",
        rate: "现在下单的人较多，请稍后再试",
        info: "请核对客户名称、手机号、收货人和收货地址",
      }[result.status];
    store("contact", contact);
    await refresh().catch(() => {});
    if (result.status === "closed" && !find(result.item)) {
      delete cart[result.item];
      store("cart", cart);
      bar();
    }
    checkout(text || "没有提交成功，请稍后再试");
  }

  // ---------- 我的订单 ----------
  const STATE = {
    pending: "待接单",
    accepting: "店主处理中",
    accepted: "已接单",
    rejected: "店主未接单",
    cancelled: "已取消",
    expired: "超时已取消",
  };
  async function openMine() {
    open(top("我的订单") + '<p role="status">正在读取…</p>');
    let rows;
    try {
      rows = load("token") ? await call("mine", { p_token: token() }) : [];
    } catch (err) {
      say(err.message);
      return;
    }
    if (!box.open) return;
    open(
      top("我的订单") +
        '<p class="tip" role="status" hidden></p>' +
        (rows.map(orderCard).join("") || "<p>还没有订单。</p>") +
        '<p class="hint">订单保存在这台手机的浏览器里。换手机或换浏览器后看不到，请联系店主。</p>',
    );
  }
  function orderCard(o) {
    const g = o.progress || {},
      when = new Date(o.created_at).toLocaleString("zh-CN", {
        timeZone: "Asia/Shanghai",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    return (
      '<article class="order"><div class="row"><b>' +
      esc(o.no) +
      '</b><span class="badge ' +
      o.status +
      '">' +
      esc(o.status === "accepted" ? g.stage || STATE.accepted : STATE[o.status]) +
      "</span></div><small>" +
      esc(when) +
      "</small><ul>" +
      o.lines
        .map(
          (l) =>
            "<li>" + esc(title(l)) + "　" + esc(l.size) + " 码 × " + l.qty + "　" + yuan(l.price_fen * l.qty) + "</li>",
        )
        .join("") +
      '</ul><p class="total">共 ' +
      o.lines.reduce((n, l) => n + l.qty, 0) +
      " 双，合计 <b>" +
      yuan(o.total_fen) +
      "</b></p><p>收货：" +
      esc([o.recipient, o.phone, o.address].join("，")) +
      "</p>" +
      (o.status === "accepted" ? "<p>付款：" + esc(g.paid || "未付款") + "</p>" : "") +
      (g.carrier || g.tracking_no
        ? "<p>物流：" + esc([g.carrier, g.tracking_no].filter(Boolean).join(" ")) + "</p>"
        : "") +
      (o.reason ? "<p>原因：" + esc(o.reason) + "</p>" : "") +
      (o.status === "pending"
        ? '<button type="button" class="plain" data-cancel="' + esc(o.id) + '">取消订单</button>'
        : "") +
      "</article>"
    );
  }
  async function cancel(button) {
    if (button.dataset.sure !== "1") {
      button.dataset.sure = "1";
      button.textContent = "再点一次确认取消";
      return;
    }
    button.disabled = true;
    try {
      const { status } = await call("cancel", { p_token: token(), p_order: button.dataset.cancel });
      await openMine();
      status === "cancelled" ? say("订单已取消", "ok") : say("店主已处理这张订单，不能取消。如需取消请联系店主");
      void quietly();
    } catch (err) {
      say(err.message);
      button.disabled = false;
    }
  }

  // ---------- 点击 ----------
  $("list").addEventListener("click", (ev) => {
    const card = ev.target.closest("[data-item]");
    if (card) openItem(card.dataset.item);
  });
  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (ev.target === box && !box.querySelector("form")) return box.close(); // 点外面关闭；填写时不关
    if (!b) return;
    if ("close" in b.dataset) box.close();
    else if ("checkout" in b.dataset) lines().length ? checkout() : say("请先选尺码和双数");
    else if ("mine" in b.dataset) void openMine();
    else if (b.dataset.cancel) void cancel(b);
    else if (b.dataset.step) {
      const row = b.closest(".size");
      change(row, (Number(row.querySelector("input").value) || 0) + Number(b.dataset.step));
    }
  });
  box.addEventListener("input", (ev) => {
    if (ev.target.closest("form")) say("");
  });
  box.addEventListener("change", (ev) => {
    const row = ev.target.closest(".size");
    if (row) change(row, Math.floor(Number(ev.target.value.normalize("NFKC"))) || 0);
  });
  $("mine").onclick = () => void openMine();
  $("cart").onclick = () => checkout();
  for (const id of ["q", "brand", "kind", "size"]) $(id).addEventListener("input", draw);
  const again = () => {
    clearInterval(timer);
    if (document.hidden) return;
    timer = setInterval(() => box.open || void quietly(), 30e3);
  };
  document.addEventListener("visibilitychange", () => {
    again();
    if (!document.hidden && !box.open) void quietly();
  });
  const saved = load("cart");
  if (saved && typeof saved === "object") cart = saved;
  void quietly();
  again();
})();
