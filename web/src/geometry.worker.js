import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import {inspect,settings,transform,toSolid,generateBox,negative,expandMesh,bounds,shrinkagePlan,checkShrinkageWorkflow} from './geometry.js';
import {skinMold} from './skin-mold.js';
import {ceramicMold} from './ceramic.js';
import {motherMold} from './mother-mold.js';
import {morphBox} from './morph.js';
import {vesselTooling} from './vessel.js';
import {trayBox} from './tray.js';
import {profileBox} from './profile.js';
import {adaptedBox,adaptedSample} from './adapted.js';
import {supportedCore} from './supported-core.js';
import {defectEdges} from './diagnostics.js';
import {multiCavity} from './multi-cavity.js';
import {brandMaster} from './branding.js';
import {svgSolid} from './svg-solid.js';
import {editBase} from './base-edit.js';
import {printBedPlan} from './print-bed.js';
import {fitAnalysis} from './fit-analysis.js';
import {thicknessScreen} from './thickness.js';
import {releaseAnalysis} from './release-analysis.js';
import {optimizeSolid} from './optimize-solid.js';
import {voxelRemesh} from './voxel-remesh.js';
import {repairCandidate,suggestRepair} from './repair-assistant.js';
let kernel;
async function getKernel(){if(!kernel)kernel=Module({locateFile:()=>wasmUrl}).then(w=>{w.setup();return w;});return kernel;}
self.onmessage=async({data})=>{
  const {id,action,raw,input}=data;
  try{
    let result;
    if(action==='brandMaster'){result=brandMaster(await getKernel(),raw,input);}
    else if(action==='svgSolid'){result=svgSolid(await getKernel(),input.shapes,input);}
    else if(action==='sampleAdapted'){result={positions:adaptedSample(await getKernel())};}
    else if(action==='sampleJar'){
      const w=await getKernel(),owned=[],own=x=>(owned.push(x),x);
      try{const outer=own(w.Manifold.cube([60,60,70],true)),hole=own(own(w.Manifold.cylinder(70,23,23,96)).translate([0,0,-29]));const jar=own(outer.subtract(hole));result={positions:expandMesh(jar.getMesh())};}
      finally{for(const x of owned.reverse())x.delete();}
    }
    else if(action==='defects'){result=defectEdges(raw);}
    else if(action==='fitAnalysis'){result=fitAnalysis(await getKernel(),raw,input.second,input);}
    else if(action==='thicknessScreen'){if(raw.length/9>200000||!inspect(raw).closed)throw Error('Thickness screening requires a consistently oriented closed mesh of at most 200,000 triangles.');const solid=toSolid(await getKernel(),raw);try{result=thicknessScreen(raw,input);}finally{solid.delete();}}
    else if(action==='releaseAnalysis'){if(raw.length/9>200000)throw Error('Release analysis requires at most 200,000 triangles; optimize a copy.');if(!inspect(raw).closed)throw Error('Release screening requires a consistently oriented closed master.');result=releaseAnalysis(raw,input);}
    else if(action==='inspect'){result={report:inspect(raw)};}
    else if(action==='repair'){result=repairCandidate(raw,input,await getKernel());}
    else if(action==='optimizeSolid'){result=optimizeSolid(await getKernel(),raw,input);}
    else if(action==='voxelRemesh'){result=voxelRemesh(await getKernel(),raw,input);}
    else if(action==='suggestRepair'){result=suggestRepair(raw,input.current,input.factor,await getKernel());}
    else{
      const s=settings(input);checkShrinkageWorkflow(s);
      if(s.mode==='box'&&s.multiEnabled)result=multiCavity(await getKernel(),raw,s);
      else if(s.mode==='box'){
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
      else if(s.mode==='tray')result=trayBox(await getKernel(),raw,s);
      else if(s.mode==='profile')result=profileBox(await getKernel(),raw,s);
      else if(s.mode==='vessel')result=vesselTooling(await getKernel(),raw,s);
      else if(s.mode==='skin')result=skinMold(await getKernel(),raw,s);
      else if(s.mode==='ceramic')result=ceramicMold(await getKernel(),raw,s);
      else if(s.mode==='mother')result=motherMold(await getKernel(),raw,s);
      else if(s.mode==='morph')result=morphBox(await getKernel(),raw,s);
      else result=negative(await getKernel(),raw,s);
      if(s.baseTabEnabled&&['profile','adapted','vessel','morph'].includes(s.mode))result=editBase(await getKernel(),result,s);
      const shrink=shrinkagePlan(s);
      if(shrink.active){
        const compensatedMm=result.report.multiCavity?.singleMasterMm||bounds(result.master).size;
        result.report.shrinkage={...shrink,compensatedMm,targetMm:compensatedMm.map(v=>v/shrink.factor),modelOnly:true,physicalVerified:false};
        result.report.warning+=' Uniform linear shrinkage estimate only; use the compensated master/model, keep tooling settings in physical millimetres, and validate actual material shrinkage.';
      }
      if(s.printBedEnabled){try{const plan=printBedPlan(await getKernel(),result,s);result.printBedParts=plan.parts;result.report.printBed=plan.report;}catch(e){result.report.printBed={status:'unavailable',reason:String(e?.message||e)};}}
    }
    const transfer=result.parts?[result.master.buffer,...result.parts.map(p=>p.positions.buffer),...(result.printBedParts||[]).map(p=>p.positions.buffer)]:result.positions?[result.positions.buffer]:result.lines?Object.values(result.lines).map(p=>p.buffer):[];
    self.postMessage({id,ok:true,result},transfer);
  }catch(e){self.postMessage({id,ok:false,error:String(e?.message||e)});}
};
