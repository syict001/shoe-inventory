const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed,sale,notifyWarehouse}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),flush=()=>new Promise(r=>setImmediate(r));
function mock(mode){
 const payload=seed(),id=sale(payload,{customer:'仓库测试客户',delivery:{recipient:'测试收货人',phone:'024-0000-0100',delivery_address:'虚构地址'},lines:[{variant_id:payload.variants[0].id,qty:3,price:55},{variant_id:payload.variants[0].id,qty:2,price:55}]});
 notifyWarehouse(payload,id);
 const shared=[],copied=[],alerted=[],writes=[];
 let cancelFirst=mode==='cancel';
 const dom=new DOM(html,{url:'https://warehouse-sharing.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.scrollTo=()=>{};w.alert=msg=>alerted.push(msg);
  if(mode==='native'||mode==='cancel'||mode==='fallback'){
   w.navigator.canShare=()=>mode!=='fallback';
   w.navigator.share=async data=>{shared.push(data);if(cancelFirst){cancelFirst=false;throw new w.DOMException('Cancelled','AbortError')}};
  }
  if(mode!=='manual')Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async value=>copied.push(value)}});
  else w.document.execCommand=()=>false;
  w.fetch=async(url,o)=>{
   if(!url.endsWith('_read'))writes.push(o.body);
   const b=JSON.parse(o.body);return Response.json(b.p_revision===1?{revision:1}:{revision:1,payload});
  };
 }});
 const w=dom.window,q=s=>w.document.querySelector(s);
 const open=async()=>{await q('#demoEntry').onclick();q('#nav [data-go="ship"]').click();await flush();q('[data-action="wechat:'+id+'"]').click();};
 return {w,q,id,shared,copied,alerted,writes,open};
}
test('WeChat reminder opens a read-only preview; only a separate share action passes plain text to the phone',{skip:!DOM},async()=>{
 const {w,q,shared,copied,writes,open}=mock('native');
 try{
  await open();
  assert.equal(shared.length,0);assert.equal(copied.length,0);
  const v=q('#pickingPreview');assert.equal(v.readOnly,true);
  assert.match(v.value,/仓库配货单[\s\S]*仓库测试客户[\s\S]*024-0000-0100[\s\S]*合计：5 双/);
  q('#pickingShare').click();await flush();
  assert.deepEqual(Object.keys(shared[0]),['text']);
  assert.equal(shared[0].text,v.value);
  assert.match(q('#pickingStatus').textContent,/不会确认消息是否已发送/);
  assert.equal(writes.length,0);
 }finally{await flush();w.close()}
});
test('cancelled share leaves the preview and clipboard untouched until copied explicitly',{skip:!DOM},async()=>{
 const {w,q,shared,copied,writes,open}=mock('cancel');
 try{
  await open();q('#pickingShare').click();await flush();
  assert.equal(shared.length,1);assert.equal(copied.length,0);
  assert.equal(q('#detail').open,true);assert.match(q('#pickingStatus').textContent,/未完成分享/);
  q('#pickingCopy').click();await flush();
  assert.equal(copied[0],q('#pickingPreview').value);
  assert.match(q('#pickingStatus').textContent,/已复制/);
  assert.equal(writes.length,0);
 }finally{await flush();w.close()}
});
for(const mode of ['fallback','manual'])test('no share support: '+mode+' leaves WeChat sending manual',{skip:!DOM},async()=>{
 const {w,q,shared,copied,writes,open}=mock(mode);
 try{
  await open();assert.equal(q('#pickingShare'),null);
  q('#pickingCopy').click();await flush();
  const v=q('#pickingPreview');
  if(mode==='fallback')assert.equal(copied[0],v.value);
  else{
   assert.equal(v.selectionStart,0);assert.equal(v.selectionEnd,v.value.length);
   assert.match(q('#pickingStatus').textContent,/已选中/);
   assert.equal(copied.length,0);
  }
  assert.equal(shared.length,0);assert.equal(writes.length,0);
 }finally{await flush();w.close()}
});

test('picking PNG keeps all lines across pages and contains no remote resources',()=>{
 const vm=require('node:vm'),steps=[];
 const context=vm.createContext({
  document:{createElement(node){assert.equal(node,'canvas');return {
   getContext:()=>({measureText:t=>({width:t.length*35}),fillRect(){},fillText:t=>steps.push(t)}),
   toDataURL:t=>{assert.equal(t,'image/png');return 'data:image/png;base64,AA=='}
  }}}
 });
 const code=fs.readFileSync(path.join(__dirname,'../tools/picking-images.js'),'utf8');
 const draw=vm.runInContext(code+'\nrenderPickingImages',context);
 const orders=Array.from({length:55},(_,i)=>'型号：SKU-'+(i+1)+' × 2 双');
 const preview=['【仓库配货单】','单号：XS-261218-001',...orders,'合计：110 双'].join('\n');
 const images=draw(preview,'XS-261218-001');
 assert.equal(images.length,2);
 assert.deepEqual(Array.from(images,x=>x.name),['配货单-XS-261218-001-1.png','配货单-XS-261218-001-2.png']);
 for(const text of [...orders,'合计：110 双'])assert.equal(steps.filter(s=>s===text).length,1);
});
test('picture preview can be saved even when the browser cannot hand images to a share target',{skip:!DOM},async()=>{
 const {w,q,shared,writes,open}=mock('fallback');
 w.HTMLCanvasElement.prototype.getContext=()=>({measureText:t=>({width:t.length*32}),fillRect(){},fillText(){}});
 w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,AA==';
 try{
  await open();q('#pickingImage').click();
  assert.equal(q('.picking-image').src,'data:image/png;base64,AA==');
  assert.match(q('.picking-download').download,/配货单-.*\.png/);
  assert.match(q('#detail').textContent,/微信相册/);
  assert.equal(q('.picking-image-card button'),null);
  assert.equal(shared.length,0);assert.equal(writes.length,0);
  q('#pickingImageBack').click();assert.ok(q('#pickingCopy'));
 }finally{await flush();w.close()}
});
test('picture share sends one local PNG file and never shares before the user chooses it',{skip:!DOM},async()=>{
 const {w,q,shared,writes,open}=mock('native');
 w.HTMLCanvasElement.prototype.getContext=()=>({measureText:t=>({width:t.length*32}),fillRect(){},fillText(){}});
 w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,AA==';
 try{
  await open();q('#pickingImage').click();assert.equal(shared.length,0);
  q('.picking-image-card button').click();await flush();
  assert.deepEqual(Object.keys(shared[0]),['files']);
  assert.equal(shared[0].files[0].type,'image/png');
  assert.match(shared[0].files[0].name,/配货单-.*\.png/);
  assert.equal(writes.length,0);
 }finally{await flush();w.close()}
});
