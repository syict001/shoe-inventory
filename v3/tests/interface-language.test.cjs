const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase,sale}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'), key='bailing-interface-language';
const wait=()=>new Promise(r=>setImmediate(r));
function mockApp(payload,locale){
 return new DOM(html,{url:'https://locale-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  if(locale)w.localStorage.setItem(key,locale);
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=()=>{};
  w.fetch=async(url,o)=>{assert.match(url,/_read$/);const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload})};
 }});
}
test('English and Japanese translate the live UI without altering drafts, business enums, customer data or original slips',{skip:!DOM},async()=>{
 const d=seed();
 purchase(d,{supplier:'进货小铺',lines:[{sku:'型号001',name:'库存鞋款',color:'黑色',size:'40',qty:15,cost:32}]});
 const id=sale(d,{customer:'销售鞋店',memo:'销售备注',delivery:{recipient:'收货人小李',delivery_address:'测试地址'},lines:[{variant_id:d.variants.at(-1).id,qty:3,price:70}]});
 const dom=mockApp(d),w=dom.window,q=s=>w.document.querySelector(s);
 const locale=async value=>{const pick=q('#interfaceLanguage');pick.value=value;pick.dispatchEvent(new w.Event('change',{bubbles:true}));await wait()};
 const click=async s=>{q(s).click();await wait()};
 try{
  assert.equal(w.document.documentElement.lang,'zh-CN');
  await locale('en');
  assert.match(q('#app h1').textContent,/Bailing Shoe Inventory/);
  assert.equal(q('#demoEntry').textContent,'Try shared demo');
  await click('#register');assert.match(q('#signupForm').textContent,/Confirm password/);
  await click('#backLogin');
  await q('#demoEntry').onclick();await wait();
  assert.match(q('#app h1').textContent,/Dashboard/);
  await click('#nav [data-go="sale"]');
  assert.equal(q('#app h1').textContent,'New Sale');
  const f=q('#entry');f.elements.memo.value='保留我的输入';
  const option=f.querySelector('[name="collection_state"] option[value="full"]');
  assert.equal(option.textContent,'Paid in full');assert.equal(option.value,'full');
  const methods=f.querySelector('[name=payMethod]');
  assert.ok([...methods.options].some(x=>x.value==='现金'&&x.textContent==='Cash'));
  await locale('ja');
  assert.equal(q('#entry'),f);assert.equal(f.elements.memo.value,'保留我的输入');
  assert.equal(q('#app h1').textContent,'販売登録');assert.equal(option.textContent,'全額入金済み');
  assert.equal(w.localStorage.getItem(key),'ja');
  await click('#nav [data-go="home"]');await click('[data-action="records"]');await click('[data-action="detail:sale:'+id+'"]');
  assert.match(q('#detail').textContent,/販売注文詳細.*販売番号.*販売済み|販売注文詳細.*販売番号/);
  assert.match(q('#detail .compact-sale-detail').textContent,/销售鞋店/);
  assert.match(q('#detail .compact-sale-detail').textContent,/型号001 黑色\/40/);
  await click('[data-action="receipt:sale:'+id+'"]');
  assert.match(q('#saleReceipt').textContent,/销售单号/);
  await locale('zh');
  assert.match(q('#app h1').textContent,/业务记录/);
  assert.match(q('#saleReceipt').textContent,/销售单号/);
 }finally{await wait();w.close()}
 const reload=mockApp(d,'ja');
 try{
  assert.equal(reload.window.document.documentElement.lang,'ja');
  assert.match(reload.window.document.querySelector('#loginForm').textContent,/メールアドレス/);
 }finally{reload.window.close()}
});
