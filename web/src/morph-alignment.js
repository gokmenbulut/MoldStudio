import {printConnectors} from './print-connectors.js';
import {expandMesh,inspect} from './geometry.js';

// Registration, not clamping: two loose pins per shell half in matching
// blind sockets. No through-hole, added cavity material or seal claim.
export function morphAlignment({M,s,left,right,base,domain,hardware=[],own,hit}){
 const tol=.002;
 if(s.floor<s.morphAlignDepth+.5)throw Error('Morph base alignment requires at least 0.5 mm backing beneath each blind socket.');
 const before=left.volume()+right.volume()+base.volume();
 const original=[left,right,base],pins=[],sockets=[],metadata=[];
 const spec={printPinRadius:s.morphAlignRadius,printPinDepth:s.morphAlignDepth,printPinClearance:s.morphAlignClearance};
 for(const [index,wall] of [left,right].entries()){
   const side=index?'right':'left';
   const j=printConnectors({M,s:spec,negative:base,positive:wall,axis:2,coordinate:0,own});
   base=j.negative;if(index)right=j.positive;else left=j.positive;
   for(let i=0;i<j.pins.length;i++){
     const solid=j.pins[i],name='morph-base-dowel-'+side+'-'+(i+1);
     if(hit(solid,domain)>tol||hardware.some(h=>hit(solid,h)>tol)||pins.some(p=>hit(solid,p.solid)>tol))throw Error('Morph base alignment conflicts with cavity or existing hardware.');
     pins.push({name,solid});metadata.push({...j.metadata[i],name,shell:side});
   }
   sockets.push(...j.sockets);
 }
 const tools=[left,right,base,...pins.map(p=>p.solid)];
 if(tools.some(a=>!inspect(expandMesh(a.getMesh())).closed))throw Error('Morph base alignment failed closed STL validation.');
 const originalUnion=own(M.union(original)),socketUnion=own(M.union(sockets)),pinUnion=own(M.union(pins.map(p=>p.solid)));
 const intended=own(own(originalUnion.subtract(socketUnion)).add(pinUnion)),assembled=own(M.union(tools));
 const error=own(intended.subtract(assembled)).volume()+own(assembled.subtract(intended)).volume();
 if(error>Math.max(tol,before*1e-6)||own(assembled.subtract(originalUnion)).volume()>tol)throw Error('Morph base alignment changed the intended tooling envelope.');
 for(let i=0;i<tools.length;i++){
   if(hit(tools[i],domain)>tol)throw Error('Morph base alignment intersects cavity.');
   for(let j=i+1;j<tools.length;j++)if(hit(tools[i],tools[j])>tol)throw Error('Morph base alignment parts overlap.');
 }
 return {left,right,base,pins,sockets,intended,report:{pins:metadata,count:pins.length,clearanceVolumeMm3:before-tools.reduce((n,p)=>n+p.volume(),0),symmetricDifferenceMm3:error,backingMm:s.floor-s.morphAlignDepth,physicalFitVerified:false,clampingRequired:true}};
}
