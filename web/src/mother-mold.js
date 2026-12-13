import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';
import {morphProfiles} from './morph.js';

// Input is an existing cured silicone mold, not the product master.
// Open-top convex height-following support envelope; no casting reference.
export function motherMold(w,raw,input){
 const s=settings(input);
 if(s.mode!=='mother'||s.wall<2||s.floor<2||s.siliconeShrinkPct!==0||s.castShrinkPct!==0)throw Error('Mother mold requires wall and base of at least 2 mm and zero shrinkage compensation.');
 const master=transform(raw,{...s,mode:'open'}),q=inspect(master);
 if(!q.closed||q.triangles>100000)throw Error('Mother mold requires a closed silicone reference with at most 100,000 triangles.');
 const profiles=morphProfiles(master,s.motherGap,0,s.motherStep,s.wall),owned=[],own=x=>(owned.push(x),x),M=w.Manifold,C=w.CrossSection,tol=.002;
 const hit=(a,b)=>own(a.intersect(b)).volume();
 const one=(a,label)=>{if(a.isEmpty()||a.decompose().map(own).length!==1)throw Error(label+' must be one connected solid.');return a;};
 try{
   const target=one(own(toSolid(w,master)),'Silicone reference');
   const loft=rings=>one(own(M.union(Array.from({length:profiles.bands},(_,i)=>own(M.hull([...rings[i].map(p=>[...p,profiles.z[i]]),...rings[i+1].map(p=>[...p,profiles.z[i+1]])]))))),'Support envelope');
   const domain=loft(profiles.inner),outer=loft(profiles.outer);
   if(own(target.subtract(domain)).volume()>tol||own(domain.subtract(outer)).volume()>tol)throw Error('Mother mold envelope containment failed.');
   const shell=one(own(outer.subtract(domain)),'Support wall'),[right,left]=shell.splitByPlane([1,0,0],0).map(own);
   one(left,'Left support wall');one(right,'Right support wall');
   const baseProfile=own(new C([profiles.outer[0]])),baseSection=own(baseProfile.offset(Math.max(3,s.wall),'Miter'));
   const base=one(own(own(baseSection.extrude(s.floor)).translate([0,0,-s.floor])),'Support base');
   const originals=[left,right,base],names=['mother-shell-left','mother-shell-right','mother-base'],verified=[];
   const parts=originals.map((solid,i)=>{
     let positions=expandMesh(solid.getMesh()),quality=inspect(positions);
     if(!quality.closed)throw Error(names[i]+' failed closed STL check.');
     const exact=one(own(toSolid(w,positions)),names[i]);
     const difference=own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume();
     if(difference>Math.max(tol,solid.volume()*1e-6)||hit(exact,target)>tol||hit(exact,domain)>tol)throw Error(names[i]+' failed serialized fit checks.');
     verified.push(exact);
     return {name:names[i],positions,role:'tool',volumeMl:exact.volume()/1000};
   });
   for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)if(hit(verified[i],verified[j])>tol)throw Error('Mother mold tool parts overlap.');
   const union=own(M.union(verified.slice(0,2)));
   if(own(union.subtract(shell)).volume()+own(shell.subtract(union)).volume()>Math.max(tol,shell.volume()*1e-6))throw Error('Mother mold split lost wall material.');
   const boxes=parts.map(p=>bounds(p.positions)),dimensions=[0,1,2].map(k=>Math.max(...boxes.map(b=>b.hi[k]))-Math.min(...boxes.map(b=>b.lo[k])));
   return {master,parts,report:{type:'Mother mold support shell (experimental)',model:q,dimensions,materialMl:parts.reduce((n,p)=>n+p.volumeMl,0),siliconeMl:null,siliconeGrams:null,mother:{inputRole:'existing cured silicone',gapMm:s.motherGap,wallMm:s.wall,baseMm:s.floor,bands:profiles.bands,stepMm:profiles.step,siliconeDimensionsMm:q.dimensions,siliconeReferenceMl:target.volume()/1000,envelopeMl:domain.volume()/1000,physicalFitVerified:false,releaseVerified:false},warning:'Experimental two-piece convex height-following rigid support for an existing cured silicone mold. Source must represent the silicone itself, not the original product. Top remains open; separate base and manual clamps required. Nominal XY allowance is not a certified contact fit, minimum thickness or load rating. Check the actual silicone exterior, bottom support, release, access and clamping physically.'}};
 }finally{for(const a of owned.reverse())a.delete();}
}
