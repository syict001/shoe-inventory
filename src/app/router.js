/* @shoe-part navSession */
let navSession="", navState=null, navClosePending=null, draftTouched=false;

/* @shoe-part navWrite */
function navWrite(state,replace=false){navState=state;try{history[replace?"replaceState":"pushState"](state,"",location.href)}catch(err){}}

/* @shoe-part navSnapshot */
function navSnapshot(layer="",depth=0){return {shoeNav:navSession,screen,filter:typeof filter==="string"?filter:"all",shipFilter:shipFilterKey,returnFilter:returnView,layer,depth}}

/* @shoe-part resetNavigation */
function resetNavigation(){navClosePending=null;draftTouched=false;if(mode==="gate"){navSession="";navState=null;return}navSession=appRandomUUID();navWrite(navSnapshot("",0),true)}

/* @shoe-part rememberScreen */
function rememberScreen(){if(mode==="gate"||!navSession)return;if(!navState||navState.screen!==screen){draftTouched=false;navWrite(navSnapshot("",(navState?.depth||0)+1));return}if(!navState.layer&&(screen==="records"&&navState.filter!==filter||screen==="ship"&&navState.shipFilter!==shipFilterKey||screen==="return"&&navState.returnFilter!==returnView)){navWrite(navSnapshot("",navState.depth),true)}}

/* @shoe-part mayLeaveDraft */
function mayLeaveDraft(){return !draftTouched||!["purchase","sale"].includes(screen)||appConfirm("当前单据尚未保存，返回会丢弃未保存的输入。确定返回吗？")}

/* @shoe-part root-addEventListener--input--ev---if-ev-isTrusted--- */
root.addEventListener("input",ev=>{if(ev.isTrusted&&["purchase","sale"].includes(screen))draftTouched=true});

/* @shoe-part root-addEventListener--change--ev---if-ev-isTrusted-- */
root.addEventListener("change",ev=>{if(ev.isTrusted&&["purchase","sale"].includes(screen))draftTouched=true});

/* @shoe-part navigationDialog */
function navigationDialog(view,layer){if(!view||view.dataset.navBound)return;view.dataset.navBound="1";const show=view.showModal.bind(view);view.showModal=function(){const wasOpen=view.open;show();if(!wasOpen&&mode!=="gate"&&navSession&&navState?.layer!==layer){navWrite(navSnapshot(layer,(navState?.depth||0)+1))}};view.addEventListener("close",()=>{if(mode==="gate"||view.open||navState?.layer!==layer||history.state?.shoeNav!==navSession)return;navClosePending=layer;try{history.back()}catch(err){navClosePending=null;navWrite(navSnapshot("",Math.max(0,navState.depth-1)),true)}})}

/* @shoe-part appBack */
function appBack(){if(saving){appAlert("正在保存，请稍候再返回。");return}const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open){wheel.close();return}const zoom=document.getElementById("textZoom");if(zoom?.open){zoom.close();return}if(dlg.open){dlg.close();return}if(mode==="gate")return;if(navState?.depth>0&&history.state?.shoeNav===navSession){history.back();return}if(screen!=="home")route("home")}

/* @shoe-part window-addEventListener--popstate--ev---if-mode----ga */
window.addEventListener("popstate",ev=>{if(mode==="gate"||!navSession)return;const previous=navState,target=ev.state;if(!target||target.shoeNav!==navSession||!screenNames.has(target.screen)){if(previous&&screen!=="home"){navWrite(previous);if(!saving)route("home");}return}const pending=navClosePending;navClosePending=null;if(saving||(!pending&&target.screen!==screen&&!mayLeaveDraft())){navWrite(previous||navSnapshot());if(saving)appAlert("正在保存，请稍候再返回。");return}navState=target;const wheel=document.getElementById("shoeSelectWheel");if(wheel?.open&&target.layer!=="wheel")wheel.close();const zoom=document.getElementById("textZoom");if(zoom?.open&&target.layer!=="zoom"&&target.layer!=="wheel")zoom.close();if(dlg.open&&target.layer!=="detail"&&target.layer!=="zoom"&&target.layer!=="wheel"){if(pending==="detail"){navWrite(navSnapshot("detail",target.depth+1));return}dlg.close()}if(target.layer==="wheel"&&!wheel?.open||target.layer==="zoom"&&!zoom?.open||target.layer==="detail"&&!dlg.open){navWrite({...target,layer:""},true)}if(target.screen!==screen){filter=target.filter||"all";shipFilterKey=target.shipFilter||"all";returnView=target.returnFilter||"pending";returnPageNo=1;route(target.screen,true)}else if(screen==="records"&&target.filter!==filter){filter=target.filter||"all";render()}else if(screen==="ship"&&(target.shipFilter||"all")!==shipFilterKey){shipFilterKey=target.shipFilter||"all";render()}else if(screen==="return"&&(target.returnFilter||"pending")!==returnView){returnView=target.returnFilter||"pending";returnPageNo=1;render()}});

/* @shoe-part navigationDialog-dlg--detail---- */
navigationDialog(dlg,"detail");

/* @shoe-part refreshView */
function refreshView(){if(screen==="finance"){financePage();return}const keys=[...root.querySelectorAll("input[id],select[id]")].filter(x=>x.type!=="file").map(x=>[x.id,x.value]),y=window.scrollY;render();for(const[id,value]of keys){const el=document.getElementById(id);el&&(el.value=value,el.dispatchEvent(new Event("change")),el.tagName==="INPUT"&&el.dispatchEvent(new Event("input")))}window.scrollTo(0,y)}
/* @shoe-part route */
function route(s,fromHistory=false,returnFilter="pending"){if(saving&&!fromHistory){appAlert("正在保存，请稍候再返回。");return}if(!fromHistory&&s!==screen&&!mayLeaveDraft())return;if(s!==screen)draftTouched=false;s==="return"&&screen!=="return"&&!fromHistory&&(returnView=returnFilter,returnPageNo=1);screen=s;render();window.scrollTo(0,0);syncCloud(!0)}
/* @shoe-part render */
function render(){rememberScreen();nav.innerHTML=items.map(([k,i,t])=>'<button data-go="'+k+'" class="'+(screen===k?"active":"")+'"><span>'+i+"</span>"+t+"</button>").join(""),screen==="home"?(home(),(mode==="cloud"||mode==="preview")&&V3Visit.offer()):screen==="purchase"?entry(!0):screen==="sale"?entry(!1):screen==="ship"?shipping():screen==="stock"?stock():screen==="stockboxes"?stockBoxes():screen==="return"?returnPage():screen==="finance"?financePage():screen==="customers"||screen==="suppliers"?partiesPage(screen):records()}
/* @shoe-end */
