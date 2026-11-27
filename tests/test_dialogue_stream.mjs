import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const three='export class Object3D {} export class Vector3 {} export const MathUtils={clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};';
const source=(await readFile(new URL('../frontend/js/dialogue.js',import.meta.url),'utf8')).replace("'three'",JSON.stringify('data:text/javascript;base64,'+Buffer.from(three).toString('base64')));
const {Dialogue}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function element(){const hidden=new Set();return {textContent:'',value:'',disabled:false,events:{},focus(){},addEventListener(name,fn){this.events[name]=fn;},classList:{add:x=>hidden.add(x),remove:x=>hidden.delete(x),toggle(x,on){if(on)hidden.add(x);else hidden.delete(x);},contains:x=>hidden.has(x)}};}
function fixture(){const elements=new Map();globalThis.document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);}};return new Dialogue({},{});}
test('partial stream is non-committed and cannot unlock submit by typewriter click',()=>{
 const d=fixture();d.setGenerating();const request=d._requestId;
 d.showStreamDelta('你');d.showStreamDelta('好');
 assert.equal(d.state,'streaming');assert.equal(d.textEl.textContent,'你好');
 assert.equal(d._lastText,'');assert.equal(d.input.disabled,true);assert.equal(d._requestId,request);
 d.finishStream('最终回复');assert.equal(d.state,'ready');assert.equal(d._lastText,'最终回复');
 assert.equal(d.textEl.textContent,'最终回复');assert.equal(d.input.disabled,false);
});
test('error never commits partial response and opening another NPC cancels request',()=>{
 const d=fixture();d.setGenerating();d.showStreamDelta('partial');d.showError('retry');
 assert.equal(d._lastText,'');assert.equal(d.state,'error');
 let cancelled=0;d.onCancel=()=>cancelled++;
 const position={clone(){return {y:0}}};
 const before=d._requestId;d.open({id:'other',name:'Other',group:{position}},position);
 assert.equal(cancelled,1);assert.equal(d._requestId,before+1);assert.equal(d.state,'opening');
 d.showStreamDelta('late');d.finishStream('late');assert.equal(d.textEl.textContent,'');
});

test('delayed focus cannot steal focus after generation or NPC switch', t => {
 const timers=[];
 t.mock.method(globalThis,'setTimeout',callback=>{timers.push(callback);return 1;});
 const d=fixture();let focused=0;d.input.focus=()=>focused++;
 const position={clone(){return {y:0}}};
 const npc={name:'First',group:{position}};
 d.open(npc,position);d.showOpening('hello');
 timers.shift()();assert.equal(focused,1);
 d.showOpening('again');d.setGenerating();
 timers.shift()();assert.equal(focused,1);
 d.finishStream('complete');
 d.open({name:'Second',group:{position}},position);d.showOpening('new NPC');
 timers.shift()();assert.equal(focused,1);
 timers.shift()();assert.equal(focused,2);
 d.showOpening('closing');d.active=false;
 timers.shift()();assert.equal(focused,2);
});

test("closing dialogue cancels work and leaves cursor unlocked",()=>{
 const d=fixture();let locks=0,cancelled=0;
 document.getElementById("game-canvas").requestPointerLock=()=>locks++;
 d.camera.getWorldDirection=v=>Object.assign(v,{x:0,y:0,z:-1});
 d.player.keys={KeyW:true};d.active=true;d.onCancel=()=>cancelled++;
 d.close();assert.equal(locks,0);assert.equal(cancelled,1);assert.equal(d.active,false);assert.deepEqual(d.player.keys,{});
});

test("mouse Send uses submission guard and IME Enter only confirms composition",()=>{
 const d=fixture();let submissions=[];d.onSubmit=text=>{submissions.push(text);d.setGenerating();};
 d.state="ready";d.input.value="你好";
 const event=(isComposing,keyCode)=>({key:"Enter",isComposing,keyCode,stopPropagation(){},preventDefault(){}});
 d.input.events.keydown(event(true,13));d.input.events.keydown(event(false,229));assert.deepEqual(submissions,[]);assert.equal(d.input.value,"你好");
 d.sendBtn.events.click();assert.deepEqual(submissions,["你好"]);assert.equal(d.input.value,"");
 d.input.value="duplicate";d.sendBtn.events.click();assert.equal(submissions.length,1);
 d.state="ready";d.input.events.keydown(event(false,13));assert.deepEqual(submissions,["你好","duplicate"]);
});

test("closing unfinished dialogue resets NPC expression, chat lock and indicators",()=>{
 const d=fixture();let chat=[];const npc={setExpression:x=>chat.push(x)};d.camera.getWorldDirection=v=>Object.assign(v,{x:0,y:0,z:-1});d.currentNpc=npc;d.player.setChatOpen=x=>chat.push("chat:"+x);d.setGenerating();d.close();assert.deepEqual(chat,["neutral","chat:false"]);
});
