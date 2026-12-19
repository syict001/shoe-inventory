/* @shoe-part -use-strict-- */
"use strict";
/* @shoe-part globalThis */
var globalThis=window;
/* @shoe-part typeof-Object-fromEntries---function---Object-defineP */
typeof Object.fromEntries!="function"&&Object.defineProperty(Object,"fromEntries",{configurable:!0,writable:!0,value:function(entries){var result={};return Array.from(entries).forEach(function(pair){Object.defineProperty(result,pair[0],{value:pair[1],enumerable:!0,writable:!0,configurable:!0})}),result}}),typeof Array.prototype.flatMap!="function"&&Object.defineProperty(Array.prototype,"flatMap",{configurable:!0,writable:!0,value:function(fn,that){var out=[];return this.forEach(function(value,i,list){var v=fn.call(that,value,i,list);Array.isArray(v)?v.forEach(function(x){out.push(x)}):out.push(v)}),out}});
/* @shoe-part appDialogCompat--- */
appDialogCompat();
/* @shoe-part short */
function short(id){return String(id).slice(0,8).toUpperCase()}
/* @shoe-part - */
;
/* @shoe-part --1 */
;
/* @shoe-end */
