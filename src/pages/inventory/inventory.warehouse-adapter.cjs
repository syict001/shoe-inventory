// Existing warehouse projection, inlined only in the test entry.
module.exports="if(mode===\"warehouse\")return data.variants.map((v,i)=>({...v,...warehouseSnapshot.stock[i]}));";
