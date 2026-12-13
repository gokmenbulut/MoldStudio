// Independent tapered silicone registration keys. Guard cylinders must be
// contained in the original silicone volume across the entire divider.
// No cutting of the master, through-holes, or implicit physical fit claim.
export function registrationKeys(w,silicone,previous,next,plan,cut,s,own){
 const M=w.Manifold,r=s.siliconeKeyRadius,d=s.siliconeKeyDepth,guardR=r+1,anchor=.25,tol=.002;
 if(d>s.dividerThickness-.5+1e-8)throw Error('Registration key depth must leave at least 0.5 mm of divider backing. Increase divider thickness or reduce depth.');
 const bb=silicone.boundingBox(),n=plan.normal;
 // Preserve legacy X/Y tangent conventions; angled cuts use the same local frame.
 const u=plan.axis===1?[1,0,0]:plan.tangent;
 const point=(a,z,from)=>[from*n[0]+a*u[0],from*n[1]+a*u[1],z];
 const orient=c=>{
   const first=c.rotate(plan.axis===1?[-90,0,0]:[0,90,0]);
   if(plan.axis!==null)return first;
   try{return first.rotate([0,0,plan.angle]);}finally{first.delete();}
 };
 const cylinder=(a,z,from,length,r0,r1)=>{
   const c=own(M.cylinder(length,r0,r1,32));
   const rotated=own(orient(c));
   return own(rotated.translate(point(a,z,from)));
 };
 // Use a finite deterministic search and spread accepted centers. Every
 // candidate is checked by a solid Boolean, not a sampled surface test.
 const projections=[bb.min[0],bb.max[0]].flatMap(x=>[bb.min[1],bb.max[1]].map(y=>u[0]*x+u[1]*y));
 const lo=Math.min(...projections)+guardR+.1,hi=Math.max(...projections)-guardR-.1,
       bottom=bb.min[2]+guardR+.1,top=bb.max[2]-guardR-.1;
 if(hi<=lo||top<=bottom)throw Error('Not enough silicone for registration keys.');
 const nu=Math.min(17,Math.max(3,Math.ceil((hi-lo)/Math.max(1,r)))),nz=Math.min(17,Math.max(3,Math.ceil((top-bottom)/Math.max(1,r))));
 const candidates=[];
 for(let i=0;i<nu;i++)for(let j=0;j<nz;j++)candidates.push([lo+(hi-lo)*i/(nu-1),bottom+(top-bottom)*j/(nz-1)]);
 const chosen=[],metadata=[];
 for(let k=0;k<s.siliconeKeyCount;k++){
   const score=p=>chosen.length?Math.min(...chosen.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))):Math.min(p[0]-lo,hi-p[0],p[1]-bottom,top-p[1]);
   candidates.sort((a,b)=>score(b)-score(a));
   let accepted=false;
   for(let i=0;i<candidates.length;i++){
     const [a,z]=candidates[i];
     if(chosen.some(q=>Math.hypot(a-q[0],z-q[1])<2*guardR+.5))continue;
     // Keep temporary candidate allocations bounded: free rejected guards.
     const c=M.cylinder(s.dividerThickness+1,guardR,guardR,32),rot=orient(c);
     const at=point(a,z,cut-.5);
     const guard=rot.translate(at);let missing;
     try{const diff=guard.subtract(silicone);try{missing=diff.volume();}finally{diff.delete();}}finally{guard.delete();rot.delete();c.delete();}
     if(missing>tol){candidates.splice(i--,1);continue;}
     const full=cylinder(a,z,cut-anchor,d+anchor,r,r*.65);
     const extension=own(full.intersect(next));
     const root=own(full.intersect(previous));
     if(extension.volume()<.01||root.volume()<.01)throw Error('Registration key failed attachment.');
     previous=own(previous.add(full));
     next=own(next.subtract(full));
     chosen.push([a,z]);candidates.splice(i,1);
     const center=point(a,z,cut);
     metadata.push({centerMm:center,radiusMm:r,depthMm:d,tipRadiusMm:r*.65,nominalFit:true,transferredMm3:extension.volume(),releaseAxis:s.siliconeAxis==='angle'?'normal':'+'+s.siliconeAxis.toUpperCase(),releaseNormal:n});
     accepted=true;break;
   }
   if(!accepted)throw Error('Could not place all registration keys with 1 mm guard clearance. Increase silicone margin/top gap, reduce key size/count, or disable keys.');
 }
 return {previous,next,keys:metadata};
}
