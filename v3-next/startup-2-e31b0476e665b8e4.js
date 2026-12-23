"use strict";
// data/encrypted-ledger
const RelationalClient = (() => {
  const tables = Object.freeze([
    "shops",
    "shop_members",
    "products",
    "variants",
    "suppliers",
    "customers",
    "purchases",
    "purchase_lines",
    "sales",
    "sale_lines",
    "shipments",
    "shipment_lines",
    "returns",
    "return_lines",
    "inventory_movements",
    "payments",
    "attachments",
    "notification_settings",
    "notification_outbox",
  ]);
  // Minimal opaque references only. The corresponding plaintext keys are
  // authenticated together with the ciphertext, not taken on faith after read.
  const edges = Object.freeze({
    variants: { product_id: "products" },
    purchases: { supplier_id: "suppliers" },
    purchase_lines: { purchase_id: "purchases", variant_id: "variants" },
    sales: { customer_id: "customers" },
    sale_lines: { sale_id: "sales", variant_id: "variants" },
    shipments: { sale_id: "sales" },
    shipment_lines: { shipment_id: "shipments", sale_line_id: "sale_lines" },
    returns: { sale_id: "sales" },
    return_lines: { return_id: "returns", shipment_line_id: "shipment_lines" },
    inventory_movements: {
      variant_id: "variants",
      purchase_line_id: "purchase_lines",
      shipment_line_id: "shipment_lines",
      return_line_id: "return_lines",
    },
    payments: { purchase_id: "purchases", sale_id: "sales", return_id: "returns" },
    notification_outbox: { sale_id: "sales" },
  });
  const utf = new TextEncoder(),
    text = new TextDecoder();
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const b64 = (b) => {
    const pieces = [];
    for (let i = 0; i < b.length; i += 16384) pieces.push(String.fromCharCode(...b.subarray(i, i + 16384)));
    return btoa(pieces.join(""));
  };
  const jpeg = (s) => typeof s === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
  const id = (s) => typeof s === "string" && s.length > 0 && s.length <= 256 && !s.includes("\0");
  const insist = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const object = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
  const keys = (t) => Object.keys(edges[t] ?? {}).sort();
  const ref = (t, row) => Object.fromEntries(keys(t).map((k) => [k, row[k] ?? null]));
  const refList = (t, refs) => keys(t).map((k) => refs[k] ?? null);
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  async function accountKey(password, salt) {
    insist(typeof password === "string" && password.length >= 12, "账套加密密码至少 12 位");
    const saltBytes = bytes(salt);
    insist(saltBytes.length === 16, "账套盐无效");
    const raw = await crypto.subtle.importKey("raw", utf.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: 600000, hash: "SHA-256" },
      raw,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }
  const aad = (owner, revision, t, id2, refs = []) =>
    utf.encode(JSON.stringify(["shoe-secure-records-v1", owner, revision, t, id2, refs]));
  async function seal(value, key, additionalData) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData },
      key,
      utf.encode(JSON.stringify(value)),
    );
    return [b64(iv), b64(new Uint8Array(cipher))].join(".");
  }
  async function open(value, key, additionalData) {
    const [i, c, ...extra] = value.split(".");
    insist(i && c && !extra.length, "无效的加密资料");
    return JSON.parse(
      text.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(i), additionalData }, key, bytes(c))),
    );
  }

  function blankFormal() {
    const data = Object.fromEntries(tables.map((t) => [t, []]));
    data.shops = [{ id: "demo-shop", name: "我的档口", environment: "production" }];
    return data;
  }
  function readManifest(data) {
    insist(
      tables.every((t) => Array.isArray(data?.[t])) &&
        data.shops.length === 1 &&
        data.shops[0].environment === "production",
      "只允许正式单档口数据",
    );
    const order = {};
    for (const t of tables) {
      order[t] = data[t].map((r) => r.id);
      insist(order[t].every(id) && new Set(order[t]).size === order[t].length, t + " 有无效或重复编号");
    }
    return { order, extras: Object.fromEntries(Object.entries(data).filter(([n]) => !tables.includes(n))) };
  }
  // base 记住云端每条记录的内容和写入版本；只加密并上传和 base 不同的记录。
  async function encryptChanges(owner, revision, data, base, key, salt) {
    insist(id(owner) && Number.isSafeInteger(revision) && revision >= 1, "账套版本无效");
    const manifest = readManifest(data),
      known = Object.fromEntries(tables.map((t) => [t, new Set(manifest.order[t])])),
      next = {},
      upserts = {},
      deletes = {},
      counts = {};
    manifest.revs = {};
    for (const t of tables) {
      next[t] = new Map();
      const changed = [];
      for (const r of data[t]) {
        const plain = JSON.stringify(r),
          old = base[t]?.get(r.id);
        if (old && old.plain === plain) {
          next[t].set(r.id, old);
          continue;
        }
        const links = ref(t, r);
        for (const k of keys(t)) insist(links[k] === null || known[edges[t][k]].has(links[k]), t + " 缺少关联记录");
        changed.push({ id: r.id, links, body: await seal(r, key, aad(owner, revision, t, r.id, refList(t, links))) });
        next[t].set(r.id, { plain, rev: revision });
      }
      const gone = [...(base[t]?.keys() ?? [])].filter((x) => !known[t].has(x));
      // 未改动的记录也可能指向刚删除的记录
      if (gone.length)
        for (const [child, links] of Object.entries(edges))
          for (const k of Object.keys(links))
            if (links[k] === t)
              insist(
                data[child].every((r) => r[k] == null || known[t].has(r[k])),
                child + " 缺少关联记录",
              );
      if (changed.length) upserts[t] = changed;
      if (gone.length) deletes[t] = gone;
      counts[t] = manifest.order[t].length;
      manifest.revs[t] = manifest.order[t].map((x) => next[t].get(x).rev);
    }
    const payload = {
      version: 2,
      salt,
      manifest: await seal(manifest, key, aad(owner, revision, "manifest", "manifest")),
      upserts,
      deletes,
      counts,
    };
    return { payload, base: next };
  }
  // 兼容旧的整包格式（version 1）。新格式里没有返回的记录，用本机已核对过的同一版本补上。
  async function decryptRecords(owner, revision, payload, key, base = {}) {
    insist(
      [1, 2].includes(payload?.version) && object(payload.rows) && Number.isSafeInteger(revision) && revision >= 1,
      "无效的分表资料",
    );
    const manifest = await open(payload.manifest, key, aad(owner, revision, "manifest", "manifest"));
    insist(object(manifest?.order) && object(manifest.extras), "账套清单不完整");
    const data = { ...manifest.extras },
      next = {};
    for (const t of tables) {
      const order = manifest.order[t],
        revs = manifest.revs ? manifest.revs[t] : order?.map(() => revision);
      insist(
        Array.isArray(payload.rows[t]) && Array.isArray(order) && Array.isArray(revs) && revs.length === order.length,
        "账套记录缺少或重复",
      );
      const rows = new Map(payload.rows[t].map((r) => [r.id, r]));
      insist(rows.size === payload.rows[t].length, "账套记录缺少或重复");
      data[t] = [];
      next[t] = new Map();
      for (const [i, id2] of order.entries()) {
        const record = rows.get(id2),
          rev = revs[i];
        rows.delete(id2);
        if (!record) {
          const old = base[t]?.get(id2);
          insist(payload.since > 0 && old && old.rev === rev && rev <= payload.since, "账套记录缺少");
          data[t].push(JSON.parse(old.plain));
          next[t].set(id2, old);
          continue;
        }
        insist(object(record.links) && (record.rev ?? revision) === rev, "账套记录版本不符");
        const decoded = await open(record.body, key, aad(owner, rev, t, id2, refList(t, record.links)));
        insist(
          decoded.id === id2 &&
            JSON.stringify(refList(t, ref(t, decoded))) === JSON.stringify(refList(t, record.links)),
          "账套关联校验失败",
        );
        data[t].push(decoded);
        next[t].set(id2, { plain: JSON.stringify(decoded), rev });
      }
      insist(!rows.size, "账套记录缺少或重复");
    }
    insist(data.shops?.length === 1 && data.shops[0].environment === "production", "账套类型无效");
    return { data, base: next };
  }

  // Transport takes only auth-bound functions; it is never given the passphrase
  // or plaintext data. There is deliberately no fallback to the old vault.
  function secureClient(owner, transport, environment) {
    if (!["test", "prod"].includes(environment)) throw Error("账套环境无效");
    const domain = environment + ":" + owner;
    let key = null,
      salt = null,
      revision = 0,
      base = {},
      pending = false,
      generation = 0;
    const photos = new Map(), // 最近看过的照片
      photoAad = (x) => utf.encode(JSON.stringify(["shoe-photo-v1", domain, x]));
    const keepPhoto = (x, value) => {
      photos.set(x, value);
      if (photos.size > 40) photos.delete(photos.keys().next().value);
    };
    // 照片单独加密上传，账本里只留编号；上传失败就不保存这张单
    async function movePhotos(data, activeKey, g) {
      if (!transport.putPhoto) return;
      const waiting = data.attachments.filter((r) => jpeg(r.photo));
      const work = async () => {
        for (let r = waiting.pop(); r; r = waiting.pop()) {
          await transport.putPhoto(r.id, await seal(r.photo, activeKey, photoAad(r.id)));
          checkGeneration(g);
          keepPhoto(r.id, r.photo);
          r.photo_ref = r.id;
          r.photo_size = r.photo.length;
          delete r.photo;
        }
      };
      await Promise.all([work(), work(), work()]);
    }
    const checkGeneration = (g) => {
      if (g !== generation) throw Error("账号已锁定");
    };
    return {
      async unlock(password, confirm) {
        const g = generation,
          current = await transport.load(null);
        checkGeneration(g);
        if (!current) {
          if (password !== confirm) throw Error("两次账套加密密码不一致");
          const first = blankFormal();
          const nextSalt = newSalt(),
            nextKey = await accountKey(password, nextSalt);
          checkGeneration(g);
          salt = nextSalt;
          key = nextKey;
          revision = 0;
          try {
            await this.save(first);
            checkGeneration(g);
            return first;
          } catch (err) {
            if (g === generation) this.clear();
            throw err;
          }
        }
        const candidate = await accountKey(password, current.payload.salt);
        checkGeneration(g);
        const { data, base: loaded } = await decryptRecords(domain, current.revision, current.payload, candidate);
        checkGeneration(g);
        base = loaded;
        key = candidate;
        salt = current.payload.salt;
        revision = current.revision;
        return data;
      },
      async save(data) {
        if (!key || pending) throw Error("请先解锁账套并等待上一次保存结束");
        pending = true;
        try {
          const prev = revision,
            next = prev + 1,
            writeId = crypto.randomUUID(),
            activeKey = key,
            g = generation;
          await movePhotos(data, activeKey, g);
          const { payload, base: saved } = await encryptChanges(domain, next, data, base, key, salt);
          checkGeneration(g);
          if (key !== activeKey) throw Error("账号已锁定");
          let result;
          try {
            result = await transport.save(prev, writeId, payload);
          } catch (err) {
            checkGeneration(g);
            const r = await transport.load(prev); // 只取上次保存之后的变动，慢网时不用重下整本账
            checkGeneration(g);
            if (!r || r.write_id !== writeId || r.revision !== next) throw err;
            result = { status: "saved", revision: next };
          }
          if (result?.status !== "saved" || result.revision !== next) throw Error("其他设备已更新，请重新读取后再保存");
          if (key !== activeKey) throw Error("账号已锁定");
          revision = next;
          base = saved;
        } finally {
          pending = false;
        }
      },
      async sync(onlyChanges = true) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          activeKey = key,
          full = async () => transport.load(null);
        let current = await (onlyChanges ? transport.load(revision) : full());
        checkGeneration(g);
        if (current?.same) return null;
        if (!current) throw Error("云端账套不存在");
        let opened;
        try {
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey, base);
        } catch (err) {
          if (!onlyChanges) throw err;
          current = await full(); // 变动和本机对不上时，整本重读一次
          checkGeneration(g);
          if (!current) throw Error("云端账套不存在");
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey);
        }
        checkGeneration(g);
        const { data, base: loaded } = opened;
        base = loaded;
        revision = current.revision;
        return data;
      },
      // 解密服务器保留的历史版本；只读，不改变当前账套。
      async readVersion(version) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          old = await transport.loadAt(version);
        checkGeneration(g);
        if (!old) throw Error("这个历史版本已不存在");
        const { data } = await decryptRecords(domain, old.revision, old.payload, key);
        checkGeneration(g);
        return data;
      },
      async photo(x) {
        if (!key) throw Error("请先解锁账套");
        if (photos.has(x)) return photos.get(x);
        const g = generation,
          body = (await transport.getPhotos([x]))?.[x];
        checkGeneration(g);
        if (!body) throw Error("照片不存在");
        const value = await this.openPhoto(x, body);
        checkGeneration(g);
        keepPhoto(x, value);
        return value;
      },
      async openPhoto(x, body) {
        const value = await open(body, key, photoAad(x));
        insist(jpeg(value), "照片格式不正确");
        return value;
      },
      version: () => revision,
      clear() {
        generation++;
        photos.clear();
        base = {};
        key = null;
        salt = null;
        revision = 0;
      },
    };
  }

  return secureClient;
})();

