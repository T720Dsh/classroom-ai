import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const stub="export class Vector3 { constructor(){} }";
let source=await readFile(new URL("../frontend/js/player.js",import.meta.url),"utf8");
source=source.replace("'three'",JSON.stringify("data:text/javascript;base64,"+Buffer.from(stub).toString("base64")));
const {Player}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
test("player input ignores overlays and clears keys after unlock or focus loss",()=>{
 const events={};globalThis.document={addEventListener:(n,f)=>events[n]=f,pointerLockElement:null};globalThis.window={addEventListener:(n,f)=>events[n]=f};
 let locks=0;const dom={addEventListener:(n,f)=>events[n]=f,requestPointerLock:()=>locks++};
 const p=new Player({},dom,[],{});let blocked=false;p.isInputBlocked=()=>blocked;
 events.keydown({code:"KeyW"});assert.equal(p.keys.KeyW,undefined);
 document.pointerLockElement=dom;events.pointerlockchange();events.keydown({code:"KeyW"});assert.equal(p.keys.KeyW,true);
 blocked=true;events.keydown({code:"KeyA"});assert.equal(p.keys.KeyA,undefined);const yaw=p.yaw;events.mousemove({movementX:50,movementY:50});assert.equal(p.yaw,yaw);
 document.pointerLockElement=null;events.pointerlockchange();assert.deepEqual(p.keys,{});events.click();assert.equal(locks,0);
 blocked=false;events.click();assert.equal(locks,1);p.setChatOpen(false);assert.equal(locks,1);p.keys.KeyW=true;events.blur();assert.deepEqual(p.keys,{});
});
