import {bounds,settings,transform,inspect,toSolid,expandMesh,area} from './geometry.js';
import {projectedRows} from './projection.js';

// Integral open-top silhouette tray for a flat-seated physical master.
// No split seam, no separately mounted base, no automatic master alteration.
export function trayBox(w,raw,input){
 const s=settings(input);
 if(s.mode!=='tray')throw Error('Invalid tray mode.');
 if(s.bottom!==0||s.clearance<1||s.wall<1||s.floor<1||s.top<1)throw Error('Tray requires zero bottom gap and at least 1 mm margin, wall, floor and top cover.');
 const master=transform(raw,{...s,mode:'open'}),q=inspect(master),b=bounds(master);
 if(!q.closed)throw Error('Tray requires a closed master with a flat seating face.');
 const h=b.hi[2]+s.top,projection=projectedRows(master,s.profileResolution);
 let contact=0;
 for(let i=0;i<master.length;i+=9){
   if(master[i+2]!==0||master[i+5]!==0||master[i+8]!==0)continue;
   const cross=(master[i+3]-master[i])*(master[i+7]-master[i+1])-(master[i+4]-master[i+1])*(master[i+6]-master[i]);
   if(cross<0)contact-=cross/2;
 }
 const seatingRatio=contact/projection.area;
 if(seatingRatio<.25)throw Error('Tray master lacks sufficient flat seating area at Z=0 (at least 25% of projected footprint). Reorient or choose another mold type.');
 const owned=[],own=x=>(owned.push(x),x),tol=.002;
 try{
   const C=w.CrossSection,section=polys=>own(new C(polys));
   const oneSection=(cs,label)=>{if(cs.isEmpty()||cs.decompose().map(own).length!==1)throw Error(label+' must be connected; adjust margin or orientation.');};
   const oneSolid=(solid,label)=>{if(solid.isEmpty()||solid.decompose().map(own).length!==1)throw Error(label+' must be one connected solid.');};
   const filled=cs=>section(cs.toPolygons().filter(p=>area(p)>0));
   const raster=section(projection.polygons),inner=filled(own(raster.offset(s.clearance,'Miter'))),outer=filled(own(inner.offset(s.wall,'Miter')));
   oneSection(inner,'Tray cavity');oneSection(outer,'Tray outer footprint');
   if(own(raster.subtract(inner)).area()>1e-5)throw Error('Tray cavity does not contain projected master.');
   const domain=own(inner.extrude(h)),stock=own(own(outer.extrude(h+s.floor)).translate([0,0,-s.floor]));
   const tool=own(stock.subtract(domain)),m=own(toSolid(w,master));oneSolid(m,'Tray master');oneSolid(tool,'Tray tool');
   if(own(m.subtract(domain)).volume()>Math.max(tol,m.volume()*1e-7))throw Error('Master is outside tray cavity.');
   const silicone=own(domain.subtract(m));oneSolid(silicone,'Tray silicone');
   const extract=(name,solid,role)=>{const positions=expandMesh(solid.getMesh()),quality=inspect(positions);if(!quality.closed)throw Error(name+' failed closed STL check.');const exact=own(toSolid(w,positions));oneSolid(exact,name);if(Math.abs(exact.volume()-solid.volume())>Math.max(tol,solid.volume()*1e-6))throw Error(name+' changed volume during STL conversion.');return {part:{name,positions,role,volumeMl:exact.volume()/1000},exact};};
   const a=extract('tray-box',tool,'tool'),r=extract('tray-silicone-reference',silicone,'reference');
   for(const [x,y] of [[a.exact,m],[r.exact,m],[a.exact,r.exact]])if(own(x.intersect(y)).volume()>tol)throw Error('Tray output has unintended overlap.');
   const reconstructed=own(r.exact.add(m));
   if(own(domain.subtract(reconstructed)).volume()+own(reconstructed.subtract(domain)).volume()>Math.max(tol,domain.volume()*1e-6))throw Error('Tray reference does not reconstruct the intended cavity.');
   const gross=domain.volume()/1000,baseline=(b.size[0]+2*s.clearance)*(b.size[1]+2*s.clearance)*h/1000,siliconeMl=r.part.volumeMl;
   return {master,parts:[a.part,r.part],report:{type:'Integral silhouette tray (experimental)',model:q,dimensions:bounds(a.part.positions).size,materialMl:a.part.volumeMl,siliconeMl,siliconeGrams:siliconeMl*s.density,castingMl:m.volume()/1000,tray:{resolutionMm:projection.step,flatContactMm2:contact,seatingPercent:100*seatingRatio,grossCavityMl:gross,baselineGrossMl:baseline,grossSavingsPercent:100*(1-gross/baseline),fillHeightMm:h,integralBase:true,physicalFitVerified:false},warning:'Experimental integral open-top silhouette tray for a flat-seated master. No split seam, no exact 3D surface offset. Flat contact is geometric only: secure and seal the master to the base, prevent silicone underflow, check release, print sealing and physical fit. Printed tool is not the final silicone mold.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
