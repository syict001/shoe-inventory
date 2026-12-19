/* @shoe-part appAlert */
function appAlert(message){return alert(interfaceLanguage.translate(message,!0))}
/* @shoe-part appConfirm */
function appConfirm(message){return confirm(interfaceLanguage.translate(message,!0))}
/* @shoe-part initTextZoom */
function initTextZoom(){if(typeof document.querySelector!="function")return;const view=document.getElementById("textZoom"),scrim=document.getElementById("textZoomScrim");if(!view||!scrim)return;appDialogCompat("textZoom");const heading=document.getElementById("textZoomTitle"),content=document.getElementById("textZoomValue"),close=document.getElementById("textZoomClose"),targets="td,th,.detail-field span,.detail-field b,.purchase-detail-meta dd,.purchase-detail-total strong,.purchase-detail-total b,small,.meta,.status,[data-zoom-value]",controls='button,a,input,select,textarea,summary,label,[contenteditable],[role="button"],[role="option"],[role="alert"],[role="status"],[data-no-zoom]',areas=[document.getElementById("app"),document.getElementById("detail")].filter(Boolean);let pending=null,field2=null,openedAt=0,suppressRelease=!1;function read(el){return String(el.innerText||el.textContent||"").trim()}function eligible(el){return el&&typeof el.closest=="function"&&el.closest("#app,#detail")&&!el.closest(controls)&&!el.querySelector(controls)&&!!read(el)}function annotate(root2){if(root2.nodeType!==1)return;const visit=el=>{!eligible(el)||el.hasAttribute("data-zoom-text")||(el.setAttribute("data-zoom-text",""),el.hasAttribute("tabindex")||el.setAttribute("tabindex","0"))};root2.querySelectorAll(targets).forEach(el=>{(!el.closest("td,th")||el.matches("td,th"))&&visit(el)}),root2.matches(targets)&&(!root2.closest("td,th")||root2.matches("td,th"))&&visit(root2)}function source(node){const el=node&&node.closest&&node.closest(targets);return eligible(el)?el:null}function reset(){pending&&clearTimeout(pending.timer),pending=null}function open(el,fromHold=!1){if(view.open||!el.isConnected||!eligible(el))return;const value=read(el);value&&(field2=el,openedAt=Date.now(),suppressRelease=fromHold,heading.textContent=interfaceLanguage.translate("放大查看"),close.textContent=interfaceLanguage.translate("关闭"),content.textContent=value,view.classList.contains("webview-dialog")&&(scrim.hidden=!1),view.showModal(),close.focus())}function shut(){view.open&&view.close()}view.addEventListener("close",()=>{scrim.hidden=!0,content.textContent="",field2!=null&&field2.isConnected&&field2.focus({preventScroll:!0}),field2=null}),view.addEventListener("cancel",ev=>{ev.preventDefault(),shut()}),view.addEventListener("keydown",ev=>{ev.key==="Escape"&&(ev.preventDefault(),ev.stopPropagation(),shut())}),close.addEventListener("click",shut),scrim.addEventListener("click",()=>{Date.now()-openedAt>300&&shut()}),view.addEventListener("click",ev=>{if(ev.target!==view||Date.now()-openedAt<300)return;const r=view.getBoundingClientRect();(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)&&shut()});function start(el,x,y,token){if(reset(),view.open){suppressRelease=!1;return}el&&(pending={el,x,y,token,timer:setTimeout(()=>{const target=pending==null?void 0:pending.el;reset(),target&&open(target,!0)},460)})}function move(x,y,token){pending&&pending.token===token&&(Math.abs(x-pending.x)>9||Math.abs(y-pending.y)>9)&&reset()}if(typeof window.PointerEvent=="function"?(document.addEventListener("pointerdown",ev=>{if(!ev.isPrimary||ev.button!==0){reset();return}start(source(ev.target),ev.clientX,ev.clientY,ev.pointerId)},{passive:!0}),document.addEventListener("pointermove",ev=>move(ev.clientX,ev.clientY,ev.pointerId),{passive:!0}),document.addEventListener("pointerup",reset,{passive:!0}),document.addEventListener("pointercancel",reset,{passive:!0})):(document.addEventListener("touchstart",ev=>{if(ev.touches.length!==1){reset();return}const t=ev.touches[0];start(source(ev.target),t.clientX,t.clientY,t.identifier)},{passive:!0}),document.addEventListener("touchmove",ev=>{if(ev.touches.length!==1){reset();return}const t=ev.touches[0];move(t.clientX,t.clientY,t.identifier)},{passive:!0}),document.addEventListener("touchend",reset,{passive:!0}),document.addEventListener("touchcancel",reset,{passive:!0})),document.addEventListener("click",ev=>{view.open&&suppressRelease&&ev.detail>0&&Date.now()-openedAt<500&&(suppressRelease=!1,ev.preventDefault(),ev.stopImmediatePropagation())},!0),document.addEventListener("scroll",reset,{passive:!0,capture:!0}),document.addEventListener("contextmenu",ev=>{(pending||view.open)&&source(ev.target)&&ev.preventDefault()}),document.addEventListener("keydown",ev=>{var _a,_b;(ev.key==="Enter"||ev.key===" ")&&((_b=(_a=ev.target).hasAttribute)!=null&&_b.call(_a,"data-zoom-text"))&&!view.open&&(ev.preventDefault(),open(ev.target))}),areas.forEach(annotate),typeof MutationObserver=="function"){const observer=new MutationObserver(changes=>{for(const m of changes)for(const n of m.addedNodes)annotate(n)});for(const area of areas)observer.observe(area,{subtree:!0,childList:!0})}}
/* @shoe-part wheelFeedback */
const wheelFeedback=(()=>{
const key="shoe-wheel-sound-v1";let enabled=true,ctx=null,clickBuffer=null,lastTick=-Infinity,lastVibration=-Infinity,pending=null,primed=false,resumingAt=-Infinity;
try{enabled=localStorage.getItem(key)!=="off"}catch(err){}
const gestures=new WeakMap(),painted=new WeakMap();
const iosAudio=/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
const wechatAudio=/MicroMessenger/i.test(navigator.userAgent);
let audioSessionSaved=null,mediaTick=null,useMedia=false,mediaReady=false,mediaStarting=false,mediaBlocked=false,mediaAttempt=0;
function selectAudioRoute(){if(!iosAudio&&!wechatAudio)return;let webAudioPlayback=false;try{const session=navigator.audioSession;if(session){if(audioSessionSaved===null)audioSessionSaved=session.type;if(session.type!=="playback")session.type="playback";webAudioPlayback=session.type==="playback"}}catch(err){}if(!mediaReady&&!mediaStarting)useMedia=!mediaBlocked&&(wechatAudio||!webAudioPlayback||!(window.AudioContext||window.webkitAudioContext))}
function openAudio(){mediaBlocked=false;resumingAt=-Infinity;unlock(false,true)}
function resetAudioRoute(){pending=null;mediaAttempt++;mediaReady=false;mediaStarting=false;mediaBlocked=false;useMedia=false;if(mediaTick)mediaTick.pause();if(audioSessionSaved!==null){try{navigator.audioSession.type=audioSessionSaved}catch(err){}audioSessionSaved=null}}
// A steel detent: leading pawl contact, then a tighter notch snap.
function tickSample(t){
if(t<0||t>=.028)return 0;
const ring=(u,f,d)=>Math.sin(2*Math.PI*f*u)*Math.exp(-u*d);
const lead=.17*ring(t,1560,850)+.21*ring(t,3470,1030)+.12*ring(t,5280,1420);
const u=t-.0024;
const snap=u>0?(1-Math.exp(-u*18000))*(.24*ring(u,1130,540)+.25*ring(u,2930,390)+.15*ring(u,4590,580)):0;
return Math.min(1,(.028-t)*260)*((1-Math.exp(-t*19500))*lead+snap);
}
function ensureMedia(){if(mediaTick)return mediaTick;
if(wechatAudio){
const node=document.createElement("audio");
node.hidden=true;
node.preload="auto";
node.setAttribute("playsinline","");
node.src="./roller-click-wx3.wav";
node.addEventListener("timeupdate",()=>{if(!node.paused&&node.currentTime>=2.25)try{node.currentTime=.12}catch(err){}});
document.body.appendChild(node);
mediaTick=node;return mediaTick;
}
const rate=22050,n=1323,bytes=new Uint8Array(44+n*2),wav=new DataView(bytes.buffer);
for(const [offset,tag] of [[0,"RIFF"],[8,"WAVEfmt "],[36,"data"]])for(let i=0;i<tag.length;i++)bytes[offset+i]=tag.charCodeAt(i);
wav.setUint32(4,36+n*2,true);wav.setUint32(16,16,true);wav.setUint16(20,1,true);wav.setUint16(22,1,true);wav.setUint32(24,rate,true);wav.setUint32(28,rate*2,true);wav.setUint16(32,2,true);wav.setUint16(34,16,true);wav.setUint32(40,n*2,true);for(let i=0;i<n;i++)wav.setInt16(44+i*2,Math.round(32767*tickSample(i/rate)),true);
let raw="";for(const b of bytes)raw+=String.fromCharCode(b);mediaTick=new Audio("data:audio/wav;base64,"+btoa(raw));mediaTick.preload="auto";mediaTick.loop=false;return mediaTick}
function playMedia(retry,preview=false){try{
const sound=ensureMedia();
if(wechatAudio&&retry){
if(sound.paused||sound.ended){mediaReady=false;mediaBlocked=true;useMedia=false;return false}
sound.currentTime=0;lastTick=performance.now();return true;
}
const attempt=++mediaAttempt;mediaStarting=true;try{sound.currentTime=wechatAudio&&!preview ? .12 : 0}catch(err){}lastTick=performance.now();Promise.resolve(sound.play()).then(()=>{if(attempt!==mediaAttempt)return;mediaStarting=false;mediaReady=true;flush()},()=>{if(attempt!==mediaAttempt)return;mediaStarting=false;mediaReady=false;mediaBlocked=true;useMedia=false;lastTick=-Infinity;if(retry&&!pending)pending=retry;flush()});return true}catch(err){mediaStarting=false;mediaReady=false;mediaBlocked=true;useMedia=false;return false}}
document.addEventListener("visibilitychange",()=>{if(document.hidden)resetAudioRoute()});
function vibrateTick(){
if(document.hidden||typeof navigator.vibrate!=="function")return;
const now=performance.now();if(now-lastVibration<55)return;
lastVibration=now;
try{navigator.vibrate(8)}catch(err){}
}
function playTick(){const now=performance.now();if(!enabled||!ctx||ctx.state!=="running"||!clickBuffer||now-lastTick<30)return;try{const src=ctx.createBufferSource();src.buffer=clickBuffer;src.connect(ctx.destination);src.onended=()=>src.disconnect();src.start(0);lastTick=now;return true}catch(err){}}
function flush(){if(!pending)return;const saved=pending;if(!saved.host.isConnected||!saved.host.closest("dialog[open]")||performance.now()-saved.at>450){pending=null;return}if(useMedia&&mediaStarting)return;if(!useMedia&&ctx?.state!=="running")return;pending=null;tick(saved.host,saved.feedback)}
function unlock(preview=false,reopen=false){if(!enabled)return;selectAudioRoute();if(useMedia&&!mediaStarting&&(!mediaReady||preview))playMedia(null,preview);try{if((reopen||preview)&&ctx?.state==="interrupted"){Promise.resolve(ctx.close()).catch(()=>{});ctx=null;}const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!ctx||ctx.state==="closed"){ctx=new Audio();primed=false;resumingAt=-Infinity;const rate=ctx.sampleRate,length=Math.ceil(rate*.033);clickBuffer=ctx.createBuffer(1,length,rate);const a=clickBuffer.getChannelData(0);for(let i=0;i<length;i++){a[i]=tickSample(i/rate)}ctx.addEventListener("statechange",flush)}
if(!primed)try{const src=ctx.createBufferSource();src.buffer=ctx.createBuffer(1,128,ctx.sampleRate);src.connect(ctx.destination);src.onended=()=>src.disconnect();src.start(0);primed=true}catch(err){}
if(ctx.state!=="running"&&performance.now()-resumingAt>35){resumingAt=performance.now();Promise.resolve(ctx.resume()).then(flush,()=>{})}else flush()}catch(err){}}
function mark(host,activate){gestures.set(host,performance.now());if(activate)unlock()}
function bind(host){
["pointerdown","touchstart","wheel"].forEach(type=>host.addEventListener(type,ev=>{if(ev.isTrusted)mark(host,type==="pointerdown"&&ev.pointerType==="mouse")},{passive:true}));
["pointerup","touchend","click"].forEach(type=>host.addEventListener(type,ev=>{if(ev.isTrusted)mark(host,true)},{capture:true,passive:true}));
host.addEventListener("keydown",ev=>{if(ev.isTrusted&&["ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(ev.key))mark(host,true)},true)}
function clear(host){gestures.delete(host);if(pending?.host===host)pending=null}
function tick(host,feedback=true){const now=performance.now();if(!enabled||now-(gestures.get(host)??-Infinity)>4000)return;if(useMedia){if(mediaReady&&!mediaStarting&&now-lastTick>=40){pending={host,at:now,feedback};if(playMedia(pending)){pending=null;if(feedback)vibrateTick();return}}if(useMedia){if(!mediaReady)pending={host,at:now,feedback};return}}if(ctx?.state==="running"){if(playTick()&&feedback)vibrateTick();pending=null}else pending={host,at:now,feedback}}
function soundLabel(b){const lang=document.documentElement.lang,txt=lang.startsWith("ja")?(enabled?"音オン":"音オフ"):lang.startsWith("en")?(enabled?"Sound on":"Sound off"):(enabled?"声音开":"声音关");b.textContent=txt;b.setAttribute("aria-pressed",String(enabled))}
function setupSound(root){root.querySelectorAll("[data-wheel-sound]").forEach(b=>{
soundLabel(b);if(b.dataset.soundBound)return;b.dataset.soundBound="1";
b.addEventListener("click",ev=>{ev.stopPropagation();if(!ev.isTrusted)return;enabled=!enabled;pending=null;try{localStorage.setItem(key,enabled?"on":"off")}catch(err){}document.querySelectorAll("[data-wheel-sound]").forEach(soundLabel);
if(enabled){const host=root.querySelector(".wheel-list,.box-wheel");lastTick=-Infinity;unlock(true);if(!useMedia&&host){gestures.set(host,performance.now());tick(host,false)}}else resetAudioRoute()})});
if(!root.dataset.soundCloseBound){root.dataset.soundCloseBound="1";root.addEventListener("close",()=>{if(!document.querySelector("dialog[open] [data-wheel-sound]"))resetAudioRoute()})}}
function face(el){const span=document.createElement("span");span.className="wheel-face";el.append(span);return span}
function shade(el,d){if(!el)return;const f=el.firstElementChild;if(!f)return;const mag=Math.min(3,Math.abs(d));const angle=Math.max(-12,Math.min(12,-d*5));const scale=1-mag*.014;const opacity=Math.max(.61,1-mag*.13);const trans="perspective(360px) rotateX("+angle.toFixed(1)+"deg) scale("+scale.toFixed(3)+")";if(f.style.transform!==trans)f.style.transform=trans;const alpha=opacity.toFixed(3);if(f.style.opacity!==alpha)f.style.opacity=alpha}
function paint(host,at,count,step){const pos=host.scrollTop/step,used=new Set(),from=Math.max(0,Math.floor(pos)-4),to=Math.min(count-1,Math.ceil(pos)+4);for(let i=from;i<=to;i++){const el=at(i);if(el){used.add(el);shade(el,i-pos)}}for(const el of painted.get(host)||[])if(!used.has(el))shade(el,4);painted.set(host,used)}
function qtyPaint(host,cells){const pos=host.scrollTop/33;cells.forEach(el=>{if(!el.hidden)shade(el,Number(el.dataset.wheelValue)-pos)})}
return{openAudio,bind,clear,tick,setupSound,face,paint,qtyPaint};
})();

/* @shoe-part boxWheel */
function boxWheel(host,values,valueOf,picked,onPick){host.innerHTML=values.map((v,i)=>'<button type="button" class="box-wheel-option" data-index="'+i+'" aria-pressed="false"><span class="wheel-face">'+e(valueOf(v))+"</span></button>").join("");const options=[...host.children];let index=-1;wheelFeedback.bind(host);function choose(i,snap){if(!options.length)return;i=Math.max(0,Math.min(values.length-1,i));if(snap&&host.scrollTop!==i*40)host.scrollTop=i*40;if(i!==index){if(index>=0){options[index].setAttribute("aria-pressed","false");wheelFeedback.tick(host)}index=i;options[i].setAttribute("aria-pressed","true");onPick(i)}wheelFeedback.paint(host,i=>options[i],options.length,40)}host.addEventListener("scroll",()=>choose(Math.round(host.scrollTop/40),false),{passive:true});host.addEventListener("click",ev=>{const option=ev.target.closest("[data-index]");if(option)choose(Number(option.dataset.index),true)});host.addEventListener("keydown",ev=>{if(ev.key==="ArrowDown"||ev.key==="ArrowUp"){ev.preventDefault();choose(index+(ev.key==="ArrowDown"?1:-1),true);options[index].focus({preventScroll:true})}});choose(picked,true);requestAnimationFrame(()=>{if(host.isConnected){host.scrollTop=index*40;wheelFeedback.paint(host,i=>options[i],options.length,40)}})}
/* @shoe-part boxSizeQuantityWheel */
function boxSizeQuantityWheel(host,picked,onPick){const track=document.createElement("div");track.className="box-qty-track",track.style.height=(BOX_SIZE_MAX+3)*33+"px";const cells=Array.from({length:11},()=>{const el=document.createElement("span");return el.className="box-qty-option",el.setAttribute("aria-hidden","true"),wheelFeedback.face(el),track.appendChild(el),el});host.appendChild(track);const clamp=n=>Math.max(0,Math.min(BOX_SIZE_MAX,n));let index=-1,timer;wheelFeedback.bind(host);function choose(n,snap=!1){const next=clamp(n);if(next!==index&&index>=0)wheelFeedback.tick(host);next!==index&&(index=next,host.setAttribute("aria-valuenow",String(index)),cells.forEach((el,i)=>{const value=index+i-5;el.hidden=value<0||value>BOX_SIZE_MAX,!el.hidden&&(el.dataset.wheelValue=String(value),el.firstElementChild.textContent=String(value),el.style.top=(value+1)*33+"px",el.classList.toggle("selected",value===index))}),onPick(index)),snap&&host.scrollTop!==index*33&&(host.scrollTop=index*33);wheelFeedback.qtyPaint(host,cells)}host.addEventListener("scroll",()=>{choose(Math.round(host.scrollTop/33)),clearTimeout(timer),timer=setTimeout(()=>{host.isConnected&&choose(Math.round(host.scrollTop/33),!0)},140)},{passive:!0}),host.addEventListener("click",ev=>{const option=ev.target.closest("[data-wheel-value]");option&&choose(Number(option.dataset.wheelValue),!0)}),host.addEventListener("keydown",ev=>{const steps={ArrowUp:-1,ArrowDown:1,PageUp:-10,PageDown:10};Object.prototype.hasOwnProperty.call(steps,ev.key)&&(ev.preventDefault(),choose(index+steps[ev.key],!0)),(ev.key==="Home"||ev.key==="End")&&(ev.preventDefault(),choose(ev.key==="Home"?0:BOX_SIZE_MAX,!0))}),choose(picked,!0)}
/* @shoe-part openShoeSelect */
let openShoeSelect=null;
/* @shoe-part initShoeWheel */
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

/* @shoe-end */
