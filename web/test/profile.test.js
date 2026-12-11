import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {profileBox} from '../src/profile.js';
import {projectedRows} from '../src/projection.js';
import {inspect,expandMesh} from '../src/geometry.js';
const w=await Module();w.setup();
function cross(){
 const a=w.Manifold.cube([80,20,30],true),b=w.Manifold.cube([20,70,30],true),m=a.add(b);
 try{return expandMesh(m.getMesh());}finally{[m,b,a].forEach(x=>x.delete());}
}
test('nonconvex silhouette with bolt ears reduces gross capacity and exports closed parts',()=>{
 const r=profileBox(w,cross(),{mode:'profile',clearance:5,wall:3,profileBolts:true});
 assert.equal(r.parts.length,4);assert.equal(r.report.profile.flanges.length,2);
 assert.ok(r.report.profile.grossSavingsPercent>15,JSON.stringify(r.report.profile));
 assert.ok(r.report.siliconeMl<r.report.profile.grossCavityMl);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
});
test('dense open triangle input retains source and never reports net silicone',()=>{
 const p=cross(),dense=new Float32Array(p.length*80-9);
 for(let i=0;i<dense.length;i++)dense[i]=p[i%p.length];
 const before=dense.slice();
 const r=profileBox(w,dense,{mode:'profile',clearance:5});
 assert.equal(r.parts.length,3);assert.equal(r.report.siliconeMl,null);assert.equal(r.report.castingMl,null);assert.deepEqual(dense,before);
 assert.ok(r.report.profile.grossSavingsPercent>15);
});
test('projected row coverage includes thin and edge-on triangles',()=>{
 const p=new Float32Array([0,0,0,10,10,1,10,10,2,0,0,0,0,10,1,10,10,1]);
 const r=projectedRows(p,.5);
 assert.ok(r.cells>0);assert.ok(r.area>=50);assert.ok(r.area<90);
 assert.throws(()=>projectedRows(p,0));
});