// data/backup-validation
const backupValidation = (() => {
  const tables = Object.freeze([
    "shops",
    "shop_members",
    "products",
    "variants",
    "suppliers",
    "customers",
    "purchases",
    "purchase_lines",
    "sales",
    "sale_lines",
    "shipments",
    "shipment_lines",
    "returns",
    "return_lines",
    "inventory_movements",
    "payments",
    "attachments",
    "notification_settings",
    "notification_outbox",
  ]);
  const validId = (x) => typeof x === "string" && x.length > 0 && x.length <= 256;
  const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const require = (condition, label) => {
    if (!condition) throw new Error(label);
  };
  const nonempty = (x) => x !== null && x !== undefined && x !== "";
  const safeSum = (a, b) => {
    const result = a + b;
    require(Number.isSafeInteger(result), "数量或金额超过可核对范围");
    return result;
  };
  const positive = (n) => Number.isSafeInteger(n) && n > 0;
  const jpegPrefix = "data:image/jpeg;base64,";

  function bytesTo64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(text);
  }
  function bytesFrom64(text, limit) {
    require(typeof text === "string" &&
      text.length <= Math.ceil(limit / 3) * 4 &&
      text.length % 4 === 0 &&
      /^[A-Za-z0-9+/]*={0,2}$/.test(text), "备份编码不正确");
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    require(bytes.length <= limit, "备份文件过大");
    return bytes;
  }
  function jpegBytes(encoded) {
    const b = bytesFrom64(encoded, 5 * 1024 * 1024);
    require(b.length >= 4 &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[2] === 255 &&
      b.at(-2) === 255 &&
      b.at(-1) === 217, "缺少完整 JPEG 附件");
    return b.length;
  }
  function amountInCents(value) {
    require(/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(String(value)), "收付款金额格式有误");
    const [whole, part = ""] = String(value).split(".");
    const cents = Number(whole) * 100 + Number(part.padEnd(2, "0"));
    require(positive(cents), "收付款金额必须大于零");
    return cents;
  }
  const baseLinks = {
    variants: { product_id: "products" },
    purchases: { supplier_id: "suppliers" },
    purchase_lines: { purchase_id: "purchases", variant_id: "variants" },
    sales: { customer_id: "customers" },
    sale_lines: { sale_id: "sales", variant_id: "variants" },
    shipments: { sale_id: "sales" },
    shipment_lines: { shipment_id: "shipments", sale_line_id: "sale_lines" },
    returns: { sale_id: "sales" },
    return_lines: { return_id: "returns", shipment_line_id: "shipment_lines" },
    inventory_movements: { variant_id: "variants" },
    notification_outbox: { sale_id: "sales" },
  };
  const optionalMovementLinks = {
    purchase_line_id: "purchase_lines",
    shipment_line_id: "shipment_lines",
    return_line_id: "return_lines",
  };
  const paymentLinks = { purchase_id: "purchases", sale_id: "sales", return_id: "returns" };
  const attachmentLinks = { purchase: "purchases", sale: "sales", return: "returns", shipment: "shipments" };

  function inspectBackupRecords(data, evidence = [], environment) {
    require(object(data) && tables.every((t) => Array.isArray(data[t])), "账套表不完整");
    require(data.shops.length === 1 &&
      ["demo", "production"].includes(environment) &&
      data.shops[0]?.environment === environment &&
      data.shop_members.length === 0, "账套环境或成员不匹配，不能读取正式或角色账户数据");
    const all = Object.fromEntries(tables.map((t) => [t, new Map()]));
    const shopId = data.shops[0].id;
    for (const t of tables)
      for (const row of data[t]) {
        require(object(row) && validId(row.id) && !all[t].has(row.id), t + " 存在缺失或重复编号");
        if (t !== "shops") require(row.shop_id === shopId, t + " 账套归属不一致");
        all[t].set(row.id, row);
      }
    const linked = (t, id) => {
      require(validId(id) && all[t]?.has(id), "关联记录缺失：" + t);
      return all[t].get(id);
    };
    for (const [t, refs] of Object.entries(baseLinks))
      for (const row of data[t]) for (const [f, target] of Object.entries(refs)) linked(target, row[f]);
    const { stock, reserved } = backupStockIntegrity(data, {
      require,
      positive,
      safeSum,
      linked,
      nonempty,
      validId,
      optionalMovementLinks,
    });
    let receipts = 0,
      purchasePayments = 0,
      refunds = 0,
      voided = 0;
    const collectedBySale = new Map(),
      cancellationBySale = new Map();
    for (const row of data.payments) {
      const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
      require(refs.length === 1, "收付款缺少唯一来源单");
      const f = refs[0],
        order = linked(paymentLinks[f], row[f]);
      const amount = amountInCents(row.amount);
      // Cancellation is the one supported outgoing cash event linked directly to a sale,
      // not a return record. Keep the original receipt and classify the refund separately.
      if (row.cancel_refund === true) {
        require(f === "sale_id" &&
          row.direction === "支出" &&
          order.status === "已取消" &&
          !row.voided_at &&
          !cancellationBySale.has(row.sale_id), "取消退款流水来源、状态或次数不正确");
        cancellationBySale.set(row.sale_id, amount);
        refunds = safeSum(refunds, amount);
        continue;
      }
      require(row.direction === (f === "sale_id" ? "收入" : "支出"), "收付款方向不正确");
      if (row.voided_at) voided++;
      else if (f === "sale_id") {
        receipts = safeSum(receipts, amount);
        collectedBySale.set(row.sale_id, safeSum(collectedBySale.get(row.sale_id) ?? 0, amount));
      } else if (f === "purchase_id") purchasePayments = safeSum(purchasePayments, amount);
      else refunds = safeSum(refunds, amount);
    }
    for (const [saleId, amount] of cancellationBySale)
      require(collectedBySale.get(saleId) === amount, "取消退款与原单实际收款不一致");
    let photoBytes = 0;
    for (const row of data.attachments) {
      const typed = Object.hasOwn(attachmentLinks, row.business_type) && nonempty(row.business_id);
      if (typed) linked(attachmentLinks[row.business_type], row.business_id);
      else {
        const refs = Object.keys(paymentLinks).filter((f) => nonempty(row[f]));
        require(refs.length === 1, "附件缺少唯一关联单据");
        linked(paymentLinks[refs[0]], row[refs[0]]);
      }
      if (row.photo_ref !== undefined) {
        require(row.photo_ref === row.id &&
          row.photo === undefined &&
          Number.isSafeInteger(row.photo_size) &&
          row.photo_size > 0, "照片编号不正确");
        photoBytes = safeSum(photoBytes, Math.floor(row.photo_size * 0.75));
        continue;
      }
      require(typeof row.photo === "string" && row.photo.startsWith(jpegPrefix), "仅有附件链接，尚不能完整恢复");
      photoBytes = safeSum(photoBytes, jpegBytes(row.photo.slice(jpegPrefix.length)));
    }
    require(Array.isArray(evidence), "物流附件格式不正确");
    const evidenceIds = new Set();
    for (const row of evidence) {
      require(object(row) && validId(row.id) && !evidenceIds.has(row.id), "物流附件编号无效或重复");
      evidenceIds.add(row.id);
      linked("shipments", row.shipment_id);
      photoBytes = safeSum(photoBytes, jpegBytes(row.jpeg_base64));
    }
    const originalTickets = ["purchases", "sales", "shipments", "returns"].reduce(
      (n, t) => n + data[t].filter((row) => object(row.receipt_snapshot)).length,
      0,
    );
    return {
      records: Object.fromEntries(tables.map((t) => [t, data[t].length])),
      originalTickets,
      stock,
      reserved,
      receipts,
      purchasePayments,
      refunds,
      voided,
      attachmentCount: data.attachments.length + evidence.length,
      photoBytes,
    };
  }

  return { tables, inspectBackupRecords, bytesTo64, bytesFrom64 };
})();

