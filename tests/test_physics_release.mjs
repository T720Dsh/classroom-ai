import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/physics.js",import.meta.url),"utf8");
const start=source.indexOf("  release(throwVelocity) {"),end=source.indexOf("\n  step(dt)",start);
assert.ok(start>=0&&end>start);
const grabStart=source.indexOf("  grab(entry) {"),grabEnd=source.indexOf("\n  moveGrabbed",grabStart);
const Holder=new Function("CANNON","return class {"+source.slice(grabStart,grabEnd)+source.slice(start,end)+"}")({Body:{DYNAMIC:1,KINEMATIC:4}});
function fixture(){const body={type:4,wakes:0,wakeUp(){this.wakes++;},velocity:{value:[9,8,7],setZero(){this.value=[0,0,0];},set(...v){this.value=v;}},angularVelocity:{value:[3,2,1],setZero(){this.value=[0,0,0];},set(...v){this.value=v;}}};const p=new Holder();p.grabbed={body};return {p,body};}
test("silent release clears linear/angular velocity, wakes body and detaches",()=>{const {p,body}=fixture();p.release();assert.equal(body.type,1);assert.equal(body.wakes,1);assert.deepEqual(body.velocity.value,[0,0,0]);assert.deepEqual(body.angularVelocity.value,[0,0,0]);assert.equal(p.grabbed,null);p.release();assert.equal(body.wakes,1);});
test("explicit throw preserves supplied velocity and bounded spin",()=>{const {p,body}=fixture();p.release({x:2,y:1,z:-3});assert.deepEqual(body.velocity.value,[2,1,-3]);assert.ok(body.angularVelocity.value.every(v=>Number.isFinite(v)&&v>=-2.5&&v<=2.5));assert.equal(p.grabbed,null);});
test("grabbing spinning prop resets both velocity vectors",()=>{const {p,body}=fixture();p.grab({body});assert.equal(body.type,4);assert.deepEqual(body.velocity.value,[0,0,0]);assert.deepEqual(body.angularVelocity.value,[0,0,0]);});
test("grabbing a second prop silently releases the first",()=>{const {p,body}=fixture();const second={body:{type:1,velocity:{setZero(){this.zero=true;}},angularVelocity:{setZero(){this.zero=true;}},wakeUp(){}}};p.grab({body});p.grab(second);assert.equal(p.grabbed,second);assert.equal(body.type,1);assert.deepEqual(body.velocity.value,[0,0,0]);assert.deepEqual(body.angularVelocity.value,[0,0,0]);});
