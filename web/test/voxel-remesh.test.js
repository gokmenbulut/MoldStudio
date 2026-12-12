import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import * as THREE from 'three';
import {voxelRemesh} from '../src/voxel-remesh.js';
import {inspect,expandMesh,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
const box=()=>new Float32Array(new THREE.BoxGeometry(20,20,20,20,20,20).toNonIndexed().attributes.position.array);
test('voxel reconstruction closes a small opening and retains original bytes',()=>{
 const p=box().slice(0,-9),saved=p.slice();assert.equal(inspect(p).closed,false);
 const r=voxelRemesh(w,p,{factor:1,gridMm:1,closeSteps:1});
 assert.ok(r.report.kernelValidated);assert.ok(r.report.after.closed);assert.ok(r.report.voxel.interiorCells>0);
 assert.ok(r.report.voxel.boundsShiftMm<=2.5);assert.ok(r.report.voxel.exportSimplifyMm<=.1);assert.ok(r.report.voxel.volumeChangePercent<=1);assert.deepEqual(p,saved);
 assert.ok(r.report.voxel.sourceToCandidate.farPercent<=5);
});
test('voxel rejects large openings and invalid grid',()=>{
 const p=new Float32Array(new THREE.BoxGeometry(20,20,20).toNonIndexed().attributes.position.array).slice(0,-18);
 assert.throws(()=>voxelRemesh(w,p,{factor:1,gridMm:1,closeSteps:1}),/interior|coverage/);
 assert.throws(()=>voxelRemesh(w,p,{factor:1,gridMm:.1}),/Invalid voxel/);
 assert.throws(()=>voxelRemesh(w,p,{factor:100,gridMm:.25}),/million cells/);
});
test('voxel retains a large open jar cavity',()=>{
 const outer=w.Manifold.cube([30,30,30],true),c=w.Manifold.cylinder(30,10,10,64),hole=c.translate([0,0,-10]),jar=outer.subtract(hole);
 try{
   const p=expandMesh(jar.getMesh()),r=voxelRemesh(w,p,{factor:1,gridMm:1,closeSteps:1}),s=toSolid(w,r.positions),probe=w.Manifold.cube([4,4,4],true);
   try{const o=s.intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}}finally{s.delete();probe.delete();}
 }finally{[jar,hole,c,outer].forEach(x=>x.delete());}
});
