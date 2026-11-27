import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/main.js",import.meta.url),"utf8");
test("scene feedback clears bubbles and toast without modifying session",()=>{
 const start=source.indexOf("function clearSceneFeedback() {");assert.ok(start>=0);const code=source.slice(start,source.indexOf("\n}",start)+2);
 let removed=0,hidden=false;const bubbles=[{el:{remove(){removed++;}}},{el:{remove(){removed++;}}}];
 const run=new Function("bubbles","eventToast","clearTimeout", "let eventToastTimer=123;const sessionId='kept';"+code+";clearSceneFeedback();return {eventToastTimer,sessionId};");
 const cancelled=[];const result=run(bubbles,{classList:{add(v){hidden=v==='hidden';}}},timer=>cancelled.push(timer));
 assert.equal(removed,2);assert.equal(bubbles.length,0);assert.equal(hidden,true);assert.deepEqual(cancelled,[123]);assert.equal(result.eventToastTimer,null);assert.equal(result.sessionId,"kept");
});
