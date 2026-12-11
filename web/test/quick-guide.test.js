import test from 'node:test';
import assert from 'node:assert/strict';
import {purposes,guideStage} from '../src/quick-guide.js';
import {crc32,zipParts,assemblyEntries} from '../src/assembly-zip.js';
test('guide progresses without silently choosing units or a mold type',()=>{
 assert.equal(guideStage({}).target,'file');
 assert.equal(guideStage({loaded:true}).target,'unit');
 assert.equal(guideStage({loaded:true,unit:true}).target,'generate');
 assert.equal(guideStage({loaded:true,unit:true,generated:true}).target,'report');
 assert.equal(guideStage({busy:true}).target,null);
 assert.equal(new Set(purposes.map(x=>x.id)).size,purposes.length);
});
test('ZIP32 local and central records match, with reference roles separated',async()=>{
 const parts=[{name:'shell-left',volumeMl:1},{name:'silicone',role:'reference',volumeMl:2}];
 const entries=assemblyEntries(parts,{warning:'Test'},()=>new Uint8Array([1,2,3]));
 const bytes=new Uint8Array(await new Blob(zipParts(entries)).arrayBuffer()),v=new DataView(bytes.buffer),decoder=new TextDecoder();
 assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
 const e=bytes.length-22;assert.equal(v.getUint32(e,true),0x06054b50);
 assert.equal(v.getUint16(e+10,true),entries.length);let c=v.getUint32(e+16,true);
 const names=[];
 for(let i=0;i<entries.length;i++){
   assert.equal(v.getUint32(c,true),0x02014b50);
   const n=v.getUint16(c+28,true),offset=v.getUint32(c+42,true),name=decoder.decode(bytes.slice(c+46,c+46+n));
   assert.equal(v.getUint32(offset,true),0x04034b50);
   const size=v.getUint32(offset+18,true),localName=v.getUint16(offset+26,true),start=offset+30+localName;
   assert.equal(decoder.decode(bytes.slice(offset+30,start)),name);
   assert.equal(crc32(bytes.slice(start,start+size)),v.getUint32(c+16,true));
   names.push(name);c+=46+n;
 }
 assert.deepEqual(names,['print-parts/shell-left.stl','reference-only/silicone.stl','mold-report.json','assembly-manifest.json','READ-ME.txt']);
 assert.throws(()=>zipParts([{name:'../bad',data:'x'}]),/Unsafe/);
 assert.throws(()=>zipParts([{name:'same',data:'a'},{name:'same',data:'b'}]),/duplicate/);
});
