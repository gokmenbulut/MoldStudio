import {concavePatch} from './concave-patch.js';
import {bounds,indexMesh,inspect} from './geometry.js';

// Opt-in repair candidate only. Close small, isolated, consistently directed,
// nearly planar convex boundary loops without moving original vertices.
// Deliberately skip branches, ambiguous topology, concavity and large holes.
export function patchSmallHoles(raw,maxDiameter,allowConcave=false){
 if(!Number.isFinite(maxDiameter)||maxDiameter<=0)throw Error('Hole diameter must be positive.');
 const b=bounds(raw),before=inspect(raw);
 if(maxDiameter>Math.max(...b.size)*.1)throw Error('Hole diameter exceeds 10% of master size.');
 const {vertices,indices}=indexMesh(raw),edges=new Map();
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
   const a=indices[i+k],c=indices[i+(k+1)%3],key=Math.min(a,c)+','+Math.max(a,c),e=edges.get(key)||{a,c,n:0,dir:0};
   e.n++;e.dir+=a<c?1:-1;edges.set(key,e);
 }
 const adj=new Map(),next=new Map(),incoming=new Map(),bad=new Set();
 const connect=(a,c)=>{if(!adj.has(a))adj.set(a,[]);adj.get(a).push(c);};
 for(const e of edges.values()){
   if(e.n===1){connect(e.a,e.c);connect(e.c,e.a);next.set(e.a,e.c);incoming.set(e.c,(incoming.get(e.c)||0)+1);}
   else if(e.n!==2||e.dir!==0){bad.add(e.a);bad.add(e.c);}
 }
 const seen=new Set(),added=[],skipped={ambiguous:0,large:0,nonplanarOrConcave:0,budget:0};
 let patched=0,concavePatched=0,largest=0,boundaryComponents=0;
 const sub=(a,c)=>a.map((v,k)=>v-c[k]);
 const cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
 const dot=(a,c)=>a.reduce((s,v,k)=>s+v*c[k],0);
 for(const start of adj.keys()){
   if(seen.has(start))continue;
   const component=[start];seen.add(start);
   for(let j=0;j<component.length;j++)for(const n of adj.get(component[j]))if(!seen.has(n)){seen.add(n);component.push(n);}
   boundaryComponents++;
   if(component.length<3||component.length>64||component.some(v=>bad.has(v)||adj.get(v).length!==2||!next.has(v)||incoming.get(v)!==1)){skipped.ambiguous++;continue;}
   const order=[start],ids=new Set(order);
   let v=next.get(start);
   while(v!==start&&!ids.has(v)&&order.length<component.length){order.push(v);ids.add(v);v=next.get(v);}
   if(v!==start||order.length!==component.length){skipped.ambiguous++;continue;}
   const p=order.map(i=>Array.from(vertices.subarray(3*i,3*i+3)));
   const lo=[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),hi=[0,1,2].map(k=>Math.max(...p.map(v=>v[k])));
   const diam=Math.hypot(...sub(hi,lo));
   if(diam>maxDiameter){skipped.large++;continue;}
   const center=p.reduce((a,v)=>a.map((x,k)=>x+v[k]/p.length),[0,0,0]).map(Math.fround);
   const rel=p.map(v=>sub(v,center)),normal=[0,0,0];
   for(let j=0;j<p.length;j++){const c=cross(rel[j],rel[(j+1)%p.length]);for(let k=0;k<3;k++)normal[k]+=c[k];}
   const len=Math.hypot(...normal),eps=Math.max(diam*diam*1e-8,1e-24);
   if(!(len>eps)||rel.some(v=>Math.abs(dot(v,normal)/len)>diam*.02)){skipped.nonplanarOrConcave++;continue;}
   const n=normal.map(v=>v/len);
   // All vertices must lie on the same side of each directed edge and the
   // fan center must be strictly inside. No concave/self-crossing loop fans.
   let valid=true;
   for(let j=0;j<p.length&&valid;j++){
     const a=rel[j],c=rel[(j+1)%p.length],edge=sub(c,a);
     if(dot(cross(a,c),n)<=eps||rel.some(v=>dot(cross(edge,sub(v,a)),n)< -eps))valid=false;
   }
   let triangles=[];
   if(!valid){
     if(!allowConcave){skipped.nonplanarOrConcave++;continue;}
     // Work in local coordinates for robust 2D projection; output retains
     // the exact original loop vertices, not projected points.
     const local=concavePatch(rel,n,eps);
     if(!local){skipped.nonplanarOrConcave++;continue;}
     // Translate back to original float32 coordinates.
     triangles=local.map((x,k)=>Math.fround(x+center[k%3]));
   }else for(let j=0;j<p.length;j++)triangles.push(...p[(j+1)%p.length],...p[j],...center);
   if(patched>=1000||added.length+triangles.length+raw.length>18000000){skipped.budget++;continue;}
   added.push(...triangles);if(!valid)concavePatched++;
   patched++;largest=Math.max(largest,diam);
 }
 const positions=new Float32Array(raw.length+added.length);positions.set(raw);positions.set(added,raw.length);
 const after=inspect(positions);
 if(after.nonmanifold>before.nonmanifold||after.winding>before.winding||after.degenerate>before.degenerate||after.boundary>before.boundary)
   throw Error('Small-hole patch failed topology checks; previous mesh preserved.');
 return {positions,report:{before,after,patched,concavePatched,addedTriangles:added.length/9,largest,boundaryComponents,skipped,warning:(allowConcave?'Small simple convex or concave near-planar loop patches only.':'Small convex near-planar loop patches only.')+' No global self-intersection or detail fidelity guarantee; inspect before use.'}};
}
