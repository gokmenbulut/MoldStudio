import test from 'node:test';
import assert from 'node:assert/strict';
import {measureSurfaceDistance} from '../src/surface-distance.js';
const triangle=new Float32Array([0,0,0,4,0,0,0,4,0]);
const shift=(p,axis,delta)=>Float32Array.from(p,(v,i)=>i%3===axis?v+delta:v);
test('identical surfaces and parallel planes have exact sampled distances',()=>{
 assert.equal(measureSurfaceDistance(triangle,triangle).maxMm,0);
 const r=measureSurfaceDistance(triangle,shift(triangle,2,.125));
 for(const d of [r.sourceToCandidate,r.candidateToSource]){
   assert.equal(d.samples,4);assert.ok(Math.abs(d.maxMm-.125)<1e-10);
   assert.ok(Math.abs(d.p95Mm-.125)<1e-10);assert.ok(Math.abs(d.rmsMm-.125)<1e-10);
 }
});
test('nearest triangle handles points outside its face and reverse detects extra surface',()=>{
 const r=measureSurfaceDistance(triangle,shift(triangle,0,5));
 assert.ok(Math.abs(r.maxMm-5)<1e-10);
 const extra=new Float32Array([...triangle,...shift(triangle,2,2)]);
 const q=measureSurfaceDistance(triangle,extra);
 assert.equal(q.sourceToCandidate.maxMm,0);assert.equal(q.candidateToSource.maxMm,2);
});
test('deterministic bounded samples and explicit budget rejection',()=>{
 const p=new Float32Array(Array.from({length:64},(_,i)=>[...shift(triangle,0,5*i)]).flat());
 const a=measureSurfaceDistance(p,p,{maxFaces:8});
 assert.deepEqual(a,measureSurfaceDistance(p,p,{maxFaces:8}));
 assert.equal(a.maxMm,0);assert.equal(a.sourceToCandidate.samples,32);
 assert.throws(()=>measureSurfaceDistance(p,p,{maxVisits:1}),/work budget/);
 assert.throws(()=>measureSurfaceDistance([],p),/mesh/);
});
