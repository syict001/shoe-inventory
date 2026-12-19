'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'../..');
const entries = ['v3/index.html','v3-test/index.html'];

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v3-build-guard-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return {
    dir,
    put(name, text) {
      const file = path.join(dir,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,text);
    },
    copy(name) {
      const file = path.join(dir,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.cpSync(path.join(root,name),file,{recursive:true});
    },
    read(name) {return fs.readFileSync(path.join(dir,name),'utf8');},
    run(...args) {return spawnSync(process.execPath,args,{cwd:dir,encoding:'utf8',timeout:10000});},
  };
}
function pages(t) {
  const box = sandbox(t);
  for(const name of ['src','tools/build-pages.cjs',...entries]) box.copy(name);
  return box;
}

test('an orphaned fragment prevents both writes, even in a brand new source file',t=>{
  const b=pages(t),before=entries.map(n=>b.read(n));
  b.put('src/pages/inventory/extra.js','/* @shoe-part unused */\nfunction extra() {}\n/* @shoe-end */\n');
  const r=b.run('tools/build-pages.cjs','--write');
  assert.equal(r.status,1,r.stderr);
  assert.match(r.stderr,/Unreferenced source parts:[\s\S]*pages\/inventory\/extra.js#unused/);
  assert.deepEqual(entries.map(n=>b.read(n)),before);
});

test('a missing template fragment fails the build',t=>{
  const b=pages(t), name='src/templates/test.html';
  b.put(name,b.read(name).replace(/(@@SHOE:[\w./-]+#)[\w-]+(@@)/,'$1not-found$2'));
  const r=b.run('tools/build-pages.cjs','--check');
  assert.equal(r.status,1,r.stderr);
  assert.match(r.stderr,/Missing source section: .*#not-found/);
});

test('a test-only fragment is accepted without referencing it in production',t=>{
  const b=pages(t),name='src/templates/test.html',entry=entries[1],before=b.read(entries[0]);
  b.put('src/pages/inventory/test-only.js','/* @shoe-part test-only */\n/* test-only fixture */\n/* @shoe-end */\n');
  b.put(name,b.read(name).replace('</script>','@@SHOE:pages/inventory/test-only.js#test-only@@\n</script>'));
  const stale=b.run('tools/build-pages.cjs','--check');
  assert.equal(stale.status,1,stale.stderr);
  assert.match(stale.stderr,/v3-test\/index.html is stale/);
  const write=b.run('tools/build-pages.cjs','--write');
  assert.equal(write.status,0,write.stderr);
  assert.equal(b.read(entries[0]),before);
  assert.match(b.read(entry),/test-only fixture/);
  const clean=b.run('tools/build-pages.cjs','--check');
  assert.equal(clean.status,0,clean.stderr);
});

test('legacy renderer writes only an isolated artifact and refuses overwrite',t=>{
  const b=sandbox(t);
  const active='current production HTML',testHtml='current test HTML';
  b.copy('v3/tools/build-wechat.cjs');
  b.put(entries[0],active);b.put(entries[1],testHtml);
  b.put('legacy.html','<meta http-equiv="Content-Security-Policy" content="script-src \'self\';"><script src="./release-327.js"></script>');
  b.put('v3/release-327.js','crypto.randomUUID();crypto.randomUUID();new AbortController();new AbortController();');
  for(const name of ['wechat-compat.js','interface-language.txt','interface-language.js','text-zoom.js','visit-log.js','picking-images.js'])b.put('v3/tools/'+name,'');
  b.put('v3/receipt.css','');
  // Isolate the output-path check from legacy compiler dependencies.
  b.put('node_modules/esbuild/index.js','exports.transformSync=()=>({code:"console.log(42);"});');
  b.put('node_modules/acorn/index.js','exports.parse=()=>{};');
  const ok=b.run('v3/tools/build-wechat.cjs','legacy.html');
  assert.equal(ok.status,0,ok.stderr);
  assert.match(b.read('artifacts/legacy-wechat/index.html'),/console\.log\(42\)/);
  assert.equal(b.read(entries[0]),active);
  assert.equal(b.read(entries[1]),testHtml);
  const again=b.run('v3/tools/build-wechat.cjs','legacy.html');
  assert.equal(again.status,1,again.stderr);
  assert.match(again.stderr,/EEXIST/);
});

test('legacy renderer rejects a current release page as an input',t=>{
  const b=sandbox(t);
  b.copy('v3/tools/build-wechat.cjs');
  b.copy(entries[0]);
  const r=b.run('v3/tools/build-wechat.cjs',entries[0]);
  assert.equal(r.status,1,r.stderr);
  assert.match(r.stderr,/Expected V3\.27 template/);
  assert.equal(fs.existsSync(path.join(b.dir,'artifacts/legacy-wechat')),false);
});
