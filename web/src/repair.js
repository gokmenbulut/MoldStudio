import {bounds,inspect,indexMesh} from './geometry.js';

// Conservative local repair. Never invent missing surfaces or discard components.
export function repairMesh(raw,tolerance=0){
  if(!Number.isFinite(tolerance)||tolerance<0)throw Error('Repair tolerance must be nonnegative.');
  const before=inspect(raw),b=bounds(raw),{vertices,indices}=indexMesh(raw);
  if(tolerance>Math.max(...b.size)*0.02)throw Error('Weld tolerance exceeds 2% of the source model size.');
  const mapped=new Uint32Array(vertices.length/3),v=[],cells=new Map();
  let welded=0,maxMove=0;
  for(let i=0;i<mapped.length;i++){
    const p=Array.from(vertices.subarray(i*3,i*3+3));
    let found=-1,best=Infinity;
    if(tolerance>0){
      const cell=p.map((x,k)=>Math.floor((x-b.lo[k])/tolerance));
      if(cell.some(x=>!Number.isSafeInteger(x)))throw Error('Tolerance too small for coordinate range.');
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
        const ids=cells.get([cell[0]+dx,cell[1]+dy,cell[2]+dz].join(','))||[];
        for(const j of ids){const d=Math.hypot(p[0]-v[3*j],p[1]-v[3*j+1],p[2]-v[3*j+2]);if(d<=tolerance&&d<best){best=d;found=j;}}
      }
      if(found<0){const key=cell.join(','),ids=cells.get(key)||[];ids.push(v.length/3);cells.set(key,ids);}
    }
    if(found<0){found=v.length/3;v.push(...p);}else{welded++;maxMove=Math.max(maxMove,best);}
    mapped[i]=found;
  }
  const faces=[],seen=new Set();let duplicates=0,degenerate=0;
  for(let i=0;i<indices.length;i+=3){
    const f=[mapped[indices[i]],mapped[indices[i+1]],mapped[indices[i+2]]],a=f[0]*3,b=f[1]*3,c=f[2]*3;
    const u=[0,1,2].map(k=>v[b+k]-v[a+k]),w=[0,1,2].map(k=>v[c+k]-v[a+k]);
    if(new Set(f).size<3||Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])===0){degenerate++;continue;}
    const key=[...f].sort((a,b)=>a-b).join(',');if(seen.has(key)){duplicates++;continue;}seen.add(key);faces.push(f);
  }
  if(!faces.length)throw Error('Repair would remove all triangles.');
  const edges=new Map();
  for(let i=0;i<faces.length;i++){const f=faces[i];for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],k=Math.min(a,b)+','+Math.max(a,b),list=edges.get(k)||[];list.push([i,a<b]);edges.set(k,list);}}
  const adjacency=Array.from({length:faces.length},()=>[]);
  for(const list of edges.values())if(list.length===2){const [[a,x],[b,y]]=list;adjacency[a].push([b,x===y?1:0]);adjacency[b].push([a,x===y?1:0]);}
  const flips=new Int8Array(faces.length).fill(-1);let components=0,conflicts=0;
  for(let i=0;i<faces.length;i++)if(flips[i]===-1){
    components++;flips[i]=0;const queue=[i];for(let k=0;k<queue.length;k++){const a=queue[k];for(const [j,parity] of adjacency[a]){const value=flips[a]^parity;if(flips[j]===-1){flips[j]=value;queue.push(j);}else if(flips[j]!==value)conflicts++;}}
  }
  let reoriented=0;for(let i=0;i<faces.length;i++)if(flips[i]){[faces[i][1],faces[i][2]]=[faces[i][2],faces[i][1]];reoriented++;}
  const pack=()=>{const p=new Float32Array(faces.length*9);let i=0;for(const f of faces)for(const j of f){p.set(v.slice(j*3,j*3+3),i);i+=3;}return p;};
  let positions=pack(),after=inspect(positions),globalFlip=false;
  // A single closed shell may be reversed. Do not flip nested/disjoint shells automatically.
  if(components===1&&!after.closed&&!after.boundary&&!after.nonmanifold&&!after.winding&&!after.degenerate&&!conflicts){
    for(const f of faces)[f[1],f[2]]=[f[2],f[1]];
    positions=pack();after=inspect(positions);globalFlip=true;
  }
  return {positions,report:{before,after,tolerance,welded,maxMove,duplicates,degenerate,reoriented,globalFlip,components,conflicts,warning:'Limited repair only. No hole reconstruction, self-intersection repair or physical mold validation. Compare fine detail against original.'}};
}
export function unitFactor(unit,scale=1){
  const u={mm:1,cm:10,in:25.4,m:1000}[unit];
  if(!u||!Number.isFinite(scale)||scale<=0||!Number.isFinite(u*scale))throw Error('Choose a valid source unit and positive scale.');
  return u*scale;
}
