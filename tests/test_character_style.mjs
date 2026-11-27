import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const text=await readFile(new URL("../frontend/js/character-style.js",import.meta.url),"utf8");
const {characterStyle}=await import("data:text/javascript;base64,"+Buffer.from(text).toString("base64"));
test("core students have distinct original bounded silhouette profiles",()=>{
 const styles=["li_ming","zhang_xue","chen_hao"].map(characterStyle);
 assert.equal(new Set(styles.map(s=>s.hair)).size,3);
 for(const s of styles){assert.ok(s.fringe>=3&&s.fringe<=5);assert.ok(Number.isInteger(s.iris)&&s.iris>=0&&s.iris<=0xffffff);}
 assert.equal(styles[1].ponytail,true);const changed=characterStyle("li_ming");changed.fringe=999;assert.equal(characterStyle("li_ming").fringe,3);assert.ok(characterStyle("unknown").hair);
});
