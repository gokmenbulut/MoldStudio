// Physical millimetres in assembly coordinates. No geometry mutation.
export function pointDistance(a,b){
 if(![a,b].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Invalid measurement points.');
 const delta=b.map((v,i)=>v-a[i]),distanceMm=Math.hypot(...delta);
 if(!Number.isFinite(distanceMm))throw Error('Invalid measurement distance.');
 return {aMm:a.slice(),bMm:b.slice(),deltaMm:delta,distanceMm};
}
export function isMeasurementClick(a,b){
 return !!a&&!!b&&a.id===b.id&&Math.hypot(a.x-b.x,a.y-b.y)<=4;
}
export function measurementAllowed({loaded,confirmed,busy,section,separated,moved,candidate}){
 return !!(loaded&&confirmed&&!busy&&!section&&!separated&&!moved&&!candidate);
}
