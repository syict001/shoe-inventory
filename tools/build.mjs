// 把 src/ 打包成 v3-next/（德国库）和 v3-tokyo/（东京库）。用法：node tools/build.mjs [输出目录]
// 两个网址用同一份源码，东京版只换下面 TOKYO 里列出的地方。
// 只用 Node 自带功能，不需要安装依赖。每次先清空输出目录，不会留下旧文件。
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const self = fileURLToPath(import.meta.url);
if (!process.argv[2]) {
  for (const name of ["v3-next", "v3-tokyo"]) execFileSync(process.execPath, [self, name], { stdio: "inherit" });
  process.exit();
}
const out = path.resolve(root, process.argv[2]);
if (!["v3-next", "dist", "v3-tokyo", "dist-tokyo"].includes(path.basename(out))) throw Error("为避免误删，输出目录只能叫 v3-next、v3-tokyo、dist 或 dist-tokyo。");
const tokyo = path.basename(out).endsWith("-tokyo");

const GERMANY = ["https://pswtuqtasfkthpahyudq.supabase.co", "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S"];
const TOKYO = {
  server: ["https://gyetpewkngwpcpckcfex.supabase.co", "sb_publishable_lqAjpkJ_e5ti9t7S-8q7XA_Ax7xIWJu"],
  edits: {
    "data/cloud.js": [["/shoe-inventory/v3-next/", "/shoe-inventory/v3-tokyo/"]],
    // 两个网址同域名、账号编号也一样，本机缓存必须分开，否则会把两边的账拼在一起
    // 店主确认的票头店名和电话，只给这一个账号做初始值，在「账票管理 → 销售单」里能改
    "tickets/seal-and-types.js": [['SALE_TICKET_FIRST_ACCOUNT = ""', 'SALE_TICKET_FIRST_ACCOUNT = "4525c9442db361fe27e08e3c757f6dba58ea2a8d0d6b7b718be88f67792543d1"'], ['SALE_TICKET_FIRST_SHOP = ""', 'SALE_TICKET_FIRST_SHOP = "百玲鞋业0732档口"'], ['SALE_TICKET_FIRST_PHONES = ""', 'SALE_TICKET_FIRST_PHONES = "档口电话：15793632512\\n库房电话：15604033517"']],
    "data/ledger-cache.js": [['"bailing-ledger-cache"', '"bailing-ledger-cache-tokyo"']],
    "data/remember.js": [['"bailing-remember"', '"bailing-remember-tokyo"']],
    // 按钮统计只认自己的网址；攒在本机的次数也分开，免得送到另一个库
    "data/usage.js": [
      ["\\/v3-next\\/", "\\/v3-tokyo\\/"],
      ['"bailing-usage:"', '"bailing-usage-tokyo:"'],
      ['"bailing-usage-states"', '"bailing-usage-states-tokyo"'],
    ],
    "shared/help-and-validation.js": [["\\n免登录体验里别上传真实单据。", ""]],
    "settings/usage.js": [["免登录体验不统计。", ""]],
    "i18n/more.txt": [
      ["免登录体验不统计。0 次", "0 次"],
      ["The no-sign-in demo is not counted. ", ""],
      ["ログイン不要の体験は集計しません。", ""],
      ["模板只影响之后开的销售单。免登录体验里的模板所有人共用。", "模板只影响之后开的销售单。"],
      [" In the trial, templates are shared by everyone.", ""],
      ["お試し版のテンプレートは全員で共有します。", ""],
    ],
    "app/update-check.js": [["(?:-test|-next)?", "(?:-test|-next|-tokyo)?"]],
    // 免登录体验，以及只能从体验里进的客户商城、问题一览，只在德国库；东京版不带这些代码
    "auth/screens.js": [
      ["    V3Demo.clear(),\n", ""],
      ["  // 免登录体验：", '  const w = document.createElement("button");', ""],
      ["append(w, b);\n  form.after(p);", "append(w);"],
    ],
    "app/session.js": [
      ["  const store = mode === \"demo\" ? V3Demo : V3Cloud;", "  const store = V3Cloud;"],
      ["    store = mode === \"demo\" ? V3Demo : V3Cloud;", "    store = V3Cloud;"],
    ],
    "app/layout.js": [['    "mall",\n', ""], ['screen === "mall"\n                      ? mallPage()\n                      : records()', "records()"]],
    "app/state.js": [['  "mall",\n', ""], ["// 客户商城：最近一次", "let warehouseSnapshot", ""]],
    "app/sync-loop.js": [["  setInterval(() => void mallTick(), 3e3),\n", ""]],
    "app/click-actions.js": [['    if (t === "mall" ||', '    if (t === "logistics")', ""]],
    "data/visits.js": [["  const endpoint =", "  async function offer()", ""], ["{ recordDemo, open, hide, enterDemo, offer }", "{ open, hide, offer }"]],
    "data/usage-buttons.js": [["login.guest|免登录体验\n", ""]],
    "data/warehouse-auth.js": [["const testOwnerApiUrl =", null, ""]],
    "pages/home.js": [["    mallTile() +\n", ""]],
    "pages/issues.js": [
      ["async function testIssueRequest(", "function openUserGuide()", ""],
      ['  const p = document.createElement("p"),\n    link =', "  panel.append(p);\n", "", true],
      ['panel.querySelector("#testLoginIssues")', 'panel.querySelector("#userGuide")'],
    ],
    "pages/warehouse.js": [
      ["    V3Demo.clear();\n", ""],
      ["；免登录体验读公开测试数据", ""],
      ['  if (mode === "cloud")\n    return V3Cloud.warehouse({', "async function loadWarehouseEvidence(", (text) => text.slice(0, text.indexOf("  const r = await fetch(")).replace('  if (mode === "cloud")\n  ', "") + "}\n\n"],
    ],
    "settings/management.js": [
      ["免登录体验里的模板所有人共用。", ""],
      ['            (mode === "demo" && mallOpen(d)', '            managementLine("manage.receiving"', ""],
      [' +\n            (mode === "demo"\n              ? managementLine("",', "        ) +\n        group(\n          \"账号\"", ",\n"],
      ['    if (mode === "demo")\n      wireShopSwitch("#mallOpenLine"', "      });\n", "", true],
    ],
    "help.html": [
      ["<details><summary>客户商城（测试中）</summary>", "<details><summary>放到手机桌面", ""],
    ],
    "index.html": [
      ["<title>百玲鞋业进销存 · V3</title>", "<title>百玲鞋业进销存 · 东京</title>"],
      ["<b>百玲鞋业进销存</b>", "<b>百玲鞋业进销存</b><small>东京库</small>"],
      ['content="百玲进销存"', 'content="百玲东京"'],
    ],
    "assets/app.webmanifest": [['"name": "百玲鞋业进销存"', '"name": "百玲鞋业进销存 · 东京"'], ['"short_name": "百玲进销存"', '"short_name": "百玲东京"']],
  },
};
const read = (name) => {
  let text = fs.readFileSync(path.join(src, name), "utf8");
  if (!tokyo) return text;
  GERMANY.forEach((old, i) => (text = text.replaceAll(old, TOKYO.server[i])));
  // [原文, 新文]，或 [开头, 到哪里为止（不含；null 是文件末尾）, 新文, 结尾也删]
  for (const edit of TOKYO.edits[name] ?? []) {
    const from = edit[0], at = text.indexOf(from);
    if (at < 0 || text.indexOf(from, at + 1) >= 0) throw Error(`东京版：src/${name} 里应该正好有一处 ${from}`);
    let end = at + from.length, to = edit[1];
    if (edit.length > 2) {
      end = edit[1] === null ? text.length : text.indexOf(edit[1], end);
      if (end < 0) throw Error(`东京版：src/${name} 里找不到 ${edit[1]}`);
      if (edit[3]) end += edit[1].length;
      to = typeof edit[2] === "function" ? edit[2](text.slice(at, end)) : edit[2];
    }
    text = text.slice(0, at) + to + text.slice(end);
  }
  return text;
};
const sha = (text, encoding) => createHash("sha256").update(text).digest(encoding);
const integrity = (text) => "sha256-" + sha(text, "base64");
const files = new Map();
const add = (name, ext, text) => {
  const file = `${name}-${sha(text, "hex").slice(0, 16)}.${ext}`;
  files.set(file, text);
  return { name: file, hash: sha(text, "hex"), integrity: integrity(text) };
};

