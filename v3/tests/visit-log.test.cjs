const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),origin='https://syict001.github.io/shoe-inventory/v3/';
const wait=()=>new Promise(r=>setImmediate(r));
const devKey='bailing-visit-view-device', testCode='f0102030405060708090a0b0';
function session(paired,setup=false){
 const events=[];
 const dom=new DOM(html,{url:origin+(setup?'#private-visit-setup':''),runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{
   const bearer=o.headers.Authorization, data=o.body?JSON.parse(o.body):null;
   events.push({url,bearer,data,credentials:o.credentials,referrerPolicy:o.referrerPolicy});
   if(url.endsWith('_visit_record')||url.endsWith('_visit_nickname'))return new Response(null,{status:204});
   if(url.endsWith('_demo_read'))return Response.json({revision:1,payload:require('../core.js').seed()});
   if(url.includes('/auth/v1/token'))return Response.json({access_token:'authenticated-test-bearer',refresh_token:'test-refresh',user:{id:'owner'},expires_in:3600});
   if(url.includes('inventory_v3_vault'))return Response.json([]);
   if(url.endsWith('_visit_bind')){
    assert.equal(bearer,'Bearer authenticated-test-bearer');
    if(paired.device||data.p_code!==testCode)return Response.json({status:'locked'});
    assert.match(data.p_device,/^[0-9a-f]{64}$/);
    paired.device=data.p_device;
    return Response.json({status:'ok'});
   }
   if(url.endsWith('_visit_list')){
    assert.equal(bearer,'Bearer authenticated-test-bearer');
    return Response.json(data.p_device===paired.device?{status:'ok',times:data.p_limit===0?[]:[{opened_at:'2026-12-17T19:23:45Z',nickname:'小林'},{opened_at:'2026-12-17T19:21:00Z',nickname:null}]}:{status:'locked'});
   }
   throw Error('Unexpected endpoint '+url);
  };
 }});
 return {w:dom.window,events,q:s=>dom.window.document.querySelector(s)};
}
async function ownerLogin(s,hasEntry=true){
 const f=s.q('#loginForm');
 f.elements.email.value='owner@example.invalid';f.elements.password.value='fixture-password';
 f.requestSubmit();await wait();await wait();await wait();
 assert.ok(s.q('#unlockForm'));
 const button=s.q('[data-action="visit-private"]');
 if(hasEntry){assert.ok(button);button.click();await wait();await wait()}else assert.equal(button,null);
}
test('each page load records a separate server event, without sending an identity or auth token',{skip:!DOM},async()=>{
 const a=session({}),b=session({});
 try{
  for(const s of [a,b]){
   assert.equal(s.events.length,1);
   const row=s.events[0];
   assert.match(row.url,/_visit_record$/);assert.equal(row.bearer,undefined);
   assert.deepEqual(Object.keys(row.data),['p_open']);
   assert.match(row.data.p_open,/^[a-f0-9-]{36}$/);
   assert.equal(row.credentials,'omit');assert.equal(row.referrerPolicy,'no-referrer');
   assert.equal(s.q('[data-action="visit-private"]'),null,'visitors must not have an authenticated entry');
  }
  assert.notEqual(a.events[0].data.p_open,b.events[0].data.p_open);
 }finally{await wait();a.w.close();b.w.close()}
});
test('only a paired browser with the authenticated account can display visit times',{skip:!DOM},async()=>{
 const paired={},first=session(paired,true),second=session(paired),third=session(paired,true);
 const oldNow='2026-12-18 03:23:45';
 try{
  await ownerLogin(first);
  const form=first.q('#visitBindForm');
  assert.ok(form);assert.equal(first.q('.visit-times'),null);
  form.elements.visitCode.value=testCode;form.requestSubmit();await wait();await wait();await wait();
  assert.match(first.q('.visit-times').textContent,new RegExp(oldNow));
  assert.equal(first.w.localStorage.getItem(devKey),paired.device);
  assert.ok(!first.w.localStorage.getItem('visitCode'));
  assert.match(first.q('.visit-times').textContent,/小林.*匿名/);
  assert.equal(first.w.location.hash,'');
  await ownerLogin(second,false);
  assert.equal(second.q('.visit-times'),null);
  await ownerLogin(third);
  const invalid=third.q('#visitBindForm');
  invalid.elements.visitCode.value=testCode;invalid.requestSubmit();await wait();await wait();
  assert.match(third.q('[data-visit-bind-status]').textContent,/已使用/);
  assert.equal(second.q('.visit-times'),null);
  first.q('#detail [data-action="close"]').click();
  first.q('[data-action="visit-private"]').click();await wait();await wait();
  assert.match(first.q('.visit-times').textContent,new RegExp(oldNow));
  assert.equal(first.events.filter(r=>r.url.endsWith('_visit_record')).length,1);
 }finally{await wait();first.w.close();second.w.close();third.w.close()}
});

test('entering the demo anonymously sends no nickname, while opt-in sends only a volunteered alias',{skip:!DOM},async()=>{
 const a=session({}),b=session({});
 try{
  assert.equal(a.q('#demoNickname'),null);
  a.q('#demoEntry').click();assert.match(a.q('#demoNicknameNote').textContent,/不填为匿名/);
  assert.ok(a.q('#detail').open);
  await a.q('#demoAnonymous').onclick();await wait();
  assert.equal(a.events.filter(r=>r.url.endsWith('_visit_nickname')).length,0);
  b.q('#demoEntry').click();b.q('#demoNickname').value='小林';
  b.q('#demoNicknameForm').requestSubmit();await wait();await wait();
  const record=b.events.find(r=>r.url.endsWith('_visit_record'));
  const alias=b.events.find(r=>r.url.endsWith('_visit_nickname'));
  assert.equal(alias.bearer,undefined);
  assert.equal(alias.data.p_nickname,'小林');
  assert.equal(alias.data.p_open,record.data.p_open);
  assert.equal(b.q('[data-action="visit-private"]'),null);
 }finally{await wait();a.w.close();b.w.close()}
});
