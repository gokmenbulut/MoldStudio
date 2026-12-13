import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {defaults,generateBox} from '../src/geometry.js';
import {encodeProject,decodeProject} from '../src/project.js';
const master=()=>new Float32Array(new THREE.BoxGeometry(7.5,7.5,7).toNonIndexed().attributes.position.array);
const fixture=()=>({source:'Kavanoz.stl',unit:'cm',settings:{...defaults,scale:1,clearance:8,rz:90},original:master()});
test('project preserves source units, mesh and settings without double scaling',()=>{
 const f=fixture(),p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual(p.original,f.original);assert.equal(p.candidate,null);assert.equal(p.settings.scale,1);assert.equal(p.effective.scale,10);
 assert.deepEqual(generateBox(p.original,{...p.effective,envelope:true}).report.dimensions,[97,97,83]);
});
test('repair candidate and original round trip independently',()=>{
 const f=fixture();f.candidate=f.original.slice(0,-9);
 const p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual(p.original,f.original);assert.deepEqual(p.candidate,f.candidate);
});
test('malformed project inputs are rejected',()=>{
 const f=fixture(),b=encodeProject(f);
 assert.throws(()=>decodeProject(b.buffer.slice(0,-4)));
 const bad=b.slice();bad[0]=0;assert.throws(()=>decodeProject(bad.buffer));
 assert.throws(()=>encodeProject({...f,unit:'unknown'}));
 assert.throws(()=>encodeProject({...f,settings:{...f.settings,scale:-1}}));
 const broken=f.original.slice();broken[0]=NaN;assert.throws(()=>encodeProject({...f,original:broken}));
});

test('independent plane offsets round trip and legacy projects default to zero',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'morph',siliconeCount:4,siliconePlane1Shift:-3,siliconePlane2Shift:5,siliconePlane3Shift:2});
 const p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual([p.settings.siliconePlane1Shift,p.settings.siliconePlane2Shift,p.settings.siliconePlane3Shift],[-3,5,2]);
 for(let i=1;i<=3;i++)delete f.settings['siliconePlane'+i+'Shift'];
 const legacy=decodeProject(encodeProject(f).buffer);
 assert.deepEqual([legacy.settings.siliconePlane1Shift,legacy.settings.siliconePlane2Shift,legacy.settings.siliconePlane3Shift],[0,0,0]);
});

test('custom vertical parting angle round trips and legacy default is compatible',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'morph',siliconeCount:3,siliconeAxis:'angle',siliconeAngle:37.5});
 assert.equal(decodeProject(encodeProject(f).buffer).settings.siliconeAngle,37.5);
 f.settings.siliconeAxis='x';delete f.settings.siliconeAngle;
 const p=decodeProject(encodeProject(f).buffer);
 assert.equal(p.settings.siliconeAxis,'x');assert.equal(p.settings.siliconeAngle,45);
});

test('quick release keeper option persists and defaults off for legacy projects',()=>{
 const f=fixture();f.settings={...f.settings,mode:'morph',morphClips:true,morphClipKeepers:true};
 assert.equal(decodeProject(encodeProject(f).buffer).settings.morphClipKeepers,true);
 delete f.settings.morphClipKeepers;assert.equal(decodeProject(encodeProject(f).buffer).settings.morphClipKeepers,false);
});

test('Morph base gasket parameters persist with compatible defaults for legacy projects',()=>{
 const f=fixture();f.settings={...f.settings,mode:'morph',morphBaseGasket:true,morphGasketWidth:1.2,morphGasketDepth:.7};
 const loaded=decodeProject(encodeProject(f).buffer).settings;
 assert.equal(loaded.morphBaseGasket,true);assert.equal(loaded.morphGasketWidth,1.2);assert.equal(loaded.morphGasketDepth,.7);
 for(const k of ['morphBaseGasket','morphGasketWidth','morphGasketDepth'])delete f.settings[k];
 const legacy=decodeProject(encodeProject(f).buffer).settings;
 assert.equal(legacy.morphBaseGasket,false);assert.equal(legacy.morphGasketWidth,1);assert.equal(legacy.morphGasketDepth,.6);
});

test('Morph seam gasket option round trips and defaults off for old projects',()=>{
 const f=fixture();f.settings={...f.settings,mode:'morph',morphBaseGasket:true,morphSeamGasket:true};
 assert.equal(decodeProject(encodeProject(f).buffer).settings.morphSeamGasket,true);
 delete f.settings.morphSeamGasket;assert.equal(decodeProject(encodeProject(f).buffer).settings.morphSeamGasket,false);
});

