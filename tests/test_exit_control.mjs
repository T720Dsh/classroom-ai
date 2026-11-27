import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/main.js",import.meta.url),"utf8");
const marker="document.getElementById('exit-btn').addEventListener('click', () => {";
const start=source.indexOf(marker);
assert.ok(start>=0);
const body=source.slice(start+marker.length,source.indexOf("\n});",start));
test("return button cancels interaction, frees pointer, shows start and preserves session",()=>{
 const events=[];const hidden=new Map();
 const document={pointerLockElement:{},exitPointerLock(){events.push("unlock");},getElementById(id){return {classList:{add(c){hidden.set(id,true);},remove(c){hidden.set(id,false);}},focus(){events.push("focus:"+id);}};}};
 const run=new Function("document","dialogue","relationshipPanel","player","streamedChat", "const clearSceneFeedback=()=>{};let eventReqSeq=7;const sessionId='unchanged';"+body+";return {eventReqSeq,sessionId};");
 const player={keys:{KeyW:true}};const dialogue={active:true,_requestId:1,close(){events.push("close-chat");this.active=false;}};
 const result=run(document,dialogue,{close(){events.push("close-panel");}},player,{cancel(){events.push("cancel-stream");}});
 assert.deepEqual(player.keys,{});assert.equal(dialogue._requestId,2);assert.equal(result.eventReqSeq,8);assert.equal(result.sessionId,"unchanged");
 assert.equal(hidden.get("help-overlay"),true);assert.equal(hidden.get("start-menu"),false);assert.ok(events.includes("unlock"));assert.ok(events.includes("focus:start-btn"));
});
