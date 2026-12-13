import test from 'node:test';
import assert from 'node:assert/strict';
import {pointDistance,isMeasurementClick,measurementAllowed} from '../src/measurement.js';
test('distance returns signed axis deltas and exact 3D length without mutating input',()=>{
 const a=[10,-2,7],b=[7,2,19],r=pointDistance(a,b);
 assert.deepEqual(r.deltaMm,[-3,4,12]);assert.equal(r.distanceMm,13);
 assert.deepEqual(a,[10,-2,7]);assert.deepEqual(b,[7,2,19]);assert.notEqual(r.aMm,a);
 assert.equal(pointDistance(a,a).distanceMm,0);
 for(const p of [[1,2],['1',2,3],[NaN,2,3],[Infinity,0,0]])assert.throws(()=>pointDistance(a,p));
});
test('click selection rejects drag and mismatched pointers',()=>{
 const a={id:1,x:10,y:20};
 assert.equal(isMeasurementClick(a,{id:1,x:12,y:22}),true);
 assert.equal(isMeasurementClick(a,{id:1,x:15,y:20}),false);
 assert.equal(isMeasurementClick(a,{id:2,x:10,y:20}),false);
 assert.equal(isMeasurementClick(null,a),false);
});
test('measurement requires unmodified assembled visible geometry and confirmed units',()=>{
 const a={loaded:true,confirmed:true,busy:false,section:false,separated:false,moved:false,candidate:false};
 assert.equal(measurementAllowed(a),true);
 for(const k of Object.keys(a))assert.equal(measurementAllowed({...a,[k]:!a[k]}),false,k);
});
