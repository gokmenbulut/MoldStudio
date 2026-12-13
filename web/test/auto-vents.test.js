import test from 'node:test';
import assert from 'node:assert/strict';
import {ventCandidates,rankVentCandidates} from '../src/auto-vents.js';
const plane=(x0,x1,y0,y1,z)=>[x0,y0,z,x1,y0,z,x1,y1,z,x0,y0,z,x1,y1,z,x0,y1,z];
test('top surface sampling prioritizes higher visible surfaces',()=>{
 const p=new Float32Array([...plane(-10,10,-10,10,5),...plane(-4,4,-4,4,12)]);
 const b={lo:[-10,-10,0],hi:[10,10,12]};
 const a=ventCandidates(p,b,2),ranked=rankVentCandidates(a.candidates,[{x:0,y:0,r:1}],.8,2);
 assert.ok(ranked.length>0);assert.equal(ranked[0].z,12);assert.equal(ranked[0].peak,true);
 assert.ok(ranked.every(c=>Math.hypot(c.x,c.y)>2.3));
 assert.deepEqual(a,ventCandidates(p,b,2));
 assert.equal(ventCandidates(p,b,12).candidates.length,0);
 assert.throws(()=>ventCandidates(p,b,2,{maxWork:1}),/work budget/);
});

test('spread ranking prioritizes distance across peaks without changing default ranking',()=>{
 const candidates=[{x:4,y:0,z:10,peak:true},{x:12,y:0,z:8,peak:true},{x:20,y:0,z:12,peak:false}],channels=[{x:0,y:0,r:1}];
 assert.equal(rankVentCandidates(candidates,channels,.5,2)[0].x,4);
 assert.equal(rankVentCandidates(candidates,channels,.5,2,'spread')[0].x,12);
 assert.throws(()=>rankVentCandidates(candidates,channels,.5,2,'unknown'),/sampling settings/);
});
