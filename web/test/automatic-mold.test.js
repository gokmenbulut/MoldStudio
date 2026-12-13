import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {productionFixture} from './production-fixtures.js';
import {expandMesh,inspect,bounds} from '../src/geometry.js';
import {importParts,automaticPlan,automaticMold} from '../src/automatic-mold.js';
const w=await Module();w.setup();
function cube(size,offset=[0,0,0]){const a=w.Manifold.cube(size),b=a.translate(offset);try{return expandMesh(b.getMesh());}finally{b.delete();a.delete();}}
function concat(...p){return new Float32Array(p.flatMap(x=>Array.from(x)));}
test('STL import separates only disjoint closed parts and preserves source coordinates',()=>{
 const a=cube([20,20,20]),b=cube([10,10,10],[40,0,0]),p=concat(a,b),parts=importParts(p);
 assert.equal(parts.length,2);assert.deepEqual(parts.map(x=>bounds(x.positions).lo),[[0,0,0],[40,0,0]]);
 assert.equal(parts.reduce((n,x)=>n+x.positions.length,0),p.length);
 const overlap=concat(a,cube([10,10,10],[5,5,5]));assert.equal(importParts(overlap).length,1);
 assert.equal(importParts(a.slice(9)).length,1);
});
test('automatic planner distinguishes a flat tray, upright hollow vessel and tall master',()=>{
 assert.equal(automaticPlan(cube([60,50,8])).mode,'tray');
 assert.equal(automaticPlan(productionFixture(w,'candle-jar').positions).mode,'vessel');
 assert.equal(automaticPlan(cube([40,40,65])).mode,'morph');
 const a=cube([60,50,8]),rotated=Float32Array.from(a);
 for(let i=0;i<a.length;i+=3){rotated[i]=a[i+2];rotated[i+2]=-a[i];}
 assert.equal(automaticPlan(rotated).mode,'morph');
 assert.throws(()=>automaticPlan(a.slice(9)),/not closed/);
});
for(const [kind,source] of [['tray',()=>cube([60,50,8])],['morph',()=>cube([40,40,65])],['vessel',()=>productionFixture(w,'candle-jar').positions]]){
 test('automatic '+kind+' produces printable closed parts',()=>{
   const p=source(),original=p.slice(),r=automaticMold(w,p);
   assert.equal(r.automatic.mode,kind);assert.ok(r.parts.some(x=>x.role!=='reference'));assert.ok(r.parts.every(x=>inspect(x.positions).closed));assert.ok(r.report.siliconeMl>0);assert.deepEqual(p,original);
 });
}
test('automatic mold uses resized geometry rather than original dimensions',()=>{
 const p=cube([40,50,8]),scaled=Float32Array.from(p,(x,i)=>x*(i%3===0?2:1));
 const r=automaticMold(w,scaled);assert.deepEqual(bounds(r.master).size,[80,50,8]);
});

test('position edits are preserved in actual STL output, not preview only',()=>{
 const raw=cube([50,40,8]),shift=[42,-23,10],moved=Float32Array.from(raw,(v,i)=>v+shift[i%3]);
 const a=automaticMold(w,raw),b=automaticMold(w,moved);
 assert.equal(a.automatic.mode,b.automatic.mode);assert.deepEqual(bounds(b.master).lo,bounds(moved).lo);
 for(let i=0;i<a.parts.length;i++){
   const p=bounds(a.parts[i].positions),q=bounds(b.parts[i].positions);
   for(let k=0;k<3;k++)assert.ok(Math.abs(q.lo[k]-p.lo[k]-shift[k])<.001);
 }
});

test('automatic repair preserves original and chooses local cleanup for duplicate triangles',async()=>{
 const {repairForMold}=await import('../src/automatic-repair.js');
 const p=cube([40,40,40]),broken=concat(p,p.slice(0,9)),saved=broken.slice();
 const r=repairForMold(w,broken);assert.equal(r.method,'local');assert.ok(r.report.selected.repair.kernelValidated);assert.ok(inspect(r.positions).closed);assert.deepEqual(broken,saved);
});

