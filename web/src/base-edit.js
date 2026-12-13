import {bounds,inspect,toSolid,expandMesh} from './geometry.js';

// Actual component edit: a solid external fastening tab with a through-hole.
// Never fill an existing base opening or change the cavity/other components.
export function editBase(w,result,s){
 if(!s.baseTabEnabled||!['profile','adapted','vessel','morph'].includes(s.mode))return result;
 const index=result.parts.findIndex(p=>p.name===s.mode+'-base'&&p.role==='tool');
 if(index<0)throw Error('Base editing requires a separate rigid base.');
 const p=result.parts[index],bb=bounds(p.positions),owned=[],own=x=>(owned.push(x),x),M=w.Manifold,tol=.002;
 if(result.parts.reduce((n,p)=>n+p.positions.length/9,0)+result.master.length/9>400000||result.parts.length>32)throw Error('Base editing exceeds the geometry budget.');
 const length=s.baseTabLength,width=s.baseTabWidth,rad=s.baseTabHole/2,y=s.baseTabY,sign=s.baseTabSide==='positive'?1:-1;
 if(s.floor<2||Math.min(length,width)/2-rad<2)throw Error('Base tab needs a floor at least 2 mm thick and at least 2 mm material around its hole.');
 const edge=sign>0?bb.hi[0]:bb.lo[0],x=edge+sign*length/2;
 const block=(a,b)=>own(own(M.cube(b.map((v,k)=>v-a[k]))).translate(a));
 const hit=(a,b)=>own(a.intersect(b)).volume();
 const one=(a)=>!a.isEmpty()&&a.decompose().map(own).length===1;
 try{
   const base=own(toSolid(w,p.positions));
   const attachment=block([sign>0?edge-1:edge,y-width/2,-s.floor],[sign>0?edge:edge+1,y+width/2,0]);
   if(own(attachment.subtract(base)).volume()>tol)throw Error('Base tab attachment is not fully supported. Move it along Y or reduce its width.');
   const stock=block([sign>0?edge-1:edge-length,y-width/2,-s.floor],[sign>0?edge+length:edge+1,y+width/2,0]);
   const hole=own(own(M.cylinder(s.floor+2,rad,rad,64)).translate([x,y,-s.floor-1]));
   if(hit(hole,base)>tol)throw Error('Base tab hole intersects original base.');
   const modified=own(own(base.add(stock)).subtract(hole)),added=own(modified.subtract(base));
   if(!one(modified)||added.volume()<=0||own(base.subtract(modified)).volume()>tol)throw Error('Base tab does not preserve the original base.');
   const positions=expandMesh(modified.getMesh());
   if(!inspect(positions).closed)throw Error('Edited base failed closed STL check.');
   const exact=own(toSolid(w,positions));
   const difference=own(exact.subtract(modified)).volume()+own(modified.subtract(exact)).volume();
   if(!one(exact)||difference>Math.max(tol,modified.volume()*1e-6)||own(base.subtract(exact)).volume()>tol||hit(exact,hole)>tol)throw Error('Edited base failed exact STL verification.');
   for(const other of [{positions:result.master},...result.parts.filter((_,i)=>i!==index)]){
     const otherSolid=own(toSolid(w,other.positions));
     if(hit(exact,otherSolid)>tol)throw Error('Edited base overlaps another assembly component.');
   }
   const parts=result.parts.map((a,i)=>i===index?{...a,positions,volumeMl:exact.volume()/1000}:a);
   const boxes=parts.filter(p=>p.role!=='reference').map(p=>bounds(p.positions));
   const dimensions=[0,1,2].map(k=>Math.max(...boxes.map(b=>b.hi[k]))-Math.min(...boxes.map(b=>b.lo[k])));
   return {...result,parts,report:{...result.report,dimensions,materialMl:result.report.materialMl+(exact.volume()-base.volume())/1000,baseEdit:{part:p.name,side:s.baseTabSide,lengthMm:length,widthMm:width,holeDiameterMm:2*rad,holeCenterMm:[x,y],addedMl:(exact.volume()-base.volume())/1000,serializedDifferenceMm3:difference,physicalStrengthVerified:false},warning:result.report.warning+' External base tab added; inspect the assembly and verify fastener strength and print orientation physically.'}};
 }finally{for(const a of owned.reverse())a.delete();}
}
