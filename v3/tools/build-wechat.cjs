'use strict';
// Legacy template renderer only. Active pages come from tools/build-pages.cjs.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'..'), file=n=>path.join(dir,n);
if(process.argv.length!==3)throw Error('Usage: node v3/tools/build-wechat.cjs <legacy V3.27 template>');
let html=fs.readFileSync(process.argv[2],'utf8');
if(!html.includes('<script src="./release-327.js"></script>'))throw Error('Expected V3.27 template');
const output=path.resolve(dir,'../artifacts/legacy-wechat/index.html');
const esbuild=require('esbuild'),acorn=require('acorn');
const read=n=>fs.readFileSync(file(n),'utf8');
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const semver='359';
let source=read('release-327.js');
if((source.match(/crypto\.randomUUID\(\)/g)||[]).length!==2||(source.match(/new AbortController\(\)/g)||[]).length!==2)throw Error('Expected app helper sites changed');
source=source.replace(/crypto\.randomUUID\(\)/g,'appRandomUUID()').replace(/new AbortController\(\)/g,'appAbortController()').replace(/structuredClone\(/g,'appCloneData(');
const languageSource='const interfaceTranslations='+JSON.stringify(read('tools/interface-language.txt'))+';\n'+read('tools/interface-language.js');
source=source.replace(/(?<![.\w])(alert|confirm|prompt)\(/g,(_m,name)=>'app'+name[0].toUpperCase()+name.slice(1)+'(').replace(/=>alert\(/g,'=>appAlert(');
const bundle=esbuild.transformSync(read('tools/wechat-compat.js')+'\n'+languageSource+'\n'+read('tools/text-zoom.js')+'\n'+read('tools/visit-log.js')+'\n'+read('tools/picking-images.js')+'\n'+source+'\ninterfaceLanguage.init(()=>d);initTextZoom();V3Visit.start();',{target:'chrome61',charset:'utf8',minifySyntax:true,minifyWhitespace:true,legalComments:'none'}).code.trim();
acorn.parse(bundle,{ecmaVersion:2018});
const boot="(function(){var b=document.getElementById('appBootMessage');function show(){if(b&&document.getElementById('appBootMessage')===b)b.textContent='应用未能启动。请点重新打开；如果还不行，可从微信右上角菜单在系统浏览器打开。';}setTimeout(show,3500);window.addEventListener('error',show,false);}());";
acorn.parse(boot,{ecmaVersion:5});
if(/<\/script/i.test(bundle))throw Error('Unsafe inline script delimiter');
const appShell='<main id="app"><section class="panel auth-panel"><h1>百玲鞋业进销存 · 登录</h1><p id="appBootMessage" role="status">正在加载登录界面…</p><p class="meta">如果页面没有加载完成，请重新打开，或从微信右上角菜单在系统浏览器打开。</p><p><a href="./" style="color:#17633e">重新打开</a></p><noscript><p>请在浏览器中启用 JavaScript。</p></noscript></section></main>';
const css='.webview-dialog:not([open]){display:none}.webview-dialog[open]{display:block;position:fixed;z-index:10;top:6vh;left:50%;transform:translateX(-50%);margin:0;background:white;box-shadow:0 0 0 100vmax #11261988;overflow:auto}\n'+read('receipt.css');
html=html.replace("script-src 'self';","script-src 'self' "+hash(boot)+" "+hash(bundle)+";")
 .replace('<link rel="stylesheet" href="./receipt.css?v=327">','<style>'+css+'</style>')
 .replace('<button class="secondary" id="account" hidden>', '<select id="interfaceLanguage" aria-label="界面语言"><option value="zh" lang="zh-CN">中文</option><option value="en" lang="en">English</option><option value="ja" lang="ja">日本語</option></select><button class="secondary" id="account" hidden>')
 .replace('<small>档口 · 库房业务管理</small>', '<small>档口 · 库房业务管理</small><small>记录页面打开时间。昵称由访客自愿填写。</small>')
 .replace('<main id="app"></main>',appShell)
 .replace('<dialog id="detail"></dialog>', '<dialog id="detail"></dialog><div id="textZoomScrim" hidden></div><dialog id="textZoom" aria-modal="true" aria-labelledby="textZoomTitle"><div class="text-zoom-head"><strong id="textZoomTitle">放大查看</strong><button type="button" class="secondary" id="textZoomClose">关闭</button></div><p id="textZoomValue"></p></dialog>')
 .replace('<script src="./release-327.js"></script>',()=>'<script>'+boot+'</script><script>'+bundle+'</script>');
fs.mkdirSync(path.dirname(output),{recursive:true});
if(fs.realpathSync(path.dirname(output))!==path.dirname(output))throw Error('Refusing a redirected legacy output directory');
fs.writeFileSync(output,html,{flag:'wx'});
console.log('Legacy '+semver+' HTML written to '+output);
