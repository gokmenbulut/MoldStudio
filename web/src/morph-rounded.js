// Rounded surface of a union of conservative stepped cavity prisms.
// Positive-inside signed field. Outside each prism the Euclidean distance
// is exact; inside the union max of prism fields is not a true global SDF.
// No inference of the source STL's interior and no smoothing of the master.
export function roundedMorph(w,reference,sections,s,h,own,one){
 const M=w.Manifold,edge=s.morphGrid;
 if(typeof M.levelSet!=='function')throw Error('Level-set geometry is not available.');
 if(edge>s.wall*.5)throw Error('Rounded Morph requires detail grid <= half the printed wall thickness.');
 const pad=1.5*edge,outerPad=pad+s.wall,limit=outerPad+3*edge;
 const b=reference.boundingBox(),dz=h/sections.length;
 const prisms=sections.map((cs,i)=>{
   const polygons=cs.toPolygons();
   const edges=polygons.flatMap(poly=>poly.map((a,j)=>{
     const c=poly[(j+1)%poly.length],dx=c[0]-a[0],dy=c[1]-a[1];
     return [a[0],a[1],dx,dy,dx*dx+dy*dy];
   }));
   return {edges,lo:i*dz,hi:(i+1)*dz};
 });
 const border=outerPad+3*edge,bb={min:[b.min[0]-border-.317*edge,b.min[1]-border-.193*edge,-border-.271*edge],max:[b.max[0]+border,b.max[1]+border,h+border]};
 const cells=bb.max.reduce((a,x,i)=>a*Math.ceil((x-bb.min[i])/edge+2),1);
 if(cells>1200000)throw Error('Rounded Morph grid budget exceeded. Increase grid size within the wall limit, or use Detailed mode.');
 let work=0,exceeded=false;
 const field=([x,y,z])=>{
   if(exceeded)return -limit;
   let best=-limit;
   for(const p of prisms){
     const vz=Math.max(p.lo-z,z-p.hi);
     if(vz>limit||-vz<best&&vz>0)continue;
     work+=p.edges.length;
     if(work>180000000){exceeded=true;return -limit;}
     let inside=false,d2=Infinity;
     for(const [ax,ay,dx,dy,len] of p.edges){
       const ux=x-ax,uy=y-ay,t=len?Math.max(0,Math.min(1,(ux*dx+uy*dy)/len)):0;
       d2=Math.min(d2,(ux-t*dx)**2+(uy-t*dy)**2);
       if((ay>y)!==(ay+dy>y)&&x<ax+(y-ay)*dx/dy)inside=!inside;
     }
     const vxy=Math.sqrt(d2)*(inside?-1:1);
     const sd=-(Math.hypot(Math.max(vxy,0),Math.max(vz,0))+Math.min(Math.max(vxy,vz),0));
     best=Math.max(best,sd);
   }
   return best;
 };
 const cut=own(own(M.cube([bb.max[0]-bb.min[0],bb.max[1]-bb.min[1],h])).translate([bb.min[0],bb.min[1],0]));
 const build=(radius,label)=>{
   const solid=own(M.levelSet(p=>field(p)+radius,bb,edge));
   if(exceeded)throw Error('Rounded Morph distance evaluation budget exceeded. Use a larger grid or Detailed mode.');
   if(solid.isEmpty())throw Error(label+' level-set reconstruction is empty.');
   return one(own(solid.intersect(cut)),label);
 };
 const domain=build(pad,'Rounded cavity'),outside=build(outerPad,'Rounded envelope');
 const missing=own(reference.subtract(domain)).volume(),tol=.002;
 if(missing>tol)throw Error('Rounded cavity failed containment of the conservative reference. Choose a finer grid or Detailed mode.');
 if(own(domain.subtract(outside)).volume()>tol)throw Error('Rounded wall containment failed.');
 const baseSection=own(outside.slice(0));
 if(baseSection.isEmpty())throw Error('Rounded envelope has no planar base.');
 return {domain,outside,baseSection,grid:edge,paddingMm:pad,fieldWork:work,referenceMl:reference.volume()/1000,missingMm3:missing};
}
