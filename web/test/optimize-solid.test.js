import {refaceCollinear} from '../src/reface-collinear.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import * as THREE from 'three';
import {optimizeSolid} from '../src/optimize-solid.js';
import {inspect} from '../src/geometry.js';
import {morphBox} from '../src/morph.js';
const w=await Module();w.setup();
const box=()=>new Float32Array(new THREE.BoxGeometry(20,20,20,20,20,20).toNonIndexed().attributes.position.array);
test('explicit optimization reduces dense planar mesh, preserves source and passes Morph',()=>{
 const p=box(),saved=p.slice(),r=optimizeSolid(w,p,{factor:1,toleranceMm:.05});
 assert.ok(r.report.after.closed);assert.ok(r.report.kernelValidated);
 assert.ok(r.report.after.triangles<r.report.before.triangles/2);
 assert.ok(r.report.optimization.changedPercent<=1);assert.deepEqual(p,saved);
 assert.ok(r.report.optimization.surface.maxMm<1e-5);
 assert.ok(r.report.optimization.surface.sourceToCandidate.samples>0);
 assert.equal(r.report.optimization.surfaceLimitMm,.1);
 const m=morphBox(w,r.positions,{mode:'morph',clearance:4,wall:3,top:4});
 assert.ok(m.parts.some(p=>p.role==='reference'));assert.ok(m.report.siliconeMl>0);
});
test('optimization preserves source units and rejects open and invalid requests',()=>{
 const p=box(),cm=Float32Array.from(p,x=>x/10+5);
 const r=optimizeSolid(w,cm,{factor:10,toleranceMm:.05});
 assert.ok(r.report.optimization.boundsShiftMm<=.10001);
 assert.ok(Math.abs(r.report.optimization.volumeMl-8)<.001);
 assert.throws(()=>optimizeSolid(w,p.slice(0,-9),{factor:1}),/closed source/);
 assert.throws(()=>optimizeSolid(w,p,{factor:1,toleranceMm:1}),/tolerance/);
});
test('explicit single-pour tool-only Morph preserves tool geometry and capacity',()=>{
 const p=box(),opts={mode:'morph',clearance:4,wall:3,top:4};
 const a=morphBox(w,p,opts),b=morphBox(w,p,{...opts,morphReference:false});
 assert.equal(b.parts.length,3);assert.equal(b.report.morph.referenceStatus,'omitted');
 assert.ok(Math.abs(a.report.siliconeMl-b.report.siliconeMl)<1e-6);
 for(let i=0;i<3;i++){assert.deepEqual(a.parts[i].positions,b.parts[i].positions);assert.ok(inspect(b.parts[i].positions).closed);}
 const c=morphBox(w,p,{...opts,morphReference:false,siliconeCount:2});
 assert.equal(c.parts.filter(p=>p.role==='reference').length,2);
});

test('collinear face is retriangulated with its neighbor without moving vertices',()=>{
 const a=[0,0,0],b=[20,0,0],c=[20,10,0],e=[0,10,0],f=[0,0,10],g=[20,0,10],h=[20,10,10],i=[0,10,10],m=[10,0,0];
 const p=new Float32Array([[a,c,b],[a,e,c],[f,g,h],[f,h,i],[a,m,g],[m,b,g],[a,g,f],[e,i,h],[e,h,c],[a,f,i],[a,i,e],[b,c,h],[b,h,g],[a,b,m]].flat(2));
 const q=inspect(p);assert.equal(q.boundary,0);assert.equal(q.degenerate,1);
 const r=refaceCollinear(p);
 assert.equal(r.flips,1);assert.equal(inspect(r.positions).closed,true);
 assert.ok(Math.abs(inspect(r.positions).volumeMl-2)<1e-8);
 assert.equal(inspect(p).degenerate,1);
});


test('optimization refuses disconnected closed solids instead of dropping a component',()=>{
 const first=box(),second=Float32Array.from(first,(v,i)=>i%3===0?v+50:v);
 const p=new Float32Array(first.length+second.length);
 p.set(first);p.set(second,first.length);
 const saved=p.slice();
 assert.equal(inspect(p).closed,true);
 assert.throws(()=>optimizeSolid(w,p,{factor:1,toleranceMm:.05}),/one connected solid/);
 assert.deepEqual(p,saved);
});

test('optimization refuses a candidate without triangle reduction and preserves the source',()=>{
 const p=new Float32Array(new THREE.BoxGeometry(20,20,20).toNonIndexed().attributes.position.array);
 const saved=p.slice();
 assert.equal(inspect(p).closed,true);
 assert.throws(()=>optimizeSolid(w,p,{factor:1,toleranceMm:.05}),/No smaller closed candidate/);
 assert.deepEqual(p,saved);
});
