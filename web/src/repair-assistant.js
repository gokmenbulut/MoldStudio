import {bounds,inspect,toSolid} from './geometry.js';
import {repairMesh} from './repair.js';
import {stitchTJunctions} from './stitch.js';
import {patchSmallHoles} from './holes.js';

export function repairCandidate(raw,input,w){
 const result=repairMesh(raw,input.tolerance);
 if(input.seamTolerance>0){
   const stitch=stitchTJunctions(result.positions,input.seamTolerance);
   result.positions=stitch.positions;result.report.seams=stitch.report;result.report.after=stitch.report.after;result.report.warning=stitch.report.warning;
 }
 if(input.maxHoleDiameter>0){
   const patch=patchSmallHoles(result.positions,input.maxHoleDiameter,!!input.concaveHoles);
   result.positions=patch.positions;result.report.holes=patch.report;result.report.after=patch.report.after;result.report.warning=patch.report.warning;
 }
 result.report.kernelValidated=false;
 if(result.report.after.closed&&w){
   let solid;
   try{solid=toSolid(w,result.positions);result.report.kernelValidated=true;}
   catch(e){result.report.kernelError=String(e?.message||e);}
   finally{solid?.delete();}
 }
 return result;
}
const metrics=['boundary','nonmanifold','winding','degenerate'];
const total=q=>metrics.reduce((n,k)=>n+q[k],0);
export const repairProfiles=[
 {name:'Cleanup only',weldMm:0,seamMm:0,holeMm:0},
 {name:'Precision',weldMm:.005,seamMm:.001,holeMm:.5},
 {name:'Seam-first',weldMm:0,seamMm:.001,holeMm:1},
 {name:'Balanced',weldMm:.01,seamMm:.01,holeMm:1}
];
// Compare only bounded presets. No reconstruction and no claim of surface
// fidelity; rank topology, not geometric similarity. No source mutation.
export function suggestRepair(raw,current,factor,w){
 if(!Number.isFinite(factor)||factor<=0)throw Error('Confirm source units and scale first.');
 const b=bounds(raw),before=inspect(raw),baseline=inspect(current||raw),maxSize=Math.max(...b.size);
 if(raw.length/9>300000)throw Error('Automatic repair comparison is limited to 300,000 triangles; use manual repair.');
 const attempts=[];let best=null;
 for(const profile of repairProfiles){
   const input={tolerance:Math.min(profile.weldMm/factor,maxSize*.02),seamTolerance:Math.min(profile.seamMm/factor,maxSize*.001),maxHoleDiameter:Math.min(profile.holeMm/factor,maxSize*.1),concaveHoles:true};
   const actual={weldMm:input.tolerance*factor,seamMm:input.seamTolerance*factor,holeMm:input.maxHoleDiameter*factor};
   try{
     const r=repairCandidate(raw,input,w),q=r.report.after,bb=bounds(r.positions);
     const shift=Math.max(...[0,1,2].flatMap(k=>[Math.abs(bb.lo[k]-b.lo[k]),Math.abs(bb.hi[k]-b.hi[k])]))*factor;
     const eligible=metrics.every(k=>q[k]<=baseline[k]&&q[k]<=before[k])&&shift<=actual.weldMm+1e-5&&(total(q)<total(baseline)||(q.closed&&!baseline.closed&&r.report.kernelValidated));
     attempts.push({name:profile.name,...actual,after:q,kernelValidated:r.report.kernelValidated,eligible,boundsShiftMm:shift});
     if(!eligible)continue;
     const rank=(r.report.kernelValidated?0:1);
     if(!best||rank<best.rank||rank===best.rank&&total(q)<total(best.report.after))best={...r,rank,profile:profile.name,actual,boundsShiftMm:shift};
   }catch(e){attempts.push({name:profile.name,...actual,eligible:false,error:String(e?.message||e)});}
 }
 return {positions:best?.positions||null,report:{baseline,original:before,attempts,selected:best?{profile:best.profile,...best.actual,boundsShiftMm:best.boundsShiftMm,repair:best.report}:null,warning:'Topology ranking only. Review fine details, especially logos and thin surfaces. Applying a suggestion is optional; the original is retained.'}};
}
