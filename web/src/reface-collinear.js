import {indexMesh,inspect} from './geometry.js';

// Zero-area triangle A-B-C with B on segment A-C. If the opposite
// triangle A-C-D exists, replace the pair by A-B-D and B-C-D.
// This partitions the same nonzero triangle without moving vertices.
// Only exactly collinear, consistently oriented, manifold edges qualify.
export function refaceCollinear(raw){
 const before=inspect(raw);
 if(!before.degenerate||before.boundary||before.nonmanifold||before.winding)
   return {positions:raw,flips:0};
 const {vertices,indices}=indexMesh(raw),idx=indices.slice();
 const point=i=>[vertices[3*i],vertices[3*i+1],vertices[3*i+2]];
 const dist=(a,b)=>a.reduce((n,x,k)=>n+(x-b[k])**2,0);
 const area=(a,b,c)=>{
   const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
   return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
 };
 const key=(a,b)=>Math.min(a,b)+','+Math.max(a,b);
 let flips=0;
 for(let pass=0;pass<6;pass++){
   const edges=new Map(),deg=[];
   for(let i=0;i<idx.length;i+=3){
     const f=Array.from(idx.subarray(i,i+3)),p=f.map(point);
     if(new Set(f).size===3&&area(...p)===0)deg.push({i,f,p});
     for(let j=0;j<3;j++){
       const a=f[j],b=f[(j+1)%3],k=key(a,b),list=edges.get(k)||[];
       list.push({i,a,b,d:f[(j+2)%3]});edges.set(k,list);
     }
   }
   if(!deg.length)break;
   const usedFaces=new Set(),newEdges=new Set();let changed=0;
   for(const {i,f,p} of deg){
     if(usedFaces.has(i))continue;
     // Rotate cyclically so the longest edge is C->A.
     const lengths=p.map((v,k)=>dist(v,p[(k+1)%3])),j=lengths.indexOf(Math.max(...lengths));
     const [a,b,c]=[f[(j+1)%3],f[(j+2)%3],f[j]],pa=point(a),pb=point(b),pc=point(c);
     const ac=pc.map((v,k)=>v-pa[k]),ab=pb.map((v,k)=>v-pa[k]),t=ac.reduce((n,v,k)=>n+v*ab[k],0)/dist(pa,pc);
     if(!(t>0&&t<1))continue;
     const list=edges.get(key(a,c));
     if(list?.length!==2)continue;
     const other=list.find(e=>e.i!==i&&e.a===a&&e.b===c);
     if(!other||usedFaces.has(other.i)||new Set([a,b,c,other.d]).size!==4)continue;
     const d=other.d,pd=point(d),diagonal=key(b,d);
     if(edges.has(diagonal)||newEdges.has(diagonal)||area(pa,pb,pd)===0||area(pb,pc,pd)===0)continue;
     idx.set([a,b,d],i);idx.set([b,c,d],other.i);
     usedFaces.add(i);usedFaces.add(other.i);newEdges.add(diagonal);changed++;flips++;
   }
   if(!changed)break;
 }
 if(!flips)return {positions:raw,flips:0};
 const positions=new Float32Array(raw.length);
 for(let i=0;i<idx.length;i++)positions.set(vertices.subarray(idx[i]*3,idx[i]*3+3),i*3);
 const after=inspect(positions);
 if(!after.closed)return {positions:raw,flips:0};
 return {positions,flips};
}
