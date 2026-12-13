import {bounds,settings,transform,inspect,toSolid,expandMesh,area,hull} from './geometry.js';
import {selectFootprint,quarterTurn} from './envelope-footprint.js';
import {projectedRows} from './projection.js';
function outline(p){const points=[];for(let i=0;i<p.length;i+=3)points.push([p[i],p[i+1]]);return hull(points);}
// Only accept two horizontal levels, vertical side triangles and a full
// convex cap. An open STL can have a missing face, so also check both
// projected outlines. This selects tooling only and never repairs a mesh.
function straightPrism(p,b){
 const caps=[0,0],levels=new Map();
 for(let i=0;i<p.length;i+=9){
   const z=p[i+2];
   for(let j=i;j<i+9;j+=3){
     const height=p[j+2];
     if(height!==b.lo[2]&&height!==b.hi[2])return false;
     const key=p[j]+','+p[j+1];
     levels.set(key,(levels.get(key)||0)|(height===b.hi[2]?2:1));
   }
   const cross=(p[i+3]-p[i])*(p[i+7]-p[i+1])-(p[i+4]-p[i+1])*(p[i+6]-p[i]);
   if(z===p[i+5]&&z===p[i+8])caps[Number(z===b.hi[2])]+=Math.abs(cross)*.5;
   else if(cross!==0)return false;
 }
 if(!caps[0]&&!caps[1])return false;
 const perimeter=outline(p),a=Math.abs(area(perimeter));
 return a>0&&caps.some(c=>Math.abs(c-a)<=a*1e-7)&&
   perimeter.every(point=>levels.get(point.join(','))===3);
}

// Near-convex shallow masters benefit from exact smooth contour tooling
// rather than a sampled roof and its extra offset allowance. The hull
// contains every projected triangle; raster is used only for selection.
export function compactFootprint(master,resolution){
 const b=bounds(master),[x,y,z]=b.size;if(z>Math.min(x,y)*.22)return straightPrism(master,b);
 const h=Math.abs(area(outline(master)));if(!(h>0))return false;
 try{return projectedRows(master,resolution).area>=h*.96;}catch{return false;}
}

// A convex frustum bounds every triangle if it bounds every vertex.
// The volume check excludes hollow, stepped and off-axis shapes with
// substantial unused space. Use only a validated closed source.
export function roundTaper(master,quality){
 if(!quality.closed)return null;
 const {lo,hi,size:[x,y,height]}=bounds(master);
 if(Math.abs(x-y)>.002*Math.max(x,y))return null;
 const radius=i=>Math.hypot(master[i],master[i+1]);
 let bottom=0,top=0;
 for(let i=0;i<master.length;i+=3){
   if(master[i+2]===lo[2])bottom=Math.max(bottom,radius(i));
   if(master[i+2]===hi[2])top=Math.max(top,radius(i));
 }
 const slope=(top-bottom)/height;
 if(Math.min(bottom,top)<2||Math.abs(slope)>.75||Math.abs(top-bottom)<.1)return null;
 const volume=Math.PI*height*(bottom*bottom+bottom*top+top*top)/3;
 if(Math.abs(quality.volumeMl*1000-volume)>.005*volume)return null;
 for(let i=0;i<master.length;i+=3){
   if(radius(i)>bottom+slope*(master[i+2]-lo[2])+.00001)return null;
 }
 return {bottom,top,slope};
}

