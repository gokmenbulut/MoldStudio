import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {repairMesh,unitFactor} from '../src/repair.js';
import {inspect,transform,settings,generateBox} from '../src/geometry.js';
const box=()=>new Float32Array(new THREE.BoxGeometry(7.5,7.5,7).toNonIndexed().attributes.position.array);
test('centimetres produce correct mold dimensions',()=>{
  const p=box(),s=settings({scale:unitFactor('cm'),envelope:true});
  assert.deepEqual(inspect(transform(p,s)).dimensions,[75,75,70]);
  assert.deepEqual(generateBox(p,s).report.dimensions,[101,101,83]);
});
test('source units are explicit',()=>{assert.equal(unitFactor('in',2),50.8);assert.equal(unitFactor('m'),1000);assert.throws(()=>unitFactor('auto'));assert.throws(()=>unitFactor('mm',0));});
test('small seam repair preserves original',()=>{
  const p=box();p[0]+=.001;const original=p.slice();
  assert.equal(inspect(p).closed,false);
  const r=repairMesh(p,.002);
  assert.equal(r.report.after.closed,true);assert.ok(r.report.welded>0);assert.ok(r.report.maxMove<=.002);
  assert.deepEqual(p,original);
});
test('missing face remains invalid',()=>{const p=box().slice(0,-9),r=repairMesh(p,.001);assert.equal(r.report.after.closed,false);assert.equal(r.report.after.boundary,3);});
test('duplicate triangle removed without changing closed shell',()=>{const p=box(),q=new Float32Array(p.length+9);q.set(p);q.set(p.slice(0,9),p.length);const r=repairMesh(q);assert.equal(r.report.duplicates,1);assert.equal(r.report.after.closed,true);});
test('reversed single solid corrected',()=>{const p=box();for(let i=0;i<p.length;i+=9){const q=p.slice(i+3,i+6);p.set(p.slice(i+6,i+9),i+3);p.set(q,i+6);}assert.equal(inspect(p).closed,false);assert.equal(repairMesh(p).report.after.closed,true);});
test('unsafe tolerance rejected',()=>assert.throws(()=>repairMesh(box(),1)));
