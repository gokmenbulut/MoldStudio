import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {inspect,settings,transform,toSolid,generateBox,negative,expandMesh} from './geometry.js';
import {morphBox} from './morph.js';
import {vesselTooling} from './vessel.js';
import {profileBox} from './profile.js';
import {adaptedBox,adaptedSample} from './adapted.js';
import {supportedCore} from './supported-core.js';
import {defectEdges} from './diagnostics.js';
import {stitchTJunctions} from './stitch.js';
import {patchSmallHoles} from './holes.js';
import {repairMesh} from './repair.js';
let kernel;
async function getKernel(){if(!kernel)kernel=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();return w;});return kernel;}
self.onmessage=async({data})=>{
  const {id,action,raw,input}=data;
  try{
    let result;
    if(action==='sampleAdapted'){result={positions:adaptedSample(await getKernel())};}
    else if(action==='sampleJar'){
      const w=await getKernel(),owned=[],own=x=>(owned.push(x),x);
      try{const outer=own(w.Manifold.cube([60,60,70],true)),hole=own(own(w.Manifold.cylinder(70,23,23,96)).translate([0,0,-29]));const jar=own(outer.subtract(hole));result={positions:expandMesh(jar.getMesh())};}
      finally{for(const x of owned.reverse())x.delete();}
    }
    else if(action==='defects'){result=defectEdges(raw);}
    else if(action==='inspect'){result={report:inspect(raw)};}
    else if(action==='repair'){result=repairMesh(raw,input.tolerance);if(input.seamTolerance>0){const stitch=stitchTJunctions(result.positions,input.seamTolerance);result.positions=stitch.positions;result.report.seams=stitch.report;result.report.after=stitch.report.after;result.report.warning=stitch.report.warning;}if(input.maxHoleDiameter>0){const patch=patchSmallHoles(result.positions,input.maxHoleDiameter,!!input.concaveHoles);result.positions=patch.positions;result.report.holes=patch.report;result.report.after=patch.report.after;result.report.warning=patch.report.warning;}if(result.report.after.closed){let solid;try{solid=toSolid(await getKernel(),result.positions);result.report.kernelValidated=true;}catch(e){result.report.kernelValidated=false;result.report.kernelError=String(e?.message||e);}finally{solid?.delete();}}else result.report.kernelValidated=false;}
    else{
      const s=settings(input);
      if(s.mode==='box'){
        let volume=null;
        if(!s.envelope){
          const p=transform(raw,s),q=inspect(p);
          if(!q.closed)throw Error('STL is not a closed solid. Enable envelope-only to create a box without a volume estimate.');
          const solid=toSolid(await getKernel(),p);
          try{volume=solid.volume()/1000;}finally{solid.delete();}
        }
        result=generateBox(raw,s,volume);
      }else if(s.mode==='core')result=supportedCore(await getKernel(),raw,s);
      else if(s.mode==='adapted')result=adaptedBox(await getKernel(),raw,s);
      else if(s.mode==='profile')result=profileBox(await getKernel(),raw,s);
      else if(s.mode==='vessel')result=vesselTooling(await getKernel(),raw,s);
      else if(s.mode==='morph')result=morphBox(await getKernel(),raw,s);
      else result=negative(await getKernel(),raw,s);
    }
    const transfer=result.parts?[result.master.buffer,...result.parts.map(p=>p.positions.buffer)]:result.positions?[result.positions.buffer]:result.lines?Object.values(result.lines).map(p=>p.buffer):[];
    self.postMessage({id,ok:true,result},transfer);
  }catch(e){self.postMessage({id,ok:false,error:String(e?.message||e)});}
};
