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
