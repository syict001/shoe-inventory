/* @shoe-part setInterval-----syncCloud--0--5e3--document-addEventL */
setInterval(()=>syncCloud(!0),5e3),document.addEventListener("visibilitychange",()=>{document.hidden||syncCloud(!0)}),window.addEventListener("online",()=>syncCloud(!0)),dlg.addEventListener("close",()=>syncCloud(!0)),document.getElementById("account").onclick=async()=>{if(!(saving||syncing)){if(mode==="preview"){try{await V3Cloud.logout()}catch(err){}authGate();return}if(mode==="cloud"){if(cloudBlocked&&!appConfirm("此次操作尚未确认保存，退出前建议同步。仍要退出？"))return;try{await V3Cloud.logout()}catch(e2){V3Cloud.clear()}}authGate()}},window.addEventListener("beforeunload",ev=>{saving&&(ev.preventDefault(),ev.returnValue="")});
/* @shoe-part initShoeInstall */
function initShoeInstall(){
const b=document.getElementById("installShoeApp");let deferred=null;
const installed=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
const t=(a,b,c)=>document.documentElement.lang.startsWith("ja")?c:document.documentElement.lang.startsWith("en")?b:a;
function refresh(){b.hidden=installed();b.textContent=t("添加桌面图标","Add to home screen","ホーム画面に追加")}
b.setAttribute("translate","no");refresh();window.addEventListener("beforeinstallprompt",ev=>{ev.preventDefault();deferred=ev;refresh()});window.addEventListener("appinstalled",()=>{deferred=null;refresh()});document.getElementById("interfaceLanguage").addEventListener("change",refresh);
b.addEventListener("click",async()=>{if(deferred){const prompt=deferred;deferred=null;try{await prompt.prompt();await prompt.userChoice;refresh();return}catch(err){}}
const ua=navigator.userAgent,wx=/MicroMessenger/i.test(ua),ios=/iPhone|iPad|iPod/i.test(ua)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
if(wx)alert(t("请点微信右上角菜单，选择在浏览器打开，再添加到主屏幕。苹果用 Safari，安卓用 Chrome 或系统浏览器。","Open the WeChat menu and choose Open in Browser, then add to your home screen. Use Safari on iPhone or Chrome on Android.","WeChat の右上メニューからブラウザで開き、ホーム画面へ追加してください。"));
else if(ios)alert(t("在 Safari 点分享按钮 → 添加到主屏幕 → 添加。以后点桌面图标直接打开。","In Safari, tap Share → Add to Home Screen → Add.","Safari の共有 → ホーム画面に追加 → 追加。"));
else alert(t("安卓 Chrome：点右上角 ⋮ → 安装应用 或 添加到主屏幕。电脑 Chrome/Edge：打开浏览器菜单，选择安装应用（如支持）。","Android Chrome: menu ⋮ → Install app or Add to Home screen. Desktop Chrome/Edge: use the browser’s Install option if available.","Android Chrome：メニュー ⋮ → アプリをインストール、またはホーム画面に追加。"));
});if("serviceWorker" in navigator)navigator.serviceWorker.register("./shoe-sw.js",{scope:"./"}).catch(()=>{});
}


/* @shoe-part if-new-URLSearchParams-location-hash-slice-1---get--t */
if(new URLSearchParams(location.hash.slice(1)).get("type")==="recovery")developerRecovery();else{interfaceLanguage.init(()=>d),initShoeWheel(),initShoeInstall();document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkLoginDeadline()});window.addEventListener("pageshow",checkLoginDeadline)}

/* @shoe-part -interfaceLanguage-init-----d--initShoeWheel---initSh */
{interfaceLanguage.init(()=>d),initShoeWheel(),initShoeInstall();document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkLoginDeadline()});window.addEventListener("pageshow",checkLoginDeadline)}

/* @shoe-end */
