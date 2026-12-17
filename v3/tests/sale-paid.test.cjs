const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {seed}=require('../core.js');
let DOM;try{DOM=require('jsdom').JSDOM}catch{}
for(const language of ['zh','en','ja'])test('sales require explicit payment, calculate totals and store the original values in '+language,{skip:!DOM},async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 let payload=seed(),revision=1,writes=0,alerts=[];
 const dom=new DOM(html,{url:'https://local-sales.invalid/v3/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.localStorage.setItem('bailing-interface-language',language);
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.alert=s=>alerts.push(s);w.scrollTo=()=>{};
  w.fetch=async(url,o)=>{const args=JSON.parse(o.body);if(url.endsWith('_read'))return Response.json(args.p_revision===revision?{revision}:{revision,payload});writes++;payload=args.p_payload;return Response.json({status:'saved',revision:++revision})};
 }});
 const w=dom.window,q=s=>w.document.querySelector(s),settle=()=>new Promise(r=>setImmediate(r));
 const fill=(el,value)=>{el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
 const page=async()=>{q('#nav [data-go="sale"]').click();await settle();return q('#entry')};
 const prepare=(f)=>{fill(f.elements.party,'虚构测试客户');const variant=f.elements.variant_id;variant.value=variant.options[1].value;fill(f.elements.qty,'5');fill(f.elements.price,'80')};
 const submit=async(f)=>{f.requestSubmit(f.querySelector('button:not([type])'));await settle();await settle()};
 try{
  await q('#demoEntry').onclick();
  const choose=(f,kind)=>{f.elements.collection_state.value=kind;f.elements.collection_state.dispatchEvent(new w.Event('change',{bubbles:true}))};
  let f=await page();prepare(f);assert.equal(f.elements.paid.value,'');await submit(f);assert.equal(writes,0);
  choose(f,'full');assert.equal(f.elements.paid.value,'400.00');assert.equal(f.elements.paid.readOnly,true);
  fill(f.elements.qty,'6');assert.equal(f.elements.paid.value,'480.00');
  choose(f,'partial');assert.equal(f.elements.paid.readOnly,false);
  fill(f.elements.paid,'480');assert.equal(f.elements.paid.checkValidity(),false);
  f.elements.payMethod.value='现金';
  fill(f.elements.paid,'200');fill(f.elements.qty,'5');assert.equal(f.elements.paid.value,'200');await submit(f);
  assert.equal(writes,1);assert.equal(payload.payments.at(-1).amount,200);assert.equal(payload.payments.at(-1).method,'现金');assert.equal(payload.sale_lines.at(-1).condition,'正品');
  f=await page();prepare(f);choose(f,'none');fill(f.elements.qty,'3');assert.equal(f.elements.paid.value,'0.00');
  const previous=payload.payments.length;await submit(f);assert.equal(writes,2);assert.equal(payload.payments.length,previous);
  f=await page();prepare(f);choose(f,'full');await submit(f);assert.equal(writes,3);assert.equal(payload.payments.at(-1).amount,400);
  q('#nav [data-go="purchase"]').click();
  const buy=q('#entry');assert.equal(buy.elements.paid.value,'0');assert.equal(q('#paidHint'),null);assert.deepEqual(alerts,[]);
 }finally{await settle();w.close()}
});
