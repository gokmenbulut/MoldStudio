import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {productionFixture} from './production-fixtures.js';
import {profileBox} from '../src/profile.js';
import {editBase} from '../src/base-edit.js';
import {settings,inspect,toSolid,bounds} from '../src/geometry.js';
const w=await Module();w.setup();
test('actual external base tab preserves assembly, existing material and silicone',()=>{
 const raw=productionFixture(w,'asymmetric-tray').positions,s=settings({mode:'profile',baseTabEnabled:true,baseTabSide:'positive',baseTabLength:16,baseTabWidth:18,baseTabHole:5});
 const original=profileBox(w,raw,s),base=original.parts.find(p=>p.name==='profile-base'),before=base.positions.slice(),edited=editBase(w,original,s),next=edited.parts.find(p=>p.name==='profile-base');
 assert.deepEqual(base.positions,before);assert.equal(edited.master,original.master);
 for(const p of original.parts.filter(p=>p!==base))assert.equal(edited.parts.find(a=>a.name===p.name),p);
 assert.equal(edited.report.siliconeMl,original.report.siliconeMl);
 assert.ok(edited.report.materialMl>original.report.materialMl);assert.equal(edited.report.baseEdit.physicalStrengthVerified,false);
 assert.equal(inspect(next.positions).closed,true);assert.ok(Math.abs(bounds(next.positions).hi[0]-bounds(base.positions).hi[0]-16)<.001);
 const a=toSolid(w,base.positions),b=toSolid(w,next.positions);
 try{
   const missing=a.subtract(b);try{assert.ok(missing.volume()<.002);}finally{missing.delete();}
   const [x,y]=edited.report.baseEdit.holeCenterMm,c=w.Manifold.cylinder(4,2.4,2.4,48),probe=c.translate([x,y,-3.5]);
   try{const hit=b.intersect(probe);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}finally{c.delete();probe.delete();}
 }finally{a.delete();b.delete();}
 const left=editBase(w,original,{...s,baseTabSide:'negative'});
 assert.ok(Math.abs(bounds(left.parts.find(p=>p.name==='profile-base').positions).lo[0]-bounds(base.positions).lo[0]+16)<.001);
 assert.equal(editBase(w,original,{...s,baseTabEnabled:false}),original);
 assert.throws(()=>editBase(w,original,{...s,baseTabY:999}),/attachment/);
 assert.throws(()=>editBase(w,original,{...s,baseTabHole:12,baseTabWidth:8}),/material around/);
});
