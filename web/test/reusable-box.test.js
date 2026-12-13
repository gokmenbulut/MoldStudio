import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {generateBox,expandMesh,inspect,settings,toSolid} from '../src/geometry.js';
import {multiCavity} from '../src/multi-cavity.js';
const w=await Module();w.setup();
function cube(size){const m=w.Manifold.cube(size,true);try{return expandMesh(m.getMesh());}finally{m.delete();}}
const opts={mode:'box',reuseBox:true,reuseWidth:100,reuseLength:120,reuseHeight:80,clearance:5,wall:3,floor:3,bottom:0,top:5};
test('different masters produce byte-identical reusable tooling and different fill levels',()=>{
 const a=generateBox(cube([20,30,40]),opts,24),b=generateBox(cube([40,50,20]),opts,40);
 assert.deepEqual(a.parts[0].positions,b.parts[0].positions);
 assert.deepEqual(a.report.dimensions,[106,126,83]);
 assert.equal(a.report.reusableBox.specification,b.report.reusableBox.specification);
 assert.equal(a.report.reusableBox.fillDepthMm,45);
 assert.equal(b.report.reusableBox.fillDepthMm,25);
 assert.equal(a.report.reusableBox.grossCapacityMl,960);
 assert.equal(a.report.reusableBox.headspaceMm,35);
 assert.equal(a.report.siliconeMl,516);assert.equal(b.report.siliconeMl,260);
 assert.equal(inspect(a.parts[0].positions).closed,true);
 const tool=toSolid(w,a.parts[0].positions),master=toSolid(w,a.master);
 try{const hit=tool.intersect(master);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}finally{tool.delete();master.delete();}
});
test('reusable box rejects insufficient space, envelope and unsupported shape',()=>{
 const p=cube([20,30,40]);
 for(const extra of [{reuseWidth:29},{reuseLength:39},{reuseHeight:44}])assert.throws(()=>generateBox(p,{...opts,...extra},24),/do not fit/);
 for(const extra of [{shape:'round'},{envelope:true}])assert.throws(()=>generateBox(p,{...opts,...extra},24),/Reusable box requires/);
 for(const extra of [{reuseWidth:9},{reuseLength:1501},{reuseHeight:NaN},{reuseBox:1}])assert.throws(()=>settings(extra),/Invalid reusable/);
});
test('fixed container supports multi-cavity grid without changing the tool',()=>{
 const p=cube([20,30,40]),single=generateBox(p,opts,24);
 const grid=multiCavity(w,p,{...opts,multiEnabled:true,multiColumns:2,multiRows:2,multiGap:10});
 assert.deepEqual(grid.parts[0].positions,single.parts[0].positions);
 assert.equal(grid.report.multiCavity.count,4);
 assert.equal(grid.report.siliconeMl,444);
 assert.equal(grid.report.reusableBox.specification,single.report.reusableBox.specification);
});
