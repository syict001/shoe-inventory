'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const entries=['v3/index.html','v3-test/index.html'];
const blocks=[
  {
    "id": "business-core",
    "a": "const TABLES=",
    "b": "typeof module<\"u\""
  },
  {
    "id": "receipt-rendering",
    "a": "const SLIP_TYPES",
    "b": "function showBusinessReceipt"
  },
  {
    "id": "purchase-detail",
    "a": "function purchaseDetail(",
    "b": "function saleDetail("
  },
  {
    "id": "shipment-number",
    "a": "function shipmentNumberField",
    "b": "function showDetail"
  },
  {
    "id": "stock-filter-layout",
    "a": "function stockFilterPanel",
    "b": "function wireStockFilters"
  }
];
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const styleIds=["layout-1","layout-2","layout-4","layout-5","layout-6","layout-7"];
function bundle(html) {
 const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(script.length!==2) throw Error('Expected two inline scripts');
 let js=script[1][1];
 const oldHash=hash(js);
 if(!html.includes(oldHash)) throw Error('Existing bundle does not match its CSP');
 for(const {id,a,b} of blocks.concat([{"id":"front-helpers","a":"function appAlert","b":"function renderPickingImages"},{"id":"picking-images","a":"function renderPickingImages","b":"const TABLES="},{"id":"legacy-wechat-ui","a":"function appDialogCompat","b":"const interfaceTranslations"},{"id":"wechat-confirm-state","a":"function confirmWarehouseSent","b":"function warehouseReminder"}])){
  const i=js.indexOf(a),j=js.indexOf(b,i+1);
  if(i<0||j<=i||js.indexOf(a,i+1)>=0||js.indexOf(b,j+1)>=0) throw Error('Ambiguous or missing shared block '+id);
  const source=fs.readFileSync(path.resolve(root,'v3/shared',id+'.js'),'utf8');
  if(!source.startsWith(a)||/<\/script/i.test(source)) throw Error('Invalid shared block '+id);
  js=js.slice(0,i)+source+js.slice(j);
 }
 const at=script[1].index+'<script>'.length;
 let next=(html.slice(0,at)+js+html.slice(at+script[1][1].length)).replace(oldHash,()=>hash(js));
 for(const id of styleIds){
  const open='<style data-v3-shared="'+id+'">',i=next.indexOf(open),a=i+open.length,b=next.indexOf('</style>',a);
  if(i<0||b<a||next.indexOf(open,a)>=0) throw Error('Ambiguous or missing shared style '+id);
  const css=fs.readFileSync(path.resolve(root,'v3/shared',id+'.css'),'utf8');
  if(/<\/style/i.test(css)) throw Error('Invalid shared style '+id);
  next=next.slice(0,a)+css+next.slice(b);
 }
 return next;
}
if(require.main===module){
 const write=process.argv[2]==='--write';
 if(!write&&process.argv[2]&&process.argv[2]!=='--check')throw Error('Use --write or --check');
 for(const file of entries){
  const name=path.resolve(root,file),old=fs.readFileSync(name,'utf8'),next=bundle(old);
  if(old===next)continue;
  if(write)fs.writeFileSync(name,next);else{console.error(file+' is out of sync with v3/shared; run --write and check the diff');process.exitCode=1;}
 }
}
module.exports={bundle};
