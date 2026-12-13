import {refaceCollinear} from './reface-collinear.js';
import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';

// A conservative 3D dilation by a circumscribed, faceted ball. Unlike a
// silhouette extrusion, it varies in X/Y/Z. The polyhedral error is reported.
// Deliberately bounded experimental implementation for simple closed masters.
export const maxAdaptedTriangles=1200;
export function adaptedSample(w){
 const a=w.Manifold.cube([60,35,18]),b=w.Manifold.cube([24,35,36]),c=b.translate([0,0,17]),m=a.add(c);
 try{return expandMesh(m.getMesh());}finally{[m,c,b,a].forEach(x=>x.delete());}
}
function ballBounds(p){
 let inner=Infinity,outer=0;
 for(let i=0;i<p.length;i+=9){
   const a=p.subarray(i,i+3),b=p.subarray(i+3,i+6),c=p.subarray(i+6,i+9);
   const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const l=Math.hypot(...n);if(l>0)inner=Math.min(inner,Math.abs(n.reduce((s,x,k)=>s+x*a[k],0))/l);
   outer=Math.max(outer,Math.hypot(...a),Math.hypot(...b),Math.hypot(...c));
 }
 if(!(inner>0)||!Number.isFinite(outer))throw Error('Invalid offset kernel.');
 return {inner,outer};
}
export function adaptedBox(w,raw,input,{strictExport=false}={}){
 if(!strictExport)return buildAdaptedBox(w,raw,input,false,0,'split-shell');
 // A different azimuth of the same circumscribed ball preserves its
 // nominal reach and containment guarantees, but avoids coincident facets
 // in the fixed X=0 parting plane. Retry only geometry/export failures.
 const failures=[];
 const methods=['independent-half-stock-subtraction','split-shell','half-stock-full-cutter','shell-half-intersection','canonical-domain-cutter'];
 for(const method of methods)for(const phase of [0,17,31]){
   try{return buildAdaptedBox(w,raw,input,true,phase,method);}
   catch(e){
     if(!/strict STL validation failed|Strict skin |Shell split lost material|disconnected nonzero-volume components/i.test(e.message))throw e;
     failures.push(method+' / '+phase+' degrees: '+e.message);
   }
 }
 throw Error('Strict skin geometry failed all bounded construction strategies: '+failures.join('; '));
}
function buildAdaptedBox(w,raw,input,strictExport,phase,method){
 const s=settings(input);
 if(s.mode!=='adapted'||s.envelope)throw Error('Adapted tooling requires a closed master.');
 const master=transform(raw,s),q=inspect(master),b=bounds(master);
 if(!q.closed)throw Error('Adapted tooling requires a closed STL. Repair the master first; open-STL box-only is not an adapted mold.');
 if(q.triangles>maxAdaptedTriangles)throw Error('Experimental adapted mode currently supports up to '+maxAdaptedTriangles+' triangles. Use a validated simplified model; original is not changed.');
 if(s.bottom!==0)throw Error('Adapted tooling requires the master seated on the base (bottom gap 0).');
 if(s.pourRadius>s.clearance/2)throw Error('Pour radius must be at most half the silicone margin.');
 if(s.wall<.5||s.clearance<1||s.floor<.5)throw Error('Use margin >= 1 mm and wall/base >= 0.5 mm.');
 // Require a genuine planar opening interface, not a single contact vertex.
 let seatArea=0;const eps=Math.max(1e-5,b.size[2]*1e-6);
 for(let i=0;i<master.length;i+=9)if([2,5,8].every(k=>Math.abs(master[i+k])<=eps)){
   seatArea+=Math.abs((master[i+3]-master[i])*(master[i+7]-master[i+1])-(master[i+4]-master[i+1])*(master[i+6]-master[i]))/2;
 }
 if(seatArea<1)throw Error('Orient a flat master base against Z=0 (at least 1 mm² planar contact). No automatic trimming is performed.');
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const M=w.Manifold,m=own(toSolid(w,master));
   const one=(solid,label)=>{const a=solid.decompose().map(own);if(a.length!==1||solid.isEmpty())throw Error(label+' must be one connected solid. Component volumes (mm³): '+a.map(x=>x.volume().toFixed(6)).join(', '));};
   one(m,'Master');
   const kernel=own(M.sphere(1,8)),kb=ballBounds(expandMesh(kernel.getMesh()));
   const radiusFactor=(1+1e-6)/kb.inner,ratio=kb.outer*radiusFactor;
   const offsetBall=radius=>{
     const ball=own(M.sphere(radius*radiusFactor,8));
     return phase?own(ball.rotate([0,0,phase])):ball;
   };
   const innerBall=offsetBall(s.clearance),outerBall=offsetBall(s.clearance+s.wall);
   if(typeof m.minkowskiSum!=='function')throw Error('The geometry kernel does not expose 3D dilation.');
   const limit=(s.clearance+s.wall)*ratio+2;
   const block=(a,z)=>own(own(M.cube(z.map((x,k)=>x-a[k]))).translate(a));
   const clip=block([b.lo[0]-limit,b.lo[1]-limit,0],[b.hi[0]+limit,b.hi[1]+limit,b.hi[2]+limit]);
   const inner=own(own(m.minkowskiSum(innerBall)).intersect(clip));
   const outer=own(own(m.minkowskiSum(outerBall)).intersect(clip));
   one(inner,'Silicone domain');one(outer,'Tool envelope');
   const tol=Math.max(.001,m.volume()*1e-7);
   const missing=own(m.subtract(inner)),uncontained=own(inner.subtract(outer));
   if(missing.volume()>tol||uncontained.volume()>tol)throw Error('Offset containment check failed.');
   const body=own(inner.subtract(m));one(body,'Silicone cavity');
   const ob=outer.boundingBox(),h=b.hi[2];
   // Auto-place inlet above highest master vertex. It starts above the master,
   // so it does not cut the product; access is vertical and externally open.
   let x=0,y=0,largest=0;
   for(let i=0;i<master.length;i+=9)if([2,5,8].every(k=>master[i+k]>=h-eps)){
     const area=Math.abs((master[i+3]-master[i])*(master[i+7]-master[i+1])-(master[i+4]-master[i+1])*(master[i+6]-master[i]))/2;
     if(area>largest){largest=area;x=(master[i]+master[i+3]+master[i+6])/3;y=(master[i+1]+master[i+4]+master[i+7])/3;}
   }
   if(!largest)for(let i=0;i<master.length;i+=3)if(master[i+2]>=h-eps){x=master[i];y=master[i+1];break;}
   const z0=h+s.clearance*.25;
   const gate=own(own(M.cylinder(ob.max[2]+2-z0,s.pourRadius,s.pourRadius,32)).translate([x,y,z0]));
   const contact=own(gate.intersect(body));
   if(contact.volume()<=.001)throw Error('Automatic pour inlet does not contact the silicone cavity.');
   const ungated=own(outer.subtract(inner));
   const gateVolume=own(ungated.intersect(gate));
   if(gateVolume.volume()<=.001)throw Error('Automatic inlet does not cut the tool wall.');
   const shell=own(ungated.subtract(gate));
   const silicone=own(body.add(gateVolume));one(silicone,'Silicone with inlet');
   // The straight seam is nominally gap-free. No fastening or seal is claimed.
   // In strict mode cut the convex stock and cavity independently before
   // subtraction. This avoids splitting an already perforated thin wall,
   // which can retain inconsistent face provenance in the kernel.
   // Preserve the original boolean result as an independent material target.
   const halfStock=(sign)=>block([sign<0?ob.min[0]-1:0,ob.min[1]-1,-1],[sign<0?0:ob.max[0]+1,ob.max[1]+1,ob.max[2]+1]);
   const buildHalf=(sign)=>{
     const clipHalf=halfStock(sign),stockHalf=own(outer.intersect(clipHalf));
     const cavityHalf=own(inner.intersect(clipHalf));
     return own(own(stockHalf.subtract(cavityHalf)).subtract(gate));
   };
   // Boolean operations on coincident seams can be numerically sensitive.
   // Equivalent construction orders are tried with the same physical seam,
   // nominal offsets and inlet. Every candidate must pass the same gates.
   let rightRaw,leftRaw;
   if(method==='independent-half-stock-subtraction'){
     [rightRaw,leftRaw]=[buildHalf(1),buildHalf(-1)];
   }else if(method==='split-shell'){
     [rightRaw,leftRaw]=shell.splitByPlane([1,0,0],0).map(own);
   }else if(method==='shell-half-intersection'){
     [rightRaw,leftRaw]=[1,-1].map(sign=>own(shell.intersect(halfStock(sign))));
   }else{
     // Canonicalize only closed, quantitatively equivalent intermediate
     // solids. The original envelope remains the independent final target.
     const canonical=(solid,label)=>{
       const limit=Math.max(.01,solid.volume()*1e-4);
       for(const t of [0,.0001,.001,.005]){
         const candidate=t?own(solid.simplify(t)):solid;
         const raw=expandMesh(candidate.getMesh());
         for(const reface of [false,true]){
           const p=reface?refaceCollinear(raw).positions:raw;
           const quality=inspect(p);
           if(!quality.closed)continue;
           let exact;
           try{exact=own(toSolid(w,p));}catch{continue;}
           if(Math.abs(exact.volume()-solid.volume())>limit||
              Math.abs(exact.volume()-quality.volumeMl*1000)>Math.max(.01,quality.volumeMl*.001)||
              exact.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6).length!==1)continue;
           const delta=own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume();
           if(delta<=limit)return exact;
         }
       }
       throw Error('Strict skin intermediate STL validation failed: '+label);
     };
     const stock=method==='canonical-domain-cutter'?canonical(outer,'outer envelope'):outer;
     const cavity=method==='canonical-domain-cutter'?canonical(inner,'silicone domain'):inner;
     const cutter=own(cavity.add(gate));
     [rightRaw,leftRaw]=[1,-1].map(sign=>own(own(stock.intersect(halfStock(sign))).subtract(cutter)));
   }
   // Exact plane contact can leave a zero-volume numerical fragment.
   // Remove only negligible-volume split artifacts, never master triangles
   // or substantive disconnected tool components. Account for all removals.
   const discarded=[];
   const splitSolid=(solid,label)=>{
     const groups=solid.decompose().map(own),real=[];
     for(const g of groups){
       const v=g.volume();
       if(Math.abs(v)<=1e-6){discarded.push({part:label,volumeMm3:v});}
       else real.push(g);
     }
     if(real.length!==1)throw Error(label+' has disconnected nonzero-volume components.');
     return real[0];
   };
   const left=splitSolid(leftRaw,'Left shell'),right=splitSolid(rightRaw,'Right shell');
   if(Math.abs(left.volume()+right.volume()-shell.volume())>Math.max(tol,shell.volume()*1e-6))throw Error('Shell split lost material.');
   const pad=Math.max(3,s.wall);
   const base=block([ob.min[0]-pad,ob.min[1]-pad,-s.floor],[ob.max[0]+pad,ob.max[1]+pad,0]);
   const exportChecks=[];
   const extract=(name,solid,role='tool')=>{
     if(!strictExport){
       const positions=expandMesh(solid.getMesh()),quality=inspect(positions);
       if(!quality.closed)throw Error(name+' failed closed-mesh export validation.');
       return {name,positions,role,volumeMl:solid.volume()/1000};
     }
     const sourceVolume=solid.volume(),limit=Math.max(.01,sourceVolume*1e-4);
     let diagnostic='no closed candidate';
     for(const tolerance of [0,.0001,.001,.005]){
       const candidate=tolerance?own(solid.simplify(tolerance)):solid;
       const rawPositions=expandMesh(candidate.getMesh());
       for(const reface of [false,true]){
         const repaired=reface?refaceCollinear(rawPositions):{positions:rawPositions,flips:0};
         if(reface&&!repaired.flips)continue;
         const positions=repaired.positions,q=inspect(positions);
         if(!q.closed)continue;
         let exact;
         try{exact=own(toSolid(w,positions));}catch(e){diagnostic=e.message;continue;}
         const actual=exact.volume(),mesh=q.volumeMl*1000,volumeError=Math.abs(actual-sourceVolume),meshError=Math.abs(actual-mesh);
         diagnostic='volume delta '+volumeError.toFixed(6)+' mm³ (source '+sourceVolume.toFixed(6)+', reimport '+actual.toFixed(6)+', limit '+limit.toFixed(6)+'), STL delta '+meshError.toFixed(6)+' mm³';
         if(volumeError>limit||meshError>Math.max(.01,mesh*1e-6)||exact.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6).length!==1)continue;
         const difference=own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume();
         if(difference>limit){diagnostic='symmetric difference '+difference.toFixed(6)+' mm³';continue;}
         exportChecks.push({part:name,toleranceMm:tolerance,refaceFlips:repaired.flips,sourceVolumeMm3:sourceVolume,volumeErrorMm3:volumeError,meshErrorMm3:meshError,symmetricDifferenceMm3:difference,limitMm3:limit});
         return {name,positions,role,volumeMl:sourceVolume/1000};
       }
     }
     throw Error(name+' strict STL validation failed: '+diagnostic);
   };
   const output=[extract('adapted-shell-left',left),extract('adapted-shell-right',right),extract('adapted-base',base),extract('silicone-reference',silicone,'reference')];
   let partitionCheck=null;
   if(strictExport){
     const verified=output.map(p=>own(toSolid(w,p.positions)));
     const exactMaster=own(toSolid(w,master)),limit=Math.max(.01,outer.volume()*1e-6);
     // A second independent conservation test reconstructs the full outer
     // envelope from the actual STL solids and master, excluding the base.
     // Each constituent is also checked for overlap.
     const assembly=[verified[0],verified[1],verified[3],exactMaster];
     for(let i=0;i<assembly.length;i++)for(let j=i+1;j<assembly.length;j++){
       if(own(assembly[i].intersect(assembly[j])).volume()>.01)throw Error('Strict skin assembly contains overlapping STL solids.');
     }
     const combinedVolume=assembly.reduce((n,a)=>n+a.volume(),0),outerVolume=outer.volume();
     const difference=Math.abs(combinedVolume-outerVolume);
     const outside=assembly.reduce((n,a)=>n+own(a.subtract(outer)).volume(),0);
     if(difference>limit||outside>.01)throw Error('Strict skin outer envelope conservation failed: volume delta '+difference.toFixed(6)+' mm³, exterior '+outside.toFixed(6)+' mm³.');
     partitionCheck={method,outerVolumeMm3:outerVolume,combinedVolumeMm3:combinedVolume,volumeErrorMm3:difference,volumeLimitMm3:limit,outsideMm3:outside};
   }
   const boxMl=((b.size[0]+2*s.clearance)*(b.size[1]+2*s.clearance)*(b.size[2]+s.clearance)-m.volume())/1000;
   const bodyMl=body.volume()/1000,volume=silicone.volume()/1000;
   return {master,parts:output,report:{type:'3D-adapted silicone tooling (experimental)',model:q,dimensions:[ob.max[0]-ob.min[0]+2*pad,ob.max[1]-ob.min[1]+2*pad,ob.max[2]+s.floor],materialMl:output.filter(p=>p.role==='tool').reduce((a,p)=>a+p.volumeMl,0),siliconeMl:volume,siliconeGrams:volume*s.density,castingMl:m.volume()/1000,adapted:{kernel:'circumscribed faceted ball (8 segments)',kernelAzimuthDegrees:phase,nominalMargin:s.clearance,kernelMaxReach:s.clearance*ratio,kernelMaxExcess:s.clearance*(ratio-1),wallOffset:s.wall,baseContactMm2:seatArea,bodyMl,baselineBoxMl:boxMl,savingsPercent:(1-bodyMl/boxMl)*100,inlet:{x,y,radius:s.pourRadius},split:'X=0',discardedSplitArtifacts:discarded,exportChecks,partitionCheck,printParts:3,referenceParts:1},warning:'Experimental 3D offset tooling, NOT a validated production mold. Nominal offset excludes the flat opening; faceted kernel may add material. Three printable parts plus a separate silicone reference (do not print as tooling). Seam has no integrated fasteners, seal or clearance; clamp and seal manually and test for leaks. Single inlet only; vents, release, undercuts, physical fit and material compatibility not validated. Actual silicone waste excluded.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
