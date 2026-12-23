/** Shared paper settings for the non-sales test receipts. No transaction formulas or customer master data. */
export const paperKinds=Object.freeze({
 supplier_order:Object.freeze({title:"订货单",seal:"订货专用章",fields:Object.freeze(["supplier","number","recipient","phone","address","date","arrival","model","color","boxes","size","pairs","supplier_note"])}),
 purchase:Object.freeze({title:"采购入库单",seal:"入库专用章",fields:Object.freeze(["supplier","number","date","model","color","size","pairs","unit_cost","subtotal"])}),
 picking:Object.freeze({title:"仓库配货单",seal:"配货专用章",fields:Object.freeze(["number","recipient","phone","address","model","color","size","pairs"])}),
 shipment:Object.freeze({title:"出库单",seal:"出库专用章",fields:Object.freeze(["number","sale_number","date","recipient","model","color","size","pairs"])}),
 return:Object.freeze({title:"退货单",seal:"退货专用章",fields:Object.freeze(["number","date","customer","state","model","color","size","pairs","refund_amount"])})
});
export const supplierStyleFields=Object.freeze({shop:"店名",title:"订货单标题",supplier:"供货商",number:"订货单号",recipient:"收货人",phone:"联系电话",address:"收货地址",date:"订货日期",arrival:"希望到货",model:"型号",color:"颜色",boxes:"箱数",size:"尺码",pairs:"配码双数",total:"合计",supplier_note:"给供货商的备注"});
export const paperFonts=Object.freeze({original:"默认",hei:"黑体",song:"宋体",kai:"楷体",system:"系统字体"});
export const paperSizes=Object.freeze([0,8,9,10,11,12,14,16,18,20]);
export const paperAligns=Object.freeze({original:"默认",left:"居左",center:"居中",right:"居右"});
export const paperInks=Object.freeze({original:"默认",black:"黑色",gray:"深灰",red:"红色"});
function readPaperStyles(kind,input){
 if(kind!=="supplier_order"||!input||typeof input!=="object"||Array.isArray(input))return {};
 const styles={};
 for(const key of Object.keys(supplierStyleFields)){const e=Object.hasOwn(input,key)?input[key]:null;if(!e||typeof e!=="object")continue;
  const font=e.font??"original",size=e.size??0,align=e.align??"original",ink=e.ink??"original";
  if(!Object.hasOwn(paperFonts,font)||!paperSizes.includes(size)||!Object.hasOwn(paperAligns,align)||!Object.hasOwn(paperInks,ink))throw Error("票面字体、字号、颜色或位置无效。");
  if(font!=="original"||size||align!=="original"||ink!=="original")styles[key]={font,size,align,ink};
 }
 return styles;
}
function kindDefinition(kind){if(!Object.hasOwn(paperKinds,kind))throw Error("未知票种。");return paperKinds[kind];}
// 订货票尾可同时预填旧版固定说明和用户原有的 240 字自定义说明。
export const paperFooterLimit=kind=>kind==="supplier_order"?280:240;
const blank=()=>({version:0,receiptFooter:"",sealText:"",styles:{}});
function checkedIssuer(value){
 const issuer=String(value??"").trim();
 if(Array.from(issuer).length>18||/[\r\n\t]/.test(issuer))throw Error("外圈店名最多18字，只能写一行。");
 return issuer;
}
/** Read only the named receipt. Do not snapshot the entire settings object. */
export function paperTemplate(all,kind){
 kindDefinition(kind);
 const raw=all&&Object.hasOwn(all,kind)?all[kind]:null;
 if(!raw)return blank();
 const {version,receiptFooter,sealText}=raw;
 if(!Number.isSafeInteger(version)||version<1||typeof receiptFooter!=="string"||receiptFooter.length>paperFooterLimit(kind)||typeof sealText!=="string"||Array.from(sealText).length>12||/[\r\n\t]/.test(sealText))throw Error("账票设置不能读取，请重新打开。");
 return {version,receiptFooter,sealText,styles:readPaperStyles(kind,raw.styles),
  ...(kind==="supplier_order"&&raw.footerDefined===true?{footerDefined:true,sealIssuer:checkedIssuer(raw.sealIssuer)}:{})};
}
/** Change one receipt's settings. Blank text is allowed, and does not restore any business defaults. */
export function updatePaperTemplate(all,kind,expected,draft){
 const base=paperTemplate(all,kind);
 if(base.version!==expected)throw Error("模板已被修改，请重新打开。");
 const receiptFooter=String(draft.receiptFooter??"").replace(/\r\n?/g,"\n").trim();
 const sealText=String(draft.sealText??"").trim();
 if(receiptFooter.length>paperFooterLimit(kind))throw Error("票尾说明最多"+paperFooterLimit(kind)+"字。");
 if(Array.from(sealText).length>12||/[\r\n\t]/.test(sealText))throw Error("印章文字最多12字，只能写一行。");
 const styles=readPaperStyles(kind,draft.styles??base.styles);
 const issuerFields=kind==="supplier_order"&&Object.hasOwn(draft,"sealIssuer")?{footerDefined:true,sealIssuer:checkedIssuer(draft.sealIssuer)}:
  base.footerDefined?{footerDefined:true,sealIssuer:base.sealIssuer}:{};
 if(base.receiptFooter===receiptFooter&&base.sealText===sealText&&JSON.stringify(base.styles)===JSON.stringify(styles)&&base.version&&base.footerDefined===issuerFields.footerDefined&&base.sealIssuer===issuerFields.sealIssuer)return all;
 if(!Number.isSafeInteger(base.version+1))throw Error("模板版本超出范围。");
 return {...all,[kind]:{version:base.version+1,receiptFooter,sealText,styles,...issuerFields}};
}
/** Freeze appearance at issue time; caller must use the same transaction as the business snapshot. */
export function freezePaperAppearance(all,kind,expected){
 const design=paperTemplate(all,kind);
 if(expected!==design.version)throw Error("票面已修改，请重新预览。");
 return {...design,paperLayout:2,kind,sealText:design.sealText||kindDefinition(kind).seal};
}
