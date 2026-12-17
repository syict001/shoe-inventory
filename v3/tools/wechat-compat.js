'use strict';
/* Narrow compatibility for the JSON inventory and older in-app Android browsers. */
var globalThis=window;
function appCloneData(value){
 return typeof window.structuredClone==='function'?window.structuredClone(value):JSON.parse(JSON.stringify(value));
}
function appRandomUUID(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 var b=crypto.getRandomValues(new Uint8Array(16));
 b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 var h=Array.from(b,function(x){return ('0'+x.toString(16)).slice(-2)}).join('');
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
if(typeof Object.fromEntries!=='function'){
 Object.defineProperty(Object,'fromEntries',{configurable:true,writable:true,value:function(entries){
  var result={};Array.from(entries).forEach(function(pair){Object.defineProperty(result,pair[0],{value:pair[1],enumerable:true,writable:true,configurable:true})});return result;
 }});
}
if(typeof Array.prototype.flatMap!=='function'){
 Object.defineProperty(Array.prototype,'flatMap',{configurable:true,writable:true,value:function(fn,that){
  var out=[];this.forEach(function(value,i,list){var v=fn.call(that,value,i,list);if(Array.isArray(v))v.forEach(function(x){out.push(x)});else out.push(v)});return out;
 }});
}
function appAbortController(){
 return typeof window.AbortController==='function'?new window.AbortController():{signal:undefined,abort:function(){}};
}
function appDialogCompat(id){
 var d=document.getElementById(id||'detail');if(!d||typeof d.showModal==='function')return;
 d.classList.add('webview-dialog');
 if(!('open' in d))Object.defineProperty(d,'open',{get:function(){return d.hasAttribute('open')}});
 d.showModal=function(){d.setAttribute('open','')};
 d.close=function(){d.removeAttribute('open');d.dispatchEvent(new Event('close'))};
}
appDialogCompat();
