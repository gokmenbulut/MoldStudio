import {bounds,inspect,toSolid,expandMesh} from './geometry.js';
import {printConnectors} from './print-connectors.js';
// Fixed assembly-axis bounding box planning; no slicer packing or rotation.
export function bedLimits(s){
 const bed=[s.printBedX,s.printBedY,s.printBedZ],margin=s.printBedMargin;
 if(bed.some(v=>!Number.isFinite(v)||v<20||v>1500)||!Number.isFinite(margin)||margin<0||margin>10||bed.some(v=>v-2*margin<10))throw Error('Invalid print bed dimensions or safety margin.');
 return bed.map(v=>v-2*margin);
}
export function splitAxis(size,limit){
 const ratios=size.map((v,i)=>v/limit[i]);
 const axis=ratios.indexOf(Math.max(...ratios));
 return ratios[axis]>1+1e-8?axis:-1;
}
export function printBedPlan(w,result,s){
 const limit=bedLimits(s),owned=[],own=x=>(owned.push(x),x),parts=[],sources=[],cuts=[],joints=[];
 const tol=.002,maxParts=64;
 const fit=p=>splitAxis(bounds(p).size,limit)<0;
 const splitAllowed=p=>s.mode==='box'&&p.name==='mold-box'||s.mode==='morph'&&['morph-shell-left','morph-shell-right','morph-base'].includes(p.name)&&!s.morphClips&&!s.morphBaseBolts&&!s.morphBaseGasket&&!s.morphSeamGasket&&s.siliconeCount===1;
 let work=0;
 try{
   for(const p of result.parts.filter(p=>p.role!=='reference')){
     if(parts.length>=maxParts)throw Error('Print plan exceeds 64 pieces.');
     const before=bounds(p.positions);
     if(fit(p.positions)){
       parts.push({...p,positions:p.positions.slice(),printParent:p.name});
       sources.push({name:p.name,originalSizeMm:before.size,pieces:[p.name],split:false});continue;
     }
     if(!splitAllowed(p))throw Error(p.name+' exceeds the bed. Automatic cutting is restricted to boxes and plain single-pour Morph shells/bases without clips, bolts or gasket grooves.');
     if((work+=p.positions.length/9)>400000)throw Error('Print splitting input exceeds 400,000 triangles.');
     const source=own(toSolid(w,p.positions)),leaves=[];
     const walk=(solid,id,depth)=>{
       if(depth>12||parts.length+leaves.length>=maxParts||cuts.length>=maxParts-1)throw Error('Print plan exceeds split complexity limit.');
       const bb=solid.boundingBox(),size=bb.max.map((v,k)=>v-bb.min[k]),axis=splitAxis(size,limit);
       if(axis<0){leaves.push({solid,id});return;}
       const normal=[0,0,0];normal[axis]=1;
       const coordinate=(bb.min[axis]+bb.max[axis])/2;
       const [positive,negative]=solid.splitByPlane(normal,coordinate).map(own);
       for(const half of [negative,positive]){
         if(half.isEmpty()||half.volume()<.01||half.decompose().map(own).length!==1)
           throw Error(p.name+' split creates a disconnected or tiny piece. Use a larger bed or different model orientation.');
       }
       if(Math.abs(solid.volume()-negative.volume()-positive.volume())>Math.max(tol,solid.volume()*1e-7))throw Error('Print split lost material.');
       cuts.push({parent:p.name,node:id,axis:'XYZ'[axis],coordinateMm:coordinate,negative:id+'a',positive:id+'b',joint:'flat butt joint; external fixture and seal required'});
       walk(negative,id+'a',depth+1);walk(positive,id+'b',depth+1);
     };
     walk(source,p.name,0);
     const verified=[],names=[];
     let joint=null,expected=source;
     if(s.printConnectors){
       if(leaves.length!==2)throw Error('Alignment dowels currently require exactly one split per oversized source. Use a larger bed or disable connectors.');
       const cut=cuts.at(-1),axis='XYZ'.indexOf(cut.axis);
       joint=printConnectors({M:w.Manifold,s,negative:leaves[0].solid,positive:leaves[1].solid,axis,coordinate:cut.coordinateMm,own});
       leaves[0].solid=joint.negative;leaves[1].solid=joint.positive;
       const socketUnion=own(w.Manifold.union(joint.sockets)),pinUnion=own(w.Manifold.union(joint.pins));
       expected=own(own(source.subtract(socketUnion)).add(pinUnion));
       if(own(expected.subtract(source)).volume()>tol)throw Error('Alignment dowels extend outside original tooling.');
       cut.joint='two loose alignment dowels; external clamping and sealing required';
     }
     for(const {solid,id} of leaves){
       const positions=expandMesh(solid.getMesh());
       if(!inspect(positions).closed||!fit(positions))throw Error('Print piece fails closed STL or bed dimension check.');
       const exact=own(toSolid(w,positions));
       if(exact.decompose().map(own).length!==1)throw Error('Print piece is not a single solid.');
       verified.push(exact);names.push(id);
       parts.push({...p,name:id,positions,volumeMl:exact.volume()/1000,printParent:p.name});
     }
     if(joint){
       for(const [i,pin] of joint.pins.entries()){
         if(parts.length>=maxParts)throw Error('Print plan exceeds 64 pieces including dowels.');
         const positions=expandMesh(pin.getMesh()),name=p.name+'-dowel-'+(i+1);
         if(!inspect(positions).closed||!fit(positions))throw Error('Alignment dowel failed STL or bed fit checks.');
         const exact=own(toSolid(w,positions));verified.push(exact);names.push(name);
         parts.push({name,positions,role:'tool',purpose:'print-alignment-dowel',printParent:p.name,volumeMl:exact.volume()/1000});
       }
       joints.push({parent:p.name,negative:leaves[0].id,positive:leaves[1].id,pins:joint.metadata.map((m,i)=>({...m,name:p.name+'-dowel-'+(i+1)})),searchAttempts:joint.attempts,intentionalClearanceVolumeMm3:source.volume()-expected.volume()});
     }
     for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)
       if(own(verified[i].intersect(verified[j])).volume()>tol)throw Error('Print pieces overlap after STL conversion.');
     const reconstructed=own(w.Manifold.union(verified)),error=own(expected.subtract(reconstructed)).volume()+own(reconstructed.subtract(expected)).volume();
     if(error>Math.max(tol,source.volume()*1e-6))throw Error('Print pieces do not reconstruct the intended tooling within tolerance.');
     sources.push({name:p.name,originalSizeMm:before.size,pieces:names,split:true,symmetricDifferenceMm3:error,comparison:joint?'original minus sockets plus loose dowels':'original solid'});
   }
   if(!parts.length)throw Error('No printable tooling available.');
   return {parts,report:{status:'ready',bedMm:[s.printBedX,s.printBedY,s.printBedZ],marginMm:s.printBedMargin,usableMm:limit,pieceCount:parts.length,cutCount:cuts.length,sources,cuts,orientation:'original assembly axes; place on bed in slicer',automaticConnectors:joints.length>0,connectorRequested:!!s.printConnectors,joints,physicalFitVerified:false}};
 }finally{for(const x of owned.reverse())x.delete();}
}
