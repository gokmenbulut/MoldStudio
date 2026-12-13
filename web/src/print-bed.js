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
 const splitAllowed=p=>s.mode==='box'&&p.name==='mold-box'||s.mode==='morph'&&['morph-shell-left','morph-shell-right','morph-base'].includes(p.name)&&!s.morphClips&&!s.morphBaseBolts&&!s.morphBaseAlignment&&!s.morphBaseLock&&!s.morphBaseGasket&&!s.morphSeamGasket&&s.siliconeCount===1;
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
     const source=own(toSolid(w,p.positions)),leaves=[],sourceCuts=[];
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
       const cut={parent:p.name,node:id,axis:'XYZ'[axis],coordinateMm:coordinate,negative:id+'a',positive:id+'b',joint:'flat butt joint; external fixture and seal required'};
       cuts.push(cut);sourceCuts.push(cut);
       walk(negative,id+'a',depth+1);walk(positive,id+'b',depth+1);
     };
     walk(source,p.name,0);
     const verified=[],names=[];
     let expected=source;
     const sourceJoints=[],allSockets=[],allPins=[];
     if(s.printConnectors){
       if(parts.length+leaves.length+2*sourceCuts.length>maxParts)throw Error('Print plan exceeds 64 pieces including dowels.');
       // Plan joints on final leaves, never on a parent that is split later.
       // Each internal cut must link one leaf in each subtree: together
       // these links form a connected assembly tree without crossing a
       // later cut. Sockets are cut into the current leaf geometry, so
       // the guard also protects sockets from earlier joint placements.
       for(const cut of sourceCuts.slice().reverse()){
         const axis='XYZ'.indexOf(cut.axis),coordinate=cut.coordinateMm,eps=1e-5;
         const neg=leaves.filter(l=>l.id.startsWith(cut.negative)&&Math.abs(l.solid.boundingBox().max[axis]-coordinate)<=eps);
         const pos=leaves.filter(l=>l.id.startsWith(cut.positive)&&Math.abs(l.solid.boundingBox().min[axis]-coordinate)<=eps);
         const candidates=[];
         const minSpan=2*(s.printPinRadius+s.printPinClearance+.5);
         for(const a of neg)for(const b of pos){
           const aa=a.solid.boundingBox(),bb=b.solid.boundingBox();
           const spans=[0,1,2].filter(k=>k!==axis).map(k=>Math.min(aa.max[k],bb.max[k])-Math.max(aa.min[k],bb.min[k]));
           if(spans.every(v=>v>=minSpan))candidates.push({a,b,area:spans[0]*spans[1]});
         }
         candidates.sort((a,b)=>b.area-a.area||a.a.id.localeCompare(b.a.id)||a.b.id.localeCompare(b.b.id));
         let selected=null,attempts=0;
         for(const {a,b} of candidates.slice(0,16)){
           attempts++;
           const scratch=[],local=x=>(scratch.push(x),x);
           try{
             const joint=printConnectors({M:w.Manifold,s,negative:a.solid,positive:b.solid,axis,coordinate,own:local});
             const before=a.solid.volume()+b.solid.volume();
             const after=joint.negative.volume()+joint.positive.volume()+joint.pins.reduce((n,x)=>n+x.volume(),0);
             // Existing pins must remain outside newly cut material and
             // separate from the new loose hardware.
             for(const pin of joint.pins)for(const old of allPins)if(local(pin.intersect(old)).volume()>tol)throw Error('Alignment dowels conflict with existing joints.');
             selected={a,b,joint,clearance:before-after};
             owned.push(...scratch);break;
           }catch(e){
             for(const x of scratch.reverse())x.delete();
             if(!/alignment dowels|blind alignment|split-face material/i.test(String(e.message)))throw e;
           }
         }
         if(!selected)throw Error('Could not place two guarded blind alignment dowels for cut '+cut.node+'. Increase material thickness, change bed size, reduce pin size or disable connectors.');
         const {a,b,joint,clearance}=selected;
         a.solid=joint.negative;b.solid=joint.positive;
         allSockets.push(...joint.sockets);allPins.push(...joint.pins);
         const prefix=sourceCuts.length===1?p.name:cut.node;
         const pins=joint.metadata.map((m,i)=>({...m,name:prefix+'-dowel-'+(i+1)}));
         sourceJoints.push({parent:p.name,cutNode:cut.node,negative:a.id,positive:b.id,pins,pinSolids:joint.pins,searchAttempts:joint.attempts,pairAttempts:attempts,intentionalClearanceVolumeMm3:clearance});
         cut.joint='two loose alignment dowels; external clamping and sealing required';
         cut.connectorLeaves=[a.id,b.id];
       }
       const socketUnion=own(w.Manifold.union(allSockets)),pinUnion=own(w.Manifold.union(allPins));
       expected=own(own(source.subtract(socketUnion)).add(pinUnion));
       if(own(expected.subtract(source)).volume()>tol)throw Error('Alignment dowels extend outside original tooling.');
       if(Math.abs(sourceJoints.reduce((n,j)=>n+j.intentionalClearanceVolumeMm3,0)-(source.volume()-expected.volume()))>Math.max(tol,source.volume()*1e-6))throw Error('Alignment dowel clearance accounting is inconsistent.');
       // Explicitly check connectivity of the final joint graph.
       const reached=new Set([leaves[0].id]);
       for(let i=0;i<leaves.length;i++)for(const j of sourceJoints){
         if(reached.has(j.negative))reached.add(j.positive);
         if(reached.has(j.positive))reached.add(j.negative);
       }
       if(reached.size!==leaves.length||sourceJoints.length!==leaves.length-1)throw Error('Alignment dowel assembly graph is disconnected.');
     }
     if(parts.length+leaves.length+allPins.length>maxParts)throw Error('Print plan exceeds 64 pieces.');
     for(const {solid,id} of leaves){
       const positions=expandMesh(solid.getMesh());
       if(!inspect(positions).closed||!fit(positions))throw Error('Print piece fails closed STL or bed dimension check.');
       const exact=own(toSolid(w,positions));
       if(exact.decompose().map(own).length!==1)throw Error('Print piece is not a single solid.');
       verified.push(exact);names.push(id);
       parts.push({...p,name:id,positions,volumeMl:exact.volume()/1000,printParent:p.name});
     }
     for(const {pinSolids,...joint} of sourceJoints){
       for(const [i,pin] of pinSolids.entries()){
         const positions=expandMesh(pin.getMesh()),name=joint.pins[i].name;
         if(!inspect(positions).closed||!fit(positions))throw Error('Alignment dowel failed STL or bed fit checks.');
         const exact=own(toSolid(w,positions));
         if(exact.decompose().map(own).length!==1)throw Error('Alignment dowel is not a single solid.');
         verified.push(exact);names.push(name);
         parts.push({name,positions,role:'tool',purpose:'print-alignment-dowel',printParent:p.name,volumeMl:exact.volume()/1000});
       }
       joints.push(joint);
     }
     for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)
       if(own(verified[i].intersect(verified[j])).volume()>tol)throw Error('Print pieces overlap after STL conversion.');
     const reconstructed=own(w.Manifold.union(verified)),error=own(expected.subtract(reconstructed)).volume()+own(reconstructed.subtract(expected)).volume();
     if(error>Math.max(tol,source.volume()*1e-6))throw Error('Print pieces do not reconstruct the intended tooling within tolerance.');
     sources.push({name:p.name,originalSizeMm:before.size,pieces:names,split:true,symmetricDifferenceMm3:error,comparison:sourceJoints.length?'original minus sockets plus loose dowels':'original solid',jointCount:sourceJoints.length});
   }
   if(!parts.length)throw Error('No printable tooling available.');
   return {parts,report:{status:'ready',bedMm:[s.printBedX,s.printBedY,s.printBedZ],marginMm:s.printBedMargin,usableMm:limit,pieceCount:parts.length,cutCount:cuts.length,sources,cuts,orientation:'original assembly axes; place on bed in slicer',automaticConnectors:joints.length>0,connectorRequested:!!s.printConnectors,joints,physicalFitVerified:false}};
 }finally{for(const x of owned.reverse())x.delete();}
}
