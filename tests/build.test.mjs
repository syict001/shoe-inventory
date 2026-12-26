// 确认 v3-next/ 和 v3-tokyo/ 是由当前 src/ 生成的，防止有人直接改成品。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
for (const [site, dist] of [["v3-next", "dist"], ["v3-tokyo", "dist-tokyo"]])
  test(`${site}/ 与 src/ 一致`, () => {
    execFileSync(process.execPath, ["tools/build.mjs", dist], { cwd: root });
    const list = (d) => fs.readdirSync(root + d).sort();
    assert.deepEqual(list(site), list(dist), "请先运行 node tools/build.mjs");
    for (const f of list(dist)) assert.ok(fs.readFileSync(`${root}${site}/${f}`).equals(fs.readFileSync(`${root}${dist}/${f}`)), f);
    fs.rmSync(root + dist, { recursive: true });
  });

test("两个网址各连各的库，本机缓存分开", () => {
  const all = (d) => fs.readdirSync(root + d).filter((f) => !f.endsWith(".png")).map((f) => fs.readFileSync(`${root}${d}/${f}`, "utf8")).join("\n");
  const germany = all("v3-next"), tokyo = all("v3-tokyo");
  assert.ok(germany.includes("pswtuqtasfkthpahyudq") && !germany.includes("gyetpewkngwpcpckcfex"));
  assert.ok(tokyo.includes("gyetpewkngwpcpckcfex") && !tokyo.includes("pswtuqtasfkthpahyudq"));
  assert.ok(!tokyo.includes("sb_publishable_ZskWXyC"));
  for (const name of ["V3Demo", "guestEntry", "guest_read", "inventory_v3_guest", "inventory_v3_mall", "inventory_v3_test_issue", "visit_demo", "mallPage", "mallTick", "testOwnerApi"])
    assert.ok(germany.includes(name) && !tokyo.includes(name), name);
  // 各自的网址才统计，次数在本机分开存
  assert.ok(tokyo.includes("\\/v3-tokyo\\/(?:index") && !tokyo.includes("\\/v3-next\\/") && germany.includes("\\/v3-next\\/(?:index"));
  assert.ok(tokyo.includes('"bailing-usage-tokyo:"') && !tokyo.includes('"bailing-usage:"'));
  assert.ok(tokyo.includes('"bailing-remember-tokyo"') && !tokyo.includes('"bailing-remember"')); // 记住的登录也不能混用
  assert.ok(germany.includes('"bailing-remember"') && !germany.includes("-tokyo"));
  assert.ok(tokyo.includes('"bailing-ledger-cache-tokyo"') && !tokyo.includes('"bailing-ledger-cache"'));
});
