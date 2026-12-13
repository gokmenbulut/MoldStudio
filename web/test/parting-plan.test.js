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
