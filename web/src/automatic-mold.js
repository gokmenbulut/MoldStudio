import {bounds,inspect,indexMesh,toSolid,transform,settings} from './geometry.js';
import {scanCavity} from './cavity.js';
import {surfaceEnvelope,compactFootprint,roundTaper} from './surface-envelope.js';
import {distanceShell} from './distance-shell.js';
import {vesselTooling} from './vessel.js';

export const MAX_TRIANGLES=300000,MAX_PARTS=24;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function importParts(raw){
 const q=inspect(raw);
 if(q.triangles>MAX_TRIANGLES)throw Error('At most 300,000 triangles per workspace.');
 // Split only independent, closed, disjoint components; retain nested shells,
 // touching bodies and open meshes together to preserve the original topology.
 if(!q.closed)return [{positions:raw,quality:q}];
 const {indices,vertices}=indexMesh(raw),parent=new Uint32Array(vertices.length/3);
 for(let i=0;i<parent.length;i++)parent[i]=i;
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const join=(a,b)=>{a=root(a);b=root(b);if(a!==b)parent[b]=a;};
 for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
 const groups=new Map();
 for(let i=0;i<indices.length;i+=3){const k=root(indices[i]),g=groups.get(k)||[];g.push(i*3);groups.set(k,g);}
 if(groups.size===1||groups.size>MAX_PARTS)return [{positions:raw,quality:q}];
 const parts=[...groups.values()].map(g=>{const p=new Float32Array(g.length*9);for(let i=0;i<g.length;i++)p.set(raw.subarray(g[i],g[i]+9),i*9);return {positions:p,quality:inspect(p),b:bounds(p)};});
 if(parts.some(p=>!p.quality.closed)||parts.some((a,i)=>parts.slice(i+1).some(b=>[0,1,2].every(k=>a.b.lo[k]<=b.b.hi[k]&&b.b.lo[k]<=a.b.hi[k]))))return [{positions:raw,quality:q}];
 return parts.map(({positions,quality})=>({positions,quality}));
}
export function automaticPlan(raw,{allowOpen=false}={}){
 const q=inspect(raw);if(!q.closed&&!allowOpen)throw Error('Mesh is not closed. Repair the model before creating a mold.');
 if(q.triangles>MAX_TRIANGLES)throw Error('At most 300,000 triangles per model.');
 const p=transform(raw,settings({mode:'open'})),b=bounds(p),[x,y,z]=b.size;
 if(Math.min(x,y,z)<.5||Math.max(x,y,z)>1000)throw Error('Model dimensions must be between 0.5 and 1,000 mm. Resize the model.');
 const gap=clamp(Math.min(x,y,z)*.065,3,4.5),wall=clamp(Math.max(x,y,z)*.025,2.5,3),floor=wall,top=gap;
 const common={clearance:gap,wall,floor,top,bottom:0,morphStep:clamp(z/12,2,12),profileResolution:clamp(Math.min(x,y)/80,.25,2)};
 let cavity=null;
 // Only a genuinely deep, surrounded, upward-open observed cavity qualifies.
 // Shallow decorative recesses must not be mistaken for jars.
 if(z>12&&Math.min(x,y)>12){
   try{const c=scanCavity(p,{gap:clamp(Math.min(x,y)*.055,2.5,4)});
     if((z-c.floor)/z>=.45&&c.radius>=2)cavity=c;
   }catch{}
 }
 if(cavity)return {mode:'vessel',reason:'deep-cavity',options:{...common,mode:'vessel',contourVessel:true,bottom:Math.max(3,gap*.8),fillerGap:cavity.requestedGap,pinRadius:Math.min(2.5,Math.min(x,y)*.045),pinHeight:Math.min(4,z*.12),bridgeGap:Math.max(5,gap)}};
 let contact=0;
 for(let i=0;i<p.length;i+=9)if(Math.max(Math.abs(p[i+2]),Math.abs(p[i+5]),Math.abs(p[i+8]))<1e-5){
   const a=(p[i+3]-p[i])*(p[i+7]-p[i+1])-(p[i+4]-p[i])*(p[i+6]-p[i+1]);if(a<0)contact-=a/2;
 }
 const seating=contact/(x*y);
 if(z<=Math.min(x,y)*.45&&seating>=.3)return {mode:'tray',reason:'flat',options:{...common,mode:'tray'}};
 return {mode:'morph',reason:'sculpted',options:{...common,mode:'morph',morphDetail:'convex'}};
}
export function automaticMold(w,raw,{allowOpen=false}={}){
 const plan=automaticPlan(raw,{allowOpen}),world=bounds(raw),local=transform(raw,settings({mode:'open'})),quality=inspect(local),closed=quality.closed;
 let result;
 if(closed){const source=toSolid(w,local);source.delete();}
 if(plan.mode==='vessel'){
   // Never silently substitute a plain box after recognizing a hollow vessel.
   result=vesselTooling(w,local,plan.options);
   if(closed&&result.parts.filter(p=>p.role==='reference').length!==2)throw Error('The hollow vessel does not produce two verified silicone regions. Reorient or repair the model.');
 }else{
   // For tall closed models a height-adaptive envelope can save silicone.
   // For flat or damaged meshes avoid master Boolean subtraction entirely.
   // Flat masters keep an accessible open-top tray. Sculpted masters get a
   // rounded 3D distance-field support shell; fall back only with a visible
   // reason, never call the fallback a constant-thickness 3D offset.
   if(plan.mode==='morph'){
     const taper=roundTaper(local,quality);
     if(taper){
       try{result=surfaceEnvelope(w,local,plan.options,{taper});}
       catch{ /* Retain the checked distance shell if taper tooling fails. */ }
     }
     if(!result&&compactFootprint(local,plan.options.profileResolution))result=surfaceEnvelope(w,local,plan.options,{exactHull:true});
     if(!result)try{result=distanceShell(w,local,plan.options);}
     catch(e){
       result=surfaceEnvelope(w,local,plan.options);
       result.report.offsetFallback=String(e?.message||e);
     }
   }else result=surfaceEnvelope(w,local,plan.options,{flat:true,exactHull:compactFootprint(local,plan.options.profileResolution)});
   // No silent fallback to a rectangular box. If an actual adaptive
   // footprint cannot be built, report the failure to the user.
 }
 const printable=result.parts.filter(p=>p.role!=='reference');
 if(!printable.length)throw Error('No printable mold produced.');
 for(const part of result.parts){if(!inspect(part.positions).closed)throw Error('Generated part failed STL validation: '+part.name);}
 // Validate exported geometry against the exact transformed source.
 const master=closed?toSolid(w,result.master):null,solids=[];
 if(!closed&&(result.report.siliconeMl!==null||result.parts.some(p=>p.role==='reference')))throw Error('Open-model tooling cannot claim a validated silicone solid.');
 try{
   for(const p of result.parts){const s=toSolid(w,p.positions);solids.push(s);if(master){const hit=s.intersect(master);try{if(hit.volume()>.02)throw Error('Generated mold intersects model: '+p.name);}finally{hit.delete();}}}
   for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){const hit=solids[i].intersect(solids[j]);try{if(hit.volume()>.02)throw Error('Generated parts overlap.');}finally{hit.delete();}}
 }finally{master?.delete();solids.forEach(s=>s.delete());}
 // Preserve the edited source's position in actual exported coordinates,
 // not just the preview. Each model retains its own independent tool set.
 const origin=bounds(result.master),shift=world.lo.map((v,k)=>v-origin.lo[k]);
 if(shift.some(v=>Math.abs(v)>20000))throw Error('Model is too far from the origin. Move it closer before creating a mold.');
 const shiftMesh=p=>Float32Array.from(p,(v,i)=>v+shift[i%3]);
 const movedMaster=shiftMesh(result.master),movedParts=result.parts.map(p=>({...p,positions:shiftMesh(p.positions)}));
 for(let i=0;i<movedParts.length;i++){
   const before=inspect(result.parts[i].positions),after=inspect(movedParts[i].positions);
   if(!after.closed||Math.abs(after.volumeMl-before.volumeMl)>Math.max(.00002,before.volumeMl*.0001))throw Error('Edited placement would reduce STL precision. Move the model closer to the origin.');
 }
 return {...result,master:movedMaster,parts:movedParts,automatic:{mode:plan.mode,reason:plan.reason,clearanceMm:plan.options.clearance,wallMm:plan.options.wall,floorMm:plan.options.floor,algorithm:result.report.distance?.algorithm||result.report.envelope?.algorithm||(plan.mode==='vessel'?'rounded-contour-vessel':'height-adaptive-loft'),surfaceOnly:!closed,physicalVerified:false}};
}
