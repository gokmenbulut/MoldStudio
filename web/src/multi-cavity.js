import {bounds,settings,transform,inspect,toSolid,generateBox} from './geometry.js';

// Physical XY grid of identical masters. No rotation or scale is applied a
// second time. Disjoint bounding boxes prove the minimum axis separation.
export function gridLayout(p,columns,rows,gap){
 if(!Number.isInteger(columns)||columns<1||columns>4||!Number.isInteger(rows)||rows<1||rows>4||columns*rows<2||!Number.isFinite(gap)||gap<2||gap>50)throw Error('Invalid multi-cavity grid settings.');
 const b=bounds(p),n=columns*rows;
 if(p.length/9*n>400000)throw Error('Multi-cavity grid exceeds 400,000 triangles.');
 const pitch=[b.size[0]+gap,b.size[1]+gap],span=[columns*b.size[0]+(columns-1)*gap,rows*b.size[1]+(rows-1)*gap];
 if(Math.max(...span)>1500)throw Error('Multi-cavity grid exceeds 1500 mm.');
 const positions=new Float32Array(p.length*n),centers=[];
 for(let r=0,k=0;r<rows;r++)for(let c=0;c<columns;c++,k++){
   const x=(c-(columns-1)/2)*pitch[0],y=(r-(rows-1)/2)*pitch[1];
   centers.push([x,y]);
   for(let i=0;i<p.length;i+=3){const j=k*p.length+i;positions[j]=p[i]+x;positions[j+1]=p[i+1]+y;positions[j+2]=p[i+2];}
 }
 // Check the actual Float32 positions rather than only nominal pitch.
 const boxes=Array.from({length:n},(_,i)=>bounds(positions.subarray(i*p.length,(i+1)*p.length)));
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const a=boxes[i],b=boxes[j];
   if(Math.max(b.lo[0]-a.hi[0],a.lo[0]-b.hi[0],b.lo[1]-a.hi[1],a.lo[1]-b.hi[1])<gap-.0002)throw Error('Grid separation failed physical clearance check.');
 }
 return {positions,centers,pitch,span,count:n};
}

export function multiCavity(w,raw,input){
 const s=settings(input);
 if(s.mode!=='box'||!s.multiEnabled||s.envelope||s.shape!=='rect')throw Error('Multi-cavity requires a rectangular silicone box with a closed master.');
 const p=transform(raw,{...s,mode:'open'}),q=inspect(p);
 if(!q.closed)throw Error('Multi-cavity requires a closed master.');
 const grid=gridLayout(p,s.multiColumns,s.multiRows,s.multiGap),owned=[],own=x=>(owned.push(x),x);
 try{
   const single=own(toSolid(w,p));
   if(single.decompose().map(own).length!==1)throw Error('Multi-cavity requires one connected source master.');
   const combined=own(toSolid(w,grid.positions));
   if(combined.decompose().map(own).length!==grid.count||Math.abs(combined.volume()-single.volume()*grid.count)>Math.max(.002,combined.volume()*1e-6))throw Error('Multi-cavity copy volume or component validation failed.');
   const result=generateBox(grid.positions,{...s,scale:1,rx:0,ry:0,rz:0,siliconeShrinkPct:0,castShrinkPct:0},combined.volume()/1000);
   const placed=own(toSolid(w,result.master)),tool=own(toSolid(w,result.parts[0].positions));
   if(own(placed.intersect(tool)).volume()>.002)throw Error('Multi-cavity masters overlap the container.');
   const expected=(s.reuseBox?s.reuseWidth:grid.span[0]+2*s.clearance)*(s.reuseBox?s.reuseLength:grid.span[1]+2*s.clearance)*(q.dimensions[2]+s.bottom+s.top)/1000-combined.volume()/1000;
   if(Math.abs(result.report.siliconeMl-expected)>Math.max(.002,Math.abs(expected)*1e-6))throw Error('Multi-cavity capacity validation failed.');
   result.report.multiCavity={count:grid.count,columns:s.multiColumns,rows:s.multiRows,gapMm:s.multiGap,pitchMm:grid.pitch,centersMm:grid.centers,singleMasterMm:q.dimensions,singleMasterMl:single.volume()/1000,totalMasterMl:combined.volume()/1000,siliconePerProductMl:result.report.siliconeMl/grid.count,physicalVerified:false};
   result.report.warning+=' Multiple identical physical masters in one rectangular container. Secure and seal each master; the gap is bounding-box separation, not a physical demolding guarantee.';
   return result;
 }finally{for(const a of owned.reverse())a.delete();}
}
