import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {morphBox,morphProfiles} from '../src/morph.js';
import {adaptedSample} from '../src/adapted.js';
import {inspect,toSolid,transform,settings,expandMesh} from '../src/geometry.js';
const w=await Module();w.setup();
test('morph loft follows height, open top, closed independent tool parts',()=>{
 const p=adaptedSample(w),r=morphBox(w,p,{mode:'morph',clearance:4,wall:2,top:4,morphStep:3});
 assert.equal(r.parts.length,4);assert.ok(r.report.morph.bands>4);
 assert.ok(r.report.morph.grossSavingsPercent>5,JSON.stringify(r.report.morph));
 assert.ok(r.report.siliconeMl>0);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),m=toSolid(w,r.master);
 try{for(let i=0;i<solids.length;i++)for(const b of [...solids.slice(i+1),m]){
   const o=solids[i].intersect(b);try{assert.ok(o.volume()<.01);}finally{o.delete();}
 }}finally{[...solids,m].forEach(x=>x.delete());}
});
test('dense open master preserves input and reports gross capacity only',()=>{
 const p=adaptedSample(w),dense=new Float32Array(p.length*80-9);
 for(let i=0;i<dense.length;i++)dense[i]=p[i%p.length];
 const before=dense.slice(),r=morphBox(w,dense,{mode:'morph',clearance:4,wall:2,morphStep:4});
 assert.equal(r.parts.length,3);assert.equal(r.report.siliconeMl,null);assert.deepEqual(dense,before);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true);
});
test('height profiles change with master width and honor interval budget',()=>{
 const p=transform(adaptedSample(w),settings({mode:'morph'})),r=morphProfiles(p,3,3,1,2);
 assert.ok(r.bands<=40);
 const width=ring=>Math.max(...ring.map(v=>v[0]))-Math.min(...ring.map(v=>v[0]));
 assert.ok(width(r.inner[0])>width(r.inner.at(-1))+10);
 assert.throws(()=>morphProfiles(p,3,3,.1,2),/spacing/);
});

test('optional morph T-rails and sliding clips are separate closed tools with clear assembly and insertion path',()=>{
 const r=morphBox(w,adaptedSample(w),{mode:'morph',clearance:4,wall:2,top:4,morphStep:3,morphClips:true,morphClipSpacing:24});
 const clips=r.parts.filter(p=>p.name.startsWith('morph-clip-'));
 assert.ok(clips.length>=2);assert.equal(r.report.morph.clips.length,clips.length);
 assert.equal(r.report.morph.clipGeometry.clearance,.3);
 assert.ok(r.report.morph.clips.every(c=>c.insertionAxis==='-Z'));
 const solids=r.parts.map(p=>toSolid(w,p.positions));
 try{
   for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
   for(let i=0;i<solids.length;i++)for(const b of solids.slice(i+1)){
     const o=solids[i].intersect(b);try{assert.ok(o.volume()<.002,r.parts[i].name);}finally{o.delete();}
   }
   for(const p of clips){
     const i=r.parts.indexOf(p);
     for(const z of [1,3,7,9]){
       const moved=solids[i].translate([0,0,z]);
       try{for(const wall of solids.slice(0,2)){const o=moved.intersect(wall);try{assert.ok(o.volume()<.002,p.name);}finally{o.delete();}}}finally{moved.delete();}
     }
   }
 }finally{solids.forEach(x=>x.delete());}
});
test('morph clips reject invalid clearance and very short bodies',()=>{
 assert.throws(()=>morphBox(w,adaptedSample(w),{mode:'morph',morphClipFit:0}),/clip settings/);
 assert.throws(()=>morphBox(w,adaptedSample(w),{mode:'morph',scale:.1,top:1,morphClips:true}),/12 mm/);
});

function concaveFixture(){
 const a=w.Manifold.cube([80,20,36],true),b=w.Manifold.cube([20,70,36],true),c=a.add(b);
 try{return expandMesh(c.getMesh());}finally{[c,b,a].forEach(x=>x.delete());}
}

