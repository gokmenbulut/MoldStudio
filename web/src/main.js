import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {bounds} from './geometry.js';
import {binaryStl} from './stl-binary.js';
import {zipParts} from './assembly-zip.js';
import {MAX_PARTS,MAX_TRIANGLES} from './automatic-mold.js';
import './style.css';
const $=id=>document.getElementById(id);
const words={
 local:['Files stay in your browser','Dosyalar tarayıcınızda kalır'],import:['Import STL','STL yükle'],choose:['Choose STL files','STL dosyalarını seç'],drag:['or drop files here','veya buraya sürükle'],unit:['Import unit','Dosya birimi'],edit:['Edit model','Modeli düzenle'],repair:['Repair mesh','Modeli onar'],solid:['Solid','Solid'],xray:['X-ray','X-ray'],cancel:['Cancel operation','İşlemi iptal et'],cancelled:['Operation cancelled.','İşlem iptal edildi.'],moldParts:['Mold parts','Kalıp parçaları'],assemble:['Assemble','Birleştir'],explode:['Explode','Parçaları ayır'],previewMove:['Preview movement only; STL assembly unchanged.','Yalnızca önizleme hareketi; indirilen STL montajı değişmez.'],removed:['Model removed.','Model silindi.'],restore:['Restore original','Orijinale dön'],move:['Move','Taşı'],rotate:['Rotate','Döndür'],resize:['Resize','Boyutlandır'],reset:['Reset','Sıfırla'],remove:['Remove','Kaldır'],generate:['Create mold','Kalıp oluştur'],auto:['Mold type and dimensions are selected automatically.','Kalıp türü ve ölçüleri otomatik belirlenir.'],top:['Top','Üst'],front:['Front','Ön'],fit:['Fit','Sığdır'],model:['Model','Model'],mold:['Mold','Kalıp'],empty:['Start with an STL','Bir STL ile başlayın'],emptyHint:['Import, edit and create your mold.','Yükleyin, düzenleyin ve kalıbınızı oluşturun.'],orbit:['Drag to orbit · Scroll to zoom','Sürükle: döndür · Tekerlek: yakınlaş'],result:['Your mold','Kalıbınız'],physical:['Print the tools, not silicone reference geometry. Check fit, release and sealing physically.','Silikon referansını değil, kalıp aparatlarını basın. Uyum, çıkarma ve sızdırmazlığı fiziksel olarak test edin.'],
 ready:['Ready — import an STL.','Hazır — STL yükleyin.'],loaded:['Model loaded.','Model yüklendi.'],changed:['Model updated. Create the mold again.','Model güncellendi. Kalıbı yeniden oluşturun.'],working:['Working locally…','Tarayıcıda işleniyor…'],generated:['Mold generated.','Kalıp oluşturuldu.'],closed:['Closed mesh','Kapalı model'],invalid:['Mesh errors detected','Model hataları bulundu'],position:['Position (mm)','Konum (mm)'],rotation:['Rotation (°)','Dönüş (°)'],scale:['Scale (%)','Ölçek (%)'],repairNone:['No non-destructive repair found. Original retained. You can create tooling without repair.','Geometriyi değiştirmeyen onarım bulunamadı. Orijinal korundu. Onarmadan kalıp oluşturabilirsiniz.'],repaired:['Repair applied. Review the result; original can be restored.','Onarım uygulandı. Sonucu inceleyin; orijinale dönebilirsiniz.'],remaining:['Repair improved the mesh, but errors remain.','Onarım modeli iyileştirdi ancak hatalar kaldı.'],approxRepair:['Approximate reconstruction','Yaklaşık hacimsel onarım'],approxConfirm:['A closed reconstruction was found. Fine details, logos and thin walls may change. Apply this approximate repair? You can restore the original.','Kapalı bir hacimsel onarım bulundu. İnce detaylar, logolar ve duvar kalınlığı değişebilir. Bu yaklaşık onarım uygulansın mı? Orijinale dönebilirsiniz.'],approxDone:['Approximate repair applied. Inspect fine details before creating the mold.','Yaklaşık onarım uygulandı. Kalıp oluşturmadan önce ince detayları kontrol edin.'],repairCancelled:['Repair cancelled. Original unchanged.','Onarım iptal edildi. Orijinal değişmedi.'],openConfirm:['Some meshes are not closed. Repair is recommended. Create printable tooling using only observed surfaces instead? Silicone volume and solid fit cannot be verified.','Bazı modeller kapalı değil. Onarım önerilir. Yalnızca mevcut yüzeylere göre baskı aparatı oluşturulsun mu? Silikon hacmi ve katı model uyumu doğrulanamaz.'],openNote:['Surface-only tooling: source mesh is not closed. No net silicone estimate or solid-fit validation.','Yalnızca yüzeye göre aparat: kaynak model kapalı değil. Net silikon miktarı ve katı model uyumu doğrulanmadı.'],invalidTransform:['Enter valid transform values.','Geçerli dönüşüm değerleri girin.'],moldError:['Mold could not be created','Kalıp oluşturulamadı'],fileError:['Could not open STL','STL açılamadı'],limit:['Workspace limit: 24 models / 300,000 triangles.','Çalışma alanı sınırı: 24 model / 300.000 üçgen.'],tray:['Flat tray mold','Düz tepsi kalıbı'],morph:['Shape-following silicone tooling','Şekle uyumlu silikon kalıp aparatı'],vessel:['Hollow vessel tooling','Kavanoz kalıp aparatı'],box:['Basic silicone container (fallback)','Temel silikon kutusu (alternatif)'],silicone:['Estimated silicone','Tahmini silikon'],parts:['printable parts','baskı parçası'],download:['Download','İndir'],all:['Download all STL tools','Tüm kalıp STL dosyalarını indir'],reference:['Reference only','Yalnızca referans'],fallback:['Shape-following generation failed; a basic container was created instead.','Şekle uyumlu üretim başarısız; bunun yerine temel kutu oluşturuldu.'],vesselNote:['Secure the master and seal the split walls. Fill inside/outside separately to the rim.','Modeli sabitleyin, parçalı duvarları sızdırmaz hale getirin. İç ve dış bölgeleri ayrı ayrı ağza kadar doldurun.'],flatNote:['Secure and seal the master to the base.','Modeli tabana sabitleyin ve sızdırmaz hale getirin.'],morphNote:['Clamp and seal the removable shell and base.','Sökülebilir kabuk ve tabanı sıkıca sabitleyin ve sızdırmaz hale getirin.']
};
let lang='tr';try{lang=localStorage.getItem('moldstudio.simple.language')==='en'?'en':'tr';}catch{}
const t=k=>words[k]?.[lang==='tr'?1:0]||k;
let statusKey='ready',statusDetail='',statusError=false;
function status(key,detail='',error=false){statusKey=key;statusDetail=detail;statusError=error;$('status').textContent=t(key)+(detail?' '+detail:'');$('status').classList.toggle('error',error);}
const viewport=$('viewport'),scene=new THREE.Scene();scene.background=new THREE.Color(0xeaf1ef);
const camera=new THREE.PerspectiveCamera(42,1,.1,100000);camera.up.set(0,0,1);camera.position.set(140,-170,130);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch{status('fileError','WebGL 2 unavailable.',true);throw Error('WebGL 2 unavailable');}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;
scene.add(new THREE.HemisphereLight(0xffffff,0x829e98,2.4));
for(const [x,y,z,i] of [[100,-150,180,2.5],[-120,70,100,1.3]]){const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(x,y,z);scene.add(l);}
const grid=new THREE.GridHelper(1000,100,0x9bb7ad,0xcddbd6);grid.rotation.x=Math.PI/2;grid.position.z=-.1;scene.add(grid);
const gizmo=new TransformControls(camera,renderer.domElement);gizmo.setSize(.75);scene.add(gizmo.getHelper());
let models=[],selected=null,results=[],preview=[],busy=false,view='model',display='solid',mode='translate',dragging=false,request=0,needsRender=true,cancelActive=null,selectedPart=null;
const invalidate=()=>needsRender=true;
orbit.addEventListener('change',invalidate);gizmo.addEventListener('change',invalidate);
const createWorker=()=>new Worker(new URL('./geometry.worker.js',import.meta.url),{type:'module'});
let worker=createWorker();
function task(action,raw,input={}){return new Promise((resolve,reject)=>{
 const id=++request;let timer;const clean=()=>{clearTimeout(timer);worker.removeEventListener('message',on);worker.removeEventListener('error',err);cancelActive=null;};
 const on=e=>{if(e.data.id!==id)return;clean();e.data.ok?resolve(e.data.result):reject(Error(e.data.error));};
 const err=e=>{clean();worker.terminate();worker=createWorker();reject(Error(e.message||'Geometry worker failed.'));};
 worker.addEventListener('message',on);worker.addEventListener('error',err);
 timer=setTimeout(()=>{clean();worker.terminate();worker=createWorker();reject(Error('Geometry operation timed out. Try a simpler model.'));},120000);
 cancelActive=()=>{clean();worker.terminate();worker=createWorker();const error=Error('cancelled');error.cancelled=true;reject(error);};
 worker.postMessage({id,action,raw,input});
});}
function geometry(p){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingBox();return g;}
function mesh(p,color,opacity=1){return new THREE.Mesh(geometry(p),new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.02,side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1}));}
function dispose(m){scene.remove(m);m.geometry.dispose();m.material.dispose();}
function clearResults(){gizmo.detach();selectedPart=null;$('partPanel').hidden=true;$('partList').replaceChildren();for(const p of preview)dispose(p);preview=[];results=[];view='model';$('output').hidden=true;$('report').replaceChildren();$('exports').replaceChildren();$('viewMold').disabled=true;refreshView();}
function refreshView(){
 const xray=display==='xray';
 const material=(obj,opacity)=>{const a=obj.material;a.transparent=opacity<1;a.opacity=opacity;a.depthWrite=opacity===1;a.needsUpdate=true;};
 for(const m of models){m.object.visible=view==='model'||m===selected;material(m.object,xray?.35:1);}
 for(const p of preview){p.material.color.setHex(p===selectedPart?0xe9a33c:0x78a9a0);p.visible=view==='mold'&&p.userData.model===selected;material(p,xray?.42:1);}
 $('solidView').setAttribute('aria-pressed',String(!xray));$('xrayView').setAttribute('aria-pressed',String(xray));
 if(view==='model'&&selected&&!busy){gizmo.setMode(mode);gizmo.setSpace(mode==='scale'?'local':'world');gizmo.attach(selected.object);}else if(view==='mold'&&selectedPart&&!busy){gizmo.setMode('translate');gizmo.setSpace('world');gizmo.attach(selectedPart);}else gizmo.detach();
 $('partPanel').hidden=view!=='mold'||!preview.length;
 $('viewModel').setAttribute('aria-pressed',String(view==='model'));$('viewMold').setAttribute('aria-pressed',String(view==='mold'));invalidate();
}
function fit(dir='iso'){
 const objects=view==='mold'?preview.filter(p=>p.userData.model===selected):models.map(m=>m.object);
 const b=new THREE.Box3();for(const obj of objects)b.expandByObject(obj);
 if(b.isEmpty())return;
 // Use the narrower field of view on portrait screens. The bounding
 // sphere must fit horizontally as well as vertically in every preset.
 const center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());
 const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight)||camera.aspect;
 const halfAngle=Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,aspect));
 const d=Math.max(size.length(),10)*.57/Math.sin(halfAngle);
 const direction=dir==='top'?new THREE.Vector3(0,-.0001,1):dir==='front'?new THREE.Vector3(0,-1,0):new THREE.Vector3(1,-1,.85).normalize();
 orbit.target.copy(center);camera.position.copy(center).addScaledVector(direction,d);camera.near=Math.max(.01,d/10000);camera.far=Math.max(10000,d*20);camera.updateProjectionMatrix();orbit.update();invalidate();
}
new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate();}).observe(viewport);
renderer.setAnimationLoop(()=>{orbit.update();if(needsRender){needsRender=false;renderer.render(scene,camera);}});
function setBusy(on){busy=on;refreshView();renderModels();syncControls();}
function renderModels(){
 const el=$('models');el.replaceChildren();for(const m of models){const item=document.createElement('div');item.className='model-item';item.setAttribute('role','listitem');const b=document.createElement('button');b.type='button';b.className='model-row';b.setAttribute('aria-pressed',String(m===selected));b.disabled=busy;b.dataset.model=m.id;const n=document.createElement('span');n.textContent=m.name;const d=document.createElement('span');d.className='dot'+(m.quality.closed?' ok':'');b.append(n,d);b.onclick=()=>select(m);const del=document.createElement('button');del.type='button';del.className='model-delete';del.textContent='×';del.title=t('remove')+' '+m.name;del.setAttribute('aria-label',del.title);del.disabled=busy;del.onclick=()=>removeModel(m);item.append(b,del);el.append(item);}
}
// A rotated local bounding box can overstate the actual STL dimensions.
// Axis-aligned models can still use their cached local bounds.
function expandModelBounds(box,object){
 const {x,y,z}=object.quaternion;
 return box.expandByObject(object,x!==0||y!==0||z!==0);
}
function syncControls(){
 $('editPanel').hidden=!selected;$('empty').hidden=!!models.length;$('generate').disabled=busy||!models.length;
 $('cancel').hidden=!busy;
 for(const id of ['file','unit','repair','restore','reset','remove','move','rotate','resize','valueX','valueY','valueZ'])$(id).disabled=busy;
 if(!selected)return;
 const s=selected,q=s.quality,bb=expandModelBounds(new THREE.Box3(),s.object),dim=bb.getSize(new THREE.Vector3());
 $('modelinfo').textContent=t(q.closed?'closed':'invalid')+(s.repairMethod==='voxel'?' · '+t('approxRepair'):'')+' · '+q.triangles.toLocaleString(lang)+' · '+dim.toArray().map(x=>x.toFixed(1)).join(' × ')+' mm'+(!q.closed?' · '+(q.boundary+q.nonmanifold+q.winding+q.degenerate)+' '+(lang==='tr'?'hata':'defects'):'');
 $('repairPanel').hidden=q.closed&&!s.repaired;$('repair').hidden=q.closed;$('restore').hidden=!s.repaired;
 const obj=s.object,v=mode==='translate'?obj.position.toArray():mode==='rotate'?[obj.rotation.x,obj.rotation.y,obj.rotation.z].map(THREE.MathUtils.radToDeg):obj.scale.toArray().map(x=>x*100);
 $('transformLabel').textContent=t(mode==='translate'?'position':mode==='rotate'?'rotation':'scale');
 ['valueX','valueY','valueZ'].forEach((id,i)=>{$(id).value=Number(v[i].toFixed(3));$(id).step=mode==='rotate'?'5':'1';});
 for(const b of document.querySelectorAll('[data-transform]'))b.setAttribute('aria-pressed',String(b.dataset.transform===mode));
}
function select(m){selectedPart=null;selected=m;for(const x of models)x.object.material.color.setHex(x===m?0x399a86:0x829a96);refreshView();renderModels();syncControls();if(view==='mold'){renderParts();fit();}}
function setMode(m){mode=m;view='model';gizmo.setMode(m);gizmo.setSpace(m==='scale'?'local':'world');refreshView();syncControls();}
function updateTransform(){if(!selected)return;clearResults();selected.object.updateMatrixWorld(true);syncControls();status('changed');}
gizmo.addEventListener('dragging-changed',e=>{dragging=e.value;orbit.enabled=!e.value;if(!e.value&&view==='mold'){syncPartControls();return;}if(!e.value&&selected){const s=selected.object.scale;s.set(...s.toArray().map(x=>Math.max(.01,Math.min(100,x))));updateTransform();}});
gizmo.addEventListener('objectChange',()=>{if(dragging){if(view==='mold'){syncPartControls();return;}if(results.length)clearResults();syncControls();}});
for(const b of document.querySelectorAll('[data-transform]'))b.onclick=()=>setMode(b.dataset.transform);
// The other fields are rounded for display. Writing them back would
// silently move the model when only a single axis was edited.
for(const axis of ['x','y','z']){
 const input=$('value'+axis.toUpperCase());
 input.addEventListener('change',()=>{
   if(!selected||busy)return;
   const value=input.valueAsNumber;
   if(!Number.isFinite(value)||Math.abs(value)>20000||(mode==='scale'&&(value<1||value>10000))){
     status('invalidTransform','',true);syncControls();return;
   }
   const o=selected.object;
   if(mode==='translate')o.position[axis]=value;
   else if(mode==='rotate')o.rotation[axis]=THREE.MathUtils.degToRad(value);
   else o.scale[axis]=value/100;
   updateTransform();
 });
}
$('reset').onclick=()=>{if(!selected||busy)return;const o=selected.object;o.position.copy(selected.initial);o.rotation.set(0,0,0);o.scale.set(1,1,1);updateTransform();};
function removeModel(m){
 if(!m||busy||!models.includes(m))return;
 gizmo.detach();clearResults();gizmo.detach();dispose(m.object);models=models.filter(x=>x!==m);
 select(selected===m?(models[0]||null):selected);fit();status(models.length?'removed':'ready');
}
 $('remove').onclick=()=>removeModel(selected);
 $('cancel').onclick=()=>cancelActive?.();
 document.addEventListener('keydown',e=>{if(view==='model'&&e.key==='Delete'&&!busy&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();removeModel(selected);}});
 $('solidView').onclick=()=>{display='solid';refreshView();};
 $('xrayView').onclick=()=>{display='xray';refreshView();};
