import {siliconeParting} from './silicone-parting.js';
import {detailedMorph} from './morph-detail.js';
import {morphBaseGasket,morphSeamGaskets} from './morph-gasket.js';
import {morphBaseMounts} from './morph-base.js';
import {morphAlignment} from './morph-alignment.js';
import {morphBaseLock} from './morph-base-lock.js';
import {morphClips} from './morph-clips.js';
import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';

// Convex per-height support polygons, lofted between neighboring slices.
// Each interval uses clipped source triangles (not sampled vertices alone).
// A conservative outer envelope, not a reconstruction or exact Euclidean SDF.
const N=32,dirs=Array.from({length:N},(_,i)=>[Math.cos(2*Math.PI*i/N),Math.sin(2*Math.PI*i/N)]);
function clipZ(poly,z,up){
 const out=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],inside=p=>up?p[2]>=z:p[2]<=z;
   if(inside(a))out.push(a);
   if(inside(a)!==inside(b)){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),z]);}
 }
 return out;
}
function polygon(support,pad){
 // Intersect sampled supporting halfplanes. Padding is circumscribed,
 // so no original clipped point can lie beyond the polygon.
 const d=Math.max(1,...support.map(Math.abs))+pad+1;
 let p=[[-d,-d],[d,-d],[d,d],[-d,d]];
 for(let k=0;k<N;k++){
   const [x,y]=dirs[k],limit=support[k]+pad+.0001,dist=v=>v[0]*x+v[1]*y-limit,out=[];
   for(let j=0;j<p.length;j++){
     const a=p[j],b=p[(j+1)%p.length],u=dist(a),v=dist(b);
     if(u<=0)out.push(a);
     if((u<=0)!==(v<=0)){const t=u/(u-v);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
   }
   p=out;
 }
 if(p.length<3)throw Error('Degenerate morph outline.');
 return p;
}
export function morphProfiles(master,clearance,top,step,wall){
 const b=bounds(master),h=b.hi[2]+top;
 if(!(h>0)||!Number.isFinite(h)||!Number.isFinite(step)||step<1||step>15)throw Error('Morph slice spacing must be 1–15 mm.');
 if(master.length/9>400000)throw Error('Smooth Morph supports up to 400,000 triangles; optimize a copy or use a simpler model.');
 const n=Math.max(2,Math.min(40,Math.ceil(h/step))),dz=h/n;
 const windows=Array.from({length:n},(_,i)=>[
   Math.min(i*dz-clearance,b.hi[2]-Math.min(clearance,b.size[2]/2)),
   Math.max((i+1)*dz+clearance,b.lo[2]+Math.min(clearance,b.size[2]/2))
 ]);
 const supports=windows.map(()=>new Float64Array(N).fill(-Infinity));
 let work=0;
 for(let i=0;i<master.length;i+=9){
   const t=[Array.from(master.subarray(i,i+3)),Array.from(master.subarray(i+3,i+6)),Array.from(master.subarray(i+6,i+9))];
   const lo=Math.min(...t.map(p=>p[2])),hi=Math.max(...t.map(p=>p[2]));
   for(let j=0;j<n;j++){
     const [a,c]=windows[j];if(hi<a||lo>c)continue;
     const clipped=clipZ(clipZ(t,a,true),c,false);
     work+=clipped.length*N;if(work>120000000)throw Error('Morph work budget exceeded. Increase slice spacing or simplify a copy of the model.');
     const s=supports[j];
     for(const p of clipped)for(let k=0;k<N;k++)s[k]=Math.max(s[k],p[0]*dirs[k][0]+p[1]*dirs[k][1]);
   }
 }
 if(supports.some(s=>s.some(x=>!Number.isFinite(x))))throw Error('A height interval has no observed surface. Check orientation or use silhouette tooling.');
 const merge=(a,c)=>Array.from({length:N},(_,k)=>{let v=-Infinity;for(let i=a;i<=c;i++)v=Math.max(v,supports[i][k]);return v;});
 const inner=[],outer=[],z=[];
 // Both ends of every band contain the whole band's padded projection.
 // Outer rings also include nearby bands, providing extra vertical allowance.
 const reach=Math.ceil(wall/dz)+1;
 for(let i=0;i<=n;i++){
   const a=Math.max(0,i-1),c=Math.min(n-1,i);
   inner.push(polygon(merge(a,c),clearance));
   outer.push(polygon(merge(Math.max(0,a-reach),Math.min(n-1,c+reach)),clearance+wall));
   z.push(i*dz);
 }
 return {inner,outer,z,step:dz,bands:n,directions:N,work};
}
export function morphBox(w,raw,input){
 const s=settings(input);
 if(s.mode!=='morph'||s.clearance<1||s.wall<1||s.floor<1)throw Error('Morph tooling requires margin, wall and base of at least 1 mm.');
 const master=transform(raw,{...s,mode:'open'});
 for(let i=2;i<master.length;i+=3)master[i]+=s.bottom;
 const q=inspect(master),b=bounds(master);
 if(s.siliconeCount>1&&!q.closed)throw Error('Multipart silicone requires a closed, consistently oriented STL. Use single-pour Morph for an open master.');
 const p=s.morphDetail==='convex'?morphProfiles(master,s.clearance,s.top,s.morphStep,s.wall):null;
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const M=w.Manifold,C=w.CrossSection,tol=.002;
   const hit=(a,b)=>own(a.intersect(b)).volume();
   const one=(solid,label)=>{const a=solid.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6);if(a.length!==1||solid.isEmpty())throw Error(label+' must be one connected solid. Rotate the model or use silhouette tooling.');return a[0];};
   const loft=rings=>{
     const bands=[];
     for(let i=0;i<p.bands;i++){
       const points=[...rings[i].map(v=>[...v,p.z[i]]),...rings[i+1].map(v=>[...v,p.z[i+1]])];
       bands.push(own(M.hull(points)));
     }
     return one(own(M.union(bands)),'Loft');
   };
   const detailed=p?null:detailedMorph(w,master,s,own,one);
   const domain=p?loft(p.inner):detailed.domain,outside=p?loft(p.outer):detailed.outside;
   if(own(domain.subtract(outside)).volume()>tol)throw Error('Morph loft containment failed.');
   const shell=one(own(outside.subtract(domain)),'Morph wall'),[rr,ll]=shell.splitByPlane([1,0,0],0).map(own);
   let left=one(ll,'Left morph wall'),right=one(rr,'Right morph wall');
   if(Math.abs(left.volume()+right.volume()-shell.volume())>Math.max(tol,shell.volume()*1e-6))throw Error('Morph split lost material.');
   const h=b.hi[2]+s.top,closure=s.morphClips?morphClips({M,s,left,right,domain,outside,h,own,hit,one}):null;
   if(closure){left=closure.left;right=closure.right;}
   const baseProfile=p?own(new C([p.outer[0]])):detailed.baseSection;
   const baseSection=own(baseProfile.offset(Math.max(3,s.wall),'Miter'));
   let base=one(own(own(baseSection.extrude(s.floor)).translate([0,0,-s.floor])),'Morph base');
   const mount=s.morphBaseBolts?morphBaseMounts({M,s,left,right,base,domain,outside,h,clips:[...(closure?.clips||[]),...(closure?.keepers||[])],own,hit,one}):null;
   if(mount){left=mount.left;right=mount.right;base=mount.base;}
   const gasket=s.morphBaseGasket?morphBaseGasket({s,base,domain,outside,bores:mount?.bores||[],own,hit,one}):null;
   if(gasket)base=gasket.base;
   const seamGasket=s.morphSeamGasket?morphSeamGaskets({M,C,s,left,right,domain,baseGasket:gasket,h,bores:mount?.bores||[],own,hit,one}):null;
   if(seamGasket)left=seamGasket.left;
   const alignment=s.morphBaseAlignment?morphAlignment({M,s,left,right,base,domain,hardware:[...(closure?.clips||[]).flatMap(c=>[c.solid,c.sweep]),...(closure?.keepers||[]).flatMap(c=>[c.solid,c.sweep]),...(mount?.bores||[]).flatMap(c=>[c.bore,c.topAccess]),...(gasket?[gasket.groove]:[]),...(seamGasket?.grooves||[])],own,hit}):null;
   if(alignment){left=alignment.left;right=alignment.right;base=alignment.base;}
   const lock=s.morphBaseLock?morphBaseLock({M,s,left,right,base,domain,outside,h,hardware:[...(closure?.clips||[]).flatMap(c=>[c.solid,c.sweep]),...(closure?.keepers||[]).flatMap(c=>[c.solid,c.sweep]),...(mount?.bores||[]).flatMap(c=>[c.bore,c.topAccess]),...(alignment?.pins||[]).map(p=>p.solid),...(alignment?.sockets||[]),...(gasket?[gasket.groove]:[]),...(seamGasket?.grooves||[])],own,hit}):null;
   if(lock){left=lock.left;right=lock.right;base=lock.base;}
   if(hit(left,right)>tol||hit(left,domain)>tol||hit(right,domain)>tol||hit(base,left)>tol||hit(base,right)>tol||hit(base,domain)>tol)throw Error('Morph tooling has unintended solid overlaps.');
   const cleanups=[];
   const extract=(name,solid,role='tool')=>{
     let positions=expandMesh(solid.getMesh()),quality=inspect(positions);
     if(!quality.closed&&detailed?.algorithm==='rounded-field'){
       // STL is float32: an otherwise valid cut can collapse microscopic
       // triangles at export. Try a tightly bounded simplification of the
       // generated tool only, then validate the exact serialized geometry.
       for(const tolerance of [.0001,.001]){
         const candidate=own(solid.simplify(tolerance)),p=expandMesh(candidate.getMesh()),q=inspect(p);
         if(!q.closed)continue;
         const exported=own(toSolid(w,p));
         const changed=own(solid.subtract(exported)).volume()+own(exported.subtract(solid)).volume();
         if(changed>Math.max(.002,solid.volume()*1e-6))continue;
         if(role==='tool'&&hit(exported,domain)>.002)continue;
         if(role==='reference'&&own(exported.subtract(domain)).volume()>.002)continue;
         cleanups.push({part:name,toleranceMm:tolerance,changedVolumeMm3:changed,originalDegenerate:quality.degenerate});
         positions=p;quality=q;solid=exported;break;
       }
     }
     if(!quality.closed)throw Error(name+' failed closed-mesh export validation: '+JSON.stringify(quality));
     return {name,positions,role,volumeMl:solid.volume()/1000};
   };
   const output=[extract('morph-shell-left',left),extract('morph-shell-right',right),extract('morph-base',base)];
   if(alignment)for(const {name,solid} of alignment.pins)output.push({...extract(name,solid),purpose:'base-alignment-dowel'});
   if(lock)for(const {name,solid} of lock.pins)output.push({...extract(name,solid),purpose:'base-lock-pin'});
   if(closure)for(const {name,solid} of closure.clips){
     if(hit(solid,base)>tol)throw Error('Clip overlaps base.');
     output.push(extract(name,solid));
   }
   if(closure)for(const {name,solid,sweep} of closure.keepers){
     if(hit(solid,base)>tol||hit(sweep,base)>tol)throw Error('Keeper overlaps base or its insertion path.');
     output.push({...extract(name,solid),purpose:'clip-keeper'});
   }
   let siliconeMl=null,masterMl=null,parting=null;
   if(q.closed){
     let m;try{m=own(toSolid(w,master));}catch{if(s.siliconeCount>1)throw Error('Solid kernel rejected master for multipart silicone.');}
     if(m){
       if(own(m.subtract(domain)).volume()>Math.max(tol,m.volume()*1e-7)||hit(left,m)>tol||hit(right,m)>tol)throw Error('Closed master is not contained in the morph cavity.');
       if(s.siliconeCount===1&&!s.morphReference){
         // Explicit tool-only mode. Containment has already been checked
         // against the unchanged closed master. No silicone STL is created.
         siliconeMl=(domain.volume()-m.volume())/1000;masterMl=m.volume()/1000;
         if(siliconeMl<0)throw Error('Invalid Morph cavity capacity.');
       }else{
       const silicone=own(domain.subtract(m));
       if(s.siliconeCount===1)output.push(extract('morph-silicone-reference',silicone,'reference'));
       else{
         const split=siliconeParting(w,silicone,m,b,s,own,master);
         parting=split.report;
         for(const d of split.dams){
           if(hit(d.solid,left)>tol||hit(d.solid,right)>tol||hit(d.solid,base)>tol||hit(d.solid,m)>tol)throw Error('Temporary divider overlaps rigid tooling or master.');
           output.push({...extract(d.name,d.solid),purpose:d.purpose,stage:d.stage});
         }
         for(const r of split.regions)output.push(extract(r.name,r.solid,'reference'));
       }
       siliconeMl=silicone.volume()/1000;masterMl=m.volume()/1000;
       }
     }
   }
   if(cleanups.length||mount||gasket||seamGasket||alignment||lock||closure?.keepers.length){
     const verified=output.map(p=>own(toSolid(w,p.positions)));
     for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)
       if(!((output[i].purpose==='temporary-divider'&&output[j].role==='reference')||(output[j].purpose==='temporary-divider'&&output[i].role==='reference'))&&hit(verified[i],verified[j])>.002)throw Error('Exported Morph parts have an unintended assembly overlap.');
     if(closure?.keepers.length)for(const pin of closure.keepers){
       const i=output.findIndex(p=>p.name===pin.name),clip=closure.clips.find(c=>c.name===pin.clipName);
       if(i<0||hit(verified[i],clip.sweep)<.01||own(verified[i].subtract(pin.sweep)).volume()>tol)
         throw Error('Exported keeper no longer blocks clip lift or exceeds its checked path.');
       for(let j=0;j<verified.length;j++)if(i!==j&&hit(pin.sweep,verified[j])>tol)
         throw Error('Exported assembly obstructs keeper insertion or removal.');
     }
     if(lock)for(const p of lock.pins){
       const i=output.findIndex(a=>a.name===p.name);
       if(i<0||hit(own(verified[p.side].translate([0,0,p.lift])),verified[i])<.01||own(verified[i].subtract(p.sweep)).volume()>tol)throw Error('Exported Morph base lock lost nominal lift blocking.');
       for(let j=0;j<verified.length;j++)if(i!==j&&hit(p.sweep,verified[j])>tol)throw Error('Exported Morph base lock path is obstructed.');
     }
     if(alignment){
       const expected=lock?own(M.union([left,right,base,...alignment.pins.map(p=>p.solid)])):alignment.intended;
       const actual=own(M.union(verified.slice(0,3+alignment.pins.length)));
       const error=own(expected.subtract(actual)).volume()+own(actual.subtract(expected)).volume();
       if(error>Math.max(tol,expected.volume()*1e-6))throw Error('Exported Morph base alignment changed the intended tooling.');
       for(const socket of alignment.sockets)if(verified.slice(0,3).some(a=>hit(socket,a)>tol))throw Error('Exported Morph base alignment socket is obstructed.');
       alignment.report.serializedDifferenceMm3=error;
       alignment.report.serializedComparison=lock?'aligned shell and base with lock fixtures':'aligned shell and base';
     }
     if(lock){
       const expected=own(M.union([left,right,base,...lock.pins.map(p=>p.solid),...(alignment?.pins||[]).map(p=>p.solid)]));
       const actual=own(M.union(verified.slice(0,3+lock.pins.length+(alignment?.pins.length||0))));
       const error=own(expected.subtract(actual)).volume()+own(actual.subtract(expected)).volume();
       if(error>Math.max(tol,expected.volume()*1e-6))throw Error('Exported Morph base lock changed the intended tooling.');
       lock.report.serializedDifferenceMm3=error;
     }
     if(gasket&&hit(verified[2],gasket.groove)>tol)throw Error('Exported base obstructs the gasket groove.');
     if(seamGasket)for(const groove of seamGasket.grooves)if(hit(verified[0],groove)>tol||hit(verified[1],groove)>tol)throw Error('Exported walls obstruct a seam gasket groove.');
     if(mount)for(const {bore,topAccess} of mount.bores){
       if(verified.some(a=>hit(bore,a)>tol||hit(topAccess,a)>tol))throw Error('Exported Morph bolt path is obstructed.');
     }
   }
   const toolBounds=[left,right,base,...(lock?.pins.map(p=>p.solid)||[]),...(closure?.clips.map(c=>c.solid)||[]),...(closure?.keepers.map(c=>c.solid)||[])].map(x=>x.boundingBox()),gross=domain.volume()/1000;
   const dimensions=[0,1,2].map(k=>Math.max(...toolBounds.map(b=>b.max[k]))-Math.min(...toolBounds.map(b=>b.min[k])));
   const baseline=(b.size[0]+2*s.clearance)*(b.size[1]+2*s.clearance)*h/1000;
   return {master,parts:output,report:{type:'Height-following morph silicone tooling (experimental)',model:q,dimensions,materialMl:output.filter(p=>p.role==='tool').reduce((a,p)=>a+p.volumeMl,0),siliconeMl,siliconeGrams:siliconeMl==null?null:siliconeMl*s.density,castingMl:masterMl,morph:{algorithm:p?'convex-loft':detailed.algorithm,gridMm:detailed?.grid??null,roundedPaddingMm:detailed?.paddingMm??null,roundedExportCleanups:cleanups,roundedReferenceMl:detailed?.referenceMl??null,roundedMissingMm3:detailed?.missingMm3??null,projectionGridMm:detailed?.projectionGrid??null,roundedFieldWork:detailed?.fieldWork??null,roundedCacheEntries:detailed?.cacheEntries??null,roundedCacheHits:detailed?.cacheHits??null,bandOverlapMm:detailed?.overlapMm??null,bands:p?p.bands:detailed.bands,stepMm:p?p.step:detailed.step,directions:p?p.directions:null,grossCavityMl:gross,baselineGrossMl:baseline,grossSavingsPercent:(1-gross/baseline)*100,nominalXYMargin:s.clearance,nominalXYWall:s.wall,clips:closure?.metadata||[],clipGeometry:closure?.dimensions||null,keeperGeometry:closure?.keeperGeometry||null,keeperCount:closure?.keepers.length||0,baseMounts:mount?.mounts||[],baseAlignment:alignment?.report||null,baseLock:lock?.report||null,baseGasket:gasket?.metadata||null,seamGasket:seamGasket?.metadata||null,referenceStatus:s.siliconeCount>1?'multipart':siliconeMl==null?'unavailable':s.morphReference?'generated':'omitted',parting},warning:(p?'Experimental smooth morph tooling: convex lofts at different heights. ':detailed.algorithm==='rounded-field'?'Experimental rounded Morph: level-set expansion of conservative stepped cavity, with explicit padding. Rounded corners and transitions are faceted at the selected grid; volume may increase. Not an exact offset from the master. ':'Experimental detailed morph tooling: nonconvex stepped slabs, with conservative raster/offset. Visible steps are intentional; not a smooth surface reconstruction. ')+'Extra vertical allowance may increase volume; minimum Euclidean wall thickness is not certified. '+(siliconeMl==null?'Open/invalid source: gross capacity only, observed surfaces are not a reconstructed solid. ':'')+(s.siliconeCount===1&&!s.morphReference&&siliconeMl!=null?'Single-pour silicone reference STL explicitly omitted. Capacity from contained master and cavity volumes; no silicone topology or demolding claim. ':'')+(closure?'Separate sliding T-slot clips with integral rail stops are included; collision-free insertion checked in assembly coordinates. Clearance fit does not guarantee clamping force or retention. ': 'Separate shell halves require manual clamps. ')+(closure?.keepers.length?'Separate keeper pins block clip lift geometrically. Insert after sliding clips down; remove pins first. Clearance fit only, no retention strength or preload rating. ':'')+(parting?parting.warning+' ':'')+(mount?'Four external base through-bolts secure the wall halves to the removable base. Supply compatible bolts, washers and nuts; geometric access only, no strength or preload rating. ':'')+(lock?'Two removable horizontal base-lock pins block nominal shell lift. Remove pins before lifting shells; no preload or physical load rating. ':'')+(alignment?'Four removable base alignment dowels and blind sockets are included. Insert dowels in the base before seating the shell halves; clamp separately. Printed fit, assembly motion and retention are unverified. ':'')+(gasket?'Continuous base gasket groove provided; supply compatible seal material and verify compression. Junctions require separately fitted seal material. ':'')+(seamGasket?'Two contour-following vertical seam gasket grooves with checked base-mouth overlap are provided; seal junctions manually, verify compression and leak resistance. ':'')+'Base and wall seams require separate sealing, and the master must be secured. Inspect release and validate fit, strength and leakage physically. Exact concave 3D offsets are not included.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
