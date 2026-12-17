'use strict';
// V3 independent owner-only encrypted cloud storage. No service key in the client.
const V3Cloud=(()=>{
 const API='https://pswtuqtasfkthpahyudq.supabase.co',PUBLIC='sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S',TABLE='/rest/v1/inventory_v3_vault';
 let session=null,key=null,salt=null,revision=0,ready=false;
 const enc=new TextEncoder(),dec=new TextDecoder();
 const b64=bytes=>{let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''))};
 const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const rand=n=>crypto.getRandomValues(new Uint8Array(n));
 async function derive(pass,s){const raw=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 async function seal(value,k,s){const iv=rand(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(value)));return {version:1,salt:b64(s),iv:b64(iv),cipher:b64(new Uint8Array(cipher))}}
 async function open(payload,k){if(payload.version!==1)throw Error('不支持的加密格式');return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(payload.iv)},k,unb64(payload.cipher))))}
 function apiError(status,v){const c=v?.error_code||v?.code||'';if(c==='invalid_credentials')return '邮箱或登录密码不正确';if(c==='email_not_confirmed')return '请先验证邮箱';if(status===429)return '请求过于频繁，请稍后重试';return v?.msg||v?.message||v?.error_description||'请求失败 ('+status+')'}
 async function req(path,method='GET',body,bearer=session?.access_token){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);try{const r=await fetch(API+path,{method,headers:{apikey:PUBLIC,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{}),...(path.startsWith(TABLE)&&method!=='GET'?{Prefer:'return=representation'}:{})},signal:ctl.signal,cache:'no-store',...(body===undefined?{}:{body:JSON.stringify(body)})}),raw=await r.text();let v=null;try{v=raw?JSON.parse(raw):null}catch{throw Error('服务器响应异常')}if(!r.ok)throw Error(apiError(r.status,v));return v}finally{clearTimeout(timer)}}
 function setSession(v){if(!v?.access_token||!v?.user?.id)throw Error('登录响应异常');session={...v,expires_at:Date.now()/1000+Number(v.expires_in||3600)}}
 async function signIn(email,password){clear();setSession(await req('/auth/v1/token?grant_type=password','POST',{email,password},''));return session.user}
 async function signUp(email,password){const redirect='https://syict001.github.io/shoe-inventory/v3/';await req('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),'POST',{email,password},'');}
 async function refresh(){if(!session)throw Error('请先登录');if(session.expires_at<Date.now()/1000+60){const v=await req('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token},'');setSession(v)}}
 const path=()=>TABLE+'?user_id=eq.'+encodeURIComponent(session.user.id);
 async function read(){await refresh();const rows=await req(path()+'&select=payload,revision,write_id');if(!Array.isArray(rows)||rows.length>1)throw Error('云端数据异常');return rows[0]||null}
 async function status(){return !!(await read())}
 async function unlock(pass,confirmPass,initial){if(pass.length<12)throw Error('数据加密密码至少12位');const row=await read();if(row){const s=unb64(row.payload.salt),k=await derive(pass,s);let data;try{data=await open(row.payload,k)}catch{throw Error('数据加密密码错误，无法解密')};key=k;salt=s;revision=row.revision;ready=true;return data}
 if(pass!==confirmPass)throw Error('首次使用请确认加密密码');salt=rand(16);key=await derive(pass,salt);revision=0;ready=true;try{await save(initial);return initial}catch(e){ready=false;key=null;salt=null;throw e}}
 async function save(data){if(!ready||!key)throw Error('未解锁云端数据');await refresh();const payload=await seal(data,key,salt),write_id=crypto.randomUUID();if(JSON.stringify(payload).length>8000000)throw Error('云端容量达到上限，请减少附件照片');const next={payload,revision:revision+1,write_id,updated_at:new Date().toISOString()};let rows;
 try{rows=revision===0?await req(TABLE,'POST',{user_id:session.user.id,...next}):await req(path()+'&revision=eq.'+revision,'PATCH',next)}catch(err){try{const remote=await read();if(remote?.write_id===write_id){revision=remote.revision;return}if(remote&&remote.revision!==revision)throw Error('其他设备已更新，系统将自动更新，请重试');}catch(e){if(e.message.includes('其他设备'))throw e;throw Error('保存结果无法确认，系统将自动更新');}throw Error('保存未成功：'+err.message)}
 if(rows?.length!==1)throw Error('其他设备已更新，系统将自动更新，请重试');revision=rows[0].revision;}
 async function sync(onlyChanges=false){if(!ready)throw Error('未解锁');if(onlyChanges){await refresh();const rows=await req(path()+'&select=revision');if(rows?.length===1&&rows[0].revision===revision)return null;}const row=await read();if(!row)throw Error('云端资料不存在');if(onlyChanges&&row.revision===revision)return null;const data=await open(row.payload,key);revision=row.revision;return data}
 function clear(){session=null;key=null;salt=null;ready=false;revision=0}
 async function logout(){try{if(session)await req('/auth/v1/logout','POST')}finally{clear()}}
 return {signIn,signUp,status,unlock,save,sync,logout,clear};
})();

