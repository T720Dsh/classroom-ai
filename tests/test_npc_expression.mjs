import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/npc.js",import.meta.url),"utf8");
const start=source.indexOf("  setExpression(expr){");const end=source.indexOf("\n  guessExpression",start);
const Holder=new Function("return class {"+source.slice(start,end)+"}")();
function fixture(){const value=new Holder();value.mouth={rotation:{},scale:{set(x,y,z){Object.assign(this,{x,y,z});}}};value.brows=[{rotation:{}},{rotation:{}}];return value;}
test("production expression transforms distinguish happy from neutral and reset completely",()=>{const npc=fixture();npc.setExpression("neutral");const resting={...npc.mouth.scale};npc.setExpression("happy");assert.ok(npc.mouth.scale.x>resting.x);assert.ok(npc.mouth.scale.y>resting.y);npc.setExpression("angry");assert.ok(npc.brows[0].rotation.z<0);npc.setExpression("neutral");assert.equal(npc.brows[0].rotation.z,0);assert.equal(npc.mouth.scale.x,1);assert.equal(npc.mouth.scale.y,.25);});
test("unknown expressions fall back to finite neutral transforms",()=>{const npc=fixture();for(const name of ["sad","surprised","thinking","unknown",null]){npc.setExpression(name);for(const v of [npc.mouth.scale.x,npc.mouth.scale.y,npc.mouth.scale.z,npc.brows[0].rotation.z])assert.ok(Number.isFinite(v));}assert.equal(npc.expression,"neutral");});
