// Matching external seam ears for standard through-bolts. These are geometric
// fixtures, not a rated clamp or a substitute for verified hardware.
export function motherFixtures({M,s,left,right,domain,outside,base,h,own,hit,one}){
 const r=s.fixtureBolt/2+s.fixtureFit,half=r+3,thick=s.fixtureEar,access=r+1.5,tol=.002;
 if(h<s.fixtureCount*(2*half+1)+2)throw Error('Support shell is too short for the selected fixture count or bolt size.');
 const bb=outside.boundingBox(),farY=Math.max(Math.abs(bb.min[1]),Math.abs(bb.max[1]))+1,farX=Math.max(Math.abs(bb.min[0]),Math.abs(bb.max[0]),thick)+2;
 const block=(x0,x1,y0,y1,z0,z1)=>own(own(M.cube([x1-x0,y1-y0,z1-z0])).translate([x0,y0,z0]));
 const oriented=(sign,x0,x1,y0,y1,z0,z1)=>block(x0,x1,sign>0?y0:-y1,sign>0?y1:-y0,z0,z1);
 const edge=(b,sign)=>sign>0?b.max[1]:-b.min[1];
 const cylinder=(x0,x1,y,z,radius)=>own(own(own(M.cylinder(x1-x0,radius,radius,48)).rotate([0,90,0])).translate([x0,y,z]));
 const mounts=[],paths=[];
 for(const sign of [-1,1])for(let i=0;i<s.fixtureCount;i++){
   const z=(i+.5)*h/s.fixtureCount,z0=z-half,z1=z+half;
   const near=own(outside.intersect(oriented(sign,-thick,thick,0,farY,z0,z1)));
   const full=own(outside.intersect(oriented(sign,-farX,farX,0,farY,z0,z1)));
   if(near.isEmpty()||full.isEmpty())throw Error('No support seam at selected fixture height.');
   const root=Math.max(0,edge(near.boundingBox(),sign)-s.wall-3);
   const y=edge(full.boundingBox(),sign)+access+1,end=y+half;
   if(end-root>50)throw Error('Fixture reach exceeds 50 mm. Rotate silicone or reduce bolt size.');
   const bore=cylinder(-thick-1,thick+1,sign*y,z,r);
   const accessLeft=cylinder(-farX,-thick,sign*y,z,access),accessRight=cylinder(thick,farX,sign*y,z,access);
   if([left,right,domain,base].some(a=>hit(bore,a)>tol||hit(accessLeft,a)>tol||hit(accessRight,a)>tol))throw Error('Fixture bolt or washer access intersects existing tooling.');
   const next=[];
   for(const side of [-1,1]){
     const wall=side<0?left:right;
     const stock=oriented(sign,side<0?-thick:0,side<0?0:thick,root,end,z0,z1);
     const ear=own(stock.subtract(domain));
     if(hit(ear,wall)<.1||hit(ear,bore)<.01||hit(ear,base)>tol)throw Error('Fixture ear cannot attach to support wall.');
     const joined=one(own(own(wall.add(ear)).subtract(bore)),'Fixture-mounted support wall');
     if(own(wall.subtract(joined)).volume()>tol||hit(joined,domain)>tol||hit(joined,bore)>tol)throw Error('Fixture modifies original support wall or blocks bolt path.');
     next.push(joined);
   }
   [left,right]=next;
   paths.push({bore,accessLeft,accessRight});
   mounts.push({side:sign<0?'negative-Y':'positive-Y',centerMm:[0,sign*y,z],axis:'X',nominalDiameterMm:s.fixtureBolt,holeDiameterMm:2*r,gripLengthMm:2*thick,washerAccessDiameterMm:2*access,earReachMm:end-root});
 }
 for(const p of paths)for(const a of [left,right,base,domain])if([p.bore,p.accessLeft,p.accessRight].some(b=>hit(a,b)>tol))throw Error('Fixture bolt access became obstructed.');
 return {left,right,paths,mounts};
}
