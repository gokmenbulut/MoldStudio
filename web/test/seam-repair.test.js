import test from 'node:test';
import assert from 'node:assert/strict';
import {stitchTJunctions} from '../src/stitch.js';
import {patchSmallHoles} from '../src/holes.js';
import {inspect} from '../src/geometry.js';
const pack=faces=>new Float32Array(faces.flat(2));
function tJunction(d=0){
 const a=[0,0,0],b=[20,0,0],c=[20,10,0],e=[0,10,0],f=[0,0,10],g=[20,0,10],h=[20,10,10],i=[0,10,10],m=[10,d,0];
 return pack([[a,c,b],[a,e,c],[f,g,h],[f,h,i],[a,m,g],[m,b,g],[a,g,f],[e,i,h],[e,h,c],[a,f,i],[a,i,e],[b,c,h],[b,h,g]]);
}
test('matching T-junction resolves a closed box without moving original vertices',()=>{
 const p=tJunction(),saved=p.slice();assert.equal(inspect(p).boundary,3);
 const r=stitchTJunctions(p,.001);assert.equal(r.report.stitched,1);assert.equal(r.report.after.closed,true);
 assert.equal(r.report.maxDeviation,0);assert.deepEqual(p,saved);
 const existing=new Set(Array.from({length:p.length/3},(_,i)=>Array.from(p.subarray(i*3,i*3+3)).join(',')));
 const actual=new Set(Array.from({length:r.positions.length/3},(_,i)=>Array.from(r.positions.subarray(i*3,i*3+3)).join(',')));
 for(const v of existing)assert.ok(actual.has(v));
});
test('seam repair does not close unmatched or displaced chains',()=>{
 const p=tJunction(.005),r=stitchTJunctions(p,.001);
 assert.equal(r.report.stitched,0);assert.deepEqual(r.positions,p);
 assert.throws(()=>stitchTJunctions(p,1),/seam tolerance/);
});
function concavePrism(){
 const xy=[[0,0],[1,0],[1,.4],[.4,.4],[.4,1],[0,1]],p=xy.map(([x,y])=>[x,y,0]),q=xy.map(([x,y])=>[x,y,20]),faces=[];
 for(const [a,b,c] of [[0,1,3],[1,2,3],[0,3,5],[3,4,5]])faces.push([p[c],p[b],p[a]]);
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length;faces.push([p[i],p[j],q[j]],[p[i],q[j],q[i]]);}
 return pack(faces);
}
test('opt-in simple concave loop ear clipping produces closed prism without filling the recess',()=>{
 const p=concavePrism(),saved=p.slice();
 assert.equal(inspect(p).boundary,6);
 assert.equal(patchSmallHoles(p,1.5).report.patched,0);
 const r=patchSmallHoles(p,1.5,true);
 assert.equal(r.report.patched,1);assert.equal(r.report.concavePatched,1);assert.equal(r.report.addedTriangles,4);
 assert.equal(r.report.after.closed,true);assert.ok(Math.abs(r.report.after.volumeMl-.0128)<1e-6);
 assert.deepEqual(r.positions.slice(0,p.length),p);assert.deepEqual(p,saved);
});

test('reject a concave patch whose internal diagonal already exists in the source',()=>{
 const p=concavePrism(),r=patchSmallHoles(p,1.5,true),patch=r.positions.slice(p.length);
 const points=new Map(),edges=new Map();
 for(let i=0;i<patch.length;i+=9){
   const f=[0,3,6].map(k=>Array.from(patch.subarray(i+k,i+k+3)));
   for(let j=0;j<3;j++){
     const a=f[j].join(','),b=f[(j+1)%3].join(','),k=[a,b].sort().join('|');points.set(a,f[j]);points.set(b,f[(j+1)%3]);edges.set(k,(edges.get(k)||0)+1);
   }
 }
 const [a,b]=[...edges].find(([,n])=>n===2)[0].split('|').map(k=>points.get(k));
 const c=[a[0]+.13,a[1]+.17,21],d=[b[0]+.21,b[1]+.06,22];
 const extra=pack([[a,b,c],[a,d,b],[a,c,d],[b,d,c]]);
 const raw=new Float32Array(p.length+extra.length);raw.set(p);raw.set(extra,p.length);
 const repaired=patchSmallHoles(raw,1.5,true);
 assert.equal(repaired.report.patched,0);assert.equal(repaired.report.skipped.topology,1);
 assert.deepEqual(repaired.positions,raw);
});
