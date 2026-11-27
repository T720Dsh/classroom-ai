import test from "node:test";import assert from "node:assert/strict";import {readFile} from "node:fs/promises";
const source=await readFile(new URL("../frontend/js/curtain-geometry.js",import.meta.url),"utf8");
const {curtainMesh}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
test("folded curtain has bounded finite geometry and nondegenerate triangles",()=>{
 const m=curtainMesh();assert.equal(m.positions.length/3,50);assert.equal(m.indices.length/3,48);assert.equal(m.uvs.length,100);
 assert.deepEqual(m,curtainMesh());assert.ok(m.positions.every(Number.isFinite));
 for(let i=0;i<m.indices.length;i+=3){const p=m.indices.slice(i,i+3).map(n=>m.positions.slice(n*3,n*3+3));const a=p[1].map((v,k)=>v-p[0][k]),b=p[2].map((v,k)=>v-p[0][k]);const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];assert.ok(c.reduce((s,v)=>s+v*v,0)>1e-10);}
 assert.ok(Math.max(...m.positions.filter((_,i)=>i%3===2))<=.025);
});
test("invalid dimensions cannot allocate unbounded meshes",()=>{for(const args of [[0,1,24],[1,NaN,24],[1,1,100000],[1,1,2]])assert.throws(()=>curtainMesh(...args));});