test('detailed morph preserves concave cross outline and reduces capacity against convex loft',()=>{
 const p=concaveFixture(),opts={mode:'morph',clearance:4,wall:2,top:4,morphStep:5,morphGrid:1};
 const smooth=morphBox(w,p,opts),r=morphBox(w,p,{...opts,morphDetail:'concave'});
 assert.equal(r.report.morph.algorithm,'concave-slabs');
 const comparison={smoothMl:smooth.report.morph.grossCavityMl,detailedMl:r.report.morph.grossCavityMl};
 console.log('Concave cross cavity comparison:',JSON.stringify(comparison));
 assert.ok(comparison.detailedMl<comparison.smoothMl*.9,JSON.stringify(comparison));
 // Test a point in the missing corner of the cross. The convex hull fills
 // this recess, whereas the detailed envelope must preserve it.
 const smoothRef=toSolid(w,smooth.parts.find(p=>p.role==='reference').positions),detailRef=toSolid(w,r.parts.find(p=>p.role==='reference').positions);
 const c=w.Manifold.cube([1,1,1]),probe=c.translate([23,19,10]);
 try{
   const a=smoothRef.intersect(probe),b=detailRef.intersect(probe);
   try{assert.ok(a.volume()>.99,'Convex reference fills probe');assert.ok(b.volume()<.001,'Detailed reference preserves recess');}finally{a.delete();b.delete();}
 }finally{[probe,c,detailRef,smoothRef].forEach(x=>x.delete());}
 assert.equal(r.parts.length,4);assert.ok(r.report.siliconeMl>0);
 const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
 try{
   for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
   for(let i=0;i<solids.length;i++)for(const b of [...solids.slice(i+1),master]){
     const o=solids[i].intersect(b);try{assert.ok(o.volume()<.002,r.parts[i].name);}finally{o.delete();}
   }
 }finally{[...solids,master].forEach(x=>x.delete());}
});
test('detailed morph handles open source and optional sliding clips',()=>{
 const p=concaveFixture().slice(0,-9),before=p.slice();
 const r=morphBox(w,p,{mode:'morph',morphDetail:'concave',clearance:4,wall:2,top:4,morphStep:5,morphClips:true});
 assert.equal(r.report.siliconeMl,null);assert.ok(r.report.morph.clips.length>=2);
 assert.deepEqual(p,before);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
});
test('detailed morph supports changing heights and validates grid',()=>{
 const p=adaptedSample(w),r=morphBox(w,p,{mode:'morph',morphDetail:'concave',clearance:4,wall:2,top:4,morphStep:5});
 assert.equal(r.parts.length,4);assert.ok(r.report.morph.grossSavingsPercent>0);
 assert.throws(()=>morphBox(w,p,{mode:'morph',morphGrid:0}),/detailed morph settings/);
});

test('fractional-height detailed morph joins adjacent slabs without exceeding overlap budget',()=>{
 const p=adaptedSample(w),r=morphBox(w,p,{mode:'morph',morphDetail:'concave',scale:.83,clearance:4,wall:2,top:4.7,morphStep:4});
 assert.ok(r.report.morph.bandOverlapMm>=0);
 assert.ok(r.report.morph.bandOverlapMm<=.01);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
});

