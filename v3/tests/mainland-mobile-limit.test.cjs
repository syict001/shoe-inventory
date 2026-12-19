const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../..",p),"utf8");
const find=(s,k)=>s.split("/* @shoe-part "+k+" */")[1].split(/\/\* @shoe-(?:part|end)/)[0];
function loadForms(){
 const ctx=vm.createContext({check:(ok,message)=>{if(!ok)throw Error(message);},phoneDigits:s=>(s.normalize('NFKC').match(/[0-9]/g)||[]).length});
 const forms=read("src/shared/forms.js");
 vm.runInContext(find(forms,"checkedPhone")+find(forms,"rejectOverlongPhone")+find(read("src/pages/shipment/shipment.service.js"),"deliveryInfo"),ctx);
 return ctx;
}
test("new mainland contact and shipping numbers require exactly 11 digits without a prefix",()=>{
 const {checkedNewMobilePhone:phone,deliveryInfo}=loadForms();
 assert.equal(phone("13800000121"),"13800000121");
 assert.equal(phone("１３８０００００１２１"),"13800000121");
 assert.equal(phone(""),"");
 for(const v of ["138000001","138000001212","+8613800000121","024-0000-0101","88800000121","138x0001212"]){
  assert.throws(()=>phone(v),/11 位/);
  assert.throws(()=>deliveryInfo({phone:v}),/11 位/);
 }
});
test("an unchanged legacy phone is preserved verbatim; pasted excess digits show a note and do not truncate",()=>{
 const {checkedNewMobilePhone:phone,rejectOverlongPhone:guard,deliveryInfo}=loadForms();
 const legacy="+86 (024) 0000-0101";
 assert.equal(phone(legacy,legacy),legacy);
 assert.equal(deliveryInfo({phone:legacy},legacy).phone,legacy);
 assert.throws(()=>phone(legacy+"5",legacy),/11 位/);
 const note={hidden:true};
 const input={value:"13800000121",selectionStart:11,selectionEnd:11,closest:()=>({querySelector:()=>note})};
 let stopped=false;guard({cancelable:true,preventDefault(){stopped=true;}},input,"9");
 assert.equal(stopped,true);assert.equal(note.hidden,false);assert.equal(input.value,"13800000121");
});
test("both builds use the limit and keep the original number when they populate an existing record",()=>{
 for(const file of ["v3/index.html","v3-test/index.html"]){
  const s=read(file);
  assert.ok(s.includes('autocomplete="tel-national" maxlength="11"'));
  assert.ok(s.includes('f.elements.phone.dataset.phoneOriginal=f.elements.phone.value'));
  assert.ok(s.includes('checkedNewMobilePhone(v,el.dataset.phoneOriginal)'));
 }
});