// data/cloud
const V3Cloud = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co",
    PUBLIC = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
    APP_PAGE = "https://syict001.github.io/shoe-inventory/v3-next/", // 验证邮件和重置邮件点开后回到这里
    TABLE = "/__old-vault-disabled",
    IDLE_LIMIT = 3e4, // 连续 30 秒没有任何数据才算断开
    PHOTO_BACKUP_LIMIT = 6e7, // 照片超过约 60 MB 就不放进备份文件，手机会吃不消
    BACKUP_LIMIT = 256 * 1024 * 1024;
  let session = null,
    key = null,
    salt = null,
    revision = 0,
    ready = !1,
    sessionDeadline = 0;
  const enc = new TextEncoder(),
    dec = new TextDecoder(),
    b64 = (bytes) => {
      let chunks = [];
      for (let i = 0; i < bytes.length; i += 16384) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
      return btoa(chunks.join(""));
    },
    unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    rand = (n) => crypto.getRandomValues(new Uint8Array(n));
  async function derive(pass, s) {
    const raw = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", !1, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: s, iterations: 6e5, hash: "SHA-256" },
      raw,
      { name: "AES-GCM", length: 256 },
      !1,
      ["encrypt", "decrypt"],
    );
  }
  async function seal(value, k, s) {
    const iv = rand(12),
      cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(JSON.stringify(value)));
    return { version: 1, salt: b64(s), iv: b64(iv), cipher: b64(new Uint8Array(cipher)) };
  }
  async function open(payload, k) {
    if (payload.version !== 1) throw Error("不支持的加密格式");
    return JSON.parse(
      dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(payload.iv) }, k, unb64(payload.cipher))),
    );
  }
  function apiError(status2, v) {
    const c = (v == null ? void 0 : v.error_code) || (v == null ? void 0 : v.code) || "";
    return c === "invalid_credentials"
      ? "邮箱或登录密码不正确"
      : c === "email_not_confirmed"
        ? "请先验证邮箱"
        : c === "email_address_not_authorized"
          ? "系统还没有开通对外发邮件，请联系管理员。"
          : status2 === 429
            ? "请求过于频繁，请稍后重试"
            : (v == null ? void 0 : v.msg) ||
              (v == null ? void 0 : v.message) ||
              (v == null ? void 0 : v.error_description) ||
              "请求失败 (" + status2 + ")";
  }
  async function readText(response, alive) {
    if (!response.body?.getReader) return response.text();
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let out = "",
      size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out + decoder.decode();
      alive();
      out += decoder.decode(value, { stream: true });
      size += value.length;
      if (size > 3e5) document.dispatchEvent(new CustomEvent("bailing-download", { detail: size }));
    }
  }
  async function req(path2, method = "GET", body, bearer = session == null ? void 0 : session.access_token) {
    if (sessionDeadline && Date.now() >= sessionDeadline && bearer && bearer === session?.access_token)
      throw Error("本次登录已满 1 小时，请重新登录。");
    // 只要还在传数据就不中断；上传看不到进度，按大小给足时间（约每秒 20 KB）。
    const payload = body === void 0 ? void 0 : JSON.stringify(body),
      ctl = appAbortController();
    let timer = setTimeout(() => ctl.abort(), IDLE_LIMIT + (payload ? payload.length / 20 : 0));
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctl.abort(), IDLE_LIMIT);
    };
    try {
      const r = await fetch(API + path2, {
          method,
          headers: {
            apikey: PUBLIC,
            "Content-Type": "application/json",
            ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
            ...(path2.startsWith(TABLE) && method !== "GET" ? { Prefer: "return=representation" } : {}),
          },
          signal: ctl.signal,
          cache: "no-store",
          ...(payload === void 0 ? {} : { body: payload }),
        }),
        raw = await readText(r, alive);
      let v = null;
      try {
        v = raw ? JSON.parse(raw) : null;
      } catch (e2) {
        throw Error("服务器响应异常");
      }
      if (!r.ok) throw Error(apiError(r.status, v));
      return v;
    } catch (err) {
      if (err?.name === "AbortError") throw Error("网络太慢或已经断开，请换个网络再试。");
      if (err instanceof TypeError) throw Error("连不上服务器，请检查网络后再试。");
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  function setSession(v) {
    var _a;
    if (!(v != null && v.access_token) || !((_a = v == null ? void 0 : v.user) != null && _a.id))
      throw Error("登录响应异常");
    if (!sessionDeadline) sessionDeadline = Date.now() + 3600000;
    session = { ...v, expires_at: Date.now() / 1e3 + Number(v.expires_in || 3600) };
  }
  async function signIn(email, password) {
    clear();
    const epoch = precheckEpoch;
    const v = await req("/auth/v1/token?grant_type=password", "POST", { email, password }, "");
    if (epoch !== precheckEpoch) throw Error("登录已结束，请重新登录。");
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  async function signUp(email, password) {
    await req("/auth/v1/signup?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email, password }, "");
  }
  async function requestPasswordReset(email) {
    await req("/auth/v1/recover?redirect_to=" + encodeURIComponent(APP_PAGE), "POST", { email }, "");
  }
  async function refresh(context = sessionIdentity()) {
    requireSession(context);
    const now = Date.now(),
      deadline = context.deadline;
    const expires = 1000 * session.expires_at;
    if (expires < now + 60000 && (expires <= now + 2000 || deadline > now + 60000)) {
      const v = await req(
        "/auth/v1/token?grant_type=refresh_token",
        "POST",
        { refresh_token: session.refresh_token },
        "",
      );
      requireSession(context);
      if (v?.user?.id !== context.owner) throw Error("登录账号已变化");
      setSession(v);
    }
  }
  let relational = null,
    relOwner = null,
    relContext = null,
    opening = null;
  const prefix = "/rest/v1/rpc/inventory_v3_inc_prod_";
  let precheckOwner = null,
    precheckEpoch = 0;
  function sessionIdentity() {
    return { owner: session?.user?.id, epoch: precheckEpoch, deadline: sessionDeadline };
  }
  function requireSession(c) {
    if (!c.owner && !session?.user?.id) throw Error("请先登录");
    if (
      !c.owner ||
      c.owner !== session?.user?.id ||
      c.epoch !== precheckEpoch ||
      c.deadline !== sessionDeadline ||
      Date.now() >= c.deadline
    )
      throw Error("登录已结束，请重新登录。");
  }
  async function currentCall(name, args, context = sessionIdentity()) {
    requireSession(context);
    await refresh(context);
    requireSession(context);
    const bearer = session.access_token;
    const result = await req(prefix + name, "POST", args, bearer);
    requireSession(context);
    return result;
  }
  function activeRelational() {
    const context = sessionIdentity(),
      owner = context.owner;
    requireSession(context);
    if (!relational || relOwner !== owner) {
      relational?.clear();
      relOwner = owner;
      relContext = context;
      relational = RelationalClient(
        owner,
        {
          load: async (revision) =>
            (revision === null && opening?.owner === owner && opening.rows) ||
            currentCall("load", { p_revision: revision }, context),
          save: (revision, id, payload) =>
            currentCall("save", { p_expected: revision, p_write_id: id, p_payload: payload }, context),
          loadAt: (revision) => currentCall("load_at", { p_revision: revision }, context),
          putPhoto: (id, body) => currentCall("photo_put", { p_id: id, p_body: body }, context),
          getPhotos: (ids) => currentCall("photo_get", { p_ids: ids }, context),
        },
        "prod",
      );
    }
    return relational;
  }
  // 登录时已经下载过一次，解锁时直接用，不再下第二遍
  async function status() {
    const owner = session?.user?.id,
      rows = await currentCall("load", { p_revision: null });
    opening = rows ? { owner, rows } : null;
    return !!rows;
  }
  function hasBackupPrecheck() {
    const user = session?.user,
      role = user?.app_metadata?.inventory_role;
    return (
      sessionDeadline > Date.now() &&
      !!user?.id &&
      user.id === precheckOwner &&
      relOwner === user.id &&
      !!relational &&
      !user.is_anonymous &&
      ["prod", undefined].includes(user.app_metadata?.inventory_env) &&
      ["owner", undefined].includes(role)
    );
  }
  async function unlock(pass, confirm) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const data = await activeRelational().unlock(pass, confirm);
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    precheckOwner = owner;
    opening = null; // 打开以后都读最新的
    return data;
  }
  // 解密并核对备份；只读，不写入账套。
  async function readBackup(file, password, current) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const valid = () => current() && epoch === precheckEpoch && owner === session?.user?.id && hasBackupPrecheck();
    let scratch;
    try {
      if (
        !valid() ||
        typeof file !== "string" ||
        file.length > BACKUP_LIMIT ||
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 512
      )
        throw Error();
      const archive = JSON.parse(file);
      if (
        archive?.format !== "bailing-relational-encrypted-v1" ||
        archive.environment !== "prod" ||
        !Number.isSafeInteger(archive.revision) ||
        archive.revision < 1 ||
        archive.revision > 2147483647 ||
        !archive.payload
      )
        throw Error();
      await refresh();
      if (!valid()) throw Error();
      scratch = RelationalClient(
        owner,
        {
          load: async () => archive,
          save: async () => {
            throw Error("只读预检不可保存");
          },
        },
        "prod",
      );
      const data = await scratch.unlock(password, password);
      if (!valid() || data.shops?.length !== 1 || data.shops[0].environment !== "production") throw Error();
      const report = backupValidation.inspectBackupRecords(data, [], "production");
      if (!valid()) throw Error();
      // 服务器上已经没有的照片，从备份里取出来，保存时会重新上传
      const onServer = new Set(await currentCall("photo_ids", {}));
      let lostPhotos = 0;
      for (const row of data.attachments) {
        if (!row.photo_ref || onServer.has(row.photo_ref)) continue;
        const body = archive.photos?.[row.photo_ref];
        if (!body) {
          lostPhotos++;
          continue;
        }
        row.photo = await scratch.openPhoto(row.photo_ref, body);
        delete row.photo_ref;
        delete row.photo_size;
      }
      if (!valid()) throw Error();
      return { report: { revision: archive.revision, ...report, lostPhotos }, data };
    } catch {
      throw Error("备份校验失败：请核对原账号、原账套密码、格式和文件");
    } finally {
      scratch?.clear();
    }
  }

  async function save(data) {
    const context = sessionIdentity();
    await activeRelational().save(data);
    requireSession(context);
  }
  async function sync(onlyChanges = false) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    const data = await activeRelational().sync(onlyChanges);
    if (!owner || owner !== session?.user?.id || epoch !== precheckEpoch || Date.now() >= sessionDeadline)
      throw Error("登录已结束，请重新登录。");
    return data;
  }
  function clear() {
    precheckOwner = null;
    precheckEpoch++;
    document.dispatchEvent(new Event("bailing-backup-session-end"));
    relational?.clear();
    relational = null;
    relOwner = null;
    relContext = null;
    opening = null;
    session = null;
    sessionDeadline = 0;
  }
  function loginDeadline() {
    return sessionDeadline;
  }
  function expireLogin() {
    const bearer = session?.access_token;
    clear();
    if (bearer) void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  // 登录到期只作废这次登录，账套留在内存里；同一账号重新登录后接着用。
  function pauseLogin() {
    const bearer = session?.access_token;
    if (!bearer) return;
    session = { ...session, access_token: "", refresh_token: "" };
    void req("/auth/v1/logout?scope=local", "POST", void 0, bearer).catch(() => {});
  }
  function resumeLogin(v, owner, epoch) {
    if (epoch !== precheckEpoch || !session || session.user.id !== owner) throw Error("登录已结束，请重新登录。");
    if (v?.user?.id !== owner) throw Error("请用刚才的账号登录。");
    sessionDeadline = 0;
    setSession(v);
    if (relContext) relContext.deadline = sessionDeadline;
  }
  async function resumeWithPassword(password) {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(
      await req("/auth/v1/token?grant_type=password", "POST", { email: session?.user?.email, password }, ""),
      owner,
      epoch,
    );
  }
  async function resumeWithPasskey() {
    const owner = session?.user?.id,
      epoch = precheckEpoch;
    resumeLogin(await passkeySession(), owner, epoch);
  }
  async function logout() {
    expireLogin();
  }
  async function changeLoginPassword(current, password) {
    const context = sessionIdentity();
    requireSession(context);
    const email = session.user.email;
    if (!email) throw Error("请先登录");
    let fresh,
      installed = false;
    try {
      fresh = await req("/auth/v1/token?grant_type=password", "POST", { email, password: current }, "");
      requireSession(context);
      if (!fresh?.access_token || fresh.user?.id !== context.owner) throw Error("账号状态已变化，请重新登录。");
      const updated = await req("/auth/v1/user", "PUT", { password, current_password: current }, fresh.access_token);
      requireSession(context);
      const verified = updated?.user || updated;
      if (verified?.id !== context.owner) throw Error("修改未确认，请重新登录核对。");
      setSession({ ...fresh, user: verified });
      installed = true;
    } finally {
      if (!installed && fresh?.access_token && fresh.access_token !== session?.access_token)
        void req("/auth/v1/logout?scope=local", "POST", void 0, fresh.access_token).catch(() => {});
    }
  }

  const ledgerVersion = () => relational?.version() || 0;
  async function warehouse(name, args) {
    const context = sessionIdentity();
    await refresh(context);
    const result = await req("/rest/v1/rpc/inventory_v3_wh_prod_" + name, "POST", args, session.access_token);
    requireSession(context);
    return result;
  }
  const warehouseAccounts = makeWarehouseOwnerApi({
    url: API,
    key: PUBLIC,
    getAccessToken: async () => {
      await refresh();
      return session.access_token;
    },
  });
  // 服务器保留最近 100 次保存前的版本
  async function ledgerHistory() {
    return currentCall("history", {});
  }
  async function readVersion(version) {
    const context = sessionIdentity(),
      data = await activeRelational().readVersion(version);
    requireSession(context);
    return { report: backupValidation.inspectBackupRecords(data, [], "production"), data };
  }
  async function encryptedBackup() {
    const row = await currentCall("load", { p_revision: null });
    if (!row) throw Error("云端资料不存在");
    const photos = {},
      ids = row.payload.rows.attachments.map((x) => x.id);
    let size = 0,
      skipped = 0;
    for (let i = 0; i < ids.length; i += 20) {
      if (size > PHOTO_BACKUP_LIMIT) {
        skipped = ids.length - i;
        break;
      }
      const part = await currentCall("photo_get", { p_ids: ids.slice(i, i + 20) });
      for (const [id, body] of Object.entries(part)) {
        photos[id] = body;
        size += body.length;
      }
    }
    return {
      archive: { format: "bailing-relational-encrypted-v1", environment: "prod", ...row, photos },
      photosSkipped: skipped,
    };
  }
  const photo = (id) => activeRelational().photo(id);
  async function visitList(device, limit = 200) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_list", "POST", { p_device: device, p_limit: limit }));
  }
  async function visitBind(code, device) {
    return (await refresh(), req("/rest/v1/rpc/inventory_v3_visit_bind", "POST", { p_code: code, p_device: device }));
  }
  async function recoverAccount(token) {
    const user = await req("/auth/v1/user", "GET", void 0, token);
    if (!user?.id || !user.email) throw Error("邮件链接无效。");
    return { id: user.id, email: user.email };
  }
  async function recoverPassword(token, account, password) {
    if ((await recoverAccount(token)).id !== account) throw Error("账号不匹配。");
    const result = await req("/auth/v1/user", "PUT", { password }, token);
    if (result?.id !== account) throw Error("无法确认密码已更改。");
    try {
      await req("/auth/v1/logout?scope=local", "POST", void 0, token);
    } catch (_) {}
  }
  async function isVisitDeveloper() {
    const email = String(session?.user?.email || "").toLowerCase();
    if (!email || !crypto.subtle) return false;
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)));
      return (
        Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") ===
        "71d868ac624346d67a0be537d2c6256e2dd0ad76e5925cd3e1ff06c82cbe9ac1"
      );
    } catch (_) {
      return false;
    }
  }
  function canUsePasskeys() {
    return (
      typeof PublicKeyCredential === "function" &&
      window.isSecureContext &&
      !!navigator.credentials?.get &&
      !!navigator.credentials?.create
    );
  }
  function decodePasskeyValue(s) {
    if (typeof s !== "string" || !/^[A-Za-z0-9_-]+=*$/.test(s)) throw Error("通行密钥选项无效");
    const normalized = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")), (x) => x.charCodeAt(0));
  }
  function encodePasskeyValue(v) {
    return btoa(Array.from(new Uint8Array(v), (x) => String.fromCharCode(x)).join(""))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  function passkeyOptions(o, create) {
    if (!o || typeof o.challenge !== "string") throw Error("通行密钥选项无效");
    if ((create ? o.rp?.id : o.rpId) !== "syict001.github.io" || location.hostname !== "syict001.github.io")
      throw Error("通行密钥网址设置不正确。");
    const parse = create
      ? PublicKeyCredential.parseCreationOptionsFromJSON
      : PublicKeyCredential.parseRequestOptionsFromJSON;
    if (typeof parse === "function") return parse.call(PublicKeyCredential, o);
    const p = { ...o, challenge: decodePasskeyValue(o.challenge) };
    if (create) p.user = { ...o.user, id: decodePasskeyValue(o.user?.id) };
    const k = create ? "excludeCredentials" : "allowCredentials";
    if (Array.isArray(o[k])) p[k] = o[k].map((c) => ({ ...c, id: decodePasskeyValue(c.id) }));
    return p;
  }
  function passkeyResponse(c, create) {
    if (!c?.response || c.type !== "public-key") throw Error("没有取得通行密钥。");
    if (typeof c.toJSON === "function") return c.toJSON();
    const r = c.response;
    const response = { clientDataJSON: encodePasskeyValue(r.clientDataJSON) };
    if (create) {
      response.attestationObject = encodePasskeyValue(r.attestationObject);
      if (r.getTransports) response.transports = r.getTransports();
    } else {
      response.authenticatorData = encodePasskeyValue(r.authenticatorData);
      response.signature = encodePasskeyValue(r.signature);
      response.userHandle = r.userHandle ? encodePasskeyValue(r.userHandle) : null;
    }
    return {
      id: c.id,
      rawId: encodePasskeyValue(c.rawId),
      type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults(),
      response,
    };
  }
  async function enrollPasskey() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    await refresh();
    const s = session;
    const p = await req("/auth/v1/passkeys/registration/options", "POST", {}, s.access_token);
    const options = passkeyOptions(p.options, true);
    options.authenticatorSelection = { ...options.authenticatorSelection, userVerification: "required" };
    const credential = await navigator.credentials.create({ publicKey: options });
    if (session?.user?.id !== s.user.id) throw Error("登录账号已切换，请重新操作。");
    const v = await req(
      "/auth/v1/passkeys/registration/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, true) },
      session.access_token,
    );
    if (!v?.id) throw Error("尚未确认通行密钥已保存。");
    return v;
  }
  async function passkeySession() {
    if (!canUsePasskeys()) throw Error("请在支持通行密钥的 Safari 或 Chrome 中打开。");
    const p = await req("/auth/v1/passkeys/authentication/options", "POST", {}, "");
    const options = passkeyOptions(p.options, false);
    options.userVerification = "required";
    const credential = await navigator.credentials.get({ publicKey: options });
    return req(
      "/auth/v1/passkeys/authentication/verify",
      "POST",
      { challenge_id: p.challenge_id, credential: passkeyResponse(credential, false) },
      "",
    );
  }
  async function passkeySignIn() {
    const v = await passkeySession();
    clear();
    setSession(v);
    void req("/rest/v1/rpc/inventory_v3_visit_auth_login", "POST", {}, session.access_token).catch(() => {});
    return session.user;
  }
  return {
    loginDeadline,
    expireLogin,
    pauseLogin,
    resumeWithPassword,
    resumeWithPasskey,
    accountEmail: () => session?.user?.email || "",
    enrollPasskey,
    passkeySignIn,
    canUsePasskeys,
    isVisitDeveloper,
    recoverAccount,
    recoverPassword,
    signIn,
    signUp,
    requestPasswordReset,
    status,
    unlock,
    save,
    sync,
    logout,
    clear,
    visitList,
    visitBind,
    encryptedBackup,
    photo,
    changeLoginPassword,
    hasBackupPrecheck,
    readBackup,
    ledgerHistory,
    ledgerVersion,
    warehouse,
    warehouseAccounts,
    readVersion,
    precheckBackup: async (...input) => (await readBackup(...input)).report,
  };
})();