test('rounded morph contains the stepped reference, preserves concavity and exports closed tools',()=>{
 const p=concaveFixture(),opts={mode:'morph',clearance:4,wall:3,top:4,morphStep:5,morphGrid:1};
 const r=morphBox(w,p,{...opts,morphDetail:'rounded'});
 assert.equal(r.report.morph.algorithm,'rounded-field');
 assert.ok(r.report.morph.roundedMissingMm3<=.002);
 assert.ok(r.report.morph.roundedPaddingMm===1.5);
 assert.ok(r.report.morph.roundedCacheHits>0);
 assert.ok(r.report.morph.roundedCacheEntries<=500000);
 assert.equal(r.parts.length,4);assert.ok(r.report.siliconeMl>0);
 const ref=toSolid(w,r.parts.find(p=>p.role==='reference').positions),c=w.Manifold.cube([1,1,1]),probe=c.translate([25,22,10]);
 try{const o=ref.intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}}finally{[ref,c,probe].forEach(x=>x.delete());}
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
});
test('rounded morph open source has no net silicone estimate and validates grid',()=>{
 const p=adaptedSample(w).slice(0,-9),r=morphBox(w,p,{mode:'morph',morphDetail:'rounded',clearance:4,wall:3,top:4,morphGrid:1});
 assert.equal(r.parts.length,3);assert.equal(r.report.siliconeMl,null);
 assert.throws(()=>morphBox(w,p,{mode:'morph',morphDetail:'rounded',wall:2,morphGrid:2}),/half the printed wall/);
});

test('multipart silicone regions conserve volume and temporary dams lie in next region only',()=>{
 const p=adaptedSample(w),opts={mode:'morph',clearance:4,wall:3,top:4};
 for(const n of [2,3,4]){
   const r=morphBox(w,p,{...opts,siliconeCount:n,siliconeAxis:'y',siliconeShift:2,siliconePlane1Shift:-1,siliconePlane2Shift:1,siliconePlane3Shift:2});
   const refs=r.parts.filter(p=>p.role==='reference'),dams=r.parts.filter(p=>p.purpose==='temporary-divider');
   assert.equal(refs.length,n);assert.ok(dams.length>=n-1);
   const report=r.report.morph.parting;
   assert.equal(report.stages.length,n);
   assert.deepEqual(report.individualShiftPercent,[-1,1,2].slice(0,n-1));
   assert.equal(report.sharedShiftPercent,2);
   assert.ok(Math.abs(report.regionVolumesMl.reduce((a,b)=>a+b,0)-r.report.siliconeMl)<1e-5);
   const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
   try{
     for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
     for(const d of dams){
       const i=r.parts.indexOf(d),next=r.parts.indexOf(refs[d.stage]);
       const overlap=solids[i].intersect(solids[next]);try{assert.ok(Math.abs(overlap.volume()-solids[i].volume())<.002);}finally{overlap.delete();}
       for(const j of [0,1,2,...refs.slice(0,d.stage).map(p=>r.parts.indexOf(p))]){
         const o=solids[i].intersect(solids[j]);try{assert.ok(o.volume()<.002);}finally{o.delete();}
       }
       const o=solids[i].intersect(master);try{assert.ok(o.volume()<.002);}finally{o.delete();}
     }
   }finally{[...solids,master].forEach(x=>x.delete());}
 }
});
test('multipart silicone rejects open master and invalid parting settings',()=>{
 const p=adaptedSample(w);
 assert.throws(()=>morphBox(w,p.slice(0,-9),{mode:'morph',siliconeCount:2}),/closed/);
 assert.throws(()=>morphBox(w,p,{mode:'morph',siliconeCount:5}),/parting settings/);
});

