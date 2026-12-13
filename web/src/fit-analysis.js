import {bounds,inspect,toSolid} from './geometry.js';
import {measureSurfaceDistance} from './surface-distance.js';

// A hierarchy of triangle AABBs provides a stronger lower bound than
// the whole-mesh boxes. Each triangle lies inside its own box, so the
// minimum box-pair distance cannot exceed the true surface minimum.
// Work exhaustion returns the original bound, never a partial minimum.
function triangleBoundsLowerBound(a,b,rootLower,maxVisits){
 const gapSq=(a,b)=>{let d=0;for(let k=0;k<3;k++){const x=Math.max(0,a.lo[k]-b.hi[k],b.lo[k]-a.hi[k]);d+=x*x;}return d;};
 function hierarchy(p){
   const count=p.length/9,ids=Uint32Array.from({length:count},(_,i)=>i);
   const boxes=Array.from({length:count},(_,i)=>{
     const j=i*9,lo=[],hi=[];
     for(let k=0;k<3;k++){lo[k]=Math.min(p[j+k],p[j+k+3],p[j+k+6]);hi[k]=Math.max(p[j+k],p[j+k+3],p[j+k+6]);}
     return {lo,hi};
   });
   function build(start,end,depth){
     const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
     for(let i=start;i<end;i++)for(let k=0;k<3;k++){
       const t=boxes[ids[i]];lo[k]=Math.min(lo[k],t.lo[k]);hi[k]=Math.max(hi[k],t.hi[k]);
     }
     const node={lo,hi,start,end};
     if(end-start<=8||depth>=32)return node;
     let axis=0;for(let k=1;k<3;k++)if(hi[k]-lo[k]>hi[axis]-lo[axis])axis=k;
     const pivot=lo[axis]+(hi[axis]-lo[axis])/2;
     let mid=start;
     for(let i=start;i<end;i++){const t=boxes[ids[i]];if(t.lo[axis]+(t.hi[axis]-t.lo[axis])/2<pivot){const x=ids[mid];ids[mid++]=ids[i];ids[i]=x;}}
     if(mid-start<(end-start)/8||end-mid<(end-start)/8)mid=start+Math.floor((end-start)/2);
     node.left=build(start,mid,depth+1);node.right=build(mid,end,depth+1);return node;
   }
   return {root:build(0,count,0),ids,boxes};
 }
 const A=hierarchy(a),B=hierarchy(b);
 let best=Infinity,visits=0,exhausted=false;
 const tick=()=>{if(visits>=maxVisits){exhausted=true;return false;}visits++;return true;};
 function visit(x,y){
   if(exhausted||best===0||!tick()||gapSq(x,y)>=best)return;
   if(!x.left&&!y.left){
     for(let i=x.start;i<x.end;i++)for(let j=y.start;j<y.end;j++){
       if(!tick())return;
       best=Math.min(best,gapSq(A.boxes[A.ids[i]],B.boxes[B.ids[j]]));
       if(best===0)return;
     }
   }else{
     const splitX=x.left&&(!y.left||x.end-x.start>=y.end-y.start);
     const pairs=splitX?[[x.left,y],[x.right,y]]:[[x,y.left],[x,y.right]];
     if(gapSq(...pairs[0])>gapSq(...pairs[1]))pairs.reverse();
     for(const pair of pairs)visit(...pair);
   }
 }
 visit(A.root,B.root);
 const complete=!exhausted&&Number.isFinite(best);
 const distance=complete?Math.sqrt(best):rootLower;
 const guarded=Math.max(rootLower,distance-1e-9*Math.max(1,distance));
 return {status:complete?'complete':'budget-exceeded',lowerBoundMm:guarded,visits,maxVisits};
}

// True solid intersection plus bounded nearest-surface sampling.
// AABB separation is a conservative lower bound; a sampled surface minimum
// is an upper bound on the actual minimum. No physical fit certification.
export function fitAnalysis(w,a,b,{thresholdMm=.5,maxFaces=1024,maxPairVisits=250000}={}){
 if(!Number.isFinite(thresholdMm)||thresholdMm<0||thresholdMm>50||!Number.isInteger(maxFaces)||maxFaces<1||maxFaces>2048||!Number.isInteger(maxPairVisits)||maxPairVisits<1||maxPairVisits>1000000)throw Error('Invalid fit analysis settings.');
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
   // Only spend pair-search work if the cheaper checks leave the threshold open.
   const refinement=overlap<=tol&&thresholdMm>lower&&upper>=thresholdMm?
     triangleBoundsLowerBound(a,b,lower,maxPairVisits):
     {status:'not-needed',lowerBoundMm:lower,visits:0,maxVisits:maxPairVisits};
   const refined=refinement.lowerBoundMm;
   if(refined>upper+1e-6)throw Error('Fit analysis refined distance bounds are inconsistent.');
   const status=overlap>tol?'overlap':upper<thresholdMm?'sampled-near':refined>=thresholdMm&&thresholdMm>0?'bounds-separated':'unresolved';
   return {report:{status,thresholdMm,overlapMm3:Math.max(0,overlap),overlapToleranceMm3:tol,overlapPercentOfSmaller:100*Math.max(0,overlap)/Math.min(va,vb),aabbLowerBoundMm:lower,refinedLowerBoundMm:refined,refinement,sampledMinimumMm:upper,surface,certified:false}};
 }finally{for(const x of owned.reverse())x.delete();}
}
