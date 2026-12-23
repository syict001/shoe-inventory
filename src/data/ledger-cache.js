"use strict";

// 把云端账套的密文留一份在本机，下次打开只下载变动。
// 只存服务器给的加密内容，不存密码，也不存解密后的资料；读不到或对不上就照常整本下载。
const ledgerCache = (() => {
  const NAME = "bailing-ledger-cache",
    WAIT = 3000; // 浏览器偶尔会卡住本机存储，最多等 3 秒
  const limited = (work) =>
    Promise.race([work.catch(() => null), new Promise((done) => setTimeout(() => done(null), WAIT))]);
  function openStore() {
    return new Promise((done, fail) => {
      const request = indexedDB.open(NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("ledger");
      request.onsuccess = () => done(request.result);
      request.onerror = request.onblocked = () => fail(request.error || Error("本机存储不可用"));
    });
  }
  async function run(kind, work) {
    const store = await openStore();
    try {
      return await new Promise((done, fail) => {
        const task = store.transaction("ledger", kind),
          request = work(task.objectStore("ledger"));
        task.oncomplete = () => done(request?.result ?? null);
        task.onerror = task.onabort = () => fail(task.error || Error("本机存储不可用"));
      });
    } finally {
      store.close();
    }
  }
  return {
    async read(owner) {
      const row = await limited(run("readonly", (store) => store.get(owner)));
      return Number.isSafeInteger(row?.revision) && row.payload?.version === 2 ? row : null;
    },
    // 一台设备只留当前账号这一份；存不下就算了，不影响使用
    write(owner, row) {
      return run("readwrite", (store) => {
        store.clear();
        return store.put(row, owner);
      }).catch(() => null);
    },
    drop: (owner) => limited(run("readwrite", (store) => store.delete(owner))),
    // 把云端给的变动合到本机这份上。已删除的记录解锁时按清单去掉。
    merge(saved, fresh) {
      if (fresh.same) return { row: saved, changes: 0 };
      if (!(fresh.payload.since > 0) || fresh.payload.since !== saved.revision) return null; // 云端给的是整本
      const rows = {};
      let changes = 0;
      for (const [t, list] of Object.entries(fresh.payload.rows)) {
        const all = new Map((saved.payload.rows[t] || []).map((r) => [r.id, r]));
        for (const r of list) all.set(r.id, r);
        rows[t] = [...all.values()];
        changes += list.length;
      }
      return { row: { ...fresh, payload: { ...fresh.payload, since: 0, rows } }, changes };
    },
  };
})();
