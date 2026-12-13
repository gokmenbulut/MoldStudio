import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';
import {motherFixtures} from './mother-fixtures.js';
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
   const shell=one(own(outer.subtract(domain)),'Support wall');let [right,left]=shell.splitByPlane([1,0,0],0).map(own);
   one(left,'Left support wall');one(right,'Right support wall');
   const baseProfile=own(new C([profiles.outer[0]])),baseSection=own(baseProfile.offset(Math.max(3,s.wall),'Miter'));
   const base=one(own(own(baseSection.extrude(s.floor)).translate([0,0,-s.floor])),'Support base');
   const originalWalls=[left,right],splitVolumeError=Math.abs(left.volume()+right.volume()-shell.volume());
   if(splitVolumeError>Math.max(tol,shell.volume()*1e-6)||hit(left,right)>tol)throw Error('Mother mold split lost wall material before export.');
   const fixtures=s.motherFixtures?motherFixtures({M,s,left,right,domain,outside:outer,base,h:bounds(master).hi[2],own,hit,one}):null;
   if(fixtures){left=fixtures.left;right=fixtures.right;}
   const originals=[left,right,base],names=['mother-shell-left','mother-shell-right','mother-base'],verified=[],serialization=[];
   // A narrow inward guard separates genuine cavity intrusion from coincident
   // boundary noise. The silicone itself is always checked at the strict tolerance.
   const guardProfiles=profiles.inner.map(r=>r.map(([x,y])=>[x,y]));
   const guardBands=[];
   for(let i=0;i<profiles.bands;i++){
     const a=own(new C([guardProfiles[i]])).offset(-.01,'Miter'),b=own(new C([guardProfiles[i+1]])).offset(-.01,'Miter');own(a);own(b);
     if(a.isEmpty()||b.isEmpty())throw Error('Support cavity too small for serialized fit guard.');
     guardBands.push(own(M.hull([...a.toPolygons().flat().map(p=>[...p,profiles.z[i]]),...b.toPolygons().flat().map(p=>[...p,profiles.z[i+1]])])));
   }
   const guard=own(M.union(guardBands));
   const parts=originals.map((solid,i)=>{
     let positions,exact,difference,accepted=false;
     const limit=Math.max(tol,solid.volume()*1e-6);
     for(const tolerance of [0,.0001,.001]){
       const candidate=tolerance?own(solid.simplify(tolerance)):solid;
       positions=expandMesh(candidate.getMesh());if(!inspect(positions).closed)continue;
       exact=own(toSolid(w,positions));if(exact.isEmpty()||exact.decompose().map(own).length!==1)continue;
       difference=own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume();
       const volumeError=Math.abs(exact.volume()-solid.volume()),targetOverlap=hit(exact,target),guardOverlap=hit(exact,guard);
       if(difference>limit||volumeError>limit||targetOverlap>tol||guardOverlap>tol)continue;
       serialization.push({part:names[i],toleranceMm:tolerance,symmetricDifferenceMm3:difference,volumeErrorMm3:volumeError,targetOverlapMm3:targetOverlap,guardOverlapMm3:guardOverlap});accepted=true;break;
     }
     if(!accepted)throw Error(names[i]+' failed serialized fit checks.');
     verified.push(exact);
     return {name:names[i],positions,role:'tool',volumeMl:exact.volume()/1000};
   });
   for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)if(hit(verified[i],verified[j])>tol)throw Error('Mother mold tool parts overlap.');
   // Each original half is preserved before fixture export. Compare each
   // serialized half separately rather than rejoining coincident seam faces.
   if(fixtures)for(let i=0;i<2;i++)if(own(originalWalls[i].subtract(originals[i])).volume()>tol)throw Error('Mother mold fixture removed original wall material.');
   const serializedSplitError=Math.abs(verified[0].volume()+verified[1].volume()-left.volume()-right.volume());
   if(serializedSplitError>Math.max(tol,(left.volume()+right.volume())*1e-6))throw Error('Mother mold split volume changed during export.');
   if(fixtures)for(const p of fixtures.paths)for(const a of verified)if([p.bore,p.accessLeft,p.accessRight].some(b=>hit(a,b)>tol))throw Error('Exported fixture obstructs bolt access.');
   const boxes=parts.map(p=>bounds(p.positions)),dimensions=[0,1,2].map(k=>Math.max(...boxes.map(b=>b.hi[k]))-Math.min(...boxes.map(b=>b.lo[k])));
   return {master,parts,report:{type:'Mother mold support shell (experimental)',model:q,dimensions,materialMl:parts.reduce((n,p)=>n+p.volumeMl,0),siliconeMl:null,siliconeGrams:null,mother:{inputRole:'existing cured silicone',gapMm:s.motherGap,wallMm:s.wall,baseMm:s.floor,bands:profiles.bands,stepMm:profiles.step,siliconeDimensionsMm:q.dimensions,siliconeReferenceMl:target.volume()/1000,envelopeMl:domain.volume()/1000,fixtures:fixtures?.mounts||[],serialization,splitVolumeErrorMm3:splitVolumeError,serializedSplitErrorMm3:serializedSplitError,nominalGuardInsetMm:.01,fixtureStrengthVerified:false,physicalFitVerified:false,releaseVerified:false},warning:'Experimental two-piece convex height-following rigid support for an existing cured silicone mold. Source must represent the silicone itself, not the original product. Top remains open; separate base and external fastening required. Nominal XY allowance is not a certified contact fit, minimum thickness or load rating. Check the actual silicone exterior, bottom support, release, access and clamping physically.'+(fixtures?' Matching seam ears are included; supply compatible bolts, washers and nuts. No strength or preload rating.':'')}};
 }finally{for(const a of owned.reverse())a.delete();}
}
