import {inspect,expandMesh} from './geometry.js';

// Two external fork-and-lug joints, one per shell half. The removable
// headed horizontal pin blocks nominal vertical lift. No preload claim.
export function morphBaseLock({M,s,left,right,base,domain,outside,h,hardware=[],own,hit}){
 const r=s.morphLockRadius,fit=s.morphLockFit,boreR=r+fit,land=2,half=boreR+land;
 const lugW=2*half,cheekW=Math.max(3,2*r),outerY=lugW/2+fit+cheekW;
 const z=half+1,earH=z+half,tol=.002;
 if(h<earH+1||s.floor<1)throw Error('Morph base lock requires a taller shell and at least 1 mm base thickness.');
 const bb=outside.boundingBox(),mid=(bb.min[1]+bb.max[1])/2,width=bb.max[1]-bb.min[1];
 const pins=[],report=[];
 for(const sign of [-1,1]){
   const wall=sign<0?left:right,other=sign<0?right:left;
   let selected=null;
   for(const frac of [0,.18,-.18,.3,-.3,.1,-.1]){
     const y=mid+frac*width;
     if(y-outerY<bb.min[1]||y+outerY>bb.max[1])continue;
     const scratch=[],local=x=>(scratch.push(x),x),retain=new Set();
     const box=(x0,x1,y0,y1,z0,z1)=>local(local(M.cube([x1-x0,y1-y0,z1-z0])).translate([sign>0?x0:-x1,y0,z0]));
     const cyl=(x,y0,y1,z,radius)=>local(local(local(M.cylinder(y1-y0,radius,radius,32)).rotate([-90,0,0])).translate([sign*x,y0,z]));
     const overlap=(a,b)=>{const o=a.intersect(b);try{return o.volume();}finally{o.delete();}};
     const connected=a=>{const p=a.decompose();try{return p.length===1&&p[0].volume()>.01;}finally{p.forEach(x=>x.delete());}};
     try{
       const far=Math.max(Math.abs(bb.min[0]),Math.abs(bb.max[0]))+1;
       const low=local(wall.intersect(box(0,far,y-lugW/2,y+lugW/2,1,earH)));
       const upper=local(outside.intersect(box(0,far,y-outerY,y+outerY,0,h)));
       if(low.isEmpty()||upper.isEmpty())continue;
       const edge=a=>sign>0?a.boundingBox().max[0]:-a.boundingBox().min[0];
       const root=Math.max(0,edge(low)-s.wall-2),x=edge(upper)+half+1,end=x+half;
       if(end-root>35)continue;
       const lug=local(box(root,end,y-lugW/2,y+lugW/2,1,earH).subtract(domain));
       const pad=box(root,end,y-outerY,y+outerY,-s.floor,0);
       const cheek1=box(x-half,end,y-outerY,y-lugW/2-fit,-s.floor,earH);
       const cheek2=box(x-half,end,y+lugW/2+fit,y+outerY,-s.floor,earH);
       const fork=local(local(pad.add(cheek1)).add(cheek2));
       if(overlap(lug,wall)<.01||overlap(fork,base)<.01||overlap(lug,fork)>tol||overlap(fork,wall)>tol||overlap(lug,other)>tol||overlap(fork,other)>tol||overlap(fork,domain)>tol||overlap(lug,domain)>tol)continue;
       if(hardware.some(a=>overlap(lug,a)>tol||overlap(fork,a)>tol))continue;
       const bore=cyl(x,y-outerY-1,y+outerY+1,z,boreR);
       if(overlap(bore,domain)>tol||overlap(bore,wall)>tol||overlap(bore,base)>tol||[lug,cheek1,cheek2].some(a=>overlap(a,bore)<.01))continue;
       const nextWall=local(local(wall.add(lug)).subtract(bore)),nextBase=local(local(base.add(fork)).subtract(bore));
       const start=y-outerY+.1,headStart=y+outerY+.4,headEnd=headStart+2.5;
       const shaft=cyl(x,start,headStart+.25,z,r),head=cyl(x,headStart,headEnd,z,r+1.5);
       const pin=local(shaft.add(head)),travel=headEnd-start+1;
       const sweptShaft=cyl(x,start,headStart+.25+travel,z,r),sweptHead=cyl(x,headStart,headEnd+travel,z,r+1.5),sweep=local(sweptShaft.add(sweptHead));
       const lift=fit+.8,raised=local(nextWall.translate([0,0,lift]));
       if(![nextWall,nextBase,pin].every(a=>connected(a)&&inspect(expandMesh(a.getMesh())).closed))continue;
       if(overlap(nextWall,nextBase)>tol||overlap(sweep,nextWall)>tol||overlap(sweep,nextBase)>tol||overlap(sweep,other)>tol||overlap(sweep,domain)>tol||hardware.some(a=>overlap(sweep,a)>tol)||pins.some(p=>overlap(sweep,p.solid)>tol||overlap(pin,p.sweep)>tol))continue;
       if(overlap(raised,pin)<.01)continue;
       const name='morph-base-lock-'+(sign<0?'left':'right');
       for(const a of [nextWall,nextBase,pin,sweep]){retain.add(a);own(a);}
       selected={nextWall,nextBase,pin:{name,solid:pin,sweep,side:sign<0?0:1,lift},info:{name,shell:sign<0?'left':'right',centerMm:[sign*x,y,z],pinDiameterMm:2*r,boreDiameterMm:2*boreR,pinLengthMm:headEnd-start,removalAxis:'+Y',travelMm:travel,liftProbeMm:lift,radialClearanceMm:fit}};
       break;
     }finally{for(const a of scratch.reverse())if(!retain.has(a))a.delete();}
   }
   if(!selected)throw Error('Could not place Morph base lock with clear horizontal pin access. Increase shell height or change orientation, reduce pin size or disable the lock.');
   if(sign<0)left=selected.nextWall;else right=selected.nextWall;
   base=selected.nextBase;pins.push(selected.pin);report.push(selected.info);
 }
 for(const p of pins){
   if([left,right,base,domain,...hardware].some(a=>hit(p.sweep,a)>tol))throw Error('Morph base lock insertion path became obstructed.');
 }
 return {left,right,base,pins,report:{count:pins.length,pins:report,nominalLiftBlocked:true,physicalFitVerified:false,preloadVerified:false}};
}
