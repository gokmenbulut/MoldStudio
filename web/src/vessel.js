import {bounds,settings,transform,inspect,toSolid,expandMesh,hull} from './geometry.js';
import {vesselSupports} from './vessel-support.js';
import {adaptiveFiller} from './adaptive-filler.js';
import {scanCavity} from './cavity.js';
import {vesselSeam} from './vessel-seam.js';

// Upright jar mold-making fixture. Silicone is filled to the rim in two
// separate regions: outside and inside. The filler is NOT the final negative.
// The user must independently fixture the raised master and seal the base.
export function vesselTooling(w,raw,input){
 const s=settings(input);
 if(s.mode!=='vessel')throw Error('Invalid vessel tooling mode.');
 if(s.clearance<2||s.wall<2||s.floor<1||s.bottom<2)throw Error('Vessel tooling requires side/base silicone gaps >= 2 mm, wall >= 2 mm and base >= 1 mm.');
 const master=transform(raw,{...s,mode:'open'});
 for(let i=2;i<master.length;i+=3)master[i]+=s.bottom;
 const q=inspect(master),b=bounds(master),h=b.hi[2];
 if(s.vesselSupports&&(!q.closed||q.triangles>100000))throw Error('Master supports require a closed master with at most 100,000 triangles.');
 if(s.fillerAdaptive&&(!q.closed||q.triangles>100000))throw Error('Adaptive filler requires a closed master with at most 100,000 triangles.');
 if(s.fillerAdaptive&&s.fillerRadius!==0)throw Error('Adaptive filler requires automatic radius (0).');
 const f=scanCavity(master,{x:s.fillerX,y:s.fillerY,gap:s.fillerGap,radius:s.fillerRadius,depth:s.fillerDepth});
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const M=w.Manifold,block=(a,z)=>own(own(M.cube(z.map((x,k)=>x-a[k]))).translate(a));
   const cyl=(x,y,z0,z1,r)=>own(own(M.cylinder(z1-z0,r,r,96)).translate([x,y,z0]));
   const hit=(a,b)=>own(a.intersect(b)).volume(),tol=.001;
   const one=(solid,label)=>{const a=solid.decompose().map(own).filter(p=>Math.abs(p.volume())>1e-6);if(a.length!==1||solid.isEmpty())throw Error(label+' must be one connected solid.');return a[0];};
   // Preserve the legacy specialist path. Automatic vessel tooling uses an
   // exact projected convex contour with rounded 2D offsets; it retains all
   // observed XY points (including logo protrusions), without raster steps.
   const contour=!!input.contourVessel;
   if(contour&&(s.vesselMounts||s.vesselGasket||s.vesselSeamBolts||s.vesselSeamGasket||s.fillerX!==0||s.fillerY!==0))throw Error('Contour vessel requires centered filler and basic assembly.');
   let innerSection,outerSection;
   if(contour){
     const points=[];for(let i=0;i<master.length;i+=3)points.push([master[i],master[i+1]]);
     const outline=own(new w.CrossSection([hull(points)]));
     innerSection=own(outline.offset(s.clearance+.05,'Round',2,96));
     outerSection=own(innerSection.offset(s.wall,'Round',2,96));
     if(own(outline.subtract(innerSection)).area()>1e-5||own(innerSection.subtract(outerSection)).area()>1e-5)throw Error('Vessel contour containment failed.');
   }
   const ix=contour?Math.max(...innerSection.bounds().max.slice(0,1),-innerSection.bounds().min[0]):b.hi[0]+s.clearance,iy=contour?Math.max(innerSection.bounds().max[1],-innerSection.bounds().min[1]):b.hi[1]+s.clearance,ox=contour?Math.max(outerSection.bounds().max[0],-outerSection.bounds().min[0]):ix+s.wall,oy=contour?Math.max(outerSection.bounds().max[1],-outerSection.bounds().min[1]):iy+s.wall;
   const domain=contour?own(innerSection.extrude(h)):block([-ix,-iy,0],[ix,iy,h]),stock=contour?own(outerSection.extrude(h)):block([-ox,-oy,0],[ox,oy,h]);
   const shell=own(stock.subtract(domain)),[rr,ll]=shell.splitByPlane([1,0,0],0).map(own);
   let left=one(ll,'Left vessel shell'),right=one(rr,'Right vessel shell');
   // The two exterior bosses and corresponding bridge pins are outside the
   // fill domain. The bridge rests on the bosses with the fill opening exposed.
   const socket=s.pinRadius+s.pinFit,half=socket+2,foot=2*half;
   if(s.pinHeight+s.pinFit>=h-1||Math.abs(f.y)+half>=oy)throw Error('Bridge pin is too deep or too close to the box edge.');
   const bridgeZ=h+s.bridgeGap,bridgeTop=bridgeZ+s.wall;
   const shaftR=Math.min(f.radius,5),adaptiveMaster=s.fillerAdaptive?own(toSolid(w,master)):null;
   if(adaptiveMaster)one(adaptiveMaster,'Adaptive filler master');
   const adaptive=adaptiveMaster?adaptiveFiller({w,s,f,master:adaptiveMaster,own}):null;
   const filler=adaptive?adaptive.filler:cyl(f.x,f.y,f.bottom,h+.5,f.radius);
   let bridge=own(filler.add(cyl(f.x,f.y,h,bridgeTop,shaftR)));
   bridge=own(bridge.add(block([-ox-foot,f.y-half,bridgeZ],[ox+foot,f.y+half,bridgeTop])));
   for(const sign of [-1,1]){
     const cx=sign*(ox+half),x0=sign<0?-ox-foot:ox-s.wall*.5,x1=sign<0?-ox+s.wall*.5:ox+foot;
     let boss=block([x0,f.y-half,0],[x1,f.y+half,h]);
     if(contour){
       // A short exterior registration ear reaches the real contour while
       // the generated cavity is explicitly excluded from the ear.
       const start=sign<0?-ox-foot:0,end=sign<0?0:ox+foot;
       boss=own(block([start,-half,Math.max(0,h-s.pinHeight-3)],[end,half,h]).subtract(domain));
     }
     const bore=cyl(cx,f.y,h-s.pinHeight-s.pinFit,h+1,socket);
     if(hit(boss,domain)>tol||hit(bore,domain)>tol)throw Error('Registration boss or bore overlaps silicone cavity.');
     if(sign<0)left=one(own(own(left.add(boss)).subtract(bore)),'Left registered shell');
     else right=one(own(own(right.add(boss)).subtract(bore)),'Right registered shell');
     bridge=own(bridge.add(block([cx-half,f.y-half,h],[cx+half,f.y+half,bridgeTop])));
     bridge=own(bridge.add(cyl(cx,f.y,h-s.pinHeight,h+.5,s.pinRadius)));
   }
   bridge=one(bridge,'Filler and registration bridge');
   // Optional external feet with vertical through-holes, matching base holes,
   // and a continuous shallow gasket groove beneath the rectangular wall.
   // Fasteners and gasket material are external hardware, not printed seals.
   const fasteners=[],mountR=s.mountDiameter/2+s.mountClearance;
   const earHalf=mountR+3,earLength=2*earHalf,earH=Math.max(6,2*mountR+1);
   if(s.vesselMounts){
     if(earH>=h-1||ox/2<=earHalf+1)throw Error('Vessel too small for selected base bolts. Reduce diameter or disable mounts.');
     for(const sx of [-1,1])for(const sy of [-1,1]){
       const x=sx*ox/2,y=sy*(oy+earHalf);
       const y0=sy<0?-oy-earLength:oy-s.wall*.5,y1=sy<0?-oy+s.wall*.5:oy+earLength;
       const ear=block([x-earHalf,y0,0],[x+earHalf,y1,earH]);
       const hole=cyl(x,y,-s.floor-1,earH+1,mountR);
       let wall=sx<0?left:right;
       if(hit(ear,wall)<.01||hit(ear,domain)>tol||hit(hole,domain)>tol||hit(hole,wall)>tol)throw Error('Base mount cannot be placed outside the silicone wall.');
       wall=one(own(own(wall.add(ear)).subtract(hole)),'Base-mounted shell');
       if(sx<0)left=wall;else right=wall;
       fasteners.push({x,y,holeDiameter:2*mountR,earHeight:earH,gripLength:s.floor+earH});
     }
   }
   const seam=vesselSeam({M,s,left,right,domain,ix,iy,ox,oy,h,own,block,hit,one});
   left=seam.left;right=seam.right;
   const extra=Math.max(s.vesselMounts?earLength:0,seam.extra);
   let base=contour?own(own(own(outerSection.offset(Math.max(2,s.wall*.5),'Round',2,96)).extrude(s.floor)).translate([0,0,-s.floor])):block([-ox-foot-3,-oy-extra-3,-s.floor],[ox+foot+3,oy+extra+3,0]);
   for(const p of fasteners)base=own(base.subtract(cyl(p.x,p.y,-s.floor-1,1,mountR)));
   let gasket=null;
   if(s.vesselGasket){
     const width=Math.min(1.5,s.wall*.45),depth=Math.min(.8,s.floor*.35);
     if(width<.6||depth<.3)throw Error('Base or wall too thin for gasket groove.');
     const inset=(s.wall-width)/2;
     const a=block([-ox+inset,-oy+inset,-depth],[ox-inset,oy-inset,1]);
     const c=block([-ox+inset+width,-oy+inset+width,-depth-1],[ox-inset-width,oy-inset-width,2]);
     const groove=own(a.subtract(c));
     base=one(own(base.subtract(groove)),'Grooved base');
     gasket={width,depth,centerline:[2*(ox-s.wall/2),2*(oy-s.wall/2)],note:'Provide compatible compressible gasket or sealant separately; no leak guarantee.'};
   }
   const supportMaster=s.vesselSupports?(adaptiveMaster||own(toSolid(w,master))):null;
   if(supportMaster)one(supportMaster,'Supported master');
   const supports=supportMaster?vesselSupports({w,s,master,m:supportMaster,base,domain,b,own}):null;
   if(supports)base=supports.base;
   const displacement=own(bridge.intersect(domain)),displacementMl=displacement.volume()/1000;
   if(supports&&hit(base,bridge)>tol)throw Error('Master supports overlap the filler bridge.');
   if(hit(bridge,left)>tol||hit(bridge,right)>tol||hit(left,right)>tol||hit(left,domain)>tol||hit(right,domain)>tol||hit(base,left)>tol||hit(base,right)>tol||(!supports&&hit(base,domain)>tol))throw Error('Vessel tooling assembly overlaps.');
   const exportCleanups=[];
   const extract=(name,solid,role='tool')=>{
     let positions=expandMesh(solid.getMesh()),quality=inspect(positions);
     if(!quality.closed&&(adaptive||supports||contour)){
       // Only clean generated geometry. Bound the exact serialized change
       // and preserve the original assembly's collision checks below.
       for(const tolerance of [.0001,.001]){
         const candidate=own(solid.simplify(tolerance)),p=expandMesh(candidate.getMesh()),q=inspect(p);
         if(!q.closed)continue;
         const exact=own(toSolid(w,p));
         const difference=own(solid.subtract(exact)).volume()+own(exact.subtract(solid)).volume();
         if(difference>Math.max(tol,solid.volume()*1e-6))continue;
         exportCleanups.push({part:name,toleranceMm:tolerance,changedVolumeMm3:difference,originalDegenerate:quality.degenerate});
         positions=p;quality=q;solid=exact;break;
       }
     }
     if(!quality.closed)throw Error(name+' failed closed-mesh export validation: '+JSON.stringify(quality));
     return {name,positions,role,volumeMl:solid.volume()/1000};
   };
   const output=[extract('vessel-shell-left',left),extract('vessel-shell-right',right),extract('vessel-base',base),extract('vessel-filler-bridge',bridge)];
   let siliconeMl=null,masterMl=null,referenceStatus='Not available: source is not a validated solid.';
   if(q.closed){
     let m=adaptiveMaster||supportMaster;try{if(!m)m=own(toSolid(w,master));}catch(e){referenceStatus='Solid kernel rejected master.';}
     if(m){
       if(hit(bridge,m)>tol||own(m.subtract(domain)).volume()>Math.max(tol,m.volume()*1e-7))throw Error('Filler overlaps master or master is outside fill domain.');
       const available=own(own(domain.subtract(m)).subtract(displacement)),silicone=supports?own(available.subtract(supports.displacement)):available,parts=silicone.decompose().map(own).filter(p=>p.volume()>1e-6);
       // The flat mouth rim must split the inner and outer silicone regions.
       // Do not invent a two-part reference when the mouth is irregular.
       const exterior=parts.filter(p=>{const box=p.boundingBox();return Math.abs(box.min[0]+ix)<1e-4&&Math.abs(box.max[0]-ix)<1e-4&&Math.abs(box.min[1]+iy)<1e-4&&Math.abs(box.max[1]-iy)<1e-4;});
       if(parts.length===2&&exterior.length===1){
         output.push(extract('vessel-silicone-outer-reference',exterior[0],'reference'),extract('vessel-silicone-inner-reference',parts.find(p=>p!==exterior[0]),'reference'));
         siliconeMl=silicone.volume()/1000;masterMl=m.volume()/1000;referenceStatus='Two separate silicone regions, flat-rim assumption checked by solid decomposition.';
       }else referenceStatus='Fill does not split into exactly two silicone regions. Check flat rim and orientation; no net estimate.';
     }
   }
   if(adaptive){
     if(siliconeMl===null)throw Error('Adaptive filler requires two validated silicone regions. Check flat rim and orientation.');
     const exact=own(toSolid(w,output[3].positions));
     if(hit(exact,adaptiveMaster)>tol||own(exact.subtract(bridge)).volume()+own(bridge.subtract(exact)).volume()>Math.max(tol,bridge.volume()*1e-6))throw Error('Adaptive bridge failed serialized solid validation.');
   }
   if(supports){
     if(siliconeMl===null)throw Error('Master supports require two validated silicone regions. Check flat rim and orientation.');
     const exact=own(toSolid(w,output[2].positions));
     if(hit(exact,supportMaster)>tol||own(exact.subtract(base)).volume()+own(base.subtract(exact)).volume()>Math.max(tol,base.volume()*1e-6))throw Error('Supported base failed serialized solid validation.');
     for(const p of output.filter(p=>p.name!=='vessel-base'))if(hit(exact,own(toSolid(w,p.positions)))>tol)throw Error('Supported base overlaps another exported part.');
   }
   if(adaptive||supports){
     const verified=output.map(p=>own(toSolid(w,p.positions))),m=adaptiveMaster||supportMaster;
     for(let i=0;i<verified.length;i++){
       if(hit(verified[i],m)>tol)throw Error('Exported vessel part overlaps master.');
       for(let j=i+1;j<verified.length;j++)if(hit(verified[i],verified[j])>tol)throw Error('Exported vessel parts overlap.');
     }
     siliconeMl=output.filter(p=>p.role==='reference').reduce((n,p)=>n+p.volumeMl,0);
   }
   const bb=base.boundingBox();
   return {master,parts:output,report:{type:'Vessel silicone filler tooling (experimental)',model:q,dimensions:[bb.max[0]-bb.min[0],bb.max[1]-bb.min[1],bridgeTop+s.floor],materialMl:output.filter(p=>p.role==='tool').reduce((a,p)=>a+p.volumeMl,0),siliconeMl,siliconeGrams:siliconeMl===null?null:siliconeMl*s.density,castingMl:masterMl,vessel:{...f,contour:contour?'rounded-projected-hull':'rectangular',nominalSideGapMm:s.clearance,nominalWallMm:s.wall,rectangularCapacityMl:4*(b.hi[0]+s.clearance)*(b.hi[1]+s.clearance)*h/1000,adaptive:adaptive?.metadata||null,supports:supports?.metadata||null,exportCleanups,displacementMl,fillHeightMm:h,grossCapacityMl:domain.volume()/1000,referenceStatus,bridgeGap:s.bridgeGap,pinRadius:s.pinRadius,pinClearance:s.pinFit,baseGap:s.bottom,fasteners,gasket,seamFasteners:seam.fasteners,seamGrooves:seam.grooves},warning:'Experimental two-region silicone mold-making fixture, not a finished production mold. Fill inside and outside separately to the mouth rim, NOT above it. Keep the raised master securely fixed; seal and clamp the base and split walls. '+(supports?'Four integral support posts are provided; they leave openings in the outer silicone and do not resist buoyancy. Use separate anti-lift restraint and plan how to seal openings for later casting. ':'Supply separately designed supports. ')+''+(fasteners.length?'Four matching base bolt holes are provided; supply suitable bolts, washers and nuts. ':'')+(gasket?'A continuous base gasket groove is provided; supply compatible seal material separately. ':'')+(seam.fasteners.length?'Four transverse seam bolt holes join the wall halves; use matching external hardware. ':'')+(seam.grooves.length?'Two vertical seam grooves accept external gasket material; independently seal the junctions with the base and test leakage. ':'')+ (adaptive?' Stepped nested filler profiles are checked against the master with clearance guards; physical removal and cured silicone deformation remain unverified. ':' Filler is intended for straight upward removal and leaves a cylindrical recess in the inner silicone. ')+'A separately validated alignment/support strategy is required for subsequent product casting. '+(q.closed?'Solid checks performed if accepted by kernel. ':'Open STL: clearance is against observed triangles only; missing surfaces may hide collisions. No net silicone estimate. ')+referenceStatus+' Check actual cavity, print tolerances, physical extraction, sealing and material suitability.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