// 1. 脚本：先放全部函数，再按固定顺序放启动代码。
const { functions, startup } = JSON.parse(read("modules.json"));
const skipped = tokyo ? ["data/demo-ledger", "domain/mall", "pages/mall"] : [];
const onDisk = fs.readdirSync(src, { recursive: true }).map(String)
  .filter((f) => f.endsWith(".js") && !f.startsWith("runtime") && !f.startsWith("shop")).map((f) => f.replaceAll("\\", "/").slice(0, -3));
const listed = [...functions, ...startup];
for (const m of onDisk) if (!listed.includes(m)) throw Error(`src/${m}.js 没有登记在 src/modules.json 里`);
if (new Set(listed).size !== listed.length) throw Error("modules.json 里有重复的模块");

const more = add("translations", "txt", read("i18n/more.txt")); // 只有英文、日文界面才下载
const bundle = (modules) => '"use strict";\n' + modules.map((m) => `// ${m}\n` + read(`${m}.js`).replace(/^"use strict";\n+/, "")).join("\n").replace("__MORE_TRANSLATIONS__", more.name);
const LIMIT = 100_000; // 单个文件过大时在慢网络上容易超时，按模块切开
const chunks = (name, modules) => {
  const parts = [[]];
  let size = 0;
  for (const m of modules) {
    const n = Buffer.byteLength(read(`${m}.js`));
    if (size && size + n > LIMIT) { parts.push([]); size = 0; }
    parts.at(-1).push(m); size += n;
  }
  return parts.map((part, i) => add(parts.length > 1 ? `${name}-${i + 1}` : name, "js", bundle(part)));
};
const wanted = (modules) => modules.filter((m) => !skipped.includes(m));
const groups = Object.groupBy(wanted(functions), (m) => m.split("/")[0]);
const program = Object.keys(groups).sort().flatMap((g) => chunks(g, groups[g]));
program.push(...chunks("startup", wanted(startup)));

