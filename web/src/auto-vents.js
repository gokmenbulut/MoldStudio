// Sample the upward-visible cavity surface in the already transformed mm
// coordinates. This is a geometric high-point heuristic, not a flow solver.
// The caller validates every proposed vertical gate with solid Booleans.
export function ventCandidates(master,b,splitZ,{resolution=33,maxWork=4000000}={}){
 if(!Number.isInteger(resolution)||resolution<5||resolution>65||!Number.isInteger(maxWork)||maxWork<1||maxWork>4000000)throw Error('Invalid automatic vent sampling budget.');
 const dx=(b.hi[0]-b.lo[0])/resolution,dy=(b.hi[1]-b.lo[1])/resolution;
 if(!(dx>0&&dy>0))throw Error('Automatic vents require a nonzero cavity footprint.');
 const h=new Float64Array(resolution*resolution).fill(-Infinity);
 let work=0;
 for(let i=0;i<master.length;i+=9){
   const ax=master[i],ay=master[i+1],az=master[i+2],bx=master[i+3],by=master[i+4],bz=master[i+5],cx=master[i+6],cy=master[i+7],cz=master[i+8];
   if(Math.max(az,bz,cz)<=splitZ)continue;
   const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
   if(Math.abs(det)<1e-12)continue;
   const minX=Math.max(0,Math.ceil((Math.min(ax,bx,cx)-b.lo[0])/dx-.5-1e-9)),maxX=Math.min(resolution-1,Math.floor((Math.max(ax,bx,cx)-b.lo[0])/dx-.5+1e-9));
   const minY=Math.max(0,Math.ceil((Math.min(ay,by,cy)-b.lo[1])/dy-.5-1e-9)),maxY=Math.min(resolution-1,Math.floor((Math.max(ay,by,cy)-b.lo[1])/dy-.5+1e-9));
   for(let j=minY;j<=maxY;j++)for(let k=minX;k<=maxX;k++){
     if(++work>maxWork)throw Error('Automatic vent sampling work budget exceeded. Simplify a copy or use manual vents.');
     const x=b.lo[0]+(k+.5)*dx,y=b.lo[1]+(j+.5)*dy;
     const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det,v=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det;
     if(u< -1e-8||v< -1e-8||u+v>1+1e-8)continue;
     const z=az+u*(bz-az)+v*(cz-az);
     if(z>splitZ)h[j*resolution+k]=Math.max(h[j*resolution+k],z);
   }
 }
 const candidates=[];
 for(let j=0;j<resolution;j++)for(let k=0;k<resolution;k++){
   const z=h[j*resolution+k];if(!Number.isFinite(z))continue;
   let peak=true;
   for(let y=Math.max(0,j-1);y<=Math.min(resolution-1,j+1);y++)for(let x=Math.max(0,k-1);x<=Math.min(resolution-1,k+1);x++)if(h[y*resolution+x]>z+1e-5)peak=false;
   candidates.push({x:b.lo[0]+(k+.5)*dx,y:b.lo[1]+(j+.5)*dy,z,peak});
 }
 // Stable deterministic ranking. Prefer local highs, then elevation, then
 // separation from the already placed pour/vent openings within a plateau.
 return {candidates,gridMm:[dx,dy],work,resolution};
}
export function rankVentCandidates(candidates,channels,r,spacing,strategy='height'){
 if(!['height','spread'].includes(strategy))throw Error('Invalid automatic vent sampling settings.');
 return candidates.filter(p=>channels.every(c=>Math.hypot(p.x-c.x,p.y-c.y)>Math.max(spacing,(c.clearanceRadius??c.r)+r+.5)))
   .map(p=>({...p,distance:Math.min(...channels.map(c=>Math.hypot(p.x-c.x,p.y-c.y)))}))
   .sort((a,b)=>Number(b.peak)-Number(a.peak)||(strategy==='spread'?b.distance-a.distance||b.z-a.z:b.z-a.z||b.distance-a.distance)||a.x-b.x||a.y-b.y);
}
