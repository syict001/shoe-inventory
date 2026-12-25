// 每个按钮都要有固定编号，而且登记在清单里（src/data/usage-buttons.js）。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../src/", import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), "utf8");
const files = fs.readdirSync(root, { recursive: true }).map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => (f.endsWith(".js") || f === "index.html") && !f.startsWith("shop/") && f !== "pages/mall.js"); // 客户商城搁置，不统计
const { list, retired, screens } = vm.runInNewContext(read("data/usage-buttons.js") + ";({list:USAGE_LIST,retired:USAGE_RETIRED,screens:USAGE_SCREENS})");
const ids = (text) => text.trim().split("\n").filter(Boolean).map((l) => l.split("|")[0]);
const known = ids(list), old = ids(retired);
// 编号后半截由固定选项拼出来的
const PREFIXES = ["nav.", "home.tile-", "finance.when-", "finance.tab-", "opening.tab-", "return.filter-", "tickets.", "saleTicket."];

test("清单没有重复，写法正确", () => {
  const all = [...known, ...old];
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), []);
  for (const line of (list + retired).split("\n").filter(Boolean)) assert.match(line, /^[a-z][A-Za-z]{0,30}\.[A-Za-z0-9-]{1,40}\|[^|*]+\*?$/);
  assert.deepEqual([...new Set(all.map((x) => x.split(".")[0]))].filter((x) => !screens[x]), [], "画面没有名称");
});

test("每个按钮都有编号", () => {
  const missing = [];
  const skip = { "app/state.js": 1, "settings/management.js": 1 }; // btn 和 managementLine 自己的定义
  for (const f of files) {
    const text = read(f), at = (i) => `${f}:${text.slice(0, i).split("\n").length}`;
    const bare = [...text.matchAll(/<(?:button|summary)(?=[\s>])(?! data-use=)/g)];
    if (bare.length !== (skip[f] ?? 0)) missing.push(...bare.map((m) => at(m.index)));
    for (const m of text.matchAll(/(?<![\w.])(btn|managementLine)\((?!name,fn)\s*([^,]*)/g)) {
      const mall = m[2] === '""' && f === "settings/management.js"; // 商城的两行
      const forward = f === "settings/management.js" && m[2] === "use";
      if (f !== "runtime/ticket-settings.js" && !mall && !forward && !/"[a-z][A-Za-z]*\./.test(m[2])) missing.push(at(m.index));
    }
    // 用代码新建的按钮，后面几行里要写 dataset.use
    for (const m of text.matchAll(/(?:createElement|\bel|\bnode)\("(?:button|summary)"/g))
      if (!/dataset\.use ?=/.test(text.slice(m.index, m.index + 900)) && f !== "shared/wheel.js") missing.push(at(m.index)); // 滚轮等于下拉框
  }
  assert.deepEqual(missing, [], "这些按钮没有编号");
});

test("代码和清单对得上", () => {
  const text = files.filter((f) => f !== "data/usage-buttons.js").map(read).join("\n");
  const used = new Set([
    ...[...text.matchAll(/data-use=\\?"?([a-z][A-Za-z]*\.[A-Za-z0-9-]+)(?=["\s>])/g)].map((m) => m[1]),
    ...[...text.matchAll(/dataset\.use ?= ?"([a-z][A-Za-z]*\.[A-Za-z0-9-]+)"/g)].map((m) => m[1]),
    ...[...text.matchAll(/(?:btn|managementLine|button|press)\(\s*"([a-z][A-Za-z]*\.[A-Za-z0-9-]+)"/g)].map((m) => m[1]),
    ...[...text.matchAll(/\? "([a-z][A-Za-z]*\.[A-Za-z0-9-]+)" : "([a-z][A-Za-z]*\.[A-Za-z0-9-]+)"/g)].flatMap((m) => [m[1], m[2]]),
  ].filter((x) => screens[x.split(".")[0]]));
  assert.deepEqual([...used].filter((x) => !known.includes(x)), [], "代码里有、清单里没有");
  const open = known.filter((x) => !used.has(x) && !PREFIXES.some((p) => x.startsWith(p)) && !x.endsWith(".supplierChoice"));
  assert.deepEqual(open, [], "清单里有、代码里没有：按钮删掉了就移到 USAGE_RETIRED");
});
