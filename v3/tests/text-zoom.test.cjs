const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,purchase}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('hold enlarges only a read-only cell; quick taps, scrolling, inputs and buttons behave normally',{skip:!DOM},async()=>{
 const payload=seed();
 const p=purchase(payload,{supplier:'测试供应商',lines:[{sku:'<模型>123',name:'测试鞋',color:'黑色',size:'38',qty:6,cost:45}]});
 const dom=new DOM(html,{url:'https://textzoom-test.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.PointerEvent=undefined;
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{assert.match(url,/_read$/);const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),zoom=q('#textZoom');
 const touch=(target,type,x=35,y=20)=>{const ev=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(ev,'touches',{value:type==='touchend'?[]:[{clientX:x,clientY:y,identifier:1}]});target.dispatchEvent(ev)};
 try{
  await q('#demoEntry').onclick();q('[data-action="records"]').click();
  const input=q('#recordSearch');
  input.value='测试供应商';input.dispatchEvent(new w.Event('input',{bubbles:true}));
  await wait(0);
  q('[data-action="detail:purchase:'+p+'"]').click();
  const cell=q('#detail tbody th'),closeBtn=q('#detail [data-action="close"]');
  touch(cell,'touchstart');touch(cell,'touchend');cell.click();
  assert.equal(zoom.open,false);
  touch(cell,'touchstart');touch(cell,'touchmove',60,22);await wait(495);
  assert.equal(zoom.open,false);
  touch(closeBtn,'touchstart');await wait(495);
  assert.equal(zoom.open,false);assert.equal(q('#detail').open,true);
  touch(cell,'touchstart');await wait(495);touch(cell,'touchend');
  assert.equal(zoom.open,true);
  assert.equal(q('#textZoomValue').textContent,'<模型>123 黑色/38');
  assert.equal(q('#textZoomValue').childElementCount,0);
  assert.equal(q('#detail').open,true);
  q('#textZoomClose').click();
  assert.equal(zoom.open,false);
  assert.equal(q('#detail').open,true);
  assert.equal(input.value,'测试供应商');
  await wait(0);
  cell.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  assert.equal(zoom.open,true);
  q('#textZoomClose').click();
  closeBtn.click();
  touch(input,'touchstart');await wait(495);
  assert.equal(zoom.open,false);
  assert.equal(input.value,'测试供应商');
 }finally{w.close()}
});
