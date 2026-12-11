import {bounds} from './geometry.js';

// Conservative cylinder clearance against observed triangles. Never infer a
// solid interior from an open mesh. In a horizontal slab the exact clipped
// triangle projects to a convex polygon; distance to that polygon is a lower
// bound on 3D distance. Require an axial floor and radial surrounding walls.
function clip(poly,z,above){
 const out=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],inside=p=>above?p[2]>=z:p[2]<=z;
   if(inside(a))out.push(a);
   if(inside(a)!==inside(b)){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),z]);}
 }
 return out;
}
function distanceXY(poly,x,y){
 let d=Infinity,positive=false,negative=false,area=0;
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],u=a[0]-x,v=a[1]-y,dx=b[0]-a[0],dy=b[1]-a[1];
   const cross=dx*(-v)-dy*(-u);positive||=cross>1e-10;negative||=cross< -1e-10;
   area+=a[0]*b[1]-a[1]*b[0];
   const l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(u*dx+v*dy)/l)):0;
   d=Math.min(d,Math.hypot(u+t*dx,v+t*dy));
 }
 return Math.abs(area)>1e-10&&!(positive&&negative)?0:d;
}
export function scanCavity(p,{x=0,y=0,gap=5,radius=0,depth=0}={}){
 const b=bounds(p),h=b.hi[2];
 if(![x,y,gap,radius,depth].every(Number.isFinite)||gap<1||radius<0||depth<0)throw Error('Invalid filler dimensions.');
 let floor=-Infinity;
 for(let i=0;i<p.length;i+=9){
   const t=[Array.from(p.subarray(i,i+3)),Array.from(p.subarray(i+3,i+6)),Array.from(p.subarray(i+6,i+9))];
   const a=t[0],u=t[1].map((v,k)=>v-a[k]),v=t[2].map((v,k)=>v-a[k]),det=u[0]*v[1]-u[1]*v[0];
   if(Math.abs(det)>1e-12){
     const dx=x-a[0],dy=y-a[1],s=(dx*v[1]-dy*v[0])/det,r=(u[0]*dy-u[1]*dx)/det;
     if(s>=-1e-8&&r>=-1e-8&&s+r<=1+1e-8)floor=Math.max(floor,a[2]+s*u[2]+r*v[2]);
   }
 }
 if(!Number.isFinite(floor)||h-floor<gap+2)throw Error('No accessible central cavity with a floor. Orient the vessel mouth upward; adjust center.');
 const bottom=depth>0?h-depth:floor+gap+.25;
 if(bottom<floor+gap||h-bottom<2)throw Error('Filler depth leaves insufficient floor clearance.');
 // Scan expanded slab to guarantee both lateral and axial clearance to
 // observed surfaces, including the bottom shoulder and any narrow mouth.
 let reach=Infinity;const radial=new Float64Array(8).fill(Infinity),sample=(bottom+h)/2;
 for(let i=0;i<p.length;i+=9){
   const t=[Array.from(p.subarray(i,i+3)),Array.from(p.subarray(i+3,i+6)),Array.from(p.subarray(i+6,i+9))];
   const q=clip(clip(t,bottom-gap,true),h+gap,false);
   if(q.length)reach=Math.min(reach,distanceXY(q,x,y));
   const cross=[];
   for(let i=0;i<3;i++){
     const a=t[i],c=t[(i+1)%3];
     if((a[2]<=sample&&c[2]>sample)||(c[2]<=sample&&a[2]>sample)){
       const k=(sample-a[2])/(c[2]-a[2]);cross.push([a[0]+k*(c[0]-a[0])-x,a[1]+k*(c[1]-a[1])-y]);
     }
   }
   if(cross.length===2){
     const [a,c]=cross,dx=c[0]-a[0],dy=c[1]-a[1];
     for(let k=0;k<8;k++){
       const angle=k*Math.PI/4,ux=Math.cos(angle),uy=Math.sin(angle),det=ux*dy-uy*dx;
       if(Math.abs(det)<1e-12)continue;
       const r=(a[0]*dy-a[1]*dx)/det,t=(a[0]*uy-a[1]*ux)/det;
       if(r>0&&t>=-1e-8&&t<=1+1e-8)radial[k]=Math.min(radial[k],r);
     }
   }
 }
 if(!Number.isFinite(reach)||radial.some(r=>!Number.isFinite(r)))throw Error('Cannot observe surrounding cavity walls in all eight directions. This is not a supported upright vessel.');
 const maxRadius=Math.floor((reach-gap-.05)*100)/100,r=radius||maxRadius;
 if(maxRadius<2||r>maxRadius+1e-8)throw Error('Filler too wide for observed cavity. Maximum safe candidate radius: '+Math.max(0,maxRadius).toFixed(2)+' mm. Reduce depth/radius or silicone gap.');
 return {x,y,radius:r,maxRadius,depth:h-bottom,bottom,top:h,floor,observedRadialClearance:reach-r,observedAxialClearance:bottom-floor,requestedGap:gap,surfaceOnly:true};
}
