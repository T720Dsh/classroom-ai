import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/npc.js",import.meta.url),"utf8");
const start=source.indexOf("  setExpression(expr){");const end=source.indexOf("\n  guessExpression",start);
const advanceStart=source.indexOf("  advanceExpression(dt){"),advanceEnd=source.indexOf("\n  update(dt)",advanceStart);
const Holder=new Function("return class {"+source.slice(start,end)+source.slice(advanceStart,advanceEnd)+"}")();
function fixture(){const value=new Holder();value.mouth={rotation:{},scale:{set(x,y,z){Object.assign(this,{x,y,z});}}};value.brows=[{rotation:{}},{rotation:{}}];return value;}
test("production expression transforms distinguish happy from neutral and reset completely",()=>{const npc=fixture();npc.setExpression("neutral");const resting={...npc.mouth.scale};npc.setExpression("happy");assert.ok(npc.mouth.scale.x>resting.x);assert.ok(npc.mouth.scale.y>resting.y);npc.setExpression("angry");assert.ok(npc.brows[0].rotation.z<0);npc.setExpression("neutral");assert.equal(npc.brows[0].rotation.z,0);assert.equal(npc.mouth.scale.x,1);assert.equal(npc.mouth.scale.y,.25);});
test("unknown expressions fall back to finite neutral transforms",()=>{const npc=fixture();for(const name of ["sad","surprised","thinking","unknown",null]){npc.setExpression(name);for(const v of [npc.mouth.scale.x,npc.mouth.scale.y,npc.mouth.scale.z,npc.brows[0].rotation.z])assert.ok(Number.isFinite(v));}assert.equal(npc.expression,"neutral");});

test("temporary expression expires and newer reaction replaces old lifetime",()=>{const npc=fixture();npc.setExpression("angry");npc.advanceExpression(4);assert.equal(npc.expression,"angry");npc.setExpression("happy");npc.advanceExpression(1);assert.equal(npc.expression,"happy");npc.advanceExpression(3.5);assert.equal(npc.expression,"neutral");assert.equal(npc.expressionRemaining,0);npc.setExpression("thinking");npc.advanceExpression(100);assert.equal(npc.expression,"thinking");});
test("invalid elapsed time cannot corrupt expression lifetime",()=>{const npc=fixture();npc.setExpression("sad");for(const dt of [NaN,Infinity,-1])npc.advanceExpression(dt);assert.equal(npc.expressionRemaining,4.5);});
