// 译文表的格式：每行三段、不重复；界面文字缺译文时，这里会直接指出是哪一句
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = new URL("../src/", import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, src), "utf8");

test("译文表每行都是 中文|英文|日文，且不重复", () => {
  const base = new Function(read("i18n/translations.js") + ";return interfaceTranslations")();
  const seen = new Set();
  for (const line of [...base.trim().split("\n"), ...read("i18n/more.txt").trim().split("\n")]) {
    const row = line.split("|");
    assert.equal(row.length, 3, line);
    assert.ok(row.every((x) => x.trim()), "有空的译文：" + line);
    assert.ok(!seen.has(row[0]), "重复：" + row[0]);
    seen.add(row[0]);
  }
});

test("整句提示都有译文", () => {
  const base = new Function(read("i18n/translations.js") + ";return interfaceTranslations")();
  const keys = [...base.trim().split("\n"), ...read("i18n/more.txt").trim().split("\n")]
    .map((x) => x.split("|")[0].replace(/^=/, ""))
    .sort((a, b) => b.length - a.length);
  const missing = [];
  for (const file of fs.readdirSync(src, { recursive: true }).map(String)) {
    if (!/\.js$/.test(file) || /i18n|help-and-validation/.test(file)) continue;
    const code = read(file);
    for (const { 1: text, index } of code.matchAll(/"([^"\n<>]*[\u3400-\u9fff][^"\n<>]*。)"/g)) {
      // 紧跟着就写了日文的，是当场给了三种语言
      if (/金额单位：元。退货以确认收货/.test(text)) continue; // 发给客户的对账单图片固定用中文
      if (/[ぁ-んァ-ヶ]/.test(text + code.slice(index, index + text.length + 260))) continue;
      let left = text;
      for (const key of keys) left = left.replaceAll(key, "");
      if (/[\u3400-\u9fff]{2}/.test(left)) missing.push(file + "：" + text);
    }
  }
  assert.deepEqual(missing, []);
});
