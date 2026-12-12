import {bounds,indexMesh} from './geometry.js';

// Diagnostic edge overlay in the exact displayed coordinates. Does not repair or
// alter a mesh. Limit visualization memory independently of total defect counts.
export function defectEdges(p,limit=50000){
  bounds(p);
  if(!Number.isSafeInteger(limit)||limit<1||limit>100000)throw Error('Invalid diagnostic edge limit.');
  const {vertices,indices}=indexMesh(p),edges=new Map();
  for(let i=0;i<indices.length;i+=3){
    for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3],lo=Math.min(a,b),hi=Math.max(a,b);
      const key=lo+','+hi,edge=edges.get(key)||{lo,hi,count:0,dir:0};
      edge.count++;edge.dir+=a<b?1:-1;edges.set(key,edge);
    }
  }
  const counts={boundary:0,nonmanifold:0,winding:0},lines={boundary:[],nonmanifold:[],winding:[]};
  // Edge-connected groups of defects, not spatially clustered surfaces.
  const parent=new Int32Array(vertices.length/3).fill(-1),rank=new Uint8Array(parent.length),bad=[];
  function root(i){if(parent[i]===-1)parent[i]=i;while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function join(a,b){a=root(a);b=root(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++;}

  for(const e of edges.values()){
    const k=e.count===1?'boundary':e.count!==2?'nonmanifold':e.dir!==0?'winding':null;
    if(!k)continue;counts[k]++;join(e.lo,e.hi);bad.push([e,k]);
    if(lines[k].length/6<limit)lines[k].push(...vertices.subarray(3*e.lo,3*e.lo+3),...vertices.subarray(3*e.hi,3*e.hi+3));
  }
  const groups=new Map();
  for(const [e,k] of bad){
    const id=root(e.lo);
    let g=groups.get(id);
    if(!g){g={counts:{boundary:0,nonmanifold:0,winding:0},edges:0,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};groups.set(id,g);}
    g.counts[k]++;g.edges++;
    for(const v of [e.lo,e.hi])for(let j=0;j<3;j++){const x=vertices[3*v+j];g.lo[j]=Math.min(g.lo[j],x);g.hi[j]=Math.max(g.hi[j],x);}
  }
  const regions=[...groups.values()].sort((a,b)=>b.edges-a.edges).slice(0,50).map((g,i)=>({...g,id:i+1}));
  return {counts,regionCount:groups.size,regions,regionsTruncated:groups.size>50,lines:Object.fromEntries(Object.entries(lines).map(([k,v])=>[k,new Float32Array(v)])),truncated:Object.values(counts).some(n=>n>limit)};
}
