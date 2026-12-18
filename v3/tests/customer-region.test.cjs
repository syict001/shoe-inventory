const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
for(const version of ['v3','v3-test']){
 const html=fs.readFileSync(path.join(__dirname,'../..',version,'index.html'),'utf8');
 const core=html.slice(html.indexOf('const customerRegionKeys='),html.indexOf('function supplierPurchaseName('));
 const api=new Function('atomic','check','word','checkedPhone','deliveryInfo','get','add',core+'return {customerRegion,customerRegionOptions,customerRegionMatches,saveParty};')((x,fn)=>fn(x),v=>assert.ok(v),String,String,()=>({}), (x,t,id)=>x[t].find(p=>p.id===id),()=>{});
 test(version+' uses historical address only with a recognizable prefix and keeps structured regions authoritative',()=>{
  const {customerRegion:region,customerRegionMatches:matches,customerRegionOptions:options}=api;
  const old={delivery_address:'辽宁省沈阳市和平区南塔街10号'},same={province:'辽宁省',city:'大连市',district:'中山区'},other={delivery_address:'北京市朝阳区三里屯街1号'},unknown={delivery_address:'测试地址：和平区'};
  assert.deepEqual(region(old),{province:'辽宁省',city:'沈阳市',district:'和平区'});
  assert.deepEqual(region(other),{province:'北京市',city:'北京市',district:'朝阳区'});
  assert.deepEqual(region(unknown),{province:'',city:'',district:''});
  assert.deepEqual(region({...old,province:'',city:'',district:''}),{province:'',city:'',district:''});
  assert.deepEqual(new Set(options([old,same,other,unknown],'city',{province:'辽宁省'})),new Set(['沈阳市','大连市']));
  assert.deepEqual(options([old,same,other,unknown],'district',{province:'辽宁省',city:'沈阳市'}),['和平区']);
  assert.equal(matches(other,{province:'辽宁省'}),false);
  assert.equal(matches(unknown,{}),true);
  assert.equal(matches(same,{province:'辽宁省',district:'中山区'}),true);
 });
 test(version+' customer region edit stores only customer metadata',()=>{
  const db={customers:[{id:'c1',name:'门店'}],suppliers:[{id:'s1',name:'供货商'}],sales:[{id:'xs1',delivery_address:'原地址'}]};
  assert.equal(api.saveParty(db,'customers','c1',{name:'门店',province:' 辽宁省 ',city:'沈阳市',district:'和平区'}),'c1');
  assert.equal(db.customers[0].province,'辽宁省');
  assert.equal(db.sales[0].delivery_address,'原地址');
  assert.equal(api.saveParty(db,'suppliers','s1',{name:'供货商',province:'辽宁省'}),'s1');
  assert.ok(!('province' in db.suppliers[0]));
 });
}
