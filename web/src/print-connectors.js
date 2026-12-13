// Two loose alignment dowels for one adjacent pair of final print pieces. Both sockets are blind:
// the entire guarded socket must lie inside the original half. No geometry
// is added outside the source tooling and the original mold stays unchanged.
export function printConnectors({M,s,negative,positive,axis,coordinate,own}){
 const radius=s.printPinRadius,fit=s.printPinClearance,depth=s.printPinDepth,guard=radius+fit+.5,tol=.002;
 const u=(axis+1)%3,v=(axis+2)%3,a=negative.boundingBox(),b=positive.boundingBox();
 const range=k=>[Math.max(a.min[k],b.min[k])+guard,Math.min(a.max[k],b.max[k])-guard];
 const ru=range(u),rv=range(v);
 if(ru[1]<ru[0]||rv[1]<rv[0])throw Error('Insufficient split-face material for alignment dowels.');
 const points=([lo,hi])=>{const n=Math.min(33,Math.max(2,Math.ceil((hi-lo)/.75)+1));return Array.from({length:n},(_,i)=>lo+(hi-lo)*i/(n-1));};
 const positions=points(ru).flatMap(x=>points(rv).map(y=>[x,y]));
 const edge=([x,y])=>Math.min(x-ru[0],ru[1]-x,y-rv[0],rv[1]-y);
 positions.sort((p,q)=>edge(p)-edge(q)||p[0]-q[0]||p[1]-q[1]);
 const cylinder=(p,lo,hi,r,allocate)=>{
   const loc=[0,0,0];loc[axis]=lo;loc[u]=p[0];loc[v]=p[1];
   const raw=allocate(M.cylinder(hi-lo,r,r,32));
   const oriented=axis===2?raw:allocate(raw.rotate(axis===0?[0,90,0]:[-90,0,0]));
   return allocate(oriented.translate(loc));
 };
 let left=negative,right=positive,attempts=0;
 const pins=[],sockets=[],metadata=[];
 const valid=(half,guardSolid,allocate)=>allocate(guardSolid.subtract(half)).volume()<=tol;
 for(let count=0;count<2;count++){
   if(count)positions.sort((p,q)=>Math.hypot(q[0]-metadata[0].centerMm[u],q[1]-metadata[0].centerMm[v])-Math.hypot(p[0]-metadata[0].centerMm[u],p[1]-metadata[0].centerMm[v]));
   let chosen=false;
   for(const p of positions){
     if(metadata.some(m=>Math.hypot(p[0]-m.centerMm[u],p[1]-m.centerMm[v])<2*guard+1))continue;
     if(++attempts>256)break;
     // Keep only successful sockets, pins and replacement halves. Each
     // rejected candidate and its temporary Boolean solids is freed at
     // once, rather than retaining hundreds of WASM objects per cut.
     const scratch=[],allocate=x=>(scratch.push(x),x),retain=new Set();
     try{
       const gl=cylinder(p,coordinate-depth-.5,coordinate,guard,allocate),gr=cylinder(p,coordinate,coordinate+depth+.5,guard,allocate);
       if(!valid(left,gl,allocate)||!valid(right,gr,allocate))continue;
       const sl=cylinder(p,coordinate-depth,coordinate+.01,radius+fit,allocate),sr=cylinder(p,coordinate-.01,coordinate+depth,radius+fit,allocate);
       const pin=cylinder(p,coordinate-depth+fit,coordinate+depth-fit,radius,allocate);
       const nextL=allocate(left.subtract(sl)),nextR=allocate(right.subtract(sr));
       if(nextL.decompose().map(allocate).length!==1||nextR.decompose().map(allocate).length!==1)continue;
       if(allocate(nextL.intersect(pin)).volume()>tol||allocate(nextR.intersect(pin)).volume()>tol)continue;
       const center=[0,0,0];center[axis]=coordinate;center[u]=p[0];center[v]=p[1];
       for(const solid of [sl,sr,pin,nextL,nextR]){retain.add(solid);own(solid);}
       pins.push(pin);sockets.push(sl,sr);metadata.push({centerMm:center,axis:'XYZ'[axis],pinDiameterMm:2*radius,socketDiameterMm:2*(radius+fit),socketDepthMm:depth,pinLengthMm:2*(depth-fit),radialClearanceMm:fit,guardLandMm:.5});
       left=nextL;right=nextR;chosen=true;break;
     }finally{for(const solid of scratch.reverse())if(!retain.has(solid))solid.delete();}
   }
   if(!chosen)throw Error('Could not place two guarded blind alignment dowels. Increase wall or base thickness, reduce pin size, or disable connectors.');
 }
 return {negative:left,positive:right,pins,sockets,metadata,attempts};
}
