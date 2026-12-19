'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const crypto=require('node:crypto');
const {bundle}=require('../tools/sync-shared.cjs');
const root=path.resolve(__dirname,'../..');
for(const name of ['v3/index.html','v3-test/index.html'])test(name+' matches the shared sources and both scripts parse',()=>{
 const html=readFileSync(path.join(root,name),'utf8');
 assert.equal(bundle(html,name),html);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
 for(const s of scripts){assert.doesNotThrow(()=>new Function(s));assert(html.includes("'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'"));}
});
