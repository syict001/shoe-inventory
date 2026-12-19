/* @shoe-part saveParty */
function saveParty(d2,table,id,info){return atomic(d2,x=>{check(["customers","suppliers"].includes(table),"往来单位类型不正确");const name=word(info.name);check(!x[table].some(p=>p.name===name&&p.id!==id),"名称已存在，请选择已有资料");const previousPhone=id?get(x,table,id).phone:"";const values={name,contact:String(info.contact||"").trim().slice(0,120),phone:checkedNewMobilePhone(info.phone,previousPhone),notes:String(info.notes||"").trim().slice(0,300)};return table==="customers"?Object.assign(values,deliveryInfo(info,previousPhone),Object.fromEntries(customerRegionKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,40)])),Object.fromEntries(customerWechatKeys.filter(k=>Object.hasOwn(info,k)).map(k=>[k,String(info[k]||"").trim().slice(0,64)]))):values.address=String(info.address||"").trim().slice(0,500),id?(Object.assign(get(x,table,id),values),id):add(x,table,values).id})}
/* @shoe-part supplierPurchaseName */
function supplierPurchaseName(data,value){
 const name=word(value),s=data.suppliers.find(row=>row.name===name);
 check(!s?.inactive_at,"该供货商已停用，请先在供货商管理恢复使用。");
 return name;
}

/* @shoe-part supplierReferences */
function supplierReferences(data){return new Set(data.purchases.map(row=>row.supplier_id))}

/* @shoe-part supplierStateChange */
function supplierStateChange(data,id,action){return atomic(data,x=>{
 const supplier=get(x,"suppliers",id);
 if(action==="restore"){delete supplier.inactive_at;return id}
 if(action==="delete"){
  check(!supplierReferences(x).has(id),"这个供货商有历史采购单，不能删除。");
  x.suppliers=x.suppliers.filter(row=>row.id!==id);return id;
 }
 check(action==="disable","未知操作。");
 supplier.inactive_at=supplier.inactive_at||stamp();
 return id;
})}

/* @shoe-part supplierListFilter */
let supplierListFilter="all";

/* @shoe-end */
