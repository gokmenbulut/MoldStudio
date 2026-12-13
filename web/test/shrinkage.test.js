import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {shrinkagePlan,checkShrinkageWorkflow,settings,transform,bounds,generateBox} from '../src/geometry.js';
import {encodeProject,decodeProject} from '../src/project.js';
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
function fixture(){const g=new THREE.BoxGeometry(100,50,20).toNonIndexed();try{return new Float32Array(g.attributes.position.array);}finally{g.dispose();}}
test('linear shrinkage stages compound exactly and reject invalid values',()=>{
 const p=shrinkagePlan({siliconeShrinkPct:1,castShrinkPct:2});near(p.factor,1/(.99*.98));near(100*p.factor*p.retainedFraction,100);
 assert.equal(shrinkagePlan().factor,1);assert.equal(shrinkagePlan().active,false);
 for(const bad of [{siliconeShrinkPct:-1},{siliconeShrinkPct:11},{castShrinkPct:21},{castShrinkPct:NaN},{castShrinkPct:null},{castShrinkPct:'2'}])assert.throws(()=>settings(bad),/Shrinkage/);
 for(const mode of ['open','split','core'])assert.throws(()=>checkShrinkageWorkflow(settings({mode,siliconeShrinkPct:1})),/zero silicone/);
 assert.doesNotThrow(()=>checkShrinkageWorkflow(settings({mode:'split',castShrinkPct:2})));
});
test('compensated master uses uniform factor once; wall and floor remain physical dimensions',()=>{
 const raw=fixture(),before=raw.slice(),s=settings({mode:'box',siliconeShrinkPct:1,castShrinkPct:2,clearance:4,wall:3,floor:3,bottom:0,top:4});
 const factor=shrinkagePlan(s).factor,master=transform(raw,s),size=bounds(master).size;
 [100,50,20].forEach((v,i)=>near(size[i],v*factor,.00002));
 const r=generateBox(raw,s,100*factor**3); // unscaled master volume is 100 ml
 assert.deepEqual(r.master,master);
 near(r.report.dimensions[0]-size[0],14,.00002);
 near(r.report.dimensions[1]-size[1],14,.00002);
 near(r.report.dimensions[2]-size[2],7,.00002);
 assert.deepEqual(raw,before);
});
test('project keeps source and user scale separate from compensation, legacy values default zero',()=>{
 const raw=fixture(),s=settings({mode:'tray',scale:.1,siliconeShrinkPct:1,castShrinkPct:2});
 const fixtureData={source:'master.stl',unit:'cm',settings:s,original:raw};
 const r=decodeProject(encodeProject(fixtureData).buffer);
 assert.deepEqual(r.original,raw);assert.equal(r.settings.scale,.1);assert.equal(r.effective.scale,1);
 assert.equal(r.settings.castShrinkPct,2);assert.equal(r.settings.siliconeShrinkPct,1);
 near(bounds(transform(r.original,r.effective)).size[0],100*shrinkagePlan(s).factor,.00002);
 const legacy={...s};delete legacy.siliconeShrinkPct;delete legacy.castShrinkPct;
 const old=decodeProject(encodeProject({...fixtureData,settings:legacy}).buffer);
 assert.equal(old.settings.siliconeShrinkPct,0);assert.equal(old.settings.castShrinkPct,0);
});
