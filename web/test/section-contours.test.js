import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {sectionContours} from '../src/section-contours.js';
function box(x,y,z){const g=new THREE.BoxGeometry(x,y,z).toNonIndexed(),p=g.attributes.position.array.slice();g.dispose();return p;}
test('axis sections of a rectangular solid have correct area, perimeter and orientation',()=>{
 const p=box(20,30,40),before=p.slice();
 for(const [axis,area,perimeter] of [['x',1200,140],['y',800,120],['z',600,100]]){
   const r=sectionContours(p,axis,0);
   assert.equal(r.report.closed,true);assert.equal(r.report.loopCount,1);assert.equal(r.report.areaMm2,area);assert.equal(r.report.perimeterMm,perimeter);assert.equal(r.segments.length,48);
 }
 assert.deepEqual(p,before);
});
test('opposite winding on inner boundary subtracts holes from section area',()=>{
 const outer=box(20,30,40),inner=box(10,12,20);
 for(let i=0;i<inner.length;i+=9)for(let k=0;k<3;k++)[inner[i+3+k],inner[i+6+k]]=[inner[i+6+k],inner[i+3+k]];
 const p=new Float32Array(outer.length+inner.length);p.set(outer);p.set(inner,outer.length);
 const r=sectionContours(p,'z',1);
 assert.equal(r.report.closed,true);assert.equal(r.report.loopCount,2);assert.equal(r.report.areaMm2,480);assert.ok(Math.abs(r.report.perimeterMm-144)<1e-8);
});
test('open, ambiguous and empty sections do not claim area',()=>{
 const p=box(20,30,40),edge=sectionContours(p,'z',20);
 assert.ok(edge.report.ambiguousTriangles>0);assert.equal(edge.report.areaMm2,null);
 const empty=sectionContours(p,'z',21);assert.equal(empty.report.areaMm2,null);assert.equal(empty.report.segmentCount,0);
 const index=Array.from({length:p.length/9},(_,i)=>i*9).find(i=>Math.min(p[i+2],p[i+5],p[i+8])<0&&Math.max(p[i+2],p[i+5],p[i+8])>0);
 const open=new Float32Array(p.length-9);open.set(p.slice(0,index));open.set(p.slice(index+9),index);
 assert.equal(sectionContours(open,'z',0).report.areaMm2,null);
 assert.throws(()=>sectionContours(p,'q',0));assert.throws(()=>sectionContours(p,'z',NaN));assert.throws(()=>sectionContours(new Float32Array(200001*9),'z',0));
});
