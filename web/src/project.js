import {bounds,defaults,settings,transform} from './geometry.js';
import {unitFactor} from './repair.js';

const magic='MOLDST01',headerSize=12,maxMetadata=65536,maxCoordinates=18000000;
export const maxProjectBytes=headerSize+maxMetadata+maxCoordinates*8;
function validateMeta(m){
  if(!m||m.format!==1||typeof m.source!=='string'||!m.source.length||m.source.length>512)
    throw Error('Unsupported or invalid MoldStudio project metadata.');
  if(!['mm','cm','in','m'].includes(m.unit))throw Error('Invalid project source unit.');
  if(!m.settings||typeof m.settings!=='object')throw Error('Missing project settings.');
  const input={};
  for(const [k,v] of Object.entries(defaults)){
    if((['skinThickness','skinInlet','ceramicInlet','ceramicInletY','ceramicDensity','motherFixtures','fixtureCount','fixtureBolt','fixtureFit','fixtureEar','motherGap','motherStep','reuseBox','reuseWidth','reuseLength','reuseHeight','multiEnabled','multiColumns','multiRows','multiGap','baseTabEnabled','baseTabSide','baseTabLength','baseTabWidth','baseTabHole','baseTabY','pourShape','pourOffsetX','pourOffsetY','secondPour','secondPourX','secondPourY','secondPourRadius','pourOutletRadius','pourFunnelDepth','vesselSupports','supportRadius','fillerAdaptive','fillerStep','siliconeShrinkPct','castShrinkPct','printConnectors','printPinRadius','printPinDepth','printPinClearance','printBedEnabled','printBedX','printBedY','printBedZ','printBedMargin','autoVents','autoVentCount','autoVentRadius','autoVentStrategy','autoVentGrid','profileResolution','profileBolts','fillerRadius','fillerDepth','fillerGap','fillerX','fillerY','bridgeGap','vesselMounts','vesselGasket','mountDiameter','mountClearance','vesselSeamBolts','vesselSeamGasket','morphStep','morphClips','morphClipKeepers','morphClipFit','morphClipSpacing','morphDetail','morphGrid','siliconeCount','siliconeAxis','siliconeAngle','siliconeShift','siliconePlane1Shift','siliconePlane2Shift','siliconePlane3Shift','siliconePlane1Angle','siliconePlane2Angle','siliconePlane3Angle','dividerThickness','siliconeKeys','siliconeKeyRadius','siliconeKeyDepth','siliconeKeyCount','morphBaseBolts','morphBaseAlignment','morphBaseLock','morphLockRadius','morphLockFit','morphAlignRadius','morphAlignDepth','morphAlignClearance','morphBaseGasket','morphSeamGasket','morphGasketWidth','morphGasketDepth','morphBoltDiameter','morphBoltClearance','morphReference'].includes(k))&&m.settings[k]===undefined){input[k]=v;continue;}
    if(typeof m.settings[k]!==typeof v)throw Error('Invalid project setting: '+k);
    input[k]=m.settings[k];
  }
  const s=settings(input);
  if(s.mode!=='box'&&(s.envelope||s.shape!=='rect'))throw Error('Invalid negative-mold settings.');
  const effective=settings({...s,scale:unitFactor(m.unit,s.scale)});
  for(const n of [m.originalCount,m.candidateCount])if(!Number.isSafeInteger(n)||n<0||n>maxCoordinates||n%9)throw Error('Invalid project mesh length.');
  if(!m.originalCount)throw Error('Project has no master.');
  return {source:m.source,unit:m.unit,settings:s,effective};
}
function writeMesh(view,offset,p){
  for(let i=0;i<p.length;i++)view.setFloat32(offset+i*4,p[i],true);
}
export function encodeProject({source,unit,settings:input,original,candidate=null}){
  if(!(original instanceof Float32Array)||candidate!==null&&!(candidate instanceof Float32Array))
    throw Error('Project requires triangle coordinate arrays.');
  const meta={format:1,source,unit,settings:input,originalCount:original.length,candidateCount:candidate?.length||0};
  const valid=validateMeta(meta);
  bounds(original);if(candidate)bounds(candidate);
  transform(candidate||original,{...valid.effective,mode:'open'});
  const json=new TextEncoder().encode(JSON.stringify(meta));
  if(json.length>maxMetadata)throw Error('Project metadata too large.');
  const bytes=new Uint8Array(headerSize+json.length+4*(meta.originalCount+meta.candidateCount));
  bytes.set(new TextEncoder().encode(magic));
  const view=new DataView(bytes.buffer);view.setUint32(8,json.length,true);
  bytes.set(json,headerSize);writeMesh(view,headerSize+json.length,original);
  if(candidate)writeMesh(view,headerSize+json.length+original.length*4,candidate);
  return bytes;
}
export function decodeProject(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<headerSize||buffer.byteLength>maxProjectBytes)
    throw Error('Invalid project file size.');
  const bytes=new Uint8Array(buffer),view=new DataView(buffer);
  if(new TextDecoder().decode(bytes.subarray(0,8))!==magic)throw Error('Not a MoldStudio project.');
  const n=view.getUint32(8,true);
  if(!n||n>maxMetadata||headerSize+n>bytes.length)throw Error('Invalid project header.');
  const meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(headerSize,headerSize+n)));
  const valid=validateMeta(meta);
  if(bytes.length!==headerSize+n+4*(meta.originalCount+meta.candidateCount))throw Error('Project file is truncated or contains unexpected data.');
  let offset=headerSize+n;
  const readMesh=count=>{const p=new Float32Array(count);for(let i=0;i<count;i++,offset+=4)p[i]=view.getFloat32(offset,true);bounds(p);return p;};
  const original=readMesh(meta.originalCount),candidate=meta.candidateCount?readMesh(meta.candidateCount):null;
  transform(candidate||original,{...valid.effective,mode:'open'});
  return {...valid,original,candidate};
}