let pointer=null;renderer.domElement.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY,g:gizmo.dragging};});
renderer.domElement.addEventListener('pointerup',e=>{if(!pointer||pointer.g||dragging||busy||Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4)return;const b=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),camera);const hit=ray.intersectObjects(view==='mold'?preview.filter(p=>p.visible):models.map(m=>m.object))[0];if(hit){if(view==='mold')selectPart(hit.object);else select(models.find(m=>m.object===hit.object));}});
let nextId=1;
async function addRaw(raw,name,factor=1){
 if(factor!==1)raw=Float32Array.from(raw,x=>x*factor);
 const groups=await task('import',raw),total=models.reduce((n,m)=>n+m.quality.triangles,0)+groups.reduce((n,p)=>n+p.quality.triangles,0);
 if(models.length+groups.length>MAX_PARTS||total>MAX_TRIANGLES)throw Error(t('limit'));
 const b=bounds(raw),center=b.lo.map((x,i)=>(x+b.hi[i])/2),offset=[-center[0],-center[1],-b.lo[2]];
 if(models.length){const bb=new THREE.Box3();for(const m of models)expandModelBounds(bb,m.object);offset[0]=bb.max.x+15-b.lo[0];}
 clearResults();
 for(const [i,p] of groups.entries()){
   const bb=bounds(p.positions),c=bb.lo.map((x,k)=>(x+bb.hi[k])/2),local=Float32Array.from(p.positions,(x,k)=>x-c[k%3]),obj=mesh(local,0x829a96);
   obj.position.set(...c.map((x,k)=>x+offset[k]));scene.add(obj);
   const item={id:String(nextId++),name:groups.length>1?name+' / '+(i+1):name,object:obj,original:local.slice(),quality:p.quality,initial:obj.position.clone(),repaired:false};
   models.push(item);select(item);
 }
 fit();status('loaded');
}
async function loadFiles(files){if(busy||!files.length)return;setBusy(true);status('working');let error='';try{for(const f of files){try{if(!/\.stl$/i.test(f.name)||f.size>30000000)throw Error('STL only; maximum 30 MB.');const g=new STLLoader().parse(await f.arrayBuffer());let p;try{p=new Float32Array(g.attributes.position.array);}finally{g.dispose();}await addRaw(p,f.name,{mm:1,cm:10,in:25.4}[$('unit').value]);}catch(e){if(e.cancelled){status('cancelled');error='';break;}error=f.name+': '+e.message;}}}finally{setBusy(false);if(error)status('fileError',error,true);$('file').value='';}}
$('file').onchange=e=>loadFiles([...e.target.files]);$('drop').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!busy){e.preventDefault();$('file').click();}});
for(const event of ['dragenter','dragover'])$('drop').addEventListener(event,e=>{e.preventDefault();$('drop').classList.add('drag');});
for(const event of ['dragleave','drop'])$('drop').addEventListener(event,e=>{e.preventDefault();$('drop').classList.remove('drag');if(event==='drop')loadFiles([...e.dataTransfer.files]);});
$('repair').onclick=async()=>{if(!selected||busy)return;const m=selected;setBusy(true);status('working');try{const raw=new Float32Array(m.object.geometry.attributes.position.array),r=await task('repair',raw);if(!r.positions){status('repairNone','',true);return;}const total=models.reduce((n,x)=>n+(x===m?r.report.selected.repair.after.triangles:x.quality.triangles),0);if(total>MAX_TRIANGLES){status('repairNone',t('limit'),true);return;}clearResults();m.object.geometry.dispose();m.object.geometry=geometry(r.positions);m.quality=r.report.selected.repair.after;m.repaired=true;m.repairMethod=r.method;status('repaired');}catch(e){status(e.cancelled?'cancelled':'repairNone',e.cancelled?'':e.message,!e.cancelled);}finally{setBusy(false);}};
$('restore').onclick=async()=>{if(!selected||busy)return;const m=selected;setBusy(true);status('working');try{const q=await task('inspect',m.original);clearResults();m.object.geometry.dispose();m.object.geometry=geometry(m.original.slice());m.quality=q;m.repaired=false;m.repairMethod=null;status('loaded');}catch(e){status(e.cancelled?'cancelled':'fileError',e.cancelled?'':e.message,!e.cancelled);}finally{setBusy(false);}};
function worldPositions(m){m.object.updateMatrixWorld(true);const p=m.object.geometry.attributes.position.array,out=new Float32Array(p.length),v=new THREE.Vector3();for(let i=0;i<p.length;i+=3){v.fromArray(p,i).applyMatrix4(m.object.matrixWorld);out.set(v.toArray(),i);}return out;}
function download(name,data,type='model/stl'){const url=URL.createObjectURL(new Blob(Array.isArray(data)?data:[data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function prefix(m){return 'model-'+m.id+'-';}
function syncPartControls(){
 $('partControls').hidden=!selectedPart||view!=='mold';
 if(!selectedPart)return;
 const d=selectedPart.position.clone().sub(selectedPart.userData.home);
 ['partX','partY','partZ'].forEach((id,i)=>{$(id).value=Number(d.toArray()[i].toFixed(2));});
}
function renderParts(){
 const list=$('partList');list.replaceChildren();
 for(const p of preview.filter(x=>x.userData.model===selected)){
   const btn=document.createElement('button');btn.type='button';btn.className='part-row';btn.textContent=p.userData.part.name;btn.setAttribute('aria-pressed',String(p===selectedPart));btn.onclick=()=>selectPart(p);list.append(btn);
 }syncPartControls();
}
function selectPart(p){
 selectedPart=p;
 refreshView();renderParts();
}
for(const axis of ['x','y','z']){
 const input=$('part'+axis.toUpperCase());
 input.addEventListener('change',()=>{
   if(!selectedPart||busy)return;
   const value=input.valueAsNumber;
   if(!Number.isFinite(value)||Math.abs(value)>2000){syncPartControls();return;}
   selectedPart.position[axis]=selectedPart.userData.home[axis]+value;
   invalidate();syncPartControls();
 });
}
$('assembleParts').onclick=()=>{for(const p of preview.filter(x=>x.userData.model===selected))p.position.copy(p.userData.home);syncPartControls();fit();invalidate();};
$('explodeParts').onclick=()=>{
 const parts=preview.filter(x=>x.userData.model===selected),b=new THREE.Box3();for(const p of parts){p.position.copy(p.userData.home);b.expandByObject(p);}
 const center=b.getCenter(new THREE.Vector3()),d=Math.max(12,b.getSize(new THREE.Vector3()).length()*.22);
 for(const p of parts){const dir=p.userData.home.clone().sub(center);if(dir.length()<.01)dir.set(0,0,1);p.position.copy(p.userData.home).addScaledVector(dir.normalize(),d);}
 syncPartControls();fit();invalidate();
};
function renderOutput(){
 const report=$('report'),exports=$('exports');report.replaceChildren();exports.replaceChildren();
 const all=[];for(const r of results){const row=document.createElement('div');row.className='result-row';const title=document.createElement('strong');title.textContent=r.model.name+' — '+t(r.automatic.mode);const info=document.createElement('div');info.textContent=r.parts.filter(p=>p.role!=='reference').length+' '+t('parts')+(r.report.siliconeMl==null?'':' · '+t('silicone')+': '+r.report.siliconeMl.toFixed(1)+' ml');row.append(title,info);const note=document.createElement('div');note.textContent=t(({vessel:'vesselNote',tray:'flatNote',morph:'morphNote',box:'fallback'})[r.automatic.mode]);row.append(note);if(r.report.distance||r.report.vessel?.contour==='rounded-projected-hull'){const method=document.createElement('div');method.textContent=(lang==='tr'?'Nominal silikon / baskı duvarı: ':'Nominal silicone / printed wall: ')+r.automatic.clearanceMm.toFixed(1)+' / '+r.automatic.wallMm.toFixed(1)+' mm · '+(r.report.distance?(lang==='tr'?'yaklaşık 3B mesafe ofseti':'approximate 3D distance offset'):(lang==='tr'?'yuvarlak kontur ofseti':'rounded contour offset'));row.append(method);}if(r.report.distance||r.report.envelope||r.report.vessel){const capacity=r.report.distance?.grossCavityMl??r.report.envelope?.cavityMl??r.report.vessel?.grossCapacityMl;if(Number.isFinite(capacity)){const line=document.createElement('div');line.textContent=(lang==='tr'?'Brüt hazne: ':'Gross cavity: ')+capacity.toFixed(1)+' ml · '+(lang==='tr'?'Baskı hacmi: ':'Print volume: ')+r.report.materialMl.toFixed(1)+' ml';row.append(line);}}if(r.report.offsetFallback){const note=document.createElement('div');note.textContent=lang==='tr'?'3B ofset doğrulanamadı; dik duvarlı kontur kullanıldı.':'3D offset did not validate; vertical contour fallback used.';note.title=r.report.offsetFallback;row.append(note);}if(r.report.envelope){const method=document.createElement('div');method.textContent=(r.report.envelope.algorithm==='round-taper'?(lang==='tr'?'Yöntem: eğimli dairesel duvar, açık üst · ':'Method: tapered circular wall, open top · '):r.report.envelope.algorithm==='rounded-exact-footprint'?(lang==='tr'?'Yöntem: pürüzsüz dış kontur, açık üst · ':'Method: smooth outer contour, open top · '):(lang==='tr'?'Yöntem: izdüşüm, dik duvarlar · ':'Method: projected silhouette, vertical walls · '))+r.report.envelope.axis.toUpperCase();row.append(method);}if(r.automatic.surfaceOnly){const warn=document.createElement('div');warn.textContent=t('openNote');warn.style.color='#92521b';row.append(warn);}report.append(row);
 for(const p of r.parts.filter(p=>p.role!=='reference')){const name=prefix(r.model)+p.name+'.stl',b=document.createElement('button');b.textContent=t('download')+' '+name;b.onclick=()=>download(name,binaryStl(p.positions));exports.append(b);all.push({name,part:p});}
 }
 if(all.length>1){const b=document.createElement('button');b.className='download-all';b.textContent=t('all');b.onclick=()=>{try{download('mold-tools.zip',zipParts(all.map(({name,part})=>({name,data:binaryStl(part.positions)}))),'application/zip');}catch(e){status('moldError',e.message,true);}};exports.prepend(b);}
 $('output').hidden=!results.length;
}
$('generate').onclick=async()=>{
 if(busy||!models.length)return;const allowOpen=true;clearResults();setBusy(true);status('working');let current=null;
 try{
   // Language changes can render results between worker replies.
   // Keep the entire batch private until all models and previews are ready.
   const batch=[];
   for(const m of models){
     current=m;
     const r=await task('generate',worldPositions(m),{allowOpen});
     batch.push({...r,model:m});
   }
   for(const r of batch){
     current=r.model;
     // Preview uses the exact same edited-world coordinates as the STL.
     for(const p of r.parts.filter(p=>p.role!=='reference')){const obj=mesh(p.positions.slice(),0x78a9a0,.48),center=obj.geometry.boundingBox.getCenter(new THREE.Vector3());obj.geometry.translate(-center.x,-center.y,-center.z);obj.position.copy(center);obj.userData={model:r.model,part:p,home:center.clone()};scene.add(obj);preview.push(obj);}
   }
   results=batch;
   renderOutput();$('viewMold').disabled=false;view='mold';display='xray';if(!selected)select(models[0]);refreshView();renderParts();fit();status('generated');
 }catch(e){clearResults();status(e.cancelled?'cancelled':'moldError',e.cancelled?'':(current?current.name+': ':'')+e.message,!e.cancelled);}finally{setBusy(false);}
};
$('viewModel').onclick=()=>{view='model';refreshView();fit();};$('viewMold').onclick=()=>{if(results.length){view='mold';refreshView();renderParts();fit();}};
$('fit').onclick=()=>fit();for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>fit(b.dataset.view);
function localize(){document.documentElement.lang=lang;$('language').value=lang;for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);status(statusKey,statusDetail,statusError);renderModels();syncControls();if(results.length){renderOutput();renderParts();}}
$('language').onchange=()=>{lang=$('language').value;try{localStorage.setItem('moldstudio.simple.language',lang);}catch{}localize();};
setMode('translate');localize();status('ready');syncControls();
