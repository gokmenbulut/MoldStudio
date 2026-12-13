import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {vesselTooling} from '../src/vessel.js';
import {scanCavity} from '../src/cavity.js';
import {expandMesh,inspect,transform,settings,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
function jar(){
 const a=w.Manifold.cube([60,60,70],true),b=w.Manifold.cylinder(70,23,23,96),c=b.translate([0,0,-29]),d=a.subtract(c);
 try{return expandMesh(d.getMesh());}finally{[d,c,b,a].forEach(x=>x.delete());}
}
const opts={mode:'vessel',bottom:5};
test('upright jar filler leaves observed gap and produces closed registered tools',()=>{
 const r=vesselTooling(w,jar(),opts);
 assert.equal(r.parts.length,6);
 assert.ok(r.report.vessel.radius>17&&r.report.vessel.radius<18);
 assert.ok(r.report.vessel.observedRadialClearance>=5);
 assert.ok(r.report.vessel.observedAxialClearance>=5);
 assert.ok(r.report.vessel.displacementMl>40);
 assert.ok(r.report.siliconeMl>0);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),m=toSolid(w,r.master);
 try{for(let i=0;i<solids.length;i++)for(const b of [...solids.slice(i+1),m]){
   const o=solids[i].intersect(b);try{assert.ok(o.volume()<.001);}finally{o.delete();}
 }}finally{[...solids,m].forEach(x=>x.delete());}
});
test('open vessel produces tooling but no net silicone estimate or references',()=>{
 const p=jar().slice(0,-9),r=vesselTooling(w,p,opts);
 assert.equal(r.parts.length,4);assert.equal(r.report.siliconeMl,null);assert.ok(r.report.vessel.displacementMl>40);
});
test('solid block, excessive radius and depth fail cavity checks',()=>{
 const c=w.Manifold.cube([60,60,70]);try{assert.throws(()=>vesselTooling(w,expandMesh(c.getMesh()),opts),/cavity/);}finally{c.delete();}
 assert.throws(()=>vesselTooling(w,jar(),{...opts,fillerRadius:30}),/wide/);
 assert.throws(()=>vesselTooling(w,jar(),{...opts,fillerDepth:69}),/floor/);
});

test('vessel base mounts and gasket are closed with matching unobstructed bores',()=>{
 const r=vesselTooling(w,jar(),{...opts,vesselMounts:true,vesselGasket:true});
 assert.equal(r.report.vessel.fasteners.length,4);
 assert.ok(r.report.vessel.gasket.depth>0);
 assert.equal(r.parts.length,6);
 const solids=r.parts.slice(0,4).map(p=>toSolid(w,p.positions));
 try{
   for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
   for(const p of r.report.vessel.fasteners){
     const c=w.Manifold.cylinder(p.gripLength+2,p.holeDiameter/2-.05,p.holeDiameter/2-.05,64),probe=c.translate([p.x,p.y,-4]);
     try{for(const solid of solids){const o=solid.intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}}}finally{probe.delete();c.delete();}
   }
   for(let i=0;i<solids.length;i++)for(const b of solids.slice(i+1)){const o=solids[i].intersect(b);try{assert.ok(o.volume()<.001);}finally{o.delete();}}
 }finally{solids.forEach(x=>x.delete());}
 assert.throws(()=>vesselTooling(w,jar(),{...opts,mountDiameter:12,vesselMounts:true}),/mounting/);
});

test('vessel seam flanges and grooves coexist with base hardware',()=>{
 const r=vesselTooling(w,jar(),{...opts,vesselMounts:true,vesselGasket:true,vesselSeamBolts:true,vesselSeamGasket:true});
 const v=r.report.vessel;
 assert.equal(v.fasteners.length,4);assert.equal(v.seamFasteners.length,4);assert.equal(v.seamGrooves.length,2);
 assert.equal(v.seamFasteners[0].holeDiameter,4.5);
 assert.equal(v.seamGrooves[0].length,75);
 assert.equal(r.parts.length,6);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(let i=0;i<solids.length;i++)for(const b of [...solids.slice(i+1),master]){
     const o=solids[i].intersect(b);try{assert.ok(o.volume()<.001);}finally{o.delete();}
   }
   for(const p of v.seamFasteners){
     const c=w.Manifold.cylinder(p.gripLength+2,p.holeDiameter/2-.05,p.holeDiameter/2-.05,64),
       rotated=c.rotate([0,90,0]),probe=rotated.translate([-p.gripLength/2-1,p.y,p.z]);
     try{for(const solid of solids){const o=solid.intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}}}finally{[probe,rotated,c].forEach(x=>x.delete());}
   }
   for(const g of v.seamGrooves){
     const c=w.Manifold.cube([g.depth*.8,g.width*.8,g.length-.2]),probe=c.translate([-g.depth*.9,g.y-g.width*.4,.1]);
     try{for(const solid of solids){const o=solid.intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}}}finally{probe.delete();c.delete();}
   }
 }finally{[...solids,master].forEach(x=>x.delete());}
});
test('seam-only mounting needs no base hardware and remains watertight geometry',()=>{
 const r=vesselTooling(w,jar(),{...opts,vesselSeamBolts:true,vesselSeamGasket:true});
 assert.equal(r.report.vessel.fasteners.length,0);assert.equal(r.report.vessel.seamFasteners.length,4);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 assert.throws(()=>vesselTooling(w,jar(),{...opts,scale:.4,vesselMounts:true,vesselSeamBolts:true,mountDiameter:8}),/too small|conflict|wide|clearance|cannot/i);
});

