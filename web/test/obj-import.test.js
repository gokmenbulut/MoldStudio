import test from 'node:test';
import assert from 'node:assert/strict';
import {parseObj} from '../src/obj-import.js';
import {inspect,generateBox} from '../src/geometry.js';
const parse=s=>parseObj(new TextEncoder().encode(s).buffer);
const cube="v 0 0 0\nv 20 0 0\nv 20 30 0\nv 0 30 0\nv 0 0 40\nv 20 0 40\nv 20 30 40\nv 0 30 40\nf 4 3 2 1\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n";
test('convex quad OBJ preserves closed solid and physical dimensions',()=>{
 const p=parse(cube),q=inspect(p);
 assert.equal(q.closed,true);assert.equal(q.triangles,12);assert.deepEqual(q.dimensions,[20,30,40]);assert.equal(q.volumeMl,24);
 assert.ok(generateBox(p,{},24).report.siliconeMl>0);
});
test('negative indices, geometry-only materials and triangle syntax',()=>{
 const p=parse('mtllib ignored.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nusemtl ignore\nf -3//1 -2/2/1 -1/3\n');
 assert.deepEqual([...p],[0,0,0,1,0,0,0,1,0]);
});
test('reject unsafe or ambiguous geometry rather than silently triangulate',()=>{
 const v='v 0 0 0\nv 2 0 0\nv 2 2 0\nv 0 2 0\nv 1 1 0\nv 0 2 1\n';
 for(const f of ['f 1 2 5 4 3','f 1 3 2 4','f 1 2 3 6','f 0 2 3','f 1 2 7','f 1 1 2','f 1 2 bad','curv 1 2 3'])assert.throws(()=>parse(v+f),/OBJ line/);
 assert.throws(()=>parse('v 0 0 1e99\nf 1 2 3'),/non-finite/);
 assert.throws(()=>parse('v 0 0 0'),/no triangle/);
});
