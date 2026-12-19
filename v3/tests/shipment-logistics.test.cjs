'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const vm=require('node:vm');
const read=path=>readFileSync(resolve(__dirname,'../..',path),'utf8');
const html=read('v3-test/index.html');
function section(filename,name){
 const code=read(filename).split('/* @shoe-part '+name+' */\n')[1].split(/\n\/\* @shoe-(?:part |end)/)[0];
 assert(html.includes(code));
 return code;
}
const source='src/pages/shipment/shipment.view.js';
const run=(env,names)=>vm.runInContext(names.map(n=>section(source,n)).join('\n'),vm.createContext(env));
const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function ui(guest=false){
 const inputs=Object.fromEntries(['carrier','tracking_no','freight_fen','courier_name','courier_phone']
  .map(k=>[k,{value:'',focus(){this.focused=true;}}]));
 const fields={"#whPhoto":{files:[]},"#whNote":{value:''},"#whSave":{},"[role=status]":{},'[data-action="close"]':{}};
 const dlg={innerHTML:'',querySelector:key=>fields[key]??inputs[/="(.+)"\]$/.exec(key)[1]],
  querySelectorAll:()=>Object.values(inputs),addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};
 const sent=[];const env={dlg,warehouseSnapshot:{orders:[{id:'order',number:'XS-001'}],revision:7},warehouseGuest:guest,
  warehouseConfirming:false,warehouseDeliveryFields:()=>'',btn:()=>'',e:escape,
  warehousePhotoBase64:async file=>file?.blob??'',warehouseRpc:async (endpoint,body)=>{
   sent.push([endpoint,JSON.parse(JSON.stringify(body))]);return {status:env.result??'saved'};
  }};
 run(env,['warehouseLogisticsFields','warehouseShipEvidence']);
 env.warehouseShipEvidence('order',{});
 return {env,dlg,inputs,fields,sent,confirm:()=>fields['#whSave'].onclick()};
}
test('库房可空填发货，有填写则一并提交并保留物流单号前导零',async()=>{
 const a=ui();
 assert.match(a.dlg.innerHTML,/物流公司.*物流单号.*实际运费.*快递员姓名.*快递员电话.*发货照片.*物流备注/);
 assert.doesNotMatch(a.dlg.innerHTML,/required/);
 await a.confirm();
 assert.deepEqual(a.sent,[['ship_logistics',{p_sale:'order',p_revision:7,p_note:'',p_photo_base64:'',p_logistics:{}}]]);
 assert.equal(a.dlg.open,false);
 const b=ui();
 Object.assign(b.inputs.tracking_no,{value:' 001ABC '});
 Object.assign(b.inputs.freight_fen,{value:'12,30'});
 b.fields['#whPhoto'].files=[{blob:'/9j/2Q=='}];b.fields['#whNote'].value=' 分两箱 ';
 await b.confirm();
 assert.deepEqual(b.sent,[['ship_logistics',{p_sale:'order',p_revision:7,p_note:'分两箱',p_photo_base64:'/9j/2Q==',
  p_logistics:{tracking_no:'001ABC',freight_fen:1230}}]]);
});
test('格式错或保存冲突不清空已填内容；测试免登录显示同一物流表单',async()=>{
 const a=ui();
 a.inputs.freight_fen.value='-1';await a.confirm();
 assert.equal(a.sent.length,0);
 assert.equal(a.inputs.freight_fen.focused,true);
 a.inputs.freight_fen.value='0';a.inputs.carrier.value='顺丰';a.env.result='conflict';
 await a.confirm();
 assert.equal(a.sent[0][1].p_logistics.freight_fen,0);
 assert.equal(a.dlg.open,true);
 assert.equal(a.inputs.carrier.value,'顺丰');
 assert.match(a.fields['[role=status]'].textContent,/订单已更新/);
 assert.match(ui(true).dlg.innerHTML,/物流单号/);
});
test('同一个物流详情显示零运费并转义输入，不在正式版显示测试表单',()=>{
 const env={e:escape,document:{createElement:tag=>({tag,style:{}})}};
 run(env,['warehouseLogisticsFields','warehouseDetailField','warehouseEvidencePreview']);
 const host={isConnected:true,parts:[],replaceChildren(){this.parts=[];},
  insertAdjacentHTML(_,value){this.parts.push(value);},append(value){this.parts.push(value);}};
 env.warehouseEvidencePreview(host,{carrier:'<图片>',tracking_no:'00021',freight_fen:0,note:'分箱',photo:'/9j/2Q=='});
 assert.match(host.parts[0],/&lt;图片&gt;.*00021.*0\.00/);
 assert.equal(host.parts[1].textContent,'物流备注：分箱');
 assert.equal(host.parts[2].src,'data:image/jpeg;base64,/9j/2Q==');
 assert.doesNotMatch(read('v3/index.html'),/data-wh-logistics|ship_logistics/);
});
