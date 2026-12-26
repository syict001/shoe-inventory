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
  const bytes = (s) => {
    const raw = atob(s),
      out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  };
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
  const aesKey = (raw) => crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  // 恢复码就是账本钥匙本身，换成字母数字写出来，后面带 3 个校验字节，抄错能认出来。只交给店主，不存服务器
  const CODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const checksum = async (raw) => new Uint8Array(await crypto.subtle.digest("SHA-256", raw)).subarray(0, 3);
  async function writeCode(raw) {
    let bits = "";
    for (const x of [...raw, ...(await checksum(raw))]) bits += x.toString(2).padStart(8, "0");
    return bits
      .match(/.{5}/g)
      .map((x) => CODE[parseInt(x, 2)])
      .join("")
      .match(/.{4}/g)
      .join("-");
  }
  // 从贴进来的文字里找恢复码，整封邮件贴进来也行；找不到就是普通密码
  async function readCode(input) {
    for (const [found] of input.toUpperCase().matchAll(/[A-Z2-7]{4}(?:[-\s]*[A-Z2-7]{4}){13}/g)) {
      const bits = [...found.replace(/[-\s]/g, "")].map((x) => CODE.indexOf(x).toString(2).padStart(5, "0")).join(""),
        all = Uint8Array.from(bits.match(/.{8}/g), (x) => parseInt(x, 2)),
        raw = all.slice(0, 32),
        check = await checksum(raw);
      if (check.every((x, i) => x === all[32 + i])) return raw;
    }
    return null;
  }
  const accountKey = async (password, salt) => aesKey(await keyBytes(password, salt));
  const openingKey = async (input, salt) => {
    const raw = await readCode(input);
    return raw ? aesKey(raw) : accountKey(input, salt);
  };
  async function keyBytes(password, salt) {
    insist(typeof password === "string" && password.length >= 12, "账套加密密码至少 12 位");
    const saltBytes = bytes(salt);
    insist(saltBytes.length === 16, "账套盐无效");
    const raw = await crypto.subtle.importKey("raw", utf.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: saltBytes, iterations: 600000, hash: "SHA-256" },
      raw,
      256,
    );
    return new Uint8Array(bits);
  }
  const aad = (owner, revision, t, id2, refs = []) =>
    utf.encode(JSON.stringify(["shoe-secure-records-v1", owner, revision, t, id2, refs]));
  const seal = (value, key, additionalData) => sealText(JSON.stringify(value), key, additionalData);
  async function sealText(plain, key, additionalData) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, utf.encode(plain));
    return [b64(iv), b64(new Uint8Array(cipher))].join(".");
  }
  const open = async (value, key, additionalData) => JSON.parse(await openText(value, key, additionalData));
  async function openText(value, key, additionalData) {
    const [i, c, ...extra] = value.split(".");
    insist(i && c && !extra.length, "无效的加密资料");
    return text.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(i), additionalData }, key, bytes(c)));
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
  // 清单记着每张表有哪些记录、各是第几版写的。每 100 条一段，单独加密存成 manifest_parts 的记录，
  // 开一张单只重传末尾几段；总清单里只留每一段的版本。
  const PARTS = "manifest_parts",
    PART_SIZE = 100;
  function splitManifest(order, revs) {
    const parts = [];
    for (const t of tables)
      for (let i = 0; i * PART_SIZE < order[t].length; i++) {
        const cut = (list) => list.slice(i * PART_SIZE, (i + 1) * PART_SIZE);
        parts.push({ t, id: t + "." + i, plain: JSON.stringify([cut(order[t]), cut(revs[t])]) });
      }
    return parts;
  }
  async function joinManifest(owner, root, payload, key, base, fromCache) {
    const rows = new Map((payload.rows[PARTS] || []).map((r) => [r.id, r])),
      kept = new Map(),
      order = {},
      revs = {};
    for (const t of tables) {
      insist(Array.isArray(root.parts[t]), "账套清单不完整");
      const parts = await Promise.all(
        root.parts[t].map(async (rev, i) => {
          const x = t + "." + i,
            row = rows.get(x),
            old = base[PARTS]?.get(x);
          if (!row) {
            insist(payload.since > 0 && old && old.rev === rev && rev <= payload.since, "账套清单不完整");
            return [x, old];
          }
          rows.delete(x);
          insist(row.rev === rev, "账套清单版本不符");
          return [x, { plain: await openText(row.body, key, aad(owner, rev, PARTS, x)), rev }];
        }),
      );
      order[t] = [];
      revs[t] = [];
      for (const [x, part] of parts) {
        kept.set(x, part);
        const [ids, versions] = JSON.parse(part.plain);
        order[t].push(...ids);
        revs[t].push(...versions);
      }
    }
    insist(fromCache || !rows.size, "账套清单重复");
    if (fromCache) payload.rows[PARTS] = (payload.rows[PARTS] || []).filter((r) => kept.has(r.id));
    return { manifest: { order, revs, extras: root.extras }, kept };
  }
  // base 记住云端每条记录的内容和写入版本；只加密并上传和 base 不同的记录。
  async function encryptChanges(owner, revision, data, base, key, salt) {
    insist(id(owner) && Number.isSafeInteger(revision) && revision >= 1, "账套版本无效");
    const manifest = readManifest(data),
      known = Object.fromEntries(tables.map((t) => [t, new Set(manifest.order[t])])),
      next = {},
      upserts = {},
      deletes = {},
      counts = {},
      revs = {};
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
      revs[t] = manifest.order[t].map((x) => next[t].get(x).rev);
    }
    const root = { extras: manifest.extras, parts: Object.fromEntries(tables.map((t) => [t, []])) },
      changedParts = [];
    next[PARTS] = new Map();
    for (const { t, id: x, plain } of splitManifest(manifest.order, revs)) {
      const old = base[PARTS]?.get(x),
        part = old?.plain === plain ? old : { plain, rev: revision };
      if (part !== old)
        changedParts.push({ id: x, links: {}, body: await sealText(plain, key, aad(owner, revision, PARTS, x)) });
      next[PARTS].set(x, part);
      root.parts[t].push(part.rev);
    }
    const goneParts = [...(base[PARTS]?.keys() ?? [])].filter((x) => !next[PARTS].has(x));
    if (changedParts.length) upserts[PARTS] = changedParts;
    if (goneParts.length) deletes[PARTS] = goneParts;
    counts[PARTS] = next[PARTS].size;
    const payload = {
      version: 2,
      salt,
      manifest: await seal(root, key, aad(owner, revision, "manifest", "manifest")),
      upserts,
      deletes,
      counts,
    };
    return { payload, base: next };
  }
  // 兼容旧的整包格式（version 1）。新格式里没有返回的记录，用本机已核对过的同一版本补上。
  // fromCache：本机留存的旧密文加上变动，里面可能还有已删除的记录，按清单去掉。
  async function decryptRecords(owner, revision, payload, key, base = {}, fromCache = false) {
    insist(
      [1, 2].includes(payload?.version) && object(payload.rows) && Number.isSafeInteger(revision) && revision >= 1,
      "无效的分表资料",
    );
    const root = await open(payload.manifest, key, aad(owner, revision, "manifest", "manifest")).catch((err) => {
      err.wrongKey = true;
      throw err;
    });
    insist(object(root?.extras) && (object(root.parts) || object(root.order)), "账套清单不完整");
    const next = {};
    let manifest = root; // 没分段的旧清单照样能读，下次保存就换成分段的
    if (root.parts) {
      const joined = await joinManifest(owner, root, payload, key, base, fromCache);
      manifest = joined.manifest;
      next[PARTS] = joined.kept;
    }
    const data = { ...manifest.extras };
    for (const t of tables) {
      const order = manifest.order[t],
        revs = manifest.revs ? manifest.revs[t] : order?.map(() => revision);
      insist(
        Array.isArray(payload.rows[t]) && Array.isArray(order) && Array.isArray(revs) && revs.length === order.length,
        "账套记录缺少或重复",
      );
      const rows = new Map(payload.rows[t].map((r) => [r.id, r]));
      insist(rows.size === payload.rows[t].length, "账套记录缺少或重复");
      if (fromCache) {
        const listed = new Set(order);
        for (const x of [...rows.keys()]) if (!listed.has(x)) rows.delete(x);
        payload.rows[t] = [...rows.values()];
      }
      data[t] = [];
      next[t] = new Map();
      // 一次解 400 条，比一条一条等快得多
      const plains = new Map(),
        list = order.map((x) => rows.get(x)).filter(Boolean);
      for (let at = 0; at < list.length; at += 400)
        await Promise.all(
          list.slice(at, at + 400).map(async (r) => {
            insist(object(r.links), "账套记录版本不符");
            plains.set(r, await openText(r.body, key, aad(owner, r.rev ?? revision, t, r.id, refList(t, r.links))));
          }),
        );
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
        const plain = plains.get(record),
          decoded = JSON.parse(plain);
        insist(
          decoded.id === id2 &&
            JSON.stringify(refList(t, ref(t, decoded))) === JSON.stringify(refList(t, record.links)),
          "账套关联校验失败",
        );
        data[t].push(decoded);
        next[t].set(id2, { plain, rev });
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
      async unlock(password, confirm, saved = null) {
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
        const candidate = saved?.salt === current.payload.salt ? saved.key : await openingKey(password, current.payload.salt);
        checkGeneration(g);
        const { data, base: loaded } = await decryptRecords(
          domain,
          current.revision,
          current.payload,
          candidate,
          {},
          current.fromCache,
        );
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
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey, base, current.fromCache);
        } catch (err) {
          if (!onlyChanges) throw err;
          current = await full(); // 变动和本机对不上时，整本重读一次
          checkGeneration(g);
          if (!current) throw Error("云端账套不存在");
          opened = await decryptRecords(domain, current.revision, current.payload, activeKey, {}, current.fromCache);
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
        const { data } = await decryptRecords(domain, old.revision, old.payload, key, base);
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
      unlockKey: () => ({ key, salt }),
      // 用数据加密密码算出恢复码；先确认它真能打开这本账
      async recoveryCode(password) {
        if (!key) throw Error("请先解锁账套");
        const g = generation,
          raw = (await readCode(password)) || (await keyBytes(password, salt)),
          extra = utf.encode("recovery-check"),
          sample = await sealText("ok", await aesKey(raw), extra);
        checkGeneration(g);
        try {
          await openText(sample, key, extra);
        } catch (err) {
          throw Object.assign(Error("数据加密密码不对。请勾「显示密码」核对，不要填成登录密码。"), { wrongKey: true });
        }
        return writeCode(raw);
      },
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

  secureClient.tables = tables;
  return secureClient;
})();
