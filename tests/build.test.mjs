// 确认 v3-next/ 是由当前 src/ 生成的，防止有人直接改成品。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
test("v3-next/ 与 src/ 一致", () => {
  execFileSync(process.execPath, ["tools/build.mjs", "dist"], { cwd: root });
  const list = (d) => fs.readdirSync(root + d).sort();
  assert.deepEqual(list("v3-next"), list("dist"), "请先运行 node tools/build.mjs");
  for (const f of list("dist")) assert.ok(fs.readFileSync(`${root}v3-next/${f}`).equals(fs.readFileSync(`${root}dist/${f}`)), f);
  fs.rmSync(root + "dist", { recursive: true });
});
