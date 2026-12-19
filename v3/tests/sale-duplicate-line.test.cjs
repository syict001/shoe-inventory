const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"../..",p),"utf8");
const defs=read("src/pages/sales/sales.service.js").split("/* @shoe-part saleWithExtras */")[1].split("/* @shoe-part saleIntakeOrders */")[0];
const row=patch=>({variant_id:"black-38",supplier_id:"maker",condition:"正品",price:"1230.00",qty:"1",...patch});
test("selection is blocked regardless of price; only other rows are compared",()=>{
 const ctx=vm.createContext({sale(){throw Error("should never write")}});vm.runInContext(defs,ctx);
 const lines=[row(),row({price:"1288.00",qty:"4"})];
 assert.equal(ctx.existingSaleSelection(lines,1,lines[1]),0);
 assert.equal(ctx.existingSaleSelection(lines,0,lines[0]),1);
 assert.equal(ctx.existingSaleSelection([row()],0,row()),-1);
 assert.match(ctx.saleDuplicateMessage({first:0}),/第 1 行.*同款同码只开一行.*增加双数/);
 assert.throws(()=>ctx.saleWithExtras({},{lines}),/同款同码只开一行/);
 assert.equal(ctx.existingSaleSelection(lines,1,row({price:"1230"})),0);
});
test("different size, supplier, or condition remain distinct; empty selections are ignored",()=>{
 const ctx=vm.createContext({});vm.runInContext(defs,ctx);
 for(const patch of [{variant_id:"black-39"},{supplier_id:"other"},{condition:"折价"},{variant_id:""}]){
  const revised=[row(),row(patch)];assert.equal(ctx.saleDuplicateLines(revised).length,0);assert.equal(ctx.existingSaleSelection(revised,1,revised[1]),-1);
 }
});
test("both pages block before committing the variant and remove a rejected new row without merging it",()=>{
 for(const file of ["v3/index.html","v3-test/index.html"]){
  const html=read(file);
  assert.ok(html.includes("calc.existingSelection?.(row,candidate)"));
  assert.ok(html.includes("row.remove();calc();noticeRow=existing;goToQty=true;"));
  assert.ok(html.includes("if(duplicate)throw Error(saleDuplicateMessage(duplicate));"));
  assert.ok(!html.includes('data-sale-merge'));
 }
});
