import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {skinMold} from '../src/skin-mold.js';
import {adaptedSample} from '../src/adapted.js';
import {settings,inspect,toSolid} from '../src/geometry.js';
const w=await Module();w.setup();
const opts={mode:'skin',skinThickness:3,skinInlet:1,wall:3,floor:3,bottom:0};
test('thin silicone skin exports three distinct tools and one reference with exact volume',()=>{
 const raw=adaptedSample(w),before=raw.slice(),r=skinMold(w,raw,opts),a=r.report.skin;
 assert.deepEqual(raw,before);
 assert.deepEqual(r.parts.map(p=>p.name),['skin-shell-left','skin-shell-right','skin-base','skin-silicone-reference']);
 assert.equal(r.parts[3].role,'reference');assert.equal(a.nominalThicknessMm,3);assert.equal(a.physicalVerified,false);
 assert.equal(r.report.siliconeMl,r.parts[3].volumeMl);
 assert.equal(a.serialization.length,4);for(const v of a.serialization){assert.ok(v.deltaMm3<=v.limitMm3);assert.ok(v.stlDeltaMm3<=Math.max(.01,v.stlVolumeMl*.001));}
 assert.equal(r.report.materialMl,r.parts.slice(0,3).reduce((n,p)=>n+p.volumeMl,0));
 assert.ok(a.inletMl>0);assert.ok(a.savingsPercent>0);
 assert.ok(Math.abs(a.savingsPercent-(1-r.report.siliconeMl/a.rectangularBaselineMl)*100)<1e-8);
 assert.ok(a.kernelMaxReachMm>=3);
 assert.ok([0,17,31].includes(a.kernelAzimuthDegrees));
 assert.ok(['independent-half-stock-subtraction','split-shell','half-stock-full-cutter','shell-half-intersection','canonical-domain-cutter'].includes(a.partitionCheck.method));
 assert.ok(a.partitionCheck.volumeErrorMm3<=a.partitionCheck.volumeLimitMm3);
 assert.ok(a.partitionCheck.outsideMm3<=.01);
 assert.equal(a.exportChecks.length,4);
 for(const check of a.exportChecks){
   assert.ok(check.volumeErrorMm3<=check.limitMm3);
   assert.ok(check.symmetricDifferenceMm3<=check.limitMm3);
 }
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{for(let i=0;i<solids.length;i++){assert.equal(inspect(r.parts[i].positions).closed,true);for(const other of [...solids.slice(i+1),master]){const hit=solids[i].intersect(other);try{assert.ok(hit.volume()<.01);}finally{hit.delete();}}}}finally{[...solids,master].forEach(s=>s.delete());}
 const thick=skinMold(w,raw,{...opts,skinThickness:5});assert.ok(thick.report.siliconeMl>r.report.siliconeMl);
 const thickChecks=thick.report.skin;
 assert.ok(thickChecks.partitionCheck.volumeErrorMm3<=thickChecks.partitionCheck.volumeLimitMm3);
 assert.ok(thickChecks.partitionCheck.outsideMm3<=.01);
 for(const check of thickChecks.exportChecks)assert.ok(check.symmetricDifferenceMm3<=check.limitMm3);
});
test('thin skin rejects invalid parameters, open and dense masters',()=>{
 const raw=adaptedSample(w);
 for(const x of [{wall:1},{floor:1},{bottom:1},{envelope:true}])assert.throws(()=>skinMold(w,raw,{...opts,...x}),/Skin mold requires/);
 assert.throws(()=>skinMold(w,raw,{...opts,skinInlet:2}),/half the nominal/);
 assert.throws(()=>skinMold(w,raw.slice(0,-9),opts),/closed STL/);
 assert.throws(()=>skinMold(w,new Float32Array(1201*9),opts),/1,200 master triangles/);
 for(const x of [{skinThickness:1},{skinThickness:7},{skinInlet:.1},{skinInlet:4},{skinThickness:NaN}])assert.throws(()=>settings(x),/skin mold settings/);
});