test('automatic vent settings persist and old projects keep manual mode',()=>{
 const f=fixture();f.settings={...f.settings,mode:'split',autoVents:true,autoVentCount:3,autoVentRadius:1.2};
 const p=decodeProject(encodeProject(f).buffer).settings;
 assert.equal(p.autoVents,true);assert.equal(p.autoVentCount,3);assert.equal(p.autoVentRadius,1.2);
 for(const k of ['autoVents','autoVentCount','autoVentRadius'])delete f.settings[k];
 assert.equal(decodeProject(encodeProject(f).buffer).settings.autoVents,false);
});

test('print bed settings persist and are opt-in for old projects',()=>{
 const f=fixture();f.settings={...f.settings,printBedEnabled:true,printBedX:180,printBedY:200,printBedZ:250,printBedMargin:3};
 const s=decodeProject(encodeProject(f).buffer).settings;assert.equal(s.printBedEnabled,true);assert.equal(s.printBedX,180);assert.equal(s.printBedMargin,3);
 for(const k of ['printBedEnabled','printBedX','printBedY','printBedZ','printBedMargin'])delete f.settings[k];
 assert.equal(decodeProject(encodeProject(f).buffer).settings.printBedEnabled,false);
});

test('print dowel settings persist and are disabled in legacy projects',()=>{
 const f=fixture();f.settings={...f.settings,printBedEnabled:true,printConnectors:true,printPinRadius:.9,printPinDepth:3,printPinClearance:.25};
 const s=decodeProject(encodeProject(f).buffer).settings;assert.equal(s.printConnectors,true);assert.equal(s.printPinRadius,.9);assert.equal(s.printPinDepth,3);assert.equal(s.printPinClearance,.25);
 for(const k of ['printConnectors','printPinRadius','printPinDepth','printPinClearance'])delete f.settings[k];
 assert.equal(decodeProject(encodeProject(f).buffer).settings.printConnectors,false);
});

test('adaptive filler settings survive project round trip and legacy defaults',()=>{
 const f=fixture();f.settings={...f.settings,mode:'vessel',fillerAdaptive:true,fillerStep:3,bottom:5};
 const r=decodeProject(encodeProject(f).buffer);assert.equal(r.settings.fillerAdaptive,true);assert.equal(r.settings.fillerStep,3);
 delete f.settings.fillerAdaptive;delete f.settings.fillerStep;
 const old=decodeProject(encodeProject(f).buffer);assert.equal(old.settings.fillerAdaptive,false);assert.equal(old.settings.fillerStep,5);
});

test('vessel support settings persist with backward compatible defaults',()=>{
 const f=fixture();f.settings={...f.settings,mode:'vessel',bottom:5,vesselSupports:true,supportRadius:4};
 const r=decodeProject(encodeProject(f).buffer);assert.equal(r.settings.vesselSupports,true);assert.equal(r.settings.supportRadius,4);
 delete f.settings.vesselSupports;delete f.settings.supportRadius;
 const old=decodeProject(encodeProject(f).buffer);assert.equal(old.settings.vesselSupports,false);assert.equal(old.settings.supportRadius,3);
});

test('pour funnel settings persist and legacy projects retain straight channels',()=>{
 const f=fixture();f.settings={...f.settings,mode:'split',pourShape:'funnel',pourOutletRadius:7,pourFunnelDepth:4};
 const r=decodeProject(encodeProject(f).buffer);assert.equal(r.settings.pourShape,'funnel');assert.equal(r.settings.pourOutletRadius,7);assert.equal(r.settings.pourFunnelDepth,4);
 for(const k of ['pourShape','pourOutletRadius','pourFunnelDepth'])delete f.settings[k];
 assert.equal(decodeProject(encodeProject(f).buffer).settings.pourShape,'straight');
});

test('base tab design persists and old projects remain unedited',()=>{
 const f=fixture();f.settings={...f.settings,mode:'profile',baseTabEnabled:true,baseTabSide:'negative',baseTabLength:20,baseTabWidth:22,baseTabHole:6,baseTabY:2};
 const r=decodeProject(encodeProject(f).buffer);for(const k of ['baseTabEnabled','baseTabSide','baseTabLength','baseTabWidth','baseTabHole','baseTabY']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.baseTabEnabled,false);
});

test('multi-cavity settings persist and legacy projects default to single master',()=>{
 const f=fixture();f.settings={...f.settings,mode:'box',multiEnabled:true,multiRows:3,multiColumns:2,multiGap:12};
 const r=decodeProject(encodeProject(f).buffer);
 for(const k of ['multiEnabled','multiRows','multiColumns','multiGap']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.multiEnabled,false);
});

test('reusable box dimensions persist and old projects remain model-sized',()=>{
 const f=fixture();f.settings={...f.settings,mode:'box',reuseBox:true,reuseWidth:100,reuseLength:120,reuseHeight:90};
 const r=decodeProject(encodeProject(f).buffer);
 for(const k of ['reuseBox','reuseWidth','reuseLength','reuseHeight']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.reuseBox,false);
});

