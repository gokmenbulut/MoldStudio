import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {motherMold} from '../src/mother-mold.js';
import {settings,expandMesh,inspect,toSolid,bounds} from '../src/geometry.js';
const w=await Module();w.setup();
function silicone(){
 const a=w.Manifold.cube([50,40,30],true),b=w.Manifold.cube([40,30,30],true),c=b.translate([0,0,4]),m=a.subtract(c);
 try{return expandMesh(m.getMesh());}finally{[m,c,b,a].forEach(v=>v.delete());}
}
const opts={mode:'mother',motherGap:.5,motherStep:5,wall:3,floor:3};
test('mother mold supports existing silicone with three distinct closed parts',()=>{
 const raw=silicone(),before=raw.slice(),r=motherMold(w,raw,opts);
 assert.deepEqual(raw,before);assert.equal(r.report.siliconeMl,null);assert.equal(r.report.siliconeGrams,null);
 assert.deepEqual(r.parts.map(p=>p.name),['mother-shell-left','mother-shell-right','mother-base']);
 assert.ok(r.parts.every(p=>p.role==='tool'&&inspect(p.positions).closed));
 assert.deepEqual(r.report.mother.siliconeDimensionsMm,[50,40,30]);assert.equal(r.report.mother.physicalFitVerified,false);
 assert.equal(bounds(r.parts[2].positions).lo[2],-3);assert.equal(bounds(r.parts[2].positions).hi[2],0);
 assert.equal(r.report.dimensions[2],33);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(let i=0;i<solids.length;i++)for(const other of [...solids.slice(i+1),master]){
     const h=solids[i].intersect(other);try{assert.ok(h.volume()<.002);}finally{h.delete();}
   }
 }finally{[...solids,master].forEach(p=>p.delete());}
});
test('mother mold rejects open source and incompatible dimensions or shrinkage',()=>{
 const raw=silicone();
 assert.throws(()=>motherMold(w,raw.slice(0,-9),opts),/closed silicone reference/);
 for(const extra of [{wall:1},{floor:1},{siliconeShrinkPct:1},{castShrinkPct:1}])assert.throws(()=>motherMold(w,raw,{...opts,...extra}),/zero shrinkage/);
 for(const extra of [{motherGap:.1},{motherGap:4},{motherStep:0},{motherStep:16},{motherGap:NaN}])assert.throws(()=>settings(extra),/mother mold settings/);
});

test('custom seam ears preserve original walls and provide clear through-bolt paths',()=>{
 const raw=silicone(),plain=motherMold(w,raw,opts),r=motherMold(w,raw,{...opts,motherFixtures:true,fixtureCount:2,fixtureBolt:3,fixtureEar:5,fixtureFit:.25});
 assert.equal(r.report.mother.fixtures.length,4);assert.equal(r.report.mother.fixtureStrengthVerified,false);
 assert.equal(r.report.mother.fixtures[0].holeDiameterMm,3.5);
 assert.equal(r.report.mother.fixtures[0].gripLengthMm,10);
 assert.ok(r.report.materialMl>plain.report.materialMl);
 assert.deepEqual(r.parts[2].positions,plain.parts[2].positions);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),old=plain.parts.slice(0,2).map(p=>toSolid(w,p.positions));
 try{
   for(let i=0;i<2;i++){
     assert.equal(inspect(r.parts[i].positions).closed,true);
     const missing=old[i].subtract(solids[i]);try{assert.ok(missing.volume()<.002);}finally{missing.delete();}
   }
   for(const p of r.report.mother.fixtures){
     const cylinder=w.Manifold.cylinder(30,1.6,1.6,48),rot=cylinder.rotate([0,90,0]),probe=rot.translate([-15,p.centerMm[1],p.centerMm[2]]);
     try{for(const solid of solids){const collision=solid.intersect(probe);try{assert.ok(collision.volume()<.002);}finally{collision.delete();}}}finally{[probe,rot,cylinder].forEach(a=>a.delete());}
   }
 }finally{[...old,...solids].forEach(a=>a.delete());}
 assert.throws(()=>motherMold(w,raw,{...opts,motherFixtures:true,fixtureCount:3,fixtureBolt:8}),/too short/);
});
