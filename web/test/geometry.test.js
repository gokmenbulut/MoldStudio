import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import Module from 'manifold-3d';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {inspect,transform,settings,toSolid,generateBox,negative,expandMesh} from '../src/geometry.js';
const w=await Module();w.setup();
const box=(x=20,y=30,z=40)=>{const g=new THREE.BoxGeometry(x,y,z).toNonIndexed();return new Float32Array(g.attributes.position.array);};
test('solid STL dimensions and volume',()=>{const q=inspect(box());assert.deepEqual(q.dimensions,[20,30,40]);assert.equal(q.closed,true);assert.equal(q.volumeMl,24);});
test('rectangular mold is watertight and exact volume',()=>{const s=settings({bottom:10});const r=generateBox(box(),s,24);assert.deepEqual(r.report.dimensions,[46,56,63]);assert.equal(r.report.siliconeMl,96);assert.equal(inspect(r.parts[0].positions).closed,true);});
test('round and adapted outline generate closed box',()=>{for(const shape of ['round','hull']){const r=generateBox(box(),{shape,rz:45},24);assert.equal(inspect(r.parts[0].positions).closed,true);assert.ok(r.report.siliconeMl>0);}});
test('open STL remains displayable but cannot claim volume',()=>{const p=box().slice(0,-9);assert.equal(inspect(p).closed,false);assert.throws(()=>generateBox(p,{}));const r=generateBox(p,{envelope:true});assert.equal(r.report.siliconeMl,null);assert.equal(inspect(r.parts[0].positions).closed,true);});
test('rotation and scale are applied to all faces',()=>{const p=transform(box(),settings({rx:90,scale:2}));assert.deepEqual(inspect(p).dimensions,[40,80,60]);});
test('Manifold ingestion and open negative',()=>{const p=box(),m=toSolid(w,p);assert.ok(Math.abs(m.volume()-24000)<0.01);m.delete();const r=negative(w,p,{mode:'open'});assert.equal(r.parts.length,1);assert.equal(inspect(r.parts[0].positions).closed,true);assert.ok(Math.abs(r.report.materialMl-(40*50*43-24000)/1000)<.01);});
test('split negative creates two closed parts with pins and gate',()=>{const r=negative(w,box(),{mode:'split'});assert.equal(r.parts.length,2);for(const p of r.parts)assert.equal(inspect(p.positions).closed,true);assert.throws(()=>negative(w,box(),{mode:'split',pourX:18}));});
test('binary STL export and reimport preserves shape',()=>{const p=generateBox(box(),{},24).parts[0].positions,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();const d=new STLExporter().parse(new THREE.Mesh(g),{binary:true});const g2=new STLLoader().parse(d.buffer);assert.equal(inspect(g2.attributes.position.array).closed,true);assert.deepEqual(inspect(g2.attributes.position.array).dimensions,inspect(p).dimensions);});
test('dense model inspection does not discard triangles',()=>{const g=new THREE.IcosahedronGeometry(20,40),p=g.attributes.position.array;assert.equal(inspect(p).triangles,p.length/9);assert.ok(p.length/9>10000);});

test('hollow jar with circular interior exports outer mold and separate core',()=>{
  const owned=[];const own=o=>(owned.push(o),o);
  try{
    const M=w.Manifold,outer=own(M.cube([60,60,70],true)),hole=own(own(M.cylinder(70,23,23,96)).translate([0,0,-29]));
    const jar=own(outer.subtract(hole)),p=expandMesh(jar.getMesh());
    const r=negative(w,p,{mode:'open',floor:8,clearance:10});
    assert.equal(r.parts.length,2);
    assert.deepEqual(r.parts.map(x=>x.name),['outer-negative','inner-component-1']);
    for(const part of r.parts)assert.equal(inspect(part.positions).closed,true);
    assert.match(r.report.warning,/centering\/support/);
    assert.ok(Math.abs(r.report.castingMl-jar.volume()/1000)<.01);
  }finally{for(const x of owned.reverse())x.delete();}
});

test('optional vent removes material and retains closed halves',()=>{
 const base=negative(w,box(),{mode:'split'}),r=negative(w,box(),{mode:'split',ventRadius:1,ventX:7});
 assert.equal(r.report.channels.length,2);
 assert.ok(r.report.materialMl<base.report.materialMl);
 for(const part of r.parts)assert.equal(inspect(part.positions).closed,true);
});
test('invalid vents fail closed',()=>{
 for(const s of [{ventRadius:1,ventX:1},{ventRadius:1,ventX:19},{ventRadius:1,ventX:12},{ventRadius:-1}])
   assert.throws(()=>negative(w,box(),{mode:'split',...s}));
});

