import test from "node:test";import assert from "node:assert/strict";import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/main.js",import.meta.url),"utf8");
const start=source.indexOf("function pick() {"),end=source.indexOf("\n}\n",start)+2;
const code=source.slice(start,end);
test("modal or unlocked pointer clears target and skips scene raycast",()=>{
 for(const [blocked,locked] of [[true,true],[false,false]]){let hidden=false;const calls=[];
 const run=new Function("player","document","setHover","let hovered={old:true};"+code+";pick();return hovered;");
 const result=run({isInputBlocked:()=>blocked,locked},{getElementById:()=>({classList:{add(){hidden=true;}}})},value=>calls.push(value));
 assert.equal(result,null);assert.deepEqual(calls,[null]);assert.equal(hidden,true);
 }
});