test('tapered silicone keys transfer volume and carve matching staged divider recesses',()=>{
 const p=adaptedSample(w);
 for(const axis of ['x','y','angle']){
   const r=morphBox(w,p,{mode:'morph',clearance:9,wall:3,top:8,siliconeCount:3,siliconeAxis:axis,siliconeAngle:35,siliconeKeys:true,siliconeKeyCount:2});
   const info=r.report.morph.parting,refs=r.parts.filter(p=>p.role==='reference'),dams=r.parts.filter(p=>p.purpose==='temporary-divider');
   assert.equal(info.registrationKeys.length,4);assert.equal(refs.length,3);
   assert.ok(Math.abs(info.regionVolumesMl.reduce((a,b)=>a+b,0)-r.report.siliconeMl)<1e-5);
   const solids=r.parts.map(p=>toSolid(w,p.positions)),master=toSolid(w,r.master);
   try{
     for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
     for(const k of info.registrationKeys){
       assert.ok(k.transferredMm3>0);
       const center=k.centerMm.map((v,i)=>v+k.releaseNormal[i]*k.depthMm*.5);
       assert.ok(Math.abs(k.centerMm.reduce((sum,v,i)=>sum+v*info.normal[i],0)-info.cutsMm[k.interface-1])<1e-7);
       const c=w.Manifold.sphere(.15,12),probe=c.translate(center);
       try{
         const male=solids[r.parts.indexOf(refs[k.maleRegion-1])],female=solids[r.parts.indexOf(refs[k.femaleRegion-1])];
         const a=male.intersect(probe),b=female.intersect(probe);
         try{assert.ok(a.volume()>probe.volume()*.99);assert.ok(b.volume()<.001);}finally{a.delete();b.delete();}
         for(const d of dams.filter(d=>d.stage===k.interface)){
           const o=solids[r.parts.indexOf(d)].intersect(probe);try{assert.ok(o.volume()<.001);}finally{o.delete();}
         }
       }finally{probe.delete();c.delete();}
     }
     for(const d of dams){
       const i=r.parts.indexOf(d),next=r.parts.indexOf(refs[d.stage]),o=solids[i].intersect(solids[next]);
       try{assert.ok(Math.abs(o.volume()-solids[i].volume())<.002);}finally{o.delete();}
       for(const j of [0,1,2,...refs.slice(0,d.stage).map(p=>r.parts.indexOf(p))]){
         const x=solids[i].intersect(solids[j]);try{assert.ok(x.volume()<.002);}finally{x.delete();}
       }
     }
     for(let i=0;i<refs.length;i++)for(let j=i+1;j<refs.length;j++){
       const o=solids[r.parts.indexOf(refs[i])].intersect(solids[r.parts.indexOf(refs[j])]);
       try{assert.ok(o.volume()<.002);}finally{o.delete();}
     }
   }finally{[...solids,master].forEach(x=>x.delete());}
 }
});
test('registration keys reject insufficient divider backing and invalid sizes',()=>{
 const p=adaptedSample(w);
 assert.throws(()=>morphBox(w,p,{mode:'morph',siliconeCount:2,siliconeKeys:true,siliconeKeyDepth:1.5,dividerThickness:1.5}),/backing/);
 assert.throws(()=>settings({siliconeKeyRadius:0}),/registration key settings/);
});

test('Morph external base bolts preserve cavity and match unobstructed bores',()=>{
 const p=adaptedSample(w),opts={mode:'morph',clearance:4,wall:3,top:4,morphStep:5,morphBaseBolts:true};
 for(const morphDetail of ['convex','concave']){
   const plain=morphBox(w,p,{...opts,morphDetail,morphBaseBolts:false}),r=morphBox(w,p,{...opts,morphDetail,morphClips:true});
   const mounts=r.report.morph.baseMounts;
   assert.equal(mounts.length,4);assert.equal(r.report.morph.clips.length,2*Math.max(1,Math.min(6,Math.floor((53+opts.top)/28))));
   assert.ok(Math.abs(r.report.siliconeMl-plain.report.siliconeMl)<1e-6);
   assert.equal(mounts[0].holeDiameter,4.5);assert.equal(mounts[0].gripLength,9);
   const solids=r.parts.map(p=>toSolid(w,p.positions));
   try{
     for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
     for(const a of mounts){
       const c=w.Manifold.cylinder(a.gripLength+2,a.holeDiameter/2-.05,a.holeDiameter/2-.05,48),probe=c.translate([a.x,a.y,-4]);
       const ac=w.Manifold.cylinder(100,a.accessDiameter/2-.05,a.accessDiameter/2-.05,48),access=ac.translate([a.x,a.y,a.earHeight+.02]);
       try{for(const solid of solids){
         const o=solid.intersect(probe),v=solid.intersect(access);
         try{assert.ok(o.volume()<.002);assert.ok(v.volume()<.002);}finally{o.delete();v.delete();}
       }}finally{[c,probe,ac,access].forEach(x=>x.delete());}
     }
     for(let i=0;i<solids.length;i++)for(const b of solids.slice(i+1)){const o=solids[i].intersect(b);try{assert.ok(o.volume()<.002);}finally{o.delete();}}
   }finally{solids.forEach(x=>x.delete());}
 }
});
test('Morph base mounts reject invalid dimensions and insufficient width',()=>{
 assert.throws(()=>settings({morphBoltDiameter:9}),/mounting settings/);
 const p=adaptedSample(w);
 assert.throws(()=>morphBox(w,p,{mode:'morph',scale:.1,clearance:1,wall:1,top:1,morphBaseBolts:true}),/taller|narrow|place all four/);
});

