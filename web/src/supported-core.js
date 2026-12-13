import {checkShrinkageWorkflow} from './geometry.js';
import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';

// Experimental direct negative for an upright vessel with exactly one accessible
// interior cavity. Geometry is checked; printability and demolding are not guaranteed.
export function supportedCore(wasm,raw,input){
  const s=settings(input);checkShrinkageWorkflow(s);
  if(s.mode!=='core'||s.shape!=='rect'||s.envelope)throw Error('Supported core requires rectangular stock and a closed master.');
  const master=transform(raw,s),q=inspect(master);
  if(!q.closed)throw Error('Supported core needs a closed, consistently oriented STL.');
  if(s.top<1)throw Error('Bridge gap must be at least 1 mm to leave a pouring opening.');
  const owned=[],own=o=>(owned.push(o),o);
  try{
    const M=wasm.Manifold,m=own(toSolid(wasm,master)),b=bounds(master),h=b.hi[2];
    const lo=[b.lo[0]-s.clearance,b.lo[1]-s.clearance,-s.floor],hi=[b.hi[0]+s.clearance,b.hi[1]+s.clearance,h];
    const block=(a,z)=>own(own(M.cube(z.map((x,i)=>x-a[i]))).translate(a));
    const cyl=(x,y,z0,z1,r)=>own(own(M.cylinder(z1-z0,r,r,64)).translate([x,y,z0]));
    const hit=(a,b)=>own(a.intersect(b)).volume();
    const fits=(small,large)=>Math.abs(hit(small,large)-small.volume())<=Math.max(1e-4,small.volume()*1e-5);
    const stock=block(lo,hi),negative=own(stock.subtract(m)),parts=negative.decompose().map(own);
    const eps=Math.max(1e-4,s.clearance*1e-5);
    const outer=parts.filter(p=>{const box=p.boundingBox();return [0,1].every(k=>Math.abs(box.min[k]-lo[k])<eps&&Math.abs(box.max[k]-hi[k])<eps);});
    if(outer.length!==1||parts.length!==2)throw Error('Supported core requires exactly one interior cavity separated from the exterior at the top. Orient an upright, single open-mouth vessel.');
    let exterior=outer[0],core=parts.find(p=>p!==exterior),cb=core.boundingBox();
    if(Math.abs(cb.max[2]-h)>eps||h-cb.min[2]<1)throw Error('Interior component does not open at the vessel top.');
    const cx=(cb.min[0]+cb.max[0])/2,cy=(cb.min[1]+cb.max[1])/2;
    const radius=s.pinRadius,fit=s.pinFit,foot=2*(radius+fit+1),width=Math.max(8,foot);
    if(s.clearance<foot+1)throw Error('Increase side margin or reduce registration pin radius/clearance.');
    if(cy-width/2<=lo[1]||cy+width/2>=hi[1])throw Error('Core bridge is too close to the stock edge.');
    const embed=Math.min(1,(h-cb.min[2])/2),stemProbe=cyl(cx,cy,h-embed,h,radius);
    if(!fits(stemProbe,core))throw Error('Core mouth cannot contain the centered stem. Reduce pin radius or correct orientation.');
    const bridgeZ=h+s.top,bridgeTop=bridgeZ+s.wall;
    let supported=own(core.add(cyl(cx,cy,h-embed,bridgeTop,radius)));
    supported=own(supported.add(block([lo[0]+.5,cy-width/2,bridgeZ],[hi[0]-.5,cy+width/2,bridgeTop])));
    const pinXs=[b.lo[0]-s.clearance/2,b.hi[0]+s.clearance/2];
    if(s.pinHeight+fit>=h+s.floor)throw Error('Registration socket would pass through mold base.');
    for(const x of pinXs){
      // A seated foot and its socket must lie entirely on the exterior stock.
      const seat=block([x-foot/2,cy-width/2,h-.25],[x+foot/2,cy+width/2,h]);
      if(!fits(seat,exterior))throw Error('Bridge foot has insufficient support on exterior mold.');
      const socketProbe=cyl(x,cy,h-s.pinHeight-fit,h,radius+fit);
      if(!fits(socketProbe,exterior))throw Error('Registration socket would intersect the casting cavity or exterior wall.');
      exterior=own(exterior.subtract(cyl(x,cy,h-s.pinHeight-fit,h+1,radius+fit)));
      supported=own(supported.add(block([x-foot/2,cy-width/2,h],[x+foot/2,cy+width/2,bridgeTop])));
      supported=own(supported.add(cyl(x,cy,h-s.pinHeight,h+Math.min(.5,s.top),radius)));
    }
    const limit=Math.max(1e-4,m.volume()*1e-8);
    if(hit(supported,m)>limit||hit(exterior,m)>limit||hit(supported,exterior)>limit)
      throw Error('Assembled support overlaps the master or outer mold.');
    const extract=(name,solid)=>{
      const components=solid.decompose().map(own);
      const positions=expandMesh(solid.getMesh()),quality=inspect(positions);
      if(components.length!==1||!quality.closed)throw Error(name+' is not one closed printable solid.');
      return {name,positions,volumeMl:quality.volumeMl};
    };
    const output=[extract('supported-outer-negative',exterior),extract('supported-core-bridge',supported)];
    return {master,parts:output,report:{type:'Supported hollow-vessel negative',model:q,dimensions:[hi[0]-lo[0],hi[1]-lo[1],bridgeTop-lo[2]],materialMl:output.reduce((a,p)=>a+p.volumeMl,0),castingMl:m.volume()/1000,siliconeMl:null,siliconeGrams:null,coreSupport:{stemCenter:[cx,cy],stemRadius:radius,bridgeWidth:width,bridgeGap:s.top,bridgeThickness:s.wall,pinRadius:radius,pinHeight:s.pinHeight,socketClearance:fit},warning:'Experimental two-piece DIRECT negative with an integral raised core bridge and two registration pins. Side openings remain for pouring. Geometry checks do not prove release, seal, stiffness, print support, material compatibility or safe casting. This is not a two-stage flexible silicone tooling system. Inspect assembled section and test physical fit.'}};
  }finally{for(const p of owned.reverse())p.delete();}
}