// data/demo-ledger
const V3Demo = (() => {
  const API = "https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/",
    PUBLIC = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";
  let revision = null;
  async function rpc(name, body) {
    const ctl = appAbortController(),
      timer = setTimeout(() => ctl.abort(), 15e3);
    try {
      const r = await fetch(API + name, {
        method: "POST",
        headers: { apikey: PUBLIC, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: ctl.signal,
      });
      if (!r.ok)
        throw Error(r.status === 429 ? "访问太频繁，请稍后再试" : "体验数据库暂时无法连接（" + r.status + "）");
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }
  function accept(row) {
    if (
      !Number.isSafeInteger(row == null ? void 0 : row.revision) ||
      row.revision < 1 ||
      !row.payload ||
      !TABLES.every((t) => Array.isArray(row.payload[t]))
    )
      throw Error("体验云端资料格式异常");
    return ((revision = row.revision), row.payload);
  }
  async function sync(onlyChanges = !1) {
    const row = await rpc("inventory_v3_guest_read", { p_revision: onlyChanges ? revision : null });
    return (row == null ? void 0 : row.revision) === revision && onlyChanges && row.payload === void 0
      ? null
      : accept(row);
  }
  async function save(data) {
    if (revision === null) throw Error("请先连接体验数据库");
    const current = revision,
      writeId = appRandomUUID();
    if (new TextEncoder().encode(JSON.stringify(data)).length > 3e6) throw Error("体验空间不足，请减少样例图片");
    let result;
    try {
      result = await rpc("inventory_v3_guest_write", { p_expected: current, p_write_id: writeId, p_payload: data });
    } catch (err) {
      try {
        const row = await rpc("inventory_v3_guest_read", { p_revision: null });
        if ((row == null ? void 0 : row.write_id) === writeId) {
          accept(row);
          return;
        }
      } catch (e2) {}
      throw err;
    }
    if ((result == null ? void 0 : result.status) === "conflict")
      throw Error("其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作");
    if ((result == null ? void 0 : result.status) === "rate") throw Error("体验区保存太频繁，请稍后再试");
    if ((result == null ? void 0 : result.status) !== "saved" || result.revision !== current + 1)
      throw Error("体验保存未成功");
    revision = result.revision;
  }
  function clear() {
    revision = null;
  }
  return { sync, save, clear };
})();

// domain/money
const cents = (n) => Math.round(Number(n) * 100),
  yuan = (n) => n / 100,
  sumC = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0),
  fdate = (value) => {
    const t = new Date(value);
    return Number.isNaN(+t)
      ? ""
      : new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Shanghai",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(t);
  };

// app/state
const businessListOrders = new Map();

const ff = (n) => formatFinanceCents(n);

("use strict");

("use strict");

const CASH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const BUSINESS_TIMEZONE = "Asia/Shanghai";

const businessDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: BUSINESS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const readOnlyFinanceState = { tab: "receivables", when: "today", search: "", flowKind: "all", from: "", to: "" };

const readOnlyFinanceTabs = Object.freeze({
  receivables: "客户欠款",
  payables: "待付货款",
  refunds: "待退款",
  unconfirmed: "退款待核",
  flows: "收付流水",
  profit: "毛利",
});

const readOnlyProfitSort = { key: "date", direction: "descending" };

const root = document.getElementById("app"),
  nav = document.getElementById("nav"),
  dlg = document.getElementById("detail");

let d,
  screen = "home",
  mode = "gate",
  saving = !1,
  cloudBlocked = !1;

const receiptListState = { filter: "all", page: 1 };

const monthlyStatementUI = { month: "", side: "customer" };

let navSession = "",
  navState = null,
  navClosePending = null,
  draftTouched = false;

const screenNames = new Set([
  "home",
  "purchase",
  "sale",
  "ship",
  "stock",
  "stockboxes",
  "return",
  "finance",
  "customers",
  "suppliers",
  "records",
]);

let shipFilterKey = "all";

root.addEventListener("input", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

root.addEventListener("change", (ev) => {
  if (ev.isTrusted && ["purchase", "sale"].includes(screen)) draftTouched = true;
});

window.addEventListener("popstate", (ev) => {
  if (mode === "gate" || !navSession) return;
  const previous = navState,
    target = ev.state;
  if (!target || target.shoeNav !== navSession || !screenNames.has(target.screen)) {
    if (previous && screen !== "home") {
      navWrite(previous);
      if (!saving) route("home");
    }
    return;
  }
  const pending = navClosePending;
  navClosePending = null;
  if (
    !saving &&
    !pending &&
    target.screen !== screen &&
    typeof offerSupplierWorkDraftBeforeLeave === "function" &&
    offerSupplierWorkDraftBeforeLeave(() => history.back())
  ) {
    navWrite(previous || navSnapshot());
    return;
  }
  if (saving || (!pending && target.screen !== screen && !mayLeaveDraft())) {
    navWrite(previous || navSnapshot());
    if (saving) appAlert("正在保存，请稍候再返回。");
    return;
  }
  navState = target;
  const wheel = document.getElementById("shoeSelectWheel");
  if (wheel?.open && target.layer !== "wheel") wheel.close();
  const zoom = document.getElementById("textZoom");
  if (zoom?.open && target.layer !== "zoom" && target.layer !== "wheel") zoom.close();
  if (dlg.open && target.layer !== "detail" && target.layer !== "zoom" && target.layer !== "wheel") {
    if (pending === "detail") {
      navWrite(navSnapshot("detail", target.depth + 1));
      return;
    }
    dlg.close();
  }
  if (
    (target.layer === "wheel" && !wheel?.open) ||
    (target.layer === "zoom" && !zoom?.open) ||
    (target.layer === "detail" && !dlg.open)
  ) {
    navWrite({ ...target, layer: "" }, true);
  }
  if (target.screen !== screen) {
    filter = target.filter || "all";
    shipFilterKey = target.shipFilter || "all";
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    route(target.screen, true);
  } else if (screen === "records" && target.filter !== filter) {
    // Closing a picker popped the old URL state, not a user request to restore the old selection.
    if (pending === "wheel") navWrite({ ...target, filter }, true);
    else {
      filter = target.filter || "all";
      render();
    }
  } else if (screen === "ship" && (target.shipFilter || "all") !== shipFilterKey) {
    shipFilterKey = target.shipFilter || "all";
    render();
  } else if (screen === "return" && (target.returnFilter || "pending") !== returnView) {
    returnView = target.returnFilter || "pending";
    returnPageNo = 1;
    render();
  }
});

navigationDialog(dlg, "detail");

const e = (s) =>
    String(s != null ? s : "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    ),
  fmt = (n) => "¥" + money(n).toFixed(2),
  dt = (x) =>
    beijingDateKey(x) ? beijingClock(x).toISOString().slice(0, 19).replace("T", " ") + "（北京时间）" : "日期未记录",
  items = [
    ["home", "⌂", "首页"],
    ["purchase", "↓", "进货"],
    ["sale", "＋", "销售"],
    ["ship", "⇢", "发货"],
    ["stock", "▤", "库存"],
    ["return", "↶", "退货"],
    ["finance", "¥", "对账"],
  ],
  btn = (label2, action, cls = "secondary") =>
    '<button type="button" class="' + cls + '" data-action="' + e(action) + '">' + e(label2) + "</button>";

let loginDeadlineTimer = 0;

const warehouseDesk = { busy: false, enabled: false, version: 0, checkedAt: 0, syncedAt: 0, error: "", problems: [] };

let warehouseSnapshot = null,
  warehouseLoading = false,
  warehouseConfirming = false;

// data/warehouse-auth
const warehouseAuth = (() => {
  function makeWarehouseAuth({ url, key, request = fetch }) {
    let token = "",
      appearanceUid = "";
    async function post(path, body, bearer = "") {
      const response = await request(url + path, {
        method: "POST",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      if (!response.ok) throw Object.assign(new Error("库房请求未通过"), { status: response.status });
      return response.status === 204 ? null : response.json();
    }
    async function login(username, password) {
      const name = username.trim().toLowerCase();
      if (!name || !password) throw Error("请输入用户名和密码。");
      if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)) throw Error("用户名或密码不正确。");
      token = "";
      appearanceUid = "";
      let bearer = "",
        verifiedUid = "";
      try {
        const session = await post("/auth/v1/token?grant_type=password", {
          email: "warehouse-prod." + name + "@accounts.invalid",
          password,
        });
        bearer = session?.access_token;
        verifiedUid = session?.user?.id || "";
        if (!bearer || (await post("/rest/v1/rpc/inventory_v3_wh_prod_session", {}, bearer)) !== true)
          throw Error("denied");
      } catch (e) {
        if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
        throw Error(e.status === 429 ? "尝试次数太多，请稍后重试。" : "无法登录，请核对账号和密码。");
      }
      token = bearer;
      appearanceUid = verifiedUid;
    }
    async function logout() {
      const bearer = token;
      token = "";
      appearanceUid = "";
      if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
    }
    async function rpc(name, args) {
      if (!["read", "ship_logistics", "evidence", "search_logistics"].includes(name)) throw Error("不支持的库房操作。");
      if (!token) throw Error("请重新登录。");
      try {
        return await post("/rest/v1/rpc/inventory_v3_wh_prod_" + name, args, token);
      } catch (error) {
        if ([401, 403].includes(error.status)) {
          await logout();
          throw Error("库房账号已退出，请重新登录。");
        }
        throw error;
      }
    }
    return { login, logout, rpc, active: () => !!token, appearanceUid: () => (token ? appearanceUid : "") };
  }

  return makeWarehouseAuth({
    url: "https://pswtuqtasfkthpahyudq.supabase.co",
    key: "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
  });
})();

const warehouseLogisticsFields = [
  ["carrier", "物流公司", 80],
  ["tracking_no", "物流单号", 80],
  ["freight_fen", "实际运费（元）", 11, "decimal"],
  ["courier_name", "快递员姓名", 60],
  ["courier_phone", "快递员电话", 40, "tel"],
];

const testOwnerApiUrl = "https://pswtuqtasfkthpahyudq.supabase.co",
  testOwnerApiKey = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";

// settings/appearance-store
const appearancePreferences = (() => {
  "use strict";
  const THEMES = Object.freeze(["gray-white", "green", "blue", "minimal-white", "dark"]);
  const DENSITIES = Object.freeze(["compact", "standard", "comfortable"]);
  const FONTS = Object.freeze(["small", "standard", "large"]);
  const FIELDS = Object.freeze(["theme", "density", "font", "followSystem"]);
  const DEFAULTS = Object.freeze({ theme: "gray-white", density: "compact", font: "standard", followSystem: false });
  const NAMESPACE = "bailing_ui_prod_v1";
  const VERSION = 1;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const own = (o, k) => Object.hasOwn(o, k);
  const plain = (o) =>
    !!o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  function freezePrefs(value) {
    return Object.freeze({ ...value });
  }
  function validField(key, value) {
    return key === "theme"
      ? THEMES.includes(value)
      : key === "density"
        ? DENSITIES.includes(value)
        : key === "font"
          ? FONTS.includes(value)
          : key === "followSystem"
            ? typeof value === "boolean"
            : false;
  }
  function parsePatch(input) {
    if (!plain(input)) return null;
    const patch = {};
    // Only own ordinary data properties; never evaluate accessor values.
    for (const key of Reflect.ownKeys(input)) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (
        typeof key !== "string" ||
        !FIELDS.includes(key) ||
        !own(descriptor, "value") ||
        !validField(key, descriptor.value)
      )
        return null;
      patch[key] = descriptor.value;
    }
    return Object.freeze(patch);
  }
  function parsePreferences(input) {
    const value = parsePatch(input);
    return value && FIELDS.every((k) => own(value, k)) ? value : null;
  }
  function normalizePreferences(input) {
    return parsePreferences(input) || DEFAULTS;
  }
  function migrateLegacy(input, { confirmedOwnership = false } = {}) {
    if (!confirmedOwnership || !plain(input)) return DEFAULTS;
    const look = Object.getOwnPropertyDescriptor(input, "look")?.value;
    const size = Object.getOwnPropertyDescriptor(input, "size")?.value;
    const map = Object.freeze({ compact: "small", standard: "standard", large: "large" });
    return freezePrefs({
      ...DEFAULTS,
      theme: look === "windows" ? "blue" : "gray-white",
      font: typeof size === "string" && own(map, size) ? map[size] : DEFAULTS.font,
    });
  }
  function validateScope(scope) {
    if (!plain(scope)) throw TypeError("Invalid appearance identity");
    function take(k) {
      return Object.getOwnPropertyDescriptor(scope, k)?.value;
    }
    const env = take("env"),
      kind = take("kind");
    if (!["prod", "test"].includes(env)) throw TypeError("Invalid appearance environment");
    if (kind === "account") {
      const uid = take("uid");
      if (typeof uid !== "string" || !UUID.test(uid)) throw TypeError("Invalid account UID");
      return Object.freeze({ env, kind, uid: uid.toLowerCase() });
    }
    if (kind === "guest" && env === "test") {
      const sessionId = take("sessionId");
      if (typeof sessionId !== "string" || !UUID.test(sessionId)) throw TypeError("Invalid guest session ID");
      return Object.freeze({ env, kind, sessionId: sessionId.toLowerCase() });
    }
    throw TypeError("Invalid appearance identity");
  }
  function scopeKey(scope) {
    const s = validateScope(scope);
    return ["bailing", "appearance", "v" + VERSION, s.env, s.kind, s.uid || s.sessionId].join(":");
  }
  function resolveAppearance(input, systemDark = false) {
    const p = normalizePreferences(input);
    return Object.freeze({
      ...p,
      effectiveTheme: p.followSystem ? (systemDark ? "dark" : p.theme === "dark" ? DEFAULTS.theme : p.theme) : p.theme,
    });
  }
  function subscribeSystem(matchMedia, onDark) {
    if (typeof matchMedia !== "function") {
      onDark(false);
      return () => {};
    }
    let media;
    try {
      media = matchMedia("(prefers-color-scheme: dark)");
    } catch {
      onDark(false);
      return () => {};
    }
    if (!media) {
      onDark(false);
      return () => {};
    }
    const changed = (event) => onDark(Boolean(event?.matches ?? media.matches));
    changed(media);
    try {
      if (typeof media.addEventListener === "function") {
        media.addEventListener("change", changed);
        return () => {
          try {
            media.removeEventListener("change", changed);
          } catch {}
        };
      }
      if (typeof media.addListener === "function") {
        media.addListener(changed);
        return () => {
          try {
            media.removeListener(changed);
          } catch {}
        };
      }
    } catch {}
    return () => {};
  }
  function createAppearanceController({
    accountStorage,
    guestStorage,
    adapter,
    getAccountUid,
    matchMedia,
    onChange = () => {},
  } = {}) {
    let active = null,
      serial = 0,
      preferences = DEFAULTS,
      systemDark = false,
      revision = 0,
      lastChanged = new Map(),
      dirty = new Set(),
      latestLoad = 0,
      flushJob = null,
      stopSystem = () => {},
      localError = false,
      abort = null;
    const getStore = (scope) => (scope?.kind === "guest" ? guestStorage : accountStorage);
    function scopeAuthorized(scope) {
      if (!scope || scope.kind === "guest") return Boolean(scope);
      try {
        const getter =
          typeof getAccountUid === "function"
            ? () => getAccountUid(scope.env)
            : scope.env === "prod" && typeof adapter?.getActiveUid === "function"
              ? () => adapter.getActiveUid()
              : null;
        const uid = getter?.();
        return typeof uid === "string" && uid.toLowerCase() === scope.uid;
      } catch {
        return false;
      }
    }
    const snapshot = () => {
      const valid = scopeAuthorized(active),
        value = valid ? preferences : DEFAULTS;
      return Object.freeze({
        scope: valid ? active : null,
        epoch: serial,
        preferences: value,
        effective: resolveAppearance(value, valid && systemDark),
        pendingRemote: valid && eligible() && dirty.size > 0,
        dirtyFields: Object.freeze(valid ? [...dirty] : []),
        localError: valid && localError,
      });
    };
    function note() {
      try {
        onChange(snapshot());
      } catch {}
    }
    function persist() {
      if (!scopeAuthorized(active)) return false;
      const store = getStore(active);
      if (!store) {
        localError = true;
        return false;
      }
      try {
        store.setItem(scopeKey(active), JSON.stringify({ schema: VERSION, key: scopeKey(active), preferences }));
        localError = false;
        return true;
      } catch {
        localError = true;
        return false;
      }
    }
    function eligible() {
      return Boolean(active?.env === "prod" && active?.kind === "account");
    }
    function verified(uid) {
      try {
        const current = adapter?.getActiveUid?.();
        return typeof current === "string" && current.toLowerCase() === uid;
      } catch {
        return false;
      }
    }
    function stale(ticket, scope) {
      return serial !== ticket || active !== scope;
    }
    function invalidated(ticket, scope) {
      return stale(ticket, scope) || !scopeAuthorized(scope) || !verified(scope.uid);
    }
    function replaceActive(next) {
      const previous = active;
      serial++;
      latestLoad++;
      flushJob = null;
      try {
        abort?.abort();
      } catch {}
      abort = null;
      try {
        stopSystem();
      } catch {}
      stopSystem = () => {};
      if (previous?.kind === "guest") {
        try {
          getStore(previous)?.removeItem(scopeKey(previous));
        } catch {}
      }
      active = next;
      preferences = DEFAULTS;
      systemDark = false;
      revision = 0;
      dirty = new Set();
      lastChanged = new Map();
      localError = false;
      if (next) {
        try {
          abort = typeof AbortController === "function" ? new AbortController() : null;
        } catch {}
        const store = getStore(next);
        if (store) {
          try {
            const raw = store.getItem(scopeKey(next));
            if (raw !== null && raw !== undefined) {
              const item = JSON.parse(raw);
              const parsed =
                item?.schema === VERSION && item.key === scopeKey(next) ? parsePreferences(item.preferences) : null;
              if (parsed) preferences = parsed;
              else localError = true;
            }
          } catch {
            localError = true;
          }
        }
        const ticket = serial;
        stopSystem = subscribeSystem(matchMedia, (dark) => {
          if (stale(ticket, next)) return;
          if (systemDark === dark) return;
          systemDark = dark;
          note();
        });
      }
      note();
      return snapshot();
    }
    function enter(scope) {
      const next = validateScope(scope);
      if (!scopeAuthorized(next)) {
        replaceActive(null);
        throw Error("Appearance account identity unverified");
      }
      return replaceActive(next);
    }
    function leave() {
      return replaceActive(null);
    }
    function applyPatch(input, { forceAll = false, expectedEpoch } = {}) {
      if (expectedEpoch !== undefined && expectedEpoch !== serial) return result("stale");
      if (!active) throw Error("No active appearance scope");
      if (!scopeAuthorized(active)) {
        replaceActive(null);
        return result("identity-unverified");
      }
      const patch = parsePatch(input);
      if (!patch) throw TypeError("Invalid appearance patch");
      const next = { ...preferences };
      for (const k of FIELDS) {
        if (forceAll || (own(patch, k) && patch[k] !== next[k])) {
          next[k] = patch[k];
          lastChanged.set(k, ++revision);
          if (eligible()) dirty.add(k);
        }
      }
      preferences = freezePrefs(next);
      const localPersisted = persist();
      note();
      return Object.freeze({ status: "applied", localPersisted, ...snapshot() });
    }
    function change(input, { expectedEpoch } = {}) {
      return applyPatch(input, { expectedEpoch });
    }
    function selectTheme(theme, { expectedEpoch } = {}) {
      return applyPatch({ theme, followSystem: false }, { expectedEpoch });
    }
    function reset({ expectedEpoch } = {}) {
      return applyPatch(DEFAULTS, { forceAll: true, expectedEpoch });
    }
    const result = (status, extra = {}) => Object.freeze({ status, ...extra });
    async function loadRemote() {
      if (!eligible()) return result("not-eligible");
      const ticket = serial,
        scope = active,
        loadNumber = ++latestLoad;
      if (!scopeAuthorized(scope) || !verified(scope.uid) || typeof adapter?.load !== "function")
        return result("identity-unverified");
      const started = new Map(lastChanged),
        dirtyAtStart = new Set(dirty);
      try {
        const reply = await adapter.load({ uid: scope.uid, namespace: NAMESPACE, signal: abort?.signal });
        if (invalidated(ticket, scope) || loadNumber !== latestLoad) return result("stale");
        if (!plain(reply) || reply.uid !== scope.uid || !own(reply, "preferences")) return result("invalid-response");
        if (reply.preferences === null) return result("absent");
        const p = parsePreferences(reply.preferences);
        if (!p) return result("invalid-response");
        const next = { ...preferences };
        let applied = [];
        for (const k of FIELDS) {
          if (dirtyAtStart.has(k) || dirty.has(k) || started.get(k) !== lastChanged.get(k)) continue;
          next[k] = p[k];
          applied.push(k);
        }
        preferences = freezePrefs(next);
        const localPersisted = persist();
        note();
        return result("loaded", { applied: Object.freeze(applied), localPersisted });
      } catch {
        return result(invalidated(ticket, scope) || loadNumber !== latestLoad ? "stale" : "remote-error");
      }
    }
    function flushRemote() {
      if (!eligible()) return Promise.resolve(result("not-eligible"));
      const ticket = serial,
        scope = active;
      if (!scopeAuthorized(scope) || !verified(scope.uid) || typeof adapter?.save !== "function")
        return Promise.resolve(result("identity-unverified"));
      if (flushJob && flushJob.ticket === ticket) return flushJob.promise;
      if (!dirty.size) return Promise.resolve(result("clean"));
      const fields = [...dirty],
        versions = new Map(fields.map((k) => [k, lastChanged.get(k)]));
      const changes = Object.freeze(Object.fromEntries(fields.map((k) => [k, preferences[k]])));
      const signal = abort?.signal,
        job = { ticket, promise: null };
      // Defer execution by a microtask so job identity is in place even if adapter throws synchronously.
      job.promise = Promise.resolve()
        .then(async () => {
          if (invalidated(ticket, scope)) return result("stale");
          try {
            const reply = await adapter.save({ uid: scope.uid, namespace: NAMESPACE, changes, signal });
            if (invalidated(ticket, scope)) return result("stale");
            const applied = plain(reply) && reply.uid === scope.uid ? parsePatch(reply.applied) : null;
            if (
              !applied ||
              Object.keys(applied).length !== fields.length ||
              fields.some((k) => !own(applied, k) || applied[k] !== changes[k])
            )
              return result("invalid-response");
            for (const k of fields) if (versions.get(k) === lastChanged.get(k)) dirty.delete(k);
            note();
            return result("saved", { pending: dirty.size > 0 });
          } catch {
            return result(invalidated(ticket, scope) ? "stale" : "remote-error", {
              pending: !stale(ticket, scope) && dirty.size > 0,
            });
          }
        })
        .finally(() => {
          if (flushJob === job) flushJob = null;
        });
      flushJob = job;
      return job.promise;
    }
    return Object.freeze({ enter, leave, change, selectTheme, reset, loadRemote, flushRemote, snapshot });
  }
  return Object.freeze({
    THEMES,
    DENSITIES,
    FONTS,
    FIELDS,
    DEFAULTS,
    NAMESPACE,
    VERSION,
    parsePatch,
    parsePreferences,
    normalizePreferences,
    migrateLegacy,
    validateScope,
    scopeKey,
    resolveAppearance,
    subscribeSystem,
    createAppearanceController,
  });
})();

// settings/setup
const appearanceGuestIdKey = "bailing:appearance:v1:test:guest-session";

let appearanceAccountUid = "",
  appearanceAccountKind = "",
  appearanceActiveGuestKey = "";

const appearanceStorage = (kind) => {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
};

const personalAppearance = appearancePreferences.createAppearanceController({
  accountStorage: appearanceStorage("local"),
  guestStorage: appearanceStorage("session"),
  getAccountUid: () =>
    appearanceAccountKind === "warehouse" ? warehouseAuth.appearanceUid?.() || null : appearanceAccountUid || null,
  matchMedia: typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : undefined,
  onChange: applyAppearance,
});

const appearanceThemes = Object.freeze({
  "gray-white": "苹果经典灰白",
  "green": "清新绿色",
  "blue": "商务蓝色",
  "minimal-white": "极简白色",
  "dark": "深色模式",
});

const managementSymbols = Object.freeze({
  customer: ["#246cce", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
  supplier: ["#a44d13", "M3 9l9-5 9 5-9 5-9-5v7l9 5 9-5V9 M12 14v7"],
  recipient: ["#197a65", "M12 21s6-5 6-10a6 6 0 1 0-12 0c0 5 6 10 6 10z M12 9a2 2 0 1 0 0 4 2 2 0 1 0 0-4"],
  receipt: ["#6960c9", "M6 3h12v18l-3-2-3 2-3-2-3 2V3 M9 8h6 M9 12h6"],
  ticketOrder: ["#6960c9", "M7 5H5v16h14V5h-2 M8 3h8v5H8z M8 12h8 M8 16h5"],
  ticketIntake: ["#197a65", "M4 12h16v8H4z M9 16h6 M12 3v7 M9 7l3 3 3-3"],
  ticketSale: ["#a44d13", "M3 9h10l1 11H2z M5 9V7a3 3 0 0 1 6 0v2 M15 12h7 M19 9l3 3-3 3"],
  ticketPick: ["#246cce", "M6 3h12v18H6z M9 8l1 1 2-2 M14 8h2 M9 13l1 1 2-2 M14 13h2 M9 18h7"],
  ticketShip: [
    "#176785",
    "M2 6h12v11H2z M14 10h4l4 4v3h-8 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M5 3h6",
  ],
  ticketReturn: ["#a63f60", "M9 5 4 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4"],
  money: ["#246cce", "M4 6h16v12H4z M4 10h16 M7 14h4"],
  language: ["#246cce", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-4 4-4 14 0 18 M12 3c4 4 4 14 0 18"],
  help: ["#6960c9", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01"],
  appearance: ["#626d7a", "M4 4h16v12H4z M8 21h8 M12 16v5 M7 8h10 M7 11h7"],
  sound: ["#bc4160", "M4 10h4l5-4v12l-5-4H4z M16 9c2 2 2 4 0 6 M18 7c4 3 4 7 0 10"],
  user: ["#616975", "M4 19c0-4 3-6 8-6s8 2 8 6 M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"],
});

const helpVisibilityKey = "bailing-v3-test-show-help";

const managementLanguages = Object.freeze({ zh: ["zh-CN", "中文"], en: ["en", "English"], ja: ["ja", "日本語"] });

const testManagementScroll = createTestManagementScrollLock(document.body, window);

restoreHelpVisibility(document.body);

testSaleTextSize(document.body);

document.getElementById("sessionPreferences").onclick = openSessionPreferences;

new MutationObserver((records) => {
  if (
    records.some((r) =>
      r.type === "attributes"
        ? r.target.tagName === "DIALOG"
        : [...r.addedNodes, ...r.removedNodes].some(
            (n) => n.nodeType === 1 && (n.matches("dialog") || n.querySelector("dialog")),
          ),
    )
  )
    testManagementScroll.sync();
}).observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true, childList: true });

dlg.addEventListener("close", () => {
  if (!dlg.open) dlg.oncancel = null;
});

// app/sync-loop
const saleTicketPreviewBusy = new WeakSet();

let syncing = !1,
  syncPending = null,
  pendingRefresh = !1,
  stockQuery = emptyStockQuery();

(setInterval(() => syncCloud(!0), 5e3),
  setInterval(() => void warehouseDeskTick(), 2e3),
  document.addEventListener("visibilitychange", () => {
    document.hidden || syncCloud(!0);
  }),
  window.addEventListener("online", () => syncCloud(!0)),
  dlg.addEventListener("close", () => syncCloud(!0)),
  (document.getElementById("account").onclick = async () => {
    if (!(saving || syncing)) {
      if (mode === "preview") {
        if (previewHasRecords() && !appConfirm("试用时录的单没有保存，退出后就没有了。确定退出？")) return;
        try {
          await V3Cloud.logout();
        } catch (err) {}
        authGate();
        return;
      }
      if (mode === "cloud") {
        if (cloudBlocked && !appConfirm("此次操作尚未确认保存，退出前建议同步。仍要退出？")) return;
        try {
          await V3Cloud.logout();
        } catch (e2) {
          V3Cloud.clear();
        }
      }
      authGate();
    }
  }),
  window.addEventListener("beforeunload", (ev) => {
    (saving || previewHasRecords()) && (ev.preventDefault(), (ev.returnValue = ""));
  }));

let cartonColorSerial = 0;

// shared/wheel-sound
const wheelFeedback = (() => {
  // 仅测试版：首次静音，先由店主在管理里开启。
  const key = "shoe-wheel-sound-v2-test";
  let enabled = false,
    ctx = null,
    clickBuffer = null,
    lastTick = -Infinity,
    lastVibration = -Infinity,
    pending = null,
    primed = false,
    resumingAt = -Infinity;
  try {
    enabled = localStorage.getItem(key) === "on";
  } catch (err) {}
  const gestures = new WeakMap(),
    painted = new WeakMap();
  const iosAudio =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const wechatAudio = /MicroMessenger/i.test(navigator.userAgent);
  let audioSessionSaved = null;
  // 只在支持环境音的移动入口播放，不再打开独占播放器。
  function selectAudioRoute() {
    if (!iosAudio && !wechatAudio) return true;
    try {
      const session = navigator.audioSession;
      if (!session || !["auto", "ambient"].includes(session.type)) return false;
      if (session.type === "ambient") return true;
      const previous = session.type;
      session.type = "ambient";
      if (session.type !== "ambient") return false;
      if (audioSessionSaved === null) audioSessionSaved = previous;
      return true;
    } catch (err) {
      return false;
    }
  }
  function openAudio() {
    resumingAt = -Infinity;
  }
  function resetAudioRoute() {
    pending = null;
    const previous = ctx;
    ctx = null;
    clickBuffer = null;
    primed = false;
    if (previous && previous.state !== "closed")
      try {
        Promise.resolve(previous.close()).catch(() => {});
      } catch (err) {}
    if (audioSessionSaved !== null) {
      try {
        if (navigator.audioSession?.type === "ambient") navigator.audioSession.type = audioSessionSaved;
      } catch (err) {}
      audioSessionSaved = null;
    }
  }
  // A steel detent: leading pawl contact, then a tighter notch snap.
  function tickSample(t) {
    if (t < 0 || t >= 0.028) return 0;
    const ring = (u, f, d) => Math.sin(2 * Math.PI * f * u) * Math.exp(-u * d);
    const lead = 0.17 * ring(t, 1560, 850) + 0.21 * ring(t, 3470, 1030) + 0.12 * ring(t, 5280, 1420);
    const u = t - 0.0024;
    const snap =
      u > 0
        ? (1 - Math.exp(-u * 18000)) *
          (0.24 * ring(u, 1130, 540) + 0.25 * ring(u, 2930, 390) + 0.15 * ring(u, 4590, 580))
        : 0;
    return Math.min(1, (0.028 - t) * 260) * ((1 - Math.exp(-t * 19500)) * lead + snap);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetAudioRoute();
  });
  function vibrateTick() {
    if (document.hidden || typeof navigator.vibrate !== "function") return;
    const now = performance.now();
    if (now - lastVibration < 55) return;
    lastVibration = now;
    try {
      navigator.vibrate(8);
    } catch (err) {}
  }
  function playTick() {
    const now = performance.now();
    if (!enabled || wheelAudioSuppressed() || !ctx || ctx.state !== "running" || !clickBuffer || now - lastTick < 30)
      return;
    if ((iosAudio || wechatAudio) && navigator.audioSession?.type !== "ambient") return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = clickBuffer;
      src.connect(ctx.destination);
      src.onended = () => src.disconnect();
      src.start(0);
      lastTick = now;
      return true;
    } catch (err) {}
  }
  function flush() {
    if (!pending) return;
    const saved = pending;
    if (!saved.host.isConnected || !saved.host.closest("dialog[open]") || performance.now() - saved.at > 450) {
      pending = null;
      return;
    }
    if (ctx?.state !== "running") return;
    pending = null;
    tick(saved.host, saved.feedback);
  }
  // 听从系统音频中断；不试图检测来电或读取其他应用的状态。
  function wheelAudioSuppressed() {
    if (document.hidden || ctx?.state === "interrupted") return true;
    try {
      if (navigator.audioSession?.state === "interrupted") return true;
    } catch (err) {}
    return Array.from(document.querySelectorAll("audio,video")).some(
      (media) => !media.paused && !media.ended && !media.muted && media.volume > 0,
    );
  }
  function unlock() {
    if (!enabled || wheelAudioSuppressed() || !selectAudioRoute()) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!ctx || ctx.state === "closed") {
        ctx = new Audio();
        primed = false;
        resumingAt = -Infinity;
        const rate = ctx.sampleRate,
          length = Math.ceil(rate * 0.033);
        clickBuffer = ctx.createBuffer(1, length, rate);
        const a = clickBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          a[i] = tickSample(i / rate);
        }
        ctx.addEventListener("statechange", flush);
      }
      if (!primed)
        try {
          const src = ctx.createBufferSource();
          src.buffer = ctx.createBuffer(1, 128, ctx.sampleRate);
          src.connect(ctx.destination);
          src.onended = () => src.disconnect();
          src.start(0);
          primed = true;
        } catch (err) {}
      if (ctx.state !== "running" && performance.now() - resumingAt > 35) {
        resumingAt = performance.now();
        Promise.resolve(ctx.resume()).then(flush, () => {});
      } else flush();
    } catch (err) {}
  }
  function mark(host, activate) {
    gestures.set(host, performance.now());
    if (activate) unlock();
  }
  function bind(host) {
    ["pointerdown", "touchstart", "wheel"].forEach((type) =>
      host.addEventListener(
        type,
        (ev) => {
          if (ev.isTrusted) mark(host, type === "pointerdown" && ev.pointerType === "mouse");
        },
        { passive: true },
      ),
    );
    ["pointerup", "touchend", "click"].forEach((type) =>
      host.addEventListener(
        type,
        (ev) => {
          if (ev.isTrusted) mark(host, true);
        },
        { capture: true, passive: true },
      ),
    );
    host.addEventListener(
      "keydown",
      (ev) => {
        if (ev.isTrusted && ["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(ev.key))
          mark(host, true);
      },
      true,
    );
  }
  function clear(host) {
    gestures.delete(host);
    if (pending?.host === host) pending = null;
  }
  function tick(host, feedback = true) {
    const now = performance.now();
    if (!enabled || now - (gestures.get(host) ?? -Infinity) > 4000) return;
    if (wheelAudioSuppressed()) {
      pending = null;
      return;
    }
    if (ctx?.state === "running") {
      if (playTick() && feedback) vibrateTick();
      pending = null;
    } else pending = { host, at: now, feedback };
  }
  function soundLabel(b) {
    const lang = document.documentElement.lang;
    const label = b.querySelector("[data-settings-sound-label]");
    if (label) {
      /* 管理文案由统一语言切换刷新；这里仅更新开关状态。 */ b.setAttribute("aria-checked", String(enabled));
    } else {
      b.textContent = lang.startsWith("ja")
        ? enabled
          ? "スクロール音：オン"
          : "スクロール音：オフ"
        : lang.startsWith("en")
          ? enabled
            ? "Scroll sound: on"
            : "Scroll sound: off"
          : enabled
            ? "滚轮音效：开"
            : "滚轮音效：关";
      b.setAttribute("aria-pressed", String(enabled));
    }
  }
  function setupSound(root) {
    root.querySelectorAll("[data-wheel-sound]").forEach((b) => {
      soundLabel(b);
      if (b.dataset.soundBound) return;
      b.dataset.soundBound = "1";
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!ev.isTrusted) return;
        enabled = !enabled;
        pending = null;
        try {
          localStorage.setItem(key, enabled ? "on" : "off");
        } catch (err) {}
        document.querySelectorAll("[data-wheel-sound]").forEach(soundLabel);
        if (!enabled) resetAudioRoute();
      });
    });
    if (!root.dataset.soundCloseBound) {
      root.dataset.soundCloseBound = "1";
      root.addEventListener("close", () => {
        if (!document.querySelector("dialog[open] [data-wheel-sound]")) resetAudioRoute();
      });
    }
  }
  function face(el) {
    const span = document.createElement("span");
    span.className = "wheel-face";
    el.append(span);
    return span;
  }
  function shade(el, d) {
    if (!el) return;
    const f = el.firstElementChild;
    if (!f) return;
    const mag = Math.min(3, Math.abs(d));
    const angle = Math.max(-12, Math.min(12, -d * 5));
    const scale = 1 - mag * 0.014;
    const opacity = Math.max(0.61, 1 - mag * 0.13);
    const trans = "perspective(360px) rotateX(" + angle.toFixed(1) + "deg) scale(" + scale.toFixed(3) + ")";
    if (f.style.transform !== trans) f.style.transform = trans;
    const alpha = opacity.toFixed(3);
    if (f.style.opacity !== alpha) f.style.opacity = alpha;
  }
  function paint(host, at, count, step) {
    const pos = host.scrollTop / step,
      used = new Set(),
      from = Math.max(0, Math.floor(pos) - 4),
      to = Math.min(count - 1, Math.ceil(pos) + 4);
    for (let i = from; i <= to; i++) {
      const el = at(i);
      if (el) {
        used.add(el);
        shade(el, i - pos);
      }
    }
    for (const el of painted.get(host) || []) if (!used.has(el)) shade(el, 4);
    painted.set(host, used);
  }
  function qtyPaint(host, cells, step = 33) {
    const pos = host.scrollTop / step;
    cells.forEach((el) => {
      if (!el.hidden) shade(el, Number(el.dataset.wheelValue) - pos);
    });
  }
  return { openAudio, bind, clear, tick, setupSound, face, paint, qtyPaint };
})();

