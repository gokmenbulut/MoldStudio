import {adaptedBox,maxAdaptedTriangles} from './adapted.js';
import {settings,inspect,bounds,toSolid} from './geometry.js';

// Thin poured silicone layer: reuse the existing bounded 3D dilation,
// rather than treating a silhouette as a constant thickness surface.
export function skinMold(w,raw,input){
 const s=settings(input);
 if(s.mode!=='skin'||s.wall<2||s.floor<2||s.bottom!==0||s.envelope)throw Error('Skin mold requires wall/base >= 2 mm, zero bottom gap and a closed master.');
 if(s.skinInlet>s.skinThickness/2)throw Error('Skin inlet radius must not exceed half the nominal silicone thickness.');
 if(raw.length/9>maxAdaptedTriangles)throw Error('Skin mold uses the bounded 3D offset engine: at most 1,200 master triangles.');
 const result=adaptedBox(w,raw,{...s,mode:'adapted',clearance:s.skinThickness,pourRadius:s.skinInlet});
 const owned=[],own=x=>(owned.push(x),x),tol=.01;
 try{
   const master=own(toSolid(w,result.master)),solids=result.parts.map(p=>own(toSolid(w,p.positions)));
   for(let i=0;i<solids.length;i++){
     const a=solids[i],p=result.parts[i];
     if(!inspect(p.positions).closed||a.isEmpty()||a.decompose().map(own).filter(x=>Math.abs(x.volume())>1e-6).length!==1)throw Error('Skin mold exported part is not a closed connected solid.');
     if(Math.abs(a.volume()/1000-p.volumeMl)>Math.max(tol/1000,p.volumeMl*1e-6))throw Error('Skin mold exported volume changed.');
     for(const b of [master,...solids.slice(i+1)])if(own(a.intersect(b)).volume()>tol)throw Error('Skin mold exported parts overlap.');
   }
   const a=result.report.adapted,b=bounds(result.master),reference=solids[3].volume()/1000;
   const boxMl=((b.size[0]+2*s.skinThickness)*(b.size[1]+2*s.skinThickness)*(b.size[2]+s.skinThickness)-master.volume())/1000;
   const parts=result.parts.map((p,i)=>({...p,name:['skin-shell-left','skin-shell-right','skin-base','skin-silicone-reference'][i],purpose:i===3?'thin-silicone-reference':'skin-casting-tool',volumeMl:solids[i].volume()/1000}));
   const {adapted,...report}=result.report;
   return {...result,parts,report:{...report,type:'Thin poured silicone skin (experimental)',materialMl:parts.slice(0,3).reduce((n,p)=>n+p.volumeMl,0),siliconeMl:reference,siliconeGrams:reference*s.density,skin:{nominalThicknessMm:s.skinThickness,kernelMaxReachMm:a.kernelMaxReach,kernelMaxExcessMm:a.kernelMaxExcess,bodyMl:a.bodyMl,inletMl:reference-a.bodyMl,rectangularBaselineMl:boxMl,savingsPercent:(1-reference/boxMl)*100,inlet:a.inlet,baseContactMm2:a.baseContactMm2,overlapToleranceMm3:tol,physicalVerified:false},warning:'Experimental thin poured silicone skin for a closed flat-seated master. Three printable outer tools and one silicone reference (do not print as tooling). Nominal 3D thickness excludes the flat opening; the faceted dilation may add material or bridge narrow recesses. Comparison uses the same nominal margin in a rectangular box and includes the skin inlet. No guaranteed savings, uniform thickness, tear strength, trapped-air removal or flexible release. Clamp and seal during silicone pouring; assess separate support for the cured skin during product casting. '+result.report.warning}};
 }finally{for(const x of owned.reverse())x.delete();}
}
