import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {thicknessScreen} from '../src/thickness.js';
function box(x,y,z){const g=new THREE.BoxGeometry(x,y,z).toNonIndexed(),p=g.attributes.position.array.slice();g.dispose();return p;}
test('axis chord lengths match a rectangular solid, with no source mutation',()=>{
 const p=box(20,30,40),before=p.slice();
 for(const [axis,len] of [['x',20],['y',30],['z',40]]){
   const {report:r}=thicknessScreen(p,{axis,resolution:16,thresholdMm:2});
   assert.equal(r.validRays,256);assert.equal(r.ambiguousRays,0);assert.equal(r.materialIntervals,256);
   assert.equal(r.minSampleMm,len);assert.equal(r.medianSampleMm,len);assert.equal(r.maxSampleMm,len);assert.equal(r.thinIntervals,0);assert.equal(r.certified,false);
 }
 assert.deepEqual(p,before);
});
test('hollow box reports material intervals, excluding the empty core',()=>{
 const a=box(20,20,20),b=box(16,16,16);
 for(let i=0;i<b.length;i+=9)for(let k=0;k<3;k++)[b[i+3+k],b[i+6+k]]=[b[i+6+k],b[i+3+k]];
 const p=new Float32Array(a.length+b.length);p.set(a);p.set(b,a.length);
 const {report:r,positions}=thicknessScreen(p,{axis:'z',resolution:32,thresholdMm:3});
 assert.equal(r.minSampleMm,2);assert.equal(r.maxSampleMm,20);assert.ok(r.thinIntervals>0);
 assert.equal(positions.length,r.drawnIntervals*6);assert.ok(r.materialIntervals>r.validRays);
 assert.equal(r.emptyRays+r.validRays+r.ambiguousRays,r.totalRays);
});
test('inconsistent ray crossings are excluded and work limits are enforced',()=>{
 const p=box(20,30,40);
 const reversed=p.slice();for(let i=0;i<reversed.length;i+=9)for(let k=0;k<3;k++)[reversed[i+3+k],reversed[i+6+k]]=[reversed[i+6+k],reversed[i+3+k]];
 const r=thicknessScreen(reversed).report;assert.equal(r.validRays,0);assert.equal(r.minSampleMm,null);assert.ok(r.ambiguousRays>0);
 for(const input of [{axis:'q'},{resolution:7},{resolution:65},{thresholdMm:0},{thresholdMm:51},{maxWork:1}])assert.throws(()=>thicknessScreen(p,input));
});
