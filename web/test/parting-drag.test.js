import test from 'node:test';
import assert from 'node:assert/strict';
import {planeDragOffset} from '../src/parting-drag.js';
import {partingPlan} from '../src/silicone-parting.js';
import {settings} from '../src/geometry.js';
const b={lo:[-40,-30,0],hi:[40,30,40]};
const opts={mode:'morph',siliconeCount:4,dividerThickness:1.5};
test('drag one plane updates its persisted offset and leaves other cuts unchanged',()=>{
 for(const a of ['x','y','angle']){
   const s=settings({...opts,siliconeAxis:a,siliconeAngle:35,siliconeShift:2});
   const plan=partingPlan(b,s),saved=plan.cuts.slice();
   const moved=planeDragOffset(plan,s,1,plan.cuts[1]+plan.span*.05);
   assert.equal(moved.shift,5);
   const result=partingPlan(b,settings({...s,siliconePlane2Shift:moved.shift}));
   assert.deepEqual(plan.cuts,saved);assert.equal(result.cuts[0],saved[0]);assert.equal(result.cuts[2],saved[2]);assert.equal(result.cuts[1],moved.cut);
 }
});
test('reject crossing, thin divider gap, edge, invalid selection and out of range without changing plan',()=>{
 const s=settings(opts),p=partingPlan(b,s),saved=p.cuts.slice();
 for(const [index,coordinate] of [[1,19],[1,25],[0,-39],[2,38],[1,NaN],[3,0]])assert.throws(()=>planeDragOffset(p,s,index,coordinate));
 assert.deepEqual(p.cuts,saved);
});
test('rounded pointer coordinate is identical to generated coordinate',()=>{
 const s=settings({...opts,siliconeAxis:'angle',siliconeAngle:35}),p=partingPlan(b,s);
 const r=planeDragOffset(p,s,1,p.cuts[1]+1.234567);
 assert.equal(r.shift,Math.round(r.shift*100)/100);
 assert.equal(partingPlan(b,settings({...s,siliconePlane2Shift:r.shift})).cuts[1],r.cut);
});

test('nonparallel drag uses selected plane projection and requires full-plan validation',()=>{
 const s=settings({mode:'morph',siliconeCount:3,siliconePlane1Angle:2,siliconePlane2Angle:-2});
 const b={lo:[-40,-30,0],hi:[40,30,40]},plan=partingPlan(b,s),plane=plan.planes[1];
 const target=plane.cut+plane.span*.01;
 assert.throws(()=>planeDragOffset(plan,s,1,target),/full mold validation/);
 const moved=planeDragOffset(plan,s,1,target,shift=>partingPlan(b,{...s,siliconePlane2Shift:shift}));
 assert.equal(moved.shift,1);
 assert.ok(Math.abs(moved.cut-target)<1e-8);
 assert.throws(()=>planeDragOffset(plan,s,1,target,()=>{throw Error('crossing');}),/crossing/);
});