test('removable keeper pins block clip lift and have clear horizontal removal',()=>{
 const rawSolid=w.Manifold.cube([50,40,65],true);let p;try{p=expandMesh(rawSolid.getMesh());}finally{rawSolid.delete();}
 const opts={mode:'morph',clearance:4,wall:3,top:4,morphClips:true,morphClipSpacing:40};
 const plain=morphBox(w,p,opts),r=morphBox(w,p,{...opts,morphClipKeepers:true});
 const clips=r.parts.filter(p=>p.name.startsWith('morph-clip-')),pins=r.parts.filter(p=>p.purpose==='clip-keeper');
 assert.equal(pins.length,clips.length);assert.equal(r.report.morph.keeperCount,pins.length);assert.ok(pins.length>=2);
 assert.equal(r.report.morph.keeperGeometry.removeBeforeClip,true);assert.ok(Math.abs(plain.report.siliconeMl-r.report.siliconeMl)<1e-8);
 const solids=r.parts.map(p=>toSolid(w,p.positions));
 try{
   for(const p of r.parts)assert.equal(inspect(p.positions).closed,true,p.name);
   for(const pin of pins){
     const i=r.parts.indexOf(pin),j=r.parts.findIndex(p=>p.name===pin.name.replace('morph-keeper-','morph-clip-'));
     const lifted=solids[j].translate([0,0,3]);try{const overlap=lifted.intersect(solids[i]);try{assert.ok(overlap.volume()>.01);}finally{overlap.delete();}}finally{lifted.delete();}
     for(const dx of [0,2,6,12,24]){const moved=solids[i].translate([dx,0,0]);try{for(let k=0;k<solids.length;k++)if(k!==i){const overlap=moved.intersect(solids[k]);try{assert.ok(overlap.volume()<.002,pin.name);}finally{overlap.delete();}}}finally{moved.delete();}}
   }
 }finally{solids.forEach(x=>x.delete());}
 assert.throws(()=>morphBox(w,p,{...opts,scale:.1,top:1,morphClipKeepers:true}),/16 mm/);
});

test('Morph base gasket is a closed continuous groove without changing silicone capacity',()=>{
 const rawSolid=w.Manifold.cube([50,40,65],true);let p;try{p=expandMesh(rawSolid.getMesh());}finally{rawSolid.delete();}
 const opts={mode:'morph',clearance:4,wall:3,top:4,floor:3};
 for(const morphDetail of ['convex','concave']){
   const plain=morphBox(w,p,{...opts,morphDetail}),r=morphBox(w,p,{...opts,morphDetail,morphBaseGasket:true});
   const g=r.report.morph.baseGasket;
   assert.equal(g.continuous,true);assert.equal(g.externalSealRequired,true);
   assert.equal(g.widthMm,1);assert.equal(g.depthMm,.6);assert.ok(g.grooveVolumeMl>0);
   assert.ok(Math.abs(plain.report.siliconeMl-r.report.siliconeMl)<1e-8);
   assert.deepEqual(plain.parts[0].positions,r.parts[0].positions);assert.deepEqual(plain.parts[1].positions,r.parts[1].positions);
   assert.ok(Math.abs(plain.parts[2].volumeMl-r.parts[2].volumeMl-g.grooveVolumeMl)<1e-6);
   for(const part of r.parts)assert.equal(inspect(part.positions).closed,true,part.name);
 }
 assert.throws(()=>morphBox(w,p,{...opts,morphBaseGasket:true,floor:1,morphGasketDepth:.6}),/remaining base thickness/);
 assert.throws(()=>morphBox(w,p,{...opts,morphBaseGasket:true,wall:1,morphGasketWidth:2}),/wall footprint/);
 assert.throws(()=>settings({morphGasketWidth:.1}),/gasket settings/);
});

