import {bounds,inspect,expandMesh,toSolid} from './geometry.js';

// Experimental surface voxelization, local closing, exterior flood fill and
// implicit surface extraction. Distances below compare raster support, not
// exact surface-to-surface Hausdorff distances. No original vertices moved.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function segment2(p,a,b){
 const v=sub(b,a),u=sub(p,a),l=dot(v,v),t=l?Math.max(0,Math.min(1,dot(u,v)/l)):0;
 return (u[0]-t*v[0])**2+(u[1]-t*v[1])**2+(u[2]-t*v[2])**2;
}
function triangle2(p,a,b,c){
 const u=sub(b,a),v=sub(c,a),d=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),du=dot(d,u),dv=dot(d,v),det=uu*vv-uv*uv;
 if(det>1e-14*Math.max(1,uu*vv)){
   const s=(du*vv-dv*uv)/det,t=(dv*uu-du*uv)/det;
   if(s>=0&&t>=0&&s+t<=1)return Math.max(0,(d[0]-s*u[0]-t*v[0])**2+(d[1]-s*u[1]-t*v[1])**2+(d[2]-s*u[2]-t*v[2])**2);
 }
 return Math.min(segment2(p,a,b),segment2(p,b,c),segment2(p,c,a));
}
export function voxelRemesh(w,raw,{factor,gridMm=1,closeSteps=1}={}){
 if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(gridMm)||gridMm<.25||gridMm>3||![0,1,2].includes(closeSteps))throw Error('Invalid voxel settings. Choose 0.25–3 mm grid and 0–2 closing steps.');
 const b=bounds(raw),before=inspect(raw);
 if(before.triangles>300000)throw Error('Voxel repair is limited to 300,000 source triangles.');
 const edge=gridMm/factor,origin=b.lo.map(x=>x-6*edge);
 if(b.size.some(x=>x/edge<2))throw Error('Voxel grid is too coarse for the model thickness.');
 const dims=b.size.map(x=>Math.ceil(x/edge)+13),[nx,ny,nz]=dims,plane=nx*ny,N=plane*nz;
 if(!Number.isSafeInteger(N)||N>1500000)throw Error('Voxel grid exceeds 1.5 million cells. Increase grid size or reduce model scale.');
 const index=(x,y,z)=>x+nx*y+plane*z;
 const coord=p=>[0,1,2].map(k=>(p[k]-origin[k])/edge);
 let work=0;
 function raster(mesh){
   const mask=new Uint8Array(N);
   for(let i=0;i<mesh.length;i+=9){
     const a=coord(mesh.subarray(i,i+3)),b=coord(mesh.subarray(i+3,i+6)),c=coord(mesh.subarray(i+6,i+9));
     const lo=a.map((v,k)=>Math.max(0,Math.ceil(Math.min(v,b[k],c[k])-.87))),hi=a.map((v,k)=>Math.min(dims[k]-1,Math.floor(Math.max(v,b[k],c[k])+.87)));
     work+=hi.reduce((n,x,k)=>n*Math.max(0,x-lo[k]+1),1);
     if(work>45000000)throw Error('Voxel raster work budget exceeded. Increase grid size or use conservative repair.');
     for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
       const i=index(x,y,z);if(!mask[i]&&triangle2([x,y,z],a,b,c)<=.750001)mask[i]=1;
     }
   }
   return mask;
 }
 const source=raster(raw),count=a=>a.reduce((n,v)=>n+(v?1:0),0);
 // A 6-neighbor morphological closing is explicitly bounded, with source
 // coverage preserved. Exterior connectivity is also 6-neighbor.
 function morph(mask,dilate){
   const out=new Uint8Array(N);
   for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
     const i=index(x,y,z),a=mask[i],b=mask[i-1],c=mask[i+1],d=mask[i-nx],e=mask[i+nx],f=mask[i-plane],g=mask[i+plane];
     out[i]=dilate?(a|b|c|d|e|f|g):(a&b&c&d&e&f&g);
   }
   return out;
 }
 let shell=source.slice();
 for(let i=0;i<closeSteps;i++)shell=morph(shell,true);
 for(let i=0;i<closeSteps;i++)shell=morph(shell,false);
 for(let i=0;i<N;i++)shell[i]|=source[i];
 const sourceCells=count(source),closedCells=count(shell),outside=new Uint8Array(N),queue=new Int32Array(N);
 let read=0,write=0;
 const push=i=>{if(!shell[i]&&!outside[i]){outside[i]=1;queue[write++]=i;}};
 push(0);
 while(read<write){
   const i=queue[read++],x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/plane);
   if(x>0)push(i-1);if(x<nx-1)push(i+1);if(y>0)push(i-nx);if(y<ny-1)push(i+nx);if(z>0)push(i-plane);if(z<nz-1)push(i+plane);
 }
 let interior=0;const filled=new Uint8Array(N);
 for(let i=0;i<N;i++){filled[i]=outside[i]?0:1;if(filled[i]&&!shell[i])interior++;}
 if(interior<8||interior<closedCells*.02)throw Error('Voxel closing found no meaningful enclosed interior. Large openings or very thin walls require a different repair.');
 const cell=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<nx&&y<ny&&z<nz?filled[index(x,y,z)]:0;
 // Trilinear positive-inside field over cell centers. Phase shift avoids
 // exact alignment with the reconstruction lattice at half-cell crossings.
 const field=p=>{
   const [x,y,z]=coord(p),a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=x-a,v=y-b,t=z-c;
   let sum=0;for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++)sum+=cell(a+i,b+j,c+k)*(i?u:1-u)*(j?v:1-v)*(k?t:1-t);
   return (sum-.5)*edge;
 };
 const phases=[[.173,.291,.367],[.413,.157,.239]];
 let solid,parts=[],verified,checkParts=[],positions,after,exportSimplifyMm=0,phaseIndex=0,volumeChangePercent=0,lastError='';
 try{
   for(let j=0;j<phases.length&&!verified;j++){
     const bb={min:origin.map((v,k)=>v+edge*phases[j][k]),max:origin.map((v,k)=>v+edge*(dims[k]-1))};
     solid=w.Manifold.levelSet(field,bb,edge*.8);
     if(solid.isEmpty()){lastError='Voxel reconstruction produced no solid.';solid.delete();solid=null;continue;}
     parts=solid.decompose();
     if(parts.length!==1){lastError='Voxel reconstruction has '+parts.length+' disconnected components; no components were discarded.';for(const p of parts)p.delete();parts=[];solid.delete();solid=null;continue;}
     const originalVolume=solid.volume();
     // Try bounded simplification before large dense export; never mutate
     // the input, discard a component, or accept a nonclosed triangle mesh.
     const candidates=solid.numTri()>250000?[.05,.1,.02,0]:[0,.01,.05,.1];
     for(const fraction of candidates){
       let candidate,check,components=[];
       try{
         candidate=fraction?solid.simplify(edge*fraction):solid;
         const p=expandMesh(candidate.getMesh()),q=inspect(p);
         if(!q.closed){lastError='Voxel reconstruction failed closed STL topology checks ('+q.degenerate+' degenerate, '+q.boundary+' open, '+q.nonmanifold+' non-manifold).';continue;}
         check=toSolid(w,p);components=check.decompose();
         if(components.length!==1){lastError='Exported voxel candidate is not one connected solid.';continue;}
         const change=100*Math.abs(check.volume()-originalVolume)/Math.max(originalVolume,1e-20);
         if(change>1){lastError='Voxel export simplification exceeded 1% volume change.';continue;}
         positions=p;after=q;verified=check;check=null;exportSimplifyMm=gridMm*fraction;phaseIndex=j;volumeChangePercent=change;break;
       }catch(e){lastError=String(e?.message||e);}
       finally{for(const p of components)p.delete();check?.delete();if(candidate&&candidate!==solid)candidate.delete();}
     }
     if(!verified){for(const p of parts)p.delete();parts=[];solid.delete();solid=null;}
   }
   if(!verified)throw Error(lastError||'Voxel reconstruction failed export validation.');
   const candidate=raster(positions);
   // Exact 6-neighbor grid distance up to two cells, in BOTH directions.
   // Counts measure surface raster coverage, not exact Euclidean distance.
   function coverage(a,b){
     const near=morph(morph(b,true),true);let total=0,far=0;
     for(let i=0;i<N;i++)if(a[i]){total++;if(!near[i])far++;}
     return {cells:total,farCells:far,farPercent:100*far/Math.max(1,total)};
   }
   const sourceToCandidate=coverage(source,candidate),candidateToSource=coverage(candidate,source);
   const nb=bounds(positions),boundsShiftMm=Math.max(...[0,1,2].flatMap(k=>[Math.abs(nb.lo[k]-b.lo[k]),Math.abs(nb.hi[k]-b.hi[k])]))*factor;
   if(sourceToCandidate.farPercent>5||candidateToSource.farPercent>10||boundsShiftMm>gridMm*2.5)throw Error('Voxel candidate exceeded raster coverage or bounds limits (source '+sourceToCandidate.farPercent.toFixed(2)+'%, candidate '+candidateToSource.farPercent.toFixed(2)+'%, bounds '+boundsShiftMm.toFixed(3)+' mm). Try finer grid or conservative repair.');
   return {positions,report:{before,after,kernelValidated:true,voxel:{gridMm,closeSteps,exportSimplifyMm,phaseIndex,volumeChangePercent,cells:N,sourceCells,closingAddedCells:closedCells-sourceCells,interiorCells:interior,sourceToCandidate,candidateToSource,boundsShiftMm,volumeMl:verified.volume()*factor**3/1000},warning:'Approximate reconstructed solid; raster coverage is not a surface-distance guarantee. Small features, internal cavities, thin walls and logos may change. Inspect against original before manufacturing.'}};
 }finally{for(const p of checkParts)p.delete();verified?.delete();for(const p of parts)p.delete();solid?.delete();}
}
