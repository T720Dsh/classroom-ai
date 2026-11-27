import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
let source=await readFile(new URL("../frontend/js/relationship-panel.js",import.meta.url),"utf8");
source=source.replace(/import .*?;\n/,"const postJSON = null;\n");
const {RelationshipPanel}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
function fixture(){const nodes=new Map();const buttons=[{},{}];const hidden=new Set(["hidden"]);return {classList:{contains:x=>hidden.has(x),remove:x=>hidden.delete(x),add:x=>hidden.add(x)},querySelector(s){if(!nodes.has(s))nodes.set(s,{textContent:"",addEventListener(){},focus(){}});return nodes.get(s);},querySelectorAll(s){return s.includes("data-action")?buttons:[];},addEventListener(){},buttons};}
test("panel opens, loads rules, prevents duplicate request and can close while waiting",async()=>{
 const root=fixture();let release;let calls=0;let unlocked=0;
 const api=async()=>{calls++;return await new Promise(r=>release=r);};
 const panel=new RelationshipPanel(root,"sid",()=>unlocked++,api);
 const pending=panel.open();assert.equal(panel.active,true);assert.equal(unlocked,1);assert.equal(root.buttons[0].disabled,true);
 await panel.request("day");assert.equal(calls,1);panel.close();assert.equal(panel.active,false);
 release({session_id:"sid",state:{day:1,energy:6,stress:20,relationships:{},ending:null}});await pending;assert.equal(panel.busy,false);assert.equal(root.buttons[0].disabled,false);
});
test("failed operation preserves state and terminal rules disable actions",async()=>{
 const root=fixture();const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{throw Error("offline");});
 panel.state={day:7,energy:0,stress:20,relationships:{},ending:"connected"};
 await panel.request("day");assert.equal(panel.state.ending,"connected");assert.equal(panel.busy,false);assert.equal(root.buttons[0].disabled,true);assert.ok(root.querySelector("[data-message]").textContent);
});

test("modal Tab wraps enabled controls and Escape restores opener focus",async()=>{
 const root=fixture(),events={};root.addEventListener=(name,fn)=>events[name]=fn;
 const opener={focus(){document.activeElement=this;}};
 const first={disabled:false,focus(){document.activeElement=this;}},last={disabled:false,focus(){document.activeElement=this;}};
 root.querySelectorAll=s=>s==="button"?[first,{disabled:true},last]:[];
 globalThis.document={activeElement:opener};
 try {
  const panel=new RelationshipPanel(root,"sid",()=>{},async()=>({session_id:"sid",state:{day:1,energy:6,stress:20,relationships:{},ending:null}}));
  await panel.open();let prevented=0;const event=(key,shiftKey=false)=>({key,shiftKey,preventDefault(){prevented++;},stopPropagation(){}});
  document.activeElement=last;events.keydown(event("Tab"));assert.equal(document.activeElement,first);
  events.keydown(event("Tab",true));assert.equal(document.activeElement,last);
  events.keydown(event("Escape"));assert.equal(panel.active,false);assert.equal(document.activeElement,opener);assert.equal(prevented,3);
 } finally {delete globalThis.document;}
});

test("action buttons use server eligibility while next day stays available",()=>{
 const root=fixture();root.buttons[0].dataset={npc:"li_ming",action:"help"};root.buttons[1].dataset={};
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{});
 panel.state={day:1,energy:4,stress:15,relationships:{},ending:null,action_options:{li_ming:{help:{enabled:false,reason:"used_today"}}}};
 panel.render();assert.equal(root.buttons[0].disabled,true);assert.equal(root.buttons[0].title,"今天已执行");assert.equal(root.buttons[1].disabled,false);
 panel.state.action_options.li_ming.help={enabled:true,reason:""};panel.render();assert.equal(root.buttons[0].disabled,false);assert.equal(root.buttons[0].title,"");
});
