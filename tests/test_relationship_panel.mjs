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
 root.querySelectorAll=s=>s==="button"?[first,{disabled:true},last,{disabled:false,hidden:true,focus(){throw Error("hidden control focused");}}]:[];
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

test("restart notifies session owner before fetching new state and refuses midweek",async()=>{
 const root=fixture();const restart=root.querySelector("[data-restart]");let click;restart.addEventListener=(_name,fn)=>click=fn;
 const order=[];const panel=new RelationshipPanel(root,"old",()=>{},async(_path,body)=>{order.push(body.session_id);return {session_id:body.session_id,state:{day:1,energy:6,stress:20,relationships:{},ending:null}};},()=>"fresh");
 panel.onSessionChanged=id=>order.push("owner:"+id);panel.state={ending:null};click();assert.deepEqual(order,[]);
 panel.state={ending:"needs_support"};click();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(order,["owner:fresh","fresh"]);assert.equal(panel.state.day,1);assert.equal(panel.sessionId,"fresh");
});

test("successful action shows rule reaction and notifies the NPC view",async()=>{
 const root=fixture();const reaction={npc:"li_ming",line:"谢谢帮忙",expression:"happy"};
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>({session_id:"sid",state:{day:1,energy:4,stress:15,relationships:{},ending:null},reaction}));
 let seen;panel.onReaction=value=>seen=value;
 await panel.request("action",{npc:"li_ming",action:"help"});
 assert.deepEqual(seen,reaction);assert.equal(root.querySelector("[data-message]").textContent,"谢谢帮忙");
});

test("NPC presentation error never reports a committed action as failed or retries it",async()=>{
 const root=fixture();let calls=0;
 const committed={day:1,energy:4,stress:15,relationships:{li_ming:10},ending:null};
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{calls++;return {session_id:"sid",state:committed,reaction:{npc:"li_ming",line:"thanks",expression:"happy"}};});
 panel.onReaction=()=>{throw Error("renderer unavailable");};
 await panel.request("action",{npc:"li_ming",action:"help"});
 assert.equal(calls,1);assert.equal(panel.state,committed);assert.equal(panel.busy,false);
 assert.match(root.querySelector("[data-message]").textContent,/行动已完成/);
 assert.ok(!root.querySelector("[data-message]").textContent.includes("操作未完成"));
});

test("closing panel suppresses late scene reaction without losing committed rule state",async()=>{
 const root=fixture();let resolve;const committed={day:1,energy:4,stress:15,relationships:{li_ming:10},ending:null};
 const panel=new RelationshipPanel(root,"sid",()=>{},()=>new Promise(r=>resolve=r));
 let reactions=0;panel.onReaction=()=>reactions++;
 const pending=panel.request("action",{npc:"li_ming",action:"help"});
 panel.close();
 resolve({session_id:"sid",state:committed,reaction:{npc:"li_ming",line:"thanks",expression:"happy"}});
 await pending;assert.equal(reactions,0);assert.equal(panel.state,committed);assert.equal(panel.busy,false);
});

test("uncertain action response requires read-only refresh before another mutation",async()=>{
 const root=fixture(),paths=[];let fail=true;
 const panel=new RelationshipPanel(root,"sid",()=>{},async(path)=>{paths.push(path);if(fail)throw Error("response lost");return {session_id:"sid",state:{day:2,energy:6,stress:10,relationships:{},ending:null}};});
 panel.state={day:1,energy:4,stress:15,relationships:{},ending:null};
 await panel.request("day");assert.equal(panel.needsRefresh,true);assert.match(root.querySelector("[data-message]").textContent,/可能已经完成/);
 await panel.request("day");assert.equal(paths.length,1);
 fail=false;await panel.request("state");assert.equal(panel.needsRefresh,false);assert.equal(panel.state.day,2);
 await panel.request("day");assert.equal(paths.length,3);
});

test("uncertain terminal state refuses new-week callback even via direct event",()=>{
 const root=fixture();let click,created=0;root.querySelector("[data-restart]").addEventListener=(_n,fn)=>click=fn;
 const panel=new RelationshipPanel(root,"old",()=>{},async()=>{},()=>{created++;return "new";});
 panel.state={ending:"connected"};panel.needsRefresh=true;click();assert.equal(created,0);assert.equal(panel.sessionId,"old");
});

test("malformed server state preserves last valid state and requires refresh",async()=>{
 const valid={day:1,energy:6,stress:20,relationships:{li_ming:0},ending:null};
 for(const patch of [{day:8},{energy:-1},{stress:NaN},{ending:"model_win"},{relationships:[]},{relationships:{li_ming:101}}]) {
  const panel=new RelationshipPanel(fixture(),"sid",()=>{},async()=>({session_id:"sid",state:{...valid,...patch}}));
  panel.state=valid;await panel.request("state");
  assert.equal(panel.state,valid);assert.equal(panel.needsRefresh,true);assert.equal(panel.busy,false);
 }
});
test("goal progress clamps bars but retains negative relation in text",()=>{
 const root=fixture();const bars=[{dataset:{bondProgress:"li_ming"}},{dataset:{bondProgress:"zhang_xue"}}];const labels=[{dataset:{bondGoal:"li_ming"}},{dataset:{bondGoal:"zhang_xue"}}];
 root.querySelectorAll=s=>s==="[data-bond-progress]"?bars:s==="[data-bond-goal]"?labels:[];
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{});panel.state={day:1,energy:6,stress:20,relationships:{li_ming:-10,zhang_xue:50},ending:null};panel.render();
 assert.equal(bars[0].value,0);assert.equal(bars[1].value,20);assert.ok(bars[0].title.includes("-10"));assert.equal(labels[0].textContent,"距离目标还差 30 点");assert.equal(labels[1].textContent,"已达本周目标");
});

