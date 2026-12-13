import {registrationKeys} from './silicone-keys.js';
// Plan parallel vertical parting planes in centered assembly coordinates.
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
 if(count===1)return {axis,angle,normal,tangent,lo,hi,span,cuts:[]};
 if(!(span>0))throw Error('Silicone parting requires nonzero projected master width.');
 const shifts=Array.from({length:count-1},(_,i)=>s['siliconePlane'+(i+1)+'Shift']??0);
 if(!Number.isFinite(s.siliconeShift)||shifts.some(v=>!Number.isFinite(v)||Math.abs(v)>30))throw Error('Invalid individual silicone parting plane shift.');
 const cuts=shifts.map((v,i)=>lo+span*((i+1)/count+(s.siliconeShift+v)/100));
 if(cuts[0]<=lo+1||cuts.at(-1)+s.dividerThickness>=hi-1||cuts.some((v,i)=>i>0&&v-cuts[i-1]<=s.dividerThickness+1))
   throw Error('Silicone parting planes must stay ordered and leave room for the divider: more than '+(s.dividerThickness+1).toFixed(2)+' mm between adjacent planes and sufficient master-edge clearance.');
 return {axis,angle,normal,tangent,lo,hi,span,cuts};
}

// Temporary rigid dams occupy the NEXT region only. Their exact nominal
// shape is a thin slab of the silicone volume, not a reconstruction of the
// master. They must be separately fixtured/sealed and manually removed.
// Reference parts describe the eventual zero-gap silicone assembly.
export function siliconeParting(w,silicone,master,b,s,own,positions){
 const M=w.Manifold,plan=partingPlan(b,s,positions),tol=.002;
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
   let [next,previous]=rest.splitByPlane(plan.normal,cut).map(own);
   if(s.siliconeKeys){
     const result=registrationKeys(w,silicone,previous,next,plan,cut,s,own);
     previous=result.previous;next=result.next;
     keys.push(...result.keys.map(k=>({...k,interface:i+1,maleRegion:i+1,femaleRegion:i+2})));
   }
   const p=validParts(previous,'Silicone region '+(i+1));
   if(p.length!==1)throw Error('Silicone region '+(i+1)+' is disconnected. Adjust parting planes or choose fewer regions.');
   regions.push({name:'morph-silicone-region-'+(i+1),solid:p[0]});
   // Require the divider to cross the master, not merely split an outer
   // annulus. This is a geometric check, not a demolding assessment.
   const [ahead,behind]=master.splitByPlane(plan.normal,cut).map(own);
   if(ahead.volume()<tol||behind.volume()<tol)throw Error('Parting plane does not cross the master.');
   const [beyond,dam]=next.splitByPlane(plan.normal,cut+s.dividerThickness).map(own);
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
 return {regions,dams,report:{axis:s.siliconeAxis,angleDeg:plan.angle,normal:plan.normal,projectedMasterWidthMm:plan.span,cutsMm:plan.cuts,sharedShiftPercent:s.siliconeShift,individualShiftPercent:plan.cuts.map((_,i)=>s['siliconePlane'+(i+1)+'Shift']??0),count:s.siliconeCount,dividerThicknessMm:s.dividerThickness,regionVolumesMl:volumes,stages,temporaryDividerCount:dams.length,registrationKeys:keys,nominalFit:true,warning:'Sequential pour concept: each rigid divider occupies the unpoured side of its boundary. Fixture and seal the divider manually, pour the current region, cure, remove divider, apply compatible release between cured and fresh silicone, then pour the next region. Final silicone references intentionally overlap temporary divider positions in different stages. Optional tapered keys are formed by recesses in the temporary divider; their final mating surfaces are nominal zero-gap silicone geometry. No verified divider extraction, printed tolerance, actual leakage, or demolding guarantee. Inspect physical access and validate with a small test before use.'}};
}
