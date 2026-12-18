const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

for(const version of ['v3','v3-test']){
  const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
  const start=html.indexOf('function validRun(');
  const part=html.slice(start,html.indexOf('function rememberBoxPresets(',start));
  const women=[36,37,38,39,40],men=[40,41,42,43,44];
  const names=['check','BOX_WOMEN','BOX_MEN','BOX_MAX','BOX_SIZE_MAX','word','shoeCategories','boxQty'];
  const args=[(ok,message)=>{if(!ok)throw Error(message);},women,men,99,Number(html.match(/\bBOX_SIZE_MAX=(\d+)/)[1]),s=>s,['女鞋','男鞋'],cs=>cs.reduce((a,b)=>a+b,0)];
  const {expandPurchaseBoxes,purchaseUnitCents,sizeRun}=new Function(...names,part+'return {expandPurchaseBoxes,purchaseUnitCents,sizeRun};')(...args);
  const carton=(counts,options={})=>({sku:'EX',name:'样鞋',color:'黑',category:'女鞋',brand:'虚构',cost:'23.45',box:{sizes:women,counts,boxes:1,title:'自配箱',capacity:counts.reduce((a,b)=>a+b,0),...options}});
  test(version+' carton: 20 and 30 pairs use the same price per pair regardless of size',()=>{
    const {lines}=expandPurchaseBoxes([carton([3,4,5,5,3]),carton([0,20,10,0,0])]);
    assert.deepEqual(lines.map(l=>l.cost),Array(7).fill(23.45));
    assert.equal(lines.reduce((n,l)=>n+l.qty*Math.round(l.cost*100),0),117250);
    assert.deepEqual(lines.filter(x=>x.box_no===2).map(x=>[x.size,x.qty]),[['37',20],['38',10]]);
  });
  test(version+' carton: one or more cartons times quantities, exact cents',()=>{
    const {lines}=expandPurchaseBoxes([carton([1,19,0,0,0],{boxes:2})]);
    assert.equal(lines.reduce((n,l)=>n+l.qty*Math.round(l.cost*100),0),93800);
    assert.deepEqual(lines.map(x=>x.box_no),[1,1,2,2]);
    assert.equal(purchaseUnitCents('0.05'),5);
    assert.throws(()=>purchaseUnitCents('0.005'),/两位小数/);
    assert.throws(()=>purchaseUnitCents('-1'),/非负/);
  });
  test(version+' carton: capacity must be 20 or 30 and match each carton, not overall pairs',()=>{
    assert.throws(()=>expandPurchaseBoxes([carton([20,1,0,0,0],{capacity:20})]),/合计必须等于/);
    assert.throws(()=>expandPurchaseBoxes([carton([20,9,0,0,0],{capacity:30})]),/合计必须等于/);
    assert.throws(()=>expandPurchaseBoxes([carton([20,11,0,0,0],{capacity:30})]),/合计必须等于/);
    assert.throws(()=>expandPurchaseBoxes([carton([20,4,0,0,0])]),/规格只能选/);
    assert.throws(()=>expandPurchaseBoxes([carton([20,5,0,0,0],{capacity:20}),carton([20,5,0,0,0],{capacity:30})]),/合计必须等于/);
    const loose={sku:'LOOSE',size:'36',qty:21,cost:'1'};
    assert.deepEqual(expandPurchaseBoxes([loose]).lines,[loose]);
  });
  test(version+' carton: 20-pair cap applies per size, not per carton',()=>{
    for(const sizes of [women,men]){
      assert.equal(sizeRun(sizes,[20,10,0,0,0]).reduce((sum,row)=>sum+row.qty,0),30);
      assert.throws(()=>sizeRun(sizes,[21,0,0,0,0]),/最多 20 双/);
      assert.throws(()=>sizeRun(sizes,[0,0,0,0,0]),/至少填一个尺码/);
    }
  });
}
