import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {generateBox,expandMesh,bounds,inspect,settings,toSolid} from '../src/geometry.js';
import {bedLimits,splitAxis,printBedPlan} from '../src/print-bed.js';
import {assemblyEntries} from '../src/assembly-zip.js';
const w=await Module();w.setup();
const fixture=()=>{const p=w.Manifold.cube([100,40,30],true);try{return expandMesh(p.getMesh());}finally{p.delete();}};
test('bed margin and axis planning are deterministic',()=>{
 const s=settings({printBedX:60,printBedY:80,printBedZ:100,printBedMargin:2});
 assert.deepEqual(bedLimits(s),[56,76,96]);
 assert.equal(splitAxis([112,50,30],bedLimits(s)),0);
 assert.equal(splitAxis([50,75,90],bedLimits(s)),-1);
 assert.throws(()=>settings({printBedX:20,printBedMargin:10}),/print bed/);
});
test('oversized real casting box splits into closed reconstructing pieces without changing original',()=>{
 const raw=fixture(),s=settings({mode:'box',printBedX:70,printBedY:100,printBedZ:100,printBedMargin:2});
 const r=generateBox(raw,s,120),before=r.parts[0].positions.slice();
 const reference={name:'reference',role:'reference',positions:raw};
 const plan=printBedPlan(w,{...r,parts:[...r.parts,reference]},s);
 assert.equal(plan.parts.length,2);assert.equal(plan.report.cutCount,1);
 assert.equal(plan.report.cuts[0].axis,'X');assert.equal(plan.report.automaticConnectors,false);
 assert.ok(plan.report.sources[0].symmetricDifferenceMm3<.1);
 assert.deepEqual(r.parts[0].positions,before);assert.ok(plan.parts.every(p=>p.printParent==='mold-box'&&inspect(p.positions).closed&&bounds(p.positions).size[0]<=66));
 const entries=assemblyEntries(plan.parts,{...r.report,packageType:'print-bed'},()=>new Uint8Array(0));
 const manifest=JSON.parse(entries.find(e=>e.name==='assembly-manifest.json').data);
 assert.equal(manifest.packageType,'print-bed');assert.ok(manifest.parts.every(p=>p.printParent==='mold-box'));
});
test('already fitting tools are copied; oversized specialized hardware is rejected',()=>{
 const p=fixture(),r={parts:[{name:'morph-clip-front-01',positions:p}]};
 const fit=printBedPlan(w,r,settings({mode:'morph'}));assert.equal(fit.report.cutCount,0);
 assert.notEqual(fit.parts[0].positions.buffer,p.buffer);assert.deepEqual(fit.parts[0].positions,p);
 assert.throws(()=>printBedPlan(w,r,settings({mode:'morph',printBedX:60})),/restricted/);
});

test('optional loose dowels and blind sockets preserve the tooling envelope',()=>{
 const s=settings({mode:'box',printBedX:70,printBedY:100,printBedZ:100,printBedMargin:2,printConnectors:true});
 const r=generateBox(fixture(),s,120),before=r.parts[0].positions.slice();
 const plan=printBedPlan(w,r,s),j=plan.report.joints[0];
 assert.equal(plan.parts.length,4);assert.equal(plan.report.automaticConnectors,true);assert.equal(j.pins.length,2);
 assert.ok(j.intentionalClearanceVolumeMm3>0);assert.deepEqual(r.parts[0].positions,before);
 assert.equal(plan.parts.filter(p=>p.purpose==='print-alignment-dowel').length,2);
 const source=toSolid(w,before),solids=plan.parts.map(p=>toSolid(w,p.positions));
 try{
   for(const a of solids){const outside=a.subtract(source);try{assert.ok(outside.volume()<.002);}finally{outside.delete();}}
   for(let i=0;i<solids.length;i++)for(let k=i+1;k<solids.length;k++){const hit=solids[i].intersect(solids[k]);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}
 }finally{source.delete();solids.forEach(x=>x.delete());}
 assert.throws(()=>printBedPlan(w,r,{...s,printPinDepth:1000}),/guarded blind alignment dowels/);
 assert.throws(()=>settings({printPinClearance:.5}),/print connector/);
});

test('multiple parallel cuts have two blind dowels each and a connected final assembly',()=>{
 const s=settings({mode:'box',printBedX:40,printBedY:100,printBedZ:100,printBedMargin:2,printConnectors:true});
 const r=generateBox(fixture(),s,120),before=r.parts[0].positions.slice();
 const plan=printBedPlan(w,r,s),q=plan.report;
 assert.equal(q.cutCount,3);assert.equal(q.joints.length,3);assert.equal(q.pieceCount,10);
 assert.equal(new Set(plan.parts.map(p=>p.name)).size,10);
 assert.equal(q.sources[0].jointCount,3);assert.deepEqual(r.parts[0].positions,before);
 const tools=plan.parts.filter(p=>p.purpose!=='print-alignment-dowel');
 const reached=new Set([tools[0].name]);
 for(let i=0;i<tools.length;i++)for(const j of q.joints){
   if(reached.has(j.negative))reached.add(j.positive);
   if(reached.has(j.positive))reached.add(j.negative);
 }
 assert.equal(reached.size,tools.length);
 for(const j of q.joints){assert.equal(j.pins.length,2);assert.ok(j.intentionalClearanceVolumeMm3>0);}
 assert.ok(q.cuts.every(c=>c.connectorLeaves.length===2));
 assert.ok(plan.parts.every(p=>inspect(p.positions).closed&&splitAxis(bounds(p.positions).size,bedLimits(s))<0));
 const source=toSolid(w,before),solids=plan.parts.map(p=>toSolid(w,p.positions));
 try{
   for(let i=0;i<solids.length;i++){
     const out=solids[i].subtract(source);try{assert.ok(out.volume()<.002);}finally{out.delete();}
     for(let k=i+1;k<solids.length;k++){const hit=solids[i].intersect(solids[k]);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}
   }
 }finally{source.delete();solids.forEach(x=>x.delete());}
});
test('multi-axis cuts choose final adjacent leaves and preserve the original envelope',()=>{
 const stock=w.Manifold.cube([90,90,30],true);let p;try{p=expandMesh(stock.getMesh());}finally{stock.delete();}
 const s=settings({mode:'box',printBedX:55,printBedY:55,printBedZ:100,printBedMargin:2,printConnectors:true});
 const plan=printBedPlan(w,{parts:[{name:'mold-box',positions:p}]},s),q=plan.report;
 assert.equal(q.cutCount,3);assert.equal(q.joints.length,3);assert.equal(q.pieceCount,10);
 assert.deepEqual(new Set(q.cuts.map(c=>c.axis)),new Set(['X','Y']));
 assert.ok(q.sources[0].symmetricDifferenceMm3<.1);
 assert.ok(plan.parts.every(p=>inspect(p.positions).closed&&splitAxis(bounds(p.positions).size,bedLimits(s))<0));
 for(const j of q.joints)assert.ok(j.pins.every(p=>p.axis===q.cuts.find(c=>c.node===j.cutNode).axis));
});
