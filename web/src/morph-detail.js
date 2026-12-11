import {bounds,area} from './geometry.js';
import {roundedMorph} from './morph-rounded.js';
import {projectedRows} from './projection.js';

// Height-dependent, nonconvex observed-surface envelope. Each slab projects
// EVERY triangle clipped to a Z window. Raster/offset is conservative in XY;
// no solid inference from open STL, no exact Euclidean surface offset.
function clipZ(poly,z,up){
 const out=[];
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],inside=p=>up?p[2]>=z:p[2]<=z;
   if(inside(a))out.push(a);
   if(inside(a)!==inside(b)){const t=(z-a[2])/(b[2]-a[2]);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),z]);}
 }
 return out;
}
export function detailedMorph(w,master,s,own,one){
 const b=bounds(master),h=b.hi[2]+s.top;
 if(!(h>0)||master.length/9>300000)throw Error('Detailed morph requires positive height and at most 300,000 triangles.');
 // A global cell size aligns the grids; never silently decimate the source.
 const step=Math.max(s.morphGrid,Math.max(b.size[0],b.size[1])/160);
 if(step>5)throw Error('Detailed morph grid would exceed 5 mm. Use a smaller physical model or smooth morph.');
 const n=Math.max(2,Math.min(24,Math.ceil(h/s.morphStep))),dz=h/n;
 const C=w.CrossSection,M=w.Manifold,inner=[],outer=[];
 let work=0;
 const filled=cs=>own(new C(cs.toPolygons().filter(p=>area(p)>0)));
 const checked=(cs,label)=>{
   if(cs.isEmpty()||cs.decompose().map(own).length!==1)throw Error(label+' is disconnected. Increase margin or use smooth morph.');
   return cs;
 };
 const slab=(i)=>{
   const lo=Math.min(i*dz-s.clearance,b.hi[2]-Math.min(s.clearance,b.size[2]/2));
   const hi=Math.max((i+1)*dz+s.clearance,b.lo[2]+Math.min(s.clearance,b.size[2]/2));
   const coords=[];
   for(let j=0;j<master.length;j+=9){
     const za=master[j+2],zb=master[j+5],zc=master[j+8];
     if(Math.max(za,zb,zc)<lo||Math.min(za,zb,zc)>hi)continue;
     const t=[Array.from(master.subarray(j,j+3)),Array.from(master.subarray(j+3,j+6)),Array.from(master.subarray(j+6,j+9))];
     const p=clipZ(clipZ(t,lo,true),hi,false);
     if(!p.length)continue;
     if(p.length<3){while(p.length<3)p.push(p.at(-1));}
     for(let k=1;k+1<p.length;k++)coords.push(...p[0],...p[k],...p[k+1]);
     if(coords.length>9000000)throw Error('Detailed morph clipped triangle budget exceeded.');
   }
   if(!coords.length)throw Error('No observed surfaces in a height interval; use smooth morph.');
   const raster=projectedRows(new Float32Array(coords),step);
   work+=raster.triangleRows;
   if(work>18000000)throw Error('Detailed morph work budget exceeded. Increase slice/grid spacing.');
   const observed=own(new C(raster.polygons));
   const padded=checked(filled(own(observed.offset(s.clearance,'Miter'))),'Detailed cavity slab');
   if(own(observed.subtract(padded)).area()>1e-5)throw Error('Detailed slab does not contain its observed projection.');
   return padded;
 };
 for(let i=0;i<n;i++)inner.push(slab(i));
 for(let i=1;i<n;i++){
   if(own(inner[i-1].intersect(inner[i])).area()<.01)throw Error('Adjacent cavity slabs have no usable connection.');
 }
 // Expand the outer slab around neighboring inner sections to provide
 // material at horizontal steps as well as vertical walls. This is a
 // conservative band allowance, not a certified minimum 3D wall thickness.
 const reach=Math.ceil(s.wall/dz)+1;
 for(let i=0;i<n;i++){
   const polys=inner.slice(Math.max(0,i-reach),Math.min(n,i+reach+1)).flatMap(cs=>cs.toPolygons());
   const nearby=own(new C(polys));
   const expanded=checked(filled(own(nearby.offset(s.wall,'Miter'))),'Detailed outer slab');
   if(own(inner[i].subtract(expanded)).area()>1e-5)throw Error('Detailed outer slab containment failed.');
   outer.push(expanded);
 }
 // Tiny explicit overlaps avoid reliance on rounded, exactly coincident
 // floating-point Z faces. Use the same overlaps for cavity and outer.
 // Clip the first and last band to the intended overall height.
 let overlap=0;
 const assemble=(sections,label)=>{
   const bands=sections.map((cs,i)=>{
     const low=Math.max(0,i*dz-overlap),high=Math.min(h,(i+1)*dz+overlap);
     return own(own(cs.extrude(high-low)).translate([0,0,low]));
   });
   return one(own(M.union(bands)),label);
 };
 let domain,outside;
 try{domain=assemble(inner,'Detailed cavity');outside=assemble(outer,'Detailed envelope');}
 catch(e){
   if(!String(e.message).includes('must be one connected solid'))throw e;
   overlap=Math.min(.01,dz*.01);
   domain=assemble(inner,'Detailed cavity');outside=assemble(outer,'Detailed envelope');
 }
 const rounded=s.morphDetail==='rounded'?roundedMorph(w,domain,inner,s,h,own,one):null;
 return {domain,outside,baseSection:outer[0],bands:n,step:dz,grid:step,overlapMm:overlap,work,algorithm:'concave-slabs',...rounded,...(rounded?{algorithm:'rounded-field',projectionGrid:step}: {})};
}
