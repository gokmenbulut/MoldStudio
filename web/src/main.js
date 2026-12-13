import * as THREE from 'three';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {readSvg} from './svg-import.js';
import {parseObj} from './obj-import.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {shrinkagePlan,checkShrinkageWorkflow,defaults,bounds,settings,transform} from './geometry.js';
import {unitFactor} from './repair.js';
import {fileUnitKey,readUnit,saveUnit,requireUnit,sourceUnits} from './source-units.js';
import {purposes,guideStage} from './quick-guide.js';
import {binaryStl} from './stl-binary.js';
import {zipParts,assemblyEntries} from './assembly-zip.js';
import {workflowGuidance} from './workflow.js';
import {partingPlan,projectedRange} from './silicone-parting.js';
import {designHistory} from './design-history.js';
import {planeDragOffset} from './parting-drag.js';
import {pointDistance,isMeasurementClick,measurementAllowed} from './measurement.js';
import {sectionContours} from './section-contours.js';
import {sectionPlane} from './section.js';
import {encodeProject,decodeProject,maxProjectBytes} from './project.js';
import {installLocalization} from './i18n.js';
import './style.css';
const $=id=>document.getElementById(id);
// Both the Vite shell and the generated MVC layout use the same body.
document.body.classList.add('simple-workspace');
const viewport=$('viewport'), status=$('status'), loader=new STLLoader(), exporter=new STLExporter();
let defectOverlay=[],defectRegions=[],pendingRepair=null,pendingVoxel=null,voxelPreview=null;
let currentUnitKey=null,releaseOverlay=null;
const history=designHistory(50);let historyRaw=null,restoringHistory=false;
const unitStorage=()=>{try{return window.localStorage;}catch{return null;}};
const unitConfirmed=()=>sourceUnits.includes($('unit').value);
let original=null,quality=null,originalQuality=null,repairReport=null;
let raw=null,sourceName='',generated=null,request=0,worker=null,master=null,molds=[],busy=false;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xeaf0f3);
const camera=new THREE.PerspectiveCamera(42,1,.1,100000);camera.up.set(0,0,1);
camera.position.set(140,-170,130);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}catch(e){status.textContent='WebGL 2 is unavailable. Enable browser hardware acceleration or use a supported browser.';status.classList.add('error');throw e;}
renderer.localClippingEnabled=true;
const clipPlane=new THREE.Plane();
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.13;
scene.add(new THREE.HemisphereLight(0xffffff,0x8294a0,2.4));
for(const [x,y,z,i] of [[100,-150,180,2.6],[-120,70,100,1.3]]){const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(x,y,z);scene.add(l);}
const grid=new THREE.GridHelper(500,50,0x9bafb9,0xc3d0d6);grid.rotation.x=Math.PI/2;grid.position.z=-.1;scene.add(grid);
const axes=new THREE.AxesHelper(30);scene.add(axes);
let needsRender=true;
const invalidate=()=>{needsRender=true;};
controls.addEventListener('change',invalidate);
const mover=new TransformControls(camera,renderer.domElement),pivot=new THREE.Object3D();
mover.setMode('translate');mover.setSpace('world');mover.setSize(.75);mover.setTranslationSnap(.5);
scene.add(pivot,mover.getHelper());
const partingOverlay=new THREE.Group();scene.add(partingOverlay);
let partingContext=null,partingDrag=null,partingGizmo=false;
const offsets=new WeakMap();let moveObject=null;
const moveFields=['moveX','moveY','moveZ'];
let measuring=false,measureDown=null,measurePoints=[],measureOverlay=null;
let sectionContourOverlay=null,thicknessOverlay=null,thicknessRevision=0,fitRevision=0;
const measureRay=new THREE.Raycaster();
function canMeasure(){
 return measurementAllowed({loaded:!!master&&[master,...molds].some(m=>m?.visible),confirmed:unitConfirmed(),busy,section:$('sectionEnabled').checked,separated:$('explode').checked,moved:[master,...molds].some(m=>m&&offsetOf(m).lengthSq()>1e-12),candidate:!!voxelPreview});
}
function clearMeasurement(){
 measureDown=null;measurePoints=[];
 if(measureOverlay){for(const obj of measureOverlay.children){obj.geometry.dispose();obj.material.dispose();}scene.remove(measureOverlay);measureOverlay=null;}
 $('measureClear').disabled=true;
 $('measureInfo').textContent=measuring?'Select the first visible surface point.':'';
 invalidate();
}
function syncMeasurement(reset=false){
 const allowed=canMeasure();
 if(!allowed&&measuring){measuring=false;reset=true;}
 if(reset)clearMeasurement();
 $('measureToggle').disabled=!allowed;
 $('measureToggle').setAttribute('aria-pressed',String(measuring));
 $('measureInfo').hidden=!measuring;
 viewport.classList.toggle('measuring',measuring);
}
function drawMeasurement(){
 if(measureOverlay){for(const obj of measureOverlay.children){obj.geometry.dispose();obj.material.dispose();}scene.remove(measureOverlay);}
 const g=new THREE.Group(),points=measurePoints.map(a=>a.point),geometry=()=>new THREE.BufferGeometry().setFromPoints(points);
 const markers=new THREE.Points(geometry(),new THREE.PointsMaterial({color:0xb22c56,size:9,sizeAttenuation:false,depthTest:false,depthWrite:false}));markers.renderOrder=10;g.add(markers);
 if(points.length===2){const line=new THREE.Line(geometry(),new THREE.LineBasicMaterial({color:0xb22c56,depthTest:false,depthWrite:false}));line.renderOrder=9;g.add(line);}
 scene.add(g);measureOverlay=g;$('measureClear').disabled=false;
 const coord=p=>p.toArray().map(v=>v.toFixed(2)).join(', ');
 const label=a=>a.name+' ('+coord(a.point)+') mm';
 if(points.length===1)$('measureInfo').textContent='A: '+label(measurePoints[0])+'\nSelect the second visible surface point.';
 else{
   const r=pointDistance(...points.map(p=>p.toArray()));
   $('measureInfo').textContent='Distance: '+r.distanceMm.toFixed(2)+' mm · ΔX '+r.deltaMm[0].toFixed(2)+' · ΔY '+r.deltaMm[1].toFixed(2)+' · ΔZ '+r.deltaMm[2].toFixed(2)+' mm\nA: '+label(measurePoints[0])+'\nB: '+label(measurePoints[1]);
 }
 invalidate();
}
$('measureToggle').addEventListener('click',()=>{
 if(!canMeasure())return;
 measuring=!measuring;
 if(measuring){$('moveEnabled').checked=false;$('dragParting').checked=false;}
 clearMeasurement();syncMeasurement();syncMove();
});
$('measureClear').addEventListener('click',clearMeasurement);
renderer.domElement.addEventListener('pointerdown',e=>{measureDown=measuring&&e.button===0&&e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;});
renderer.domElement.addEventListener('pointercancel',()=>{measureDown=null;});
renderer.domElement.addEventListener('pointerup',e=>{
 const start=measureDown;measureDown=null;
 if(!measuring||!canMeasure()||!isMeasurementClick(start,{id:e.pointerId,x:e.clientX,y:e.clientY}))return;
 const rect=renderer.domElement.getBoundingClientRect();if(!rect.width||!rect.height)return;
 camera.updateMatrixWorld(true);
 const objects=[master,...molds].filter(m=>m?.visible);
 for(const m of objects)m.updateMatrixWorld(true);
 measureRay.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
 const hit=measureRay.intersectObjects(objects,false)[0];
 if(!hit){$('measureInfo').textContent='No visible surface selected. Try another point.';return;}
 if(measurePoints.length===2)clearMeasurement();
 measurePoints.push({point:hit.point.clone(),name:hit.object===master?'Master':generated.parts[molds.indexOf(hit.object)].name});
 drawMeasurement();
});
const offsetOf=m=>offsets.get(m)||new THREE.Vector3();
const selectedMove=()=>$('moveTarget').value==='master'?master:molds[Number($('moveTarget').value)];
function syncMove(){
 if(partingDrag||mover.dragging)return;
 syncSectionContour();syncThickness();syncFit();
 if(measuring&&($('moveEnabled').checked||$('dragParting').checked)){measuring=false;syncMeasurement(true);}
 const count=partingContext?.plan.cuts.length||0;
 const select=$('dragPlane');for(const opt of select.options){opt.disabled=Number(opt.value)>=count;opt.hidden=opt.disabled;}
 if(Number(select.value)>=count||select.value==='')select.value='0';
 $('dragParting').disabled=busy||!count||!$('showParting').checked;
 if(!count||!$('showParting').checked)$('dragParting').checked=false;
 const selected=Number(select.value);
 partingGizmo=!busy&&$('dragParting').checked&&!!partingOverlay.children[selected];
 select.disabled=!partingGizmo;
 const obj=selectedMove(),enabled=!partingGizmo&&$('moveEnabled').checked&&!busy&&!!obj?.visible;
 $('moveTarget').disabled=busy||!$('moveEnabled').checked;
 for(const id of moveFields)$(id).disabled=!enabled;
 $('resetMove').disabled=busy||!master||partingGizmo;
 mover.setSpace(partingGizmo?'local':'world');mover.showX=true;mover.showY=!partingGizmo;mover.showZ=!partingGizmo;
 if(partingGizmo){
   moveObject=null;pivot.position.copy(partingOverlay.children[selected].position);
   pivot.quaternion.setFromAxisAngle(new THREE.Vector3(0,0,1),partingContext.plan.planes[selected].angle*Math.PI/180);
   mover.attach(pivot);invalidate();return;
 }
 pivot.quaternion.identity();
 if(!enabled){mover.detach();moveObject=null;controls.enabled=true;invalidate();return;}
 moveObject=obj;
 pivot.position.copy(obj.geometry.boundingBox.getCenter(new THREE.Vector3())).add(obj.position);
 mover.attach(pivot);
 const v=offsetOf(obj);moveFields.forEach((id,i)=>$(id).value=v.getComponent(i).toFixed(2));
 invalidate();
}
function resetMoveTargets(){
 const s=$('moveTarget'),old=s.value;s.replaceChildren(new Option('Master','master'));
 if(generated)for(const [i,p] of generated.parts.entries())s.add(new Option(p.name,String(i)));
 s.value=Array.from(s.options).some(o=>o.value===old)?old:'master';
 syncMove();
}
mover.addEventListener('change',invalidate);
mover.addEventListener('dragging-changed',e=>{
 controls.enabled=!e.value;
 if(e.value&&partingGizmo&&partingContext){
   const index=Number($('dragPlane').value),mesh=partingOverlay.children[index];
   if(mesh)partingDrag={index,mesh,context:partingContext,start:mesh.position.clone(),candidate:null};
 }else if(!e.value&&partingDrag){
   const d=partingDrag;partingDrag=null;
   if(d.candidate&&d.candidate.shift!==d.context.settings['siliconePlane'+(d.index+1)+'Shift']){
     $('siliconePlane'+(d.index+1)+'Shift').value=String(d.candidate.shift);
     clearMolds();updatePartingPreview();recordDesignHistory();message('Parting plane moved. Generate the mold again.');
   }else{updatePartingPreview();}
 }
 syncDesignHistory();invalidate();
});
mover.addEventListener('objectChange',()=>{
 if(partingDrag){
   const d=partingDrag,{plan,settings:s}=d.context,n=new THREE.Vector3(...plan.planes[d.index].normal);
   const coordinate=plan.cuts[d.index]+pivot.position.clone().sub(d.start).dot(n);
   try{
     d.candidate=planeDragOffset(plan,s,d.index,coordinate,shift=>partingPlan(d.context.bounds,{...s,['siliconePlane'+(d.index+1)+'Shift']:shift},d.context.positions));
     d.mesh.position.copy(d.start).addScaledVector(n,d.candidate.cut-plan.cuts[d.index]);
     $('partingInfo').textContent='Plane '+(d.index+1)+': '+d.candidate.cut.toFixed(2)+' mm · release to apply.';
   }catch(e){
     // An invalid final position cancels this drag rather than silently committing a previous position.
     d.candidate=null;d.mesh.position.copy(d.start);$('partingInfo').textContent=e.message+' Release to cancel.';
   }
   invalidate();return;
 }
 if(!moveObject||busy)return;
 const target=pivot.position.clone().sub(moveObject.geometry.boundingBox.getCenter(new THREE.Vector3()));
 const delta=target.clone().sub(moveObject.position),v=offsetOf(moveObject).clone().add(delta);
 if(v.toArray().some(x=>!Number.isFinite(x)||Math.abs(x)>10000)){pivot.position.sub(delta);invalidate();return;}
 offsets.set(moveObject,v);moveObject.position.copy(target);
 if(moveObject===master)for(const line of defectOverlay)line.position.copy(target);
 moveFields.forEach((id,i)=>$(id).value=v.getComponent(i).toFixed(2));updateSection();
});
$('moveEnabled').addEventListener('change',()=>{if($('moveEnabled').checked)$('dragParting').checked=false;syncMove();});
$('dragParting').addEventListener('change',()=>{if($('dragParting').checked)$('moveEnabled').checked=false;syncMove();});
$('dragPlane').addEventListener('change',syncMove);
$('moveTarget').addEventListener('change',syncMove);
for(const id of moveFields)$(id).addEventListener('change',()=>{
 const obj=selectedMove(),v=moveFields.map(k=>Number($(k).value));
 if(!obj||busy||moveFields.some(k=>!$(k).value.trim())||v.some(x=>!Number.isFinite(x)||Math.abs(x)>10000)){syncMove();return;}
 offsets.set(obj,new THREE.Vector3(...v));updateVisibility();
});
$('resetMove').addEventListener('click',()=>{for(const obj of [master,...molds].filter(Boolean))offsets.delete(obj);updateVisibility();});

