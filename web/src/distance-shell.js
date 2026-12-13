import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';

// Exact squared Euclidean distance transform of a finite raster (three
// separable lower-envelope passes). Distances are to swept cell centers,
// not an asserted exact distance to a non-watertight master.
export function distanceTransform(mask,dims){
 const [nx,ny,nz]=dims,N=nx*ny*nz,dist=new Float64Array(N);
 for(let i=0;i<N;i++)dist[i]=mask[i]?0:1e12;
 const n=Math.max(...dims),f=new Float64Array(n),d=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1);
 function line(start,stride,len){
   for(let q=0;q<len;q++)f[q]=dist[start+q*stride];
   let k=0;v[0]=0;z[0]=-Infinity;z[1]=Infinity;
   for(let q=1;q<len;q++){
     let a=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*(q-v[k]));
     while(a<=z[k]&&k>0){k--;a=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*(q-v[k]));}
     k++;v[k]=q;z[k]=a;z[k+1]=Infinity;
   }
   k=0;for(let q=0;q<len;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])**2+f[v[k]];}
   for(let q=0;q<len;q++)dist[start+q*stride]=d[q];
 }
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)line(z*nx*ny+y*nx,1,nx);
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)line(z*nx*ny+x,nx,ny);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)line(y*nx+x,nx*ny,nz);
 return dist;
}
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
function segment2(p,a,b){const u=sub(p,a),v=sub(b,a),d=dot(v,v),t=d?Math.max(0,Math.min(1,dot(u,v)/d)):0;return u.reduce((n,x,k)=>n+(x-t*v[k])**2,0);}
function triangle2(p,a,b,c){
 const u=sub(b,a),v=sub(c,a),d=sub(p,a),uu=dot(u,u),vv=dot(v,v),uv=dot(u,v),det=uu*vv-uv*uv;
 if(det>1e-12){const x=(dot(d,u)*vv-dot(d,v)*uv)/det,y=(dot(d,v)*uu-dot(d,u)*uv)/det;if(x>=0&&y>=0&&x+y<=1)return d.reduce((n,a,k)=>n+(a-x*u[k]-y*v[k])**2,0);}
 return Math.min(segment2(p,a,b),segment2(p,b,c),segment2(p,c,a));
}
function raster(master,g,origin,dims){
 const [nx,ny,nz]=dims,mask=new Uint8Array(nx*ny*nz);let work=0;
 for(let i=0;i<master.length;i+=9){
   const t=[0,3,6].map(j=>[0,1,2].map(k=>(master[i+j+k]-origin[k])/g));
   const lo=[0,1,2].map(k=>Math.max(0,Math.ceil(Math.min(...t.map(p=>p[k]))-.867))),hi=[0,1,2].map(k=>Math.min(dims[k]-1,Math.floor(Math.max(...t.map(p=>p[k]))+.867)));
   work+=hi.reduce((n,x,k)=>n*Math.max(0,x-lo[k]+1),1);if(work>35000000)throw Error('3D offset raster budget exceeded.');
   for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
     const k=x+nx*(y+ny*z);if(!mask[k]&&triangle2([x,y,z],...t)<=.75001)mask[k]=1;
   }
 }
 return mask;
}
export function sweep(mask,dims,axis,center){
 const [nx,ny,nz]=dims,out=mask.slice();let count=0;
 for(let z=0;z<nz;z++)for(let i=0;i<dims[1-axis];i++){
   const at=j=>axis===0?j+nx*(i+ny*z):i+nx*(j+ny*z);
   let lo=Infinity,hi=-Infinity;for(let j=0;j<dims[axis];j++)if(mask[at(j)]){lo=Math.min(lo,j);hi=Math.max(hi,j);}
   if(lo<=hi){if(Number.isInteger(center)){lo=Math.min(lo,center);hi=Math.max(hi,center);}for(let j=lo;j<=hi;j++)out[at(j)]=1;count+=hi-lo+1;}
 }
 return {mask:out,count,axis};
}
// Separable [1,2,1] filter on Euclidean distances in grid units.
// Clamp against the original field after all three passes. At a fixed
// isovalue this can only expand the sampled envelope, never erode it.
// Limit expansion in distance values to a quarter cell near creases.
export function smoothDistances(dist,dims){
 const original=dist.slice(),scratch=new Float64Array(dist.length);
 let src=dist,dst=scratch,stride=1;
 for(const n of dims){
   for(let i=0;i<src.length;i++){
     const x=Math.floor(i/stride)%n;
     dst[i]=x===0||x===n-1?src[i]:(src[i-stride]+2*src[i]+src[i+stride])*.25;
   }
   [src,dst]=[dst,src];stride*=n;
 }
 for(let i=0;i<dist.length;i++)dist[i]=Math.max(original[i]-.25,Math.min(original[i],src[i]));
 return dist;
}