test("mouse free-chat route closes panel without a rule request and ignores invalid targets",()=>{
 const root=fixture(),handlers={};root.addEventListener=(name,fn)=>handlers[name]=fn;let calls=0,seen=[];
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{calls++;});panel.onChat=id=>{assert.equal(panel.active,false);seen.push(id);};root.classList.remove("hidden");
 const click=id=>handlers.click({target:{closest:selector=>selector==="[data-chat]"?{dataset:{chat:id}}:null}});
 panel.busy=true;click("li_ming");assert.deepEqual(seen,[]);panel.busy=false;click("unknown");assert.deepEqual(seen,[]);click("li_ming");assert.deepEqual(seen,["li_ming"]);assert.equal(calls,0);
});
test("weekly result explains missing relationships and pressure without changing rules",()=>{const root=fixture();const p=new RelationshipPanel(root,"sid",()=>{},async()=>{});p.state={day:7,energy:0,stress:75,relationships:{li_ming:10,zhang_xue:30,chen_hao:20},ending:"needs_support"};p.render();const line=root.querySelector("[data-ending]").textContent;assert.ok(line.includes("李明还差 10 点"));assert.ok(line.includes("压力超出 15 点"));assert.ok(!line.includes("张雪还差"));p.state={...p.state,stress:20,relationships:{li_ming:20,zhang_xue:30,chen_hao:20},ending:"connected"};p.render();assert.ok(root.querySelector("[data-ending]").textContent.includes("均已达到"));});
test("daily agenda labels are visible without altering action data",()=>{const root=fixture();root.buttons[0].dataset={npc:"li_ming",action:"help"};root.buttons[1].dataset={};const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{});panel.state={day:2,energy:6,stress:20,relationships:{},ending:null,agenda:{title:"一起值日",prompt:"安排精力",help_labels:{li_ming:"擦窗边课桌"}}};panel.render();assert.ok(root.querySelector("[data-agenda]").textContent.includes("一起值日"));assert.equal(root.buttons[0].textContent,"擦窗边课桌（2能量）");assert.equal(root.buttons[0].dataset.action,"help");});
test("ending day with unused energy asks confirmation before mutation",()=>{const root=fixture();let handler,calls=0;root.querySelector("[data-day]").addEventListener=(name,fn)=>handler=fn;const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{calls++;});panel.state={day:1,energy:2,stress:20,relationships:{},ending:null};globalThis.confirm=()=>false;handler();assert.equal(calls,0);globalThis.confirm=()=>true;handler();assert.equal(calls,1);delete globalThis.confirm;});

test("day-end guards avoid dialogs and exhausted day advances without confirmation",()=>{
 const root=fixture();let handler,requests=0,dialogs=0;root.querySelector("[data-day]").addEventListener=(_n,fn)=>handler=fn;
 const panel=new RelationshipPanel(root,"sid",()=>{},async()=>{});panel.request=()=>requests++;
 const original=globalThis.confirm;globalThis.confirm=()=>{dialogs++;return true;};
 try{
  panel.state={day:1,energy:2,ending:null};panel.busy=true;handler();panel.busy=false;panel.needsRefresh=true;handler();panel.needsRefresh=false;panel.state.ending="connected";handler();
  assert.equal(dialogs,0);assert.equal(requests,0);
  panel.state={day:2,energy:0,ending:null};handler();assert.equal(dialogs,0);assert.equal(requests,1);
  panel.state={day:7,energy:2,ending:null};let text;globalThis.confirm=message=>{text=message;return false;};handler();assert.ok(text.includes("本周不能继续行动"));assert.equal(requests,1);
  delete globalThis.confirm;handler();assert.equal(requests,1);
 }finally{if(original===undefined)delete globalThis.confirm;else globalThis.confirm=original;}
});
test("disabled focused action returns focus to visible close only while modal active",()=>{const root=fixture();root.classList.remove("hidden");const button=root.buttons[0];button.dataset={npc:"li_ming",action:"help"};root.contains=value=>value===button;let focused=0;root.querySelector("[data-close]").focus=()=>focused++;const prior=globalThis.document;globalThis.document={activeElement:button};try{const p=new RelationshipPanel(root,"sid",()=>{},async()=>{});p.state={day:1,energy:0,stress:20,relationships:{},ending:null};p.render();assert.equal(button.disabled,true);assert.equal(focused,1);root.classList.add("hidden");p.render();assert.equal(focused,1);}finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}});
test("progress accessible text identifies student and preserves negative bond",()=>{const root=fixture(),attrs={};const bar={dataset:{bondProgress:"li_ming"},setAttribute:(key,value)=>attrs[key]=value};root.querySelectorAll=s=>s==="[data-bond-progress]"?[bar]:[];const p=new RelationshipPanel(root,"sid",()=>{},async()=>{});p.state={day:1,energy:6,stress:20,relationships:{li_ming:-10},ending:null};p.render();assert.equal(attrs["aria-label"],"李明关系目标进度");assert.ok(attrs["aria-valuetext"].includes("当前关系 -10"));assert.ok(attrs["aria-valuetext"].includes("还差 30 点"));});
