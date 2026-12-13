// Sample parallel axis rays through a consistently oriented closed mesh.
// Report material chord lengths, not shortest local wall thickness.
export function thicknessScreen(p,{axis='z',resolution=24,thresholdMm=2,maxWork=8000000}={}){
 const k=['x','y','z'].indexOf(axis),u=(k+1)%3,v=(k+2)%3;
 if(k<0||!Number.isInteger(resolution)||resolution<8||resolution>64||!Number.isFinite(thresholdMm)||thresholdMm<.1||thresholdMm>50||!Number.isInteger(maxWork)||maxWork<1||maxWork>8000000)throw Error('Invalid thickness screening settings.');
 if(!(p instanceof Float32Array)||!p.length||p.length%9||p.length/9>200000)throw Error('Thickness screening requires at most 200,000 triangles.');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++){const x=p[i],j=i%3;if(!Number.isFinite(x))throw Error('Invalid thickness mesh coordinate.');lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x);}
 const du=(hi[u]-lo[u])/resolution,dv=(hi[v]-lo[v])/resolution,eps=Math.max(1e-6,(hi[k]-lo[k])*1e-8);
 if(!(du>0&&dv>0&&hi[k]>lo[k]))throw Error('Thickness screening needs nonzero 3D dimensions.');
 const bins=Array.from({length:resolution*resolution},()=>[]),cell=(x,l,d)=>Math.min(resolution-1,Math.max(0,Math.floor((x-l)/d)));
 let work=0;const consume=()=>{if(++work>maxWork)throw Error('Thickness screening exceeded its work budget. Reduce sampling resolution or simplify a copy.');};
 for(let i=0;i<p.length;i+=9){
   const ax=p[i+u],ay=p[i+v],bx=p[i+3+u],by=p[i+3+v],cx=p[i+6+u],cy=p[i+6+v];
   const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
   if(det===0)continue;
   for(let y=cell(Math.min(ay,by,cy),lo[v],dv);y<=cell(Math.max(ay,by,cy),lo[v],dv);y++)
     for(let x=cell(Math.min(ax,bx,cx),lo[u],du);x<=cell(Math.max(ax,bx,cx),lo[u],du);x++){consume();bins[y*resolution+x].push(i);}
 }
 let empty=0,ambiguous=0,valid=0,thin=0;const lengths=[],lines=[];
 for(let iy=0;iy<resolution;iy++)for(let ix=0;ix<resolution;ix++){
   // Deterministic off-center offsets reduce exact diagonal/edge hits.
   const x=lo[u]+(ix+.38196601125)*du,y=lo[v]+(iy+.73123456789)*dv,hits=[];
   let uncertain=false;
   for(const i of bins[iy*resolution+ix]){
     consume();
     const ax=p[i+u],ay=p[i+v],bx=p[i+3+u],by=p[i+3+v],cx=p[i+6+u],cy=p[i+6+v],det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
     const a=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det,b=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det;
     if(a< -1e-9||b< -1e-9||a+b>1+1e-9)continue;
     if(Math.min(a,b,1-a-b)<=1e-9){uncertain=true;break;}
     const z=p[i+k]+a*(p[i+3+k]-p[i+k])+b*(p[i+6+k]-p[i+k]);
     hits.push({z,sign:Math.sign(det)});
   }
   if(!uncertain&&!hits.length){empty++;continue;}
   hits.sort((a,b)=>a.z-b.z);
   if(hits.length%2||hits.some((h,i)=>h.sign!==(i%2?1:-1)||(i>0&&h.z-hits[i-1].z<=eps)))uncertain=true;
   if(uncertain){ambiguous++;continue;}
   valid++;
   for(let i=0;i<hits.length;i+=2){
     const length=hits[i+1].z-hits[i].z;lengths.push(length);
     if(length<thresholdMm){
       thin++;
       if(lines.length<30000){const a=[0,0,0],b=[0,0,0];a[u]=b[u]=x;a[v]=b[v]=y;a[k]=hits[i].z;b[k]=hits[i+1].z;lines.push(...a,...b);}
     }
   }
 }
 lengths.sort((a,b)=>a-b);
 return {positions:new Float32Array(lines),report:{axis,resolution,thresholdMm,totalRays:resolution**2,validRays:valid,emptyRays:empty,ambiguousRays:ambiguous,materialIntervals:lengths.length,thinIntervals:thin,drawnIntervals:lines.length/6,minSampleMm:lengths[0]??null,medianSampleMm:lengths.length?lengths[Math.floor(lengths.length/2)]:null,maxSampleMm:lengths.at(-1)??null,work,certified:false,method:'axis-material-chord-sampling'}};
}
