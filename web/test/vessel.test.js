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
