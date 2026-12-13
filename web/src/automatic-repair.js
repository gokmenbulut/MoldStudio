import {inspect,toSolid} from './geometry.js';
import {repairMesh} from './repair.js';

// No vertex movement, hole filling, voxelization or reconstructed surfaces.
// Remove exact duplicate/zero-area triangles and correct winding only.
// An unsuccessful attempt never replaces the source.
export function repairGrids(){return [];}
export function repairForMold(w,raw){
 const before=inspect(raw),r=repairMesh(raw,0),after=r.report.after;
 let validated=false;
 if(after.closed){try{const solid=toSolid(w,r.positions);solid.delete();validated=true;}catch{}}
 if(!validated||before.closed)return {positions:null,method:null,report:{baseline:before,selected:null}};
 return {positions:r.positions,method:'local',report:{baseline:before,selected:{repair:{...r.report,kernelValidated:true}}}};
}
