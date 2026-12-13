import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {generateBox,expandMesh,bounds,inspect,settings} from '../src/geometry.js';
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