test('Morph seam gasket channels meet base groove and preserve cavity',()=>{
 const rawSolid=w.Manifold.cube([50,40,65],true);let p;try{p=expandMesh(rawSolid.getMesh());}finally{rawSolid.delete();}
 const opts={mode:'morph',clearance:4,wall:3,top:4,floor:3,morphBaseGasket:true};
 const plain=morphBox(w,p,opts),r=morphBox(w,p,{...opts,morphSeamGasket:true});
 const g=r.report.morph.seamGasket;
 assert.equal(g.count,2);assert.equal(g.physicalSealVerified,false);assert.equal(g.externalSealRequired,true);
 assert.equal(g.junctions.length,2);assert.ok(g.junctions.every(j=>j.overlapPercent>=50&&j.baseOverlapMm2>=.05));
 assert.ok(g.grooveVolumeMl>0);assert.ok(Math.abs(plain.report.siliconeMl-r.report.siliconeMl)<1e-8);
 assert.deepEqual(plain.parts[1].positions,r.parts[1].positions);assert.deepEqual(plain.parts[2].positions,r.parts[2].positions);
 assert.ok(Math.abs(plain.parts[0].volumeMl-r.parts[0].volumeMl-g.grooveVolumeMl)<1e-6);
 for(const part of r.parts)assert.equal(inspect(part.positions).closed,true,part.name);
 assert.throws(()=>morphBox(w,p,{...opts,morphBaseGasket:false,morphSeamGasket:true}),/requires the continuous base gasket/);
 assert.throws(()=>settings({morphSeamGasket:1}),/gasket settings/);
});

test('nonparallel vertical Morph stages preserve silicone volume and avoid overlap',()=>{
 const p=adaptedSample(w);
 const r=morphBox(w,p,{mode:'morph',clearance:9,wall:3,top:8,siliconeCount:3,siliconePlane1Angle:2,siliconePlane2Angle:-2});
 const info=r.report.morph.parting,refs=r.parts.filter(p=>p.role==='reference');
 assert.equal(info.independentAngles,true);assert.deepEqual(info.planes.map(p=>p.angleDeg),[2,-2]);assert.equal(refs.length,3);
 assert.ok(Math.abs(info.regionVolumesMl.reduce((a,b)=>a+b,0)-r.report.siliconeMl)<1e-5);
 const solids=r.parts.map(p=>toSolid(w,p.positions));
 try{
   for(let i=0;i<r.parts.length;i++){
     assert.equal(inspect(r.parts[i].positions).closed,true);
     for(let j=i+1;j<r.parts.length;j++){
       if((r.parts[i].purpose==='temporary-divider'&&r.parts[j].role==='reference')||(r.parts[j].purpose==='temporary-divider'&&r.parts[i].role==='reference'))continue;
       const hit=solids[i].intersect(solids[j]);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}
     }
   }
 }finally{solids.forEach(x=>x.delete());}
});

