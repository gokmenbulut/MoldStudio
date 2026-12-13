import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {binaryStl} from '../src/stl-binary.js';
import {inspect,transform,settings} from '../src/geometry.js';
test('direct STL writer round trips physical coordinates and normals',()=>{
 const g=new THREE.BoxGeometry(50,40,65).toNonIndexed(),p=transform(g.attributes.position.array,settings({rx:17,ry:29,rz:44,scale:.82})),m=new THREE.MeshBasicMaterial();
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();
 try{
   const expected=new STLExporter().parse(new THREE.Mesh(g,m),{binary:true}),bytes=binaryStl(p),actual=new DataView(bytes.buffer);
   assert.equal(actual.getUint32(80,true),p.length/9);assert.equal(bytes.length,84+p.length/9*50);
   for(let o=84;o<bytes.length;o+=50){
     for(let j=0;j<3;j++)assert.ok(Math.abs(expected.getFloat32(o+j*4,true)-actual.getFloat32(o+j*4,true))<1e-6);
     for(let j=0;j<9;j++)assert.equal(actual.getFloat32(o+12+j*4,true),expected.getFloat32(o+12+j*4,true));
     assert.equal(actual.getUint16(o+48,true),0);
   }
   const loaded=new STLLoader().parse(bytes.buffer);
   try{assert.deepEqual(loaded.attributes.position.array,p);assert.deepEqual(inspect(loaded.attributes.position.array),inspect(p));}finally{loaded.dispose();}
 }finally{g.dispose();m.dispose();}
});
test('direct STL rejects malformed and non-finite coordinates',()=>{
 assert.throws(()=>binaryStl(new Float32Array(0)),/Invalid/);
 assert.throws(()=>binaryStl(new Float32Array(8)),/Invalid/);
 assert.throws(()=>binaryStl(new Float32Array([0,0,0,1,0,0,0,Infinity,0])),/Non-finite/);
});
