import {measureSurfaceDistance} from './surface-distance.js';
import {refaceCollinear} from './reface-collinear.js';
import {bounds,inspect,toSolid,expandMesh} from './geometry.js';

// Explicit, bounded optimization of a closed mesh. Compare the exact
// float32 candidate after restoring source coordinates, in physical mm.
// Symmetric volume difference and bounding box drift are not Hausdorff bounds.
export function optimizeSolid(w,raw,{factor,toleranceMm=.05}={}){
 if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(toleranceMm)||toleranceMm<.01||toleranceMm>.2)
   throw Error('Optimization tolerance must be 0.01–0.20 mm, with confirmed units.');
 const before=inspect(raw),b=bounds(raw);
 if(!before.closed)throw Error('Optimization requires a closed source mesh. Repair or reconstruct it first.');
 if(before.triangles>400000)throw Error('Optimization is limited to 400,000 source triangles.');
 const center=b.lo.map((v,k)=>v+b.size[k]/2);
 const physical=p=>Float32Array.from(p,(v,i)=>(v-center[i%3])*factor);
 const sourceCoordinates=p=>Float32Array.from(p,(v,i)=>v/factor+center[i%3]);
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const source=own(toSolid(w,physical(raw))),vol=source.volume(),n=source.decompose().map(own).length;
   if(n!==1)throw Error('Optimization requires one connected solid; no components are removed.');
   const simplified=own(source.simplify(toleranceMm));
   const exported=sourceCoordinates(expandMesh(simplified.getMesh()));
   const reface=refaceCollinear(exported),positions=reface.positions,after=inspect(positions);
   if(!after.closed)throw Error('Optimized STL failed topology validation: '+after.degenerate+' degenerate, '+after.boundary+' open, '+after.nonmanifold+' non-manifold.');
   if(after.triangles>=before.triangles)throw Error('No smaller closed candidate at this tolerance.');
   const candidate=own(toSolid(w,physical(positions)));
   if(candidate.decompose().map(own).length!==n)throw Error('Optimization changed solid connectivity.');
   const missing=own(source.subtract(candidate)).volume(),added=own(candidate.subtract(source)).volume();
   const changedPercent=100*(missing+added)/vol;
   const bb=bounds(positions),boundsShiftMm=Math.max(...[0,1,2].flatMap(k=>[Math.abs(bb.lo[k]-b.lo[k]),Math.abs(bb.hi[k]-b.hi[k])]))*factor;
   if(!Number.isFinite(changedPercent)||changedPercent>1||boundsShiftMm>2*toleranceMm+1e-5)
     throw Error('Optimization exceeded limits: changed solid volume '+changedPercent.toFixed(3)+'%, bounds drift '+boundsShiftMm.toFixed(3)+' mm. Try a smaller tolerance.');
   // Report both directions in physical mm, on the exported source-coordinate candidate.
   const surface=measureSurfaceDistance(physical(raw),physical(positions));
   const surfaceLimitMm=2*toleranceMm;
   if(!Number.isFinite(surface.maxMm)||surface.maxMm>surfaceLimitMm+1e-5)
     throw Error('Optimization exceeded sampled surface deviation: '+surface.maxMm.toFixed(3)+' mm (limit '+surfaceLimitMm.toFixed(3)+' mm). Try a smaller tolerance.');
   return {positions,report:{before,after,kernelValidated:true,optimization:{toleranceMm,surfaceLimitMm,surface,collinearRefaces:reface.flips,boundsShiftMm,changedPercent,missingMl:missing/1000,addedMl:added/1000,volumeMl:candidate.volume()/1000,reductionPercent:100*(1-after.triangles/before.triangles),withinMorphTriangleLimit:after.triangles<=300000,withinSmoothMorphTriangleLimit:after.triangles<=400000},warning:'Approximate simplification of the current closed solid. Sampled surface deviation, volume difference and bounds drift do not certify unsampled details, minimum thickness or mold compatibility. Inspect before applying.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
