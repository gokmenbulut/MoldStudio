import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {patchSmallHoles} from '../src/holes.js';
import {inspect} from '../src/geometry.js';
const source=()=>new Float32Array(new THREE.BoxGeometry(20,20,.5).toNonIndexed().attributes.position.array);
// Use a long box with a small end: maxDiameter may be <=10% of overall size.
const smallEnd=()=>new Float32Array(new THREE.BoxGeometry(20,.5,.5).toNonIndexed().attributes.position.array).slice(18);
test('small convex end is capped without moving any source vertices',()=>{
 const p=smallEnd(),original=p.slice(),q=inspect(p);
 assert.equal(q.boundary,4);
 const r=patchSmallHoles(p,1);
 assert.equal(r.report.patched,1);assert.equal(r.report.after.closed,true);
 assert.equal(r.report.addedTriangles,4);assert.deepEqual(r.positions.slice(0,p.length),p);assert.deepEqual(p,original);
});
test('large and branched openings are not forced closed',()=>{
 const p=source().slice(18),r=patchSmallHoles(p,.5);
 assert.equal(r.report.patched,0);assert.equal(r.report.after.closed,false);
 const q=smallEnd(),s=patchSmallHoles(q,.1);assert.equal(s.report.patched,0);assert.deepEqual(s.positions,q);
 assert.throws(()=>patchSmallHoles(q,5),/10%/);
});
