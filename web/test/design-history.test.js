import test from 'node:test';
import assert from 'node:assert/strict';
import {designHistory} from '../src/design-history.js';
const state=(wall=3,unit='mm')=>({unit,settings:{wall,scale:1}});
test('history captures validated settings and units without aliasing',()=>{
 const h=designHistory(),s=state();h.reset(s);s.settings.wall=99;
 assert.deepEqual(h.current(),state());assert.equal(h.canUndo,false);
 assert.equal(h.record({unit:'mm',settings:{scale:1,wall:3}}),false);
 assert.equal(h.record(state(4)),true);assert.equal(h.record(state(4,'cm')),true);
 assert.deepEqual(h.undo(),state(4));assert.deepEqual(h.undo(),state());
 assert.equal(h.undo(),null);assert.deepEqual(h.redo(),state(4));
 const c=h.current();c.settings.wall=123;assert.deepEqual(h.current(),state(4));
 assert.deepEqual(h.redo(),state(4,'cm'));assert.equal(h.redo(),null);
});
test('new edits after undo discard redo, limit retains newest states',()=>{
 const h=designHistory(3);h.reset(state());
 for(const n of [4,5,6])h.record(state(n));
 assert.equal(h.length,3);assert.deepEqual(h.undo(),state(5));assert.deepEqual(h.undo(),state(4));assert.equal(h.undo(),null);
 h.record(state(9));assert.equal(h.canRedo,false);assert.deepEqual(h.current(),state(9));
 assert.equal(h.record(null),false);h.reset();assert.equal(h.current(),null);assert.equal(h.canUndo,false);
 assert.throws(()=>designHistory(1),/limit/);
});
