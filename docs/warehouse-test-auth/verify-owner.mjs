
import assert from "node:assert/strict";
import {makeWarehouseOwnerApi,mountWarehouseAccounts} from "./owner-panel.mjs";
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.value="";}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 querySelectorAll(tags){return this.children.flatMap(c=>[...tags.split(",").includes(c.tag)?[c]:[],...c.querySelectorAll(tags)]);}
 setAttribute(k,v){this[k]=v;} focus(){}
}
const doc={createElement:tag=>new Element(tag,doc)},root=doc.createElement("div");
const flush=async()=>{await new Promise(r=>setImmediate(r));};
let token="owner",requests=[],members=[];
const request=async(url,o)=>{
 const data=JSON.parse(o.body);requests.push({url,verb:o.method,auth:o.headers.Authorization,data});
 if(o.headers.Authorization!=="Bearer owner")return Response.json({}, {status:403});
 if(data.action==="list")return Response.json(members);
 if(data.action==="create"){members=[{username:data.username,state:"active"}];return Response.json({}, {status:201});}
 if(data.action==="disable"){members[0].state="disabled";return Response.json({});}
 if(data.action==="reset")return Response.json({});
 throw Error("unexpected");
};
const api=makeWarehouseOwnerApi({url:"https://fixture.invalid",key:"not-a-real-key",getAccessToken:()=>token,request});
let approving=false;
await mountWarehouseAccounts(root,{call:api,confirmDisable:()=>approving}).ready;
const [name,password]=root.querySelectorAll("input");
const [form]=root.querySelectorAll("form");
const button=t=>root.querySelectorAll("button").find(x=>x.textContent===t);
function submit(n,p){name.value=n;password.value=p;form.onsubmit({preventDefault(){}});}
submit("bad name","sample-password");await flush();assert.equal(requests.length,1);
submit("warehouse-1","sample-password");await flush();assert.equal(password.value,"");
assert.deepEqual(requests.map(x=>x.data.action),["list","create","list"]);
button("重置密码").onclick();assert.equal(name.disabled,true);assert.equal(name.value,"warehouse-1");
submit("changed-through-dom","new-sample-pass");await flush();
const reset=requests.find(x=>x.data.action==="reset");assert.equal(reset.data.username,"warehouse-1");
button("停用").onclick();await flush();assert.equal(requests.filter(x=>x.data.action==="disable").length,0);
approving=true;button("停用").onclick();await flush();assert.equal(requests.filter(x=>x.data.action==="disable").length,1);
assert.equal(button("停用"),undefined);
token="not-owner";await assert.rejects(()=>api("list"),/没有库房账号管理权限/);
token="";await assert.rejects(()=>api("list"),/请先/);
console.log("Passed: owner account panel create/reset/disable, identity checks and no mutation on cancelled disable.");
