import test from 'node:test';
import assert from 'node:assert/strict';
import {settings} from '../src/geometry.js';
import {partingPlan} from '../src/silicone-parting.js';
const b={lo:[-40,-30,0],hi:[40,30,40]};
const opts={mode:'morph',siliconeCount:4,dividerThickness:1.5};
test('legacy equal spacing and shared shift are unchanged',()=>{
 assert.deepEqual(partingPlan(b,settings(opts)).cuts,[-20,0,20]);
 assert.deepEqual(partingPlan(b,settings({...opts,siliconeAxis:'y',siliconeShift:5})).cuts.map(x=>Math.round(x*1e8)/1e8),[-12,3,18]);
});
test('independent middle shift preserves adjacent planes and supports both axes',()=>{
 for(const axis of ['x','y']){
   const base=partingPlan(b,settings({...opts,siliconeAxis:axis}));
   const moved=partingPlan(b,settings({...opts,siliconeAxis:axis,siliconePlane2Shift:5}));
   assert.equal(moved.cuts[0],base.cuts[0]);assert.equal(moved.cuts[2],base.cuts[2]);
   assert.ok(Math.abs(moved.cuts[1]-base.cuts[1]-(axis==='x'?4:3))<1e-8);
 }
});
test('crossed, too-close and out-of-master planes fail explicitly',()=>{
 for(const extra of [{siliconePlane1Shift:30},{siliconePlane1Shift:23},{siliconePlane1Shift:-25},{siliconePlane3Shift:25}])
   assert.throws(()=>partingPlan(b,settings({...opts,...extra})),/ordered/);
 assert.throws(()=>settings({...opts,siliconePlane2Shift:31}),/Individual parting/);
 assert.throws(()=>settings({...opts,siliconePlane2Shift:NaN}),/Individual parting/);
});
test('inactive offsets do not affect a smaller region count',()=>{
 assert.deepEqual(partingPlan(b,settings({...opts,siliconeCount:2,siliconePlane2Shift:30,siliconePlane3Shift:-30})).cuts,[0]);
 assert.deepEqual(partingPlan(b,settings({...opts,siliconeCount:1,siliconePlane1Shift:30})).cuts,[]);
});

test('custom angle uses actual projected master coordinates and unit normal',()=>{
 const p=new Float32Array([-20,20,0,20,-20,0,0,0,10]);
 const a=partingPlan(b,settings({...opts,siliconeAxis:'angle',siliconeAngle:45}));
 assert.ok(Math.abs(a.span-70*Math.SQRT2)<1e-8);
 assert.ok(Math.abs(Math.hypot(...a.normal)-1)<1e-12);
 assert.throws(()=>partingPlan(b,settings({...opts,siliconeAxis:'angle',siliconeAngle:45}),p),/ordered|nonzero projected/);
 for(const angle of [0,90]){
   const legacy=partingPlan(b,settings({...opts,siliconeAxis:angle===0?'x':'y'}));
   const custom=partingPlan(b,settings({...opts,siliconeAxis:'angle',siliconeAngle:angle}));
   assert.deepEqual(custom.cuts,legacy.cuts);assert.deepEqual(custom.normal,legacy.normal);
 }
 assert.throws(()=>settings({...opts,siliconeAxis:'angle',siliconeAngle:180}),/parting settings/);
});

test('individual vertical angles preserve legacy planes and reject crossing full-width seams',()=>{
 const s=settings({...opts,siliconePlane1Angle:3,siliconePlane2Angle:0,siliconePlane3Angle:-3});
 const p=partingPlan(b,s);
 assert.equal(p.independent,true);
 assert.deepEqual(p.planes.map(x=>x.angle),[3,0,-3]);
 for(const x of p.planes)assert.ok(Math.abs(Math.hypot(...x.normal)-1)<1e-12);
 assert.throws(()=>partingPlan(b,settings({...opts,siliconePlane1Angle:15,siliconePlane2Angle:-15})),/ordered/);
 assert.throws(()=>settings({...opts,siliconePlane1Angle:16}),/angles/);
});
