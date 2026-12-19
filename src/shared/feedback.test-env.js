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
node.src="../v3/roller-click-wx3.wav";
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

/* @shoe-end */
