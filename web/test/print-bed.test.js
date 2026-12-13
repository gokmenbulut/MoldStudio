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
 assert.throws(()=>printBedPlan(w,r,{...s,printBedX:40}),/exactly one split/);
 assert.throws(()=>settings({printPinClearance:.5}),/print connector/);
});
