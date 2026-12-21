"use strict";
function showBusinessReceipt(kind,id){
 // 对账、发货追溯或详情页打开销售单时，统一走同一个热敏小票和打印入口。
 if(kind==="sale"&&salesThermalOrder(kind,id)){showSalesThermalTicket(id);return;}
 // 未保存状态和库房权限不得通过默认销售入口获取含价单据。
 if(kind==="sale"&&["cloud","local","demo","preview"].includes(mode)&&d.sales.some(order=>order.id===id&&order.status==="已取消")){
  appAlert("已取消订单不能生成有效单据");
  return;
 }
 if(kind==="sale"&&mode!=="preview")return;
 // 非销售单据和临时试用仍复用既有预览，避免改动测试授权边界和非销售业务。
 dlg.innerHTML='<div class="row receipt-controls"><div class="actions">'+btn("返回详情","detail:"+kind+":"+id)+
  btn("打印 / 存 PDF","receipt-print","")+'</div>'+btn("关闭","close")+'</div>'+receiptMarkup(d,id,mode==="demo",kind);
 // 弹窗可从对账列表直接打开，重用已有对话框。
 if(!dlg.open)dlg.showModal();
 // 保持查看原单时从单据抬头开始显示的行为。
 dlg.scrollTop=0;
}
function showTestSaleAfterSave(id){
 // 不允许草稿、无效单或仅内存试用数据进入“已保存”原单。
 if(screen!=="sale"||!salesThermalOrder("sale",id))return false;
 // 从此单不再有离开草稿提示；保存失败时不会调用这个接管函数。
 draftTouched=false;
 // 确认弹窗已有自己的历史项，用发货基础页替换它，不等待异步 history.back。
 if(navState?.layer==="detail"&&history.state?.shoeNav===navSession){
  navWrite({...navSnapshot("",navState.depth),screen:"ship"},true);
 }
 // 关闭确认弹窗，再切换到底层发货界面；原单会单独建立新弹窗历史项。
 dlg.close();
 const postSale="ship";
 route(postSale);
 // 浏览器返回或点关闭都只收起原单，底层仍在既有发货一览。
 if(screen===postSale){
  showBusinessReceipt("sale",id);
  const controls=dlg.querySelector(".receipt-controls");
  if(controls){
   const indicator=document.createElement("span");indicator.className="shoe-save-indicator";indicator.setAttribute("role","status");
   const mark=document.createElement("span");mark.className="shoe-action-check";mark.setAttribute("aria-hidden","true");mark.textContent="✓";
   indicator.append(mark,document.createTextNode(interfaceLanguage.translate("已保存")));
   controls.prepend(indicator);
  }
 }
 return true;
}
function initShoeWheel(){
const modal=document.getElementById("shoeSelectWheel"),list=document.getElementById("shoeWheelList"),title=document.getElementById("shoeWheelTitle"),cancel=document.getElementById("shoeWheelCancel"),ok=document.getElementById("shoeWheelConfirm"),help=document.getElementById("shoeWheelHelp"),search=document.getElementById("shoeWheelSearch");
appDialogCompat("shoeSelectWheel");navigationDialog(modal,"wheel");wheelFeedback.bind(list);wheelFeedback.setupSound(modal);
const nativeToButton=new Map(),rowH=48;let current=null,rows=[],index=-1,scrollTimer=0,queued=false,layoutFrame=0,config={};
const locale=()=>document.documentElement.lang.startsWith("ja")?2:document.documentElement.lang.startsWith("en")?1:0;
const t=(a,b,c)=>[a,b,c][locale()];
function labelOf(s){const label=s.getAttribute("aria-label");if(label)return label;const l=s.labels&&s.labels[0];if(l){const copy=l.cloneNode(true);copy.querySelectorAll("select,button,input,textarea").forEach(n=>n.remove());const value=copy.textContent.trim();if(value)return value}return t("滚动选择","Scroll to select","スクロールして選択")}
function eligible(s){return !s.hidden&&!s.multiple&&s.size<=1&&s.getAttribute("aria-hidden")!=="true"&&!s.closest("[hidden]")}
function sync(){
queued=false;
for(const [s,b] of nativeToButton){if(!s.isConnected||!eligible(s)){b.remove();s.classList.remove("wheel-native");if(b._tab===null)s.removeAttribute("tabindex");else s.setAttribute("tabindex",b._tab);nativeToButton.delete(s)}}
document.querySelectorAll("select").forEach(s=>{
if(!eligible(s))return;
let b=nativeToButton.get(s);
if(!b){b=document.createElement("button");b.type="button";b.className="wheel-trigger";b.setAttribute("aria-haspopup","dialog");b.setAttribute("translate","no");b.setAttribute("data-no-zoom","");b._tab=s.getAttribute("tabindex");const text=document.createElement("span"),arrow=document.createElement("span");arrow.textContent="⌄";arrow.setAttribute("aria-hidden","true");b.append(text,arrow);b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();open(s)});s.after(b);s.classList.add("wheel-native");s.tabIndex=-1;nativeToButton.set(s,b)}
const selected=s.options[s.selectedIndex],value=selected?selected.label:t("请选择","Select","選択");
if(b.firstChild.textContent!==value)b.firstChild.textContent=value;
const aria=labelOf(s)+": "+value;if(b.getAttribute("aria-label")!==aria)b.setAttribute("aria-label",aria);
const disabled=s.matches(":disabled")||!s.options.length;if(b.disabled!==disabled)b.disabled=disabled;
if(b.hidden!==(getComputedStyle(s).display==="none"))b.hidden=getComputedStyle(s).display==="none";
});
if(current&&!current.isConnected&&modal.open)modal.close();
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(sync)}}
function nearest(i,direction=0){if(!rows.length)return -1;i=Math.max(0,Math.min(rows.length-1,i));if(!rows[i].disabled)return i;for(let d=1;d<rows.length;d++){const a=i+d*(direction<0?-1:1),b=i-d*(direction<0?-1:1);if(rows[a]&&!rows[a].disabled)return a;if(rows[b]&&!rows[b].disabled)return b}return -1}
function choose(i,snap=false,direction=0){const n=nearest(i,direction);if(index!==n){if(rows[index]){rows[index].el.setAttribute("aria-selected","false");wheelFeedback.tick(list)}index=n;if(rows[n]){rows[n].el.setAttribute("aria-selected","true");list.setAttribute("aria-activedescendant",rows[n].el.id)}else list.removeAttribute("aria-activedescendant");ok.disabled=n<0}if(snap&&n>=0&&list.scrollTop!==n*rowH)list.scrollTop=n*rowH;wheelFeedback.paint(list,i=>rows[i]?.el,rows.length,rowH)}

