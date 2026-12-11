import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {adaptedBox,adaptedSample} from '../src/adapted.js';
import {inspect,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
test('3D adapted sample exports three closed tools and silicone reference with savings',()=>{
 const r=adaptedBox(w,adaptedSample(w),{mode:'adapted',clearance:5,wall:2,pourRadius:2});
 assert.deepEqual(r.parts.map(p=>p.name),['adapted-shell-left','adapted-shell-right','adapted-base','silicone-reference']);
 assert.ok(r.report.adapted.savingsPercent>10,JSON.stringify(r.report.adapted));
 assert.ok(r.report.adapted.kernelMaxExcess>=0);
 assert.ok(r.report.siliconeMl>=r.report.adapted.bodyMl);
 assert.equal(r.parts[3].role,'reference');
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(let i=0;i<solids.length;i++){
     for(const b of [...solids.slice(i+1),master]){
       const overlap=solids[i].intersect(b);try{assert.ok(overlap.volume()<.01);}finally{overlap.delete();}
     }
   }
 }finally{[...solids,master].forEach(x=>x.delete());}
});
test('adapted fails closed for invalid input and unsafe inlet',()=>{
 const p=adaptedSample(w);
 assert.throws(()=>adaptedBox(w,p.slice(0,-9),{mode:'adapted'}),/closed STL/);
 assert.throws(()=>adaptedBox(w,p,{mode:'adapted',clearance:2,pourRadius:3}),/Pour radius/);
 assert.throws(()=>adaptedBox(w,p,{mode:'adapted',bottom:1}),/seated/);
});