// pages/purchase-party-picker
let stockDetailsOpen = false;

const basePartyPicker = partyPicker,
  baseWirePartyPicker = wirePartyPicker;

partyPicker = function (buy) {
  if (!buy) return basePartyPicker(false);
  return (
    '<div class="party-picker purchase-party-picker"><div class="purchase-supplier-current"><label for="partyInput">供货商</label>' +
    '<input id="partyInput" name="party" required autocomplete="off" maxlength="120" placeholder="点选供货商，或手填名称">' +
    '<button type="button" class="secondary" data-purchase-supplier-history disabled>交易记录</button></div>' +
    '<div class="purchase-supplier-bar"><div data-purchase-suppliers role="group" aria-label="选择供货商"></div></div>' +
    "</div>"
  );
};

wirePartyPicker = function (form, buy) {
  if (!buy) return baseWirePartyPicker(form, false);
  const input = form.elements.party,
    host = form.querySelector("[data-purchase-suppliers]"),
    history = form.querySelector("[data-purchase-supplier-history]");
  // 订货可向尚无库存的现有供货商下单；停用的仍不供选择。
  const all = orderedSuppliers(d.suppliers),
    suppliers = all.filter((p) => !p.inactive_at);
  const showOther = typeof saleSupplierShortcut === "function"; // 测试版才加载供货商分组。
  const shortcuts = showOther ? suppliers.filter((p) => saleSupplierShortcut(p.id, p.name)) : suppliers;
  // 进货标签使用已登记的完整名称，不改变原有顺序、ID 或回填逻辑。
  const byId = new Map(suppliers.map((s) => [String(s.id), s]));
  host.classList.add("supplier-picker-shared");
  host.innerHTML = supplierPickerMarkup(
    "purchase",
    shortcuts.map((p) => ({ id: p.id, name: p.name })),
    showOther
      ? '<button type="button" class="secondary supplier-picker-other" data-purchase-supplier-other aria-haspopup="dialog" aria-label="其他供应商">其他 ▾</button>'
      : "",
  );
  if (!showOther && !suppliers.length) host.innerHTML = '<small class="meta">没有可选供货商，可手填名称。</small>';
  // 独立隐藏选项只用于现有滚轮，不改变收集与保存原有供货商名称的控件。
  const picker = document.createElement("select");
  picker.hidden = true;
  picker.setAttribute("aria-hidden", "true");
  if (showOther) host.append(picker);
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

// pages/form-events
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

// pages/list-state
let matrixFacetLedger = null,
  matrixFacetIndex = new Map();

const matrixField = (row, name) => row.querySelector("[name=" + name + "]");

const matrixScope = (row) =>
  ["sale_model", "supplier_id", "sale_color", "condition"].map((n) => matrixField(row, n).value);

const matrixOption = (el, value) => {
  if (value && ![...el.options].some((x) => x.value === value)) el.add(new Option(value, value));
  el.value = value;
};

let customerListFilter = "all";

let supplierListFilter = "all";

const customerStarOrderSteps = [3, 10, 25, 50],
  customerStarAmountSteps = [100000, 500000, 1500000, 5000000];

const partyPageState = { customers: 0, suppliers: 0 };

const WAREHOUSE_PICKING_STAMP = "出库专用章";

const WAREHOUSE_PICKING_FONT = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';

let returnView = "pending",
  returnPageNo = 1;

let filter = "all";

const recordDateKey = beijingDateKey;
