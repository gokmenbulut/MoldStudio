import {projectedRows} from './projection.js';

// Conservative triangle-soup projection, independent of topology and normals.
// Candidate sweep footprints contain the entire projection and meet a straight
// central parting line in every occupied strip. This avoids inward-facing
// pockets in the direction of rigid shell removal. No source mesh is altered.
export function sweepFootprint(master,resolution){
 const p=projectedRows(master,resolution);
 const grid=p.step,rows=new Map();
 for(const poly of p.polygons){
   const y=poly[0][1],key=Math.round(y/grid),lo=poly[0][0],hi=poly[1][0];
   const r=rows.get(key);if(r){r.lo=Math.min(r.lo,lo);r.hi=Math.max(r.hi,hi);}
   else rows.set(key,{lo,hi});
 }
 const keys=[...rows.keys()].sort((a,b)=>a-b);
 const lo=keys[0],hi=keys.at(-1),polygons=[];let area=0;
 // Bridge intervening empty strips along the central parting line only.
 // A full cell on both sides of the plane makes the cavity continuous.
 for(let k=lo;k<=hi;k++){
   const r=rows.get(k),x0=Math.min(r?.lo??0,-grid),x1=Math.max(r?.hi??0,grid),y0=k*grid,y1=(k+1)*grid;
   polygons.push([[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);area+=(x1-x0)*grid;
 }
 return {...p,polygons,sweepArea:area,originalPolygons:p.polygons};
}
export function quarterTurn(raw,inverse=false){
 const p=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i+=3){p[i]=inverse?raw[i+1]:-raw[i+1];p[i+1]=inverse?-raw[i]:raw[i];p[i+2]=raw[i+2];}
 return p;
}
export function selectFootprint(master,resolution){
 const a=sweepFootprint(master,resolution),rotated=quarterTurn(master),b=sweepFootprint(rotated,resolution);
 return b.sweepArea<a.sweepArea-1e-6?{master:rotated,footprint:b,rotated:true,axis:'y',candidates:[a.sweepArea,b.sweepArea]}:{master,footprint:a,rotated:false,axis:'x',candidates:[a.sweepArea,b.sweepArea]};
}
