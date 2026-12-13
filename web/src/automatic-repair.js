import {bounds,inspect} from './geometry.js';
import {suggestRepair} from './repair-assistant.js';
import {voxelRemesh} from './voxel-remesh.js';

// First try original-vertex-preserving cleanup. Reconstruction is a separate,
// approximate candidate, never an automatic replacement without consent.
export function repairGrids(size){
 const min=Math.min(...size);
 return [.25,.35,.5,.75,1,1.25,1.5,2,2.5,3].filter(g=>
   min/g>=4&&size.reduce((n,x)=>n*(Math.ceil(x/g)+13),1)<=1500000);
}
export function repairForMold(w,raw){
 const before=inspect(raw);
 let local=null,localError='';
 try{local=suggestRepair(raw,raw,1,w);}catch(e){localError=String(e?.message||e);}
 if(local?.positions&&local.report.selected?.repair.after.closed&&local.report.selected.repair.kernelValidated)
   return {...local,method:'local'};
 const attempts=[],grids=repairGrids(bounds(raw).size);
 // Prefer the finest eligible resolution; no unbounded retry loop.
 for(const gridMm of grids.slice(0,3)){
   try{
     const r=voxelRemesh(w,raw,{factor:1,gridMm,closeSteps:1});
     if(!r.report.after.closed||!r.report.kernelValidated||r.report.after.triangles>300000)throw Error('Reconstruction exceeds mesh limits.');
     return {positions:r.positions,method:'voxel',report:{baseline:before,selected:{repair:r.report},attempts,warning:r.report.warning}};
   }catch(e){attempts.push({gridMm,error:String(e?.message||e)});}
 }
 if(local?.positions)return {...local,method:'local',voxelAttempts:attempts};
 return {positions:null,method:null,report:{baseline:before,attempts,localError}};
}
