import {bounds,inspect,toSolid} from './geometry.js';
import {measureSurfaceDistance} from './surface-distance.js';

// True solid intersection plus bounded nearest-surface sampling.
// AABB separation is a conservative lower bound; a sampled surface minimum
// is an upper bound on the actual minimum. No physical fit certification.
export function fitAnalysis(w,a,b,{thresholdMm=.5,maxFaces=1024}={}){
 if(!Number.isFinite(thresholdMm)||thresholdMm<0||thresholdMm>50||!Number.isInteger(maxFaces)||maxFaces<1||maxFaces>2048)throw Error('Invalid fit analysis settings.');
 for(const p of [a,b])if(!(p instanceof Float32Array)||!p.length||p.length%9||p.length/9>200000||!inspect(p).closed)throw Error('Fit analysis requires two closed meshes of at most 200,000 triangles each.');
 const aa=bounds(a),bb=bounds(b);
 const lower=Math.hypot(...aa.lo.map((v,k)=>Math.max(0,v-bb.hi[k],bb.lo[k]-aa.hi[k])));
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const first=own(toSolid(w,a)),second=own(toSolid(w,b)),intersection=own(first.intersect(second));
   const overlap=intersection.volume(),va=first.volume(),vb=second.volume(),tol=.002;
   if(!Number.isFinite(overlap)||overlap< -tol||overlap>Math.min(va,vb)+tol)throw Error('Fit analysis intersection volume is inconsistent.');
   const surface=measureSurfaceDistance(a,b,{maxFaces}),upper=Math.min(surface.sourceToCandidate.minMm,surface.candidateToSource.minMm);
   if(!Number.isFinite(upper)||upper+1e-6<lower)throw Error('Fit analysis surface distance bounds are inconsistent.');
   const status=overlap>tol?'overlap':upper<thresholdMm?'sampled-near':lower>=thresholdMm&&thresholdMm>0?'bounds-separated':'unresolved';
   return {report:{status,thresholdMm,overlapMm3:Math.max(0,overlap),overlapToleranceMm3:tol,overlapPercentOfSmaller:100*Math.max(0,overlap)/Math.min(va,vb),aabbLowerBoundMm:lower,sampledMinimumMm:upper,surface,certified:false}};
 }finally{for(const x of owned.reverse())x.delete();}
}
