import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {ceramicMold} from '../src/ceramic.js';
import {settings,expandMesh,inspect,toSolid} from '../src/geometry.js';
import {assemblyEntries} from '../src/assembly-zip.js';
const w=await Module();w.setup();
function cube(){const m=w.Manifold.cube([30,40,50],true);try{return expandMesh(m.getMesh());}finally{m.delete();}}
const opts={mode:'ceramic',clearance:10,wall:3,floor:3,top:10,ceramicInlet:5,ceramicDensity:1.6};
test('plaster halves and removable frame conserve volume and keep print roles distinct',()=>{
 const raw=cube(),before=raw.slice(),r=ceramicMold(w,raw,opts),c=r.report.ceramic;
 assert.deepEqual(raw,before);assert.deepEqual(r.report.dimensions,[56,66,73]);
 assert.equal(r.report.siliconeMl,null);assert.equal(c.physicalVerified,false);
 assert.equal(r.parts.length,5);assert.equal(c.inletDiameterMm,10);
 assert.ok(Math.abs(c.halfMl[0]-c.halfMl[1])<.00001);
 const inletArea=32*25*Math.sin(2*Math.PI/64);
 assert.ok(Math.abs(c.plasterMl-(50*60*70-30*40*50-inletArea*10)/1000)<.00001);
 assert.equal(c.plasterGrams,c.plasterMl*1.6);
 const entries=assemblyEntries(r.parts,r.report,()=>new Uint8Array([0]));
 assert.ok(entries.some(p=>p.name==='reference-only/plaster-half-left.stl'));
 assert.ok(entries.some(p=>p.name==='print-parts/ceramic-base.stl'));
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{for(let i=0;i<solids.length;i++){assert.equal(inspect(r.parts[i].positions).closed,true);for(const other of [...solids.slice(i+1),master]){const hit=solids[i].intersect(other);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}}}finally{[...solids,master].forEach(s=>s.delete());}
});
test('ceramic settings reject invalid stock, gate and material assumptions',()=>{
 const raw=cube();
 for(const x of [{clearance:4},{top:1},{wall:1},{floor:1},{siliconeShrinkPct:1}])assert.throws(()=>ceramicMold(w,raw,{...opts,...x}),/Ceramic tooling requires/);
 assert.throws(()=>ceramicMold(w,raw.slice(0,-9),opts),/closed master/);
 assert.throws(()=>ceramicMold(w,raw,{...opts,ceramicInletY:26,ceramicInlet:2}),/misses master/);
 for(const x of [{ceramicInlet:1},{ceramicInlet:21},{ceramicDensity:0},{ceramicDensity:4},{ceramicInletY:501}])assert.throws(()=>settings(x),/ceramic mold settings/);
});
