/* @shoe-part -function-initClassicMusic----const-button-document-g */
(function initClassicMusic(){
const button=document.getElementById("classicMusic"),language=document.getElementById("interfaceLanguage"),panel=document.getElementById("classicPanel"),slot=document.getElementById("classicFrame"),status=document.getElementById("classicStatus"),more=document.getElementById("classicNext"),hide=document.getElementById("classicHide"),stop=document.getElementById("classicStop");
if(!button||!language||!panel||!slot||!status||!more||!hide||!stop)return;
const tracks=[["棋子","1443363501"],["牵手","263506259"],["如果云知道","1442596377"],["城里的月光","1442421110"],["宽容","715837617"],["吻别","1443431915"],["沙滩","1416149932"],["梦醒了","993867641"],["相见恨晚","331492934"]];
let previous=-1,current=null;
const msg=()=>language.value==="en"?["♫ Oldies","Minimize","Next song","No installation. Signed-out listeners can play a short preview.","Apple Music web player","♫ Show music","Stop"]:language.value==="ja"?["♫ 懐メロ","閉じる","次の曲","インストール不要。未ログインの場合は短い試聴のみ。","Apple Music ウェブプレーヤー","♫ 音楽を表示","停止"]:["♫ 随机老歌","收起音乐","换一首","无需安装。未登录时可试听约 30 秒。","Apple Music 网页播放器","♫ 展开音乐","停止"];
function label(){const l=msg(),collapsed=panel.classList.contains("classic-collapsed");button.textContent=panel.hidden?l[0]:collapsed?l[5]:l[1];button.setAttribute("aria-expanded",String(!panel.hidden&&!collapsed));more.textContent=l[2];hide.textContent=l[1];stop.textContent=l[6];status.textContent=(current?current[0]+" · ":"")+l[3];if(slot.firstElementChild)slot.firstElementChild.title=l[4]}
function collapse(on){panel.classList.toggle("classic-collapsed",on);panel.inert=on;for(const x of [more,hide,stop,slot.firstElementChild])if(x){if(on)x.tabIndex=-1;else x.removeAttribute("tabindex")}if(on){button.focus({preventScroll:true});panel.setAttribute("aria-hidden","true")}else panel.removeAttribute("aria-hidden");label()}
function choose(){const n=tracks.length-(previous<0?0:1);let i=Math.floor(Math.random()*n);if(previous>=0&&i>=previous)i++;previous=i;current=tracks[i];const player=document.createElement("iframe");player.title=msg()[4];player.setAttribute("sandbox","allow-scripts allow-same-origin");player.setAttribute("referrerpolicy","no-referrer");player.setAttribute("allow","encrypted-media https://embed.music.apple.com");player.src="https://embed.music.apple.com/cn/song/"+current[1];slot.replaceChildren(player);label()}
button.addEventListener("click",()=>{if(panel.hidden){panel.hidden=false;choose()}else collapse(!panel.classList.contains("classic-collapsed"))});
hide.addEventListener("click",()=>collapse(true));
stop.addEventListener("click",()=>{slot.replaceChildren();current=null;panel.hidden=true;collapse(false);button.focus({preventScroll:true})});
more.addEventListener("click",()=>{if(!panel.hidden)choose()});language.addEventListener("change",label);label();
})();

/* @shoe-end */
