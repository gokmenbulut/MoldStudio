import {area} from './geometry.js';

// Four symmetric support posts on the vessel base. Contact is restricted to
// actual downward-facing flat triangles at the minimum master Z. The posts
// displace silicone; they do not supply anti-lift force.
export function vesselSupports({w,s,master,m,base,domain,b,own}){
 const C=w.CrossSection,M=w.Manifold,r=s.supportRadius,guard=r+.5,z=b.lo[2],tol=.001;
 if(z<2||Math.abs(z-s.bottom)>1e-4)throw Error('Master supports require a raised flat bottom.');
 const polys=[];
 for(let i=0;i<master.length;i+=9){
   if(master[i+2]!==z||master[i+5]!==z||master[i+8]!==z)continue;
   const p=[[master[i],master[i+1]],[master[i+3],master[i+4]],[master[i+6],master[i+7]]];
   if(area(p)<0)polys.push(p.reverse());
 }
 if(!polys.length)throw Error('Master supports require a flat underside.');
 const contact=own(new C(polys)),safe=own(contact.offset(-guard,'Miter'));
 if(safe.isEmpty())throw Error('Master underside has insufficient area for support posts.');
 const disk=(x,y,r)=>own(new C([Array.from({length:48},(_,i)=>{const a=i*2*Math.PI/48;return [x+r*Math.cos(a),y+r*Math.sin(a)];})]));
 const cylinder=(x,y,lo,hi,r)=>own(own(M.cylinder(hi-lo,r,r,48)).translate([x,y,lo]));
 const hit=(a,b)=>own(a.intersect(b)).volume();
 let chosen=null;
 // Deterministic bounded search for a symmetric rectangle around XY origin.
 for(const fx of [.36,.30,.24,.18,.12]){for(const fy of [.36,.30,.24,.18,.12]){
   const x=b.size[0]*fx,y=b.size[1]*fy;
   if(x<guard+.5||y<guard+.5)continue;
   const points=[[-x,-y],[-x,y],[x,-y],[x,y]];
   if(points.every(([x,y])=>own(disk(x,y,guard).subtract(contact)).area()<=1e-5)){chosen=points;break;}
 }if(chosen)break;}
 if(!chosen)throw Error('Cannot place four symmetric posts on the flat underside. Reduce support radius or disable supports.');
 const posts=[],metadata=[];
 for(const [x,y] of chosen){
   const post=cylinder(x,y,-Math.min(.5,s.floor/2),z,r);
   if(hit(post,base)<.01||hit(post,m)>tol)throw Error('Support post does not seat safely on base or overlaps master.');
   const guardSolid=cylinder(x,y,0,z,guard);
   if(own(guardSolid.subtract(domain)).volume()>tol)throw Error('Support post too close to silicone cavity boundary.');
   posts.push(post);metadata.push({x,y,diameterMm:2*r,heightMm:z});
 }
 const joined=own(M.union([base,...posts])),displacement=own(joined.intersect(domain));
 if(joined.isEmpty()||joined.decompose().map(own).length!==1)throw Error('Supported base must remain one connected solid.');
 if(Math.abs(displacement.volume()-posts.reduce((n,p)=>n+hit(p,domain),0))>tol)throw Error('Unexpected base displacement.');
 return {base:joined,displacement,metadata:{posts:metadata,count:4,flatContactMm2:contact.area(),supportHeightMm:z,displacementMl:displacement.volume()/1000,antiLiftVerified:false,physicalFitVerified:false}};
}
