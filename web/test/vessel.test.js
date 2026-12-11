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
