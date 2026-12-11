import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {supportedCore} from '../src/supported-core.js';
import {expandMesh,toSolid,inspect,bounds} from '../src/geometry.js';
const w=await Module();w.setup();
function jar(){const a=w.Manifold.cube([60,60,70],true),c=w.Manifold.cylinder(70,23,23,96),b=c.translate([0,0,-29]),j=a.subtract(b);try{return expandMesh(j.getMesh());}finally{[j,b,c,a].forEach(x=>x.delete());}}
test('supported core is connected, registered and nonintersecting',()=>{
 const r=supportedCore(w,jar(),{mode:'core',floor:8});
 assert.deepEqual(r.parts.map(x=>x.name),['supported-outer-negative','supported-core-bridge']);
 assert.deepEqual(r.report.dimensions,[80,80,91]);
 assert.equal(r.report.siliconeMl,null);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true);
 const a=toSolid(w,r.parts[0].positions),b=toSolid(w,r.parts[1].positions),c=toSolid(w,r.master),ab=a.intersect(b),bc=b.intersect(c),ac=a.intersect(c);
 try{assert.ok(ab.volume()<.001);assert.ok(bc.volume()<.001);assert.ok(ac.volume()<.001);assert.equal(bounds(r.parts[1].positions).hi[2],83);}finally{[ab,bc,ac,a,b,c].forEach(x=>x.delete());}
});
test('supported core rejects solid master, upside-down jar and insufficient fit',()=>{
 const solid=w.Manifold.cube([60,60,70]);
 try{assert.throws(()=>supportedCore(w,expandMesh(solid.getMesh()),{mode:'core'}),/exactly one interior/);}finally{solid.delete();}
 for(const s of [{rx:180},{clearance:5},{pinRadius:30},{top:0}])assert.throws(()=>supportedCore(w,jar(),{mode:'core',...s}));
});
