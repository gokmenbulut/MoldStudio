import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {fitAnalysis} from '../src/fit-analysis.js';
import {expandMesh} from '../src/geometry.js';
const w=await Module();w.setup();
function cube(x){const a=w.Manifold.cube([10,10,10]),b=a.translate([x,0,0]);try{return expandMesh(b.getMesh());}finally{b.delete();a.delete();}}
test('fit analysis distinguishes separated, touching and overlapping solids',()=>{
 const a=cube(0),before=a.slice();
 let r=fitAnalysis(w,a,cube(12),{thresholdMm:1}).report;
 assert.equal(r.status,'bounds-separated');assert.equal(r.aabbLowerBoundMm,2);assert.ok(Math.abs(r.sampledMinimumMm-2)<1e-8);assert.ok(r.overlapMm3<.002);
 r=fitAnalysis(w,a,cube(10),{thresholdMm:.5}).report;
 assert.equal(r.status,'sampled-near');assert.equal(r.sampledMinimumMm,0);assert.ok(r.overlapMm3<.002);
 r=fitAnalysis(w,a,cube(9),{thresholdMm:.5}).report;
 assert.equal(r.status,'overlap');assert.ok(Math.abs(r.overlapMm3-100)<.002);assert.ok(Math.abs(r.overlapPercentOfSmaller-10)<.001);assert.equal(r.certified,false);
 assert.deepEqual(a,before);
});
test('fit analysis rejects open meshes and invalid limits',()=>{
 const a=cube(0),b=cube(12);
 assert.throws(()=>fitAnalysis(w,a.slice(0,-9),b),/two closed meshes/);
 for(const x of [{thresholdMm:-1},{thresholdMm:51},{thresholdMm:NaN},{maxFaces:0},{maxFaces:2049}])assert.throws(()=>fitAnalysis(w,a,b,x),/settings/);
});

test('triangle box refinement proves separation even with overlapping whole-mesh bounds',()=>{
 const left=cube(0),right=cube(30),between=cube(15);
 const a=new Float32Array(left.length+right.length);a.set(left);a.set(right,left.length);
 const r=fitAnalysis(w,a,between,{thresholdMm:4}).report;
 assert.equal(r.aabbLowerBoundMm,0);
 assert.equal(r.refinement.status,'complete');
 assert.ok(Math.abs(r.refinedLowerBoundMm-5)<1e-6);
 assert.ok(r.refinedLowerBoundMm<=r.sampledMinimumMm+1e-6);
 assert.equal(r.status,'bounds-separated');
 const limited=fitAnalysis(w,a,between,{thresholdMm:4,maxPairVisits:1}).report;
 assert.equal(limited.refinement.status,'budget-exceeded');
 assert.equal(limited.refinedLowerBoundMm,0);
 assert.equal(limited.status,'unresolved');
 assert.throws(()=>fitAnalysis(w,a,between,{maxPairVisits:0}),/settings/);
});