// 2. 样式：按文件名编号的顺序合并，后面的覆盖前面的。
const styles = fs.readdirSync(path.join(src, "styles")).filter((f) => f.endsWith(".css")).sort();
const css = add("app", "css", styles.map((f) => `/* ${f} */\n${read(`styles/${f}`)}`).join("\n"));

// 3. 启动检查脚本和入口页，自动填入校验值。
const loader = add("loader", "js", read("runtime/loader.js")
  .replace("/*ASSETS*/[]", () => JSON.stringify([css, ...program].map(({ name, hash }) => ({ name, hash }))))
  .replace("/*PROGRAM*/[]", () => JSON.stringify(program.map(({ name, integrity }) => ({ name, integrity })))));
let html = read("index.html");
const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const fill = (mark, value) => {
  if (!html.includes(mark)) throw Error(`src/index.html 缺少 ${mark}`);
  html = html.replaceAll(mark, () => value);
};
fill("<!--STYLES-->", `<link rel="stylesheet" data-bailing-bundle href="./${css.name}" integrity="${css.integrity}">`);
fill("<!--LOADER-->", `<script data-bailing-loader src="./${loader.name}" integrity="${loader.integrity}"></script>`);
fill("__INLINE_HASH__", `'${integrity(inline)}'`);
fill("__LOADER_HASH__", `'${loader.integrity}'`);
files.set("index.html", html);
files.set("help.html", read("help.html"));

// 4. 客户订货页：单独一页，不带进销存的代码。
if (!tokyo) {
const shopCss = add("shop", "css", read("shop/shop.css")), shopJs = add("shop", "js", read("shop/shop.js"));
files.set("shop.html", read("shop/shop.html")
  .replace("<!--STYLES-->", () => `<link rel="stylesheet" href="./${shopCss.name}" integrity="${shopCss.integrity}">`)
  .replace("<!--SCRIPT-->", () => `<script src="./${shopJs.name}" integrity="${shopJs.integrity}" defer></script>`));
}

for (const f of ["ticket-settings.js", "fixed-paper-settings.js"]) files.set(f, read(`runtime/${f}`));
for (const f of fs.readdirSync(path.join(src, "assets"))) files.set(f, f.endsWith(".webmanifest") ? read(`assets/${f}`) : fs.readFileSync(path.join(src, "assets", f)));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const [name, text] of files) fs.writeFileSync(path.join(out, name), text);
console.log(`完成：${path.relative(root, out)}/，共 ${files.size} 个文件`);
