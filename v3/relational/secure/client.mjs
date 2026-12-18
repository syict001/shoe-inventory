import {accountKey,blankFormal,decryptRecords,encryptRecords,newSalt} from './format.mjs';

// Transport takes only auth-bound functions; it is never given the passphrase
// or plaintext data. There is deliberately no fallback to the old vault.
export function secureClient(owner,transport,environment){
 if(!['test','prod'].includes(environment))throw Error('账套环境无效');
 const domain=environment+':'+owner;
 let key=null,salt=null,revision=0,pending=false;
 return {
  async unlock(password,confirm){
   const current=await transport.load(null);
   if(!current){
    if(password!==confirm)throw Error('两次账套加密密码不一致');
    const first=blankFormal();
    salt=newSalt();key=await accountKey(password,salt);revision=0;
    try{await this.save(first);return first;}catch(err){this.clear();throw err;}
   }
   const candidate=await accountKey(password,current.payload.salt);
   const data=await decryptRecords(domain,current.revision,current.payload,candidate);
   key=candidate;salt=current.payload.salt;revision=current.revision;return data;
  },
  async openWithTestKey(bundle){
   if(environment!=='test'||!bundle?.key||typeof bundle.salt!=='string')throw Error('此账号未开通测试账套');
   const raw=Uint8Array.from(atob(bundle.key),value=>value.charCodeAt(0));
   if(raw.length!==32)throw Error('测试账套密钥格式错误');
   let candidate;
   try{candidate=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);}
   finally{raw.fill(0);}
   const current=await transport.load(null);
   if(!current||current.payload?.salt!==bundle.salt)throw Error('没有找到可用的测试账套');
   const data=await decryptRecords(domain,current.revision,current.payload,candidate);
   key=candidate;salt=current.payload.salt;revision=current.revision;
   return data;
  },
  async save(data){
   if(!key||pending)throw Error('请先解锁账套并等待上一次保存结束');
   pending=true;
   try{
    const prev=revision,next=prev+1,writeId=crypto.randomUUID(),activeKey=key;
    const ciphertext=await encryptRecords(domain,next,data,key,salt);
    if(key!==activeKey) throw Error('账号已锁定');
    let result;
    try{result=await transport.save(prev,writeId,ciphertext);}
    catch(err){
     const r=await transport.load(null);
     if(!r||r.write_id!==writeId||r.revision!==next)throw err;
     result={status:'saved',revision:next};
    }
    if(result?.status!=='saved'||result.revision!==next)throw Error('其他设备已更新，请重新读取后再保存');
    if(key!==activeKey)throw Error('账号已锁定');
    revision=next;
   }finally{pending=false;}
  },
  async sync(onlyChanges=true){
   if(!key)throw Error('请先解锁账套');
   const current=await transport.load(onlyChanges?revision:null);
   if(current?.same)return null;
   if(!current)throw Error('云端账套不存在');
   const data=await decryptRecords(domain,current.revision,current.payload,key);
   revision=current.revision;return data;
  },
  clear(){key=null;salt=null;revision=0;}
 };
}