test('automatic vents cut separate valid gates and retain closed negative halves',()=>{
 const p=box(),plain=negative(w,p,{mode:'split'}),r=negative(w,p,{mode:'split',autoVents:true,autoVentCount:2});
 const info=r.report.autoVents,channels=r.report.channels;
 assert.equal(info.placed,2);assert.equal(info.flowVerified,false);assert.equal(channels.length,3);
 assert.ok(r.report.materialMl<plain.report.materialMl);assert.equal(r.report.castingMl,plain.report.castingMl);
 for(const c of channels.slice(1)){assert.equal(c.automatic,true);assert.ok(c.contactVolumeMm3>0);assert.ok(c.outletZMm>c.startZMm);}
 for(let i=0;i<channels.length;i++)for(let j=i+1;j<channels.length;j++)assert.ok(Math.hypot(channels[i].x-channels[j].x,channels[i].y-channels[j].y)>channels[i].radius+channels[j].radius);
 for(const p of r.parts)assert.equal(inspect(p.positions).closed,true);
 assert.throws(()=>negative(w,p,{mode:'split',autoVents:true,top:0}),/top cover/);
 assert.throws(()=>settings({autoVentCount:5}),/automatic vent settings/);
});

test('packed topology counters preserve defects and signed volume',()=>{
 const p=box(),q=inspect(p);assert.equal(q.closed,true);assert.equal(q.volumeMl,24);
 const open=inspect(p.slice(0,-9));assert.equal(open.boundary,3);assert.equal(open.closed,false);
 const flipped=p.slice();for(let i=0;i<3;i++){const t=flipped[i+3];flipped[i+3]=flipped[i+6];flipped[i+6]=t;}
 assert.equal(inspect(flipped).winding,3);assert.equal(inspect(flipped).closed,false);
 const duplicate=new Float32Array([...p,...p.slice(0,9)]);assert.equal(inspect(duplicate).nonmanifold,3);
 const degenerate=new Float32Array([...p,0,0,0,0,0,0,0,0,0]);assert.equal(inspect(degenerate).degenerate,1);
});

test('tapered pour funnel enlarges the outlet while retaining a straight throat and closed mold',()=>{
 const p=box(),plain=negative(w,p,{mode:'split'}),r=negative(w,p,{mode:'split',pourShape:'funnel',pourOutletRadius:6,pourFunnelDepth:5});
 const pour=r.report.channels[0];assert.equal(pour.shape,'funnel');assert.equal(pour.radius,3);assert.equal(pour.outletRadiusMm,6);assert.equal(pour.funnelDepthMm,5);
 assert.equal(r.report.castingMl,plain.report.castingMl);assert.deepEqual(r.report.dimensions,plain.report.dimensions);
 assert.ok(r.report.materialMl<plain.report.materialMl);
 for(const part of r.parts)assert.equal(inspect(part.positions).closed,true);
 const upper=toSolid(w,r.parts[1].positions);
 try{
   const a=w.Manifold.cylinder(.1,5.5,5.5,48),probe=a.translate([0,0,49.8]);
   try{const hit=upper.intersect(probe);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}finally{a.delete();probe.delete();}
 }finally{upper.delete();}
 const auto=negative(w,p,{mode:'split',pourShape:'funnel',autoVents:true,autoVentCount:2});
 assert.ok(auto.report.autoVents.placed>0);
 assert.ok(auto.report.channels.slice(1).every(c=>Math.hypot(c.x,c.y)>6+c.radius+.5));
 for(const extra of [{pourOutletRadius:3},{pourFunnelDepth:10},{pourOutletRadius:18},{ventRadius:1,ventX:6}])
   assert.throws(()=>negative(w,p,{mode:'split',pourShape:'funnel',...extra}));
 assert.throws(()=>settings({pourShape:'other'}),/funnel settings/);
});

test('angled and second pour inlets connect separately, with bounded outlet offsets',()=>{
 const raw=box(40,40,40),s={mode:'split',pourShape:'angled',pourX:-8,pourOffsetX:3,pourOffsetY:2,secondPour:true,secondPourX:10,secondPourRadius:2};
 const r=negative(w,raw,s),q=r.report.channels;
 assert.equal(q.length,2);assert.equal(q[0].shape,'angled');assert.equal(q[0].outletXmm,-5);assert.equal(q[0].outletYmm,2);assert.equal(q[1].shape,'straight');
 assert.ok(q.every(c=>c.contactVolumeMm3>0));assert.equal(r.report.castingMl,64);
 const upper=toSolid(w,r.parts[1].positions);
 try{
   for(const c of q){const a=w.Manifold.sphere(.4,12),p=a.translate([c.outletXmm,c.outletYmm,c.outletZMm-.5]);try{const hit=upper.intersect(p);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}}finally{p.delete();a.delete();}}
 }finally{upper.delete();}
 assert.throws(()=>negative(w,raw,{...s,pourOffsetX:20}),/75%/);
 assert.throws(()=>negative(w,raw,{...s,secondPourX:-5}),/overlap/);
 assert.throws(()=>settings({...s,secondPourRadius:0}),/additional pour/);
});
test('spread vent planning reports sample coverage without claiming fluid flow',()=>{
 const r=negative(w,box(50,50,40),{mode:'split',autoVents:true,autoVentStrategy:'spread',autoVentGrid:49,autoVentCount:3});
 const a=r.report.autoVents;assert.equal(a.strategy,'spread');assert.equal(a.resolution,49);
 assert.equal(a.placed,3);assert.ok(a.peakSamples>0&&a.nearChannelPeakSamples>0&&a.nearChannelPeakSamples<=a.peakSamples);assert.equal(a.flowVerified,false);
});
