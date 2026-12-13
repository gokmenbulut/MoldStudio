import {registrationKeys} from './silicone-keys.js';
// Plan ordered vertical parting planes in centered assembly coordinates.
// No implicit change to the rigid outer shell seam.
// Project the actual transformed master onto a horizontal unit normal.
export function projectedRange(b,n,positions){
 let lo=Infinity,hi=-Infinity;
 if(positions){for(let i=0;i<positions.length;i+=3){const v=n[0]*positions[i]+n[1]*positions[i+1];lo=Math.min(lo,v);hi=Math.max(hi,v);}}
 else{for(const x of [b.lo[0],b.hi[0]])for(const y of [b.lo[1],b.hi[1]]){const v=n[0]*x+n[1]*y;lo=Math.min(lo,v);hi=Math.max(hi,v);}}
 return [lo,hi];
}
export function partingPlan(b,s,positions){
 const count=s.siliconeCount,angle=s.siliconeAxis==='x'?0:s.siliconeAxis==='y'?90:s.siliconeAngle;
 if(!Number.isFinite(angle)||angle<0||angle>=180)throw Error('Parting angle must be 0 to less than 180 degrees.');
 const rad=angle*Math.PI/180,normal=angle===0?[1,0,0]:angle===90?[0,1,0]:[Math.cos(rad),Math.sin(rad),0];
 const tangent=[-normal[1],normal[0],0],axis=angle===0?0:angle===90?1:null;
 const [lo,hi]=projectedRange(b,normal,positions),span=hi-lo;
 if(count===1)return {axis,angle,normal,tangent,lo,hi,span,cuts:[],planes:[]};
 if(!(span>0))throw Error('Silicone parting requires nonzero projected master width.');
 const shifts=Array.from({length:count-1},(_,i)=>s['siliconePlane'+(i+1)+'Shift']??0);
 if(!Number.isFinite(s.siliconeShift)||shifts.some(v=>!Number.isFinite(v)||Math.abs(v)>30))throw Error('Invalid individual silicone parting plane shift.');
 const planes=shifts.map((shift,i)=>{
   const delta=s['siliconePlane'+(i+1)+'Angle']??0;
   if(!Number.isFinite(delta)||Math.abs(delta)>15)throw Error('Invalid individual parting plane angle.');
   const a=angle+delta,r=a*Math.PI/180,n=delta===0?normal:[Math.cos(r),Math.sin(r),0],u=[-n[1],n[0],0];
   const [l,h]=delta===0?[lo,hi]:projectedRange(b,n,positions),width=h-l;
   const cut=l+width*((i+1)/count+(s.siliconeShift+shift)/100);
   if(!(width>0)||cut<=l+1||cut+s.dividerThickness>=h-1)throw Error('Silicone parting planes must stay ordered and leave room for the divider: sufficient master-edge clearance required.');
   return {angle:a,angleOffsetDeg:delta,axis:delta===0?axis:null,normal:n,tangent:u,lo:l,hi:h,span:width,cut};
 });
 const cuts=planes.map(p=>p.cut),independent=planes.some(p=>p.angleOffsetDeg!==0);
 const plan={axis,angle,normal,tangent,lo,hi,span,cuts,planes,independent};
 // Conservative preview envelope; exact silicone AABB is rechecked below.
 const pad=s.clearance+s.wall+3;
 validatePlaneSeparation(plan,{lo:[b.lo[0]-pad,b.lo[1]-pad,0],hi:[b.hi[0]+pad,b.hi[1]+pad,b.hi[2]+s.top]},s.dividerThickness);
 return plan;
}

// Adjacent planes must have a positive ordered gap across the entire
// envelope, not just at the center. Project onto the common tangent;
// solve each plane for its coordinate along the common normal.
export function validatePlaneSeparation(plan,b,thickness){
 const [lo,hi]=projectedRange(b,plan.tangent);
 const at=(p,t)=>{const a=p.normal[0]*plan.normal[0]+p.normal[1]*plan.normal[1],u=p.normal[0]*plan.tangent[0]+p.normal[1]*plan.tangent[1];return {x:(p.cut-u*t)/a,divider:thickness/a};};
 for(let i=1;i<plan.planes.length;i++)for(const t of [lo,hi]){
   const a=at(plan.planes[i-1],t),b=at(plan.planes[i],t);
   if(b.x-a.x<=a.divider+1)throw Error('Silicone parting planes must stay ordered and leave room for the divider across the full mold width.');
 }
}

