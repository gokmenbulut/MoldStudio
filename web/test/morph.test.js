import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {morphBox,morphProfiles} from '../src/morph.js';
import {adaptedSample} from '../src/adapted.js';
import {inspect,toSolid,transform,settings} from '../src/geometry.js';
const w=await Module();w.setup();
test('morph loft follows height, open top, closed independent tool parts',()=>{
 const p=adaptedSample(w),r=morphBox(w,p,{mode:'morph',clearance:4,wall:2,top:4,morphStep:3});
 assert.equal(r.parts.length,4);assert.ok(r.report.morph.bands>4);
 assert.ok(r.report.morph.grossSavingsPercent>5,JSON.stringify(r.report.morph));
 assert.ok(r.report.siliconeMl>0);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),m=toSolid(w,r.master);
 try{for(let i=0;i<solids.length;i++)for(const b of [...solids.slice(i+1),m]){
   const o=solids[i].intersect(b);try{assert.ok(o.volume()<.01);}finally{o.delete();}
 }}finally{[...solids,m].forEach(x=>x.delete());}
});
test('dense open master preserves input and reports gross capacity only',()=>{
 const p=adaptedSample(w),dense=new Float32Array(p.length*80-9);
 for(let i=0;i<dense.length;i++)dense[i]=p[i%p.length];
 const before=dense.slice(),r=morphBox(w,dense,{mode:'morph',clearance:4,wall:2,morphStep:4});
 assert.equal(r.parts.length,3);assert.equal(r.report.siliconeMl,null);assert.deepEqual(dense,before);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true);
});
test('height profiles change with master width and honor interval budget',()=>{
 const p=transform(adaptedSample(w),settings({mode:'morph'})),r=morphProfiles(p,3,3,1,2);
 assert.ok(r.bands<=40);
 const width=ring=>Math.max(...ring.map(v=>v[0]))-Math.min(...ring.map(v=>v[0]));
 assert.ok(width(r.inner[0])>width(r.inner.at(-1))+10);
 assert.throws(()=>morphProfiles(p,3,3,.1,2),/spacing/);
});
