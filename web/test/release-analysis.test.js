import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {releaseAnalysis} from '../src/release-analysis.js';
const box=(z=0)=>{const g=new THREE.BoxGeometry(20,30,10).toNonIndexed();g.translate(0,0,z);const p=new Float32Array(g.attributes.position.array);g.dispose();return p;};
test('convex box has no blocked forward-face centroids in all six directions',()=>{
 for(const direction of ['+X','-X','+Y','-Y','+Z','-Z']){
   const {report:r,positions}=releaseAnalysis(box(),{direction});
   assert.equal(r.sampledFaces,2);assert.equal(r.occludedSamples,0);assert.equal(positions.length,0);
   assert.ok(Math.abs(r.backFacingAreaPercent-r.forwardFacingAreaPercent)<1e-8);
   assert.equal(r.certified,false);
 }
});
test('stacked surfaces are occluded along either vertical direction',()=>{
 const p=new Float32Array([...box(0),...box(20)]);
 for(const direction of ['+Z','-Z']){
   const r=releaseAnalysis(p,{direction});
   assert.equal(r.report.sampledFaces,4);assert.equal(r.report.occludedSamples,2);
   assert.equal(r.report.occludedSamplePercent,50);assert.equal(r.positions.length,18);
 }
 assert.equal(releaseAnalysis(p,{direction:'+X'}).report.occludedSamples,0);
});
test('sampling and work are bounded; invalid input fails closed',()=>{
 const p=box();const a=releaseAnalysis(p,{maxSamples:1}),b=releaseAnalysis(p,{maxSamples:1});
 assert.deepEqual(a,b);assert.equal(a.report.sampledFaces,1);assert.equal(a.report.forwardFaces,2);
 assert.throws(()=>releaseAnalysis(p,{maxWork:1}),/work budget/);
 assert.throws(()=>releaseAnalysis(p,{direction:'Z'}),/settings/);
 assert.throws(()=>releaseAnalysis(p,{draftDeg:31}),/settings/);
 assert.throws(()=>releaseAnalysis(new Float32Array(0)),/triangles/);
});
