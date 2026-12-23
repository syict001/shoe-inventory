"use strict";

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
  async function encryptRecords(owner, revision, data, key, salt) {
    insist(id(owner) && Number.isSafeInteger(revision) && revision >= 1, "账套版本无效");
    insist(
      tables.every((t) => Array.isArray(data?.[t])) &&
        data.shops.length === 1 &&
        data.shops[0].environment === "production",
      "只允许正式单档口数据",
    );
    const manifest = {
        order: {},
        extras: Object.fromEntries(Object.entries(data).filter(([n]) => !tables.includes(n))),
      },
      rows = {};
    for (const t of tables) {
      manifest.order[t] = data[t].map((r) => r.id);
      insist(
        manifest.order[t].every(id) && new Set(manifest.order[t]).size === manifest.order[t].length,
        t + " 有无效或重复编号",
      );
    }
    for (const t of tables) {
      rows[t] = [];
      for (const r of data[t]) {
        const links = ref(t, r);
        for (const k of keys(t)) {
          const target = links[k];
          insist(target === null || manifest.order[edges[t][k]].includes(target), t + " 缺少关联记录");
        }
        rows[t].push({ id: r.id, links, body: await seal(r, key, aad(owner, revision, t, r.id, refList(t, links))) });
      }
    }
    return {
      version: 1,
      salt,
      manifest: await seal(manifest, key, aad(owner, revision, "manifest", "manifest")),
      rows,
    };
  }
  async function decryptRecords(owner, revision, payload, key) {
    insist(
      payload?.version === 1 && object(payload.rows) && Number.isSafeInteger(revision) && revision >= 1,
      "无效的分表资料",
    );
    const manifest = await open(payload.manifest, key, aad(owner, revision, "manifest", "manifest"));
    insist(object(manifest?.order) && object(manifest.extras), "账套清单不完整");
    const data = { ...manifest.extras };
    for (const t of tables) {
      insist(
        Array.isArray(payload.rows[t]) &&
          Array.isArray(manifest.order[t]) &&
          payload.rows[t].length === manifest.order[t].length,
        "账套记录缺少或重复",
      );
      const rows = new Map(payload.rows[t].map((r) => [r.id, r]));
      const originals = [];
      for (const id2 of manifest.order[t]) {
        const record = rows.get(id2);
        insist(record && object(record.links), "账套记录缺少");
        rows.delete(id2);
        const decoded = await open(record.body, key, aad(owner, revision, t, id2, refList(t, record.links)));
        insist(
          decoded.id === id2 &&
            JSON.stringify(refList(t, ref(t, decoded))) === JSON.stringify(refList(t, record.links)),
          "账套关联校验失败",
        );
        originals.push(decoded);
      }
      data[t] = originals;
    }
    insist(data.shops?.length === 1 && data.shops[0].environment === "production", "账套类型无效");
    return data;
  }

  // Transport takes only auth-bound functions; it is never given the passphrase
  // or plaintext data. There is deliberately no fallback to the old vault.
  function secureClient(owner, transport, environment) {
    if (!["test", "prod"].includes(environment)) throw Error("账套环境无效");
    const domain = environment + ":" + owner;
    let key = null,
      salt = null,
      revision = 0,
      pending = false,
      generation = 0;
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
        const data = await decryptRecords(domain, current.revision, current.payload, candidate);
        checkGeneration(g);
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
          const ciphertext = await encryptRecords(domain, next, data, key, salt);
          checkGeneration(g);
          if (key !== activeKey) throw Error("账号已锁定");
          let result;
          try {
            result = await transport.save(prev, writeId, ciphertext);
          } catch (err) {
            checkGeneration(g);
            const r = await transport.load(null);
            checkGeneration(g);
            if (!r || r.write_id !== writeId || r.revision !== next) throw err;
            result = { status: "saved", revision: next };
          }
          if (result?.status !== "saved" || result.revision !== next) throw Error("其他设备已更新，请重新读取后再保存");
          if (key !== activeKey) throw Error("账号已锁定");
          revision = next;
        } finally {
          pending = false;
        }
      },
      async sync(onlyChanges = true) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          activeKey = key,
          current = await transport.load(onlyChanges ? revision : null);
        checkGeneration(g);
        if (current?.same) return null;
        if (!current) throw Error("云端账套不存在");
        const data = await decryptRecords(domain, current.revision, current.payload, activeKey);
        checkGeneration(g);
        revision = current.revision;
        return data;
      },
      clear() {
        generation++;
        key = null;
        salt = null;
        revision = 0;
      },
    };
  }

  return secureClient;
})();
