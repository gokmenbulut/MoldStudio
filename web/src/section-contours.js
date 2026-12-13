// Exact intersection of the stored float32 triangle mesh with an axis plane,
// except that planes through (or extremely near) a vertex are rejected.
// No snapping, healing, solid reconstruction or design mutation.
export function sectionContours(p,axis,position){
 const k=['x','y','z'].indexOf(axis),u=(k+1)%3,v=(k+2)%3;
 if(!(p instanceof Float32Array)||!p.length||p.length%9||p.length/9>200000||k<0||!Number.isFinite(position))throw Error('Section contours require at most 200,000 triangles and a valid plane.');
 const eps=.000001,maxSegments=50000,edges=[],vertices=new Map(),out=new Map(),incoming=new Map();
 let ambiguous=0;
 const key=q=>q[u]+','+q[v];
 const register=q=>{const id=key(q);if(!vertices.has(id))vertices.set(id,q);return id;};
 for(let i=0;i<p.length;i+=9){
   const a=[p[i],p[i+1],p[i+2]],b=[p[i+3],p[i+4],p[i+5]],c=[p[i+6],p[i+7],p[i+8]];
   const tri=[a,b,c];
   if(tri.some(t=>t.some(n=>!Number.isFinite(n))))throw Error('Invalid section mesh coordinate.');
   const d=tri.map(t=>t[k]-position);
   if(d.every(x=>x>eps)||d.every(x=>x< -eps))continue;
   if(d.some(x=>Math.abs(x)<=eps)){ambiguous++;continue;}
   const q=[];
   for(let j=0;j<3;j++){
     let a=tri[j],b=tri[(j+1)%3];
     if((a[k]<position)===(b[k]<position))continue;
     // Canonical low-to-high interpolation gives shared edges identical keys.
     if(a[k]>b[k])[a,b]=[b,a];
     const t=(position-a[k])/(b[k]-a[k]),x=a.map((n,l)=>n+t*(b[l]-n));x[k]=position;q.push(x);
   }
   if(q.length!==2)continue;
   const ab=b.map((n,l)=>n-a[l]),ac=c.map((n,l)=>n-a[l]);
   const nu=ab[v]*ac[k]-ab[k]*ac[v],nv=ab[k]*ac[u]-ab[u]*ac[k];
   const dot=-(q[1][u]-q[0][u])*nv+(q[1][v]-q[0][v])*nu;
   if(!Number.isFinite(dot)||dot===0||key(q[0])===key(q[1])){ambiguous++;continue;}
   if(dot<0)q.reverse();
   const from=register(q[0]),to=register(q[1]);
   if(edges.length>=maxSegments)throw Error('Section exceeds 50,000 contour segments.');
   edges.push([from,to]);
   out.set(from,(out.get(from)||[]).concat(to));incoming.set(to,(incoming.get(to)||0)+1);
 }
 const segments=new Float32Array(edges.length*6);
 let perimeter=0;
 for(let i=0;i<edges.length;i++){
   const [a,b]=edges[i].map(k=>vertices.get(k));segments.set(a,i*6);segments.set(b,i*6+3);
   perimeter+=Math.hypot(b[u]-a[u],b[v]-a[v]);
 }
 const closed=ambiguous===0&&vertices.size>0&&[...vertices.keys()].every(id=>out.get(id)?.length===1&&incoming.get(id)===1);
 let area=null,loops=null;
 if(closed){
   let signedArea=0,count=0;const visited=new Set();
   for(const id of vertices.keys()){
     if(visited.has(id))continue;
     count++;let next=id;const origin=vertices.get(id);
     do{
       if(visited.has(next))throw Error('Invalid section loop.');
       visited.add(next);const a=vertices.get(next),end=out.get(next)[0],b=vertices.get(end);
       signedArea+=((a[u]-origin[u])*(b[v]-origin[v])-(b[u]-origin[u])*(a[v]-origin[v]))/2;
       next=end;
     }while(next!==id);
   }
   if(Number.isFinite(signedArea)&&signedArea>0){area=signedArea;loops=count;}
 }
 return {segments,report:{axis,positionMm:position,segmentCount:edges.length,ambiguousTriangles:ambiguous,closed:closed&&area!==null,loopCount:loops,areaMm2:area,perimeterMm:closed&&area!==null?perimeter:null,vertexGuardMm:eps,certified:false}};
}
