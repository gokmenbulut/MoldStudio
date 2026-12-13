import {bounds,inspect,toSolid,expandMesh,transform,settings} from './geometry.js';
import {svgSolid} from './svg-solid.js';

// Local top-face marking. Work in physical mm; return source-coordinate
// triangle soup so existing unit, scale, project and restore semantics remain.
export function brandMaster(w,raw,input){
 const {widthMm,depthMm,xMm=0,yMm=0,kind,shapes,factor}=input;
 if(!['emboss','engrave'].includes(kind)||!Number.isFinite(widthMm)||widthMm<5||widthMm>200||!Number.isFinite(depthMm)||depthMm<.5||depthMm>5||![xMm,yMm].every(v=>Number.isFinite(v)&&Math.abs(v)<=500)||!Number.isFinite(factor)||factor<=0)throw Error('Invalid logo marking settings.');
 if(raw.length/9>100000)throw Error('Logo marking requires at most 100,000 master triangles.');
 const before=inspect(raw);if(!before.closed)throw Error('Logo marking requires a closed master.');
 const s=settings({scale:factor,mode:'open'}),p=transform(raw,s),b=bounds(p),originalBounds=bounds(raw),top=b.hi[2],owned=[],own=x=>(owned.push(x),x),tol=.002;
 const hit=(a,b)=>own(a.intersect(b)).volume(),one=a=>!a.isEmpty()&&a.decompose().map(own).length===1;
 try{
   const master=own(toSolid(w,p));if(!one(master))throw Error('Logo marking requires one connected master.');
   // Both emboss and engraving require complete solid backing beneath
   // every filled point. The extra 0.5 mm is not a strength guarantee.
   const backingDepth=(kind==='engrave'?depthMm:0)+.5;
   if(top<backingDepth)throw Error('Insufficient material beneath logo.');
   const logo=svgSolid(w,shapes,{widthMm,thicknessMm:backingDepth}),lb=bounds(logo.positions);
   const shift=[xMm-(lb.lo[0]+lb.hi[0])/2,yMm-(lb.lo[1]+lb.hi[1])/2,top-backingDepth-lb.lo[2]];
   const backing=own(own(toSolid(w,logo.positions)).translate(shift));
   if(own(backing.subtract(master)).volume()>tol)throw Error('Logo must fit completely on a flat solid top face with at least 0.5 mm backing.');
   const marking=svgSolid(w,shapes,{widthMm,thicknessMm:depthMm+.25}),mb=bounds(marking.positions);
   const tool=own(own(toSolid(w,marking.positions)).translate([xMm-(mb.lo[0]+mb.hi[0])/2,yMm-(mb.lo[1]+mb.hi[1])/2,top-(kind==='emboss'?.25:depthMm)-mb.lo[2]]));
   const changed=own(kind==='emboss'?master.add(tool):master.subtract(tool));
   if(!one(changed))throw Error('Logo marking must preserve one connected master.');
   const intended=kind==='emboss'?own(tool.subtract(master)):own(tool.intersect(master));
   if(intended.volume()<=tol)throw Error('Logo marking produces no measurable change.');
   const physical=expandMesh(changed.getMesh());
   if(physical.length/9>200000||!inspect(physical).closed)throw Error('Marked model failed closed STL check.');
   const center=originalBounds.lo.map((v,k)=>(v+originalBounds.hi[k])/2);
   const positions=new Float32Array(physical.length);
   for(let i=0;i<physical.length;i++)positions[i]=physical[i]/factor+(i%3===2?originalBounds.lo[2]:center[i%3]);
   const after=inspect(positions);if(!after.closed)throw Error('Marked source coordinates failed closed STL check.');
   const exact=own(toSolid(w,transform(positions,s)));
   // Since the footprint is completely backed, XY bounds and bottom are
   // unchanged; check the actual round-trip solid and preserve all outside geometry.
   const difference=own(exact.subtract(changed)).volume()+own(changed.subtract(exact)).volume();
   if(!one(exact)||difference>Math.max(tol,changed.volume()*1e-6))throw Error('Marked model failed serialized geometry verification.');
   const actualDelta=kind==='emboss'?own(exact.subtract(master)):own(master.subtract(exact));
   const unintended=kind==='emboss'?own(master.subtract(exact)):own(exact.subtract(master));
   if(unintended.volume()>tol||own(actualDelta.subtract(intended)).volume()+own(intended.subtract(actualDelta)).volume()>Math.max(tol,changed.volume()*1e-6))throw Error('Logo edit changed unintended geometry.');
   return {positions,report:{before,after,branding:{kind,widthMm,depthMm,xMm,yMm,changedMl:actualDelta.volume()/1000,serializedDifferenceMm3:difference,curveApproximation:true,physicalVerified:false}}};
 }finally{for(const a of owned.reverse())a.delete();}
}