new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate();}).observe(viewport);
renderer.setAnimationLoop(()=>{controls.update();if(needsRender){needsRender=false;renderer.render(scene,camera);}});
const field=(parent,key,label,step='1')=>{const l=document.createElement('label');l.className='field';l.textContent=label;const n=document.createElement('input');n.id=key;n.type='number';n.step=step;n.value=defaults[key];l.append(n);$(parent).append(l);};
for(const [k,l,t] of [['clearance','Silicone / side margin','0.5'],['wall','Printed wall','0.5'],['floor','Base thickness','0.5'],['bottom','Bottom gap','0.5'],['top','Top gap','0.5'],['density','Silicone density (g/ml)','0.05']])field('fields',k,l,t);
for(const [k,l,t] of [['scale','Scale multiplier','0.1'],['rx','Rotate X (°)','5'],['ry','Rotate Y (°)','5'],['rz','Rotate Z (°)','5']])field('transforms',k,l,t);
for(const [k,l,t] of [['split','Split height (0–1)','0.05'],['pinRadius','Pin radius','0.5'],['pinHeight','Pin height','0.5'],['pinFit','Pin clearance','0.1'],['pourRadius','Pour radius','0.5'],['pourX','Pour X','1'],['pourY','Pour Y','1'],['ventRadius','Vent radius (0 = off)','0.5'],['ventX','Vent X','1'],['ventY','Vent Y','1']])field('splitfields',k,l,t);
for(const [k,l,t] of [['fillerRadius','Filler radius (0 = auto)','0.5'],['fillerDepth','Filler depth (0 = auto)','0.5'],['fillerGap','Inner silicone gap','0.5'],['fillerX','Filler center X','0.5'],['fillerY','Filler center Y','0.5'],['bridgeGap','Bridge clearance','0.5']])field('vesselFields',k,l,t);
for(const [k,l,t] of [['mountDiameter','Nominal bolt diameter','0.5'],['mountClearance','Bolt radial clearance','0.05']])field('mountDimensions',k,l,t);
function values(effective=true,preview=false){const s={};for(const k of Object.keys(defaults)){const e=$(k);if(e)s[k]=e.type==='checkbox'?e.checked:(e.type==='number'||k==='autoVentGrid')?(e.value.trim()===''?NaN:Number(e.value)):e.value;}const unit=preview?($('unit').value||'mm'):requireUnit($('unit').value);if(effective)s.scale=unitFactor(unit,s.scale);if(s.mode!=='box'){s.envelope=false;s.shape='rect';}return settings(s);}
function designSnapshot(){try{return {unit:$('unit').value,settings:values(false,true)};}catch{return null;}}
function resetDesignHistory(){historyRaw=raw;history.reset(raw?designSnapshot():null);syncDesignHistory();}
function syncDesignHistory(){
 if(!busy&&!restoringHistory&&historyRaw!==raw){historyRaw=raw;history.reset(raw?designSnapshot():null);}
 const current=history.current(),dirty=!!current&&!history.matches(designSnapshot()),blocked=busy||!raw||!!partingDrag||mover.dragging;
 $('undoDesign').disabled=blocked||(!history.canUndo&&!dirty);$('redoDesign').disabled=blocked||dirty||!history.canRedo;
 $('historyInfo').textContent=!raw?'Design settings history starts when a model is loaded.':!current?'No valid design snapshot yet.':dirty?'Current settings differ from the last recorded valid design. Undo restores it.':'Design history: '+(history.index+1)+' / '+history.length+' · up to 50 states.';
}
function recordDesignHistory(){
 if(!raw||busy||restoringHistory)return;
 if(historyRaw!==raw){resetDesignHistory();return;}
 const s=designSnapshot();if(s)history.record(s);syncDesignHistory();
}
function navigateDesignHistory(redo){
 if(!raw||busy||restoringHistory||partingDrag||mover.dragging)return;
 const current=history.current(),snapshot=designSnapshot();if(!current)return;
 const dirty=!history.matches(snapshot);
 if(redo&&dirty)return;
 // A valid but unrecorded edit is one transaction; an invalid edit is discarded.
 if(!redo&&dirty&&snapshot)history.record(snapshot);
 const target=!redo&&dirty&&!snapshot?current:redo?history.redo():history.undo();
 if(!target){syncDesignHistory();return;}
 restoringHistory=true;
 try{
   const positioned=transform(raw,{...target.settings,scale:unitFactor(target.unit||'mm',target.settings.scale),mode:'open'});
   $('unit').value=target.unit;
   for(const [k,v] of Object.entries(target.settings)){const e=$(k);if(e){if(e.type==='checkbox')e.checked=v;else e.value=String(v);}}
   clearMolds();$('showMaster').checked=true;showModel(positioned);fit();showQuality();
   if(unitConfirmed())saveUnit(currentUnitKey,target.unit,unitStorage());
   message((redo?'Design change redone.':'Design change undone.')+' Generate the mold again.');
 }catch(e){if(!(dirty&&!snapshot)){if(redo)history.undo();else history.redo();}message(e.message,true);}
 finally{restoringHistory=false;lock(false);}
}
function message(t,error=false){status.textContent=t;status.classList.toggle('error',error);}
function lock(on){busy=on;syncMeasurement(on);syncSectionContour(on);syncThickness(on);syncFit(on);$('generate').disabled=on||!raw||!unitConfirmed();$('brandBuild').disabled=on||!raw||!unitConfirmed()||!quality?.closed;$('brandCompare').disabled=on||!pendingVoxel?.report.branding;$('brandApply').disabled=on||!pendingVoxel?.report.branding;$('apply').disabled=on||!raw||!unitConfirmed();$('sample').disabled=on;$('sampleJar').disabled=on;$('sampleVessel').disabled=on;$('sampleAdapted').disabled=on;$('showDefects').disabled=on||!raw;$('analyzeRelease').disabled=on||!raw||!unitConfirmed()||!quality?.closed;$('clearRelease').disabled=on;$('saveProject').disabled=on||!raw||!unitConfirmed();$('openProject').disabled=on;$('file').disabled=on;for(const e of document.querySelectorAll('aside input, aside select'))if(e.id!=='file')e.disabled=on; $('focusDefect').disabled=on||!defectRegions.length;$('suggestRepair').disabled=on||!original||!unitConfirmed();$('applySuggestion').disabled=on||!pendingRepair;$('voxelBuild').disabled=on||!raw||!unitConfirmed();$('optimizeBuild').disabled=on||!raw||!quality?.closed||!unitConfirmed();$('voxelCompare').disabled=on||!pendingVoxel;$('voxelApply').disabled=on||!pendingVoxel;for(const id of ['repair','downloadRepair'])$(id).disabled=on||!raw||!unitConfirmed();$('restore').disabled=on||!raw;if(!on)modeUI();updateQuickGuide();syncMove();syncDesignHistory();}
function clearVoxel(){$('brandInfo').textContent='';$('brandCompare').hidden=true;$('brandApply').hidden=true;$('brandCompare').textContent='Preview marked model';pendingVoxel=null;remove(voxelPreview);voxelPreview=null;$('voxelInfo').textContent='';$('voxelApply').hidden=true;$('voxelCompare').hidden=true;$('voxelCompare').textContent='Toggle candidate preview';$('voxelApply').textContent='Apply voxel candidate';if(master)master.visible=$('showMaster').checked;for(const line of defectOverlay)line.visible=$('showMaster').checked;}
function clearSuggestion(){clearVoxel();pendingRepair=null;$('suggestionInfo').textContent='';$('applySuggestion').hidden=true;$('applySuggestion').disabled=true;}
function clearDefects(){defectRegions=[];$('defectRegions').hidden=true;$('defectRegion').replaceChildren();$('regionInfo').textContent='';for(const line of defectOverlay)remove(line);defectOverlay=[];$('defectInfo').textContent='';$('showDefects').textContent='Show mesh defects';}
function remove(mesh){if(!mesh)return;if(moveObject===mesh){mover.detach();moveObject=null;}invalidate();scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
let pendingEditExport=null;
function clearMolds(){const wasGrid=!!generated?.report.multiCavity;pendingEditExport=null;$('editReview').hidden=true;for(const mesh of molds)remove(mesh);molds=[];generated=null;if(wasGrid&&raw){try{showModel(transform(raw,{...values(true,true),mode:'open'}));}catch{remove(master);master=null;$('empty').hidden=false;}}resetPartSelector();resetMoveTargets();updateSection();$('exports').replaceChildren();$('report').textContent='Generate a mold to inspect dimensions and material estimates.';updateQuickGuide();}
function meshOf(p,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingBox();const mat=new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.03,side:THREE.DoubleSide});return new THREE.Mesh(g,mat);}
function showModel(p){clearRelease();clearSuggestion();clearDefects();remove(master);master=meshOf(p,0x577f89);scene.add(master);master.visible=$('showMaster').checked;$('empty').hidden=true;resetMoveTargets();updateSection();updatePartingPreview();}
function fit(direction='iso'){const list=[master,voxelPreview,...molds].filter(m=>m&&m.visible);if(!list.length)return;const b=new THREE.Box3();for(const m of list)b.expandByObject(m);const c=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());const r=Math.max(size.length()/2,.01);const d=r/Math.sin(THREE.MathUtils.degToRad(camera.fov/2))*1.02/Math.min(1,camera.aspect);grid.scale.setScalar(Math.max(...size.toArray())*4/500);axes.scale.setScalar(Math.max(...size.toArray())*.24/30);const dirs={iso:[1,-1,.85],top:[0,0,1],front:[0,-1,0],right:[1,0,0]};const v=new THREE.Vector3(...dirs[direction]).normalize();if(direction==='top')v.y=-.0001;camera.position.copy(c).addScaledVector(v,d);camera.near=Math.max(.001,d/10000);camera.far=d*100+100;camera.updateProjectionMatrix();controls.target.copy(c);controls.update();invalidate();}
function stageVisible(p,selection){
 if(!selection.startsWith('stage-'))return false;
 const n=Number(selection.slice(6));
 if(p.purpose==='temporary-divider')return p.stage===n;
 if(p.role==='reference')return Number(p.name.split('-').at(-1))<=n;
 return true;
}
function updateVisibility(){if(master){master.visible=$('showMaster').checked&&!voxelPreview;master.position.copy(offsetOf(master));}if(voxelPreview){voxelPreview.visible=$('showMaster').checked;voxelPreview.position.copy(master.position);}for(const line of defectOverlay){line.visible=$('showMaster').checked&&!voxelPreview;line.position.copy(master?.position||new THREE.Vector3());}for(const [i,m] of molds.entries()){m.visible=!voxelPreview&&$('showMold').checked&&(($('partSelect').value==='all'&&generated.parts[i].role!=='reference')||($('partSelect').value==='silicone'&&generated.parts[i].role==='reference')||$('partSelect').value===String(i)||stageVisible(generated.parts[i],$('partSelect').value));const xray=$('transparent').checked;m.material.transparent=xray;m.material.opacity=xray?.32:1;m.material.depthWrite=!xray;m.renderOrder=xray?2:0;const separated=$('explode').checked&&!$('partSelect').value.startsWith('stage-'); m.position.set(0,0,0);if(separated){if(generated.report.profile||generated.report.adapted||generated.report.vessel||generated.report.morph||generated.report.mother||generated.report.ceramic||generated.report.skin){const d=Math.max(10,generated.report.dimensions[0]*.2);if(i===0)m.position.x=-d;if(i===1)m.position.x=d;if(i===2)m.position.z=-Math.max(10,generated.report.dimensions[2]*.2);if(generated.report.ceramic&&i>=3)m.position.x=i===3?-d:d;if(i===3&&generated.report.vessel)m.position.z=Math.max(15,generated.report.vessel.depth+5);if(generated.parts[i].name.startsWith('morph-silicone-region-')){const k=Number(generated.parts[i].name.split('-').at(-1))-1;const a=generated.report.morph.parting; m.position.addScaledVector(new THREE.Vector3(...a.normal),(k-(a.count-1)/2)*d);}if(generated.parts[i].name.startsWith('morph-keeper-'))m.position.x=d;if(generated.parts[i].name.startsWith('morph-clip-')){m.position.y=generated.parts[i].name.includes('-back-')?-d:d;m.position.z=10;}}else if(i>0)m.position.z=Math.max(10,generated.report.dimensions[2]*.35)*i;}m.position.add(offsetOf(m));}syncMove();updateSection();}
function resetPartSelector(){
  const s=$('partSelect');s.replaceChildren(new Option('All tool parts','all'));
  if(generated?.report.ceramic)s.add(new Option('All plaster references','silicone'));
  if(generated?.report.morph?.parting){s.add(new Option('All silicone regions','silicone'));for(const stage of generated.report.morph.parting.stages)s.add(new Option('Pour stage '+stage.pourRegion+' (target preview)','stage-'+stage.pourRegion));}
  if(generated)for(const [i,p] of generated.parts.entries())s.add(new Option(p.name.replaceAll('-',' ')+(p.role==='reference'?' (reference only)':''),String(i)));
  s.disabled=!molds.length;resetFitParts();
}
function updatePartingPreview(){
 if(partingDrag)return;
 partingContext=null;invalidate();
 for(const mesh of [...partingOverlay.children]){partingOverlay.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
 $('partingInfo').textContent='';
 if(!raw||!unitConfirmed()||$('mode').value!=='morph'||Number($('siliconeCount').value)<=1){syncMove();return;}
 try{
   const s=values(),p=transform(raw,{...s,mode:'open'});for(let i=2;i<p.length;i+=3)p[i]+=s.bottom;
   const b=bounds(p),plan=partingPlan(b,s,p),pad=2*(s.clearance+s.wall+3),h=b.hi[2]+s.top+s.floor;
   $('partingInfo').textContent=plan.cuts.map((cut,i)=>'Plane '+(i+1)+': '+(plan.independent||s.siliconeAxis==='angle'?'N @ '+plan.planes[i].angle.toFixed(1)+'°':s.siliconeAxis.toUpperCase())+' = '+cut.toFixed(2)+' mm').join(' · ');
   if(!$('showParting').checked){syncMove();return;}
   partingContext={plan,settings:s,bounds:b,positions:p};
   for(const [i,cut] of plan.cuts.entries()){
     const plane=plan.planes[i],[lo,hi]=projectedRange(b,plane.tangent),w=hi-lo+2*pad;
     const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:[0xedae48,0x538dbb,0x9d73c7][i],transparent:true,opacity:.23,side:THREE.DoubleSide,depthWrite:false}));
     const u=new THREE.Vector3(...plane.tangent),n=new THREE.Vector3(...plane.normal);
     mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,new THREE.Vector3(0,0,1),n));
     mesh.position.copy(n.multiplyScalar(cut).addScaledVector(u,(lo+hi)/2));mesh.position.z=(b.hi[2]+s.top-s.floor)/2;
     partingOverlay.add(mesh);
   }
 }catch(e){partingContext=null;$('partingInfo').textContent=e.message;}
 syncMove();
}
function fitPair(){
 if(busy||!generated||!master||!unitConfirmed()||voxelPreview||$('sectionEnabled').checked||$('explode').checked||$('moveEnabled').checked||$('dragParting').checked||[master,...molds].some(m=>m&&offsetOf(m).lengthSq()>1e-12))return null;
 const a=$('fitA').value,b=$('fitB').value;
 const obj=id=>id==='master'?master:id!==''?molds[Number(id)]:null;
 const first=obj(a),second=obj(b);
 return first&&second&&first!==second?{first,second}:null;
}
function clearFit(){fitRevision++;$('fitInfo').hidden=true;$('fitInfo').textContent='';}
function syncFit(reset=false){
 const pair=fitPair();if(reset||(!busy&&!pair))clearFit();
 $('analyzeFit').disabled=!pair;
 for(const id of ['fitA','fitB','fitThreshold'])$(id).disabled=busy||!generated;
}
function resetFitParts(){
 const a=$('fitA'),b=$('fitB');
 for(const s of [a,b]){s.replaceChildren(new Option('Master','master'));if(generated)for(const [i,p] of generated.parts.entries())s.add(new Option(p.name+(p.role==='reference'?' (reference only)':''),String(i)));}
 if(generated&&generated.parts.length)b.value='0';
 syncFit(true);
}
for(const id of ['fitA','fitB','fitThreshold'])$(id).addEventListener('change',()=>syncFit(true));
$('analyzeFit').addEventListener('click',async()=>{
 const pair=fitPair();if(!pair)return;
 const threshold=$('fitThreshold').value.trim();if(!threshold){message('Enter a clearance threshold.',true);return;}
 const thresholdMm=Number(threshold);
 lock(true);const revision=fitRevision;message('Analyzing part fit locally…');let result;
 try{result=await task('fitAnalysis',pair.first.geometry.attributes.position.array,{second:pair.second.geometry.attributes.position.array,thresholdMm});}
 catch(e){message(e.message,true);}
 finally{lock(false);}
 const current=fitPair();if(!result||revision!==fitRevision||current?.first!==pair.first||current?.second!==pair.second)return;
 const r=result.report,labels={overlap:'Solid overlap detected.','sampled-near':'Sampled surfaces below threshold.','bounds-separated':'Bounding boxes certify separation at threshold.','unresolved':'Clearance threshold unresolved by sampling.'};
 $('fitInfo').textContent=labels[r.status]+' Overlap: '+r.overlapMm3.toFixed(4)+' mm³ · Bounding-box lower bound: '+r.aabbLowerBoundMm.toFixed(3)+' mm · Refined lower bound: '+r.refinedLowerBoundMm.toFixed(3)+' mm · Sampled surface upper bound: '+r.sampledMinimumMm.toFixed(3)+' mm. No physical fit certification.';
 $('fitInfo').hidden=false;message('Part fit analysis completed.');invalidate();
});
function thicknessTarget(){
 const active=[master,...molds].filter(m=>m?.visible);
 if(busy||!unitConfirmed()||$('sectionEnabled').checked||$('explode').checked||voxelPreview||$('moveEnabled').checked||$('dragParting').checked||active.length!==1||[master,...molds].some(m=>m&&offsetOf(m).lengthSq()>1e-12))return null;
 return active[0];
}
function clearThickness(){
 thicknessRevision++;
 if(thicknessOverlay){scene.remove(thicknessOverlay);thicknessOverlay.geometry.dispose();thicknessOverlay.material.dispose();thicknessOverlay=null;}
 $('thicknessInfo').textContent='';$('thicknessInfo').hidden=true;$('clearThickness').hidden=true;invalidate();
}
function syncThickness(reset=false){
 const target=thicknessTarget();if(reset||(!target&&!busy))clearThickness();
 $('analyzeThickness').disabled=!target;
 for(const id of ['thicknessAxis','thicknessThreshold','thicknessResolution'])$(id).disabled=busy;
}
$('clearThickness').addEventListener('click',clearThickness);
for(const id of ['thicknessAxis','thicknessThreshold','thicknessResolution'])$(id).addEventListener('change',clearThickness);
$('analyzeThickness').addEventListener('click',async()=>{
 const target=thicknessTarget();if(!target)return;
 const input={axis:$('thicknessAxis').value,thresholdMm:Number($('thicknessThreshold').value),resolution:Number($('thicknessResolution').value)};
 lock(true);const revision=thicknessRevision;message('Screening material thickness locally…');
 let result;
 try{result=await task('thicknessScreen',target.geometry.attributes.position.array,input);}
 catch(e){message(e.message,true);}
 finally{lock(false);}
 if(!result||revision!==thicknessRevision||target!==thicknessTarget())return;
 const r=result.report;
 if(result.positions.length){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
   thicknessOverlay=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xe74237,depthTest:false,depthWrite:false}));thicknessOverlay.renderOrder=12;scene.add(thicknessOverlay);
 }
 const mm=v=>v==null?'—':v.toFixed(2);
 $('thicknessInfo').textContent='Sampled material chords: '+r.axis.toUpperCase()+' · Min '+mm(r.minSampleMm)+' mm · Median '+mm(r.medianSampleMm)+' mm · Max '+mm(r.maxSampleMm)+' mm · Thin '+r.thinIntervals+' / '+r.materialIntervals+' · Valid rays '+r.validRays+' / '+r.totalRays+' · Ambiguous '+r.ambiguousRays+' · Empty '+r.emptyRays+'. Not certified minimum thickness.';
 $('thicknessInfo').hidden=false;$('clearThickness').hidden=false;message('Thickness screening completed. Inspect red sampled thin intervals.');invalidate();
});
function contourTarget(){
 const active=[master,...molds].filter(m=>m?.visible);
 if(busy||!unitConfirmed()||!$('sectionEnabled').checked||$('explode').checked||voxelPreview||$('moveEnabled').checked||$('dragParting').checked||active.length!==1||[master,...molds].some(m=>m&&offsetOf(m).lengthSq()>1e-12))return null;
 return active[0];
}
function clearSectionContour(){
 if(sectionContourOverlay){scene.remove(sectionContourOverlay);sectionContourOverlay.geometry.dispose();sectionContourOverlay.material.dispose();sectionContourOverlay=null;}
 $('sectionContourInfo').hidden=true;$('sectionContourInfo').textContent='';invalidate();
}
function syncSectionContour(reset=false){
 const target=contourTarget();
 if(reset||!target)clearSectionContour();
 $('sectionContours').disabled=!target;
}
$('sectionContours').addEventListener('click',()=>{
 const target=contourTarget();if(!target)return;
 clearSectionContour();
 try{
   const axis=$('sectionAxis').value,k=['x','y','z'].indexOf(axis);
   const p=sectionPlane(target.geometry.boundingBox.min.toArray(),target.geometry.boundingBox.max.toArray(),axis,Number($('sectionPosition').value),$('sectionFlip').checked);
   const r=sectionContours(target.geometry.attributes.position.array,axis,p.position),q=r.report;
   if(r.segments.length){
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(r.segments,3));
     sectionContourOverlay=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xb22c56,depthTest:false,depthWrite:false}));sectionContourOverlay.renderOrder=11;scene.add(sectionContourOverlay);
   }
   $('sectionContourInfo').textContent=q.closed?'Section area: '+q.areaMm2.toFixed(2)+' mm² · Perimeter: '+q.perimeterMm.toFixed(2)+' mm · Loops: '+q.loopCount: q.ambiguousTriangles?'Section meets mesh vertices or degenerate edges. Move the plane slightly; area unavailable.':'Section is empty or has open/inconsistent contours. Area unavailable.';
 }catch(e){$('sectionContourInfo').textContent=e.message;}
 $('sectionContourInfo').hidden=false;invalidate();
});
function updateSection(){
  syncMeasurement(true);syncSectionContour(true);syncThickness(true);syncFit(true);invalidate();
  const meshes=[master,voxelPreview,...molds].filter(Boolean),active=meshes.filter(m=>m.visible);
  const enabled=$('sectionEnabled').checked&&active.length>0;
  if(enabled){
    const box=new THREE.Box3();
    for(const m of active){m.updateMatrixWorld(true);box.expandByObject(m);}
    const p=sectionPlane(box.min.toArray(),box.max.toArray(),$('sectionAxis').value,Number($('sectionPosition').value),$('sectionFlip').checked);
    clipPlane.normal.set(...p.normal);clipPlane.constant=p.constant;
    $('sectionValue').textContent=$('sectionAxis').value.toUpperCase()+' = '+p.position.toFixed(2)+' mm';
  }else $('sectionValue').textContent='—';
  for(const m of [...meshes,...defectOverlay,...(releaseOverlay?[releaseOverlay]:[])]){
    const next=enabled?[clipPlane]:null;
    if(Boolean(m.material.clippingPlanes)!==Boolean(next)){m.material.clippingPlanes=next;m.material.needsUpdate=true;}
  }
  for(const id of ['sectionAxis','sectionPosition','sectionFlip'])$(id).disabled=!enabled;
}
function showWorkflow(){
 const g=workflowGuidance(quality,$('mode').value),panel=$('workflowGuide');
 panel.dataset.level=g.level;$('workflowText').textContent=g.text;
 $('workflowProfile').hidden=!g.alternatives.includes('profile');
 $('workflowVessel').hidden=!g.alternatives.includes('vessel');
 for(const id of ['workflowProfile','workflowVessel'])$(id).disabled=busy||!raw;
}
for(const [id,mode] of [['workflowProfile','profile'],['workflowVessel','vessel']]){
 $(id).addEventListener('click',()=>{if(busy||!raw)return;$('mode').value=mode;$('mode').dispatchEvent(new Event('change'));message('Workflow selected. Confirm settings, then generate.');});
}
function updateQuickGuide(){
 const stage=guideStage({loaded:!!raw,unit:unitConfirmed(),generated:!!generated,busy});
 $('guideStep').textContent=stage.step?'Step '+stage.step+' of 4':'Processing';
 $('guideText').textContent=stage.text;$('guideNext').textContent=stage.action;$('guideNext').disabled=!stage.target;
 $('guideNext').dataset.target=stage.target||'';
 $('repairShortcut').hidden=!raw||!!quality?.closed;
 for(const el of document.querySelectorAll('[data-guide-step]')){
   const n=Number(el.dataset.guideStep);el.classList.toggle('current',n===stage.step);el.classList.toggle('done',n<stage.step);
   if(n===stage.step)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 }
 for(const button of $('purposeCards').querySelectorAll('button')){
   button.setAttribute('aria-pressed',String(button.dataset.mode===$('mode').value));button.disabled=busy;
 }
}
for(const p of purposes){
 const button=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('span');
 title.textContent=p.title;detail.textContent=p.detail;button.dataset.mode=p.id;button.type='button';button.append(title,detail);
 button.addEventListener('click',()=>{if(busy)return;if($('mode').value!==p.id){$('mode').value=p.id;$('mode').dispatchEvent(new Event('change'));}else updateQuickGuide();});
 $('purposeCards').append(button);
}
$('guideNext').addEventListener('click',()=>{
 if(busy)return;const target=$('guideNext').dataset.target;if(!target)return;
 if(target==='file'||target==='generate'){$(target).click();return;}
 const el=$(target);el.scrollIntoView({block:'nearest',behavior:'smooth'});if(target==='unit')el.focus();
});
function modeUI(){const mode=$('mode').value,box=mode==='box',core=mode==='core',adapted=mode==='adapted',profile=mode==='profile',tray=mode==='tray',vessel=mode==='vessel',morph=mode==='morph',mother=mode==='mother',ceramic=mode==='ceramic',skin=mode==='skin';$('skinFields').hidden=!skin;$('ceramicFields').hidden=!ceramic;$('motherFields').hidden=!mother;$('fixtureFields').hidden=!$('motherFixtures').checked;updateQuickGuide();$('partingFields').hidden=Number($('siliconeCount').value)<=1;$('siliconeAngleRow').hidden=$('siliconeAxis').value!=='angle';for(let i=1;i<=3;i++){const hidden=Number($('siliconeCount').value)<=i;$('siliconePlane'+i+'Row').hidden=hidden;$('siliconePlane'+i+'AngleRow').hidden=hidden;}$('morphReferenceRow').hidden=Number($('siliconeCount').value)>1;$('siliconeKeyFields').hidden=!$('siliconeKeys').checked;updatePartingPreview();$('morphFields').hidden=!morph;$('morphKeeperRow').hidden=!$('morphClips').checked;$('morphKeeperHint').hidden=!$('morphClips').checked||!$('morphClipKeepers').checked;$('morphBaseFields').hidden=!$('morphBaseBolts').checked;$('morphAlignFields').hidden=!$('morphBaseAlignment').checked;$('morphLockFields').hidden=!$('morphBaseLock').checked;$('morphGasketFields').hidden=!$('morphBaseGasket').checked;$('morphGridRow').hidden=!morph||$('morphDetail').value==='convex';$('vesselMountFields').hidden=!vessel;$('vesselSupportPanel').hidden=!vessel;$('vesselSupportFields').hidden=!$('vesselSupports').checked;$('vesselSupportHint').hidden=!$('vesselSupports').checked;showWorkflow();$('vesselFields').hidden=!vessel;$('vesselAdaptivePanel').hidden=!vessel;const adaptiveFiller=$('fillerAdaptive').checked;$('fillerAdaptiveFields').hidden=!adaptiveFiller;$('fillerAdaptiveHint').hidden=!adaptiveFiller;$('fillerRadius').closest('label').hidden=adaptiveFiller;if(adaptiveFiller)$('fillerRadius').value='0';$('vesselHint').hidden=!vessel;$('profileFields').hidden=!profile&&!tray;$('profileBolts').closest('label').hidden=tray;$('trayHint').hidden=!tray;$('shape').disabled=!box||busy;if(!box)$('shape').value='rect';$('envelopeRow').hidden=!box;$('reusePanel').hidden=!box;$('reuseFields').hidden=!$('reuseBox').checked;$('multiPanel').hidden=!box;$('multiFields').hidden=!$('multiEnabled').checked;$('printBedFields').hidden=!$('printBedEnabled').checked;$('printConnectorFields').hidden=!$('printConnectors').checked;$('baseEditPanel').hidden=!['profile','adapted','vessel','morph'].includes(mode);$('baseTabFields').hidden=!$('baseTabEnabled').checked;$('pourShapePanel').hidden=mode!=='split';$('pourFunnelFields').hidden=$('pourShape').value!=='funnel';$('pourAngleFields').hidden=$('pourShape').value!=='angled';$('secondPourFields').hidden=!$('secondPour').checked;$('autoVentPanel').hidden=mode!=='split';$('autoVentFields').hidden=!$('autoVents').checked;$('splitfields').hidden=mode!=='split'&&!core&&!adapted&&!profile&&!vessel;for(const k of ['split','pourRadius','pourX','pourY','ventRadius','ventX','ventY'])$(k).closest('label').hidden=core||profile||vessel||(adapted&&k!=='pourRadius')||(mode==='split'&&$('autoVents').checked&&k.startsWith('vent'));for(const k of ['bottom','density'])$(k).closest('label').hidden=!box&&!adapted&&!profile&&!vessel&&!morph&&!((tray||skin)&&k==='density');if(adapted||tray||skin)$('bottom').value='0';for(const k of ['pinRadius','pinHeight','pinFit'])$(k).closest('label').hidden=adapted||(profile&&k==='pinHeight');$('wall').closest('label').hidden=!box&&!core&&!adapted&&!profile&&!vessel&&!morph&&!tray&&!mother&&!ceramic&&!skin;$('clearance').closest('label').hidden=mother||skin;$('clearance').closest('label').firstChild.textContent=ceramic?'Plaster side and bottom stock':'Silicone / side margin';$('wall').closest('label').firstChild.textContent=core?'Bridge thickness':'Printed wall';$('top').closest('label').firstChild.textContent=core?'Bridge gap':'Top gap';$('pinRadius').closest('label').firstChild.textContent=profile?'Bolt nominal radius':core?'Pin / stem radius':'Pin radius';$('top').closest('label').hidden=mode==='open'||adapted||vessel||mother||skin;$('method').textContent=box?'Print a container around a physical master, then pour silicone.':vessel?'Upright vessel: split rectangular box, base, removable silicone-displacement filler with registered bridge. Set bottom gap >= 2 mm; separately support master. Fill to rim.':skin?'Thin poured silicone layer using a bounded faceted 3D offset. Three removable tools and a silicone reference. Flat base, manual sealing and release checks.':ceramic?'Sequential two-part plaster mold planning: removable frame and base, plaster reference halves and top inlet. Prepare parting bed separately.':mother?'Rigid support shell around existing cured silicone, not the original product. Open top, two halves and removable base.':morph?'Open-top height-following smooth convex, detailed concave stepped or rounded level-set surfaces, two split walls and shaped base. Dense and open STL allowed; optional sliding clips, manual seals.':tray?'Integral open-top silhouette tray for flat-seated masters. No separate base or split seam. Secure and seal the master to the base.':profile?'Open-top, nonconvex projected silhouette with separate base and split walls. Accepts dense/open STL; optional external bolt ears. Not full 3D offset.':adapted?'3D offset around a closed flat-based master: removable shell halves, separate base, inlet and silicone reference. Up to 1,200 triangles. Clamp and seal manually.':mode==='open'?'Subtract the STL from a block open at the model top. Separate interior components are exported individually; core support requires manual design.':core?'Upright single-cavity vessel: creates a registered outer negative and a removable core with a raised support bridge. Direct negative, not silicone tooling.':'Subtract the STL from two blocks, with alignment pins, a pour channel and optional vent. Channel coordinates use the centered model XY axes. Experimental rigid negative.';}
function task(action,p,input){if(worker)worker.terminate();const id=++request;return new Promise((resolve,reject)=>{const w=new Worker(new URL('./geometry.worker.js',import.meta.url),{type:'module'});worker=w;let timer;const finish=()=>{clearTimeout(timer);w.terminate();if(worker===w)worker=null;};w.onmessage=e=>{if(e.data.id!==id)return;finish();e.data.ok?resolve(e.data.result):reject(Error(e.data.error));};w.onerror=e=>{finish();reject(Error(e.message||'Geometry worker failed.'));};timer=setTimeout(()=>{finish();reject(Error('Geometry operation exceeded the time budget. Use a simpler model or check settings.'));},input?.mode==='adapted'?90000:120000);try{w.postMessage({id,action,raw:p,input});}catch(e){finish();reject(e);}});}
function stat(label,value){const d=document.createElement('div');d.className='stat';d.append(document.createTextNode(label));const s=document.createElement('strong');s.textContent=value;d.append(s);return d;}
const mm=a=>a.map(x=>Number(x).toFixed(2)).join(' × ')+' mm';
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function stlBytes(part){return binaryStl(part.positions);}
function exportPart(part){download(part.name+'.stl',stlBytes(part),'model/stl');}
function exportAssembly(result,report){
 if(busy||generated!==result)return;
 try{
   const estimated=result.parts.reduce((n,p)=>n+84+p.positions.length/9*50,0);
   if(estimated>240000000)throw Error('Package too large. Download individual STL files instead.');
   const chunks=zipParts(assemblyEntries(result.parts,report,stlBytes));
   const name=sourceName.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,80)||'mold';
   download(name+'-assembly.zip',new Blob(chunks,{type:'application/zip'}),'application/zip');
   message('Assembly package saved. Print tools only; inspect the report and reference files.');
 }catch(e){message(e.message,true);}
}
function exportPrintBed(result,report){
 if(busy||generated!==result||!result.printBedParts)return;
 try{const chunks=zipParts(assemblyEntries(result.printBedParts,{...report,packageType:'print-bed',warning:report.warning+' Print-bed pieces are alternative tooling; do not print both original and split sets. Flat joints require external fixtures and seals.'},stlBytes));const name=sourceName.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,80)||'mold';download(name+'-print-bed.zip',new Blob(chunks,{type:'application/zip'}),'application/zip');message('Print-bed package saved. Arrange pieces in slicer; inspect flat joints and report.');}catch(e){message(e.message,true);}
}
function renderReport(r){const el=$('report');el.replaceChildren(stat('Mold dimensions',mm(r.dimensions)),stat('Tool material',r.materialMl.toFixed(1)+' ml'),...(!r.ceramic&&!r.mother?[stat('Silicone estimate',r.siliconeMl==null?'Not available':r.siliconeMl.toFixed(1)+' ml'),stat('Silicone +10%',r.siliconeGrams==null?'Not available':(r.siliconeGrams*1.1).toFixed(1)+' g')]:[]));if(r.skin)el.append(stat('Nominal skin thickness',r.skin.nominalThicknessMm.toFixed(2)+' mm'),stat('Offset kernel maximum reach',r.skin.kernelMaxReachMm.toFixed(2)+' mm'),stat('Same-margin box estimate',r.skin.rectangularBaselineMl.toFixed(2)+' ml'),stat('Silicone saving vs box',r.skin.savingsPercent.toFixed(1)+'%'));if(r.ceramic)el.append(stat('Mixed plaster volume',r.ceramic.plasterMl.toFixed(2)+' ml'),stat('Estimated mixed plaster mass',r.ceramic.plasterGrams.toFixed(1)+' g'),stat('Left plaster half',r.ceramic.halfMl[0].toFixed(2)+' ml'),stat('Right plaster half',r.ceramic.halfMl[1].toFixed(2)+' ml'),stat('Ceramic inlet diameter','Ø'+r.ceramic.inletDiameterMm.toFixed(2)+' mm'));if(r.mother?.fixtures?.length)el.append(stat('Seam bolt connections',String(r.mother.fixtures.length)),stat('Fixture bolt hole','Ø'+r.mother.fixtures[0].holeDiameterMm.toFixed(2)+' mm'),stat('Fixture grip length',r.mother.fixtures[0].gripLengthMm.toFixed(2)+' mm'));if(r.mother)el.append(stat('Silicone reference dimensions',mm(r.mother.siliconeDimensionsMm)),stat('Support fit allowance',r.mother.gapMm.toFixed(2)+' mm'),stat('Support bands',String(r.mother.bands)),stat('Support band spacing',r.mother.stepMm.toFixed(2)+' mm'));if(r.reusableBox)el.append(stat('Reusable box internal size',mm(r.reusableBox.innerMm)),stat('Required internal size',mm(r.reusableBox.requiredMm)),stat('Fill depth from floor',r.reusableBox.fillDepthMm.toFixed(2)+' mm'),stat('Unfilled headspace',r.reusableBox.headspaceMm.toFixed(2)+' mm'),stat('Gross box capacity',r.reusableBox.grossCapacityMl.toFixed(2)+' ml'),stat('Box specification',r.reusableBox.specification));if(r.multiCavity)el.append(stat('Master copies',String(r.multiCavity.count)),stat('Grid arrangement',r.multiCavity.columns+' × '+r.multiCavity.rows),stat('Master spacing',r.multiCavity.gapMm.toFixed(2)+' mm'),stat('Single master dimensions',mm(r.multiCavity.singleMasterMm)),stat('Silicone per product',r.multiCavity.siliconePerProductMl.toFixed(2)+' ml'));if(r.baseEdit)el.append(stat('Edited base tab',r.baseEdit.lengthMm+' × '+r.baseEdit.widthMm+' mm'),stat('Tab mounting hole','Ø'+r.baseEdit.holeDiameterMm+' mm'),stat('Added tool material',r.baseEdit.addedMl.toFixed(2)+' ml'));if(r.shrinkage)el.append(stat('Target product dimensions',mm(r.shrinkage.targetMm)),stat('Compensated model dimensions',mm(r.shrinkage.compensatedMm)),stat('Shrinkage scale factor',r.shrinkage.factor.toFixed(5)));if(r.castingMl!=null)el.append(stat('Master volume',r.castingMl.toFixed(1)+' ml'));if(r.vessel?.seamFasteners?.length)el.append(stat('Seam fasteners',r.vessel.seamFasteners.length+' × Ø'+r.vessel.seamFasteners[0].holeDiameter.toFixed(2)+' mm'));if(r.vessel?.seamGrooves?.length)el.append(stat('Vertical gasket grooves',r.vessel.seamGrooves.length+' × '+r.vessel.seamGrooves[0].width.toFixed(2)+' mm'));if(r.vessel?.fasteners?.length)el.append(stat('Base fasteners',r.vessel.fasteners.length+' × Ø'+r.vessel.fasteners[0].holeDiameter.toFixed(2)+' mm'));if(r.vessel?.gasket)el.append(stat('Base gasket groove',r.vessel.gasket.width.toFixed(2)+' × '+r.vessel.gasket.depth.toFixed(2)+' mm'));if(r.vessel?.supports)el.append(stat('Master support posts',String(r.vessel.supports.count)),stat('Support height',r.vessel.supports.supportHeightMm.toFixed(2)+' mm'),stat('Support silicone displacement',r.vessel.supports.displacementMl.toFixed(2)+' ml'));if(r.vessel?.adaptive)el.append(stat('Adaptive filler bands',String(r.vessel.adaptive.bands)),stat('Actual filler band spacing',r.vessel.adaptive.stepMm.toFixed(2)+' mm'),stat('Checked filler clearance',r.vessel.adaptive.guardGapMm.toFixed(2)+' mm'));if(r.vessel)el.append(stat(r.vessel.adaptive?'Central probe diameter':'Filler diameter',(2*r.vessel.radius).toFixed(2)+' mm'),stat('Filler depth',r.vessel.depth.toFixed(2)+' mm'),stat(r.vessel.adaptive?'Central probe radial gap':'Observed radial gap',r.vessel.observedRadialClearance.toFixed(2)+' mm'),stat('Displaced cavity volume',r.vessel.displacementMl.toFixed(1)+' ml'),stat('Fill level',r.vessel.fillHeightMm.toFixed(2)+' mm'));if(r.morph?.parting?.registrationKeys?.length)el.append(stat('Silicone registration keys',String(r.morph.parting.registrationKeys.length)));if(r.morph?.parting)el.append(stat('Silicone regions',String(r.morph.parting.count)),stat('Temporary divider tools',String(r.morph.parting.temporaryDividerCount)),stat('Parting planes',r.morph.parting.cutsMm.map((x,i)=>(r.morph.parting.independentAngles||r.morph.parting.axis==='angle'?'N@'+r.morph.parting.planes[i].angleDeg.toFixed(1)+'°':r.morph.parting.axis.toUpperCase())+'='+x.toFixed(2)).join(', ')+' mm'));if(r.morph?.seamGasket)el.append(stat('Morph seam gasket grooves',r.morph.seamGasket.count+' × '+r.morph.seamGasket.widthMm.toFixed(2)+' mm'),stat('Base junction overlap',r.morph.seamGasket.junctions.map(j=>j.overlapPercent.toFixed(0)+'%').join(' / ')));if(r.morph?.baseGasket)el.append(stat('Morph base gasket groove',r.morph.baseGasket.widthMm.toFixed(2)+' × '+r.morph.baseGasket.depthMm.toFixed(2)+' mm'));if(r.morph?.baseLock)el.append(stat('Morph base lock pins',String(r.morph.baseLock.count)),stat('Base lock pin diameter',r.morph.baseLock.pins[0].pinDiameterMm.toFixed(2)+' mm'));if(r.morph?.baseAlignment)el.append(stat('Morph base alignment dowels',String(r.morph.baseAlignment.count)),stat('Alignment socket depth',r.morph.baseAlignment.pins[0].socketDepthMm.toFixed(2)+' mm'));if(r.morph?.baseMounts?.length)el.append(stat('Morph base bolts',r.morph.baseMounts.length+' × Ø'+r.morph.baseMounts[0].holeDiameter.toFixed(2)+' mm'),stat('Bolt grip length',r.morph.baseMounts[0].gripLength.toFixed(2)+' mm'));if(r.morph?.keeperCount)el.append(stat('Removable keeper pins',String(r.morph.keeperCount)));if(r.morph?.clips?.length)el.append(stat('Removable clips',String(r.morph.clips.length)),stat('Clip radial clearance',r.morph.clipGeometry.clearance.toFixed(2)+' mm'));if(r.morph?.referenceStatus==='omitted')el.append(stat('Silicone reference','Explicitly omitted'));if(r.morph?.algorithm)el.append(stat('Morph surface',r.morph.algorithm==='rounded-field'?'Rounded level-set':r.morph.algorithm==='concave-slabs'?'Detailed stepped':'Smooth convex'));if(r.morph?.roundedPaddingMm!=null)el.append(stat('Rounding allowance',r.morph.roundedPaddingMm.toFixed(2)+' mm'),stat('Stepped reference capacity',r.morph.roundedReferenceMl.toFixed(1)+' ml'));if(r.morph?.gridMm!=null)el.append(stat('Actual detail grid',r.morph.gridMm.toFixed(2)+' mm'));if(r.morph)el.append(stat('Morph bands',String(r.morph.bands)),stat('Actual slice spacing',r.morph.stepMm.toFixed(2)+' mm'),stat('Gross cavity capacity',r.morph.grossCavityMl.toFixed(1)+' ml'),stat('Rectangular gross capacity',r.morph.baselineGrossMl.toFixed(1)+' ml'),stat('Gross volume saving',r.morph.grossSavingsPercent.toFixed(1)+'%'));if(r.tray)el.append(stat('Flat seating area',r.tray.flatContactMm2.toFixed(1)+' mm²'),stat('Seating footprint',r.tray.seatingPercent.toFixed(1)+'%'),stat('Gross cavity capacity',r.tray.grossCavityMl.toFixed(1)+' ml'),stat('Rectangular gross capacity',r.tray.baselineGrossMl.toFixed(1)+' ml'),stat('Gross volume saving',r.tray.grossSavingsPercent.toFixed(1)+'%'),stat('Projection cell',r.tray.resolutionMm.toFixed(2)+' mm'));if(r.profile)el.append(stat('Gross cavity capacity',r.profile.grossCavityMl.toFixed(1)+' ml'),stat('Rectangular gross capacity',r.profile.baselineGrossMl.toFixed(1)+' ml'),stat('Gross volume saving',r.profile.grossSavingsPercent.toFixed(1)+'%'),stat('Projection cell',r.profile.resolutionMm.toFixed(2)+' mm'),stat('Bolt ears',String(r.profile.flanges.length)));if(r.adapted)el.append(stat('Basic box silicone (body)',r.adapted.baselineBoxMl.toFixed(1)+' ml'),stat('Adapted silicone (body)',r.adapted.bodyMl.toFixed(1)+' ml'),stat('Body volume saving',r.adapted.savingsPercent.toFixed(1)+'%'),stat('Offset kernel max excess',r.adapted.kernelMaxExcess.toFixed(2)+' mm'));if(r.coreSupport)el.append(stat('Bridge gap',r.coreSupport.bridgeGap.toFixed(1)+' mm'),stat('Pin clearance',r.coreSupport.socketClearance.toFixed(2)+' mm'));if(r.printBed?.status==='ready')el.append(stat('Print-bed pieces',String(r.printBed.pieceCount)),stat('Print-bed cuts',String(r.printBed.cutCount)),stat('Alignment dowels',String((r.printBed.joints||[]).reduce((n,j)=>n+j.pins.length,0))),stat('Usable print volume',mm(r.printBed.usableMm)));if(r.printBed?.status==='unavailable')el.append(stat('Print-bed package unavailable',r.printBed.reason));if(r.autoVents)el.append(stat('Automatic air vents',r.autoVents.placed+' / '+r.autoVents.requested+' placed'),stat('Nearby sampled high points',r.autoVents.nearChannelPeakSamples+' / '+r.autoVents.peakSamples));if(r.channels?.some(c=>c.shape==='angled'))el.append(stat('Angled pour outlet',r.channels.filter(c=>c.shape==='angled').map(c=>c.outletXmm.toFixed(2)+', '+c.outletYmm.toFixed(2)+' mm').join(' / ')));if(r.channels?.filter(c=>c.kind==='pour').length>1)el.append(stat('Pour inlets',String(r.channels.filter(c=>c.kind==='pour').length)));const pour=r.channels?.find(c=>c.kind==='pour'&&c.shape==='funnel');if(pour)el.append(stat('Pour funnel opening','Ø'+(pour.outletRadiusMm*2).toFixed(2)+' mm'),stat('Pour funnel depth',pour.funnelDepthMm.toFixed(2)+' mm'));if(r.channels?.length)el.append(stat('Channels',r.channels.length+' ('+r.channels.map(c=>c.kind).join(' + ')+')'));const w=document.createElement('div');w.className='warning';w.textContent=r.warning;el.append(w);}
function outputButton(label,fn){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);$('exports').append(b);}
function showQuality(){
  if(!raw||!quality)return;
  const r=quality,info=$('modelinfo'),strong=document.createElement('strong');
  strong.textContent=sourceName+(repairReport?' (repair candidate)':'');
  info.replaceChildren(strong,document.createTextNode(r.triangles.toLocaleString()+' triangles · Raw: '+r.dimensions.map(x=>Number(x).toFixed(3)).join(' × ')),document.createElement('br'),document.createTextNode(r.closed?'Basic closed-solid checks passed.':'Open / invalid solid · '+r.boundary+' boundary, '+r.nonmanifold+' non-manifold, '+r.winding+' winding errors.'));
  $('repairPanel').hidden=false;
  $('restore').hidden=!repairReport;$('downloadRepair').hidden=!repairReport;
  showSize();showWorkflow();
}
function showSize(){
  updateShrinkageInfo();if(!raw)return;
  try{
    const p=transform(raw,{...values(true,true),mode:'open'});
    $('sizeinfo').textContent=unitConfirmed()?'Physical size: '+mm(bounds(p).size)+' · Source unit: '+$('unit').value:'Unconfirmed preview: '+mm(bounds(p).size)+' if source is mm. Choose the actual STL unit.';
    $('unitPanel').classList.toggle('unit-pending',!unitConfirmed());
  }catch(e){$('sizeinfo').textContent=e.message;}
}
function updateShrinkageInfo(){
 const el=$('shrinkageInfo');
 try{
   const s=values(true,true),p=shrinkagePlan(s);checkShrinkageWorkflow(s);
   if(!p.active){el.textContent='No shrinkage compensation.';return;}
   if(!raw){el.textContent='Import a model to calculate compensated dimensions.';return;}
   const size=bounds(transform(raw,{...s,mode:'open'})).size;
   el.textContent='Target: '+mm(size.map(v=>v/p.factor))+' · Compensated: '+mm(size)+' · Scale factor: '+p.factor.toFixed(5);
 }catch(e){el.textContent=e.message;}
}
function refreshModel(){
  clearMolds();$('showMaster').checked=true;showModel(transform(raw,{...values(true,true),mode:'open'}));fit();showQuality();syncDesignHistory();
}
async function openBuffer(buffer,name,knownUnit=''){
  const obj=/\.obj$/i.test(name),svg=/\.svg$/i.test(name);
  const svgOptions=svg?{widthMm:Number($('svgWidth').value),thicknessMm:Number($('svgThickness').value)}:null;
  lock(true);message(svg?'Extruding SVG locally…':obj?'Reading OBJ…':'Reading STL…');clearMolds();raw=null;original=null;quality=null;originalQuality=null;repairReport=null;currentUnitKey=null;
  clearRelease();clearSuggestion();clearDefects();remove(master);master=null;updateSection();$('empty').hidden=false;$('repairPanel').hidden=true;$('repairInfo').textContent='';$('modelinfo').textContent='Reading model…';
  $('unit').value='';$('sizeinfo').textContent='Choose source unit after importing.';$('unitPanel').classList.add('unit-pending');$('scale').value='1';$('siliconeShrinkPct').value='0';$('castShrinkPct').value='0';for(const k of ['rx','ry','rz'])$(k).value='0';$('envelope').checked=false;
  try{
    if(buffer.byteLength>100_000_000)throw Error('Model exceeds 100 MB.');
    let p;if(svg){const shapes=readSvg(buffer);const r=await task('svgSolid',null,{...svgOptions,shapes});p=r.positions;knownUnit='mm';}else if(obj)p=parseObj(buffer);else{const g=loader.parse(buffer);try{p=new Float32Array(g.attributes.position.array);}finally{g.dispose();}}bounds(p);
    currentUnitKey=knownUnit?null:await fileUnitKey(buffer);
    $('unit').value=knownUnit||readUnit(currentUnitKey,unitStorage());
    raw=p;original=p;sourceName=name;$('showMaster').checked=true;showModel(transform(raw,{...defaults,scale:unitFactor($('unit').value||'mm'),mode:'open'}));fit();
    message('Model displayed. Checking topology locally…');
    const {report:r}=await task('inspect',raw);quality=r;originalQuality=r;showQuality();
    message((r.closed?'Model loaded.':'Model displayed. Try mesh repair, or use box-only for a container without a silicone estimate.')+(unitConfirmed()?' Check physical size before generation.':' Select the STL source unit before generation or repair.'));
  }catch(e){message(e.message,true);raw=null;original=null;quality=null;remove(master);master=null;$('empty').hidden=false;$('modelinfo').textContent='No valid model loaded.';$('repairPanel').hidden=true;}
  finally{lock(false);}
}
$('showDefects').addEventListener('click',async()=>{
 if(!raw||!master||busy)return;
 if(defectOverlay.length||$('defectInfo').textContent){clearDefects();return;}
 lock(true);message('Locating mesh defects locally…');
 try{
   const r=await task('defects',master.geometry.attributes.position.array);
   for(const [key,color] of [['boundary',0xe74237],['nonmanifold',0xf3a12c],['winding',0xaf4cff]]){
     if(!r.lines[key].length)continue;
     const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(r.lines[key],3));
     const material=new THREE.LineBasicMaterial({color,depthTest:false,depthWrite:false});
     const line=new THREE.LineSegments(geometry,material);line.renderOrder=10;scene.add(line);defectOverlay.push(line);
   }
   $('showMaster').checked=true;updateVisibility();
   $('defectInfo').textContent='Red: '+r.counts.boundary+' open edges · Orange: '+r.counts.nonmanifold+' non-manifold · Purple: '+r.counts.winding+' winding. '+(r.truncated?'Overlay capped at 50,000 edges per category. ':'')+'No geometry changed.';
   defectRegions=r.regions||[];
   $('defectRegions').hidden=!defectRegions.length;
   $('defectRegion').replaceChildren(...defectRegions.map(g=>new Option('Region '+g.id+' · '+g.edges+' defect edges',String(g.id))));
   $('defectInfo').textContent+=' '+r.regionCount+' edge-connected regions.'+(r.regionsTruncated?' Showing the 50 largest.':'');
   describeRegion();
   $('showDefects').textContent='Hide mesh defects';
   message('Mesh defect overlay ready. Red/open, orange/non-manifold, purple/winding.');
 }catch(e){clearDefects();message(e.message,true);}finally{lock(false);}
});
function clearRelease(){
 if(releaseOverlay){releaseOverlay.removeFromParent();releaseOverlay.geometry.dispose();releaseOverlay.material.dispose();releaseOverlay=null;}
 $('releaseInfo').textContent='';$('clearRelease').hidden=true;invalidate();
}
$('clearRelease').addEventListener('click',clearRelease);
for(const id of ['releaseDirection','releaseDraft'])$(id).addEventListener('change',clearRelease);
$('analyzeRelease').addEventListener('click',async()=>{
 if(busy||!master||!quality?.closed||!unitConfirmed())return;
 clearRelease();lock(true);message('Analyzing demolding direction locally…');
 try{
   const draft=$('releaseDraft').value.trim();if(!draft)throw Error('Enter a draft threshold.');
   const result=await task('releaseAnalysis',master.geometry.attributes.position.array,{direction:$('releaseDirection').value,draftDeg:Number(draft)}),r=result.report;
   if(result.positions.length){
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
     const mat=new THREE.MeshBasicMaterial({color:0xe74237,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
     releaseOverlay=new THREE.Mesh(g,mat);releaseOverlay.renderOrder=5;master.add(releaseOverlay);
   }
   $('showMaster').checked=true;if(voxelPreview){remove(voxelPreview);voxelPreview=null;$('voxelCompare').textContent='Toggle candidate preview';}updateVisibility();
   $('releaseInfo').textContent=r.direction+' · Back-facing area: '+r.backFacingAreaPercent.toFixed(1)+'% · Low-draft area: '+r.lowDraftAreaPercent.toFixed(1)+'% · Occluded forward samples: '+r.occludedSamples+' / '+r.sampledFaces+'. '+(r.sampledFaces<r.forwardFaces?'Only a bounded subset was tested. ':'')+'No release certification; model unchanged.';
   $('clearRelease').hidden=false;message('Directional release screening completed. Inspect red sampled faces and compare directions.');
 }catch(e){clearRelease();message(e.message,true);}finally{lock(false);}
});
function selectedRegion(){return defectRegions.find(r=>r.id===Number($('defectRegion').value));}
function describeRegion(){
 const g=selectedRegion();$('regionInfo').textContent=g?'Open: '+g.counts.boundary+' · Non-manifold: '+g.counts.nonmanifold+' · Winding: '+g.counts.winding+' · Bounds: '+g.hi.map((v,k)=>(v-g.lo[k]).toFixed(2)).join(' × ')+(unitConfirmed()?' mm':' preview units'):'';
}
$('defectRegion').addEventListener('change',describeRegion);
$('focusDefect').addEventListener('click',()=>{
 const g=selectedRegion();if(!g||!master||busy)return;
 const lo=new THREE.Vector3(...g.lo),hi=new THREE.Vector3(...g.hi),center=lo.clone().add(hi).multiplyScalar(.5).add(master.position);
 const radius=Math.max(hi.distanceTo(lo)/2,master.geometry.boundingBox.getSize(new THREE.Vector3()).length()*.015,.01);
 const dir=camera.position.clone().sub(controls.target).normalize();if(dir.lengthSq()<.5)dir.set(1,-1,.85).normalize();
 const dist=radius/Math.sin(THREE.MathUtils.degToRad(camera.fov/2))*1.2/Math.min(1,camera.aspect);
 camera.position.copy(center).addScaledVector(dir,dist);controls.target.copy(center);
 camera.near=Math.max(.001,dist/10000);camera.updateProjectionMatrix();controls.update();invalidate();
 message('Focused defect region '+g.id+'. Use Fit to return to the whole model.');
});
$('voxelBuild').addEventListener('click',async()=>{
 if(!raw||busy||!unitConfirmed())return;
 clearSuggestion();updateVisibility();lock(true);message('Reconstructing voxel candidate locally…');
 try{
   const factor=values().scale*shrinkagePlan(values()).factor;
   const result=await task('voxelRemesh',raw,{factor,gridMm:Number($('voxelGrid').value),closeSteps:Number($('voxelClosing').value)});
   pendingVoxel=result;const v=result.report.voxel;
   $('voxelInfo').textContent='Kernel accepted approximate solid. '+result.report.after.triangles.toLocaleString()+' triangles · Grid '+v.gridMm.toFixed(2)+' mm · Bounds shift '+v.boundsShiftMm.toFixed(3)+' mm · Export simplification '+v.exportSimplifyMm.toFixed(3)+' mm.\nSource raster beyond 2 cells: '+v.sourceToCandidate.farPercent.toFixed(2)+'% · Candidate raster beyond 2 cells: '+v.candidateToSource.farPercent.toFixed(2)+'%.\nApproximate volume: '+v.volumeMl.toFixed(2)+' ml. Preview and inspect details before applying. Current mesh unchanged.';
   $('voxelCompare').hidden=false;$('voxelApply').hidden=false;
   message('Voxel candidate ready. Compare the preview before applying.');
 }catch(e){$('voxelInfo').textContent=e.message;message(e.message,true);}finally{lock(false);}
});
$('optimizeBuild').addEventListener('click',async()=>{
 if(!raw||busy||!unitConfirmed()||!quality?.closed)return;
 clearSuggestion();updateVisibility();lock(true);message('Optimizing current closed solid locally…');
 try{
   const factor=values().scale*shrinkagePlan(values()).factor;
   const r=await task('optimizeSolid',raw,{factor,toleranceMm:Number($('optimizeTolerance').value)});
   pendingVoxel=r;const v=r.report.optimization;
   $('voxelInfo').textContent='Optimized closed candidate: '+r.report.before.triangles.toLocaleString()+' → '+r.report.after.triangles.toLocaleString()+' triangles ('+v.reductionPercent.toFixed(1)+'% reduction).\nSymmetric solid volume change: '+v.changedPercent.toFixed(3)+'% · Bounds shift: '+v.boundsShiftMm.toFixed(3)+' mm · Collinear refaces: '+v.collinearRefaces+'.\nSampled surface deviation (max / directional P95): '+v.surface.maxMm.toFixed(3)+' / '+Math.max(v.surface.sourceToCandidate.p95Mm,v.surface.candidateToSource.p95Mm).toFixed(3)+' mm · Limit '+v.surfaceLimitMm.toFixed(3)+' mm. '+(v.surface.sourceToCandidate.samples+v.surface.candidateToSource.samples).toLocaleString()+' samples; unsampled features are not certified.\n'+(v.withinMorphTriangleLimit?'Within all Morph triangle limits; generation is not guaranteed.':v.withinSmoothMorphTriangleLimit?'Within Smooth Morph limit only.':'Still exceeds Morph triangle limits.')+' Current mesh unchanged. Inspect surface details.';
   $('voxelCompare').hidden=false;$('voxelApply').hidden=false;$('voxelApply').textContent='Apply optimized candidate';
   message('Optimized candidate ready. Compare before applying.');
 }catch(e){$('voxelInfo').textContent=e.message;message(e.message,true);}finally{lock(false);}
});
$('brandBuild').addEventListener('click',()=>{if(!busy&&raw&&unitConfirmed()&&quality?.closed)$('brandFile').click();});
$('brandFile').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file||busy||!raw||!unitConfirmed()||!quality?.closed)return;
 clearSuggestion();updateVisibility();lock(true);message('Building logo marking locally…');
 try{
   const s=values();
   if([s.rx,s.ry,s.rz].some(v=>Math.abs(v)>1e-8))throw Error('Reset model rotation to zero before marking.');
   if(file.size>1000000||!/\.svg$/i.test(file.name))throw Error('Choose a filled SVG file up to 1 MB.');
   const shapes=readSvg(await file.arrayBuffer());
   const r=await task('brandMaster',raw,{shapes,kind:$('brandKind').value,widthMm:Number($('brandWidth').value),depthMm:Number($('brandDepth').value),xMm:Number($('brandX').value),yMm:Number($('brandY').value),factor:s.scale*shrinkagePlan(s).factor});
   pendingVoxel=r;const b=r.report.branding;
   $('brandInfo').textContent='Marked model candidate: '+b.changedMl.toFixed(3)+' ml changed. Current model unchanged. Preview and apply explicitly.';
   $('brandCompare').hidden=false;$('brandApply').hidden=false;message('Logo marking candidate ready.');
 }catch(e){$('brandInfo').textContent=e.message;message(e.message,true);}finally{lock(false);}
});
$('brandCompare').addEventListener('click',()=>{if(pendingVoxel?.report.branding)$('voxelCompare').click();});
$('brandApply').addEventListener('click',()=>{if(pendingVoxel?.report.branding)$('voxelApply').click();});
for(const id of ['brandKind','brandWidth','brandDepth','brandX','brandY'])$(id).addEventListener('change',()=>{if(pendingVoxel?.report.branding){clearVoxel();updateVisibility();lock(false);}});
$('voxelCompare').addEventListener('click',()=>{
 if(!pendingVoxel||busy)return;
 if(voxelPreview){remove(voxelPreview);voxelPreview=null;$('voxelCompare').textContent='Toggle candidate preview';}
 else{
   // Recenter each preview using the normal display transform. The report
   // records source-coordinate bounds shift separately.
   const s=values(true,true),p=transform(pendingVoxel.positions,{...s,mode:'open'});
   // Normal display recenters each mesh; report explicitly discloses this.
   voxelPreview=meshOf(p,0xb18a54);scene.add(voxelPreview);
   $('voxelCompare').textContent='Return to current mesh';
 }
 updateVisibility();invalidate();
 if(pendingVoxel.report.branding){$('brandCompare').textContent=voxelPreview?'Return to current mesh':'Preview marked model';message(voxelPreview?'Showing marked model preview (not applied).':'Showing current mesh.');}else message(voxelPreview?'Showing recentered '+(pendingVoxel.report.optimization?'optimized':'voxel')+' preview (not applied).':'Showing current mesh.');
});
$('voxelApply').addEventListener('click',()=>{
 if(!pendingVoxel||busy)return;
 const r=pendingVoxel;raw=r.positions;quality=r.report.after;repairReport=r.report;
 $('envelope').checked=false;refreshModel();
 $('repairInfo').textContent=r.report.branding?'Logo marking applied. Original remains available.':r.report.optimization?'Applied optimized candidate · '+r.report.optimization.reductionPercent.toFixed(1)+'% fewer triangles · Kernel accepted candidate. Inspect details. Original remains available.':'Applied approximate voxel candidate · Grid '+r.report.voxel.gridMm+' mm · Kernel accepted candidate. Inspect thin features, cavities and logos. Original remains available.';
 message(r.report.branding?'Logo marking applied. Generate the mold again.':r.report.optimization?'Optimized candidate applied. Inspect before generating.':'Voxel candidate applied. Inspect before generating.');lock(false);
});
for(const id of ['voxelGrid','voxelClosing','optimizeTolerance'])$(id).addEventListener('change',()=>{clearVoxel();updateVisibility();lock(false);invalidate();});
$('suggestRepair').addEventListener('click',async()=>{
 if(!original||busy||!unitConfirmed())return;
 clearSuggestion();lock(true);message('Comparing local repair profiles…');
 try{
   const factor=values().scale*shrinkagePlan(values()).factor;
   const result=await task('suggestRepair',original,{current:raw,factor});
   const r=result.report,selected=r.selected,lines=r.attempts.map(a=>a.name+': '+(a.error?'not available':a.after.boundary+' open / '+a.after.nonmanifold+' non-manifold / '+a.after.winding+' winding / '+a.after.degenerate+' degenerate'+(a.kernelValidated?' · kernel accepted':'')+(a.eligible?'':' · not an improvement')));
   $('suggestionInfo').textContent=lines.join('\n')+'\n'+(selected?'Suggested: '+selected.profile+' · Weld '+selected.weldMm.toFixed(4)+' mm · Seam '+selected.seamMm.toFixed(4)+' mm · Hole '+selected.holeMm.toFixed(3)+' mm. No geometry changed. Review detail after applying.':'No eligible improvement over the current model. No geometry changed.');
   if(selected&&result.positions){pendingRepair={positions:result.positions,selected};$('applySuggestion').hidden=false;}
   message(selected?'Repair suggestion ready. Apply only if you want to inspect it.':'No eligible repair improvement found.');
 }catch(e){message(e.message,true);}finally{lock(false);}
});
$('applySuggestion').addEventListener('click',()=>{
 if(!pendingRepair||busy)return;
 const {positions,selected}=pendingRepair;raw=positions;quality=selected.repair.after;repairReport=selected.repair;
 $('envelope').checked=false;refreshModel();
 $('repairInfo').textContent='Applied suggestion: '+selected.profile+' · Open edges: '+quality.boundary+' · Non-manifold: '+quality.nonmanifold+' · Winding: '+quality.winding+' · Degenerate: '+quality.degenerate+'\n'+(repairReport.kernelValidated?'Solid kernel accepted candidate.':'Not validated as a solid.')+' Inspect surface detail. Original remains available.';
 message('Suggested repair candidate applied. Inspect before generating.');lock(false);
});
$('unit').addEventListener('change',()=>{if(!raw)return;try{refreshModel();saveUnit(currentUnitKey,$('unit').value,unitStorage());message(unitConfirmed()?'Source unit confirmed. Check physical size; generate again.':'Source unit not confirmed. Select a unit before generating.');}catch(e){message(e.message,true);}finally{lock(false);recordDesignHistory();}});
$('repair').addEventListener('click',async()=>{
  if(!original||busy)return;
  try{
    clearSuggestion();const mmTol=Number($('repairTolerance').value),factor=values().scale*shrinkagePlan(values()).factor;
    if($('repairTolerance').value.trim()===''||!Number.isFinite(mmTol)||mmTol<0||mmTol>.5)throw Error('Choose a weld tolerance from 0 to 0.5 mm.');
    lock(true);clearMolds();message('Repairing original mesh locally…');
    const holeDiameter=$('patchHoles').checked?Number($('holeDiameter').value):0;
    if($('patchHoles').checked&&(!Number.isFinite(holeDiameter)||holeDiameter<.05||holeDiameter>2))throw Error('Choose a maximum hole diameter of 0.05–2 mm.');
    const seamTolerance=$('stitchSeams').checked?Number($('seamTolerance').value):0;
    if($('stitchSeams').checked&&(!Number.isFinite(seamTolerance)||seamTolerance<.0001||seamTolerance>.01))throw Error('Choose a seam deviation limit of 0.0001–0.01 mm.');
    const result=await task('repair',original,{tolerance:mmTol/factor,maxHoleDiameter:holeDiameter/factor,seamTolerance:seamTolerance/factor,concaveHoles:$('concaveHoles').checked});
    raw=result.positions;quality=result.report.after;repairReport=result.report;refreshModel();
    const r=repairReport,b=r.before,a=r.after;
    $('repairInfo').textContent='Boundary edges: '+b.boundary+' → '+a.boundary+'\nNon-manifold edges: '+b.nonmanifold+' → '+a.nonmanifold+'\nWelded vertices: '+r.welded+' · Max move: '+(r.maxMove*factor).toFixed(5)+' mm\nDuplicates removed: '+r.duplicates+' · Degenerate faces: '+r.degenerate+'\n'+(r.seams?'T-junction seams stitched: '+r.seams.stitched+' · Max edge deviation: '+(r.seams.maxDeviation*factor).toFixed(6)+' mm'+(r.seams.accepted?'':' · Candidate rejected; previous mesh retained')+'\n':'')+(r.holes?'Small holes patched: '+r.holes.patched+' · Concave loops: '+(r.holes.concavePatched||0)+' · Rejected topology: '+(r.holes.skipped.topology||0)+' · Added faces: '+r.holes.addedTriangles+' · Remaining boundary components may require manual CAD repair.\n':'')+(r.kernelValidated?'Solid kernel accepted candidate. Inspect detail before using.':'Not validated as a solid. Silhouette and vessel filler workflows may remain available; large holes need source CAD repair.');
    $('envelope').checked=false;
    message(r.kernelValidated?'Repair candidate accepted by solid kernel. Inspect before generating.':'Repair candidate still invalid. Original remains available.');
  }catch(e){message(e.message,true);}finally{lock(false);}
});
$('restore').addEventListener('click',()=>{if(!original||busy)return;raw=original;quality=originalQuality;repairReport=null;$('repairInfo').textContent='';$('envelope').checked=false;try{refreshModel();message('Original STL restored.');}catch(e){message(e.message,true);}});
$('downloadRepair').addEventListener('click',()=>{if(!repairReport)return;try{exportPart({name:'repair-candidate-mm',positions:transform(raw,{...values(),mode:'open'})});}catch(e){message(e.message,true);}});
$('gridVisible').addEventListener('change',()=>{grid.visible=$('gridVisible').checked;axes.visible=$('gridVisible').checked;invalidate();});
$('saveProject').addEventListener('click',()=>{
  if(!raw||busy)return;
  try{
    const data=encodeProject({source:sourceName,unit:$('unit').value,settings:values(false),original,candidate:repairReport?raw:null});
    const filename=sourceName.replace(/\.(stl|obj|svg)$/i,'').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100)||'mold';
    download(filename+'.moldstudio',data,'application/octet-stream');
    message('Project saved locally. Generated molds can be recreated from its settings.');
  }catch(e){message(e.message,true);}
});
$('openProject').addEventListener('click',()=>{if(!busy)$('projectFile').click();});
$('projectFile').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||busy)return;
  lock(true);message('Opening local project…');
  try{
    if(file.size>maxProjectBytes)throw Error('Project exceeds the file size limit.');
    const project=decodeProject(await file.arrayBuffer());
    const oq=(await task('inspect',project.original)).report;
    const q=project.candidate?(await task('inspect',project.candidate)).report:oq;
    // Do not replace the current scene until validation and inspection succeed.
    const next=project.candidate||project.original;
    const positioned=transform(next,{...project.effective,mode:'open'});
    clearMolds();
    original=project.original;raw=next;originalQuality=oq;quality=q;sourceName=project.source;currentUnitKey=null;
    repairReport=project.candidate?{restored:true}:null;
    $('unit').value=project.unit;
    for(const [key,val] of Object.entries(project.settings)){
      const el=$(key);if(!el)continue;
      if(el.type==='checkbox')el.checked=val;else el.value=String(val);
    }
    $('repairInfo').textContent=repairReport?'Saved repair candidate reopened. Topology rechecked; solid kernel will validate again during generation.':'';
    $('sectionEnabled').checked=false;$('showMaster').checked=true;
    showModel(positioned);fit();showQuality();modeUI();
    message('Project opened. Generate mold to recreate the saved configuration.');
  }catch(err){message('Project could not be opened: '+err.message,true);}finally{lock(false);}
});
async function fileOpen(file){if(!file||busy)return;if(!/\.(stl|obj|svg)$/i.test(file.name)){message('Choose an STL, OBJ or SVG file.',true);return;}if(/\.svg$/i.test(file.name)&&file.size>1000000){message('SVG exceeds 1 MB.',true);return;}if(file.size>100_000_000){message('Model exceeds 100 MB.',true);return;}try{await openBuffer(await file.arrayBuffer(),file.name);}catch(e){message(e.message,true);}}
$('file').addEventListener('change',e=>{fileOpen(e.target.files[0]);e.target.value='';});
const drop=$('drop');drop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click();}});for(const n of ['dragenter','dragover'])drop.addEventListener(n,e=>{e.preventDefault();drop.classList.add('drag');});for(const n of ['dragleave','drop'])drop.addEventListener(n,e=>{e.preventDefault();drop.classList.remove('drag');});drop.addEventListener('drop',e=>fileOpen(e.dataTransfer.files[0]));
$('sample').addEventListener('click',async()=>{if(busy)return;const g=new THREE.BoxGeometry(50,40,65),m=new THREE.Mesh(g);const data=exporter.parse(m,{binary:true});g.dispose();m.material.dispose();await openBuffer(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'Sample master.stl','mm');});
$('sampleJar').addEventListener('click',async()=>{
 if(busy)return;
 lock(true);message('Creating hollow vessel sample…');
 try{
   const result=await task('sampleJar',null,{});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
   g.computeVertexNormals();const m=new THREE.Mesh(g),data=exporter.parse(m,{binary:true});g.dispose();m.material.dispose();
   await openBuffer(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'Sample hollow vessel.stl','mm');
   $('mode').value='core';modeUI();resetDesignHistory();
 }catch(e){message(e.message,true);}finally{lock(false);}
});
$('sampleVessel').addEventListener('click',async()=>{
 if(busy)return;
 lock(true);message('Creating silicone filler sample…');
 try{
   const result=await task('sampleJar',null,{});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
   g.computeVertexNormals();const m=new THREE.Mesh(g),data=exporter.parse(m,{binary:true});g.dispose();m.material.dispose();
   await openBuffer(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'Sample hollow vessel.stl','mm');
   $('mode').value='vessel';$('bottom').value='5';modeUI();resetDesignHistory();
 }catch(e){message(e.message,true);}finally{lock(false);}
});
$('sampleAdapted').addEventListener('click',async()=>{
 if(busy)return;
 lock(true);message('Creating adapted tooling sample…');
 try{
   const result=await task('sampleAdapted',null,{});
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(result.positions,3));
   g.computeVertexNormals();const m=new THREE.Mesh(g),data=exporter.parse(m,{binary:true});g.dispose();m.material.dispose();
   await openBuffer(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'Sample adapted master.stl','mm');
   $('mode').value='adapted';modeUI();resetDesignHistory();
 }catch(e){message(e.message,true);}finally{lock(false);}
});
$('apply').addEventListener('click',()=>{try{clearMolds();showModel(transform(raw,{...values(),mode:'open'}));fit();showQuality();recordDesignHistory();message('Orientation applied. Generate the mold.');}catch(e){message(e.message,true);}});
function renderExports(result,report){
 if(generated!==result)return;
 $('exports').replaceChildren();for(const p of result.parts)outputButton('Download '+p.name+'.stl'+(p.role==='reference'?' (reference only)':''),()=>exportPart(p));if(result.report.multiCavity)outputButton('Download master layout STL',()=>{if(generated===result)exportPart({name:'master-layout',positions:result.master});});else if(result.report.shrinkage)outputButton('Download compensated model STL',()=>{if(generated===result)exportPart({name:'compensated-model',positions:result.master});});outputButton('Download report.json',()=>download('mold-report.json',JSON.stringify(report,null,2),'application/json'));outputButton('Download assembly ZIP',()=>exportAssembly(result,report));$('exports').lastElementChild.classList.add('package-download');if(result.printBedParts){outputButton('Download print-bed ZIP',()=>exportPrintBed(result,report));$('exports').lastElementChild.classList.add('package-download');}
}
$('reviewBase').addEventListener('click',()=>{
 if(busy||!pendingEditExport||generated!==pendingEditExport.result)return;
 const i=generated.parts.findIndex(p=>p.name===generated.report.baseEdit.part);
 if(i<0)return;$('partSelect').value=String(i);$('showMold').checked=true;$('showMaster').checked=false;$('explode').checked=false;$('transparent').checked=false;updateVisibility();fit();
});
$('confirmEdit').addEventListener('click',()=>{
 if(busy||!pendingEditExport||generated!==pendingEditExport.result)return;
 const {result,report}=pendingEditExport;pendingEditExport=null;$('editReview').hidden=true;renderExports(result,{...report,designReviewed:true});message('Edited design confirmed. Inspect and export the STL parts.');
});
$('generate').addEventListener('click',async()=>{if(!raw||busy||!unitConfirmed())return;try{const input=values();checkShrinkageWorkflow(input);lock(true);clearMolds();message('Generating mold locally…');generated=await task('generate',raw,input);showModel(generated.master);for(const [i,p] of generated.parts.entries()){const m=meshOf(p.positions,p.role==='reference'?(p.name.startsWith('morph-silicone-region-')?[0xe1ae64,0x83a6d8,0xb19bd6,0x7cb99c][Number(p.name.split('-').at(-1))-1]:0xe1ae64):p.purpose==='temporary-divider'?0xf0f0eb:p.name.startsWith('morph-keeper-')?0xe1ae64:p.name.startsWith('morph-clip-')?0xf5f2e9:i===0?0x2a9fa6:0x9c9ad0);molds.push(m);scene.add(m);}resetPartSelector();resetMoveTargets();if(input.mode!=='box'&&input.mode!=='adapted'&&input.mode!=='profile'&&input.mode!=='vessel'&&input.mode!=='morph'&&input.mode!=='mother'&&input.mode!=='ceramic'&&input.mode!=='tray'&&input.mode!=='skin'){$('showMaster').checked=false;$('transparent').checked=false;}else{$('showMaster').checked=true;$('transparent').checked=true;}$('explode').checked=input.mode!=='box'&&input.mode!=='adapted'&&input.mode!=='profile'&&input.mode!=='vessel'&&input.mode!=='morph'&&input.mode!=='mother'&&input.mode!=='ceramic'&&input.mode!=='tray'&&input.mode!=='skin'&&generated.parts.length>1;$('showMold').checked=true;updateVisibility();fit();renderReport(generated.report);const result=generated;const report={source:sourceName,sourceUnit:$('unit').value,repairCandidate:!!repairReport,repairSummary:repairReport?.branding?{branding:repairReport.branding}:repairReport?.optimization?{optimization:repairReport.optimization}:repairReport?.voxel?{voxel:repairReport.voxel}:null,settings:input,...result.report};if(result.report.baseEdit){pendingEditExport={result,report};$('editReview').hidden=false;}else renderExports(result,report);message(result.report.baseEdit?'Mold generated. Review and confirm the edited design before exporting.':'Mold generated. Inspect and export the STL parts.');}catch(e){message(e.message,true);}finally{lock(false);}});
for(const n of ['showMaster','showMold','transparent','explode','partSelect'])$(n).addEventListener('change',updateVisibility);
for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>fit(b.dataset.view));$('fit').addEventListener('click',()=>fit());
$('mode').addEventListener('change',()=>{if($('mode').value==='vessel'&&Number($('bottom').value)<2)$('bottom').value='5';clearMolds();modeUI();updateShrinkageInfo();recordDesignHistory();});
for(const e of document.querySelectorAll('aside input[type=number]:not(#repairTolerance):not(#holeDiameter):not(#seamTolerance):not(#voxelGrid):not(#optimizeTolerance):not(#releaseDraft):not(#svgWidth):not(#svgThickness):not(#brandWidth):not(#brandDepth):not(#brandX):not(#brandY), #shape, #motherFixtures, #reuseBox, #multiEnabled, #baseTabEnabled, #baseTabSide, #pourShape, #secondPour, #autoVentStrategy, #autoVentGrid, #envelope, #fillerAdaptive, #vesselSupports, #profileBolts, #vesselMounts, #vesselGasket, #vesselSeamBolts, #vesselSeamGasket,  #morphClips, #morphClipKeepers, #morphDetail, #siliconeAxis, #siliconeKeys, #morphBaseBolts, #morphBaseAlignment, #morphBaseLock, #morphBaseGasket, #morphSeamGasket, #morphReference, #autoVents, #printBedEnabled, #printConnectors'))e.addEventListener('change',()=>{if(e.id==='morphBaseGasket'&&!e.checked)$('morphSeamGasket').checked=false;if(['motherFixtures','reuseBox','multiEnabled','baseTabEnabled','baseTabSide','pourShape','secondPour','vesselSupports','fillerAdaptive','printConnectors','printBedEnabled','autoVents','morphClips','morphClipKeepers','morphDetail','siliconeCount','siliconeAxis','siliconeAngle','siliconeShift','siliconePlane1Shift','siliconePlane2Shift','siliconePlane3Shift','siliconePlane1Angle','siliconePlane2Angle','siliconePlane3Angle','dividerThickness','siliconeKeys','siliconeKeyCount','siliconeKeyRadius','siliconeKeyDepth','morphBaseBolts','morphBaseAlignment','morphBaseLock','morphBaseGasket','morphSeamGasket'].includes(e.id))modeUI();else updatePartingPreview();if(raw&&['scale','rx','ry','rz','siliconeShrinkPct','castShrinkPct'].includes(e.id)){try{refreshModel();message('Model dimensions updated. Generate the mold again.');}catch(err){message(err.message,true);}}else if(generated){clearMolds();message('Settings changed. Generate the mold again.');}if(['siliconeShrinkPct','castShrinkPct'].includes(e.id))updateShrinkageInfo();if(Object.hasOwn(defaults,e.id))recordDesignHistory();});
$('showParting').addEventListener('change',()=>{updatePartingPreview();invalidate();});
for(const id of ['sectionEnabled','sectionAxis','sectionFlip'])$(id).addEventListener('change',updateSection);
$('sectionPosition').addEventListener('input',updateSection);
$('undoDesign').addEventListener('click',()=>navigateDesignHistory(false));
$('redoDesign').addEventListener('click',()=>navigateDesignHistory(true));
for(const key of [...Object.keys(defaults),'unit']){const el=$(key);if(el?.type==='number')el.addEventListener('input',syncDesignHistory);}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||!(e.ctrlKey||e.metaKey)||e.repeat||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
 const key=e.key.toLowerCase(),redo=key==='y'||(key==='z'&&e.shiftKey);if(key!=='z'&&key!=='y')return;
 if($(redo?'redoDesign':'undoDesign').disabled)return;e.preventDefault();navigateDesignHistory(redo);
});
// Workspace focus is view-only; preserve all design controls and generated data.
function setWorkspaceFocus(on){
 const panel=$('designPanel'),button=$('focusWorkspace');
 $('designWorkspace').classList.toggle('focus-view',on);
 panel.inert=on;button.setAttribute('aria-expanded',String(!on));button.textContent=on?'Show design settings':'Focus view';
}
$('focusWorkspace').addEventListener('click',()=>setWorkspaceFocus(!$('designWorkspace').classList.contains('focus-view')));
for(const button of document.querySelectorAll('[data-workspace-jump]'))button.addEventListener('click',()=>{
 const target=$(button.dataset.workspaceJump);if(!target)return;
 if($('designPanel').contains(target))setWorkspaceFocus(false);
 target.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
 target.focus({preventScroll:true});
});
// Progressive disclosure only: the same inputs, values and geometry engine
// are retained in both views. The session preference is separate from projects.
const advancedKey='moldstudio.advancedWorkspace';
const expertOnly=(el)=>el?.classList.add('expert-only');
for(const id of ['svgImportPanel','sampleJar','sampleVessel','sampleAdapted','repairPanel','purposePanel','reusePanel','multiPanel','shrinkagePanel','pourShapePanel','autoVentPanel','vesselAdaptivePanel','vesselSupportPanel','vesselMountFields','baseEditPanel','printBedPanel','historyInfo','morphBasePanel','partingPanel','morphKeeperRow','morphKeeperHint','morphReferenceRow','fixtureFields','profileBolts'])expertOnly(id==='profileBolts'?$(id).closest('label'):$(id));
for(const id of ['density','pinRadius','pinHeight','pinFit','pourX','pourY','ventRadius','ventX','ventY','fillerRadius','fillerDepth','fillerX','fillerY','morphClipFit','morphClipSpacing','morphClips','morphGrid','morphStep','profileResolution','motherFixtures','motherStep'])expertOnly($(id).closest('label'));
expertOnly(document.querySelector('.workspace-nav'));
expertOnly(document.querySelector('.history-controls'));
expertOnly(document.querySelector('.project-actions')?.nextElementSibling);
expertOnly($('morphClipFit').closest('.fields'));
expertOnly($('morphReferenceRow').nextElementSibling);
expertOnly($('guideNext'));
function setAdvancedWorkspace(on){
 document.body.classList.toggle('simple-workspace',!on);
 const button=$('advancedSettings');button.setAttribute('aria-pressed',String(on));
 button.textContent=on?'Hide advanced settings':'Show advanced settings';
 try{sessionStorage.setItem(advancedKey,on?'1':'0');}catch{}
 invalidate();
}
let startAdvanced=false;try{startAdvanced=sessionStorage.getItem(advancedKey)==='1';}catch{}
$('advancedSettings').addEventListener('click',()=>setAdvancedWorkspace(document.body.classList.contains('simple-workspace')));
$('repairShortcut').addEventListener('click',()=>{setAdvancedWorkspace(true);$('repairPanel').scrollIntoView({block:'start'});$('repairTolerance').focus({preventScroll:true});});
setAdvancedWorkspace(startAdvanced);
resetPartSelector();resetMoveTargets();updateSection();modeUI();lock(false);updateShrinkageInfo();
installLocalization({root:document.documentElement,selector:$('language'),storage:unitStorage()});
