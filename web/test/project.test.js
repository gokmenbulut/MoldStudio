import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {defaults,generateBox} from '../src/geometry.js';
import {encodeProject,decodeProject} from '../src/project.js';
const master=()=>new Float32Array(new THREE.BoxGeometry(7.5,7.5,7).toNonIndexed().attributes.position.array);
const fixture=()=>({source:'Kavanoz.stl',unit:'cm',settings:{...defaults,scale:1,clearance:8,rz:90},original:master()});
test('project preserves source units, mesh and settings without double scaling',()=>{
 const f=fixture(),p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual(p.original,f.original);assert.equal(p.candidate,null);assert.equal(p.settings.scale,1);assert.equal(p.effective.scale,10);
 assert.deepEqual(generateBox(p.original,{...p.effective,envelope:true}).report.dimensions,[97,97,83]);
});
test('repair candidate and original round trip independently',()=>{
 const f=fixture();f.candidate=f.original.slice(0,-9);
 const p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual(p.original,f.original);assert.deepEqual(p.candidate,f.candidate);
});
test('malformed project inputs are rejected',()=>{
 const f=fixture(),b=encodeProject(f);
 assert.throws(()=>decodeProject(b.buffer.slice(0,-4)));
 const bad=b.slice();bad[0]=0;assert.throws(()=>decodeProject(bad.buffer));
 assert.throws(()=>encodeProject({...f,unit:'unknown'}));
 assert.throws(()=>encodeProject({...f,settings:{...f.settings,scale:-1}}));
 const broken=f.original.slice();broken[0]=NaN;assert.throws(()=>encodeProject({...f,original:broken}));
});
