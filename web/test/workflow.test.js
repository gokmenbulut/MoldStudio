import test from 'node:test';
import assert from 'node:assert/strict';
import {workflowGuidance} from '../src/workflow.js';
test('open source recommends silicone tooling, not direct negative',()=>{
 for(const mode of ['core','split','open','adapted']){
   const g=workflowGuidance({closed:false,triangles:20185},mode);
   assert.equal(g.level,'blocked');assert.deepEqual(g.alternatives,['profile','vessel']);
 }
 assert.equal(workflowGuidance({closed:false,triangles:20185},'vessel').level,'caution');
});
test('dense closed source has explicit offset limit',()=>assert.equal(workflowGuidance({closed:true,triangles:1201},'adapted').level,'blocked'));
