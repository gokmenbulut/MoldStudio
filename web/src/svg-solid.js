import {bounds,inspect,expandMesh,toSolid} from './geometry.js';
export function svgSolid(w,shapes,{widthMm=60,thicknessMm=3}={}){
 if(!Number.isFinite(widthMm)||widthMm<5||widthMm>500||!Number.isFinite(thicknessMm)||thicknessMm<.5||thicknessMm>50)throw Error('SVG width must be 5–500 mm and thickness 0.5–50 mm.');
 if(!Array.isArray(shapes)||!shapes.length||shapes.length>512)throw Error('Invalid SVG contours.');
 let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity],count=0;
 for(const s of shapes){if(!['EvenOdd','NonZero'].includes(s.rule)||!Array.isArray(s.contours))throw Error('Invalid SVG contours.');for(const p of s.contours){if(!Array.isArray(p)||p.length<3)throw Error('Invalid SVG contour.');for(const q of p){if(++count>20000||!Array.isArray(q)||q.length!==2||q.some(v=>!Number.isFinite(v)||Math.abs(v)>1e8))throw Error('Invalid SVG point budget.');for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}}}
 const factor=widthMm/(hi[0]-lo[0]);if(!Number.isFinite(factor)||!(hi[1]>lo[1])||(hi[1]-lo[1])*factor>500)throw Error('SVG dimensions exceed supported aspect ratio.');
 const owned=[],own=x=>(owned.push(x),x);
 try{
   const sections=shapes.map(s=>own(new w.CrossSection(s.contours.map(p=>p.map(([x,y])=>[(x-lo[0])*factor,(hi[1]-y)*factor])),s.rule)));
   if(sections.some(s=>s.isEmpty()))throw Error('SVG contains an empty filled shape.');
   let section=sections[0];for(const s of sections.slice(1))section=own(section.add(s));
   const solid=own(section.extrude(thicknessMm)),positions=expandMesh(solid.getMesh()),q=inspect(positions);
   if(!q.closed||q.triangles>200000)throw Error('SVG extrusion failed closed geometry check.');
   const exact=own(toSolid(w,positions));
   if(Math.abs(exact.volume()-solid.volume())>Math.max(.002,solid.volume()*1e-6))throw Error('SVG extrusion volume changed during export.');
   return {positions,report:{dimensions:bounds(positions).size,components:exact.decompose().map(own).length,volumeMl:exact.volume()/1000,curveApproximation:true}};
 }finally{for(const a of owned.reverse())a.delete();}
}
