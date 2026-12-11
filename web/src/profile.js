import {bounds,settings,transform,inspect,toSolid,expandMesh,area} from './geometry.js';
import {projectedRows} from './projection.js';

// Split open-top silhouette tooling. Side walls are extruded vertically,
// NOT a constant-distance 3D offset. Never use an open mesh as a solid.
export function profileBox(w,raw,input){
 const s=settings(input);
 if(s.mode!=='profile')throw Error('Invalid profile mode.');
 if(s.clearance<1||s.wall<1||s.floor<1)throw Error('Use margin, wall and base thickness of at least 1 mm.');
 const master=transform(raw,{...s,mode:'open'});
 for(let i=2;i<master.length;i+=3)master[i]+=s.bottom;
 const q=inspect(master),b=bounds(master),h=b.hi[2]+s.top;
 const projection=projectedRows(master,s.profileResolution);
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const M=w.Manifold,C=w.CrossSection;
   const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
   const section=polys=>own(new C(polys));
   const oneSection=(cs,label)=>{const a=cs.decompose().map(own);if(a.length!==1||cs.isEmpty())throw Error(label+' is disconnected; increase the side margin or choose another orientation.');};
   const one=(solid,label)=>{const a=solid.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6);if(a.length!==1||solid.isEmpty())throw Error(label+' must be one connected solid.');return a[0];};
   const raster=section(projection.polygons);
   // Remove enclosed holes again after offset closes narrow passages.
   const filled=cs=>section(cs.toPolygons().filter(p=>area(p)>0));
   const inner=filled(own(raster.offset(s.clearance,'Miter')));
   oneSection(inner,'Profile cavity');
   const outer=filled(own(inner.offset(s.wall,'Miter')));
   oneSection(outer,'Outer profile');
   const omitted=own(raster.subtract(inner));
   if(omitted.area()>1e-5)throw Error('Projected surface is not contained in the cavity.');
   const domain=own(inner.extrude(h)),outerSolid=own(outer.extrude(h));
   const shell=own(outerSolid.subtract(domain));
   const [rightRaw,leftRaw]=shell.splitByPlane([1,0,0],0).map(own);
   let left=one(leftRaw,'Left profile wall'),right=one(rightRaw,'Right profile wall');
   if(Math.abs(left.volume()+right.volume()-shell.volume())>Math.max(.001,shell.volume()*1e-6))throw Error('Profile split lost material.');
   const ob=outer.bounds(),pad=Math.max(4,s.wall);
   const cube=(a,z)=>own(own(M.cube(z.map((x,k)=>x-a[k]))).translate(a));
   const volumeHit=(a,b)=>own(a.intersect(b)).volume();
   const flanges=[];
   // Optional horizontal through-bolts at two opposite ends of the X=0 seam.
   // Add ears only if both attach to their respective wall and remain outside
   // the cavity. No holes through the silicone wall.
   if(s.profileBolts){
     const r=s.pinRadius+s.pinFit,half=Math.max(4,r+2),length=Math.max(8,2*r+4);
     if(h<2*r+5)throw Error('Profile too short for the selected bolt diameter.');
     const crossings=[];
     for(const poly of outer.toPolygons())for(let i=0;i<poly.length;i++){
       const a=poly[i],b=poly[(i+1)%poly.length];
       if(a[0]===0)crossings.push(a[1]);
       if((a[0]<0&&b[0]>0)||(a[0]>0&&b[0]<0))crossings.push(a[1]+(b[1]-a[1])*(-a[0])/(b[0]-a[0]));
     }
     if(crossings.length<2)throw Error('Cannot locate two seam ends for bolt ears.');
     for(const sign of [-1,1]){
       const end=sign<0?Math.min(...crossings):Math.max(...crossings);
       const near=end-sign*Math.min(s.wall*.45,1.5),far=end+sign*length,y0=Math.min(near,far),y1=Math.max(near,far),y=end+sign*(length/2);
       const l=cube([-half,y0,0],[0,y1,h]),rr=cube([0,y0,0],[half,y1,h]);
       if(volumeHit(l,left)<.01||volumeHit(rr,right)<.01)throw Error('Bolt ear cannot attach on both sides of the seam. Disable bolt ears or change orientation.');
       if(volumeHit(l,domain)>.001||volumeHit(rr,domain)>.001)throw Error('Bolt ear would enter the silicone cavity. Disable bolt ears or change orientation.');
       left=own(left.add(l));right=own(right.add(rr));
       const z=h/2;
       const cutter=own(own(own(M.cylinder(2*half+2,r,r,32)).rotate([0,90,0])).translate([-half-1,y,z]));
       if(volumeHit(cutter,domain)>.001||volumeHit(cutter,left)<.01||volumeHit(cutter,right)<.01)throw Error('Bolt hole does not safely pass through both ears.');
       left=one(own(left.subtract(cutter)),'Left bolted wall');
       right=one(own(right.subtract(cutter)),'Right bolted wall');
       flanges.push({y,z,holeDiameter:2*r});
     }
   }
   const lb=left.boundingBox(),rb=right.boundingBox();
   const base=cube([Math.min(ob.min[0],lb.min[0],rb.min[0])-pad,Math.min(ob.min[1],lb.min[1],rb.min[1])-pad,-s.floor],[Math.max(ob.max[0],lb.max[0],rb.max[0])+pad,Math.max(ob.max[1],lb.max[1],rb.max[1])+pad,0]);
   const extract=(name,solid,role='tool')=>{
     const positions=expandMesh(solid.getMesh()),quality=inspect(positions);
     if(!quality.closed)throw Error(name+' failed closed-mesh export validation.');
     return {name,positions,role,volumeMl:solid.volume()/1000};
   };
   const output=[extract('profile-shell-left',left),extract('profile-shell-right',right),extract('profile-base',base)];
   const tol=.001;
   if(volumeHit(left,right)>tol||volumeHit(left,domain)>tol||volumeHit(right,domain)>tol||volumeHit(base,domain)>tol)throw Error('Profile assembly overlaps the cavity or another wall.');
   let siliconeMl=null,masterMl=null,warning='';
   if(q.closed){
     let m;
     try{m=own(toSolid(w,master));}catch(e){warning=' Master was not accepted by the solid kernel.';}
     if(m){
       const missing=own(m.subtract(domain));
       if(missing.volume()>Math.max(tol,m.volume()*1e-7))throw Error('Master is outside profile cavity.');
       const silicone=own(domain.subtract(m));
       output.push(extract('profile-silicone-reference',silicone,'reference'));
       siliconeMl=silicone.volume()/1000;masterMl=m.volume()/1000;
     }
   }
   const gross=domain.volume()/1000,baseline=(b.size[0]+2*s.clearance)*(b.size[1]+2*s.clearance)*h/1000;
   const bb=base.boundingBox();
   return {master,parts:output,report:{type:'Projected silhouette silicone tooling (experimental)',model:q,dimensions:[bb.max[0]-bb.min[0],bb.max[1]-bb.min[1],h+s.floor],materialMl:output.filter(p=>p.role==='tool').reduce((a,p)=>a+p.volumeMl,0),siliconeMl,siliconeGrams:siliconeMl===null?null:siliconeMl*s.density,castingMl:masterMl,profile:{resolutionMm:projection.step,gridSize:projection.gridSize,projectedAreaMm2:projection.area,filledHoleCells:projection.filledHoles,grossCavityMl:gross,baselineGrossMl:baseline,grossSavingsPercent:(1-gross/baseline)*100,flanges},warning:'Experimental open-top XY silhouette tooling: vertical walls, NOT a constant-distance 3D surface offset. Grid and miter corners can add clearance. '+(siliconeMl===null?'Source is not a validated solid: only gross empty cavity capacity is reported, not net silicone consumption. ':'')+(flanges.length?'Through-bolt ears provided; choose matching hardware and washers. ':'No integrated fasteners; clamp manually. ')+'Base and seam require sealing and physical leak/strength/release tests. Master needs secure seating or supports; no automatic undercut, ventilation or hollow-vessel filler analysis.'+warning}};
 }finally{for(const x of owned.reverse())x.delete();}
}