test('mother mold settings persist with backward compatible defaults',()=>{
 const f=fixture();f.settings={...f.settings,mode:'mother',motherGap:.75,motherStep:3};
 const r=decodeProject(encodeProject(f).buffer);
 assert.equal(r.settings.mode,'mother');assert.equal(r.settings.motherGap,.75);assert.equal(r.settings.motherStep,3);
 delete f.settings.motherGap;delete f.settings.motherStep;
 const old=decodeProject(encodeProject(f).buffer);assert.equal(old.settings.motherGap,.5);assert.equal(old.settings.motherStep,4);
});

test('mother mold fixture parameters persist and old projects remain unmodified',()=>{
 const f=fixture();f.settings={...f.settings,mode:'mother',motherFixtures:true,fixtureCount:2,fixtureBolt:5,fixtureFit:.3,fixtureEar:8};
 const r=decodeProject(encodeProject(f).buffer);
 for(const k of ['motherFixtures','fixtureCount','fixtureBolt','fixtureFit','fixtureEar']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.motherFixtures,false);
});

test('ceramic settings persist and legacy projects retain defaults',()=>{
 const f=fixture();f.settings={...f.settings,mode:'ceramic',ceramicInlet:7,ceramicInletY:3,ceramicDensity:1.8};
 const r=decodeProject(encodeProject(f).buffer);
 for(const k of ['ceramicInlet','ceramicInletY','ceramicDensity']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.ceramicInlet,5);
});

test('skin mold settings persist and legacy projects retain defaults',()=>{
 const f=fixture();f.settings={...f.settings,mode:'skin',skinThickness:4,skinInlet:1.5};
 const r=decodeProject(encodeProject(f).buffer);
 for(const k of ['skinThickness','skinInlet']){assert.equal(r.settings[k],f.settings[k]);delete f.settings[k];}
 assert.equal(decodeProject(encodeProject(f).buffer).settings.skinThickness,3);
});

test('individual parting angles round trip and default to zero in older projects',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'morph',siliconeCount:4,siliconePlane1Angle:3,siliconePlane2Angle:-2,siliconePlane3Angle:1});
 let p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual([p.settings.siliconePlane1Angle,p.settings.siliconePlane2Angle,p.settings.siliconePlane3Angle],[3,-2,1]);
 for(let i=1;i<=3;i++)delete f.settings['siliconePlane'+i+'Angle'];
 p=decodeProject(encodeProject(f).buffer);
 assert.deepEqual([p.settings.siliconePlane1Angle,p.settings.siliconePlane2Angle,p.settings.siliconePlane3Angle],[0,0,0]);
});

test('Morph base alignment settings round trip and default off for older projects',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'morph',morphBaseAlignment:true,morphAlignRadius:.8,morphAlignDepth:2,morphAlignClearance:.2});
 let p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.morphBaseAlignment,true);assert.equal(p.morphAlignRadius,.8);assert.equal(p.morphAlignDepth,2);assert.equal(p.morphAlignClearance,.2);
 for(const k of ['morphBaseAlignment','morphAlignRadius','morphAlignDepth','morphAlignClearance'])delete f.settings[k];
 p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.morphBaseAlignment,false);assert.equal(p.morphAlignRadius,.6);
});

test('Morph base lock round trip and legacy default',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'morph',morphBaseLock:true,morphLockRadius:2,morphLockFit:.3});
 let p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.morphBaseLock,true);assert.equal(p.morphLockRadius,2);assert.equal(p.morphLockFit,.3);
 for(const k of ['morphBaseLock','morphLockRadius','morphLockFit'])delete f.settings[k];
 p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.morphBaseLock,false);assert.equal(p.morphLockRadius,1.5);
});

test('advanced pour and vent settings persist with backward compatible defaults',()=>{
 const f=fixture();Object.assign(f.settings,{mode:'split',pourShape:'angled',pourOffsetX:3,pourOffsetY:-2,secondPour:true,secondPourX:10,secondPourY:4,secondPourRadius:1.5,autoVentStrategy:'spread',autoVentGrid:49});
 let p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.pourShape,'angled');assert.equal(p.pourOffsetX,3);assert.equal(p.secondPour,true);assert.equal(p.autoVentStrategy,'spread');assert.equal(p.autoVentGrid,49);
 for(const k of ['pourOffsetX','pourOffsetY','secondPour','secondPourX','secondPourY','secondPourRadius','autoVentStrategy','autoVentGrid'])delete f.settings[k];
 f.settings.pourShape='straight';p=decodeProject(encodeProject(f).buffer).settings;assert.equal(p.secondPour,false);assert.equal(p.autoVentGrid,33);assert.equal(p.autoVentStrategy,'height');
});
