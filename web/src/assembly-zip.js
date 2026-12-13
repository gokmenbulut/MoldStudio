// ZIP32, stored (uncompressed), UTF-8 filenames, no runtime dependency.
// Blob construction keeps large STL entries separate. Bound total size and
// entry count before creating a package. Only caller-supplied safe paths.
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function zipParts(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>512)throw Error('Invalid ZIP entry count.');
 const encoder=new TextEncoder(),locals=[],centrals=[],seen=new Set();let offset=0,centralSize=0;
 for(const {name,data} of entries){
   if(typeof name!=='string'||!name.length||name.length>200||!/^[a-zA-Z0-9._/-]+$/.test(name)||name.split('/').some(s=>!s||s==='.'||s==='..')||seen.has(name))throw Error('Unsafe or duplicate ZIP entry name.');
   seen.add(name);
   const filename=encoder.encode(name),bytes=typeof data==='string'?encoder.encode(data):data instanceof Uint8Array?data:null;
   if(!bytes)throw Error('Invalid ZIP entry data.');
   if(offset+bytes.byteLength+filename.length+30>250000000)throw Error('Package exceeds 250 MB; download individual parts instead.');
   const crc=crc32(bytes),local=new Uint8Array(30+filename.length),l=new DataView(local.buffer);
   l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);
   l.setUint32(14,crc,true);l.setUint32(18,bytes.length,true);l.setUint32(22,bytes.length,true);l.setUint16(26,filename.length,true);local.set(filename,30);
   const central=new Uint8Array(46+filename.length),c=new DataView(central.buffer);
   c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);
   c.setUint32(16,crc,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,filename.length,true);c.setUint32(42,offset,true);central.set(filename,46);
   locals.push(local,bytes);centrals.push(central);offset+=local.length+bytes.length;centralSize+=central.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return [...locals,...centrals,end];
}
export function assemblyEntries(parts,report,encodeStl){
 const paths=parts.map(p=>({part:p,path:(p.role==='reference'?'reference-only/':'print-parts/')+p.name+'.stl'}));
 return [...paths.map(({part,path})=>({name:path,data:encodeStl(part)})),
 {name:'mold-report.json',data:JSON.stringify(report,null,2)},
 {name:'assembly-manifest.json',data:JSON.stringify({format:'MoldStudio assembly package',version:1,...(report.packageType?{packageType:report.packageType}:{}),units:'mm',coordinates:'Original assembly coordinates; preview moves excluded',parts:paths.map(({part,path})=>({file:path,role:part.role==='reference'?'reference-only':'print-tool',volumeMl:part.volumeMl??null,purpose:part.purpose??null,stage:part.stage??null,...(part.printParent?{printParent:part.printParent}:{})})),warning:report.warning},null,2)},
 {name:'READ-ME.txt',data:'MoldStudio assembly package\n\nPrint only the required tools in print-parts/. Files in reference-only/ describe intended silicone or plaster geometry and are NOT printing tools. For plaster planning, print only the frame and base; cast porous plaster halves using an independently prepared parting bed. All STLs retain assembly coordinates in millimetres. Arrange on the print bed as needed; inspect dimensions, orientation and tolerances in your slicer. Read mold-report.json and assembly-manifest.json. Print-bed packages are alternatives to original assembly tools. Flat split joints require external fixtures and seals; see the cut tree in mold-report.json. Optional loose alignment dowels and blind sockets are listed in the report. They align pieces but do not replace clamps or seals. Morph horizontal base-lock pins (if present) are removed before lifting the shells; no load rating or seal guarantee. Morph base alignment dowels (if present) are inserted in the base before seating the shell halves; clamp and seal separately. Clip keepers (if present) are inserted after sliding the clips down; remove keepers before lifting clips. Temporary dividers (if present) are staged tools, not installed during final casting. Follow the stage plan and inspect removal access; manual fixture, seals and release agent may be required. Experimental geometry does not establish physical release, fit, strength or leak resistance. External hardware/supports may be required.\n'}];
}
