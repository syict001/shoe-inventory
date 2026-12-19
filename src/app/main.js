/* @shoe-part root */
const root=document.getElementById("app"),nav=document.getElementById("nav"),dlg=document.getElementById("detail");
/* @shoe-part d */
let d,screen="home",mode="gate",saving=!1,cloudBlocked=!1;

/* @shoe-part lockUI */
function lockUI(on){saving=on,root.inert=on,nav.inert=on,document.getElementById("account").disabled=on}
/* @shoe-part act */
function act(fn,feedback,afterSave,renderAfter=true){const report=feedback||(message=>appAlert(message));if(mode!=="demo"&&V3Cloud.loginDeadline()&&Date.now()>=V3Cloud.loginDeadline()){checkLoginDeadline();return}if(saving||!d){feedback&&report("另一项保存尚未结束，请稍后再试");return}if(syncing){report("正在读取数据库，请稍后再点保存");return}if(cloudBlocked){report("正在重新连接数据库，请稍后再试"),syncCloud(!0);return}let old;const store=mode==="demo"?V3Demo:V3Cloud;try{old=appCloneData(d),fn()}catch(err){old&&(d=old),report(err.message);return}if(mode==="preview"){afterSave&&afterSave();if(renderAfter)render();return Promise.resolve(!0)}return lockUI(!0),document.getElementById("cloudStatus").textContent="正在保存…",store.save(d).then(()=>(document.getElementById("cloudStatus").textContent=mode==="demo"?"公开体验 · 已保存":"已保存至云端",afterSave&&afterSave(),renderAfter&&render(),!0),err=>(d=old,cloudBlocked=!0,document.getElementById("cloudStatus").textContent="保存未确认，正在自动恢复",feedback?report("保存未确认："+(err.message||"连接异常")+"。输入已保留，请核对后重试。"):appAlert(err.message+"。未确认的操作不会显示为成功，系统会自动重新读取，请核对。"),afterSave||render(),!1)).finally(()=>{lockUI(!1),cloudBlocked&&syncCloud(!0)})}
/* @shoe-part startWork */
function startWork(next,data){if(!validData(data))throw Error("云端资料格式不正确");mode=next,d=hydrateOrderNumbers(data),stockQuery=emptyStockQuery(),pendingRefresh=!1,screen="home",cloudBlocked=!1,resetNavigation(),document.getElementById("account").textContent=next==="preview"?"退出预览":"退出",document.getElementById("account").hidden=!1,nav.hidden=!1,document.getElementById("cloudStatus").textContent=next==="cloud"?"云端已连接":next==="preview"?"临时试用 · 退出不保留":"公开体验 · 仅限虚构资料",render()}
/* @shoe-part syncing */
let syncing=!1,syncPending=null,pendingRefresh=!1,stockQuery=emptyStockQuery();
/* @shoe-end */