test('unclosed mesh requires consent and produces only closed observed-surface tools',()=>{
 const raw=cube([40,40,65]).slice(9);
 assert.throws(()=>automaticMold(w,raw),/not closed/);
 const r=automaticMold(w,raw,{allowOpen:true});assert.equal(r.automatic.mode,'morph');assert.equal(r.automatic.surfaceOnly,true);assert.equal(r.report.siliconeMl,null);assert.ok(r.parts.every(p=>p.role!=='reference'&&inspect(p.positions).closed));
});
test('open hollow vessel is still recognized but never given a solid silicone estimate',()=>{
 const raw=productionFixture(w,'candle-jar').positions.slice(9);
 const r=automaticMold(w,raw,{allowOpen:true});
 assert.equal(r.automatic.mode,'vessel');assert.equal(r.automatic.surfaceOnly,true);assert.equal(r.report.siliconeMl,null);assert.ok(r.parts.every(p=>p.role!=='reference'&&inspect(p.positions).closed));
});

test('damaged sculpted source is not reconstructed or modified by the silhouette engine',()=>{
 const raw=productionFixture(w,'tapered-ornament').positions.slice(9),saved=raw.slice();
 const result=automaticMold(w,raw,{allowOpen:true});assert.ok(['conservative-projection-sweep','swept-3d-distance-field','rounded-exact-footprint'].includes(result.automatic.algorithm));assert.equal(result.automatic.surfaceOnly,true);assert.equal(result.report.siliconeMl,null);assert.deepEqual(raw,saved);
 assert.ok(result.parts.every(p=>inspect(p.positions).closed));
});
test('non-destructive repair does not close missing faces or create new vertices',async()=>{
 const {repairForMold}=await import('../src/automatic-repair.js');
 const raw=cube([40,40,40]).slice(9),saved=raw.slice();
 const r=repairForMold(w,raw);assert.equal(r.positions,null);assert.deepEqual(raw,saved);
});

test('fine irregular outline retains a physical export clearance without reducing collision checks',()=>{
 const raw=productionFixture(w,'asymmetric-tray').positions.slice(9);
 const r=automaticMold(w,raw,{allowOpen:true});if(r.report.envelope)assert.equal(r.report.envelope.exportAllowanceMm,.05);else assert.ok(r.report.distance);assert.ok(r.parts.every(p=>inspect(p.positions).closed));
});

test('distance transform matches brute force on a small grid',async()=>{const {distanceTransform}=await import('../src/distance-shell.js');const dims=[5,4,3],mask=new Uint8Array(60);mask[0]=1;mask[2+5*(2+4*1)]=1;const d=distanceTransform(mask,dims);for(let z=0;z<3;z++)for(let y=0;y<4;y++)for(let x=0;x<5;x++)assert.equal(d[x+5*(y+4*z)],Math.min(x*x+y*y+z*z,(x-2)**2+(y-2)**2+(z-1)**2));});

test('shallow convex master uses exact rounded footprint rather than sampled roof',()=>{
 const raw=cube([75,75,10]).slice(9),r=automaticMold(w,raw,{allowOpen:true});assert.equal(r.automatic.algorithm,'rounded-exact-footprint');assert.ok(r.parts.every(p=>inspect(p.positions).closed));assert.equal(r.report.siliconeMl,null);
});
test('anchored sweep includes the parting plane without discarding occupied samples',async()=>{
 const {sweep}=await import('../src/distance-shell.js');const mask=new Uint8Array(30);mask[4]=1;mask[6]=1;const r=sweep(mask,[5,3,2],0,2);assert.deepEqual([...r.mask.slice(0,10)],[0,0,1,1,1,0,1,1,0,0]);
});

