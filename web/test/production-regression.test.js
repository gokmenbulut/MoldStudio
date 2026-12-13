import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import Module from 'manifold-3d';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {productionFixture} from './production-fixtures.js';
import {bounds,inspect,settings,toSolid,generateBox} from '../src/geometry.js';
import {morphBox} from '../src/morph.js';
import {profileBox} from '../src/profile.js';
import {vesselTooling} from '../src/vessel.js';
import {encodeProject,decodeProject} from '../src/project.js';
import {assemblyEntries} from '../src/assembly-zip.js';
const w=await Module();w.setup();
function encode(part){
 const g=new THREE.BufferGeometry(),mat=new THREE.MeshBasicMaterial();
 g.setAttribute('position',new THREE.BufferAttribute(part.positions,3));g.computeVertexNormals();
 try{const d=new STLExporter().parse(new THREE.Mesh(g,mat),{binary:true});return new Uint8Array(d.buffer,d.byteOffset,d.byteLength);}
 finally{g.dispose();mat.dispose();}
}
function decode(bytes){
 const g=new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 try{return new Float32Array(g.attributes.position.array);}finally{g.dispose();}
}
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,msg+': '+a+' vs '+b);
function validate(r,{referenceCount,volume,sourceName}){
 const names=new Set(),solids=[],master=toSolid(w,r.master);
 let toolMl=0,refMl=0;
 try{
   for(const p of r.parts){
     assert.ok(!names.has(p.name));names.add(p.name);
     const bytes=encode(p),back=decode(bytes),q=inspect(back);
     assert.deepEqual(back,p.positions,sourceName+' exact STL position round trip');
     assert.equal(q.closed,true,p.name);assert.ok(q.volumeMl>0,p.name);
     const solid=toSolid(w,back);solids.push(solid);
     near(q.volumeMl,solid.volume()/1000,.002,p.name+' topology/kernel volume');
     if(p.role==='reference')refMl+=q.volumeMl;else toolMl+=q.volumeMl;
     const overlap=solid.intersect(master);
     try{assert.ok(overlap.volume()<.02,p.name+' overlaps master');}finally{overlap.delete();}
   }
   for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){
     const hit=solids[i].intersect(solids[j]);try{assert.ok(hit.volume()<.02,r.parts[i].name+' overlaps '+r.parts[j].name);}finally{hit.delete();}
   }
   near(toolMl,r.report.materialMl,.02,'reported print material');
   assert.equal(r.parts.filter(p=>p.role==='reference').length,referenceCount);
   if(referenceCount)near(refMl,r.report.siliconeMl,.02,'reported silicone');
   near(master.volume()/1000,volume,.002,'master volume after transform');
   const entries=assemblyEntries(r.parts,r.report,encode),manifest=JSON.parse(entries.find(x=>x.name==='assembly-manifest.json').data);
   assert.equal(manifest.parts.length,r.parts.length);
   for(const p of manifest.parts)assert.equal(p.file.startsWith('reference-only/'),p.role==='reference-only');
   assert.equal(new Set(entries.map(e=>e.name)).size,entries.length);
 }finally{master.delete();solids.forEach(x=>x.delete());}
}
const cases=[
 {name:'candle-jar',opts:{mode:'vessel',bottom:5},generate:(p,s)=>vesselTooling(w,p,s),refs:2},
 {name:'embossed-lid',opts:{mode:'box',shape:'round',bottom:3},generate:(p,s,v)=>generateBox(p,s,v),refs:0},
 {name:'asymmetric-tray',opts:{mode:'profile',clearance:5,wall:3},generate:(p,s)=>profileBox(w,p,s),refs:1},
 {name:'tapered-ornament',opts:{mode:'morph',clearance:4,wall:3,top:4,morphStep:4},generate:(p,s)=>morphBox(w,p,s),refs:1}
];
for(const f of cases)test('production-style '+f.name+' STL/project/tooling regression',()=>{
 const source=productionFixture(w,f.name),raw=decode(encode(source)),before=raw.slice(),q=inspect(raw);
 assert.equal(q.closed,true);near(q.volumeMl,source.volumeMl,.002,'source mesh volume');
 const s=settings(f.opts),saved=encodeProject({source:f.name+'.stl',unit:'mm',settings:s,original:raw});
 const project=decodeProject(saved.buffer);
 assert.deepEqual(project.original,raw);assert.deepEqual(project.settings,s);
 const r=f.generate(project.original,project.effective,source.volumeMl);
 validate(r,{referenceCount:f.refs,volume:source.volumeMl,sourceName:f.name});
 assert.deepEqual(raw,before);assert.deepEqual(project.original,before);
 assert.ok(r.report.siliconeMl>0);
 console.log('Production fixture:',JSON.stringify({name:f.name,triangles:q.triangles,sizeMm:bounds(raw).size,parts:r.parts.length,siliconeMl:r.report.siliconeMl,toolMl:r.report.materialMl}));
});
test('open candle jar does not claim net silicone and cannot use closed negative assumptions',()=>{
 const f=productionFixture(w,'candle-jar'),open=f.positions.slice(0,-9);
 assert.equal(inspect(open).closed,false);
 const r=vesselTooling(w,open,{mode:'vessel',bottom:5});
 assert.equal(r.report.siliconeMl,null);assert.equal(r.parts.filter(p=>p.role==='reference').length,0);
 assert.ok(r.parts.every(p=>inspect(p.positions).closed));
 assert.throws(()=>generateBox(open,{}));
});
