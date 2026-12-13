import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {productionFixture} from './production-fixtures.js';
import {trayBox} from '../src/tray.js';
import {inspect,settings,toSolid,expandMesh} from '../src/geometry.js';
import {encodeProject,decodeProject} from '../src/project.js';
const w=await Module();w.setup();
const opts={mode:'tray',clearance:4,wall:3,floor:3,top:4,profileResolution:1};
test('asymmetric tray master creates one integral tool and one separate reference',()=>{
 const p=productionFixture(w,'asymmetric-tray'),before=p.positions.slice(),r=trayBox(w,p.positions,opts);
 assert.deepEqual(p.positions,before);assert.equal(r.parts.length,2);
 assert.equal(r.parts[0].name,'tray-box');assert.equal(r.parts[0].role,'tool');
 assert.equal(r.parts[1].role,'reference');assert.equal(r.report.tray.integralBase,true);
 assert.equal(r.report.tray.physicalFitVerified,false);assert.ok(r.report.tray.seatingPercent>=25);
 assert.ok(r.report.tray.grossSavingsPercent>0);
 assert.ok(Math.abs(r.report.tray.grossCavityMl-r.report.castingMl-r.report.siliconeMl)<.002);
 for(const part of r.parts)assert.equal(inspect(part.positions).closed,true);
 const tool=toSolid(w,r.parts[0].positions),reference=toSolid(w,r.parts[1].positions),master=toSolid(w,r.master);
 try{
   assert.equal(tool.boundingBox().min[2],-3);
   for(const [a,b] of [[tool,reference],[tool,master],[reference,master]]){
     const hit=a.intersect(b);try{assert.ok(hit.volume()<.002);}finally{hit.delete();}
   }
 }finally{tool.delete();reference.delete();master.delete();}
 const s=settings(opts),project=decodeProject(encodeProject({source:'tray.stl',unit:'mm',settings:s,original:p.positions}).buffer);
 assert.equal(project.settings.mode,'tray');assert.deepEqual(project.original,p.positions);
});
test('tray refuses open masters, tilted seating and raised bottom gap',()=>{
 const p=productionFixture(w,'asymmetric-tray').positions;
 assert.throws(()=>trayBox(w,p.slice(0,-9),opts),/closed master/);
 assert.throws(()=>trayBox(w,p,{...opts,bottom:1}),/zero bottom gap/);
 assert.throws(()=>trayBox(w,p,{...opts,rx:22}),/flat seating area/);
 assert.throws(()=>trayBox(w,p,{...opts,top:0}),/at least 1 mm/);
});
