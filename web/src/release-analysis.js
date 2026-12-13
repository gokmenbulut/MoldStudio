// Directional draft/occlusion screening of the master, not a mold motion
// simulation. All faces contribute to area totals; only a bounded subset of
// forward-facing centroids is ray-tested against all projected triangles.
export function releaseAnalysis(p,{direction='+Z',draftDeg=3,maxSamples=4096,maxWork=8000000}={}){
 if(!['+X','-X','+Y','-Y','+Z','-Z'].includes(direction)||!Number.isFinite(draftDeg)||draftDeg<0||draftDeg>30||!Number.isInteger(maxSamples)||maxSamples<1||maxSamples>4096||!Number.isInteger(maxWork)||maxWork<1||maxWork>8000000)throw Error('Invalid release analysis settings.');
 if(!p.length||p.length%9||p.length/9>200000)throw Error('Release analysis requires 1–200,000 triangles; optimize a copy for larger models.');
 const axis='XYZ'.indexOf(direction[1]),sign=direction[0]==='+'?1:-1,u=(axis+1)%3,v=(axis+2)%3,N=48,n=p.length/9;
 let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity,minD=Infinity,maxD=-Infinity;
 for(let i=0;i<p.length;i+=3){
   if(!Number.isFinite(p[i])||!Number.isFinite(p[i+1])||!Number.isFinite(p[i+2]))throw Error('Non-finite release analysis coordinates.');
   minU=Math.min(minU,p[i+u]);maxU=Math.max(maxU,p[i+u]);minV=Math.min(minV,p[i+v]);maxV=Math.max(maxV,p[i+v]);minD=Math.min(minD,p[i+axis]);maxD=Math.max(maxD,p[i+axis]);
 }
 const du=(maxU-minU)/N,dv=(maxV-minV)/N;
 if(!(du>0&&dv>0&&maxD>minD))throw Error('Release analysis requires nonzero 3D dimensions.');
 const eps=Math.max(1e-6,(maxD-minD)*1e-7),threshold=Math.sin(draftDeg*Math.PI/180),grid=Array.from({length:N*N},()=>[]),forward=[];
 const cell=(x,l,d)=>Math.max(0,Math.min(N-1,Math.floor((x-l)/d)));
 let work=0,totalArea=0,backArea=0,lowDraftArea=0,forwardArea=0,degenerate=0;
 const consume=()=>{if(++work>maxWork)throw Error('Release analysis work budget exceeded. Optimize a copy or select another direction.');};
 for(let i=0;i<p.length;i+=9){
   const ax=p[i+u],ay=p[i+v],az=p[i+axis]*sign,bx=p[i+3+u],by=p[i+3+v],bz=p[i+3+axis]*sign,cx=p[i+6+u],cy=p[i+6+v],cz=p[i+6+axis]*sign;
   const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
   const area2=Math.hypot((by-ay)*(cz-az)-(cy-ay)*(bz-az),(bz-az)*(cx-ax)-(cz-az)*(bx-ax),det);
   if(!(area2>0)){degenerate++;continue;}
   const area=area2/2,dot=sign*det/area2;totalArea+=area;
   if(dot< -1e-8)backArea+=area;
   else if(dot>1e-8){forwardArea+=area;forward.push(i);}
   if(Math.abs(dot)<=threshold+1e-8)lowDraftArea+=area;
   if(Math.abs(det)<=area2*1e-10)continue;
   for(let y=cell(Math.min(ay,by,cy),minV,dv);y<=cell(Math.max(ay,by,cy),minV,dv);y++)
     for(let x=cell(Math.min(ax,bx,cx),minU,du);x<=cell(Math.max(ax,bx,cx),minU,du);x++){consume();grid[y*N+x].push(i);}
 }
 if(!(totalArea>0))throw Error('Release analysis has no nondegenerate surface.');
 const samples=Math.min(maxSamples,forward.length),overlay=[];
 let occluded=0;
 for(let k=0;k<samples;k++){
   const i=forward[Math.floor((k+.5)*forward.length/samples)],x=(p[i+u]+p[i+3+u]+p[i+6+u])/3,y=(p[i+v]+p[i+3+v]+p[i+6+v])/3,z=sign*(p[i+axis]+p[i+3+axis]+p[i+6+axis])/3;
   let blocked=false;
   for(const j of grid[cell(y,minV,dv)*N+cell(x,minU,du)]){
     consume();if(j===i)continue;
     const ax=p[j+u],ay=p[j+v],bx=p[j+3+u],by=p[j+3+v],cx=p[j+6+u],cy=p[j+6+v],det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
     if(!det)continue;
     const a=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det,b=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det;
     if(a< -1e-8||b< -1e-8||a+b>1+1e-8)continue;
     const hit=sign*(p[j+axis]+a*(p[j+3+axis]-p[j+axis])+b*(p[j+6+axis]-p[j+axis]));
     if(hit>z+eps){blocked=true;break;}
   }
   if(blocked){occluded++;for(let j=i;j<i+9;j++)overlay.push(p[j]);}
 }
 return {positions:new Float32Array(overlay),report:{direction,draftDeg,triangles:n,degenerate,totalAreaMm2:totalArea,backFacingAreaPercent:100*backArea/totalArea,lowDraftAreaPercent:100*lowDraftArea/totalArea,forwardFacingAreaPercent:100*forwardArea/totalArea,forwardFaces:forward.length,sampledFaces:samples,occludedSamples:occluded,occludedSamplePercent:samples?100*occluded/samples:null,work,certified:false}};
}
