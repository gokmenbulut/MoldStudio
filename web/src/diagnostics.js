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
  for(const e of edges.values()){
    const k=e.count===1?'boundary':e.count!==2?'nonmanifold':e.dir!==0?'winding':null;
    if(!k)continue;counts[k]++;
    if(lines[k].length/6<limit)lines[k].push(...vertices.subarray(3*e.lo,3*e.lo+3),...vertices.subarray(3*e.hi,3*e.hi+3));
  }
  return {counts,lines:Object.fromEntries(Object.entries(lines).map(([k,v])=>[k,new Float32Array(v)])),truncated:Object.values(counts).some(n=>n>limit)};
}
