const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

for(const version of ['v3','v3-test']){
  const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
  const index=html.indexOf('function cartonCents(');
  assert.ok(index>=0);
  const allocate=new Function('check','fmt',html.slice(index,html.indexOf('function cartonOverrides(',index))+'return cartonAllocation;')(
    (ok,error)=>{if(!ok)throw Error(error);},n=>'¥'+n.toFixed(2));
  const sizes=['36','37','38','39','40'],run=[5,5,5,6,3].map((qty,i)=>({qty,size:sizes[i]}));
  const sum=items=>items.reduce((c,x)=>c+x.qty*x.cents,0);
  test(version+' carton: one pair absorbs the remainder',()=>{
    const box=allocate(run,'500');
    assert.equal(sum(box.items),50000);
    assert.deepEqual(box.items.filter(x=>x.size==='40'),[{size:'40',qty:2,cents:2000},{size:'40',qty:1,cents:4000}]);
  });
  test(version+' carton: fixed prices are preserved and cents stay exact',()=>{
    const box=allocate(run,'500.01',{'36':'23.15','40':'17.00'});
    assert.equal(sum(box.items),50001);
    assert.equal(box.items.find(x=>x.size==='36').cents,2315);
    assert.equal(box.items.find(x=>x.size==='40').cents,1700);
    for(let total=0;total<50001;total+=317){
      const box=allocate(run,(total/100).toFixed(2));
      assert.equal(sum(box.items),total);
      assert.equal(box.items.reduce((n,x)=>n+x.qty,0),24);
    }
  });
  test(version+' carton: invalid totals or prices cannot be posted',()=>{
    assert.throws(()=>allocate(run,'500',{'36':'200'}),/超过/);
    assert.throws(()=>allocate(run,'500',Object.fromEntries(sizes.map(x=>[x,'20']))),/少/);
    assert.throws(()=>allocate(run,'20.001'),/两位小数/);
    assert.throws(()=>allocate(run,'500',{'36':'-1'}),/非负/);
    assert.equal(sum(allocate(run,'480',Object.fromEntries(sizes.map(x=>[x,'20']))).items),48000);
  });
}