function draw(keep){if(!current)return;clearTimeout(scrollTimer);wheelFeedback.clear(list);index=-1;rows=[];ok.disabled=true;list.replaceChildren();const needle=search.hidden?"":search.value.trim().toLowerCase();Array.from(current.options).forEach((o,i)=>{if(o.hidden||o.closest("optgroup")?.hidden||config.valid&&!config.valid(o))return;const label=config.label?config.label(o):o.label;if(needle&&!label.toLowerCase().includes(needle))return;const el=document.createElement("div");el.className="wheel-row";el.id="shoeWheelOption"+i;el.setAttribute("role","option");el.setAttribute("aria-selected","false");const disabled=o.disabled||!!o.closest("optgroup[disabled]");el.setAttribute("aria-disabled",String(disabled));wheelFeedback.face(el).textContent=label;el.dataset.wheelIndex=String(rows.length);rows.push({option:o,el,disabled});list.append(el)});const selected=rows.findIndex(r=>r.option===keep);choose(selected<0?0:selected,true);if(!rows.length)help.textContent=t("暂无符合条件的选项","No matching options","該当する項目がありません");else help.textContent=t("上下滑动，选择中间一项","Scroll to center an option","上下にスクロールして中央の項目を選択")}
function open(s,settings={}){if(modal.open||!s.isConnected||s.matches(":disabled"))return;wheelFeedback.openAudio();wheelFeedback.setupSound(modal);current=s;config=settings;title.textContent=settings.title||labelOf(s);cancel.textContent=t("取消","Cancel","キャンセル");ok.textContent=t("确定","Confirm","確定");search.hidden=!(settings.search||s.options.length>12);search.value=settings.query||"";search.placeholder=t("搜索选项","Search options","項目を検索");search.setAttribute("aria-label",search.placeholder);modal.showModal();draw(s.options[s.selectedIndex]);list.focus({preventScroll:true});cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>{if(modal.open&&current===s)choose(index<0?0:index,true)});}
search.addEventListener("input",()=>{if(config.onSearch)config.onSearch(search.value);draw(rows[index]?.option||current?.options[current.selectedIndex])});
openShoeSelect=open;
list.addEventListener("scroll",()=>{if(!modal.open)return;choose(Math.round(list.scrollTop/rowH));clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(modal.open)choose(Math.round(list.scrollTop/rowH),true)},140)},{passive:true});
list.addEventListener("click",ev=>{const row=ev.target.closest("[data-wheel-index]");if(row){const i=Number(row.dataset.wheelIndex);if(!rows[i]?.disabled)choose(i,true)}});
list.addEventListener("keydown",ev=>{if(["ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(ev.key)){ev.preventDefault();const n={ArrowUp:-1,ArrowDown:1,PageUp:-5,PageDown:5}[ev.key];choose(ev.key==="Home"?0:ev.key==="End"?rows.length-1:index+n,true,n||0)}else if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ok.click()}});
cancel.addEventListener("click",()=>modal.close());
ok.addEventListener("click",()=>{const s=current,i=nearest(Math.round(list.scrollTop/rowH));const option=rows[i]?.option;if(!s||!s.isConnected||s.matches(":disabled")||!option||option.disabled||option.closest("optgroup[disabled]")||!Array.from(s.options).includes(option)||config.valid&&!config.valid(option)){modal.close();return}const changed=s.selectedIndex!==option.index;modal.close();if(changed){s.selectedIndex=option.index;if(root.contains(s)&&["purchase","sale"].includes(screen))draftTouched=true;s.dispatchEvent(new Event("input",{bubbles:true}));s.dispatchEvent(new Event("change",{bubbles:true}))}schedule()});
modal.addEventListener("close",()=>{clearTimeout(scrollTimer);cancelAnimationFrame(layoutFrame);const b=config.trigger||nativeToButton.get(current);if(config.onClose)config.onClose();current=null;config={};rows=[];index=-1;if(b?.isConnected)b.focus({preventScroll:true});schedule()});
document.addEventListener("invalid",ev=>{const b=nativeToButton.get(ev.target);if(b){ev.preventDefault();b.focus();open(ev.target)}},true);
document.addEventListener("input",schedule,true);document.addEventListener("change",schedule,true);new MutationObserver(changes=>{if(changes.some(m=>!(m.type==="attributes"&&m.attributeName==="style"&&m.target.classList.contains("wheel-face"))))schedule()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","hidden","selected","aria-hidden","aria-label","label","value","style","class"],characterData:true});setInterval(()=>{if(!document.hidden)schedule()},500);sync();
}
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
});
}
async function developerRecovery(){
  const p=new URLSearchParams(location.hash.slice(1));
  let token=p.get("access_token")||"";
  history.replaceState(null,"",location.pathname);
  root.innerHTML='<section class="panel auth-panel"><h1>重置开发者登录密码</h1><p class="meta" id="recoveryMsg" role="status">正在核对邮件链接…</p><form id="recoveryForm" hidden><label>新密码<input name="nextPassword" required minlength="12" type="password" autocomplete="new-password"></label><label>再输一次<input name="repeatPassword" required minlength="12" type="password" autocomplete="new-password"></label><button type="submit">保存新密码</button></form><a href="./">返回登录</a></section>';
  const f=document.getElementById("recoveryForm"),msg=document.getElementById("recoveryMsg");
  if(!token){msg.textContent="邮件链接已失效，请重新申请。";return}
  let account;
  try{account=await V3Cloud.recoverAccount(token)}catch(_){msg.textContent="无法验证邮件链接，请重新申请。";return}
  msg.textContent="请设置至少 12 位的新登录密码。";
  f.hidden=false;
  const button=f.querySelector("button");
  f.onsubmit=async ev=>{ev.preventDefault();if(button.disabled)return;const pwd=f.elements.nextPassword.value;if(pwd.length<12||pwd!==f.elements.repeatPassword.value){msg.textContent="两次密码必须一致，且至少 12 位。";return}
  button.disabled=true;try{await V3Cloud.recoverPassword(token,account,pwd);token="";f.reset();f.hidden=true;msg.textContent="登录密码已重置。请返回登录。"}catch(_){msg.textContent="没能保存新密码，请稍后再试；如果链接已失效，请重新申请。"}finally{button.disabled=false}};
}
function initTestInterface(){interfaceLanguage.init(()=>d),initShoeWheel(),initShoeInstall();document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkLoginDeadline()});window.addEventListener("pageshow",checkLoginDeadline)}
