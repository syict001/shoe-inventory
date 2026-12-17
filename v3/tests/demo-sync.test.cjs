const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const {TABLES,seed}=require('../core.js');

test('independent guests share trial changes without silently overwriting',async()=>{
 let row={revision:1,payload:seed(),write_id:null},loseResponse=false;
 const contexts=[];
 const client=()=>{
  const fetch=async(url,options)=>{
   assert.equal(options.headers.Authorization,undefined);
   const payload=JSON.parse(options.body),endpoint=new URL(url).pathname.split('/').pop();
   if(endpoint==='inventory_v3_demo_read')return Response.json(row.revision===payload.p_revision?{revision:row.revision}:row);
   assert.equal(endpoint,'inventory_v3_demo_write');
   if(payload.p_expected!==row.revision)return Response.json({status:'conflict'});
   row={revision:row.revision+1,payload:payload.p_payload,write_id:payload.p_write_id};
   if(loseResponse)throw Error('simulated response loss');
   return Response.json({status:'saved',revision:row.revision});
  };
  const c=vm.createContext({fetch,crypto:webcrypto,TABLES,TextEncoder,AbortController,setTimeout,clearTimeout});
  contexts.push(c);
  return vm.runInContext(fs.readFileSync(require.resolve('../demo-sync.js'),'utf8')+'\nV3Demo',c);
 };
 const first=client(),second=client();
 await assert.rejects(first.save(seed()),/先连接/);
 const a=await first.sync(),b=await second.sync();
 a.customers[0].name='虚构客户 A';
 await first.save(a);
 b.customers[0].name='虚构客户 B';
 await assert.rejects(second.save(b),/没有覆盖/);
 assert.equal((await second.sync()).customers[0].name,'虚构客户 A');
 assert.equal(await second.sync(true),null);
 const next=await second.sync();
 next.customers[0].name='虚构客户 C';
 loseResponse=true;
 await second.save(next);
 assert.equal((await first.sync(true)).customers[0].name,'虚构客户 C');
 assert.equal(row.revision,3);
});
