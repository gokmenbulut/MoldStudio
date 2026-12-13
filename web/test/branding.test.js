import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {brandMaster} from '../src/branding.js';
import {svgPath} from '../src/svg-path.js';
import {inspect,bounds,expandMesh,transform,settings,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
const shapes=[{contours:svgPath('M0 0 H20 V10 H0 Z M5 2 H15 V8 H5 Z'),rule:'EvenOdd'}];
const opts={widthMm:20,depthMm:1,xMm:0,yMm:0,shapes,factor:1};
function cube(){const m=w.Manifold.cube([50,40,10],true);try{return expandMesh(m.getMesh());}finally{m.delete();}}
test('raised and engraved logo preserve hole, source and all unrelated material',()=>{
 const raw=cube(),before=raw.slice();
 for(const kind of ['emboss','engrave']){
   const r=brandMaster(w,raw,{...opts,kind});
   assert.equal(inspect(r.positions).closed,true);assert.equal(r.report.branding.physicalVerified,false);
   assert.ok(Math.abs(r.report.branding.changedMl-.14)<.00001);
   assert.deepEqual(bounds(r.positions).size,[50,40,kind==='emboss'?11:10]);
   const a=toSolid(w,transform(raw,settings({mode:'open'}))),b=toSolid(w,transform(r.positions,settings({mode:'open'})));
   try{const diff=kind==='emboss'?a.subtract(b):b.subtract(a);try{assert.ok(diff.volume()<.002);}finally{diff.delete();}}finally{a.delete();b.delete();}
 }
 assert.deepEqual(raw,before);
});
test('marking uses physical dimensions in non-mm source coordinates and rejects unsupported backing',()=>{
 const raw=cube(),cm=Float32Array.from(raw,v=>v/10);
 const r=brandMaster(w,cm,{...opts,kind:'emboss',factor:10});
 assert.ok(Math.abs(bounds(r.positions).size[2]*10-11)<.00001);
 assert.throws(()=>brandMaster(w,raw,{...opts,kind:'engrave',xMm:24}),/flat solid top/);
 assert.throws(()=>brandMaster(w,raw.slice(0,-9),{...opts,kind:'emboss'}),/closed master/);
 assert.throws(()=>brandMaster(w,raw,{...opts,kind:'engrave',depthMm:6}),/Invalid logo/);
 const thin=Float32Array.from(raw,(v,i)=>i%3===2?v/10:v);
 assert.throws(()=>brandMaster(w,thin,{...opts,kind:'engrave'}),/Insufficient material/);
});
