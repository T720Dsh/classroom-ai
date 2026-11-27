import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/main.js",import.meta.url),"utf8");
test("help open and close release pointer and focus the correct control",()=>{
 const events=[];const hidden=new Map();const document={pointerLockElement:{},exitPointerLock(){events.push("unlock");},getElementById(id){return {classList:{add(){hidden.set(id,true);},remove(){hidden.set(id,false);}},focus(){events.push(id);}};}};
 const player={keys:{KeyW:true}},audio={startBGM(){}};
 const marker="document.getElementById('help-btn').addEventListener('click', () => {";const start=source.indexOf(marker);assert.ok(start>=0);const body=source.slice(start+marker.length,source.indexOf("\n});",start));
 let closedDialogue=0,closedPanel=0;
 new Function("document","player","dialogue","relationshipPanel",body)(document,player,{active:true,close(){closedDialogue++;}},{close(){closedPanel++;}});
 assert.equal(closedDialogue,1);assert.equal(closedPanel,1);assert.equal(hidden.get("help-overlay"),false);assert.deepEqual(player.keys,{});assert.ok(events.includes("help-close"));
 const begin=source.indexOf("function closeHelp() {");const end=source.indexOf("\n}",begin)+2;const close=new Function("document","player","audio",source.slice(begin,end)+";return closeHelp;")(document,player,audio);close();assert.equal(hidden.get("help-overlay"),true);assert.equal(events.at(-1),"help-btn");
});
