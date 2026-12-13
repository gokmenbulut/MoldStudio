import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {gridLayout,multiCavity} from '../src/multi-cavity.js';
import {expandMesh,inspect,settings,bounds,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
function cube(){const m=w.Manifold.cube([20,30,40],true);try{return expandMesh(m.getMesh());}finally{m.delete();}}
test('grid creates four identical masters and preserves physical tooling clearances',()=>{
 const raw=cube(),before=raw.slice(),s=settings({mode:'box',multiEnabled:true,multiColumns:2,multiRows:2,multiGap:10,clearance:4,wall:3,floor:3,top:4});
 const r=multiCavity(w,raw,s),g=r.report.multiCavity;
 assert.equal(g.count,4);assert.deepEqual(g.pitchMm,[30,40]);assert.deepEqual(g.singleMasterMm,[20,30,40]);
 assert.deepEqual(bounds(r.master).size,[50,70,40]);assert.deepEqual(r.report.dimensions,[64,84,47]);
 assert.equal(g.totalMasterMl,96);assert.ok(Math.abs(r.report.siliconeMl-(58*78*44/1000-96))<.002);
 assert.equal(g.siliconePerProductMl,r.report.siliconeMl/4);assert.deepEqual(raw,before);
 assert.equal(inspect(r.master).closed,true);assert.equal(inspect(r.parts[0].positions).closed,true);
 const m=toSolid(w,r.master),parts=m.decompose();try{assert.equal(parts.length,4);}finally{parts.forEach(p=>p.delete());m.delete();}
});
test('grid respects rotation and shrinkage once and rejects unsupported settings',()=>{
 const raw=cube(),r=multiCavity(w,raw,{mode:'box',multiEnabled:true,multiColumns:3,multiRows:1,multiGap:5,rz:90,scale:2,castShrinkPct:2});
 assert.ok(Math.abs(r.report.multiCavity.singleMasterMm[0]-60/.98)<.001);
 assert.ok(Math.abs(r.report.multiCavity.singleMasterMm[1]-40/.98)<.001);
 for(const extra of [{multiRows:1,multiColumns:1},{shape:'round'},{envelope:true},{multiGap:1},{multiRows:5}])assert.throws(()=>multiCavity(w,raw,{mode:'box',multiEnabled:true,...extra}));
 assert.throws(()=>multiCavity(w,raw.slice(0,-9),{mode:'box',multiEnabled:true}),/closed master/);
 assert.equal(gridLayout(raw,4,4,2).count,16);
});
