// Original, deterministic CAD-style regression fixtures, in millimetres.
// They are representative synthetic masters, not customer STLs or physical tests.
import {expandMesh} from '../src/geometry.js';
export function productionFixture(w,name){
 const M=w.Manifold,owned=[],own=x=>(owned.push(x),x);
 const box=(size,at)=>own(own(M.cube(size)).translate(at));
 const cylinder=(h,r1,r2,z,segments=48)=>own(own(M.cylinder(h,r1,r2,segments)).translate([0,0,z]));
 let solid;
 try{
   if(name==='candle-jar'){
     // 66 mm diameter, 70 mm high, 5 mm flat bottom and 5 mm radial wall.
     solid=own(cylinder(70,33,33,0,64).subtract(cylinder(66,28,28,5,64)));
   }else if(name==='embossed-lid'){
     // A shallow circular lid with overlapping raised emblem strokes, plus
     // a blind underside recess. No copied trademark or source artwork.
     const disc=cylinder(8,35,35,0,64),recess=cylinder(4,29,29,-1,64);
     const lid=own(disc.subtract(recess));
     const stem=box([2,16,1.4],[-1,-8,7.8]),bar=box([12,2,1.4],[-6,-1,7.8]);
     solid=own(M.union([lid,stem,bar]));
   }else if(name==='asymmetric-tray'){
     // L-shaped solid decorative tray master with a shallow recessed top.
     const a=box([80,30,12],[-40,-15,0]),b=box([30,60,12],[-40,-15,0]);
     const outline=own(a.add(b)),recess=box([64,16,6],[-32,-8,8]);
     solid=own(outline.subtract(recess));
   }else if(name==='tapered-ornament'){
     // Flat foot and a continuous changing-radius silhouette.
     const foot=cylinder(8,22,22,0,48),body=cylinder(42,19,11,7.8,48),cap=cylinder(10,11,5,49.6,48);
     solid=own(M.union([foot,body,cap]));
   }else throw Error('Unknown production regression fixture: '+name);
   const p=expandMesh(solid.getMesh());
   return {name,positions:p,volumeMl:solid.volume()/1000};
 }finally{for(const x of owned.reverse())x.delete();}
}
