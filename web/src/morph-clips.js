// Independent sliding T-slot closure for the X=0 morph seam.
// Short straight rails follow local height-dependent extents, rather than a
// continuous rail tracing every surface feature. Fit is a geometric check;
// no spring force, clamping preload or material strength is asserted.
export function morphClips({M,s,left,right,domain,outside,h,own,hit,one}){
 const tol=.002,neck=2.5,head=5,depth=4,skin=2.5,fit=s.morphClipFit;
 const keep=!!s.morphClipKeepers,railH=keep?12:8,clipH=6,stopH=1;
 if(h<(keep?16:12))throw Error('Morph clips require a shell at least '+(keep?16:12)+' mm tall.');
 const count=Math.max(1,Math.min(6,Math.floor(h/s.morphClipSpacing)));
 const box=(x0,x1,y0,y1,z0,z1)=>own(own(M.cube([x1-x0,y1-y0,z1-z0])).translate([x0,y0,z0]));
 const oriented=(sign,x0,x1,y0,y1,z0,z1)=>box(x0,x1,sign>0?y0:-y1,sign>0?y1:-y0,z0,z1);
 const maxX=head+fit+skin,clipList=[],keepers=[],metadata=[];
 const ob=outside.boundingBox(),far=Math.max(Math.abs(ob.min[1]),Math.abs(ob.max[1]))+1;
 const signed=(b,sign)=>sign>0?[b.min[1],b.max[1]]:[-b.max[1],-b.min[1]];
 // Channel is open at both Z ends. Its lips capture the wide T head in XY;
 // a separate integral stop at the rail bottom limits downward travel.
 function channel(sign,y,z0,z1){
   const blank=oriented(sign,-maxX,maxX,y-fit-skin,y+depth+fit+skin,z0,z1);
   const headVoid=oriented(sign,-head-fit,head+fit,y-fit,y+depth+fit,z0-1,z1+1);
   const mouth=oriented(sign,-neck-fit,neck+fit,y-fit-skin-1,y+.5,z0-1,z1+1);
   return one(own(own(blank.subtract(headVoid)).subtract(mouth)),'Sliding clip');
 }
 for(const sign of [-1,1])for(let i=0;i<count;i++){
   const z0=Math.max(.5,Math.min(h-railH-.5,(i+.5)*h/count-railH/2));
   const z1=z0+railH,clipZ=z0+stopH,sweepZ=z1+clipH+.5;
   // Locate the actual body near this seam throughout the insertion path.
   const local=own(outside.intersect(oriented(sign,-maxX,maxX,0,far,z0,Math.min(h,sweepZ))));
   if(local.isEmpty())throw Error('No external seam at the selected height. Try another orientation or disable clips.');
   const maxY=signed(local.boundingBox(),sign)[1],y=maxY+fit+skin+1;
   const near=own(outside.intersect(oriented(sign,-neck,neck,0,far,z0,z1)));
   if(near.isEmpty())throw Error('No rail attachment near the split.');
   const root=Math.max(0,signed(near.boundingBox(),sign)[0]);
   // A square cross-pin passes through the rail above the seated clip.
   // Fixed 2 mm bore with 0.25 mm clearance on each side of the pin.
   const pinZ=z0+9,pinY=y+depth/2,pinEnd=maxX+2,pinHead=pinEnd+2;
   const bore=keep?oriented(sign,-head-1,head+1,pinY-1,pinY+1,pinZ-1,pinZ+1):null;
   // Start inside the occupied outer envelope; subtract the entire cavity
   // from each attachment before joining. No change to silicone fill domain.
   for(const side of [-1,1]){
     const x0=side<0?-neck:0,x1=side<0?0:neck;
     const a0=side<0?-head:0,a1=side<0?0:head;
     const stop0=side<0?-maxX:0,stop1=side<0?0:maxX;
     const stem=own(oriented(sign,x0,x1,root,y+.5,z0,z1).subtract(domain));
     const cap=oriented(sign,a0,a1,y,y+depth,z0,z1);
     const stop=oriented(sign,stop0,stop1,y-fit-skin,y+depth+fit+skin,z0,clipZ);
     const wall=side<0?left:right;
     if(hit(stem,wall)<.01||hit(stem,cap)<.01||hit(stop,domain)>tol||hit(cap,domain)>tol)throw Error('Morph clip rail cannot attach without crossing the cavity. Change orientation or disable clips.');
     let joined=one(own(own(own(wall.add(stem)).add(cap)).add(stop)),'Rail-mounted shell');
     if(keep){if(hit(bore,cap)<.01||hit(bore,domain)>tol)throw Error('Keeper bore cannot be placed outside the cavity.');joined=one(own(joined.subtract(bore)),'Keeper rail');}
     if(side<0)left=joined;else right=joined;
   }
   const clip=channel(sign,y,clipZ,clipZ+clipH),sweep=channel(sign,y,clipZ,sweepZ);
   const name='morph-clip-'+(sign<0?'back':'front')+'-'+String(i+1).padStart(2,'0');
   clipList.push({name,solid:clip,sweep});
   if(keep){
     const shaft=oriented(sign,-pinEnd,pinEnd+.5,pinY-.75,pinY+.75,pinZ-.75,pinZ+.75);
     const handle=oriented(sign,pinEnd,pinHead,pinY-2,pinY+2,pinZ-2,pinZ+2);
     const solid=one(own(shaft.add(handle)),'Removable keeper pin');
     // Exact swept union of two translated rectangular prisms.
     const travel=pinEnd+head+2;
     const sweptShaft=oriented(sign,-pinEnd,pinEnd+.5+travel,pinY-.75,pinY+.75,pinZ-.75,pinZ+.75);
     const sweptHandle=oriented(sign,pinEnd,pinHead+travel,pinY-2,pinY+2,pinZ-2,pinZ+2);
     const pinSweep=one(own(sweptShaft.add(sweptHandle)),'Keeper insertion sweep');
     if(hit(solid,clip)>tol||hit(solid,sweep)<.01)throw Error('Keeper does not geometrically block upward clip removal.');
     keepers.push({name:name.replace('morph-clip-','morph-keeper-'),solid,sweep:pinSweep,clipName:name});
   }
   metadata.push({name,keeperName:keep?name.replace('morph-clip-','morph-keeper-'):null,side:sign<0?'negative-Y':'positive-Y',z:clipZ,railBottom:z0,railTop:z1,y:sign*y,insertionAxis:'-Z',removalAxis:'+Z',radialClearanceMm:fit});
 }
 for(const {solid,sweep,name} of clipList){
   if(hit(solid,domain)>tol||hit(solid,left)>tol||hit(solid,right)>tol||hit(sweep,left)>tol||hit(sweep,right)>tol)
     throw Error(name+' has an obstructed fit or insertion path. Increase spacing or clearance, change orientation, or disable clips.');
 }
 for(let i=0;i<clipList.length;i++)for(let j=i+1;j<clipList.length;j++){
   if(hit(clipList[i].solid,clipList[j].solid)>tol||hit(clipList[i].sweep,clipList[j].solid)>tol||hit(clipList[j].sweep,clipList[i].solid)>tol)
     throw Error('Morph clip insertion paths interfere.');
 }
 for(const pin of keepers){
   if([domain,left,right].some(a=>hit(pin.solid,a)>tol||hit(pin.sweep,a)>tol))throw Error(pin.name+' has obstructed keeper access.');
   for(const clip of clipList){
     if(hit(pin.sweep,clip.solid)>tol||hit(pin.solid,clip.solid)>tol||(clip.name!==pin.clipName&&hit(pin.solid,clip.sweep)>tol))
       throw Error('Keeper and neighboring clip paths interfere.');
   }
 }
 for(let i=0;i<keepers.length;i++)for(let j=i+1;j<keepers.length;j++){
   if(hit(keepers[i].solid,keepers[j].solid)>tol||hit(keepers[i].sweep,keepers[j].solid)>tol||hit(keepers[j].sweep,keepers[i].solid)>tol)
     throw Error('Keeper insertion paths interfere.');
 }
 return {left,right,clips:clipList,keepers,metadata,keeperGeometry:keep?{shaftSquareMm:1.5,boreSquareMm:2,radialClearanceMm:.25,insertionAxis:'-X',removalAxis:'+X',removeBeforeClip:true}:null,dimensions:{neckWidth:2*neck,headWidth:2*head,headDepth:depth,railHeight:railH,clipHeight:clipH,stopHeight:stopH,clearance:fit}};
}
