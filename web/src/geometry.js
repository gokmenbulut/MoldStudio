// Geometry operates on raw triangle positions (Z up, millimetres).
import {ventCandidates,rankVentCandidates} from './auto-vents.js';
export const defaults={shape:'rect',mode:'box',clearance:10,wall:3,floor:3,bottom:0,top:10,density:1.15,scale:1,rx:0,ry:0,rz:0,split:0.5,pinRadius:2.5,pinHeight:4,pinFit:0.3,pourRadius:3,pourX:0,pourY:0,ventRadius:0,ventX:0,ventY:0,autoVents:false,autoVentCount:2,autoVentRadius:.8,autoVentStrategy:'height',autoVentGrid:33,envelope:false,profileResolution:1,profileBolts:false,fillerRadius:0,fillerDepth:0,fillerGap:5,fillerX:0,fillerY:0,bridgeGap:8,vesselMounts:false,vesselGasket:false,mountDiameter:4,mountClearance:0.25,vesselSeamBolts:false,vesselSeamGasket:false,morphStep:4,morphClips:false,morphClipKeepers:false,morphClipFit:.3,morphClipSpacing:28,morphDetail:'convex',morphGrid:1,siliconeCount:1,siliconeAxis:'x',siliconeAngle:45,siliconeShift:0,siliconePlane1Shift:0,siliconePlane2Shift:0,siliconePlane3Shift:0,siliconePlane1Angle:0,siliconePlane2Angle:0,siliconePlane3Angle:0,dividerThickness:1.5,siliconeKeys:false,siliconeKeyRadius:2,siliconeKeyDepth:.8,siliconeKeyCount:2,morphBaseBolts:false,morphBaseAlignment:false,morphBaseLock:false,morphLockRadius:1.5,morphLockFit:.25,morphAlignRadius:.6,morphAlignDepth:1.5,morphAlignClearance:.15,morphBaseGasket:false,morphSeamGasket:false,morphGasketWidth:1,morphGasketDepth:.6,morphBoltDiameter:4,morphBoltClearance:.25,morphReference:true,printBedEnabled:false,printBedX:220,printBedY:220,printBedZ:250,printBedMargin:2,printConnectors:false,printPinRadius:.7,printPinDepth:2,printPinClearance:.2,siliconeShrinkPct:0,castShrinkPct:0,fillerAdaptive:false,fillerStep:5,vesselSupports:false,supportRadius:3,pourShape:'straight',pourOffsetX:0,pourOffsetY:0,secondPour:false,secondPourX:6,secondPourY:0,secondPourRadius:2,pourOutletRadius:6,pourFunnelDepth:5,baseTabEnabled:false,baseTabSide:'positive',baseTabLength:16,baseTabWidth:18,baseTabHole:5,baseTabY:0,multiEnabled:false,multiColumns:2,multiRows:2,multiGap:10,reuseBox:false,reuseWidth:100,reuseLength:100,reuseHeight:80,motherGap:.5,motherStep:4,motherFixtures:false,fixtureCount:1,fixtureBolt:4,fixtureFit:.25,fixtureEar:6,ceramicInlet:5,ceramicInletY:0,ceramicDensity:1.6,skinThickness:3,skinInlet:1};
// Linear shrinkage is a fraction of the pre-cure dimension, not an additive scale.
export function shrinkagePlan(s={}){
 const silicone=s.siliconeShrinkPct===undefined?0:s.siliconeShrinkPct,casting=s.castShrinkPct===undefined?0:s.castShrinkPct;
 if(!Number.isFinite(silicone)||silicone<0||silicone>10||!Number.isFinite(casting)||casting<0||casting>20)throw Error('Shrinkage must be 0–10% for silicone and 0–20% for casting.');
 const retained=(1-silicone/100)*(1-casting/100);
 return {siliconeShrinkPct:silicone,castShrinkPct:casting,retainedFraction:retained,factor:1/retained,active:silicone>0||casting>0};
}
export function checkShrinkageWorkflow(s){
 if(['open','split','core'].includes(s.mode)&&s.siliconeShrinkPct>0)throw Error('Direct negatives require zero silicone shrinkage. Set silicone shrinkage to 0%.');
}
export function settings(input={}){
  const s={...defaults,...input};shrinkagePlan(s);
  for(const k of ['clearance','wall','floor','density','scale','pinRadius','pinHeight','pinFit','pourRadius']){
    if(!Number.isFinite(s[k])||s[k]<=0)throw Error(k+' must be positive.');
  }
  for(const k of ['bottom','top','ventRadius'])if(!Number.isFinite(s[k])||s[k]<0)throw Error(k+' must be nonnegative.');
  for(const k of ['rx','ry','rz','pourX','pourY','ventX','ventY'])if(!Number.isFinite(s[k]))throw Error('Invalid '+k);
  if(!['rect','round','hull'].includes(s.shape)||!['box','open','split','core','adapted','profile','vessel','morph','tray','mother','ceramic','skin'].includes(s.mode))throw Error('Unknown mold type.');
  if(!Number.isFinite(s.profileResolution)||s.profileResolution<.25||s.profileResolution>5||typeof s.profileBolts!=='boolean')throw Error('Invalid profile settings.');
  if(![s.fillerRadius,s.fillerDepth,s.fillerGap,s.fillerX,s.fillerY,s.bridgeGap].every(Number.isFinite)||s.fillerRadius<0||s.fillerDepth<0||s.fillerGap<1||s.bridgeGap<2)throw Error('Invalid vessel filler settings.');
  if(typeof s.vesselSupports!=='boolean'||!Number.isFinite(s.supportRadius)||s.supportRadius<1.5||s.supportRadius>8)throw Error('Invalid vessel support settings.');
  if(typeof s.fillerAdaptive!=='boolean'||!Number.isFinite(s.fillerStep)||s.fillerStep<2||s.fillerStep>15)throw Error('Invalid adaptive filler settings.');
  if(typeof s.vesselSeamBolts!=='boolean'||typeof s.vesselSeamGasket!=='boolean'||typeof s.vesselMounts!=='boolean'||typeof s.vesselGasket!=='boolean'||!Number.isFinite(s.mountDiameter)||s.mountDiameter<2||s.mountDiameter>8||!Number.isFinite(s.mountClearance)||s.mountClearance<.1||s.mountClearance>1)throw Error('Invalid vessel mounting settings.');
  if(!Number.isFinite(s.morphStep)||s.morphStep<1||s.morphStep>15)throw Error('Morph slice spacing must be 1–15 mm.');
  if(typeof s.morphClipKeepers!=='boolean'||typeof s.morphClips!=='boolean'||!Number.isFinite(s.morphClipFit)||s.morphClipFit<.15||s.morphClipFit>.8||!Number.isFinite(s.morphClipSpacing)||s.morphClipSpacing<20||s.morphClipSpacing>80)throw Error('Invalid morph clip settings.');
  if(!['convex','concave','rounded'].includes(s.morphDetail)||!Number.isFinite(s.morphGrid)||s.morphGrid<.25||s.morphGrid>5)throw Error('Invalid detailed morph settings.');
  if(![1,2,3,4].includes(s.siliconeCount)||!['x','y','angle'].includes(s.siliconeAxis)||!Number.isFinite(s.siliconeAngle)||s.siliconeAngle<0||s.siliconeAngle>=180||!Number.isFinite(s.siliconeShift)||Math.abs(s.siliconeShift)>10||!Number.isFinite(s.dividerThickness)||s.dividerThickness<1||s.dividerThickness>3)throw Error('Invalid silicone parting settings.');
  if(!['siliconePlane1Shift','siliconePlane2Shift','siliconePlane3Shift'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<=30))throw Error('Individual parting plane shifts must be between -30 and 30 percentage points.');
  if(!['siliconePlane1Angle','siliconePlane2Angle','siliconePlane3Angle'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<=15))throw Error('Individual parting plane angles must be between -15 and 15 degrees.');
  if(typeof s.siliconeKeys!=='boolean'||!Number.isFinite(s.siliconeKeyRadius)||s.siliconeKeyRadius<1||s.siliconeKeyRadius>4||!Number.isFinite(s.siliconeKeyDepth)||s.siliconeKeyDepth<.5||s.siliconeKeyDepth>2||![1,2,3,4].includes(s.siliconeKeyCount))throw Error('Invalid silicone registration key settings.');
  if(typeof s.morphSeamGasket!=='boolean'||typeof s.morphBaseGasket!=='boolean'||!Number.isFinite(s.morphGasketWidth)||s.morphGasketWidth<.6||s.morphGasketWidth>3||!Number.isFinite(s.morphGasketDepth)||s.morphGasketDepth<.3||s.morphGasketDepth>2)throw Error('Invalid Morph base gasket settings.');
  if(typeof s.morphBaseBolts!=='boolean'||!Number.isFinite(s.morphBoltDiameter)||s.morphBoltDiameter<2||s.morphBoltDiameter>6||!Number.isFinite(s.morphBoltClearance)||s.morphBoltClearance<.1||s.morphBoltClearance>.8)throw Error('Invalid Morph base mounting settings.');
  if(typeof s.morphBaseAlignment!=='boolean'||!Number.isFinite(s.morphAlignRadius)||s.morphAlignRadius<.5||s.morphAlignRadius>1.5||!Number.isFinite(s.morphAlignDepth)||s.morphAlignDepth<1||s.morphAlignDepth>4||!Number.isFinite(s.morphAlignClearance)||s.morphAlignClearance<.1||s.morphAlignClearance>.4)throw Error('Invalid Morph base alignment settings.');
  if(typeof s.morphBaseLock!=='boolean'||!Number.isFinite(s.morphLockRadius)||s.morphLockRadius<1||s.morphLockRadius>2.5||!Number.isFinite(s.morphLockFit)||s.morphLockFit<.15||s.morphLockFit>.6)throw Error('Invalid Morph base lock settings.');
  if(typeof s.morphReference!=='boolean')throw Error('Invalid Morph reference setting.');
  if(typeof s.autoVents!=='boolean'||![1,2,3,4].includes(s.autoVentCount)||!Number.isFinite(s.autoVentRadius)||s.autoVentRadius<.3||s.autoVentRadius>2)throw Error('Invalid automatic vent settings.');
  if(!['height','spread'].includes(s.autoVentStrategy)||![17,33,49,65].includes(s.autoVentGrid))throw Error('Invalid automatic vent sampling settings.');
  if(typeof s.printBedEnabled!=='boolean'||[s.printBedX,s.printBedY,s.printBedZ].some(v=>!Number.isFinite(v)||v<20||v>1500)||!Number.isFinite(s.printBedMargin)||s.printBedMargin<0||s.printBedMargin>10||[s.printBedX,s.printBedY,s.printBedZ].some(v=>v-2*s.printBedMargin<10))throw Error('Invalid print bed dimensions or safety margin.');
  if(typeof s.printConnectors!=='boolean'||!Number.isFinite(s.printPinRadius)||s.printPinRadius<.5||s.printPinRadius>2||!Number.isFinite(s.printPinDepth)||s.printPinDepth<1||s.printPinDepth>5||!Number.isFinite(s.printPinClearance)||s.printPinClearance<.1||s.printPinClearance>.4)throw Error('Invalid print connector settings.');
  if(!Number.isFinite(s.skinThickness)||s.skinThickness<2||s.skinThickness>6||!Number.isFinite(s.skinInlet)||s.skinInlet<.5||s.skinInlet>3)throw Error('Invalid skin mold settings.');
  if(!Number.isFinite(s.ceramicInlet)||s.ceramicInlet<2||s.ceramicInlet>20||!Number.isFinite(s.ceramicInletY)||Math.abs(s.ceramicInletY)>500||!Number.isFinite(s.ceramicDensity)||s.ceramicDensity<.5||s.ceramicDensity>3)throw Error('Invalid ceramic mold settings.');
  if(typeof s.motherFixtures!=='boolean'||![1,2,3].includes(s.fixtureCount)||!Number.isFinite(s.fixtureBolt)||s.fixtureBolt<2||s.fixtureBolt>8||!Number.isFinite(s.fixtureFit)||s.fixtureFit<.1||s.fixtureFit>1||!Number.isFinite(s.fixtureEar)||s.fixtureEar<4||s.fixtureEar>12)throw Error('Invalid support fixture settings.');
  if(!Number.isFinite(s.motherGap)||s.motherGap<.25||s.motherGap>3||!Number.isFinite(s.motherStep)||s.motherStep<1||s.motherStep>15)throw Error('Invalid mother mold settings.');
  if(typeof s.reuseBox!=='boolean'||[s.reuseWidth,s.reuseLength,s.reuseHeight].some(v=>!Number.isFinite(v)||v<10||v>1500))throw Error('Invalid reusable box dimensions.');
  if(typeof s.multiEnabled!=='boolean'||![1,2,3,4].includes(s.multiColumns)||![1,2,3,4].includes(s.multiRows)||!Number.isFinite(s.multiGap)||s.multiGap<2||s.multiGap>50)throw Error('Invalid multi-cavity grid settings.');
  if(typeof s.baseTabEnabled!=='boolean'||!['positive','negative'].includes(s.baseTabSide)||!Number.isFinite(s.baseTabLength)||s.baseTabLength<8||s.baseTabLength>60||!Number.isFinite(s.baseTabWidth)||s.baseTabWidth<8||s.baseTabWidth>60||!Number.isFinite(s.baseTabHole)||s.baseTabHole<2||s.baseTabHole>12||!Number.isFinite(s.baseTabY)||Math.abs(s.baseTabY)>1000)throw Error('Invalid base tab settings.');
  if(!['straight','funnel','angled'].includes(s.pourShape)||!Number.isFinite(s.pourOutletRadius)||s.pourOutletRadius<1||s.pourOutletRadius>30||!Number.isFinite(s.pourFunnelDepth)||s.pourFunnelDepth<1||s.pourFunnelDepth>30)throw Error('Invalid pour funnel settings.');
  if(![s.pourOffsetX,s.pourOffsetY,s.secondPourX,s.secondPourY].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)||typeof s.secondPour!=='boolean'||!Number.isFinite(s.secondPourRadius)||s.secondPourRadius<.5||s.secondPourRadius>10)throw Error('Invalid additional pour channel settings.');
  if(!(s.split>=.05&&s.split<=.95))throw Error('Split must be 5–95%.');
  return s;
}
export function bounds(p){
  if(!p.length||p.length%9)throw Error('No complete STL triangles.');
  if(p.length>18000000)throw Error('Maximum two million triangles.');
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){
    const x=p[i],k=i%3;
    if(!Number.isFinite(x))throw Error('Model contains non-finite coordinates.');
    lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);
  }
  return {lo,hi,size:hi.map((x,i)=>x-lo[i])};
}
export function transform(raw,s){
  const b=bounds(raw),c=b.lo.map((x,i)=>x+(b.hi[i]-x)/2);
  const a=[s.rx,s.ry,s.rz].map(x=>x*Math.PI/180),co=a.map(Math.cos),si=a.map(Math.sin);
  const p=new Float32Array(raw.length),scale=s.scale*shrinkagePlan(s).factor;
  for(let i=0;i<raw.length;i+=3){
    let x=(raw[i]-c[0])*scale,y=(raw[i+1]-c[1])*scale,z=(raw[i+2]-c[2])*scale;
    [y,z]=[y*co[0]-z*si[0],y*si[0]+z*co[0]];
    [x,z]=[x*co[1]+z*si[1],-x*si[1]+z*co[1]];
    [x,y]=[x*co[2]-y*si[2],x*si[2]+y*co[2]];
    p[i]=x;p[i+1]=y;p[i+2]=z;
  }
  const q=bounds(p),delta=[-(q.lo[0]+q.hi[0])/2,-(q.lo[1]+q.hi[1])/2,(s.mode==='box'?s.floor+s.bottom:0)-q.lo[2]];
  for(let i=0;i<p.length;i++)p[i]+=delta[i%3];
  if(bounds(p).size.some(x=>x<=0))throw Error('Model must have nonzero dimensions on all three axes.');
  return p;
}
export function indexMesh(p){
  const map=new Map(),vertices=[],indices=new Uint32Array(p.length/3);
  for(let i=0;i<p.length;i+=3){
    const key=p[i]+','+p[i+1]+','+p[i+2];
    let id=map.get(key);
    if(id===undefined){id=vertices.length/3;map.set(key,id);vertices.push(p[i],p[i+1],p[i+2]);}
    indices[i/3]=id;
  }
  return {vertices:new Float32Array(vertices),indices};
}
export function inspect(p){
  const b=bounds(p),cx=b.lo[0]+(b.hi[0]-b.lo[0])/2,cy=b.lo[1]+(b.hi[1]-b.lo[1])/2,cz=b.lo[2]+(b.hi[2]-b.lo[2])/2;
  const {vertices,indices}=indexMesh(p),vertexCount=vertices.length/3,base=indices.length+1;
  // With the two-million-face limit, both packed edge keys and counts
  // are below 2^53. Store count and forward count in a single number.
  const edges=new Map();let degenerate=0,signed=0;
  const edge=(x,y)=>{
    const forward=x<y,key=forward?x*vertexCount+y:y*vertexCount+x;
    edges.set(key,(edges.get(key)||0)+base+(forward?1:0));
  };
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2],ia=3*a,ib=3*b,ic=3*c;
    const ux=vertices[ia]-cx,uy=vertices[ia+1]-cy,uz=vertices[ia+2]-cz;
    const vx=vertices[ib]-cx,vy=vertices[ib+1]-cy,vz=vertices[ib+2]-cz;
    const wx=vertices[ic]-cx,wy=vertices[ic+1]-cy,wz=vertices[ic+2]-cz;
    const dx=vx-ux,dy=vy-uy,dz=vz-uz,ex=wx-ux,ey=wy-uy,ez=wz-uz;
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
    if(a===b||b===c||c===a||Math.hypot(nx,ny,nz)===0)degenerate++;
    signed+=(ux*nx+uy*ny+uz*nz)/6;
    edge(a,b);edge(b,c);edge(c,a);
  }
  let boundary=0,nonmanifold=0,winding=0;
  for(const packed of edges.values()){
    const count=Math.floor(packed/base),forward=packed-count*base;
    if(count===1)boundary++;else if(count!==2)nonmanifold++;else if(forward!==1)winding++;
  }
  const closed=boundary===0&&nonmanifold===0&&winding===0&&degenerate===0&&signed>0;
  return {triangles:p.length/9,vertices:vertexCount,dimensions:b.size,boundary,nonmanifold,winding,degenerate,closed,volumeMl:closed?signed/1000:null};
}
export function hull(points){
  const unique=new Map();for(const p of points)unique.set(p.join(','),p);
  const pts=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=seq=>{const out=[];for(const p of seq){while(out.length>=2&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out.slice(0,-1);};
  const r=[...half(pts),...half([...pts].reverse())];if(r.length<3)throw Error('Degenerate XY outline.');return r;
}
export function offset(poly,d){
  const normals=poly.map((p,i)=>{const q=poly[(i+1)%poly.length],x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y);return [y/l,-x/l];});
  return poly.map((p,i)=>{const a=normals[(i+poly.length-1)%poly.length],b=normals[i],den=1+a[0]*b[0]+a[1]*b[1];if(den<1e-5)throw Error('Acute corner; choose rectangular or round.');return p.map((x,k)=>x+d*(a[k]+b[k])/den);});
}
export function area(poly){return poly.reduce((s,p,i)=>{const q=poly[(i+1)%poly.length];return s+p[0]*q[1]-p[1]*q[0];},0)/2;}
export function rings(p,s){
  const b=bounds(p),a=b.size[0]/2+s.clearance,c=b.size[1]/2+s.clearance;
  if(s.shape==='rect'){const ring=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]];return [ring(a,c),ring(a+s.wall,c+s.wall)];}
  if(s.shape==='round'){
    const n=128,cos=Math.cos(Math.PI/n);let r=0;
    for(let i=0;i<p.length;i+=3)r=Math.max(r,Math.hypot(p[i],p[i+1]));
    r=(r+s.clearance)/cos;const ring=r=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
    return [ring(r),ring(r+s.wall/cos)];
  }
  const pts=[];for(let i=0;i<p.length;i+=3)pts.push([p[i],p[i+1]]);
  const outline=hull(pts);return [offset(outline,s.clearance),offset(outline,s.clearance+s.wall)];
}
export function openBox(inner,outer,floor,height){
  const n=inner.length,center=inner.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n],[0,0]);
  const v=[...outer.map(p=>[...p,0]),...outer.map(p=>[...p,height]),...inner.map(p=>[...p,height]),...inner.map(p=>[...p,floor]),[...center,0],[...center,floor]],out=[];
  const tri=(a,b,c)=>out.push(...v[a],...v[b],...v[c]);
  for(let i=0;i<n;i++){const j=(i+1)%n;for(let k=0;k<3;k++){const a=k*n+i,b=k*n+j,c=(k+1)*n+j,d=(k+1)*n+i;tri(a,b,c);tri(a,c,d);}tri(4*n,j,i);tri(4*n+1,3*n+i,3*n+j);}
  return new Float32Array(out);
}
export function generateBox(raw,input,verifiedVolume=null){
  const s=settings(input),master=transform(raw,s),q=inspect(master);
  if(!q.closed&&!s.envelope)throw Error('STL is not a closed solid. Enable envelope-only to create a box without a volume estimate.');
  const depth=q.dimensions[2]+s.bottom+s.top;
  let inner,outer,capacityDepth=depth,reuse=null;
  if(s.reuseBox){
    if(s.shape!=='rect'||s.envelope)throw Error('Reusable box requires a rectangular box and closed master.');
    const required=[q.dimensions[0]+2*s.clearance,q.dimensions[1]+2*s.clearance,depth];
    const available=[s.reuseWidth,s.reuseLength,s.reuseHeight];
    if(required.some((v,i)=>v>available[i]+1e-6))throw Error('Master and required clearances do not fit the reusable box.');
    const rect=(x,y)=>[[-x/2,-y/2],[x/2,-y/2],[x/2,y/2],[-x/2,y/2]];
    inner=rect(s.reuseWidth,s.reuseLength);outer=rect(s.reuseWidth+2*s.wall,s.reuseLength+2*s.wall);capacityDepth=s.reuseHeight;
    reuse={innerMm:available,requiredMm:required,fillDepthMm:depth,headspaceMm:capacityDepth-depth,actualSideGapMm:[(s.reuseWidth-q.dimensions[0])/2,(s.reuseLength-q.dimensions[1])/2],grossFillMl:area(inner)*depth/1000,grossCapacityMl:area(inner)*capacityDepth/1000,specification:'RECT:'+available.join('x')+':W'+s.wall+':F'+s.floor,physicalReuseVerified:false};
  }else [inner,outer]=rings(master,s);
  const box=openBox(inner,outer,s.floor,capacityDepth+s.floor),quality=inspect(box);
  if(!quality.closed)throw Error('Generated box failed topology checks.');
  const silicone=s.envelope||verifiedVolume===null?null:area(inner)*depth/1000-verifiedVolume;
  if(silicone!==null&&silicone<0)throw Error('Invalid silicone volume.');
  return {master,parts:[{name:'mold-box',positions:box}],report:{type:'Silicone casting box',model:q,dimensions:quality.dimensions,materialMl:quality.volumeMl,...(reuse?{reusableBox:reuse}:{}),siliconeMl:silicone,siliconeGrams:silicone===null?null:silicone*s.density,warning:s.envelope?'Envelope only: master not validated. No silicone estimate.':'Printed box for a physical master, not the silicone negative. Supports, inaccessible cavities and actual casting waste are excluded.'+(reuse?' Fixed reusable container; pour only to the reported fill depth, not the rim. Verify physical dimensions, sealing and release before reuse.':'')}};
}
export function expandMesh(mesh){
  const p=new Float32Array(mesh.triVerts.length*3);
  for(let i=0;i<mesh.triVerts.length;i++){const j=mesh.triVerts[i]*mesh.numProp;p.set(mesh.vertProperties.subarray(j,j+3),3*i);}
  return p;
}
export function toSolid(wasm,positions){
  const {vertices,indices}=indexMesh(positions);
  const solid=new wasm.Manifold({numProp:3,vertProperties:vertices,triVerts:indices});
  try{if(solid.isEmpty()||!(solid.volume()>0))throw Error('Empty or invalid solid.');return solid;}catch(e){solid.delete();throw e;}
}
export function negative(wasm,raw,input){
  const s=settings(input);checkShrinkageWorkflow(s);const master=transform(raw,s),q=inspect(master);
  if(!q.closed||s.envelope)throw Error('Negative mold needs a closed, consistently oriented STL. Envelope-only does not repair it.');
  if(s.shape!=='rect')throw Error('Negative modes currently require a rectangular outer block.');
  const owned=[];const own=o=>(owned.push(o),o);
  try{
    const M=wasm.Manifold,m=own(toSolid(wasm,master)),b=bounds(master),lo=[b.lo[0]-s.clearance,b.lo[1]-s.clearance,-s.floor],hi=[b.hi[0]+s.clearance,b.hi[1]+s.clearance,b.hi[2]+s.top];
    const block=(a,z)=>own(own(M.cube(z.map((x,i)=>x-a[i]))).translate(a));
    const extract=(name,solid)=>{const p=expandMesh(solid.getMesh());if(!p.length||!inspect(p).closed)throw Error('Exported negative failed topology checks.');return {name,positions:p};};
    let parts,channelReport=[],autoVentReport=null;
    if(s.mode==='open'){
      const cavity=own(block(lo,[hi[0],hi[1],b.hi[2]]).subtract(m));
      const components=cavity.decompose().map(own);
      // The exterior mold touches every XY boundary of the stock. Interior
      // components (e.g. the core of an upright hollow jar) must not be
      // exported as one apparently connected tool.
      const exterior=components.filter(c=>{
        const bb=c.boundingBox(),eps=Math.max(1e-4,s.clearance*1e-5);
        return [0,1].every(k=>Math.abs(bb.min[k]-lo[k])<eps&&Math.abs(bb.max[k]-hi[k])<eps);
      });
      if(exterior.length!==1)throw Error('Cannot identify a unique outer mold. Check orientation and master.');
      const cores=components.filter(c=>c!==exterior[0]);
      parts=[extract('outer-negative',exterior[0]),...cores.map((c,i)=>extract('inner-component-'+(i+1),c))];
      hi[2]=b.hi[2];
    }else{
      const z=b.hi[2]*s.split;
      if(s.clearance/2<=s.pinRadius+s.pinFit||s.pinHeight+s.pinFit>=s.floor+z||s.pinHeight+s.pinFit>=hi[2]-z)throw Error('Increase margins or reduce pin dimensions.');
      let lower=own(block(lo,[hi[0],hi[1],z]).subtract(m)),upper=own(block([lo[0],lo[1],z],hi).subtract(m));
      const cyl=(x,y,z0,z1,r)=>own(own(M.cylinder(z1-z0,r,r,64)).translate([x,y,z0]));
      const installedGates=[];
      const funnel=s.pourShape==='funnel',angled=s.pourShape==='angled';
      if(angled&&Math.hypot(s.pourOffsetX,s.pourOffsetY)>s.top*.75)throw Error('Angled pour offset must not exceed 75% of top cover.');
      if(angled&&s.top<2)throw Error('Angled pour requires at least 2 mm of top cover.');
      if(funnel&&(s.pourOutletRadius<=s.pourRadius||s.top<s.pourFunnelDepth+.5))throw Error('Pour funnel requires an outlet larger than the throat and at least 0.5 mm of cover below the funnel.');
      if(s.autoVents&&s.top<1)throw Error('Automatic vents require at least 1 mm of top cover.');
      const channels=[{name:'Pour',kind:'pour',x:s.pourX,y:s.pourY,r:s.pourRadius,shape:s.pourShape,clearanceRadius:funnel?s.pourOutletRadius:angled?s.pourRadius+Math.hypot(s.pourOffsetX,s.pourOffsetY)+s.pourRadius*.3:s.pourRadius}];
      if(s.secondPour)channels.push({name:'Second pour',kind:'pour',shape:'straight',x:s.secondPourX,y:s.secondPourY,r:s.secondPourRadius});
      if(!s.autoVents&&s.ventRadius>0)channels.push({name:'Vent',kind:'vent',x:s.ventX,y:s.ventY,r:s.ventRadius});
      for(let i=0;i<channels.length;i++)for(let j=i+1;j<channels.length;j++){
        const a=channels[i],b=channels[j];
        if(Math.hypot(a.x-b.x,a.y-b.y)<=(a.clearanceRadius??a.r)+(b.clearanceRadius??b.r))throw Error('Pour and vent channels overlap.');
      }
      const pinXs=[b.lo[0]-s.clearance/2,b.hi[0]+s.clearance/2];
      const validateGate=({name,x,y,r,kind,shape,clearanceRadius=r})=>{
        if(x-clearanceRadius<=lo[0]||x+clearanceRadius>=hi[0]||y-clearanceRadius<=lo[1]||y+clearanceRadius>=hi[1])
          throw Error(name+' channel would open a side wall.');
        if(pinXs.some(px=>Math.hypot(px-x,y)<=s.pinRadius+s.pinFit+clearanceRadius))
          throw Error(name+' channel too close to alignment pin.');
        const probe=cyl(x,y,z,hi[2]+1,r),hit=own(m.intersect(probe));
        if(hit.isEmpty()||hit.volume()<=1e-5)
          throw Error(name+' channel misses the cavity above the split; adjust X/Y.');
        const h=hit.boundingBox().max[2],start=Math.max(z,h-Math.min(.5,r/2));
        let gate=cyl(x,y,start,hi[2]+1,r);
        if(kind==='pour'&&shape==='angled'){
          // Tilt a circular throat from its cavity contact to the specified
          // roof center. Extend both ends along the same axis for a clean opening.
          const dz=hi[2]-start,dx=s.pourOffsetX,dy=s.pourOffsetY,len=Math.hypot(dx,dy,dz);
          const n=[dx/len,dy/len,dz/len],theta=Math.atan2(Math.hypot(dx,dy),dz)*180/Math.PI,phi=Math.atan2(dy,dx)*180/Math.PI;
          const extension=r+1,foot=[x-n[0]*extension,y-n[1]*extension,start-n[2]*extension];
          const angledGate=own(own(own(own(M.cylinder(len+2*extension,r,r,64)).rotate([0,theta,0])).rotate([0,0,phi])).translate(foot));
          const bb=angledGate.boundingBox();
          if(bb.min[0]<=lo[0]||bb.max[0]>=hi[0]||bb.min[1]<=lo[1]||bb.max[1]>=hi[1]||bb.min[2]<=z)throw Error('Angled pour would cross the mold side or split.');
          gate=angledGate;
        }
        if(kind==='pour'&&shape==='funnel'){
          const depth=s.pourFunnelDepth,outer=s.pourOutletRadius,extra=.1;
          const cone=own(own(M.cylinder(depth+extra,r,outer+(outer-r)*extra/depth,64)).translate([x,y,hi[2]-depth]));
          gate=own(gate.add(cone));
        }
        const contact=own(m.intersect(gate));
        if(contact.isEmpty()||contact.volume()<=1e-5)
          throw Error(name+' channel contact is too small; adjust position.');
        if(installedGates.some(other=>own(gate.intersect(other)).volume()>.002))throw Error('Pour and vent channels overlap.');
        return {gate,start,contactVolumeMm3:contact.volume()};
      };
      const install=(c,v)=>{
        upper=own(upper.subtract(v.gate));
        installedGates.push(v.gate);
        channelReport.push({kind:c.kind,x:c.x,y:c.y,radius:c.r,startZMm:v.start,outletZMm:hi[2],contactVolumeMm3:v.contactVolumeMm3,automatic:c.automatic||false,...(c.kind==='pour'?{shape:c.shape||'straight',outletRadiusMm:c.shape==='funnel'?s.pourOutletRadius:c.r,funnelDepthMm:c.shape==='funnel'?s.pourFunnelDepth:0,outletXmm:c.x+(c.shape==='angled'?s.pourOffsetX:0),outletYmm:c.y+(c.shape==='angled'?s.pourOffsetY:0)}:{}),...(c.automatic?{sampleHeightMm:c.z,localPeak:c.peak}:{})});
      };
      for(const c of channels)install(c,validateGate(c));
      if(s.autoVents){
        const sampled=ventCandidates(master,b,z,{resolution:s.autoVentGrid}),r=s.autoVentRadius,spacing=Math.max(2*r+1,Math.min(b.size[0],b.size[1])*.12);
        const remaining=sampled.candidates.slice();let attempts=0,placed=0;
        while(placed<s.autoVentCount&&attempts<96){
          const ranked=rankVentCandidates(remaining,channels,r,spacing,s.autoVentStrategy);
          if(!ranked.length)break;
          const p=ranked[0],index=remaining.findIndex(v=>v.x===p.x&&v.y===p.y);
          remaining.splice(index,1);attempts++;
          const c={...p,name:'Automatic vent',kind:'vent',r,automatic:true};
          let v;try{v=validateGate(c);}catch{continue;}
          install(c,v);channels.push(c);placed++;
        }
        if(!placed)throw Error('No automatic vent could connect to the cavity with sufficient clearance. Reduce vent radius, change orientation or use manual vents.');
        const peaks=sampled.candidates.filter(p=>p.peak),coverRadius=2*spacing;
        const covered=peaks.filter(p=>channels.some(c=>Math.hypot(p.x-c.x,p.y-c.y)<=coverRadius)).length;
        autoVentReport={requested:s.autoVentCount,placed,radiusMm:r,gridMm:sampled.gridMm,samplingWork:sampled.work,attempts,minimumSpacingMm:spacing,strategy:s.autoVentStrategy,resolution:s.autoVentGrid,peakSamples:peaks.length,nearChannelPeakSamples:covered,screeningRadiusMm:coverRadius,method:'upward-visible sampled high points',flowVerified:false};
      }
      for(const x of pinXs){
        lower=own(lower.add(cyl(x,0,z-1,z+s.pinHeight,s.pinRadius)));
        upper=own(upper.subtract(cyl(x,0,z-.1,z+s.pinHeight+s.pinFit,s.pinRadius+s.pinFit)));
      }
      for(const part of [lower,upper]){const groups=part.decompose().map(own);if(groups.length!==1)throw Error('Mold half has disconnected solids; change the split or orientation.');}
      parts=[extract('negative-lower',lower),extract('negative-upper',upper)];
      if(installedGates.length){
        const exportedUpper=own(toSolid(wasm,parts[1].positions));
        for(const gate of installedGates)if(own(exportedUpper.intersect(gate)).volume()>.002)throw Error('Exported upper negative obstructs a pour or vent channel.');
      }
    }
    return {master,parts,report:{type:s.mode==='open'?'Open-face negative':'Two-part negative',model:q,dimensions:hi.map((x,i)=>x-lo[i]),materialMl:parts.reduce((a,p)=>a+inspect(p.positions).volumeMl,0),siliconeMl:null,siliconeGrams:null,castingMl:m.volume()/1000,channels:channelReport,autoVents:autoVentReport,warning:(autoVentReport?'Automatic vents use a bounded high-point heuristic, not a flow simulation. '+autoVentReport.placed+' of '+autoVentReport.requested+' requested vents placed. Inspect trapped air and verify casting physically. ':'')+'Experimental direct negative, not validated silicone tooling. Check release direction, trapped cavities, material, draft, air vents and physical fit. '+(s.mode==='open'&&parts.length>1?'Separate interior components detected. Inspect them; they may be jar cores or trapped pockets. Independent centering/support must be designed and tested.':'Hollow jars may need a separate removable core.')}};
  }finally{for(const o of owned.reverse())o.delete();}
}
