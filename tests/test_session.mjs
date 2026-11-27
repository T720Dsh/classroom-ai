import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/session.js",import.meta.url),"utf8");
const {restoreSession,newWeekSession}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
function storage(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
test("same-tab refresh restores ID without generating a new session",()=>{const s=storage();const first=restoreSession(s,()=>"abc_123");assert.deepEqual(first,{id:"abc_123",retained:true});assert.deepEqual(restoreSession(s,()=>{throw Error("should not run");}),first);});
test("invalid stored IDs are replaced, not sent to server",()=>{const s={getItem:()=>"../bad",setItem(){}};assert.deepEqual(restoreSession(s,()=>"fresh"),{id:"fresh",retained:false});});
test("blocked or unavailable storage does not break gameplay",()=>{const s={getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}};assert.deepEqual(restoreSession(s,()=>"temporary"),{id:"temporary",retained:false});assert.deepEqual(restoreSession(undefined,()=>"temporary"),{id:"temporary",retained:false});});
test("tabs stay isolated and invalid generated IDs fail closed",()=>{assert.equal(restoreSession(storage(),()=>"tab1").id,"tab1");assert.equal(restoreSession(storage(),()=>"tab2").id,"tab2");assert.throws(()=>restoreSession(storage(),()=>"bad id"));});
test("explicit new week replaces only tab ID and refresh restores it",()=>{const s=storage();restoreSession(s,()=>"old");assert.equal(newWeekSession(s,()=>"new"),"new");assert.equal(restoreSession(s,()=>"unused").id,"new");assert.equal(newWeekSession(undefined,()=>"fallback"),"fallback");assert.throws(()=>newWeekSession(s,()=>"../bad"));});
