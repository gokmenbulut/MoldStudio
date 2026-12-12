import {bounds,indexMesh,inspect} from './geometry.js';

// Resolve unambiguous T-junction seams: one boundary edge faces an oppositely
// directed chain of existing collinear boundary edges. No vertices are moved.
// The near-collinear allowance bounds the displacement of the split edge.
// Do not merge shells, bridge arbitrary gaps, or infer missing surfaces.
export function stitchTJunctions(raw,tolerance){
 const before=inspect(raw),b=bounds(raw);
 if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>Math.max(...b.size)*.001)throw Error('Invalid seam tolerance (must be positive and at most 0.1% of model size).');
 const {vertices,indices}=indexMesh(raw),edges=new Map();
 const point=i=>Array.from(vertices.subarray(3*i,3*i+3));
 const key=(a,c)=>Math.min(a,c)+','+Math.max(a,c);
 for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
   const a=indices[i+k],c=indices[i+(k+1)%3],id=key(a,c),e=edges.get(id)||{id,a,c,face:i/3,k,n:0,dir:0};
   e.n++;e.dir+=a<c?1:-1;edges.set(id,e);
 }
 const boundary=[],adj=new Map(),bad=new Set();
 for(const e of edges.values()){
   if(e.n===1){boundary.push(e);if(!adj.has(e.a))adj.set(e.a,[]);adj.get(e.a).push(e);}
   else if(e.n!==2||e.dir!==0){bad.add(e.a);bad.add(e.c);}
 }
 const candidates=[];let work=0,budget=false,ambiguous=0;
 for(const e of boundary){
   if(bad.has(e.a)||bad.has(e.c))continue;
   const origin=point(e.c),v=point(e.a).map((x,k)=>x-origin[k]),l=v.reduce((s,x)=>s+x*x,0);
   if(l<=4*tolerance*tolerance)continue;
   let current=e.c,last=0;
   const chain=[],used=[e.id];let maxDeviation=0;
   for(let j=0;j<64;j++){
     const found=[];
     for(const edge of adj.get(current)||[]){
       if(++work>5000000){budget=true;break;}
       if(bad.has(edge.c)||used.includes(edge.id))continue;
       const q=point(edge.c).map((x,k)=>x-origin[k]),t=q.reduce((s,x,k)=>s+x*v[k],0)/l;
       if(t<=last+1e-8||t>1+1e-8)continue;
       const deviation=Math.hypot(...q.map((x,k)=>x-t*v[k]));
       if(deviation<=tolerance)found.push({edge,t,deviation});
     }
     if(budget)break;
     if(found.length!==1){if(found.length>1)ambiguous++;break;}
     const {edge,t,deviation}=found[0];used.push(edge.id);maxDeviation=Math.max(maxDeviation,deviation);
     if(edge.c===e.a){
       if(chain.length&&chain.every(i=>i!==indices[3*e.face+(e.k+2)%3]))candidates.push({e,chain:chain.slice().reverse(),used,maxDeviation});
       break;
     }
     chain.push(edge.c);current=edge.c;last=t;
   }
   if(budget)break;
 }
 // Do not choose among overlapping competing repairs.
 const counts=new Map();
 for(const c of candidates)for(const id of c.used)counts.set(id,(counts.get(id)||0)+1);
 const byFace=new Map();let stitched=0,maxDeviation=0,conflicts=0,added=0;
 for(const c of candidates){
   if(c.used.some(id=>counts.get(id)>1)){conflicts++;continue;}
   if(stitched>=2000||raw.length+9*(added+c.chain.length+2)>18000000){budget=true;break;}
   if(!byFace.has(c.e.face))byFace.set(c.e.face,new Map());
   byFace.get(c.e.face).set(c.e.k,c.chain);
   stitched++;added+=c.chain.length+2;maxDeviation=Math.max(maxDeviation,c.maxDeviation);
 }
 const out=[];
 for(let i=0;i<indices.length;i+=3){
   const f=[indices[i],indices[i+1],indices[i+2]],splits=byFace.get(i/3);
   if(!splits){out.push(...point(f[0]),...point(f[1]),...point(f[2]));continue;}
   const p=f.map(point),center=[0,1,2].map(k=>Math.fround((p[0][k]+p[1][k]+p[2][k])/3)),ring=[];
   for(let k=0;k<3;k++)ring.push(f[k],...(splits.get(k)||[]));
   for(let k=0;k<ring.length;k++)out.push(...point(ring[k]),...point(ring[(k+1)%ring.length]),...center);
 }
 const positions=new Float32Array(out),after=inspect(positions);
 const accepted=!stitched||(after.boundary<before.boundary&&after.nonmanifold<=before.nonmanifold&&after.winding<=before.winding&&after.degenerate<=before.degenerate&&(!before.closed||after.closed));
 return {positions:accepted?positions:raw.slice(),report:{before,after:accepted?after:before,stitched:accepted?stitched:0,attempted:stitched,ambiguous,conflicts,budget,accepted,maxDeviation:accepted?maxDeviation:0,addedTriangles:accepted?(positions.length-raw.length)/9:0,warning:'Only unambiguous opposite boundary chains are stitched. Existing vertices are preserved; the split edge may deviate by the reported tolerance. No global self-intersection or solid reconstruction guarantee.'}};
}
