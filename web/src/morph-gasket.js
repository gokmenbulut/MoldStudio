// Continuous base gasket groove, derived from the actual cavity footprint.
// The gasket itself is external material; no compression or leak rating.
export function morphBaseGasket({s,base,domain,outside,bores=[],own,hit,one}){
 const tol=.002,width=s.morphGasketWidth,depth=s.morphGasketDepth,land=.5;
 if(s.floor-depth<1)throw Error('Base gasket requires at least 1 mm of remaining base thickness.');
 const inner=own(domain.slice(0)),outer=own(outside.slice(0));
 if(inner.isEmpty()||outer.isEmpty()||inner.toPolygons().length!==1)
   throw Error('Base gasket requires a single closed cavity footprint at the base.');
 // Offset from the cavity outward; preserve at least 0.5 mm nominal land
 // on both sides. Test the actual footprint rather than trusting wall input.
 const a=own(inner.offset(land,'Miter')),b=own(inner.offset(land+width,'Miter'));
 const envelope=own(inner.offset(2*land+width,'Miter'));
 if(a.isEmpty()||b.isEmpty()||envelope.isEmpty()||own(envelope.subtract(outer)).area()>1e-5)
   throw Error('Base gasket needs more wall footprint for the chosen width and two 0.5 mm lands.');
 const ring=own(b.subtract(a));
 if(ring.isEmpty()||ring.toPolygons().length!==2||ring.area()<.01)
   throw Error('Base gasket groove is not a continuous single ring.');
 const groove=one(own(own(ring.extrude(depth)).translate([0,0,-depth])),'Base gasket groove');
 const protectedLand=own(envelope.subtract(inner));
 const landSolid=own(own(protectedLand.extrude(depth)).translate([0,0,-depth]));
 if(own(landSolid.subtract(base)).volume()>tol)
   throw Error('Base gasket or its sealing lands intersect a base hole or extend outside the base.');
 if(bores.some(({bore})=>hit(landSolid,bore)>tol))
   throw Error('Base gasket conflicts with a mounting bore.');
 if(hit(groove,domain)>tol||Math.abs(hit(groove,base)-groove.volume())>tol)
   throw Error('Base gasket groove is not contained in the base.');
 const next=one(own(base.subtract(groove)),'Grooved Morph base');
 if(hit(next,groove)>tol||Math.abs(base.volume()-next.volume()-groove.volume())>tol)
   throw Error('Base gasket subtraction failed its volume check.');
 return {base:next,groove,metadata:{widthMm:width,depthMm:depth,nominalLandMm:land,remainingBaseMm:s.floor-depth,grooveVolumeMl:groove.volume()/1000,continuous:true,externalSealRequired:true}};
}

// Two contour-following seam channels in the negative-X wall only.
// Local section coordinates are (Z,Y); local extrusion depth maps to -X.
// Width and land are measured horizontally along Y, not perpendicular to
// a sloping contour. Reject incompatible geometry instead of breaking a seal.
export function morphSeamGaskets({M,C,s,left,right,domain,baseGasket,h,bores=[],own,hit,one}){
 const tol=.002,width=s.morphGasketWidth,depth=s.morphGasketDepth,land=.5;
 if(!baseGasket)throw Error('Morph seam gasket requires the continuous base gasket.');
 const rotated=own(domain.rotate([0,90,0])),section=own(rotated.slice(0));
 if(section.isEmpty()||section.toPolygons().length!==1)throw Error('Seam gasket requires a single cavity section at X=0.');
 const polygons=section.toPolygons();
 const shift=d=>own(new C(polygons.map(poly=>poly.map(([z,y])=>[z,y+d]))));
 const solid=(cs,d)=>own(own(cs.extrude(d)).rotate([0,-90,0]));
 const baseMouth=own(baseGasket.groove.slice(-depth/2));
 if(baseMouth.isEmpty())throw Error('Base gasket mouth unavailable.');
 const grooves=[],junctions=[];
 let next=left;
 for(const sign of [-1,1]){
   const near=shift(sign*land),far=shift(sign*(land+width)),edge=shift(sign*(2*land+width));
   const channel=own(far.subtract(near)),protectedSection=own(edge.subtract(section));
   if(channel.isEmpty()||channel.toPolygons().length!==1||protectedSection.isEmpty()||protectedSection.toPolygons().length!==1)
     throw Error('Seam gasket needs two uninterrupted cavity-side contours.');
   const groove=one(solid(channel,depth),'Seam gasket groove');
   const bb=groove.boundingBox();
   if(Math.abs(bb.min[2])>1e-5||Math.abs(bb.max[2]-h)>1e-5)
     throw Error('Seam gasket channel does not reach both base and rim.');
   const leftLand=one(solid(protectedSection,depth+land),'Seam gasket backing');
   const rightLand=own(leftLand.mirror([1,0,0]));
   if(own(leftLand.subtract(left)).volume()>tol||own(rightLand.subtract(right)).volume()>tol||hit(leftLand,domain)>tol||hit(rightLand,domain)>tol)
     throw Error('Seam gasket needs more wall material and an uninterrupted mating surface.');
   if(bores.some(({bore})=>hit(leftLand,bore)>tol||hit(rightLand,bore)>tol))
     throw Error('Seam gasket conflicts with a mounting bore.');
   if(Math.abs(hit(groove,next)-groove.volume())>tol||hit(groove,domain)>tol)
     throw Error('Seam gasket groove is not fully contained in the left wall.');
   const mouth=own(groove.slice(0)),area=mouth.area(),contact=own(mouth.intersect(baseMouth)).area();
   if(!(area>.01)||contact<Math.max(.05,area*.5))
     throw Error('Seam gasket does not sufficiently overlap the base gasket mouth. Adjust wall or groove dimensions.');
   next=one(own(next.subtract(groove)),'Grooved Morph seam wall');
   if(hit(next,groove)>tol)throw Error('Seam gasket subtraction failed.');
   grooves.push(groove);junctions.push({side:sign<0?'negative-Y':'positive-Y',mouthAreaMm2:area,baseOverlapMm2:contact,overlapPercent:100*contact/area});
 }
 const removed=grooves.reduce((sum,g)=>sum+g.volume(),0);
 if(Math.abs(left.volume()-next.volume()-removed)>tol||hit(grooves[0],grooves[1])>tol)
   throw Error('Seam gasket subtraction lost or overlapped material.');
 return {left:next,grooves,metadata:{count:2,widthMm:width,depthMm:depth,nominalHorizontalLandMm:land,grooveVolumeMl:removed/1000,junctions,externalSealRequired:true,physicalSealVerified:false}};
}
