const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>readFileSync(path.join(__dirname,'../..',p),'utf8');
const shared=read('src/pages/home/home.view.js'), homepage=read('src/pages/home/home.view.test-env.js');
const source=shared.slice(shared.indexOf('/* @shoe-part homeWorkItems */'),shared.indexOf('/* @shoe-part renderWarehouseHome */'))+homepage;
const page=(mode)=>{
 const root={};
 const ctx={mode,root,d:{sales:[],returns:[]},inventory:()=>[],btn:(label,action)=>'<button data-action="'+action+'">'+label+'</button>',head:(title,actions)=>'<header>'+title+actions+'</header>',saleCards:()=>'',renderWarehouseHome:()=>{root.innerHTML='warehouse-home';}};
 vm.runInNewContext(source+'\nhome()',ctx);
 return root.innerHTML;
};
test('owner business records and finance appear exactly once, together below stats',()=>{
 for(const mode of ['cloud','demo','preview']){
  const html=page(mode),tiles=html.split('<h2>日常业务</h2>')[1];
  for(const [label,route] of [['业务记录','records'],['财务对账','finance']]){
   assert.equal(html.split(label).length,2);
   assert.ok(tiles.includes('data-go="'+route+'"'));
   assert.ok(tiles.includes(label));
  }
 }
 assert.equal(page('warehouse'),'warehouse-home');
});