// Printable silicone container derived from the observed triangle footprint.
// No signed-distance evaluation of a damaged master, no hole filling or
// remeshing. All 3D Boolean operations are on clean generated primitives.
export function surfaceEnvelope(w,raw,input,{flat=false,exactHull=false,taper=null}={}){
 const s=settings(input),master=transform(raw,{...s,mode:'open'}),q=inspect(master),b=bounds(master);
 const selected=selectFootprint(master,s.profileResolution),p=selected.footprint,h=b.hi[2]+s.top;
 const owned=[],own=x=>(owned.push(x),x),M=w.Manifold,C=w.CrossSection,tol=.002;
 try{
   const section=polys=>own(new C(polys));
   const oneSection=(cs,label)=>{if(cs.isEmpty()||cs.decompose().map(own).length!==1)throw Error(label+' is disconnected.');return cs;};
   const one=(solid,label)=>{if(solid.isEmpty()||solid.decompose().map(own).length!==1)throw Error(label+' is disconnected.');return solid;};
   const filled=cs=>section(cs.toPolygons().filter(p=>area(p)>0));
   const exportAllowanceMm=.05;
   let nominalDomain,domain,stock,outer;
   if(taper){
     // Circumscribe the circular section. Convert normal thickness to
     // radial thickness and continue the slope through the open rim.
     const {bottom,slope}=taper,n=128,cos=Math.cos(Math.PI/n);
     const radius=(z,d)=>(bottom+slope*z+d*Math.hypot(1,slope))/cos;
     const cone=(d,name)=>one(own(M.cylinder(h,radius(0,d),radius(h,d),n)),name);
     nominalDomain=cone(s.clearance,'Nominal cavity');
     domain=cone(s.clearance+exportAllowanceMm,'Cavity');
     stock=cone(s.clearance+exportAllowanceMm+s.wall,'Stock');
     outer=oneSection(own(stock.slice(0)),'Base outline');
     if(own(nominalDomain.subtract(domain)).volume()>tol||own(domain.subtract(stock)).volume()>tol)throw Error('Taper coverage failed.');
   }else{
     const raster=oneSection(section(exactHull?[outline(selected.master)]:p.polygons),'Sweep footprint');
     const observed=exactHull?raster:section(p.originalPolygons);
     // A physical 0.05 mm extra clearance separates the nominal safety
     // volume from the final exported wall. Float32 STL rounding must never
     // invade that nominal volume; do not relax the collision tolerance.
     const nominal=oneSection(filled(own(raster.offset(s.clearance,'Round',2,64))),'Nominal cavity');
     const inner=oneSection(filled(own(raster.offset(s.clearance+exportAllowanceMm,'Round',2,64))),'Cavity');
     outer=oneSection(filled(own(inner.offset(s.wall,'Round',2,64))),'Outer wall');
     if(own(observed.subtract(nominal)).area()>1e-5||own(nominal.subtract(inner)).area()>1e-5||own(inner.subtract(outer)).area()>1e-5)throw Error('Footprint coverage failed.');
     nominalDomain=one(own(nominal.extrude(h)),'Nominal cavity');
     domain=one(own(inner.extrude(h)),'Cavity');
     stock=one(own(outer.extrude(h)),'Stock');
   }
   const hit=(a,b)=>own(a.intersect(b)).volume();
   const shell=one(own(stock.subtract(domain)),'Shell');
   const output=[];
   const extract=(name,solid)=>{
     // Simplify only a generated tool if STL float32 serialization collapses
     // a tiny edge. Never simplify the uploaded model.
     let positions=expandMesh(solid.getMesh()),quality=inspect(positions);
     if(!quality.closed)for(const e of [.0001,.001]){
       const candidate=own(solid.simplify(e)),p=expandMesh(candidate.getMesh()),q=inspect(p);
       if(!q.closed)continue;
       const exact=own(toSolid(w,p));
       if(own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume()>Math.max(tol,solid.volume()*1e-6))continue;
       positions=p;quality=q;solid=exact;break;
     }
     if(!quality.closed)throw Error(name+' failed closed STL check.');
     const exact=own(toSolid(w,positions));
     if(hit(solid,domain)>tol)throw Error(name+' enters the designed cavity.');
     if(hit(exact,nominalDomain)>tol)throw Error(name+' enters the nominal safety cavity.');
     const change=own(solid.subtract(exact)).volume()+own(exact.subtract(solid)).volume();
     if(change>Math.max(tol,solid.volume()*1e-6))throw Error(name+' changed during STL serialization.');
     output.push({name,positions:selected.rotated?quarterTurn(positions,true):positions,role:'tool',volumeMl:exact.volume()/1000});
     return exact;
   };
   const baseProfile=oneSection(own(outer.offset(Math.max(2,s.wall*.5),'Round',2,64)),'Base');
   const base=one(own(own(baseProfile.extrude(s.floor)).translate([0,0,-s.floor])),'Base');
   if(flat){
     // Avoid a coplanar wall/base union. Extrude the rounded outer profile
     // through the floor, then subtract the cavity as one solid.
     const stockWithFloor=own(own(outer.extrude(h+s.floor)).translate([0,0,-s.floor]));
     const full=one(own(stockWithFloor.subtract(domain)),'Integral tray');extract('tray-box',full);
   }else{
     const [right,left]=shell.splitByPlane([1,0,0],0).map(own);
     one(left,'Left wall');one(right,'Right wall');
     if(Math.abs(left.volume()+right.volume()-shell.volume())>Math.max(tol,shell.volume()*1e-6))throw Error('Split lost material.');
     const l=extract('morph-shell-left',left),r=extract('morph-shell-right',right),f=extract('morph-base',base);
     if(hit(l,r)>tol||hit(l,f)>tol||hit(r,f)>tol)throw Error('Tool parts overlap.');
   }
   let siliconeMl=null,castingMl=null;
   // Only a genuinely closed, kernel-accepted source may produce a volume
   // estimate; containment is checked without subtracting the master mesh.
   if(q.closed){
     const m=own(toSolid(w,selected.master));
     if(own(m.subtract(domain)).volume()>Math.max(tol,m.volume()*1e-7))throw Error('Master is outside the cavity.');
     castingMl=m.volume()/1000;siliconeMl=domain.volume()/1000-castingMl;
     if(siliconeMl<0)throw Error('Invalid volume estimate.');
   }
   const allBounds=output.map(x=>bounds(x.positions));
   const dimensions=[0,1,2].map(k=>Math.max(...allBounds.map(x=>x.hi[k]))-Math.min(...allBounds.map(x=>x.lo[k])));
   return {master,parts:output,report:{type:taper?'Split tapered tooling':flat?'Integral silhouette tray':'Split silhouette silicone tooling',model:q,dimensions,materialMl:output.reduce((n,x)=>n+x.volumeMl,0),siliconeMl,siliconeGrams:siliconeMl===null?null:siliconeMl*s.density,castingMl,envelope:{algorithm:taper?'round-taper':exactHull?'rounded-exact-footprint':'conservative-projection-sweep',axis:selected.axis,gridMm:p.step,exportAllowanceMm,candidateAreasMm2:selected.candidates,observedAreaMm2:p.area,sweepAreaMm2:p.sweepArea,cavityMl:domain.volume()/1000,triangleRows:p.triangleRows,sourceUnmodified:true,physicalVerified:false},warning:taper?'Open-top tapered tooling. Clamp and seal the base and verify release.':'Vertical XY silhouette tooling, not an exact 3D surface offset. No source remeshing. Secure and seal the master; verify physical release and sealing. '+(q.closed?'':'Open source: no net silicone volume or solid-model fit verification.')}};
 }finally{for(const x of owned.reverse())x.delete();}
}
