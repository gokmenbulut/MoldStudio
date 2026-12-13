// Binary STL writer for non-indexed triangle soup in assembly coordinates.
// No temporary Three.js geometry, per-vertex normal array or material.
export function binaryStl(p){
 if(!(p instanceof Float32Array)||!p.length||p.length%9||p.length>18000000)throw Error('Invalid STL triangle array.');
 const n=p.length/9,bytes=new Uint8Array(84+n*50),view=new DataView(bytes.buffer);
 view.setUint32(80,n,true);
 for(let i=0,o=84;i<p.length;i+=9,o+=50){
   const ax=p[i],ay=p[i+1],az=p[i+2],bx=p[i+3],by=p[i+4],bz=p[i+5],cx=p[i+6],cy=p[i+7],cz=p[i+8];
   const ux=cx-bx,uy=cy-by,uz=cz-bz,vx=ax-bx,vy=ay-by,vz=az-bz;
   let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
   const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
   if(length){const inv=1/length;nx*=inv;ny*=inv;nz*=inv;}
   view.setFloat32(o,nx,true);view.setFloat32(o+4,ny,true);view.setFloat32(o+8,nz,true);
   for(let j=0;j<9;j++){if(!Number.isFinite(p[i+j]))throw Error('Non-finite STL coordinate.');view.setFloat32(o+12+j*4,p[i+j],true);}
 }
 return bytes;
}
