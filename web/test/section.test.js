import test from 'node:test';
import assert from 'node:assert/strict';
import {sectionPlane} from '../src/section.js';
test('section coordinates follow physical scene bounds',()=>{
 assert.deepEqual(sectionPlane([-50,-40,0],[50,40,80],'z',50),{normal:[0,0,-1],constant:40,position:40});
 assert.deepEqual(sectionPlane([-50,-40,0],[50,40,80],'x',75,true),{normal:[1,0,0],constant:-25,position:25});
});
test('invalid section rejected',()=>assert.throws(()=>sectionPlane([0,0,0],[1,1,1],'q',50)));
