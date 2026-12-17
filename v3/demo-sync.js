'use strict';
// Only the public, synthetic demo workspace. Never pass account state here.
const V3Demo=(()=>{
 const API='https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/';
 const PUBLIC='sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S';
 let revision=null;
 async function rpc(name,body){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);
  try{
   const r=await fetch(API+name,{method:'POST',headers:{apikey:PUBLIC,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:ctl.signal});
   if(!r.ok)throw Error(r.status===429?'访问太频繁，请稍后再试':'体验数据库暂时无法连接（'+r.status+'）');
   return await r.json();
  }finally{clearTimeout(timer)}
 }
 function accept(row){
  if(!Number.isSafeInteger(row?.revision)||row.revision<1||!row.payload||!TABLES.every(t=>Array.isArray(row.payload[t])))throw Error('体验云端资料格式异常');
  revision=row.revision;
  return row.payload;
 }
 async function sync(onlyChanges=false){
  const row=await rpc('inventory_v3_demo_read',{p_revision:onlyChanges?revision:null});
  if(row?.revision===revision&&onlyChanges&&row.payload===undefined)return null;
  return accept(row);
 }
 async function save(data){
  if(revision===null)throw Error('请先连接体验数据库');
  const current=revision,writeId=crypto.randomUUID();
  if(new TextEncoder().encode(JSON.stringify(data)).length>3000000)throw Error('体验空间不足，请减少样例图片');
  let result;
  try{result=await rpc('inventory_v3_demo_write',{p_expected:current,p_write_id:writeId,p_payload:data})}
  catch(err){
   // If the server wrote successfully but the response was lost, do not duplicate the change.
   try{const row=await rpc('inventory_v3_demo_read',{p_revision:null});if(row?.write_id===writeId){accept(row);return}}catch{}
   throw err;
  }
  if(result?.status==='conflict')throw Error('其他设备已更新，本次没有覆盖云端，系统将自动更新，请重新操作');
  if(result?.status==='rate')throw Error('体验区保存太频繁，请稍后再试');
  if(result?.status!=='saved'||result.revision!==current+1)throw Error('体验保存未成功');
  revision=result.revision;
 }
 function clear(){revision=null}
 return {sync,save,clear};
})();

