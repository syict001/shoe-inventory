const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"../..",p),"utf8");
const defs=read("src/pages/sales/sales.service.js").split("/* @shoe-part saleWithExtras */")[1].split("/* @shoe-part saleIntakeOrders */")[0];
const row=patch=>({variant_id:"black-38",supplier_id:"maker",condition:"正品",price:"1230.00",qty:"1",...patch});
test("same supplier, variant and condition must be one line; mismatched prices are called out",()=>{
 const ctx=vm.createContext({sale(){throw Error("should never write")}});vm.runInContext(defs,ctx);
 const lines=[row(),row({price:"1288.00",qty:"4"})];
 const duplicate=ctx.saleDuplicateLines(lines)[0];
 assert.equal(duplicate.differentPrice,true);
 assert.match(ctx.saleDuplicateMessage(duplicate),/第 1 行和第 2 行.*单价不同.*合到第 1 行/);
 assert.throws(()=>ctx.saleWithExtras({},{lines}),/单价不同/);
 assert.equal(ctx.saleDuplicateLines([row(),row({price:"1230"})])[0].samePrice,true);
 assert.equal(ctx.saleDuplicateLines([row(),row({price:""})])[0].samePrice,false);
});
test("different size, supplier, or condition remain distinct; empty selections are ignored",()=>{
 const ctx=vm.createContext({});vm.runInContext(defs,ctx);
 assert.equal(ctx.saleDuplicateLines([row(),row({variant_id:"black-39"}),row({supplier_id:"other"}),row({condition:"折价"}),row({variant_id:""}),row({variant_id:""})]).length,0);
});
test("both entries warn before preview and the only merge action requires matching prices",()=>{
 for(const file of ["v3/index.html","v3-test/index.html"]){
  const html=read(file);
  assert.ok(html.includes("updateSaleDuplicateNotices(true).length"));
  assert.ok(html.includes("if(!match?.samePrice)return;"));
  assert.ok(html.includes("target.value=String(a+b);rows[index].remove();"));
  assert.ok(html.includes("if(duplicate)throw Error(saleDuplicateMessage(duplicate));"));
 }
});
