import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import Module from 'manifold-3d';
import {suggestRepair} from '../src/repair-assistant.js';
const w=await Module();w.setup();
const box=()=>new Float32Array(new THREE.BoxGeometry(20,20,20).toNonIndexed().attributes.position.array);
function tJunction(){
 const a=[0,0,0],b=[20,0,0],c=[20,10,0],e=[0,10,0],f=[0,0,10],g=[20,0,10],h=[20,10,10],i=[0,10,10],m=[10,0,0];
 return new Float32Array([[a,c,b],[a,e,c],[f,g,h],[f,h,i],[a,m,g],[m,b,g],[a,g,f],[e,i,h],[e,h,c],[a,f,i],[a,i,e],[b,c,h],[b,h,g]].flat(2));
}
test('repair assistant picks a kernel-accepted candidate without source changes',()=>{
 const p=tJunction(),saved=p.slice(),r=suggestRepair(p,p,1,w);
 assert.equal(r.report.attempts.length,4);assert.equal(r.report.selected.profile,'Precision');assert.ok(r.report.attempts.some(a=>a.name==='Seam-first'&&a.weldMm===0));
 assert.equal(r.report.selected.repair.kernelValidated,true);assert.equal(r.report.selected.repair.after.boundary,0);
 assert.deepEqual(p,saved);assert.ok(r.positions!==p);
 const second=suggestRepair(p,r.positions,1,w);assert.equal(second.report.selected,null);
});
test('closed or large unmatched openings are not presented as an improvement',()=>{
 const p=box();assert.equal(suggestRepair(p,p,1,w).report.selected,null);
 const open=p.slice(0,-9);assert.equal(suggestRepair(open,open,1,w).report.selected,null);
 assert.throws(()=>suggestRepair(p,p,0,w),/units/);
});
