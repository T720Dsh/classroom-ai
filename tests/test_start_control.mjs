import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/main.js",import.meta.url),"utf8");
test("Start dismisses conflicting overlays before explicitly locking pointer",()=>{
 const marker="document.getElementById('start-btn').addEventListener('click', () => {";const start=source.indexOf(marker);assert.ok(start>=0);const body=source.slice(start+marker.length,source.indexOf("\n});",start));
 const events=[],hidden=new Set();const document={getElementById:id=>({classList:{add(){hidden.add(id);}}})};const player={keys:{KeyW:true}};
 new Function("document","dialogue","relationshipPanel","player","audio","canvas",body)(document,{active:true,close(){events.push("dialogue");}},{close(){events.push("panel");}},player,{startBGM(){}},{requestPointerLock(){assert.ok(hidden.has("help-overlay"));assert.ok(hidden.has("start-menu"));assert.deepEqual(player.keys,{});events.push("lock");}});
 assert.deepEqual(events,["dialogue","panel","lock"]);
});
test("delayed help is suppressed after gameplay starts",()=>{
 const marker="if (!visualTour && !chairCheck) setTimeout(() => {";const start=source.indexOf(marker);assert.ok(start>=0);const body=source.slice(start+marker.length,source.indexOf("\n  }, 400)",start));
 let shown=false;const document={getElementById:()=>({classList:{contains:()=>true,remove(){shown=true;}}})};
 new Function("document","relationshipPanel","dialogue","player",body)(document,{active:false},{active:false},{keys:{}});assert.equal(shown,false);
});
