// World-space clipping plane. Clipping is a visual aid, never mesh editing.
export function sectionPlane(lo,hi,axis,percent,flip=false){
  const k=['x','y','z'].indexOf(axis);
  if(k<0||!Number.isFinite(percent)||percent<0||percent>100||
     lo.length!==3||hi.length!==3||lo.some((v,i)=>!Number.isFinite(v)||!Number.isFinite(hi[i])||v>hi[i]))
    throw Error('Invalid section bounds or position.');
  const position=lo[k]+(hi[k]-lo[k])*percent/100;
  const normal=[0,0,0];normal[k]=flip?1:-1;
  return {normal,constant:-normal[k]*position,position};
}
