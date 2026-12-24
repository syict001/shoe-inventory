// 把 src/ 打包成 v3-next/。用法：node tools/build.mjs [输出目录]
// 只用 Node 自带功能，不需要安装依赖。每次先清空输出目录，不会留下旧文件。
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const out = path.resolve(root, process.argv[2] ?? "v3-next");
if (!["v3-next", "dist"].includes(path.basename(out))) throw Error("为避免误删，输出目录只能叫 v3-next 或 dist。");

const read = (name) => fs.readFileSync(path.join(src, name), "utf8");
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
const groups = Object.groupBy(functions, (m) => m.split("/")[0]);
const program = Object.keys(groups).sort().flatMap((g) => chunks(g, groups[g]));
program.push(...chunks("startup", startup));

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
const shopCss = add("shop", "css", read("shop/shop.css")), shopJs = add("shop", "js", read("shop/shop.js"));
files.set("shop.html", read("shop/shop.html")
  .replace("<!--STYLES-->", () => `<link rel="stylesheet" href="./${shopCss.name}" integrity="${shopCss.integrity}">`)
  .replace("<!--SCRIPT-->", () => `<script src="./${shopJs.name}" integrity="${shopJs.integrity}" defer></script>`));

for (const f of ["ticket-settings.js", "fixed-paper-settings.js"]) files.set(f, read(`runtime/${f}`));
for (const f of fs.readdirSync(path.join(src, "assets"))) files.set(f, fs.readFileSync(path.join(src, "assets", f)));

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const [name, text] of files) fs.writeFileSync(path.join(out, name), text);
console.log(`完成：${path.relative(root, out)}/，共 ${files.size} 个文件`);
