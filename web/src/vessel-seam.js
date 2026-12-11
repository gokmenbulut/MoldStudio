// External vertical flanges at both ends of a rectangular X=0 split.
// Bolts cross the split in X, outside the silicone domain. A groove in one
// mating face accepts separately supplied compressible seal material.
// No implied pressure rating, clamping force or physical leak guarantee.
export function vesselSeam({M,s,left,right,domain,ix,iy,ox,oy,h,own,block,hit,one}){
 const fasteners=[],grooves=[],r=s.mountDiameter/2+s.mountClearance;
 const half=r+3,length=2*half,tol=.001;
 if(s.vesselSeamBolts){
   if(h*.25<r+2||ox<=half+1)throw Error('Vessel too small for two seam bolts per side. Reduce bolt diameter.');
   if(s.vesselMounts&&ox/2<=2*half+1)throw Error('Seam and base bolt ears would conflict. Reduce bolt diameter or disable one mounting option.');
   for(const sy of [-1,1]){
     const y=sy*(oy+half),y0=sy<0?-oy-length:oy-s.wall*.5,y1=sy<0?-oy+s.wall*.5:oy+length;
     const l=block([-half,y0,0],[0,y1,h]),rr=block([0,y0,0],[half,y1,h]);
     if(hit(l,left)<.01||hit(rr,right)<.01||hit(l,domain)>tol||hit(rr,domain)>tol)throw Error('Seam flanges cannot attach outside the fill domain.');
     left=one(own(left.add(l)),'Left flanged shell');
     right=one(own(right.add(rr)),'Right flanged shell');
     for(const z of [h*.25,h*.75]){
       const cutter=own(own(own(M.cylinder(2*half+2,r,r,96)).rotate([0,90,0])).translate([-half-1,y,z]));
       if(hit(cutter,domain)>tol||hit(cutter,left)<.01||hit(cutter,right)<.01)throw Error('Seam bolt does not pass safely through both flanges.');
       left=one(own(left.subtract(cutter)),'Left seam bore');
       right=one(own(right.subtract(cutter)),'Right seam bore');
       if(hit(cutter,left)>tol||hit(cutter,right)>tol)throw Error('Seam bore is obstructed.');
       fasteners.push({axis:'X',x:0,y,z,holeDiameter:2*r,gripLength:2*half});
     }
   }
 }
 if(s.vesselSeamGasket){
   const width=Math.min(1.5,s.wall*.45),depth=Math.min(.8,s.wall*.3);
   if(width<.6||depth<.3)throw Error('Wall too thin for seam gasket groove.');
   for(const sy of [-1,1]){
     const y=sy*(iy+s.wall/2);
     const groove=block([-depth,y-width/2,-1],[.1,y+width/2,h+1]);
     const expected=width*depth*h,removed=hit(groove,left);
     if(hit(groove,domain)>tol||Math.abs(removed-expected)>Math.max(tol,expected*1e-5))throw Error('Seam gasket groove does not fit the full mating face.');
     left=one(own(left.subtract(groove)),'Left grooved seam');
     grooves.push({side:sy<0?'negative-Y':'positive-Y',width,depth,length:h,y,face:'left'});
   }
 }
 return {left,right,fasteners,grooves,extra:s.vesselSeamBolts?length:0};
}