test('adaptive rectangular cavity filler saves silicone with nested checked bands',()=>{
 const owned=[],own=x=>(owned.push(x),x);let raw;
 try{
   const a=own(w.Manifold.cube([64,44,70],true)),b=own(own(w.Manifold.cube([52,32,70],true)).translate([0,0,6]));
   raw=expandMesh(own(a.subtract(b)).getMesh());
 }finally{owned.reverse().forEach(x=>x.delete());}
 const base=vesselTooling(w,raw,opts),r=vesselTooling(w,raw,{...opts,fillerAdaptive:true,fillerStep:5});
 const a=r.report.vessel.adaptive;
 assert.equal(r.parts.length,6);assert.ok(a.bands>1&&a.bands<=24);assert.equal(a.upwardNested,true);assert.equal(a.physicalFitVerified,false);
 assert.ok(r.report.vessel.displacementMl>base.report.vessel.displacementMl+10);
 assert.ok(r.report.siliconeMl<base.report.siliconeMl-10);
 assert.ok(a.profiles.every((p,i)=>!i||p.areaMm2>=a.profiles[i-1].areaMm2-1e-5));
 for(const part of r.parts)assert.equal(inspect(part.positions).closed,true,part.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(let i=0;i<solids.length;i++)for(const other of [...solids.slice(i+1),master]){
     const hit=solids[i].intersect(other);try{assert.ok(hit.volume()<.001);}finally{hit.delete();}
   }
 }finally{[...solids,master].forEach(x=>x.delete());}
 assert.throws(()=>vesselTooling(w,raw.slice(0,-9),{...opts,fillerAdaptive:true}),/closed master/);
 assert.throws(()=>vesselTooling(w,raw,{...opts,fillerAdaptive:true,fillerRadius:5}),/automatic radius/);
 assert.throws(()=>settings({fillerStep:1}),/adaptive filler settings/);
});

test('integral master supports seat on flat underside and reduce silicone volume',()=>{
 const raw=jar(),before=raw.slice(),plain=vesselTooling(w,raw,opts),r=vesselTooling(w,raw,{...opts,vesselSupports:true,supportRadius:3,vesselMounts:true,vesselGasket:true});
 const s=r.report.vessel.supports;
 assert.equal(s.count,4);assert.equal(s.supportHeightMm,5);assert.equal(s.antiLiftVerified,false);assert.equal(s.physicalFitVerified,false);
 assert.equal(r.parts.length,6);assert.ok(s.displacementMl>.5&&s.displacementMl<.6);
 assert.ok(Math.abs(plain.report.siliconeMl-r.report.siliconeMl-s.displacementMl)<.002);
 assert.deepEqual(raw,before);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(let i=0;i<solids.length;i++)for(const other of [...solids.slice(i+1),master]){
     const hit=solids[i].intersect(other);try{assert.ok(hit.volume()<.001);}finally{hit.delete();}
   }
   for(const p of s.posts){
     const cylinder=w.Manifold.cylinder(4.8,2.8,2.8,48),probe=cylinder.translate([p.x,p.y,.1]);
     try{const missing=probe.subtract(solids[2]);try{assert.ok(missing.volume()<.001);}finally{missing.delete();}}
     finally{probe.delete();cylinder.delete();}
   }
 }finally{[...solids,master].forEach(x=>x.delete());}
 assert.throws(()=>vesselTooling(w,raw.slice(0,-9),{...opts,vesselSupports:true}),/closed master/);
 assert.throws(()=>settings({supportRadius:9}),/vessel support settings/);
});
