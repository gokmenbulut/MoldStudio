// Input coordinates are physical millimetres. No geometry is changed.
export function measureSurfaceDistance(source,candidate,{maxFaces=2048,maxVisits=20000000}={}){
 // Deterministic face-index strata: three vertices and centroid per selected face.
 // Exact nearest triangle for each sample; sampled maxima are NOT Hausdorff bounds.
 if(!Number.isInteger(maxFaces)||maxFaces<1||maxFaces>2048||!Number.isInteger(maxVisits)||maxVisits<1||maxVisits>20000000)throw Error('Invalid surface measurement budget.');
 for(const p of [source,candidate])if(!p.length||p.length%9||p.length/9>400000||!p.every(Number.isFinite))throw Error('Invalid surface measurement mesh.');
 function segmentSq(x,y,z,ax,ay,az,bx,by,bz){
   const u=bx-ax,v=by-ay,w=bz-az,d=u*u+v*v+w*w;
   const t=d?Math.max(0,Math.min(1,((x-ax)*u+(y-ay)*v+(z-az)*w)/d)):0;
   return (x-ax-t*u)**2+(y-ay-t*v)**2+(z-az-t*w)**2;
 }
 function triangleSq(p,i,x,y,z){
   const ax=p[i],ay=p[i+1],az=p[i+2],bx=p[i+3],by=p[i+4],bz=p[i+5],cx=p[i+6],cy=p[i+7],cz=p[i+8];
   const u=bx-ax,v=by-ay,w=bz-az,j=cx-ax,k=cy-ay,l=cz-az;
   const nx=v*l-w*k,ny=w*j-u*l,nz=u*k-v*j,nn=nx*nx+ny*ny+nz*nz;
   if(nn>0){
     const dx=x-ax,dy=y-ay,dz=z-az;
     // Barycentric coordinates of the orthogonal projection using cross products.
     const s=((dy*l-dz*k)*nx+(dz*j-dx*l)*ny+(dx*k-dy*j)*nz)/nn;
     const t=((v*dz-w*dy)*nx+(w*dx-u*dz)*ny+(u*dy-v*dx)*nz)/nn;
     if(s>=0&&t>=0&&s+t<=1)return (dx*nx+dy*ny+dz*nz)**2/nn;
   }
   return Math.min(segmentSq(x,y,z,ax,ay,az,bx,by,bz),segmentSq(x,y,z,bx,by,bz,cx,cy,cz),segmentSq(x,y,z,cx,cy,cz,ax,ay,az));
 }
 function directed(from,to){
   const n=to.length/9,ids=Uint32Array.from({length:n},(_,i)=>i);
   const cent=(i,k)=>(to[i*9+k]+to[i*9+k+3]+to[i*9+k+6])/3;
   function build(start,end,depth){
     const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],cl=lo.slice(),ch=hi.slice();
     for(let q=start;q<end;q++){
       const i=ids[q]*9;
       for(let k=0;k<3;k++){
         const a=to[i+k],b=to[i+k+3],c=to[i+k+6],m=(a+b+c)/3;
         lo[k]=Math.min(lo[k],a,b,c);hi[k]=Math.max(hi[k],a,b,c);
         cl[k]=Math.min(cl[k],m);ch[k]=Math.max(ch[k],m);
       }
     }
     const node={lo,hi,start,end};
     if(end-start<=12||depth>=32)return node;
     let axis=0;for(let k=1;k<3;k++)if(ch[k]-cl[k]>ch[axis]-cl[axis])axis=k;
     const pivot=cl[axis]+(ch[axis]-cl[axis])/2;
     let m=start;
     for(let q=start;q<end;q++)if(cent(ids[q],axis)<pivot){const a=ids[m];ids[m++]=ids[q];ids[q]=a;}
     // Keep tree depth bounded even for coincident or highly clustered centroids.
     if(m-start<(end-start)/8||end-m<(end-start)/8)m=start+Math.floor((end-start)/2);
     node.left=build(start,m,depth+1);node.right=build(m,end,depth+1);
     return node;
   }
   const root=build(0,n,0);let visits=0;
   function boxSq(o,x,y,z){
     const a=Math.max(o.lo[0]-x,0,x-o.hi[0]),b=Math.max(o.lo[1]-y,0,y-o.hi[1]),c=Math.max(o.lo[2]-z,0,z-o.hi[2]);
     return a*a+b*b+c*c;
   }
   function nearest(x,y,z){
     let best=Infinity;
     function visit(o){
       if(++visits>maxVisits)throw Error('Surface measurement exceeded its work budget. Candidate not accepted.');
       if(boxSq(o,x,y,z)>=best)return;
       if(!o.left){
         for(let q=o.start;q<o.end;q++){
           if(++visits>maxVisits)throw Error('Surface measurement exceeded its work budget. Candidate not accepted.');
           best=Math.min(best,triangleSq(to,ids[q]*9,x,y,z));
           if(best===0)return;
         }
       }else{
         const a=o.left,b=o.right;
         if(boxSq(a,x,y,z)<=boxSq(b,x,y,z)){visit(a);visit(b);}else{visit(b);visit(a);}
       }
     }
     visit(root);
     return Math.sqrt(best);
   }
   const total=from.length/9,count=Math.min(total,maxFaces),d=[];
   for(let q=0;q<count;q++){
     const i=Math.floor((q+.5)*total/count)*9;
     for(let j=0;j<9;j+=3)d.push(nearest(from[i+j],from[i+j+1],from[i+j+2]));
     d.push(nearest((from[i]+from[i+3]+from[i+6])/3,(from[i+1]+from[i+4]+from[i+7])/3,(from[i+2]+from[i+5]+from[i+8])/3));
   }
   d.sort((a,b)=>a-b);
   return {sampledFaces:count,totalFaces:total,samples:d.length,minMm:d[0],maxMm:d.at(-1),p95Mm:d[Math.ceil(d.length*.95)-1],rmsMm:Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length),visits};
 }
 const sourceToCandidate=directed(source,candidate),candidateToSource=directed(candidate,source);
 return {method:'deterministic-face-index-vertices-centroid',sourceToCandidate,candidateToSource,maxMm:Math.max(sourceToCandidate.maxMm,candidateToSource.maxMm)};
}