test('Morph removable base alignment uses four loose pins and preserves silicone cavity',()=>{
 const cube=w.Manifold.cube([60,50,40]);let raw;try{raw=expandMesh(cube.getMesh());}finally{cube.delete();}
 const s={mode:'morph',clearance:6,wall:5,floor:4,top:5,morphStep:5};
 const before=morphBox(w,raw,s),r=morphBox(w,raw,{...s,morphBaseAlignment:true}),a=r.report.morph.baseAlignment;
 assert.equal(a.count,4);assert.equal(r.parts.filter(p=>p.purpose==='base-alignment-dowel').length,4);
 assert.ok(Math.abs(r.report.siliconeMl-before.report.siliconeMl)<1e-7);
 assert.ok(a.serializedDifferenceMm3<.1);assert.ok(a.clearanceVolumeMm3>0);
 const parts=r.parts.map(p=>toSolid(w,p.positions));
 try{
   for(let i=0;i<parts.length;i++){
     assert.equal(inspect(r.parts[i].positions).closed,true);
     for(let j=i+1;j<parts.length;j++){const hit=parts[i].intersect(parts[j]);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}
   }
 }finally{parts.forEach(p=>p.delete());}
 assert.throws(()=>morphBox(w,raw,{...s,floor:1,morphBaseAlignment:true}),/backing/);
});

test('Morph horizontal base locks block nominal lift, preserve fill capacity and export separate pins',()=>{
 const cube=w.Manifold.cube([60,50,40]);let raw;try{raw=expandMesh(cube.getMesh());}finally{cube.delete();}
 const s={mode:'morph',clearance:6,wall:5,floor:4,top:5,morphStep:5};
 const before=morphBox(w,raw,s),r=morphBox(w,raw,{...s,morphBaseLock:true}),q=r.report.morph.baseLock;
 assert.equal(q.count,2);assert.equal(q.nominalLiftBlocked,true);assert.equal(q.preloadVerified,false);
 assert.ok(Math.abs(r.report.siliconeMl-before.report.siliconeMl)<1e-8);
 const solids=r.parts.map(p=>toSolid(w,p.positions));
 try{
   for(let i=0;i<solids.length;i++){
     assert.ok(inspect(r.parts[i].positions).closed);
     for(let j=i+1;j<solids.length;j++){const hit=solids[i].intersect(solids[j]);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}
   }
   for(const pin of q.pins){
     const i=r.parts.findIndex(p=>p.name===pin.name),side=pin.shell==='left'?0:1;
     assert.equal(r.parts[i].purpose,'base-lock-pin');
     const moved=solids[side].translate([0,0,pin.liftProbeMm]),hit=moved.intersect(solids[i]);
     try{assert.ok(hit.volume()>.01);}finally{hit.delete();moved.delete();}
     const removed=solids[i].translate([0,pin.travelMm,0]);
     try{for(const a of solids){const o=removed.intersect(a);try{assert.ok(o.volume()<.002);}finally{o.delete();}}}finally{removed.delete();}
   }
 }finally{solids.forEach(x=>x.delete());}
 assert.throws(()=>settings({...s,morphLockRadius:0}),/base lock settings/);
});

test('Morph lock preserves blind alignment sockets in combined base hardware',()=>{
 const cube=w.Manifold.cube([80,70,45]);let raw;try{raw=expandMesh(cube.getMesh());}finally{cube.delete();}
 const s={mode:'morph',clearance:6,wall:6,floor:4,top:5,morphStep:5,morphBaseAlignment:true};
 const before=morphBox(w,raw,s),r=morphBox(w,raw,{...s,morphBaseLock:true});
 assert.equal(r.report.morph.baseAlignment.count,4);
 assert.equal(r.report.morph.baseLock.count,2);
 assert.ok(r.report.morph.baseAlignment.serializedDifferenceMm3<.1);
 assert.ok(r.report.morph.baseLock.serializedDifferenceMm3<.1);
 assert.ok(Math.abs(r.report.siliconeMl-before.report.siliconeMl)<1e-8);
});