// Temporary rigid dams occupy the NEXT region only. Their exact nominal
// shape is a thin slab of the silicone volume, not a reconstruction of the
// master. They must be separately fixtured/sealed and manually removed.
// Reference parts describe the eventual zero-gap silicone assembly.
export function siliconeParting(w,silicone,master,b,s,own,positions){
 const M=w.Manifold,plan=partingPlan(b,s,positions),tol=.002;
 const box=silicone.boundingBox();validatePlaneSeparation(plan,{lo:box.min,hi:box.max},s.dividerThickness);
 const hit=(a,b)=>own(a.intersect(b)).volume();
 const volumes=[],regions=[],dams=[],stages=[],keys=[];
 const validParts=(solid,label)=>{
   const parts=solid.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6);
   if(!parts.length||parts.some(p=>p.volume()<.001))throw Error(label+' has an empty or tiny component.');
   if(Math.abs(parts.reduce((v,p)=>v+p.volume(),0)-solid.volume())>tol)throw Error(label+' lost material.');
   return parts;
 };
 let rest=silicone;
 for(const [i,cut] of plan.cuts.entries()){
   const plane=plan.planes[i];
   let [next,previous]=rest.splitByPlane(plane.normal,cut).map(own);
   if(s.siliconeKeys){
     const result=registrationKeys(w,plan.independent?rest:silicone,previous,next,plane,cut,s,own);
     previous=result.previous;next=result.next;
     keys.push(...result.keys.map(k=>({...k,interface:i+1,maleRegion:i+1,femaleRegion:i+2})));
   }
   const p=validParts(previous,'Silicone region '+(i+1));
   if(p.length!==1)throw Error('Silicone region '+(i+1)+' is disconnected. Adjust parting planes or choose fewer regions.');
   regions.push({name:'morph-silicone-region-'+(i+1),solid:p[0]});
   // Require the divider to cross the master, not merely split an outer
   // annulus. This is a geometric check, not a demolding assessment.
   const [ahead,behind]=master.splitByPlane(plane.normal,cut).map(own);
   if(ahead.volume()<tol||behind.volume()<tol)throw Error('Parting plane does not cross the master.');
   const [beyond,dam]=next.splitByPlane(plane.normal,cut+s.dividerThickness).map(own);
   if(beyond.volume()<tol)throw Error('Divider consumes the next silicone region.');
   const components=validParts(dam,'Temporary divider '+(i+1));
   if(components.length>8)throw Error('Divider has too many disconnected pieces. Adjust planes.');
   const names=[];
   for(const [j,solid] of components.entries()){
     const name='morph-divider-'+(i+1)+'-'+(j+1);
     if(hit(solid,master)>tol||hit(solid,p[0])>tol)throw Error('Divider intersects master or current pour.');
     dams.push({name,solid,purpose:'temporary-divider',stage:i+1});names.push(name);
   }
   stages.push({pourRegion:i+1,temporaryDividers:names,removeBeforeNextPour:true});
   rest=next;
 }
 const final=validParts(rest,'Final silicone region');
 if(final.length!==1)throw Error('Final silicone region is disconnected. Adjust planes or choose fewer regions.');
 regions.push({name:'morph-silicone-region-'+s.siliconeCount,solid:final[0]});
 stages.push({pourRegion:s.siliconeCount,temporaryDividers:[],removeBeforeNextPour:false});
 for(const r of regions)volumes.push(r.solid.volume()/1000);
 const total=regions.reduce((v,r)=>v+r.solid.volume(),0);
 if(Math.abs(total-silicone.volume())>Math.max(tol,silicone.volume()*1e-7))throw Error('Silicone region volumes do not sum to the original cavity.');
 for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++)if(hit(regions[i].solid,regions[j].solid)>tol)throw Error('Silicone regions overlap.');
 for(let i=0;i<dams.length;i++)for(let j=i+1;j<dams.length;j++)if(hit(dams[i].solid,dams[j].solid)>tol)throw Error('Temporary dividers overlap.');
 return {regions,dams,report:{axis:s.siliconeAxis,angleDeg:plan.angle,normal:plan.normal,independentAngles:plan.independent,planes:plan.planes.map(p=>({angleDeg:p.angle,angleOffsetDeg:p.angleOffsetDeg,normal:p.normal,cutMm:p.cut,projectedWidthMm:p.span})),projectedMasterWidthMm:plan.span,cutsMm:plan.cuts,sharedShiftPercent:s.siliconeShift,individualShiftPercent:plan.cuts.map((_,i)=>s['siliconePlane'+(i+1)+'Shift']??0),count:s.siliconeCount,dividerThicknessMm:s.dividerThickness,regionVolumesMl:volumes,stages,temporaryDividerCount:dams.length,registrationKeys:keys,nominalFit:true,warning:'Sequential pour concept: each rigid divider occupies the unpoured side of its boundary. Fixture and seal the divider manually, pour the current region, cure, remove divider, apply compatible release between cured and fresh silicone, then pour the next region. Final silicone references intentionally overlap temporary divider positions in different stages. Optional tapered keys are formed by recesses in the temporary divider; their final mating surfaces are nominal zero-gap silicone geometry. No verified divider extraction, printed tolerance, actual leakage, or demolding guarantee. Inspect physical access and validate with a small test before use.'}};
}
