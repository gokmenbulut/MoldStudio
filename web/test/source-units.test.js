import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {fileUnitKey,readUnit,saveUnit,requireUnit} from '../src/source-units.js';
test('units remembered only for identical file content',async()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const a=new Uint8Array([1,2,3]).buffer,b=new Uint8Array([1,2,4]).buffer;
 const key=await fileUnitKey(a,webcrypto),other=await fileUnitKey(b,webcrypto);
 assert.ok(key);assert.notEqual(key,other);assert.equal(readUnit(key,storage),'');
 assert.equal(saveUnit(key,'cm',storage),true);assert.equal(readUnit(await fileUnitKey(a,webcrypto),storage),'cm');assert.equal(readUnit(other,storage),'');
 saveUnit(key,'',storage);assert.equal(readUnit(key,storage),'');
});
test('unavailable storage and unknown units fail safely',async()=>{
 assert.equal(await fileUnitKey(new ArrayBuffer(4),{}),null);
 assert.equal(readUnit('test',{getItem(){throw Error('blocked');}}),'');
 assert.equal(saveUnit('test','cm',null),false);
 assert.throws(()=>requireUnit(''));assert.throws(()=>requireUnit('auto'));assert.equal(requireUnit('mm'),'mm');
});
