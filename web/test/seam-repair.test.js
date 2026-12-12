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
