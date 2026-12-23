// 防止以后又攒下没人用的函数。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("没有重名或没人用的函数", () => {
  const root = new URL("../src/", import.meta.url);
  const text = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => /\.(js|html)$/.test(f)).map((f) => fs.readFileSync(new URL(f.replaceAll("\\", "/"), root), "utf8")).join("\n");
  const names = [...text.matchAll(/^(?:async )?function (\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "重名");
  assert.deepEqual(names.filter((n) => text.match(new RegExp(`(?<![\\w$])${n}(?![\\w$])`, "g")).length < 2), [], "没人用");
});
