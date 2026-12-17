'use strict';
// Rebuild from v3/tools with pinned esbuild@0.25.5 and acorn@8.15.0 on NODE_PATH.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('esbuild'),acorn=require('acorn');
const dir=path.resolve(__dirname,'..'), file=n=>path.join(dir,n);
const read=n=>fs.readFileSync(file(n),'utf8');
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const semver='329';
let source=read('release-327.js');
if((source.match(/crypto\.randomUUID\(\)/g)||[]).length!==2||(source.match(/new AbortController\(\)/g)||[]).length!==2)throw Error('Expected app helper sites changed');
source=source.replace(/crypto\.randomUUID\(\)/g,'appRandomUUID()').replace(/new AbortController\(\)/g,'appAbortController()').replace(/structuredClone\(/g,'appCloneData(');
const bundle=esbuild.transformSync(read('tools/wechat-compat.js')+'\n'+source,{target:'chrome61',charset:'utf8',minifySyntax:true,minifyWhitespace:true,legalComments:'none'}).code.trim();
acorn.parse(bundle,{ecmaVersion:2018});
const boot="(function(){var b=document.getElementById('appBootMessage');function show(){if(b&&document.getElementById('appBootMessage')===b)b.textContent='应用未能启动。请点重新打开；如果还不行，可从微信右上角菜单在系统浏览器打开。';}setTimeout(show,3500);window.addEventListener('error',show,false);}());";
acorn.parse(boot,{ecmaVersion:5});
if(/<\/script/i.test(bundle))throw Error('Unsafe inline script delimiter');
const appShell='<main id="app"><section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><p id="appBootMessage" role="status">正在加载登录界面…</p><p class="meta">如果页面没有加载完成，请重新打开，或从微信右上角菜单在系统浏览器打开。</p><p><a href="./?v='+semver+'" style="color:#17633e">重新打开</a></p><noscript><p>请在浏览器中启用 JavaScript。</p></noscript></section></main>';
const css=read('receipt.css')+'\n.webview-dialog:not([open]){display:none}.webview-dialog[open]{display:block;position:fixed;z-index:10;top:6vh;left:50%;transform:translateX(-50%);margin:0;background:white;box-shadow:0 0 0 100vmax #11261988;overflow:auto}';
const input=process.argv[2]||file('index.html');
let html=fs.readFileSync(input,'utf8');
if(!html.includes('<script src="./release-327.js"></script>'))throw Error('Expected V3.27 template');
html=html.replace("script-src 'self';","script-src 'self' "+hash(boot)+" "+hash(bundle)+";")
 .replace('<link rel="stylesheet" href="./receipt.css?v=327">','<style>'+css+'</style>')
 .replace('<main id="app"></main>',appShell)
 .replace('<script src="./release-327.js"></script>','<script>'+boot+'</script><script>'+bundle+'</script>');
fs.writeFileSync(file('index.html'),html);
console.log('Inline '+semver+' payload parsed as ES2018: '+Buffer.byteLength(bundle)+' bytes');