export function distanceShell(w,raw,input){
 // The first strategy preserves a common straight parting line through
 // every occupied strip. The original sampling is a bounded alternative.
 const errors=[];
 for(const strategy of ['smooth','anchored','legacy']){
   try{return buildDistanceShell(w,raw,input,strategy);}
   catch(e){errors.push(strategy+': '+String(e?.message||e));}
 }
 throw Error(errors.join('; '));
}
function buildDistanceShell(w,raw,input,strategy){
 const s=settings(input),master=transform(raw,{...s,mode:'open'}),b=bounds(master),q=inspect(master);
 const anchored=strategy!=='legacy',g=Math.max(.65,Math.max(...b.size)/(strategy==='smooth'?145:anchored?135:150));
 if(g>1.3)throw Error('3D offset resolution would exceed 1.3 mm.');
 const allowance=1.8*g,innerRadius=s.clearance+allowance,outerRadius=innerRadius+s.wall,border=outerRadius+4*g;
 const origin=b.lo.map(x=>x-border),dims=b.size.map(x=>Math.ceil((x+2*border)/g)+1),[nx,ny,nz]=dims;
 if(nx*ny*nz>1800000)throw Error('3D offset grid budget exceeded.');
 const mask=raster(master,g,origin,dims),a=sweep(mask,dims,0,anchored?Math.round(-origin[0]/g):undefined),c=sweep(mask,dims,1,anchored?Math.round(-origin[1]/g):undefined),best=a.count<=c.count?a:c;
 const dist=distanceTransform(best.mask,dims);
 for(let i=0;i<dist.length;i++)dist[i]=Math.sqrt(dist[i]);
 if(strategy==='smooth')smoothDistances(dist,dims);
 const field=p=>{
   const t=p.map((v,k)=>(v-origin[k])/g),i=t.map(Math.floor),f=t.map((v,k)=>v-i[k]);let d=0;
   if(i.some((v,k)=>v<0||v>=dims[k]-1))return -border;
   for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){
     const k=i[0]+x+nx*(i[1]+y+ny*(i[2]+z));d+=dist[k]*g*(x?f[0]:1-f[0])*(y?f[1]:1-f[1])*(z?f[2]:1-f[2]);
   }return -d;
 };
 const owned=[],own=x=>(owned.push(x),x),M=w.Manifold,C=w.CrossSection,tol=.002;
 const hit=(a,b)=>own(a.intersect(b)).volume();
 const one=(solid,label)=>{if(solid.isEmpty()||solid.decompose().map(own).length!==1)throw Error(label+' is disconnected.');return solid;};
 const block=(lo,hi)=>own(own(M.cube(hi.map((x,k)=>x-lo[k]))).translate(lo));
 try{
   const phase=anchored?[.417,.623,.191]:[.173,.291,.367];
   const bb={min:origin.map((v,k)=>v+g*phase[k]),max:origin.map((v,k)=>v+(dims[k]-1)*g)};
   const clip=block([bb.min[0],bb.min[1],0],bb.max);
   const build=(radius,label)=>one(own(own(M.levelSet(p=>field(p)+radius,bb,g)).intersect(clip)),label);
   const cavity=build(innerRadius,'Offset cavity'),outside=build(outerRadius,'Offset shell');
   if(own(cavity.subtract(outside)).volume()>tol)throw Error('Offset shell does not contain cavity.');
   const baseSection=own(outside.slice(0));
   if(baseSection.isEmpty())throw Error('Offset has no base opening.');
   const base=one(own(own(own(baseSection.offset(2,'Round',2,64)).extrude(s.floor)).translate([0,0,-s.floor])),'Base');
   // A vertical open filling gate begins above the highest original vertex.
   // Physical air release and parting still need evaluation for each shape.
   let high=0;for(let i=3;i<master.length;i+=3)if(master[i+2]>master[high+2])high=i;
   const top=b.hi[2],ob=outside.boundingBox(),radius=Math.min(3,Math.max(1.5,s.clearance*.6));
   const gate=own(own(M.cylinder(ob.max[2]-top+3,radius,radius,48)).translate([master[high],master[high+1],top+.1]));
   if(hit(gate,cavity)<.01)throw Error('Fill gate misses cavity.');
   const shell=one(own(own(outside.subtract(cavity)).subtract(gate)),'Support shell');
   const normal=best.axis===0?[1,0,0]:[0,1,0],split=0;
   const halves=shell.splitByPlane(normal,split).map(own);
   const left=one(halves[1],'Left shell'),right=one(halves[0],'Right shell');
   if(Math.abs(left.volume()+right.volume()-shell.volume())>Math.max(tol,shell.volume()*1e-6))throw Error('Offset shell split lost material.');
   const output=[];
   function extract(name,solid){
     for(const e of [0,.0001,.001,.005]){
       const candidate=e?own(solid.simplify(e)):solid,p=expandMesh(candidate.getMesh()),quality=inspect(p);
       if(!quality.closed)continue;
       const exact=own(toSolid(w,p));
       if(own(exact.subtract(solid)).volume()+own(solid.subtract(exact)).volume()>Math.max(.02,solid.volume()*.00001))continue;
       output.push({name,positions:p,role:'tool',volumeMl:exact.volume()/1000});return exact;
     }throw Error(name+' failed closed STL check.');
   }
   const l=extract('morph-shell-left',left),r=extract('morph-shell-right',right),f=extract('morph-base',base);
   if(hit(l,r)>.02||hit(l,f)>.02||hit(r,f)>.02)throw Error('Serialized offset parts overlap.');
   let siliconeMl=null,castingMl=null;
   if(q.closed){const m=own(toSolid(w,master));if(own(m.subtract(cavity)).volume()>Math.max(.02,m.volume()*1e-7))throw Error('Offset does not enclose master.');castingMl=m.volume()/1000;siliconeMl=cavity.volume()/1000-castingMl;}
   // Observed source vertices must be safely inside the sampled offset
   // field; triangle raster coverage adds the reported sampling allowance.
   for(let i=0;i<master.length;i+=3)if(field([master[i],master[i+1],master[i+2]])+innerRadius<s.clearance-.001)throw Error('Observed surface clearance failed.');
   const allBounds=output.map(p=>bounds(p.positions)),dimensions=[0,1,2].map(k=>Math.max(...allBounds.map(b=>b.hi[k]))-Math.min(...allBounds.map(b=>b.lo[k]))),baseline=(b.size[0]+2*s.clearance)*(b.size[1]+2*s.clearance)*(b.size[2]+s.clearance)/1000,gross=cavity.volume()/1000;
   return {master,parts:output,report:{type:'Rounded 3D swept distance shell',model:q,dimensions,materialMl:output.reduce((n,p)=>n+p.volumeMl,0),siliconeMl,siliconeGrams:siliconeMl==null?null:siliconeMl*s.density,castingMl,distance:{algorithm:'swept-3d-distance-field',strategy,gridMm:g,samplingAllowanceMm:allowance,nominalSiliconeMm:s.clearance,nominalWallMm:s.wall,splitAxis:best.axis===0?'x':'y',grossCavityMl:gross,baselineGrossMl:baseline,grossSavingsPercent:100*(1-gross/baseline),physicalVerified:false},warning:'Approximate 3D offset of a directional swept raster, not an exact source-normal offset. Concavities may be bridged. Verify physical release, venting and sealing. Source remains unchanged.'}};
 }finally{for(const x of owned.reverse())x.delete();}
}
