import {inspect,expandMesh} from './geometry.js';
// Four removable through-bolt connections, outside the Morph fill domain.
// Search the lower wall for attachment, and the full height for straight
// bolt/washer access. This is a geometric mounting prototype, not a seal,
// structural certification or quick-release clamp.
export function morphBaseMounts({M,s,left,right,base,domain,outside,h,clips,own,hit,one}){
 const r=s.morphBoltDiameter/2+s.morphBoltClearance,half=r+3,access=r+1.5,earH=Math.max(6,2*r+1),tol=.002;
 if(h<earH+1)throw Error('Morph base mounting requires a taller body or smaller bolts.');
 const bb=outside.boundingBox(),width=bb.max[1]-bb.min[1];
 if(width<4*half+2)throw Error('Morph body is too narrow for four base mounts.');
 const box=(a,b)=>own(own(M.cube(b.map((v,k)=>v-a[k]))).translate(a));
 const oriented=(sign,x0,x1,y0,y1,z0,z1)=>box([sign>0?x0:-x1,y0,z0],[sign>0?x1:-x0,y1,z1]);
 const edge=(b,sign)=>sign>0?b.max[0]:-b.min[0];
 const cyl=(x,y,z0,z1,radius)=>own(own(M.cylinder(z1-z0,radius,radius,48)).translate([x,y,z0]));
 const mounts=[],bores=[];
 for(const sign of [-1,1])for(const side of [-1,1]){
   let wall=sign<0?left:right,placed=false;
   const far=Math.max(Math.abs(bb.min[0]),Math.abs(bb.max[0]))+1;
   // Try different Y positions in the corresponding half of the footprint.
   for(const fraction of [.25,.33,.18,.40,.12,.271,.347,.203,.381]){
     const mid=(bb.min[1]+bb.max[1])/2,y=mid+side*width*fraction;
     if(y-half<bb.min[1]||y+half>bb.max[1]||mounts.some(p=>p.side===sign&&Math.abs(p.y-y)<2*half+1))continue;
     const near=own(wall.intersect(oriented(sign,0,far,y-half,y+half,0,Math.min(earH,1))));
     if(near.isEmpty())continue;
     const root=Math.max(0,edge(near.boundingBox(),sign)-s.wall-2);
     const upper=own(outside.intersect(oriented(sign,0,far,y-half,y+half,0,h)));
     if(upper.isEmpty())continue;
     const pos=edge(upper.boundingBox(),sign)+access+1,x=sign*pos,end=pos+half;
     if(end-root>35)continue;
     const pad=oriented(sign,root,end,y-half,y+half,-s.floor,0);
     if(hit(pad,base)<.01)continue;
     const ear=own(oriented(sign,root,end,y-half,y+half,0,earH).subtract(domain));
     if(hit(ear,wall)<.01||hit(ear,domain)>tol||hit(ear,sign<0?right:left)>tol||clips.some(c=>hit(ear,c.solid)>tol||hit(ear,c.sweep)>tol))continue;
     const bore=cyl(x,y,-s.floor-1,earH+1,r);
     const topAccess=cyl(x,y,earH+.01,h+2,access);
     if(hit(bore,domain)>tol||hit(bore,wall)>tol||hit(bore,ear)<.01||hit(bore,pad)<.01||hit(topAccess,left)>tol||hit(topAccess,right)>tol||clips.some(c=>hit(topAccess,c.solid)>tol||hit(bore,c.solid)>tol))continue;
     // Both parts are attached through actual positive-volume overlap.
     // Reject disconnected candidates without mutating previous geometry.
     let nextWall,nextBase;
     try{
       nextWall=one(own(own(wall.add(ear)).subtract(bore)),'Morph mounted shell');
       nextBase=one(own(own(base.add(pad)).subtract(bore)),'Morph mounted base');
     }catch{continue;}
     // Prefer a candidate that also survives float32 STL serialization.
     if(!inspect(expandMesh(nextWall.getMesh())).closed||!inspect(expandMesh(nextBase.getMesh())).closed)continue;
     if(hit(nextWall,bore)>tol||hit(nextBase,bore)>tol||hit(nextWall,domain)>tol||hit(nextBase,domain)>tol)continue;
     if(sign<0)left=nextWall;else right=nextWall;
     base=nextBase;bores.push({bore,topAccess});
     mounts.push({side:sign,x,y,axis:'Z',holeDiameter:2*r,nominalDiameter:s.morphBoltDiameter,earHeight:earH,gripLength:s.floor+earH,accessDiameter:2*access,earReachMm:end-root});
     placed=true;break;
   }
   if(!placed)throw Error('Could not place all four Morph base mounts with clear bolt access. Reduce bolt size, rotate the master, or disable base mounts.');
 }
 for(const {bore,topAccess} of bores){
   if([left,right,base].some(a=>hit(bore,a)>tol)||[left,right].some(a=>hit(topAccess,a)>tol)||clips.some(c=>hit(topAccess,c.solid)>tol||hit(bore,c.solid)>tol))
     throw Error('A Morph base bolt access path became obstructed.');
 }
 return {left,right,base,mounts,bores};
}
