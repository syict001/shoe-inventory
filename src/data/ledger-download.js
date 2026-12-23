"use strict";

// 整本下载：小账套一次取完；大账套分页取，断了只重试那一页，不会因为单据多就超时打不开。
// 取的过程中别的设备又存了单也没关系，最后再取一次变动补齐。
function makeLedgerDownload({
  start,
  page,
  load,
  progress,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)),
}) {
  const PAGE = 2000,
    SMALL = 3000,
    TRIES = 4;
  async function patient(work) {
    for (let i = 1; ; i++)
      try {
        return await work();
      } catch (err) {
        if (i === TRIES || /登录/.test(err?.message || "")) throw err;
        await wait(700 * i);
      }
  }
  return async function whole() {
    const head = await patient(start);
    if (!head) return null;
    const total = Object.values(head.counts).reduce((n, x) => n + x, 0);
    if (total <= SMALL) return load(null);
    const rows = {},
      waiting = Object.keys(head.counts).filter((t) => {
        rows[t] = [];
        return head.counts[t] > 0;
      });
    let done = 0;
    progress(0);
    async function work() {
      for (let t = waiting.shift(); t; t = waiting.shift())
        for (let after = "", more = true; more;) {
          const part = await patient(() => page(t, after, PAGE));
          rows[t].push(...part);
          done += part.length;
          progress(Math.min(99, Math.floor((done / total) * 100)));
          more = part.length === PAGE;
          if (more) after = part.at(-1).id;
        }
    }
    await Promise.all([work(), work(), work()]);
    const saved = {
        revision: head.revision,
        write_id: head.write_id,
        payload: { version: 2, since: 0, salt: head.salt, manifest: head.manifest, rows },
      },
      merged = ledgerCache.merge(saved, await patient(() => load(head.revision)));
    return merged && { ...merged.row, fromCache: true };
  };
}
