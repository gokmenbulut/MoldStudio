import {area} from './geometry.js';

// Nested horizontal profiles: each lower band fits inside every band above.
// Guarded extrusions check lateral and axial clearance against the solid master.
// This is a conservative stepped filler, not an exact 3D offset.
export function adaptiveFiller({w,s,f,master,own}){
 const C=w.CrossSection,M=w.Manifold,gap=f.requestedGap+.05,tol=.001;
 const bands=Math.min(24,Math.max(1,Math.ceil(f.depth/s.fillerStep)));
 const step=f.depth/bands,profiles=[],solids=[];
 const section=polys=>own(new C(polys));
 const disk=section([Array.from({length:96},(_,i)=>{const a=i*2*Math.PI/96,r=Math.min(f.radius,5);return [f.x+r*Math.cos(a),f.y+r*Math.sin(a)];})]);
 const inside=(poly,x,y)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
 const extrude=(cs,lo,hi)=>own(own(cs.extrude(hi-lo)).translate([0,0,lo]));
 let previous=null,attempts=0;
 for(let k=bands-1;k>=0;k--){
   const lo=f.bottom+k*step,hi=k===bands-1?f.top+.5:f.bottom+(k+1)*step,mid=f.bottom+(k+.5)*step;
   const slice=own(master.slice(mid)),holes=slice.toPolygons().filter(p=>area(p)<0&&inside(p,f.x,f.y));
   if(holes.length!==1)throw Error('Adaptive filler needs one accessible cavity contour at every band. Try cylindrical filler.');
   const cavity=section([holes[0].slice().reverse()]);
   let accepted=null;
   for(let j=0;j<20;j++){
     let candidate=own(cavity.offset(-(gap+j*.5),'Miter'));
     if(previous)candidate=own(candidate.intersect(previous));
     if(candidate.isEmpty()||candidate.decompose().map(own).length!==1||own(disk.subtract(candidate)).area()>1e-5)break;
     const guard=extrude(own(candidate.offset(gap,'Miter')),lo-gap,hi+gap);
     attempts++;
     if(own(guard.intersect(master)).volume()<=tol){accepted=candidate;break;}
   }
   if(!accepted)throw Error('Adaptive filler could not preserve the requested clearance and upward removal path. Reduce depth/gap or use cylindrical filler.');
   const solid=extrude(accepted,lo,hi);solids.push(solid);
   profiles.push({bottomMm:lo,topMm:Math.min(hi,f.top),areaMm2:accepted.area()});
   previous=accepted;
 }
 const filler=own(M.union(solids));
 if(filler.isEmpty()||filler.decompose().map(own).length!==1||own(filler.intersect(master)).volume()>tol)throw Error('Adaptive filler failed connected-solid or overlap validation.');
 return {filler,metadata:{method:'nested-stepped-cavity',bands,stepMm:step,profiles:profiles.reverse(),guardGapMm:gap,guardOverlapToleranceMm3:tol,attempts,upwardNested:true,physicalFitVerified:false}};
}
