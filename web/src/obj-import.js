// Geometry-only Wavefront OBJ reader. No external material/texture loading.
// Accept explicit triangle faces and simple planar strictly convex polygons.
// Units are unspecified, exactly as with STL; no repair or scaling here.
export function parseObj(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>100_000_000)throw Error('OBJ exceeds the file size limit.');
 const source=new TextDecoder('utf-8',{fatal:true}).decode(buffer),vertices=[],faces=[];
 let count=0,lineNo=0,polygonWork=0;
 const fail=t=>{throw Error('OBJ line '+lineNo+': '+t);};
 const number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
 const coordinate=s=>{if(!number.test(s))fail('invalid coordinate');const n=Math.fround(Number(s));if(!Number.isFinite(n))fail('non-finite coordinate');return n;};
 for(let start=0;start<source.length;){
   let end=source.indexOf('\n',start);if(end<0)end=source.length;
   let line=source.slice(start,end);start=end+1;lineNo++;
   const hash=line.indexOf('#');if(hash>=0)line=line.slice(0,hash);
   line=line.trim();if(!line)continue;
   if(line.length>16384)fail('line too long');
   const [kind,...args]=line.split(/\s+/);
   if(kind==='v'){
     if(args.length!==3)fail('only XYZ vertices are supported; export without vertex colors or weights');
     if(vertices.length>=18000000)fail('vertex limit exceeded');
     vertices.push(...args.map(coordinate));
   }else if(kind==='f'){
     if(args.length<3||args.length>64)fail('faces must have 3–64 vertices');
     const ids=args.map(token=>{
       if(!/^[+-]?\d+(?:\/[+-]?\d+(?:\/[+-]?\d+)?|\/\/[+-]?\d+)?$/.test(token))fail('invalid face index');
       const index=Number(token.split('/')[0]),n=vertices.length/3,id=index<0?n+index:index-1;
       if(!Number.isSafeInteger(index)||!index||id<0||id>=n)fail('vertex index out of range');
       return id;
     });
     if(new Set(ids).size!==ids.length)fail('repeated face vertex');
     if(ids.length>3){
       polygonWork+=ids.length*ids.length;if(polygonWork>8000000)fail('polygon work budget exceeded; triangulate first');
       const pts=ids.map(i=>vertices.slice(3*i,3*i+3)),origin=pts[0];
       const sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0);
       const span=Math.max(...pts.map(p=>Math.hypot(...sub(p,origin)))),normal=cross(sub(pts[1],origin),sub(pts[2],origin)),length=Math.hypot(...normal);
       if(!(length>span*span*1e-10))fail('degenerate polygon; triangulate first');
       const n=normal.map(v=>v/length);
       if(pts.some(p=>Math.abs(dot(sub(p,origin),n))>Math.max(1e-7,span*1e-6)))fail('nonplanar polygon; triangulate first');
       // All other vertices must be strictly on the interior side of each
       // directed edge. This rejects concave, self-intersecting and collinear polygons.
       for(let i=0;i<pts.length;i++)for(let j=0;j<pts.length;j++){
         if(j===i||j===(i+1)%pts.length)continue;
         if(dot(cross(sub(pts[(i+1)%pts.length],pts[i]),sub(pts[j],pts[i])),n)<=span*span*1e-10)fail('nonconvex or degenerate polygon; triangulate first');
       }
     }
     count+=ids.length-2;if(count>2000000)fail('triangle limit exceeded');
     for(let i=1;i<ids.length-1;i++)faces.push(ids[0],ids[i],ids[i+1]);
   }else if(!['vt','vn','o','g','s','usemtl','mtllib'].includes(kind))fail('unsupported record '+kind);
 }
 if(!count)throw Error('OBJ has no triangle faces.');
 const positions=new Float32Array(count*9);
 for(let i=0;i<faces.length;i++){const j=faces[i]*3;positions[i*3]=vertices[j];positions[i*3+1]=vertices[j+1];positions[i*3+2]=vertices[j+2];}
 return positions;
}