test('straight prism uses split smooth walls and the designed open-top cavity',()=>{
 const r=automaticMold(w,cube([50,40,65]));
 assert.equal(r.automatic.algorithm,'rounded-exact-footprint');
 assert.deepEqual(r.parts.map(p=>p.name),['morph-shell-left','morph-shell-right','morph-base']);
 const gap=3.05,expected=(50*40+2*(50+40)*gap+Math.PI*gap*gap)*68/1000;
 assert.ok(Math.abs(r.report.envelope.cavityMl-expected)<.01);
 assert.ok(Math.abs(r.report.siliconeMl-(expected-130))<.01);
});

test('prism shortcut excludes taper and concave sections',async()=>{
 const {compactFootprint}=await import('../src/surface-envelope.js');
 const p=cube([50,40,65]);
 const taper=p.map((v,i)=>i%3===0&&p[i+2]>0?v*.8:v);
 assert.equal(compactFootprint(taper,.5),false);
 const a=w.Manifold.cube([50,40,65]),b=w.Manifold.cube([20,20,65]),l=a.subtract(b);
 try{assert.equal(compactFootprint(expandMesh(l.getMesh()),.5),false);}
 finally{l.delete();b.delete();a.delete();}
});

for(const [bottom,top] of [[25,15],[15,25]]){
 test('round taper maintains normal clearance and wall thickness '+bottom+' to '+top,()=>{
   const height=60,solid=w.Manifold.cylinder(height,bottom,top,64);
   const p=expandMesh(solid.getMesh());solid.delete();
   const r=automaticMold(w,p),slope=(top-bottom)/height;
   assert.equal(r.automatic.algorithm,'round-taper');
   assert.equal(r.parts.length,3);
   assert.ok(r.report.siliconeMl>0&&r.report.siliconeMl<40);
   for(const part of r.parts.slice(0,2)){
     const q=part.positions;
     assert.ok(inspect(q).closed);
     // At a facet midpoint the circumscribed 128-gon touches the
     // design circle. Sample the exported edges at both end planes.
     for(const z of [0,height+r.automatic.clearanceMm]){
       const distances=[];
       for(let i=0;i<q.length;i+=3){
         if(Math.abs(q[i+2]-z)>.0001)continue;
         const radius=Math.hypot(q[i],q[i+1])*Math.cos(Math.PI/128);
         distances.push((radius-bottom-slope*z)/Math.hypot(1,slope));
       }
       assert.ok(distances.length>100);
       assert.ok(Math.abs(Math.min(...distances)-r.automatic.clearanceMm-.05)<.001);
       assert.ok(Math.abs(Math.max(...distances)-Math.min(...distances)-r.automatic.wallMm)<.001);
     }
   }
 });
}
test('stepped, non-circular and open masters stay outside the round taper path',async()=>{
 const {roundTaper}=await import('../src/surface-envelope.js');
 const m=w.Manifold.cylinder(60,25,15,64),open=expandMesh(m.getMesh()).slice(9);m.delete();
 for(const p of [open,productionFixture(w,'tapered-ornament').positions,cube([40,40,65])])
   assert.equal(roundTaper(p,inspect(p)),null);
});

test('distance smoothing preserves a planar ramp without mixing adjacent rows',async()=>{
 const {smoothDistances}=await import('../src/distance-shell.js');
 const p=Float64Array.from({length:60},(_,i)=>i%5+2*(Math.floor(i/5)%4)+3*Math.floor(i/20));
 const original=p.slice();
 assert.deepEqual(smoothDistances(p,[5,4,3]),original);
});

test('smoothing dampens peaks without eroding the sampled envelope',async()=>{
 const {smoothDistances}=await import('../src/distance-shell.js');
 const p=new Float64Array(125).fill(4);
 p[62]=5;p[31]=0;
 const original=p.slice();
 smoothDistances(p,[5,5,5]);
 assert.equal(p[62],4.75);
 assert.equal(p[31],0);
 for(let i=0;i<p.length;i++){
   assert.ok(p[i]<=original[i]);
   assert.ok(p[i]>=original[i]-.25);
 }
});
