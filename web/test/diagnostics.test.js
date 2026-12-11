import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {defectEdges} from '../src/diagnostics.js';
import {inspect} from '../src/geometry.js';
const box=()=>new Float32Array(new THREE.BoxGeometry(7.5,7.5,7).toNonIndexed().attributes.position.array);
test('closed model has no defect overlays',()=>{const r=defectEdges(box());assert.deepEqual(r.counts,{boundary:0,nonmanifold:0,winding:0});});
test('open edges match inspection and coordinates remain unchanged',()=>{
 const p=box().slice(0,-9),copy=p.slice(),q=inspect(p),r=defectEdges(p);
 assert.equal(r.counts.boundary,q.boundary);assert.equal(r.lines.boundary.length,18);assert.deepEqual(p,copy);
 const capped=defectEdges(p,1);assert.equal(capped.counts.boundary,3);assert.equal(capped.lines.boundary.length,6);assert.equal(capped.truncated,true);
});
test('nonmanifold and winding reports match topology',()=>{
 const p=box(),d=new Float32Array(p.length+9);d.set(p);d.set(p.slice(0,9),p.length);
 const r=defectEdges(d);assert.equal(r.counts.nonmanifold,inspect(d).nonmanifold);assert.ok(r.counts.nonmanifold>0);
 const t=p.slice(3,6);p.set(p.slice(6,9),3);p.set(t,6);const w=defectEdges(p);assert.equal(w.counts.winding,inspect(p).winding);assert.ok(w.counts.winding>0);
});
