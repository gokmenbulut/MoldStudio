import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import {svgPath} from '../src/svg-path.js';
import {svgSolid} from '../src/svg-solid.js';
import {inspect,generateBox} from '../src/geometry.js';
const w=await Module();w.setup();
test('SVG path supports relative coordinates, closed contours and cubic/quadratic curves',()=>{
 assert.deepEqual(svgPath('M0 0h20v10h-20z'),[[[0,0],[20,0],[20,10],[0,10]]]);
 const p=svgPath('M0 0 C0 5 5 10 10 10 S20 5 20 0 Q10 -5 0 0 Z');
 assert.equal(p.length,1);assert.ok(p[0].length>40);
 assert.equal(svgPath('M0 0 L10 0 10 10 0 10 Z M2 2 H8 V8 H2 Z').length,2);
 for(const d of ['M0 0L10 0L0 10','M0 0A5 5 0 0 0 10 10Z','M0 0L1 1Z','M0 0L10! 10Z','M0 0L10 0 0 10Z 3'])assert.throws(()=>svgPath(d));
});
test('SVG filled contours preserve holes and physical extrusion dimensions',()=>{
 const contours=svgPath('M0 0 H20 V10 H0 Z M5 2 H15 V8 H5 Z');
 const r=svgSolid(w,[{contours,rule:'EvenOdd'}],{widthMm:60,thicknessMm:3});
 assert.equal(inspect(r.positions).closed,true);
 assert.deepEqual(r.report.dimensions,[60,30,3]);assert.equal(r.report.components,1);
 assert.ok(Math.abs(r.report.volumeMl-3.78)<.00001);
 const box=generateBox(r.positions,{},r.report.volumeMl);
 assert.ok(box.report.siliconeMl>0);
 const filled=svgSolid(w,[{contours,rule:'NonZero'}],{widthMm:60,thicknessMm:3});
 assert.ok(Math.abs(filled.report.volumeMl-5.4)<.00001);
 assert.throws(()=>svgSolid(w,[{contours,rule:'EvenOdd'}],{widthMm:501}),/SVG width/);
});
